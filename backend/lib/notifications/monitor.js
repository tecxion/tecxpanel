'use strict';

// ─────────────────────────────────────────────────────────────────
//  monitor.js — El vigilante de notificaciones.
//  Cada 60 s comprueba disco, servicios systemd y contenedores
//  txpl-*, pasa los estados por la lógica pura de transiciones
//  (applyTick) y despacha los eventos por el executor.
//  Corre dentro del proceso del panel (PM2 lo mantiene vivo);
//  el tick de stats del WebSocket NO sirve porque solo corre con
//  el dashboard abierto.
// ─────────────────────────────────────────────────────────────────

const os = require('os');
const http = require('http');
const { queries } = require('../../database');
const { runSafe } = require('../common/run');
const { applyTick, resourceKey, buildStatusEvent, applySslThreshold, buildSslExpiryEvent } = require('./index');
const { dispatch } = require('./executor');
const { parseCertbotCertificates } = require('../ssl');
const phpEngine = require('../php/engine');
const { diskForecast, siteSnapshot } = require('../metrics/engine');
const { trendDetail, sustainedHigh, tooManyErrors, appHealth } = require('../metrics');

const TICK_MS = 60_000;
const WATCHED_SERVICES = ['nginx', 'mysql', 'postgresql', 'redis', 'ssh'];
const DOCKER_SOCK = '/var/run/docker.sock';

let busy = false; // guard anti-solapamiento: nunca dos ticks a la vez

// GET al socket de Docker (mismo patrón mínimo que docker.js / n8n.js).
// Devuelve null en cualquier error (Docker no instalado, socket caído…).
function dockerGet(path) {
  return new Promise((resolve) => {
    const req = http.request({ socketPath: DOCKER_SOCK, path, method: 'GET' }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (_) { resolve(null); } });
    });
    req.on('error', () => resolve(null));
    req.setTimeout(5000, () => { req.destroy(); resolve(null); });
    req.end();
  });
}

// % de uso de la partición raíz (mismo df que routes/system.js).
// Devuelve [] si df no está disponible (Windows/dev) o no hay raíz.
async function checkDisk(threshold) {
  const r = await runSafe('df', ['-PB1', '-x', 'tmpfs', '-x', 'devtmpfs']);
  const out = (r.stdout || '').trim();
  if (!r.ok || !out) return [];
  const root = out.split('\n').slice(1)
    .map((l) => l.trim().split(/\s+/))
    .find((c) => c[5] === '/');
  if (!root) return [];
  const percent = parseInt(root[4], 10);
  if (!Number.isInteger(percent)) return [];
  return [{
    key: resourceKey.disk(),
    status: percent >= threshold ? 'down' : 'ok',
    detail: `Uso: ${percent}% (umbral ${threshold}%)`,
  }];
}

// Servicios systemd de la lista del dashboard. Si systemctl no existe
// (Windows/dev) o no devuelve nada, se omite ese servicio sin romper.
// Nota: un servicio nunca instalado se adopta como 'down' en silencio
// (primer avistamiento sin notificar) y no vuelve a molestar.
async function checkServices() {
  const result = [];
  for (const name of WATCHED_SERVICES) {
    const r = await runSafe('systemctl', ['is-active', name]);
    const out = (r.stdout || '').trim();
    if (!out) continue;
    result.push({
      key: resourceKey.service(name),
      status: out === 'active' ? 'ok' : 'down',
      detail: null,
    });
  }
  return result;
}

// PHP-FPM instalado sin el parche de php2shell (RCE). Así un CVE se avisa aunque
// nadie haya ejecutado todavía la actualización. Sin PHP instalado no hay chequeo.
async function checkPhp() {
  const branches = await phpEngine.check().catch(() => []);
  const bad = branches.filter((b) => b.supported && !b.patched);
  if (!branches.length) return [];
  return [{
    key: resourceKey.php(),
    status: bad.length ? 'down' : 'ok',
    detail: bad.length ? `Sin parchear: ${bad.map((b) => 'PHP ' + b.branch).join(', ')}. Ejecuta la actualización.` : null,
  }];
}

// Tendencia del disco: avisa si, al ritmo de los últimos 7 días, se llena en menos de una semana.
// Sin historial suficiente (o disco que no crece) cuenta como 'ok'.
const TREND_DAYS = 7;
function checkDiskTrend() {
  const f = diskForecast();
  const down = !!f && f.daysToFull < TREND_DAYS;
  return [{ key: resourceKey.diskTrend(), status: down ? 'down' : 'ok', detail: down ? trendDetail(f) : null }];
}

// CPU y RAM altas de forma sostenida: media de las muestras de los últimos 30 min
// (una cada 5 min, guardadas por lib/metrics) ≥ 90 %. Un pico suelto no avisa.
const HIGH_PCT = 90;
function checkResourceTrend() {
  const rows = queries.listMetricsSince.all(Math.floor(Date.now() / 1000) - 30 * 60);
  return [['cpu', 'CPU'], ['mem', 'RAM']].map(([k, label]) => {
    const avg = sustainedHigh(rows.map((r) => r[k]), HIGH_PCT);
    return {
      key: resourceKey.trend(k),
      status: avg == null ? 'ok' : 'down',
      detail: avg == null ? null : `${label} al ${avg} % de media en los últimos 30 minutos. Mira los procesos que más consumen en el Dashboard.`,
    };
  });
}

// Apps del panel que deberían estar en marcha: caídas en PM2 o reiniciándose en bucle.
// Las que PM2 no conoce (webs estáticas servidas por Nginx) no se vigilan aquí.
const prevRestarts = new Map();
async function checkApps() {
  const r = await runSafe('pm2', ['jlist']);
  if (!r.ok) return [];
  let list;
  try { list = JSON.parse(r.stdout); } catch (_) { return []; }
  const byName = new Map(list.map((p) => [p.name, p]));
  const result = [];
  for (const app of queries.listApps.all()) {
    const p = byName.get(app.pm2_name);
    if (app.status !== 'running' || !p) continue;
    const restarts = p.pm2_env?.restart_time || 0;
    const h = appHealth({ pm2Status: p.pm2_env?.status, restarts, prevRestarts: prevRestarts.get(app.pm2_name) });
    prevRestarts.set(app.pm2_name, restarts);
    result.push({ key: resourceKey.app(app.name), status: h.status, detail: h.detail });
  }
  return result;
}

// Webs con muchos errores 5xx en la última muestra (5 min) de su access.log.
function checkSiteErrors() {
  return [...siteSnapshot()].map(([domain, s]) => ({
    key: resourceKey.site5xx(domain),
    status: tooManyErrors(s) ? 'down' : 'ok',
    detail: tooManyErrors(s) ? `${s.errors} de ${s.total} peticiones acabaron en error 5xx en los últimos 5 minutos.` : null,
  }));
}

// Contenedores gestionados por el panel (txpl-*): n8n, mail…
async function checkContainers() {
  const list = await dockerGet('/containers/json?all=1');
  if (!Array.isArray(list)) return [];
  const result = [];
  for (const c of list) {
    const name = (c.Names?.[0] || '').replace(/^\//, '');
    if (!name.startsWith('txpl-')) continue;
    result.push({
      key: resourceKey.container(name),
      status: c.State === 'running' ? 'ok' : 'down',
      detail: null,
    });
  }
  return result;
}

// ── Caducidad SSL (1 vez cada 24 h) ──────────────────────────
// Estado por certificado en notify_state clave `sslexp:<name>`:
// status = 'ok' (sin aviso activo) o el umbral notificado ('15'|'7'|'1').
// Si certbot no está instalado, sale en silencio (Windows/dev o VPS sin SSL).
const SSL_CHECK_MS = 24 * 60 * 60 * 1000;
let lastSslCheck = 0;

async function checkSslExpiry(hostname) {
  const r = await runSafe('certbot', ['certificates']);
  if (!r.ok) return;
  for (const cert of parseCertbotCertificates(r.stdout || '')) {
    const key = `sslexp:${cert.name}`;
    const row = queries.getNotifyState.get(key) || null;
    const prev = row && row.status !== 'ok' ? (parseInt(row.status, 10) || null) : null;
    const days = cert.valid ? cert.daysLeft : 0; // INVALID/EXPIRED cuenta como 0
    const { next, event } = applySslThreshold(prev, days);
    if (event) {
      const ev = buildSslExpiryEvent({
        name: cert.name, domains: cert.domains, daysLeft: days,
        hostname, recovered: event.type === 'recovered',
      });
      await dispatch(ev); // nunca lanza; si falla la entrega, reavisará al cruzar el siguiente umbral
    }
    if (event || !row) {
      queries.upsertNotifyState.run({
        key,
        status: next === null ? 'ok' : String(next),
        pending_status: null,
        pending_count: 0,
        since: new Date().toISOString(),
        notified: 1,
      });
    }
  }
}

// Un tick completo: recoger → transicionar → despachar → persistir.
async function tick() {
  if (busy) return;
  busy = true;
  try {
    const cfg = queries.getNotifyConfig.get();
    if (!cfg || (!cfg.telegram_enabled && !cfg.smtp_enabled)) return; // coste cero sin config
    const hostname = os.hostname();
    const now = new Date().toISOString();

    const checks = [];
    if (cfg.ev_disk_enabled) checks.push(...await checkDisk(cfg.ev_disk_threshold), ...checkDiskTrend(), ...checkResourceTrend());
    if (cfg.ev_services_enabled) {
      checks.push(...await checkServices());
      checks.push(...await checkContainers());
      checks.push(...await checkPhp());
      checks.push(...await checkApps());
      checks.push(...checkSiteErrors());
    }

    for (const c of checks) {
      const prev = queries.getNotifyState.get(c.key) || null;
      const { next, event } = applyTick(prev, c.status, now);
      let notified = next.notified;
      if (event) {
        const ev = buildStatusEvent({ key: c.key, event, hostname, since: next.since, detail: c.detail });
        notified = (await dispatch(ev)) ? 1 : 0; // si nadie entrega, se reintenta al tick siguiente
      }
      queries.upsertNotifyState.run({
        key: c.key,
        status: next.status,
        pending_status: next.pending_status,
        pending_count: next.pending_count,
        since: next.since,
        notified,
      });
    }

    // Caducidad SSL: chequeo barato pero no en cada tick (1 vez/24 h).
    if (cfg.ev_ssl_enabled && Date.now() - lastSslCheck >= SSL_CHECK_MS) {
      lastSslCheck = Date.now();
      await checkSslExpiry(hostname);
    }
  } catch (e) {
    console.error('[monitor]', e.message);
  } finally {
    busy = false;
  }
}

// Arranca el vigilante. unref(): el interval no impide el apagado limpio.
function startMonitor() {
  setInterval(tick, TICK_MS).unref();
  console.log('[txpl] Monitor de notificaciones activo (cada 60 s)');
}

module.exports = { startMonitor, tick };
