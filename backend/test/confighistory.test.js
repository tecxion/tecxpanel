'use strict';

// Historial de configuración: validación del .env y deshacer cambios de .env
// y de tareas cron. Express real + BD temporal; crontab sustituido.
const fs = require('fs');
const os = require('os');
const path = require('path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-confhist-'));
process.env.TXPL_DIR = TMP;
process.env.TXPL_DB = path.join(TMP, 'test.db');

const test = require('node:test');
const { before, after } = test;
const assert = require('node:assert/strict');
const express = require('express');
const helpers = require('../lib/helpers');
const { db, queries } = require('../database');
const { validateEnv } = require('../lib/confighistory');
require('../lib/crypto').initEncryption('clave-de-test-con-mas-de-32-caracteres!!');

// Las rutas desestructuran run/runSafe al cargarse: se sustituyen ANTES de requerirlas.
helpers.runSafe = async () => ({ ok: true, stdout: '', stderr: '' });
helpers.run = async () => ({ stdout: '' });

let server, base;
const call = async (method, url, body) => {
  const r = await fetch(base + url, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};

before(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => { req.user = { username: 't' }; next(); });
  app.use('/api/apps', require('../routes/apps'));
  app.use('/api/cron', require('../routes/cron'));
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server.close(); db.close(); fs.rmSync(TMP, { recursive: true, force: true }); });

test('validateEnv: errores, avisos y valores multilínea', () => {
  assert.deepEqual(validateEnv('# c\n\nA=1\nexport B = "x y"\nC="l1\nl2"\n'), { errors: [], warnings: [] });
  const r = validateEnv('A=1\nsin igual\n1X=2\nA=3\nD="abierta');
  assert.equal(r.errors.length, 3);
  assert.match(r.errors[0], /Línea 2/);
  assert.match(r.errors[1], /1X/);
  assert.match(r.errors[2], /no se cierra/);
  assert.match(r.warnings[0], /A ya estaba en la línea 1/);
});

test('.env: rechaza errores, guarda la versión anterior y la restaura', async () => {
  const dir = path.join(TMP, 'app1'); fs.mkdirSync(dir);
  const id = queries.insertApp.run({
    name: 'app1', type: 'nodejs', path: dir, start_cmd: null, port: null, domain: null,
    pm2_name: 'txpl-app-app1', status: 'stopped', git_repo: null, git_branch: null, webhook_secret: null, git_token: null,
  }).lastInsertRowid;

  assert.equal((await call('PUT', `/apps/${id}/env`, { content: 'mal' })).status, 400);
  assert.equal(fs.existsSync(path.join(dir, '.env')), false);

  await call('PUT', `/apps/${id}/env`, { content: 'A=1' });
  await call('PUT', `/apps/${id}/env`, { content: 'A=2' });
  const { body } = await call('GET', `/apps/${id}/env/history`);
  assert.deepEqual(body.history.map((h) => h.label), ['Antes de guardar', 'Antes de guardar']);
  // Cifrado en la BD
  assert.match(queries.getConfigHistory.get(body.history[0].id).data, /^enc:v1:/);

  const v1 = body.history[0].id; // guardado antes de escribir A=2 → contenía A=1
  assert.equal((await call('GET', `/apps/${id}/env/history/${v1}`)).body.content, 'A=1');
  await call('POST', `/apps/${id}/env/history/${v1}/restore`);
  assert.equal(fs.readFileSync(path.join(dir, '.env'), 'utf8'), 'A=1');

  // La primera versión era "no existía": restaurarla borra el .env.
  const first = body.history[1].id;
  await call('POST', `/apps/${id}/env/history/${first}/restore`);
  assert.equal(fs.existsSync(path.join(dir, '.env')), false);
  assert.equal((await call('POST', `/apps/999/env/history/${first}/restore`)).status, 404);
});

test('cron: deshacer edición, borrado y creación', async () => {
  const job = { name: 'copia', command: 'echo 1', minute: '0', hour: '3', dom: '*', month: '*', dow: '*' };
  const id = (await call('POST', '/cron', job)).body.id;
  await call('PUT', `/cron/${id}`, { ...job, command: 'echo 2' });
  let h = (await call('GET', '/cron/history')).body.history;
  assert.equal(h[0].label, 'Antes de editar «copia»');

  await call('POST', `/cron/history/${h[0].id}/restore`);
  assert.equal(queries.getCronJob.get(id).command, 'echo 1');

  await call('DELETE', `/cron/${id}`);
  h = (await call('GET', '/cron/history')).body.history;
  await call('POST', `/cron/history/${h[0].id}/restore`);
  assert.equal(queries.getCronJob.get(id).name, 'copia');

  const created = h.find((x) => x.label === 'Antes de crear «copia»');
  await call('POST', `/cron/history/${created.id}/restore`);
  assert.equal(queries.getCronJob.get(id), undefined);
});
