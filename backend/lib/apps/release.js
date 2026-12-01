'use strict';

// ============================================================
//  TecXPaneL — Versiones de una app (releases)
//
//  Antes de actualizar una app desde Git se copia la versión actual a
//  <base>/.txpl-releases/<nombre>/<fecha>. Si la actualización falla se
//  vuelve sola a esa copia; desde el panel se puede volver a cualquiera
//  al instante (rename atómico, mismo disco, sin reinstalar ni compilar).
//  Nada se borra al cambiar de versión: la activa pasa a releases con
//  sufijo (-fallida / -descartada) y solo se podan las más antiguas.
// ============================================================

const path = require('path');
const fs = require('fs');
const { runSafe } = require('../common/run');

const KEEP = 4;
const RE_RELEASE = /^\d{8}-\d{6}(-(fallida|descartada))?$/;

// ---- Puros ----
const releasesDir = (appPath) => path.join(path.dirname(appPath), '.txpl-releases', path.basename(appPath));
// 2026-12-01T15:30:00Z → 20261201-153000 (UTC; ordena bien como texto)
const stamp = (d = new Date()) => d.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const toPrune = (names, keep = KEEP) => [...names].sort().reverse().slice(keep);
const isReleaseName = (n) => typeof n === 'string' && RE_RELEASE.test(n);

// ---- Efectos ----
function listReleases(appPath) {
  const dir = releasesDir(appPath);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(isReleaseName).sort().reverse();
}

// Lista con fecha y último commit de cada versión, para la UI.
async function describeReleases(appPath) {
  return Promise.all(listReleases(appPath).map(async (name) => {
    const g = await runSafe('git', ['log', '-1', '--format=%h %s'], { cwd: path.join(releasesDir(appPath), name), timeout: 10_000 });
    const [, d, t, kind] = name.match(/^(\d{8})-(\d{6})(?:-(\w+))?$/);
    return {
      name, kind: kind || 'guardada', commit: g.ok ? g.stdout.trim() : '',
      date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}T${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4)}Z`,
    };
  }));
}

// Copia la versión actual a releases y poda las antiguas. Devuelve el nombre.
async function snapshot(appPath) {
  const dir = releasesDir(appPath);
  fs.mkdirSync(dir, { recursive: true });
  const name = stamp();
  if (fs.existsSync(path.join(dir, name))) throw new Error('Ya se guardó una versión hace un segundo; espera un momento.');
  const r = await runSafe('cp', ['-a', '--', appPath, path.join(dir, name)], { timeout: 0 });
  if (!r.ok) {
    fs.rmSync(path.join(dir, name), { recursive: true, force: true });
    throw new Error('No se pudo guardar la versión actual (¿disco lleno?): ' + (r.stderr || '').split('\n')[0]);
  }
  for (const old of toPrune(listReleases(appPath))) fs.rmSync(path.join(dir, old), { recursive: true, force: true });
  return name;
}

// Activa `name`; la versión activa pasa a releases como <fecha>-<suffix>. El .env lo
// gestiona el panel y se conserva en la versión activada.
function activate(appPath, name, suffix) {
  if (!isReleaseName(name) || !listReleases(appPath).includes(name)) {
    throw Object.assign(new Error('Esa versión no existe.'), { http: 404 });
  }
  const dir = releasesDir(appPath);
  const aside = path.join(dir, `${stamp()}-${suffix}`);
  fs.renameSync(appPath, aside);
  try { fs.renameSync(path.join(dir, name), appPath); } catch (e) { fs.renameSync(aside, appPath); throw e; }
  const env = path.join(aside, '.env');
  if (fs.existsSync(env)) fs.copyFileSync(env, path.join(appPath, '.env'));
  return path.basename(aside);
}

// Un despliegue o cambio de versión a la vez por app (webhook + botón a la vez romperían la copia).
const busy = new Set();
async function exclusive(appPath, fn) {
  if (busy.has(appPath)) throw Object.assign(new Error('Ya hay un despliegue en curso para esta app.'), { http: 409 });
  busy.add(appPath);
  try { return await fn(); } finally { busy.delete(appPath); }
}

// Guarda la versión actual, ejecuta `work` (actualizar en su sitio) y, si falla,
// vuelve a la guardada. El error sale con `restored = true` para avisar al usuario.
function withRollback(appPath, work) {
  return exclusive(appPath, async () => {
    const saved = await snapshot(appPath);
    try { return await work(); } catch (e) {
      try { activate(appPath, saved, 'fallida'); e.restored = true; } catch (_) { /* se informa del error original */ }
      throw e;
    }
  });
}

module.exports = {
  releasesDir, stamp, toPrune, isReleaseName,
  listReleases, describeReleases, snapshot, activate, exclusive, withRollback,
};
