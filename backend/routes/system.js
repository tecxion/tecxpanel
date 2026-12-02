'use strict';

// ============================================================
//  TecXPaneL — Sistema
//
//  Información y control del servidor: estadísticas (CPU, RAM, disco),
//  estado de los servicios (nginx, mysql...), lista de procesos, IP
//  pública y versiones de PHP instaladas.
// ============================================================

const os = require('os');
const path = require('path');
const fs = require('fs');
const express = require('express');
const { ok, fail, clientIp, wrap } = require('../lib/helpers');
const { runSafe } = require('../lib/helpers');
const { runShellTail } = require('../lib/common/run');
const { cpuPercent, memInfo } = require('../lib/websocket'); // reutilizamos los cálculos del WS
const { ALLOWED_SERVICES, ALLOWED_SVC_ACTIONS } = require('../lib/validators');
const { audit, queries } = require('../database');
const updater = require('../lib/update/engine');
const { RANGES, downsample } = require('../lib/metrics');
const { diskForecast } = require('../lib/metrics/engine');

const router = express.Router();

// Lee el nombre y versión del sistema operativo desde /etc/os-release.
function osInfo() {
  let distro = 'Linux', release = '';
  try {
    const r = fs.readFileSync('/etc/os-release', 'utf8');
    distro = (r.match(/^NAME="?([^"\n]+)"?/m) || [])[1] || 'Linux';
    release = (r.match(/^VERSION_ID="?([^"\n]+)"?/m) || [])[1] || '';
  } catch (_) {}
  return { hostname: os.hostname(), distro, release, arch: os.arch(), uptime: Math.floor(os.uptime()) };
}

// Uso de disco con el comando "df" (-PB1 = tamaños en bytes). Filtra sistemas
// de archivos temporales y los de snap (que no interesan al usuario).
async function diskInfo() {
  const out = await runSafe('df', ['-PB1', '-x', 'tmpfs', '-x', 'devtmpfs']);
  if (!out.ok) return [];
  return out.stdout.trim().split('\n').slice(1).map((l) => {
    const c = l.trim().split(/\s+/);
    return { fs: c[0], size: +c[1], used: +c[2], avail: +c[3], percent: parseInt(c[4], 10), mount: c[5] };
  }).filter((d) => d.mount && !d.mount.startsWith('/snap'));
}

// GET /api/system/stats — CPU, RAM, disco y datos del SO de una sola vez.
// Promise.all ejecuta CPU y disco en paralelo (más rápido).
router.get('/stats', wrap(async (req, res) => {
  const [cpu, disk] = await Promise.all([cpuPercent(), diskInfo()]);
  ok(res, { cpu, memory: memInfo(), disk, os: osInfo() });
}));

// GET /api/system/metrics?range=1d|7d|30d — historial (muestras cada 5 min) reducido a
// ≤240 puntos [ts, cpu%, ram%, disco%], previsión de llenado del disco y peticiones por sitio.
router.get('/metrics', wrap(async (req, res) => {
  const range = RANGES[req.query.range] ? req.query.range : '1d';
  const since = Math.floor(Date.now() / 1000) - RANGES[range];
  const points = downsample(queries.listMetricsSince.all(since).map((r) => [
    r.ts, r.cpu, r.mem, r.disk_total ? Math.round((r.disk_used / r.disk_total) * 1000) / 10 : null,
  ]), 240);
  const byDomain = new Map();
  for (const r of queries.listSiteRequestsSince.all(since)) {
    if (!byDomain.has(r.domain)) byDomain.set(r.domain, []);
    byDomain.get(r.domain).push([r.hour, r.count, r.errors || 0]);
  }
  const sites = [...byDomain].map(([domain, rows]) => ({
    domain,
    total: rows.reduce((a, r) => a + r[1], 0),
    errors: rows.reduce((a, r) => a + r[2], 0),
    points: downsample(rows, 48, 'sum'),
  })).sort((a, b) => b.total - a.total);
  ok(res, { range, points, forecast: diskForecast(), sites });
}));

// GET /api/system/services — Estado (activo/parado) de los servicios clave.
// Promise.all: 5 systemctl en paralelo (~50 ms) en vez de secuenciales (~250 ms).
router.get('/services', wrap(async (req, res) => {
  const names = ['nginx', 'mysql', 'postgresql', 'redis', 'ssh'];
  const rows = await Promise.all(names.map(async (name) => {
    const r = await runSafe('systemctl', ['is-active', name]);
    return { name, status: r.stdout.trim() === 'active' ? 'running' : 'stopped' };
  }));
  ok(res, rows);
}));

// POST /api/system/service/:name/:action — Arranca/para/reinicia un servicio.
// :name y :action se validan contra listas blancas (solo lo permitido).
router.post('/service/:name/:action', wrap(async (req, res) => {
  const { name, action } = req.params;
  if (!ALLOWED_SERVICES.includes(name)) return fail(res, 400, 'Servicio no permitido');
  if (!ALLOWED_SVC_ACTIONS.includes(action)) return fail(res, 400, 'Acción no permitida');
  const r = await runSafe('systemctl', [action, name]);
  audit(req.user.username, clientIp(req), 'service.' + action, name);
  if (!r.ok) return fail(res, 500, r.stderr.trim() || 'Error al gestionar el servicio');
  ok(res);
}));

// GET /api/system/processes — Los 20 procesos con más %CPU REAL (no la media
// acumulada desde que arrancó cada proceso, que es lo que da `ps`). Se usa
// `top -bn2 -d 0.5`: dos snapshots separados 0.5 s; el segundo trae el %CPU
// medido en esa ventana. El coste añadido (~500 ms) merece la pena para no
// mentir en la tabla. Fallback a ps si top no está disponible.
router.get('/processes', wrap(async (req, res) => {
  const r = await runSafe('top', ['-bn2', '-d', '0.5', '-w', '512']);
  if (r.ok) {
    // Divide en snapshots por la cabecera "top - HH:MM:SS ..." y se queda con el último.
    const blocks = r.stdout.split(/^top - /m).slice(1);
    const last = blocks[blocks.length - 1] || '';
    const lines = last.split('\n');
    const headerIdx = lines.findIndex((l) => /^\s*PID\s+USER/.test(l));
    if (headerIdx >= 0) {
      const rows = lines.slice(headerIdx + 1).filter((l) => /^\s*\d+\s/.test(l)).slice(0, 20);
      return ok(res, rows.map((l) => {
        // Formato por defecto: PID USER PR NI VIRT RES SHR S %CPU %MEM TIME+ COMMAND...
        const c = l.trim().split(/\s+/);
        return {
          pid: +c[0],
          name: c.slice(11).join(' ') || c[11] || '?',
          cpu: parseFloat(c[8]) || 0,
          mem: parseFloat(c[9]) || 0,
        };
      }));
    }
  }
  // Fallback: ps (nota: cpu es media desde el inicio del proceso, no real).
  const ps = await runSafe('ps', ['-eo', 'pid,comm:64,%cpu,%mem', '--sort=-%cpu']);
  if (!ps.ok) return ok(res, []);
  const procs = ps.stdout.trim().split('\n').slice(1, 21).map((l) => {
    const c = l.trim().split(/\s+/);
    return { pid: +c[0], name: c.slice(1, c.length - 2).join(' '), cpu: parseFloat(c[c.length - 2]) || 0, mem: parseFloat(c[c.length - 1]) || 0 };
  });
  ok(res, procs);
}));

// GET /api/system/ip — IP pública del servidor. Primero pregunta a ipify.org;
// si no hay internet, usa la IP local de "hostname -I".
router.get('/ip', wrap(async (req, res) => {
  let ip = '';
  const r1 = await runSafe('curl', ['-4', '-s', '--max-time', '3', 'https://api.ipify.org']);
  if (r1.ok && r1.stdout.trim()) ip = r1.stdout.trim();
  if (!ip) {
    const r2 = await runSafe('hostname', ['-I']);
    if (r2.ok) ip = r2.stdout.trim().split(/\s+/).find(a => /^\d+\.\d+\.\d+\.\d+$/.test(a)) || '';
  }
  ok(res, { ip: ip || 'desconocida' });
}));

// GET /api/system/php-versions — Detecta las versiones de PHP-FPM instaladas
// mirando los sockets /run/php/phpX.Y-fpm.sock.
router.get('/php-versions', wrap(async (req, res) => {
  const r = await runSafe('bash', ['-c', 'ls /run/php/php*-fpm.sock 2>/dev/null || true']);
  const versions = [];
  if (r.ok && r.stdout.trim()) {
    for (const line of r.stdout.trim().split('\n')) {
      const m = line.match(/php(\d+\.\d+)-fpm\.sock/);
      if (m) versions.push(m[1]);
    }
  }
  ok(res, versions);
}));

// GET /api/system/update[?refresh=1] — Versión instalada, última publicada, novedades
// y estado/log de la actualización en curso (la UI lo consulta cada pocos segundos).
router.get('/update', wrap(async (req, res) => {
  ok(res, await updater.status({ refresh: req.query.refresh === '1' }));
}));

// POST /api/system/update — Lanza la actualización en segundo plano (txpl-update.sh --remote).
// No recibe parámetros: repo y rama salen del entorno del servidor.
router.post('/update', wrap(async (req, res) => {
  await updater.start();
  audit(req.user.username, clientIp(req), 'system.update', 'inicio');
  ok(res, { success: true });
}));

// GET /api/system/versions — Versiones de las piezas clave para mostrar en el
// dashboard: node, nginx, php-fpm más nuevo, docker (si está). Los que no
// están instalados vuelven como null; el frontend los oculta.
router.get('/versions', wrap(async (req, res) => {
  const pick = (out, re) => (out.stdout || '').match(re)?.[1] || null;
  const [node, nginx, phpSocks, docker] = await Promise.all([
    runSafe('node', ['-v']),
    runSafe('nginx', ['-v']),                    // nginx escribe la versión a stderr
    runSafe('bash', ['-c', 'ls /run/php/php*-fpm.sock 2>/dev/null | sort -V | tail -1']),
    runSafe('docker', ['-v']),
  ]);
  let php = null;
  const sock = (phpSocks.stdout || '').trim().match(/php(\d+\.\d+)-fpm\.sock/);
  if (sock) php = sock[1];
  ok(res, {
    node:   node.ok   ? (node.stdout.trim() || null) : null,
    nginx:  nginx.ok  ? ((nginx.stderr || '').match(/nginx\/([\d.]+)/)?.[1] || null) : null,
    php,
    docker: docker.ok ? pick(docker, /Docker version ([\d.]+)/) : null,
  });
}));

// GET /api/system/features — Capacidades opcionales del servidor. Ahora mismo
// solo reporta si node-pty está disponible (base de la terminal), pero se
// puede ampliar (imagemagick, ffmpeg, etc.) para que la UI oculte lo que no
// hay en vez de dejar que el usuario descubra el error al intentar usarlo.
router.get('/features', (req, res) => {
  let terminal = false;
  try { require.resolve('node-pty'); terminal = true; } catch (_) {}
  ok(res, { terminal });
});

// POST /api/system/exec — Ejecuta un comando con `bash -lc` (solo tokens de API
// con ámbito admin; la lista blanca ya cierra el paso a write/read, y aquí se
// cierra también a la sesión JWT: la UI tiene su propia terminal).
// Body: { command, cwd?, timeout_s? } → { success, ok, code, output }.
const EXEC_MAX_OUTPUT = 64 * 1024;   // se devuelven los últimos 64 KB
router.post('/exec', wrap(async (req, res) => {
  if (req.user.apiToken?.scope !== 'admin') return fail(res, 403, 'Solo un token de control total puede ejecutar comandos');
  const { command, cwd, timeout_s: timeoutS = 60 } = req.body || {};
  if (typeof command !== 'string' || !command.trim()) return fail(res, 400, 'Comando requerido');
  if (command.length > 8000) return fail(res, 400, 'El comando supera los 8000 caracteres');
  if (cwd !== undefined) {
    if (typeof cwd !== 'string' || !path.isAbsolute(cwd)) return fail(res, 400, 'La carpeta de trabajo debe ser una ruta absoluta');
    if (!fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) return fail(res, 400, 'La carpeta de trabajo no existe');
  }
  if (!Number.isInteger(timeoutS) || timeoutS < 1 || timeoutS > 110) return fail(res, 400, 'timeout_s debe estar entre 1 y 110 segundos');

  // Se audita ANTES de ejecutar: el comando puede tumbar el panel (pm2 reload, reboot).
  audit(req.user.username, clientIp(req), 'system.exec', command.slice(0, 500));
  // Cabeceras ya y un espacio cada 10 s: así un proxy con read_timeout corto
  // (nginx /api/ = 30 s) no corta un comando largo. Los espacios iniciales son JSON válido.
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  const latido = setInterval(() => res.write(' '), 10000);
  res.on('close', () => clearInterval(latido));
  const r = await runShellTail(command, { cwd, timeoutMs: timeoutS * 1000, tailBytes: EXEC_MAX_OUTPUT });
  clearInterval(latido);
  // La salida puede no ser UTF-8: toString la sanea con U+FFFD.
  let output = r.output.toString('utf8');
  if (r.timedOut) output = (output + `\n[cortado por timeout de ${timeoutS} s]`).slice(-EXEC_MAX_OUTPUT);
  res.end(JSON.stringify({ success: true, ok: r.ok, code: r.code, output }));
}));

module.exports = router;
