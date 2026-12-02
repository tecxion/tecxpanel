'use strict';

// Staging de sitios: wp-config.php adaptado, vhost noindex y publicar/deshacer
// con carpetas reales en un directorio temporal.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const st = require('../lib/staging');
const { publish, undoPublish, hasPrevious } = require('../lib/staging/engine');

const WP = `<?php
define( 'DB_NAME', 'tienda' );
define( 'DB_USER', 'tienda_u' );
define( 'DB_PASSWORD', 'secreto' );
define( 'DB_HOST', 'localhost' );
define('WP_HOME', 'https://tienda.es');
$table_prefix = 'wp_';
require_once ABSPATH . 'wp-settings.php';
`;

test('wpDbName y wpConfigForStaging: base y dominio propios del staging', () => {
  assert.equal(st.wpDbName(WP), 'tienda');
  assert.equal(st.wpDbName('<?php echo 1;'), null);
  const out = st.wpConfigForStaging(WP, { name: 'tienda_stg', user: 'txpl_tienda_stg', password: "a'b", host: 'staging.tienda.es' });
  assert.equal(st.wpDbName(out), 'tienda_stg');
  assert.match(out, /define\( 'DB_USER', 'txpl_tienda_stg' \)/);
  assert.match(out, /define\( 'DB_PASSWORD', 'a\\'b' \)/); // comilla escapada para PHP
  assert.doesNotMatch(out, /https:\/\/tienda\.es/); // el WP_HOME de producción desaparece
  assert.match(out, /'WP_HOME', .*':\/\/staging\.tienda\.es'/);
  assert.ok(out.startsWith('<?php\n// TecXPaneL staging'));
  assert.match(out, /\$table_prefix = 'wp_';/);
});

test('withNoindex marca cada bloque server y stagingDbName cabe en un nombre válido', () => {
  const conf = 'server {\n    listen 80;\n}\nserver {\n    listen 443;\n}\n';
  assert.equal(st.withNoindex(conf).split('X-Robots-Tag').length - 1, 2);
  assert.equal(st.stagingDbName('tienda'), 'tienda_stg');
  assert.ok(st.stagingDbName('x'.repeat(40)).length <= 40);
});

test('publish conserva config y subidas de producción; undoPublish lo revierte', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-stg-'));
  const prod = path.join(base, 'tienda.es', 'public');
  const stg = path.join(base, 'staging.tienda.es', 'public');
  const w = (p, c) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); };
  w(path.join(prod, 'index.php'), 'v1');
  w(path.join(prod, 'wp-config.php'), 'config-prod');
  w(path.join(prod, 'wp-content/uploads/foto-nueva.jpg'), 'prod');
  w(path.join(stg, 'index.php'), 'v2');
  w(path.join(stg, 'wp-config.php'), 'config-staging');
  w(path.join(stg, 'wp-content/uploads/foto-vieja.jpg'), 'stg');

  const kept = await publish(stg, prod);
  const r = (f) => fs.readFileSync(path.join(prod, f), 'utf8');
  assert.equal(r('index.php'), 'v2');
  assert.equal(r('wp-config.php'), 'config-prod');
  assert.equal(r('wp-content/uploads/foto-nueva.jpg'), 'prod');
  assert.equal(r('wp-content/uploads/foto-vieja.jpg'), 'stg');
  assert.deepEqual(kept, ['wp-config.php', 'wp-content/uploads/']);
  assert.ok(hasPrevious(prod));

  await undoPublish(prod);
  assert.equal(r('index.php'), 'v1');
  await undoPublish(prod); // repetirlo rehace la publicación
  assert.equal(r('index.php'), 'v2');
});
