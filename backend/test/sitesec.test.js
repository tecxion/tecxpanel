'use strict';

// Seguridad por sitio: reglas de Nginx generadas, include idempotente en el vhost
// y vuelta atrás si `nginx -t` las rechaza. runSafe sustituido (sin Nginx real).
const fs = require('fs');
const os = require('os');
const path = require('path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-sitesec-'));
process.env.TXPL_DIR = TMP;
process.env.TXPL_DB = path.join(TMP, 'test.db');

const test = require('node:test');
const assert = require('node:assert/strict');
const run = require('../lib/common/run');
let nginxOk = true;
const calls = [];
run.runSafe = async (cmd, args) => { calls.push([cmd, ...args].join(' ')); return cmd === 'nginx' ? { ok: nginxOk, stderr: nginxOk ? '' : 'nginx: [emerg] unknown directive' } : { ok: true }; };
const { queries } = require('../database');
const s = require('../lib/sitesec');
const engine = require('../lib/sitesec/engine');

test('normalizeSecurity valida y normaliza', () => {
  assert.deepEqual(s.normalizeSecurity({ rate: 10, waf: 1, geo: { mode: 'block', countries: 'cn, ru ,CN' } }),
    { rate: 10, waf: true, geo: { mode: 'block', countries: ['CN', 'RU'] } });
  assert.deepEqual(s.normalizeSecurity({}), { rate: 0, waf: false, geo: { mode: 'off', countries: [] } });
  assert.throws(() => s.normalizeSecurity({ rate: -1 }), /inválido/);
  assert.throws(() => s.normalizeSecurity({ geo: { mode: 'block', countries: 'ESP' } }), /Países/);
  assert.throws(() => s.normalizeSecurity({ geo: { mode: 'allow', countries: '' } }), /al menos un país/);
  assert.throws(() => s.normalizeSecurity({ geo: { mode: 'block', countries: ['E"S'] } }));
  assert.equal(s.parseSecurity('basura').rate, 0);
});

test('reglas: límite, países (respetando Let\'s Encrypt) y WAF; conf http con zonas y GeoIP', () => {
  const sec = s.normalizeSecurity({ rate: 5, waf: true, geo: { mode: 'allow', countries: ['ES', 'PT'] } });
  const r = s.buildRules(7, sec);
  assert.match(r, /limit_req zone=txpl_site_7 burst=20 nodelay;/);
  assert.match(r, /if \(\$txpl_country !~ "\^\(ES\|PT\)\$"\)/);
  assert.match(r, /\.well-known/);
  assert.match(r, /sqlmap/);
  assert.equal(s.buildRules(7, s.normalizeSecurity({})).includes('limit_req'), false);

  const http = s.buildHttpConf([{ id: 7, sec }, { id: 8, sec: s.normalizeSecurity({}) }], { geoip: true });
  assert.match(http, /zone=txpl_site_7:2m rate=5r\/s/);
  assert.doesNotMatch(http, /txpl_site_8/);
  assert.match(http, /geoip2 .*dbip-country-lite\.mmdb/);
  assert.doesNotMatch(s.buildHttpConf([{ id: 7, sec }], { geoip: false }), /geoip2/);
  assert.match(s.dbipUrl(new Date(Date.UTC(2026, 0, 5))), /dbip-country-lite-2026-01\.mmdb\.gz$/);
});

test('withSecurityInclude mete el include en cada server{} una sola vez', () => {
  const conf = 'server {\n    listen 443 ssl;\n}\nserver {\n    listen 80;\n    return 301 https://$host$request_uri;\n}\n';
  const once = s.withSecurityInclude(conf, 'a.es');
  assert.equal(once.split('include /etc/nginx/txpl-security/a.es/*.conf;').length - 1, 2);
  assert.equal(s.withSecurityInclude(once, 'a.es'), once);
});

test('apply escribe reglas + include y, si nginx -t falla, deja todo como estaba', async () => {
  Object.assign(engine.paths, {
    secDir: path.join(TMP, 'sec'), httpConf: path.join(TMP, 'txpl-security.conf'), vhostDir: path.join(TMP, 'vhosts'),
    geoipDb: path.join(TMP, 'none.mmdb'), geoipModule: path.join(TMP, 'none.so'),
  });
  fs.mkdirSync(engine.paths.vhostDir);
  const vhost = path.join(engine.paths.vhostDir, 'a.es');
  const original = 'server {\n    listen 80;\n    server_name a.es;\n}\n';
  fs.writeFileSync(vhost, original);
  const { lastInsertRowid: id } = queries.insertWebsite.run({ domain: 'a.es', type: 'html', php: 0, ssl: 0, status: 'active', listen_port: null, php_version: null, proxy_port: null, git_repo: null, git_branch: null, git_token: null, webhook_secret: null });
  const site = queries.getWebsite.get(id);
  const rules = path.join(engine.paths.secDir, 'a.es', 'rules.conf');

  await engine.apply(site, s.normalizeSecurity({ rate: 10, waf: true }));
  assert.match(fs.readFileSync(rules, 'utf8'), /limit_req zone=txpl_site_/);
  assert.match(fs.readFileSync(vhost, 'utf8'), /include .*a\.es\/\*\.conf;/);
  assert.match(fs.readFileSync(engine.paths.httpConf, 'utf8'), /rate=10r\/s/);
  assert.ok(calls.includes('systemctl reload nginx'));

  nginxOk = false;
  await assert.rejects(engine.apply(site, s.normalizeSecurity({ rate: 50 })), /no se ha cambiado nada/);
  assert.match(fs.readFileSync(engine.paths.httpConf, 'utf8'), /rate=10r\/s/); // restaurado

  // Sin la base de países no se aplica el bloqueo por país.
  nginxOk = true;
  await assert.rejects(engine.apply(site, s.normalizeSecurity({ geo: { mode: 'block', countries: ['CN'] } })), /base de países/);
  assert.notEqual(original, fs.readFileSync(vhost, 'utf8'));
});
