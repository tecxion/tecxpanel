'use strict';

// Wildcard por DNS-01: helpers puros y llamadas a Cloudflare / IONOS con fetch
// sustituido (sin red). BD temporal para la credencial cifrada.
const fs = require('fs');
const os = require('os');
const path = require('path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-dnsapi-'));
process.env.TXPL_DIR = TMP;
process.env.TXPL_DB = path.join(TMP, 'test.db');

const test = require('node:test');
const assert = require('node:assert/strict');
require('../lib/crypto').initEncryption('clave-de-test-con-mas-de-32-caracteres!!');
const { queries } = require('../database');
const d = require('../lib/dnsapi');
const engine = require('../lib/dnsapi/engine');

test('helpers: zonas candidatas, cobertura del wildcard y comando del hook', () => {
  assert.deepEqual(d.zoneCandidates('_acme-challenge.a.b.es'), ['_acme-challenge.a.b.es', 'a.b.es', 'b.es']);
  assert.equal(d.acmeName('*.b.es'), '_acme-challenge.b.es');
  assert.deepEqual(d.pickZone([{ id: 1, name: 'b.es' }, { id: 2, name: 'a.b.es' }], '_acme-challenge.a.b.es'), { id: 2, name: 'a.b.es' });
  assert.equal(d.pickZone([{ id: 1, name: 'otro.es' }], '_acme-challenge.b.es'), null);
  assert.ok(d.coversDomain(['b.es', '*.b.es'], 'blog.b.es'));
  assert.ok(d.coversDomain(['b.es', '*.b.es'], 'b.es'));
  assert.ok(!d.coversDomain(['b.es', '*.b.es'], 'x.blog.b.es'));
  assert.ok(!d.coversDomain(['b.es', '*.b.es'], 'nob.es'));
  assert.equal(d.txtValue('"abc"'), 'abc');
  assert.ok(d.isValidCredential('cloudflare', 'a'.repeat(40)));
  assert.ok(!d.isValidCredential('cloudflare', 'con espacios y ; raro'));
  assert.ok(d.isValidCredential('ionos', 'prefijo123.Secreto_-x'));
  assert.ok(!d.isValidCredential('ionos', 'sin-punto'));
  assert.equal(d.hookCommand('ionos', 'auth', { node: '/usr/bin/node', script: '/opt/txpl/h.js' }), "'/usr/bin/node' '/opt/txpl/h.js' ionos auth");
  assert.throws(() => d.hookCommand('ionos', 'rm -rf'));
  assert.throws(() => d.hookCommand('ionos', 'auth', { node: "/x'; rm", script: '/h.js' }));
});

// fetch falso: registra las llamadas y responde según la ruta.
function fakeFetch(routes) {
  const calls = [];
  global.fetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', body: opts.body && JSON.parse(opts.body), headers: opts.headers });
    const key = Object.keys(routes).find((k) => `${opts.method || 'GET'} ${url}`.includes(k));
    const body = key ? routes[key] : {};
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  return calls;
}

test('Cloudflare: guarda la credencial cifrada, crea el TXT en su zona y lo borra', async () => {
  const token = 'cf' + 'x'.repeat(38);
  let calls = fakeFetch({ 'GET https://api.cloudflare.com/client/v4/zones?per_page=1': { result: [] } });
  await engine.saveCredential('cloudflare', token);
  assert.notEqual(queries.getDnsApi.get('cloudflare').credentials, token); // cifrada
  assert.equal(calls[0].headers.Authorization, `Bearer ${token}`);

  calls = fakeFetch({
    'zones?name=_acme': { result: [] },
    'zones?name=tienda.es': { result: [{ id: 'z1', name: 'tienda.es' }] },
  });
  assert.equal(await engine.addTxt('cloudflare', '_acme-challenge.tienda.es', 'val'), 'tienda.es');
  const post = calls.find((c) => c.method === 'POST');
  assert.match(post.url, /zones\/z1\/dns_records$/);
  assert.deepEqual(post.body, { type: 'TXT', name: '_acme-challenge.tienda.es', content: 'val', ttl: 60 });

  calls = fakeFetch({
    'zones?name=tienda.es': { result: [{ id: 'z1', name: 'tienda.es' }] },
    'GET https://api.cloudflare.com/client/v4/zones/z1/dns_records?type=TXT': { result: [{ id: 'r1', content: '"val"' }, { id: 'r2', content: 'otro' }] },
  });
  await engine.removeTxt('cloudflare', '_acme-challenge.tienda.es', 'val');
  assert.deepEqual(calls.filter((c) => c.method === 'DELETE').map((c) => c.url.split('/').pop()), ['r1']); // solo el suyo
});

test('IONOS: crea el TXT en la zona correcta y borra solo el suyo', async () => {
  fakeFetch({ 'GET https://api.hosting.ionos.com/dns/v1/zones': [] });
  await engine.saveCredential('ionos', 'pre.secreto');
  const zones = [{ id: 'a', name: 'otra.es' }, { id: 'b', name: 'tienda.es' }];
  let calls = fakeFetch({ 'GET https://api.hosting.ionos.com/dns/v1/zones': zones });
  await engine.addTxt('ionos', '_acme-challenge.tienda.es', 'val');
  const post = calls.find((c) => c.method === 'POST');
  assert.match(post.url, /zones\/b\/records$/);
  assert.equal(post.body[0].content, 'val');
  assert.equal(post.headers['X-API-Key'], 'pre.secreto');

  calls = fakeFetch({
    'zones/b?recordName': { records: [{ id: 'r9', content: '"val"' }, { id: 'r8', content: 'ajeno' }] },
    'GET https://api.hosting.ionos.com/dns/v1/zones': zones,
  });
  await engine.removeTxt('ionos', '_acme-challenge.tienda.es', 'val');
  assert.deepEqual(calls.filter((c) => c.method === 'DELETE').map((c) => c.url.split('/').pop()), ['r9']);
});

test('una credencial con formato inválido no llega a la API', async () => {
  const calls = fakeFetch({});
  await assert.rejects(engine.saveCredential('ionos', 'mal formato'), /formato/);
  await assert.rejects(engine.saveCredential('godaddy', 'x'), /no soportado/);
  assert.equal(calls.length, 0);
});

test('registros: valida tipo, nombre y contenido y normaliza al FQDN de la zona', () => {
  const v = (r) => d.validateRecord(r, 'tienda.es');
  assert.deepEqual(v({ type: 'a', name: 'www', content: '203.0.113.5' }).rec, { type: 'A', name: 'www.tienda.es', content: '203.0.113.5', ttl: 3600, prio: 0, proxied: false });
  assert.equal(v({ type: 'A', name: '@', content: '203.0.113.5', proxied: true }).rec.proxied, true);
  assert.equal(v({ type: 'MX', name: '', content: 'mail.tienda.es.', prio: 5 }).rec.content, 'mail.tienda.es');
  assert.equal(v({ type: 'TXT', name: 'tienda.es', content: 'v=spf1 mx ~all' }).rec.name, 'tienda.es');
  assert.ok(v({ type: 'CAA', name: '@', content: '0 issue "letsencrypt.org"' }).ok);
  for (const bad of [
    { type: 'NS', name: '@', content: 'ns1.x.es' }, { type: 'A', name: 'www', content: '999.1.1.1' },
    { type: 'AAAA', name: 'www', content: '1.2.3.4' }, { type: 'CNAME', name: '@', content: 'x.com' },
    { type: 'A', name: 'a b', content: '1.2.3.4' }, { type: 'TXT', name: 'x', content: 'a\nb' },
    { type: 'A', name: 'www', content: '1.2.3.4', ttl: 5 }, { type: 'MX', name: '@', content: 'mail.x.es', prio: -1 },
  ]) assert.ok(!v(bad).ok, JSON.stringify(bad));
  assert.ok(d.isApiId('023e105f4ecef8ad9ca31a8372d0c353') && d.isApiId('11af3414-ebba-11e9-8df5-66fbe8a334b4'));
  assert.ok(!d.isApiId('../zones') && !d.isApiId('a/b'));
});

test('registros Cloudflare: lista paginada, crea, edita con PATCH y no toca los NS', async () => {
  const Z = 'https://api.cloudflare.com/client/v4/zones';
  const recs = [
    { id: 'r1', type: 'A', name: 'tienda.es', content: '1.1.1.1', ttl: 1, proxied: true },
    { id: 'r2', type: 'NS', name: 'tienda.es', content: 'ns.cf.com', ttl: 3600 },
  ];
  let calls = fakeFetch({
    [`GET ${Z}?per_page=50&page=1`]: { result: [{ id: 'z1', name: 'tienda.es' }], result_info: { total_pages: 1 } },
    [`GET ${Z}/z1/dns_records?per_page=500&page=1`]: { result: recs, result_info: { total_pages: 1 } },
  });
  const { zone, records } = await engine.listRecords('cloudflare', 'z1');
  assert.equal(zone.name, 'tienda.es');
  assert.deepEqual(records.map((r) => [r.id, r.editable, r.proxied]), [['r1', true, true], ['r2', false, false]]);

  calls.length = 0;
  await engine.createRecord('cloudflare', 'z1', { type: 'MX', name: '@', content: 'mail.tienda.es', prio: 10 });
  const post = calls.find((c) => c.method === 'POST');
  assert.deepEqual(post.body, { type: 'MX', name: 'tienda.es', content: 'mail.tienda.es', ttl: 3600, proxied: false, priority: 10 });

  calls.length = 0;
  await engine.updateRecord('cloudflare', 'z1', 'r1', { content: '2.2.2.2', proxied: true, type: 'TXT', name: 'otro' });
  const patch = calls.find((c) => c.method === 'PATCH');
  assert.match(patch.url, /dns_records\/r1$/);
  assert.deepEqual(patch.body, { content: '2.2.2.2', ttl: 1, proxied: true }); // tipo y nombre no cambian

  await assert.rejects(engine.deleteRecord('cloudflare', 'z1', 'r2'), (e) => e.http === 400);
  await assert.rejects(engine.deleteRecord('cloudflare', 'z1', 'nada'), (e) => e.http === 404);
  await assert.rejects(engine.listRecords('cloudflare', 'zx'), (e) => e.http === 404);
  await assert.rejects(engine.listRecords('cloudflare', '../x'), (e) => e.http === 400);
  calls.length = 0;
  await engine.deleteRecord('cloudflare', 'z1', 'r1');
  assert.ok(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/z1/dns_records/r1')));
});

test('registros IONOS: crea en array, edita con PUT y nunca marca proxy', async () => {
  const B = 'https://api.hosting.ionos.com/dns/v1/zones';
  const calls = fakeFetch({
    [`GET ${B}/b`]: { records: [{ id: 'i1', type: 'A', name: 'www.tienda.es', content: '1.1.1.1', ttl: 3600, prio: 0 }] },
    [`GET ${B}`]: [{ id: 'b', name: 'tienda.es' }],
  });
  await engine.createRecord('ionos', 'b', { type: 'A', name: 'blog', content: '203.0.113.9', proxied: true });
  assert.deepEqual(calls.find((c) => c.method === 'POST').body, [{ name: 'blog.tienda.es', type: 'A', content: '203.0.113.9', ttl: 3600, prio: 0, disabled: false }]);
  await engine.updateRecord('ionos', 'b', 'i1', { content: '203.0.113.10', ttl: 600 });
  const put = calls.find((c) => c.method === 'PUT');
  assert.match(put.url, /zones\/b\/records\/i1$/);
  assert.deepEqual(put.body, { content: '203.0.113.10', ttl: 600, prio: 0, disabled: false });
});
