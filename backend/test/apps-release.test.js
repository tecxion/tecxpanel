'use strict';

// Versiones de una app (lib/apps/release): copia, vuelta automática si falla
// y cambio de versión. Carpetas reales en un directorio temporal.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const rel = require('../lib/apps/release');

function mkApp() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-rel-'));
  const app = path.join(base, 'miapp');
  fs.mkdirSync(app);
  fs.writeFileSync(path.join(app, 'code.js'), 'v1');
  fs.writeFileSync(path.join(app, '.env'), 'A=1');
  return app;
}
const read = (app, f = 'code.js') => fs.readFileSync(path.join(app, f), 'utf8');

test('puros: stamp, nombres válidos y poda', () => {
  assert.equal(rel.stamp(new Date('2026-12-01T15:30:07Z')), '20261201-153007');
  assert.ok(rel.isReleaseName('20261201-153007'));
  assert.ok(rel.isReleaseName('20261201-153007-fallida'));
  assert.ok(!rel.isReleaseName('../etc'));
  assert.ok(!rel.isReleaseName('20261201-153007-otra'));
  assert.deepEqual(rel.toPrune(['20260101-000000', '20260103-000000', '20260102-000000'], 2), ['20260101-000000']);
  assert.equal(rel.releasesDir('/var/www/miapp'), '/var/www/.txpl-releases/miapp');
});

test('withRollback: si la actualización falla vuelve sola a la versión guardada', async () => {
  const app = mkApp();
  await assert.rejects(
    rel.withRollback(app, async () => { fs.writeFileSync(path.join(app, 'code.js'), 'v2-rota'); throw new Error('build'); }),
    (e) => e.message === 'build' && e.restored === true,
  );
  assert.equal(read(app), 'v1');
  assert.deepEqual(rel.listReleases(app).map((n) => n.endsWith('-fallida')), [true]);
});

test('withRollback ok + activate: vuelta atrás instantánea conservando el .env actual', async () => {
  const app = mkApp();
  await rel.withRollback(app, async () => { fs.writeFileSync(path.join(app, 'code.js'), 'v2'); });
  assert.equal(read(app), 'v2');
  fs.writeFileSync(path.join(app, '.env'), 'A=2');

  const [saved] = rel.listReleases(app);
  const aside = rel.activate(app, saved, 'descartada');
  assert.equal(read(app), 'v1');
  assert.equal(read(app, '.env'), 'A=2');
  assert.match(aside, /-descartada$/);
  assert.equal(fs.readFileSync(path.join(rel.releasesDir(app), aside, 'code.js'), 'utf8'), 'v2');
  assert.throws(() => rel.activate(app, '20000101-000000', 'descartada'), /no existe/);
});

test('exclusive: un segundo despliegue a la vez se rechaza con 409', async () => {
  let release;
  const first = rel.exclusive('/x', () => new Promise((r) => { release = r; }));
  await assert.rejects(rel.exclusive('/x', async () => {}), (e) => e.http === 409);
  release();
  await first;
  await rel.exclusive('/x', async () => {});
});
