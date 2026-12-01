'use strict';

// ============================================================
//  TecXPaneL — Historial de métricas (efectos)
//
//  Cada 5 min guarda CPU, RAM y disco raíz en `metrics`, y suma las líneas
//  nuevas del access.log de cada sitio/app en `site_requests` (por hora).
//  Corre siempre (no depende de las notificaciones) y borra lo de > 30 días.
// ============================================================

const fs = require('fs');
const path = require('path');
const { queries } = require('../../database');
const { runSafe } = require('../common/run');
const { cpuPercent, memInfo } = require('../websocket');
const { isValidDomain } = require('../validators');
const { DAY, forecastDiskFull } = require('./index');

const SAMPLE_MS = 5 * 60_000;
const KEEP_S = 30 * DAY;
const LOG_DIR = '/var/log/nginx';
const MAX_READ = 256 * 1024 * 1024; // por fichero y muestra; lo que sobre se lee en la siguiente

// Uso del disco raíz en bytes (df -PB1). null si no hay df (Windows/dev).
async function rootDisk() {
  const r = await runSafe('df', ['-PB1', '/']);
  const c = r.ok ? (r.stdout.trim().split('\n')[1] || '').split(/\s+/) : [];
  return c.length >= 3 ? { total: +c[1], used: +c[2] } : null;
}

// Cuenta saltos de línea entre start y end de un fichero.
async function countLines(file, start, end) {
  const fh = await fs.promises.open(file, 'r');
  const buf = Buffer.alloc(1024 * 1024);
  let n = 0;
  try {
    for (let pos = start; pos < end;) {
      const { bytesRead } = await fh.read(buf, 0, Math.min(buf.length, end - pos), pos);
      if (!bytesRead) break;
      for (let i = 0; i < bytesRead; i++) if (buf[i] === 10) n++;
      pos += bytesRead;
    }
  } finally { await fh.close(); }
  return n;
}

// Posición leída de cada log: { ino, offset }. Al arrancar el panel se empieza
// por el final (no se cuenta el histórico); si logrotate cambia el fichero, desde 0.
const offsets = new Map();

async function countSiteRequests(hour) {
  const names = new Set();
  for (const w of queries.listWebsites.all()) if (w.domain) names.add(w.domain);
  for (const a of queries.listApps.all()) if (a.domain) names.add(a.domain);
  for (const domain of names) {
    if (!isValidDomain(domain)) continue;
    const file = path.join(LOG_DIR, `${domain}.access.log`);
    let st;
    try { st = await fs.promises.stat(file); } catch (_) { continue; }
    const prev = offsets.get(domain);
    const start = !prev ? st.size : (prev.ino !== st.ino || st.size < prev.offset) ? 0 : prev.offset;
    const end = Math.min(st.size, start + MAX_READ);
    const n = end > start ? await countLines(file, start, end).catch(() => 0) : 0;
    offsets.set(domain, { ino: st.ino, offset: end });
    if (n) queries.addSiteRequests.run(hour, domain, n);
  }
}

async function sample() {
  const now = Math.floor(Date.now() / 1000);
  const [cpu, disk] = await Promise.all([cpuPercent(), rootDisk()]);
  queries.insertMetric.run(now, cpu, memInfo().percent, disk?.used ?? null, disk?.total ?? null);
  await countSiteRequests(now - (now % 3600));
  queries.pruneMetrics.run(now - KEEP_S);
  queries.pruneSiteRequests.run(now - KEEP_S);
}

let busy = false;
async function tick() {
  if (busy) return;
  busy = true;
  try { await sample(); } catch (e) { console.error('[metrics]', e.message); } finally { busy = false; }
}

function startMetrics() {
  tick();
  setInterval(tick, SAMPLE_MS).unref();
}

// Previsión de llenado del disco con los últimos 7 días (ruta /metrics y alerta del monitor).
function diskForecast() {
  const rows = queries.listMetricsSince.all(Math.floor(Date.now() / 1000) - 7 * DAY).filter((r) => r.disk_total);
  if (!rows.length) return null;
  return forecastDiskFull(rows.map((r) => ({ ts: r.ts, used: r.disk_used })), rows[rows.length - 1].disk_total);
}

module.exports = { startMetrics, sample, countLines, diskForecast };
