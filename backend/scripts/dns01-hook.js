'use strict';

// ============================================================
//  TecXPaneL — Hook de certbot para el reto DNS-01 (wildcard)
//
//  Uso (lo pone el panel en --manual-auth-hook / --manual-cleanup-hook):
//    node dns01-hook.js <cloudflare|ionos> <auth|cleanup>
//  certbot pasa CERTBOT_DOMAIN y CERTBOT_VALIDATION por entorno. Corre
//  también en las renovaciones automáticas (timer de certbot, sin el
//  panel delante), así que carga el .env y lee la credencial cifrada
//  de la BD del panel por su cuenta.
// ============================================================

const fs = require('fs');
const path = require('path');

const localEnv = path.resolve(__dirname, '../../.env');
const envPath = process.env.TXPL_ENV || (fs.existsSync(localEnv) ? localEnv : '/opt/txpl/.env');
require('dotenv').config({ path: envPath, quiet: true });
require('../lib/crypto').initEncryption(process.env.TXPL_SECRET_KEY || process.env.JWT_SECRET || '');

const { isProvider, acmeName } = require('../lib/dnsapi');
const engine = require('../lib/dnsapi/engine');

async function main() {
  const [provider, phase] = process.argv.slice(2);
  const domain = process.env.CERTBOT_DOMAIN || '';
  const value = process.env.CERTBOT_VALIDATION || '';
  if (!isProvider(provider) || !['auth', 'cleanup'].includes(phase) || !domain || !value) {
    throw new Error('Uso: dns01-hook.js <cloudflare|ionos> <auth|cleanup> (con CERTBOT_DOMAIN y CERTBOT_VALIDATION)');
  }
  const name = acmeName(domain);
  if (phase === 'cleanup') {
    await engine.removeTxt(provider, name, value);
    console.log(`TXT ${name} borrado.`);
    return;
  }
  const zone = await engine.addTxt(provider, name, value);
  console.log(`TXT ${name} creado en ${provider} (zona ${zone}).`);
  const ok = await engine.waitForTxt(zone, name, value, { log: (s) => console.log(s) });
  console.log(ok ? 'TXT visible en los DNS de la zona.' : 'El TXT aún no se ve en todos los DNS; se intenta igualmente.');
}

main().catch((e) => { console.error('✖ ' + e.message); process.exit(1); });
