'use strict';

// Catálogo multicontenedor: puertos forzados a 127.0.0.1 (Docker se salta UFW),
// detección de puertos expuestos, .env fusionado y recetas completas.
const fs = require('fs');
const os = require('os');
const path = require('path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-compose-'));
process.env.TXPL_DIR = TMP;
process.env.TXPL_DB = path.join(TMP, 'test.db');

const test = require('node:test');
const assert = require('node:assert/strict');
const run = require('../lib/common/run');
let exposed = false;
const calls = [];
run.runSafe = async (cmd, args) => {
  calls.push([cmd, ...args].join(' '));
  if (args.includes('config')) {
    const ports = [{ target: 3000, published: '8100', host_ip: exposed ? '0.0.0.0' : '127.0.0.1' }];
    return { ok: true, stdout: JSON.stringify({ services: { gitea: { ports } } }) };
  }
  return { ok: true, stdout: '', stderr: '' };
};
const { queries } = require('../database');
const composeEngine = require('../lib/catalog/compose-engine');
const { getEntry } = require('../lib/catalog');
const { bindLocalPorts, exposedPorts, mergeEnv, parseEnv, RECIPES } = require('../lib/catalog/compose');

test('bindLocalPorts ata a 127.0.0.1 solo los puertos, no los volúmenes ni los ya atados', () => {
  const yml = [
    'services:',
    '  api:',
    '    ports:',
    "      - '2283:2283'",
    '      - ${API_GW_HTTP_PORT:-${KONG_HTTP_PORT:-8000}}:8000/tcp',
    '      - "127.0.0.1:9000:9000"',
    '    volumes:',
    '      - ${UPLOAD_LOCATION}:/data',
    '  db:',
    '    ports:',
    '      - 5432',
    '    environment:',
    '      - A=1:2',
  ].join('\n');
  const out = bindLocalPorts(yml).split('\n');
  assert.equal(out[3], "      - '127.0.0.1:2283:2283'");
  assert.equal(out[4], '      - 127.0.0.1:${API_GW_HTTP_PORT:-${KONG_HTTP_PORT:-8000}}:8000/tcp');
  assert.equal(out[5], '      - "127.0.0.1:9000:9000"');
  assert.equal(out[7], '      - ${UPLOAD_LOCATION}:/data');
  assert.equal(out[10], '      - 5432'); // sin publicar en el host
  assert.equal(out[12], '      - A=1:2');
});

test('exposedPorts encuentra lo publicado fuera de 127.0.0.1', () => {
  const cfg = { services: {
    web: { ports: [{ target: 80, published: '8100', host_ip: '127.0.0.1' }] },
    db: { ports: [{ target: 5432, published: '5432' }, { target: 6543, published: '6543', host_ip: '0.0.0.0' }] },
    worker: {},
  } };
  assert.deepEqual(exposedPorts(cfg), ['db:5432', 'db:6543']);
  assert.deepEqual(exposedPorts({ services: { web: cfg.services.web } }), []);
});

test('mergeEnv sustituye las claves del ejemplo y añade las nuevas; parseEnv las lee', () => {
  const out = mergeEnv('# comentario\nDB_PASSWORD=postgres\nTZ=\n', { DB_PASSWORD: 'x+y/z=', NUEVA: 1 });
  assert.equal(out, '# comentario\nDB_PASSWORD=x+y/z=\nTZ=\nNUEVA=1\n');
  assert.deepEqual(parseEnv(out), { DB_PASSWORD: 'x+y/z=', TZ: '', NUEVA: '1' });
});

test('recetas: cada una da su puerto web y secretos distintos en cada instalación', () => {
  let n = 0;
  const ctx = { ports: [8101, 8102, 8103], url: 'https://x.es', host: 'x.es', hex: (k) => `h${k}-${n++}`, b64: (k) => `b${k}-${n++}` };
  for (const [id, r] of Object.entries(RECIPES)) {
    assert.ok(r.templates || r.download || r.git, `${id}: sin ficheros`);
    assert.ok(r.fixedPort || r.ports >= 1, `${id}: sin puerto web`);
    const env = r.env(ctx);
    for (const [k, v] of Object.entries(env)) assert.ok(v !== undefined && !/\s/.test(String(v)), `${id}: ${k} vacío o con espacios`);
    for (const t of Object.values(r.templates || {})) {
      for (const line of t.split('\n').filter((l) => /^\s*- "?[\d$].*:\d+"?$/.test(l))) assert.match(line, /127\.0\.0\.1:/, `${id}: ${line}`);
    }
  }
  assert.equal(RECIPES.supabase.env(ctx).API_EXTERNAL_URL, 'https://x.es/auth/v1');
  assert.notEqual(RECIPES.minio.env(ctx).MINIO_ROOT_PASSWORD, RECIPES.minio.env(ctx).MINIO_ROOT_PASSWORD);
});

test('installCompose: .env 0600, registro en BD, no pisa datos previos y deshace si hay puertos expuestos', async () => {
  const deps = { findFreePort: async (p) => p, setupProxy: async () => {} };
  const out = [];
  const write = (t) => out.push(t);
  const entry = getEntry('gitea');

  exposed = true;
  assert.equal(await composeEngine.installCompose(entry, { domain: null, ssl: false }, write, deps), 1);
  assert.match(out.join(''), /Puertos expuestos/);
  assert.ok(!fs.existsSync(composeEngine.appDir('gitea'))); // limpiado
  assert.ok(!calls.some((c) => c.includes(' up ')));

  exposed = false;
  assert.equal(await composeEngine.installCompose(entry, { domain: 'git.x.es', ssl: true }, write, deps), 0);
  const env = path.join(composeEngine.appDir('gitea'), '.env');
  assert.equal(fs.statSync(env).mode & 0o777, 0o600);
  assert.match(fs.readFileSync(env, 'utf8'), /ROOT_URL=https:\/\/git\.x\.es\//);
  assert.equal(queries.getCatalogInstall.get('gitea').mode, 'compose');
  assert.ok(calls.some((c) => c === 'docker compose -p txpl-app-gitea up -d --remove-orphans'));

  queries.deleteCatalogInstall.run('gitea');
  await assert.rejects(composeEngine.installCompose(entry, { domain: null, ssl: false }, write, deps), /instalación anterior/);
  assert.ok(fs.existsSync(env)); // los datos previos siguen ahí
});
