'use strict';

// Copias incrementales: helpers puros de restic + activación con restic y remoto falsos.
const fs = require('fs');
const os = require('os');
const path = require('path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-restic-'));
process.env.TXPL_DIR = TMP;
process.env.TXPL_DB = path.join(TMP, 'test.db');

const test = require('node:test');
const assert = require('node:assert/strict');
require('../lib/crypto').initEncryption('clave-de-test-con-mas-de-32-caracteres!!');
const R = require('../lib/restic');
const { rawPath, appTarArgs } = require('../lib/backups/commands');

test('helpers puros: repositorio, contraseña, ids y piezas sin comprimir', () => {
  assert.equal(R.repoFor('txpl:bucket/copias/'), 'rclone:txpl:bucket/copias/restic');
  assert.equal(R.repoFor('txpl:'), 'rclone:txpl:restic');
  assert.equal(R.repoFor('txplcrypt:'), 'rclone:txplcrypt:restic');
  assert.ok(R.isValidRepoPassword('x'.repeat(12)) && !R.isValidRepoPassword('corta') && !R.isValidRepoPassword(null));
  assert.ok(R.isSnapshotId('a1b2c3d4') && !R.isSnapshotId('../x') && !R.isSnapshotId('A1B2C3D4'));
  assert.deepEqual(R.backupArgs().slice(-1), [R.STAGE_DIR]);
  assert.ok(R.forgetArgs().includes('--prune'));
  assert.equal(rawPath('db/mysql/tienda.sql.gz'), 'db/mysql/tienda.sql');
  assert.equal(rawPath('apps/web.tar.gz'), 'apps/web.tar');
  assert.equal(rawPath('panel/txpl.db'), 'panel/txpl.db');
  assert.equal(appTarArgs('/var/www/web', '/t/web.tar', { gzip: false }).args[0], '-cf');
  assert.equal(appTarArgs('/var/www/web', '/t/web.tar.gz').args[0], '-czf');
  assert.ok(R.isWrongPassword('Fatal: wrong password or no key found'));
});

test('parseSnapshots: ordena, descarta basura y lee el resumen si lo hay', () => {
  const id1 = 'a'.repeat(64); const id2 = 'b'.repeat(64);
  const out = R.parseSnapshots(JSON.stringify([
    { id: id1, short_id: 'aaaaaaaa', time: '2026-12-01T03:00:00Z' },
    { id: id2, time: '2026-12-03T03:00:00Z', summary: { total_bytes_processed: 500, data_added: 20 } },
    { id: '../malo', time: 'x' },
  ]));
  assert.deepEqual(out.map((s) => s.short), ['bbbbbbbb', 'aaaaaaaa']);
  assert.deepEqual([out[0].size, out[0].added, out[1].size], [500, 20, null]);
  assert.deepEqual(R.parseSnapshots('no json'), []);
});

test('enable: crea el repo si no existe, reutiliza uno abierto y rechaza otra contraseña', async () => {
  const run = require('../lib/common/run');
  let repo = null; // contraseña del repositorio «remoto» falso
  const calls = [];
  run.runSafe = async (cmd, args, opts = {}) => {
    calls.push([cmd, ...args].join(' '));
    if (cmd !== 'restic' || args[0] === 'version') return { ok: true, stdout: '', stderr: '' };
    const pass = opts.env.RESTIC_PASSWORD;
    assert.equal(opts.env.RESTIC_REPOSITORY, 'rclone:txpl:copias/restic');
    if (args[0] === 'cat') return repo === null ? { ok: false, stderr: 'Is there a repository at the following location?' }
      : repo === pass ? { ok: true, stdout: '{}' } : { ok: false, stderr: 'Fatal: wrong password or no key found' };
    if (args[0] === 'init') { repo = pass; return { ok: true, stdout: 'created' }; }
    return { ok: false, stderr: 'inesperado' };
  };
  const remote = require('../lib/backups/remote');
  remote.buildEnv = async () => ({ env: { RCLONE_CONFIG_TXPL_TYPE: 's3' }, cleanup: async () => {}, remote: 'txpl:copias' });
  const engine = require('../lib/restic/engine');
  const { queries } = require('../database');

  await assert.rejects(engine.enable('x'.repeat(12)), /destino remoto/);
  queries.saveBackupRemote.run({ type: 's3', config_enc: 'x', remote_path: 'copias', encrypt_enabled: 0, crypt_pass_enc: null, auto_upload: 0, retention_days: 30, status: 'ok' });
  await assert.rejects(engine.enable('corta'), (e) => e.http === 400);

  assert.deepEqual(await engine.enable('contraseña-larga-1'), { created: true });
  assert.ok(engine.isEnabled());
  const stored = queries.getPanelFlag.get('restic_pass').value;
  assert.ok(stored.startsWith('enc:v1:') && !stored.includes('contraseña'));
  assert.deepEqual(await engine.enable('contraseña-larga-1'), { created: false });
  await assert.rejects(engine.enable('otra-contraseña-2'), (e) => e.http === 400 && /no las abre/.test(e.message));
  assert.equal(calls.filter((c) => c.startsWith('restic init')).length, 1);

  engine.disable();
  assert.ok(!engine.isEnabled());
  await assert.rejects(engine.listSnapshots(), (e) => e.http === 400);
  await assert.rejects(engine.materialize('../../etc', null), (e) => e.http === 400);
});
