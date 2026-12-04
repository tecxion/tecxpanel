'use strict';

// ============================================================
//  TecXPaneL — Copias incrementales con restic: efectos
//
//  Activar: instala restic si falta, abre (o crea) el repositorio en el destino
//  remoto y guarda la contraseña cifrada en panel_flags `restic_pass`.
//  Copiar: vuelca las piezas sin comprimir en STAGE_DIR (mismo formato que un
//  backup normal) y `restic backup` sube solo lo que cambió; luego aplica la
//  retención. Restaurar: trae la copia como un backup .tar.gz local normal y
//  reutiliza la restauración de siempre.
// ============================================================

const fs = require('fs');
const path = require('path');
const { runSafe } = require('../common/run');
const R = require('./index');
const manifest = require('../backups/manifest');
const commands = require('../backups/commands');
const engine = require('../backups/engine');
const remote = require('../backups/remote');
const { encryptSecret, decryptSecret } = require('../crypto');
const getQueries = () => require('../../database').queries;

const httpError = (message, http) => Object.assign(new Error(message), { http });
const emit = (write, msg) => { if (write) write(msg + '\n'); };
const tail = (s, n) => String(s || '').trim().split('\n').slice(-n).join('\n');

const isEnabled = () => !!getQueries().getPanelFlag.get('restic_pass')?.value;

function requirePassword() {
  if (!isEnabled()) throw httpError('Las copias incrementales no están activadas.', 400);
  const p = decryptSecret(getQueries().getPanelFlag.get('restic_pass').value);
  if (!p || p === '(no descifrable)') throw httpError('La contraseña de restic no se puede descifrar.', 500);
  return p;
}

// Ejecuta fn(restic) con el entorno del destino remoto + repositorio + contraseña.
async function withRepo(password, fn) {
  const { env, cleanup, remote: target } = await remote.buildEnv();
  const full = { ...remote.rcloneEnv(env), RESTIC_REPOSITORY: R.repoFor(target), RESTIC_PASSWORD: password };
  try {
    return await fn((args, opts = {}) => runSafe('restic', args, { env: full, timeout: 0, maxBuffer: 64 * 1024 * 1024, ...opts }));
  } finally {
    await cleanup();
  }
}

async function ensureInstalled() {
  if ((await runSafe('restic', ['version'])).ok) return;
  const r = await runSafe('apt-get', ['install', '-y', 'restic'], { timeout: 0, env: { ...process.env, DEBIAN_FRONTEND: 'noninteractive' } });
  if (!r.ok) throw httpError('No se pudo instalar restic: ' + tail(r.stderr, 2), 502);
}

async function enable(password) {
  if (!R.isValidRepoPassword(password)) throw httpError('La contraseña debe tener entre 12 y 256 caracteres.', 400);
  if (!getQueries().getBackupRemote.get()) throw httpError('Configura antes el destino remoto.', 400);
  await ensureInstalled();
  const created = await withRepo(password, async (restic) => {
    const cfg = await restic(['cat', 'config'], { timeout: 120_000 });
    if (cfg.ok) return false; // ya existe y esta contraseña lo abre (p. ej. VPS nuevo)
    if (R.isWrongPassword(cfg.stderr)) throw httpError('Ya hay copias incrementales en el destino y esta contraseña no las abre.', 400);
    const init = await restic(['init'], { timeout: 120_000 });
    if (!init.ok) throw httpError('No se pudo crear el repositorio: ' + tail(init.stderr, 2), 502);
    return true;
  });
  getQueries().setPanelFlag.run('restic_pass', encryptSecret(password));
  return { created };
}

// No borra nada del destino: solo deja de usarlo.
const disable = () => getQueries().setPanelFlag.run('restic_pass', '');

async function snapshot({ items, origin = 'manual', write }) {
  const password = requirePassword();
  const resolved = engine.resolveResourceItems(items, {
    skipMissing: origin === 'scheduled',
    onSkip: (sel, e) => emit(write, `⚠️ Se omite ${sel?.class || '?'}/${sel?.name || '?'}: ${e.message}`),
  }).map((it) => ({ ...it, path: commands.rawPath(it.path) }));
  if (!resolved.length) throw new Error('No hay nada que copiar');

  fs.rmSync(R.STAGE_DIR, { recursive: true, force: true });
  fs.mkdirSync(R.STAGE_DIR, { recursive: true, mode: 0o700 });
  try {
    for (const it of resolved) it.size = await engine.dumpItem(it, R.STAGE_DIR, write, { raw: true });
    const m = manifest.buildManifest({ kind: 'full', createdAt: new Date().toISOString(), items: resolved.map(({ _appPath, ...rest }) => rest) });
    fs.writeFileSync(path.join(R.STAGE_DIR, 'manifest.json'), JSON.stringify(m, null, 2));
    await withRepo(password, async (restic) => {
      emit(write, '☁️  Subiendo solo lo que cambió (restic)…');
      const b = await restic(R.backupArgs());
      if (!b.ok) throw new Error('restic no pudo hacer la copia: ' + tail(b.stderr, 3));
      emit(write, tail(b.stdout, 4));
      const f = await restic(R.forgetArgs());
      emit(write, f.ok
        ? `🧹 Retención: se conservan ${R.KEEP.daily} diarias, ${R.KEEP.weekly} semanales y ${R.KEEP.monthly} mensuales.`
        : '⚠️ No se pudo aplicar la retención: ' + tail(f.stderr, 2));
    });
    emit(write, '✅ Copia incremental completada');
  } finally {
    // Las piezas llevan datos (dumps, .env del panel): no se dejan en disco.
    fs.rmSync(R.STAGE_DIR, { recursive: true, force: true });
  }
}

async function listSnapshots() {
  return withRepo(requirePassword(), async (restic) => {
    const r = await restic(R.snapshotsArgs(), { timeout: 120_000 });
    if (!r.ok) throw httpError('No se pudieron leer las copias: ' + tail(r.stderr, 2), 502);
    return R.parseSnapshots(r.stdout);
  });
}

// Trae una copia de restic como backup .tar.gz local (origin 'restic'). Devuelve su nombre.
async function materialize(id, write) {
  if (!R.isSnapshotId(id)) throw httpError('Copia inválida', 400);
  const password = requirePassword();
  fs.mkdirSync(manifest.BACKUP_DIR, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(manifest.BACKUP_DIR, 'restic-restore-'));
  try {
    emit(write, '☁️  Descargando la copia incremental…');
    await withRepo(password, async (restic) => {
      const r = await restic(['restore', id, '--target', tmp]);
      if (!r.ok) throw new Error('restic no pudo descargar la copia: ' + tail(r.stderr, 3));
    });
    const stage = path.join(tmp, R.STAGE_DIR);
    const m = manifest.parseManifest(fs.readFileSync(path.join(stage, 'manifest.json'), 'utf8'));
    const filename = `backup-restic-${id.slice(0, 8)}-${Date.now()}.tar.gz`;
    const archive = path.join(manifest.BACKUP_DIR, filename);
    const pkg = commands.packageTarArgs(stage, archive);
    const p = await runSafe(pkg.cmd, pkg.args, { timeout: 0 });
    if (!p.ok) throw new Error('No se pudo empaquetar la copia: ' + tail(p.stderr, 2));
    try { fs.chmodSync(archive, 0o600); } catch (_) {}
    getQueries().insertBackup.run({
      filename, created_at: m.created_at || new Date().toISOString(), size_bytes: fs.statSync(archive).size, kind: m.kind,
      scope: JSON.stringify(m.items.map((i) => ({ class: i.class, name: i.name }))), origin: 'restic', status: 'ok', notes: `restic ${id.slice(0, 8)}`,
    });
    return filename;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

module.exports = { isEnabled, enable, disable, snapshot, listSnapshots, materialize };
