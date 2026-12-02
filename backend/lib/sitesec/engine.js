'use strict';

// ============================================================
//  TecXPaneL — Seguridad por sitio (efectos)
//
//  Escribe las reglas del sitio, el conf http común y el include del
//  vhost; valida con `nginx -t` y, si Nginx lo rechaza, deja los tres
//  ficheros como estaban. También instala el módulo geoip2 de Nginx y
//  la base de países de DB-IP.
// ============================================================

const fs = require('fs');
const os = require('os');
const path = require('path');
const { runSafe } = require('../common/run');
const { queries } = require('../../database');
const sec = require('./index');

// Rutas (se pueden cambiar en los tests).
const paths = {
  secDir: sec.SEC_DIR,
  httpConf: '/etc/nginx/conf.d/txpl-security.conf',
  vhostDir: '/etc/nginx/sites-available',
  geoipDb: sec.GEOIP_DB,
  geoipModule: '/usr/lib/nginx/modules/ngx_http_geoip2_module.so',
};

const httpError = (status, msg) => Object.assign(new Error(msg), { http: status });
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null);
const restore = (p, content) => (content === null ? fs.rmSync(p, { force: true }) : fs.writeFileSync(p, content));

function geoipStatus() {
  const module = fs.existsSync(paths.geoipModule);
  const db = fs.existsSync(paths.geoipDb) ? fs.statSync(paths.geoipDb).mtime.toISOString() : null;
  return { module, db, ready: module && !!db };
}

// Todos los sitios con su seguridad; `override` = { id, sec } con lo nuevo de uno.
const allSites = (override) => queries.listWebsites.all()
  .map((w) => ({ id: w.id, sec: override && override.id === w.id ? override.sec : sec.parseSecurity(w.security) }));

async function testAndReload(snapshots) {
  const t = await runSafe('nginx', ['-t']);
  if (!t.ok) {
    for (const [p, c] of snapshots) restore(p, c);
    const detail = (t.stderr || '').split('\n').find((l) => /emerg|error/i.test(l)) || 'configuración rechazada';
    throw httpError(400, 'Nginx rechazó las reglas (no se ha cambiado nada): ' + detail);
  }
  await runSafe('systemctl', ['reload', 'nginx']);
}

// Aplica la seguridad `s` (ya normalizada) al sitio. No guarda en la BD.
async function apply(site, s) {
  if (sec.usesGeo(s) && !geoipStatus().ready) throw httpError(400, 'Para bloquear por país instala antes la base de países (botón «Instalar» de esta ventana).');
  const dir = path.join(paths.secDir, site.domain);
  const rules = path.join(dir, 'rules.conf');
  const vhost = path.join(paths.vhostDir, site.domain);
  const oldVhost = read(vhost);
  const snapshots = [[rules, read(rules)], [paths.httpConf, read(paths.httpConf)], [vhost, oldVhost]];

  fs.mkdirSync(dir, { recursive: true });
  if (sec.isActive(s)) fs.writeFileSync(rules, sec.buildRules(site.id, s));
  else fs.rmSync(rules, { force: true });
  fs.writeFileSync(paths.httpConf, sec.buildHttpConf(allSites({ id: site.id, sec: s }), { geoip: geoipStatus().ready }));
  if (oldVhost !== null) fs.writeFileSync(vhost, sec.withSecurityInclude(oldVhost, site.domain));
  await testAndReload(snapshots);
}

// Al borrar un sitio: quita sus reglas y su zona del conf http.
async function removeSite(site) {
  fs.rmSync(path.join(paths.secDir, site.domain), { recursive: true, force: true });
  if (!fs.existsSync(paths.httpConf)) return;
  const others = allSites().filter((x) => x.id !== site.id);
  fs.writeFileSync(paths.httpConf, sec.buildHttpConf(others, { geoip: geoipStatus().ready }));
  await runSafe('systemctl', ['reload', 'nginx']);
}

// Instala el módulo geoip2 de Nginx y descarga la base de países del mes
// (o del anterior si la de este mes aún no está publicada). Streaming con write().
// shortcut: la base no se actualiza sola; se vuelve a pulsar «Instalar» para refrescarla.
async function installGeoip(write) {
  write('▶ Instalando el módulo geoip2 de Nginx...\n');
  const apt = await runSafe('apt-get', ['install', '-y', 'libnginx-mod-http-geoip2'], { timeout: 0, env: { ...process.env, DEBIAN_FRONTEND: 'noninteractive' } });
  if (!apt.ok) throw new Error('apt-get no pudo instalar libnginx-mod-http-geoip2: ' + (apt.stderr || '').split('\n').filter(Boolean).pop());
  write('  ✓ Módulo instalado.\n▶ Descargando la base de países de DB-IP...\n');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-geoip-'));
  try {
    const now = new Date();
    const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    let got = false;
    for (const url of [sec.dbipUrl(now), sec.dbipUrl(prev)]) {
      const r = await runSafe('curl', ['-fsSL', '--max-time', '300', '-o', path.join(tmp, 'db.mmdb.gz'), url], { timeout: 0 });
      if (r.ok) { write(`  ✓ ${url}\n`); got = true; break; }
    }
    if (!got) throw new Error('No se pudo descargar la base de DB-IP.');
    const gz = await runSafe('gunzip', ['-f', path.join(tmp, 'db.mmdb.gz')]);
    if (!gz.ok) throw new Error('El fichero descargado no es válido.');
    fs.mkdirSync(path.dirname(paths.geoipDb), { recursive: true });
    fs.copyFileSync(path.join(tmp, 'db.mmdb'), paths.geoipDb);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  // Recarga para que los sitios con bloqueo por país usen la base nueva.
  const snap = [[paths.httpConf, read(paths.httpConf)]];
  fs.writeFileSync(paths.httpConf, sec.buildHttpConf(allSites(), { geoip: true }));
  await testAndReload(snap);
  write('  ✓ Base de países lista.\n');
}

module.exports = { paths, geoipStatus, apply, removeSite, installGeoip };
