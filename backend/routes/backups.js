'use strict';

// ============================================================
//  TecXPaneL — Backups (Copias de seguridad)
//  Crea/restaura/programa copias apoyándose en lib/backupEngine.
// ============================================================

const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const { ok, fail, clientIp, run, runSafe, wrap } = require('../lib/helpers');
const { queries, audit } = require('../database');
const B = require('../lib/backups');
const engine = require('../lib/backupEngine');
const { encryptSecret, decryptSecret } = require('../lib/crypto');
const remote = require('../lib/backupRemote');
const restic = require('../lib/restic/engine');

const router = express.Router();
const RUNNER_PATH = path.resolve(process.env.TXPL_DIR || '/opt/txpl', 'backend', 'backup-runner.js');
const LOG_PATH = '/var/log/txpl/backup.log';

// Cabeceras de streaming (mismo patrón que plugins.js/n8n.js).
function startStream(res) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

// ── Listado + programación ───────────────────────────────────
router.get('/', (req, res) => {
  const backups = queries.listBackups.all();
  const schedule = queries.getSchedule.get() || { enabled: 0, frequency: 'daily', time: '03:00', retention_days: 7, resources: '[]' };
  ok(res, { backups, schedule });
});

// ── Recursos disponibles para respaldar ──────────────────────
// Agrupados por tipo: { databases, sites, apps, panel }.
function allResources() {
  const databases = queries.listDatabases.all().map((d) => ({ class: d.type === 'postgresql' ? 'db-pg' : 'db-mysql', name: d.name }));
  const sites = queries.listWebsites.all().map((w) => ({ class: 'site', name: w.domain }));
  const apps = queries.listApps.all().map((a) => ({ class: 'app', name: a.name }));
  return { databases, sites, apps, panel: [{ class: 'panel', name: 'panel' }] };
}

router.get('/resources', (req, res) => ok(res, allResources()));

// Lock de proceso: solo una operación de backup/restauración a la vez dentro del
// panel (evita que dos pestañas lancen backups simultáneos que se pisen en disco).
// No cubre el runner programado (proceso cron aparte).
let backupRunning = false;
function tryLockBackup(res) {
  if (backupRunning) { fail(res, 409, 'Ya hay una operación de backup o restauración en curso. Espera a que termine.'); return false; }
  backupRunning = true;
  return true;
}
function unlockBackup() { backupRunning = false; }

// Trae a local (si hace falta), hace un snapshot de seguridad y restaura TODAS las piezas.
async function restoreWhole(filename, write) {
  const manifest = await engine.readManifest(filename);
  write('🛟 Creando snapshot de seguridad antes de restaurar...\n');
  await engine.createBackup({ items: manifest.items.map((i) => ({ class: i.class, name: i.name })), kind: 'resource', origin: 'pre-restore', write });
  for (const it of manifest.items) await engine.restoreItem({ filename, item: it, write });
}

// ── Copias incrementales (restic) ────────────────────────────
// Rutas antes de /:id para que /restic nunca se tome por un id.
router.get('/restic', (req, res) => ok(res, { enabled: restic.isEnabled() }));

router.put('/restic', wrap(async (req, res) => {
  const r = await restic.enable(String(req.body?.password || ''));
  audit(req.user?.username || 'system', clientIp(req), 'backup.restic.enable', r.created ? 'repositorio nuevo' : 'repositorio existente');
  ok(res, { success: true, ...r });
}));

router.delete('/restic', (req, res) => {
  restic.disable();
  audit(req.user?.username || 'system', clientIp(req), 'backup.restic.disable', '');
  ok(res, { success: true });
});

router.get('/restic/snapshots', wrap(async (req, res) => ok(res, { snapshots: await restic.listSnapshots() })));

router.post('/restic/snapshot', (req, res) => {
  if (!restic.isEnabled()) return fail(res, 400, 'Las copias incrementales no están activadas.');
  if (!tryLockBackup(res)) return;
  const items = Object.values(allResources()).flat();
  audit(req.user?.username || 'system', clientIp(req), 'backup.restic.snapshot', `${items.length} piezas`);
  startStream(res);
  restic.snapshot({ items, origin: 'manual', write: (t) => res.write(t) })
    .then(() => res.end('\n__TXPL_DONE__0'))
    .catch((e) => res.end(`\n❌ ${e.message}\n__TXPL_DONE__1`))
    .finally(unlockBackup);
});

router.post('/restic/snapshots/:sid/restore', wrap(async (req, res) => {
  if (!tryLockBackup(res)) return;
  audit(req.user?.username || 'system', clientIp(req), 'backup.restic.restore', String(req.params.sid).slice(0, 64));
  startStream(res);
  const write = (t) => res.write(t);
  try {
    const filename = await restic.materialize(String(req.params.sid), write);
    write(`📦 Guardada como copia local ${filename}\n`);
    await restoreWhole(filename, write);
    res.end('\n__TXPL_DONE__0');
  } catch (e) {
    res.end(`\n❌ ${e.message}\n__TXPL_DONE__1`);
  } finally {
    unlockBackup();
  }
}));

// ── Crear backup (streaming) ─────────────────────────────────
router.post('/', (req, res) => {
  const { kind = 'full', resources = [] } = req.body || {};
  let items = [];
  try {
    // Backup completo sin lista de recursos (clientes como el MCP no la envían) => respalda todo.
    const sinLista = !Array.isArray(resources) || resources.length === 0;
    const pedidos = kind === 'full' && sinLista ? Object.values(allResources()).flat() : resources;
    const requested = Array.isArray(pedidos) ? pedidos.filter((r) => B.isValidResourceClass(r?.class)) : [];
    items = engine.resolveResourceItems(requested).map(({ class: resourceClass, name }) => ({ class: resourceClass, name }));
  } catch (error) {
    return fail(res, 400, error.message || 'Recursos de backup inválidos');
  }
  if (!items.length) return fail(res, 400, 'No hay recursos válidos que respaldar');
  if (!tryLockBackup(res)) return;
  audit(req.user?.username || 'system', clientIp(req), 'backup.create', `${kind} (${items.length} piezas)`);
  startStream(res);
  engine.createBackup({ items, kind, origin: 'manual', write: (t) => res.write(t) })
    .then(async (created) => {
      // Auto-subida best-effort: si hay remoto configurado con auto_upload,
      // sube el archivo recién creado sin bloquear el resultado del backup local.
      try {
        const rcfg = queries.getBackupRemote.get();
        if (rcfg && rcfg.auto_upload && created && created.filename) {
          res.write('☁️  Subiendo al destino remoto...\n');
          const up = await remote.uploadArchive({ filename: created.filename });
          res.write(up.ok ? '   ↳ subido\n' : `   ↳ [aviso] no se pudo subir: ${up.message}\n`);
          audit(req.user?.username || 'system', clientIp(req), 'backup.remote.autoupload', `${created.filename} ${up.ok ? 'ok' : 'error'}`);
        }
      } catch (_) { /* la subida no debe tumbar el backup local */ }
      res.end('\n__TXPL_DONE__0');
    })
    .catch(() => res.end('\n__TXPL_DONE__1'))
    .finally(unlockBackup);
});

// ── Manifest de un backup ────────────────────────────────────
router.get('/:id(\\d+)/manifest', wrap(async (req, res) => {
  const row = queries.getBackup.get(+req.params.id);
  if (!row) return fail(res, 404, 'Backup no encontrado');
  const manifest = await engine.readManifest(row.filename);
  ok(res, { manifest });
}));

// ── Restaurar (streaming), con snapshot de seguridad ─────────
router.post('/:id(\\d+)/restore', wrap(async (req, res) => {
  const row = queries.getBackup.get(+req.params.id);
  if (!row) return fail(res, 404, 'Backup no encontrado');
  const { items = [] } = req.body || {};
  const valid = Array.isArray(items) ? items.filter((i) => B.isValidResourceClass(i.class) && i.path) : [];
  if (!valid.length) return fail(res, 400, 'No hay piezas válidas que restaurar');
  if (!tryLockBackup(res)) return;
  audit(req.user?.username || 'system', clientIp(req), 'backup.restore', `${row.filename} (${valid.length} piezas)`);
  startStream(res);
  try {
    res.write('🛟 Creando snapshot de seguridad antes de restaurar...\n');
    await engine.createBackup({ items: valid.map((i) => ({ class: i.class, name: i.name })), kind: 'resource', origin: 'pre-restore', write: (t) => res.write(t) });
    for (const it of valid) await engine.restoreItem({ filename: row.filename, item: it, write: (t) => res.write(t) });
    res.end('\n__TXPL_DONE__0');
  } catch (e) {
    res.write(`\n❌ ${e.message}\n`);
    res.end('\n__TXPL_DONE__1');
  } finally {
    unlockBackup();
  }
}));

// ── Descargar ────────────────────────────────────────────────
router.get('/:id(\\d+)/download', (req, res) => {
  const row = queries.getBackup.get(+req.params.id);
  if (!row || !B.isValidBackupFilename(row.filename)) return fail(res, 404, 'Backup no encontrado');
  const file = path.join(B.BACKUP_DIR, row.filename);
  if (!file.startsWith(B.BACKUP_DIR + path.sep) || !fs.existsSync(file)) return fail(res, 404, 'Archivo no encontrado');
  res.download(file, row.filename);
});

// ── Borrar ───────────────────────────────────────────────────
router.delete('/:id(\\d+)', wrap(async (req, res) => {
  const row = queries.getBackup.get(+req.params.id);
  if (!row) return fail(res, 404, 'Backup no encontrado');
  if (B.isValidBackupFilename(row.filename)) {
    const file = path.join(B.BACKUP_DIR, row.filename);
    if (file.startsWith(B.BACKUP_DIR + path.sep) && fs.existsSync(file)) fs.unlinkSync(file);
  }
  queries.deleteBackup.run(row.id);
  audit(req.user?.username || 'system', clientIp(req), 'backup.delete', row.filename);
  ok(res);
}));

// ── Programación (escribe crontab) ───────────────────────────
router.post('/schedule', wrap(async (req, res) => {
  const { enabled = 0, frequency = 'daily', time = '03:00', retention_days = 7, resources = [] } = req.body || {};
  if (!['daily', 'weekly'].includes(frequency)) return fail(res, 400, 'Frecuencia inválida');
  const timeMatch = String(time).match(/^(\d{2}):(\d{2})$/);
  if (!timeMatch || Number(timeMatch[1]) > 23 || Number(timeMatch[2]) > 59) return fail(res, 400, 'Hora inválida (HH:MM)');
  const retention = Number(retention_days);
  if (!Number.isInteger(retention) || retention < 1 || retention > 3650) return fail(res, 400, 'Retención inválida (1-3650 días)');
  let normalizedResources = [];
  try {
    const requested = Array.isArray(resources) ? resources.filter((r) => B.isValidResourceClass(r?.class)) : [];
    normalizedResources = engine.resolveResourceItems(requested).map(({ class: resourceClass, name }) => ({ class: resourceClass, name }));
  } catch (error) {
    return fail(res, 400, error.message || 'Recursos de backup inválidos');
  }
  if (enabled && !normalizedResources.length) return fail(res, 400, 'Selecciona al menos un recurso para la programación');
  queries.saveSchedule.run({ enabled: enabled ? 1 : 0, frequency, time: String(time), retention_days: retention, resources: JSON.stringify(normalizedResources) });

  // Reescribe la línea de cron: elimina la anterior y añade la nueva si está activa.
  // Instalamos vía fichero temporal (`crontab <file>`) para no depender de stdin.
  const current = await runSafe('crontab', ['-l']);
  const lines = (current.stdout || '').split('\n').filter((l) => l && !l.includes('backup-runner.js'));
  if (enabled) lines.push(B.buildCronLine({ frequency, time, runnerPath: RUNNER_PATH, logPath: LOG_PATH, nodeBin: process.execPath }));
  const tmpCron = path.join(os.tmpdir(), `txpl-cron-${Date.now()}`);
  fs.writeFileSync(tmpCron, lines.join('\n') + '\n');
  try { await run('crontab', [tmpCron]); } finally { fs.rmSync(tmpCron, { force: true }); }
  audit(req.user?.username || 'system', clientIp(req), 'backup.schedule', enabled ? `${frequency} ${time}` : 'desactivado');
  ok(res, { enabled: !!enabled });
}));

// ── Destino remoto (config) ──────────────────────────────────
function stripSecrets(cfg) {
  if (!cfg) return null;
  return {
    type: cfg.type, remote_path: cfg.remote_path,
    encrypt_enabled: !!cfg.encrypt_enabled, auto_upload: !!cfg.auto_upload,
    retention_days: cfg.retention_days, status: cfg.status,
  };
}

router.get('/remote', (req, res) => {
  ok(res, { remote: stripSecrets(queries.getBackupRemote.get()) });
});

router.post('/remote', wrap(async (req, res) => {
  const b = req.body || {};
  const type = String(b.type || '').toLowerCase();
  if (!['s3', 'sftp'].includes(type)) return fail(res, 400, 'Tipo de remoto inválido (s3 | sftp).');
  const remote_path = String(b.remote_path || '').trim();
  const auto_upload = b.auto_upload ? 1 : 0;
  const retention_days = Number.isInteger(+b.retention_days) && +b.retention_days > 0 ? +b.retention_days : 30;
  const encrypt_enabled = b.encrypt_enabled ? 1 : 0;
  const prev = queries.getBackupRemote.get();
  let previousCreds = {};
  if (prev && prev.type === type) {
    try { previousCreds = JSON.parse(decryptSecret(prev.config_enc)) || {}; } catch (_) {}
  }

  let creds;
  if (type === 's3') {
    const { endpoint, region, accessKey, secretKey } = b;
    creds = { endpoint: endpoint || previousCreds.endpoint, region: region || previousCreds.region, accessKey: accessKey || previousCreds.accessKey, secretKey: secretKey || previousCreds.secretKey };
    if (!creds.endpoint || !creds.region || !creds.accessKey || !creds.secretKey) return fail(res, 400, 'Credenciales S3 incompletas.');
  } else {
    const { host, user, password, keyContent } = b;
    const port = +b.port;
    creds = { host: host || previousCreds.host, port: Number.isInteger(port) ? port : previousCreds.port, user: user || previousCreds.user, password: password || previousCreds.password || null, keyContent: keyContent || previousCreds.keyContent || null };
    if (!creds.host || !creds.user || (!creds.password && !creds.keyContent)) return fail(res, 400, 'Credenciales SFTP incompletas.');
    if (!Number.isInteger(creds.port) || creds.port < 1 || creds.port > 65535) return fail(res, 400, 'Puerto SFTP inválido (1-65535).');
  }

  let crypt_pass_enc = null;
  if (encrypt_enabled) {
    const pass = String(b.crypt_pass || '');
    if (!pass && prev?.encrypt_enabled && prev.crypt_pass_enc) {
      crypt_pass_enc = prev.crypt_pass_enc;
    } else {
    if (pass.length < 8) return fail(res, 400, 'La passphrase de cifrado debe tener al menos 8 caracteres.');
    crypt_pass_enc = encryptSecret(pass);
    }
  }

  // Snapshot de la config actual para poder restaurarla si el test falla.
  const cfgRow = {
    type, config_enc: encryptSecret(JSON.stringify(creds)),
    remote_path, encrypt_enabled, crypt_pass_enc,
    auto_upload, retention_days, status: 'unconfigured',
  };
  // Guardar temporalmente para que testConnection pueda leerla.
  queries.saveBackupRemote.run(cfgRow);
  const t = await remote.testConnection();
  if (!t.ok) {
    // Restaurar la config anterior; si no había, limpiar.
    if (prev) {
      queries.saveBackupRemote.run({
        type: prev.type, config_enc: prev.config_enc, remote_path: prev.remote_path,
        encrypt_enabled: prev.encrypt_enabled, crypt_pass_enc: prev.crypt_pass_enc,
        auto_upload: prev.auto_upload, retention_days: prev.retention_days, status: prev.status,
      });
    } else {
      queries.clearBackupRemote.run();
    }
    audit(req.user?.username || 'system', clientIp(req), 'backup.remote.config', `${type} error`);
    return fail(res, 502, 'La conexión con el remoto falló: ' + t.message);
  }
  // Éxito: persistir con status 'ok'.
  queries.saveBackupRemote.run({ ...cfgRow, status: 'ok' });
  audit(req.user?.username || 'system', clientIp(req), 'backup.remote.config', `${type} ok`);
  ok(res, { status: 'ok' });
}));

router.post('/remote/test', wrap(async (req, res) => {
  const t = await remote.testConnection();
  audit(req.user?.username || 'system', clientIp(req), 'backup.remote.test', t.ok ? 'ok' : 'error');
  ok(res, t);
}));

router.delete('/remote', wrap(async (req, res) => {
  queries.clearBackupRemote.run();
  audit(req.user?.username || 'system', clientIp(req), 'backup.remote.clear', '');
  ok(res);
}));

// ── Subir un backup local al remoto ──────────────────────────
router.post('/:id(\\d+)/upload', wrap(async (req, res) => {
  const row = queries.getBackup.get(+req.params.id);
  if (!row) return fail(res, 404, 'Backup no encontrado');
  const r = await remote.uploadArchive({ filename: row.filename });
  audit(req.user?.username || 'system', clientIp(req), 'backup.remote.upload', `${row.filename} ${r.ok ? 'ok' : 'error'}`);
  if (!r.ok) return fail(res, 502, r.message || 'Subida fallida');
  ok(res);
}));

// ── Listar backups del remoto ────────────────────────────────
router.get('/remote/list', wrap(async (req, res) => {
  const r = await remote.listRemote();
  if (!r.ok) return fail(res, 502, r.message || 'No se pudo listar el remoto');
  ok(res, { items: r.items });
}));

// ── Restaurar un backup del remoto ───────────────────────────
router.post('/remote/:filename/restore', wrap(async (req, res) => {
  const filename = String(req.params.filename || '');
  if (!B.isValidBackupFilename(filename)) return fail(res, 400, 'Nombre de backup inválido');
  if (!tryLockBackup(res)) return;
  audit(req.user?.username || 'system', clientIp(req), 'backup.remote.restore', filename);
  startStream(res);
  try {
    res.write('☁️  Descargando desde el remoto...\n');
    const d = await remote.downloadArchive({ filename });
    if (!d.ok) { res.write('[error] ' + (d.message || 'descarga fallida') + '\n'); return res.end('\n__TXPL_DONE__1'); }
    // Cataloga (si aún no está) para que la UI lo vea local.
    if (!queries.getBackupByFilename.get(filename)) {
      const size = require('fs').statSync(require('path').join(B.BACKUP_DIR, filename)).size;
      queries.insertBackup.run({ filename, created_at: new Date().toISOString(), size_bytes: size, kind: 'full', scope: '[]', origin: 'remote-restore', status: 'ok', notes: null });
    }
    await restoreWhole(filename, (t) => res.write(t));
    res.end('\n__TXPL_DONE__0');
  } catch (e) {
    res.write('[error] ' + e.message + '\n');
    res.end('\n__TXPL_DONE__1');
  } finally {
    unlockBackup();
  }
}));

// ── Borrar un backup del remoto ──────────────────────────────
router.delete('/remote/:filename', wrap(async (req, res) => {
  const filename = String(req.params.filename || '');
  if (!B.isValidBackupFilename(filename)) return fail(res, 400, 'Nombre de backup inválido');
  const r = await remote.deleteRemote({ filename });
  audit(req.user?.username || 'system', clientIp(req), 'backup.remote.delete', `${filename} ${r.ok ? 'ok' : 'error'}`);
  if (!r.ok) return fail(res, 502, r.message || 'Borrado fallido');
  ok(res);
}));

module.exports = router;
