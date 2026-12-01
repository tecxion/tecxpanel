'use strict';

// ============================================================
//  TecXPaneL — Comprobación previa a Certbot (efectos)
//
//  Resuelve el DNS de los dominios, averigua las IPs del servidor y
//  mira UFW; la decisión la toma sslPrecheck (puro, en ./index.js).
// ============================================================

const dns = require('dns').promises;
const os = require('os');
const { runSafe } = require('../common/run');
const { sslPrecheck, ufwAllows80 } = require('./index');

const resolve = (fn, name) => fn.call(dns, name).catch(() => []);
const isPrivate = (ip) => /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|f[cd]|fe80:|::1$)/i.test(ip);

// IPs públicas de este servidor: las de sus interfaces + la que ve internet (por si hay NAT).
// Las privadas no cuentan: detrás de NAT sin respuesta de ipify se devuelve [] y no se compara.
async function serverIps() {
  const ips = new Set();
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (!i.internal && !isPrivate(i.address)) ips.add(i.address);
  }
  const r = await runSafe('curl', ['-4', '-s', '--max-time', '3', 'https://api.ipify.org']);
  if (r.ok && /^\d+\.\d+\.\d+\.\d+$/.test(r.stdout.trim())) ips.add(r.stdout.trim());
  return [...ips];
}

// checkSslPrereqs(names) → { ok, problems }. Nunca lanza: lo que no se puede
// comprobar se da por bueno (mejor dejar pasar que bloquear un SSL válido).
async function checkSslPrereqs(names) {
  const records = {};
  await Promise.all(names.map(async (n) => {
    records[n] = { a: await resolve(dns.resolve4, n), aaaa: await resolve(dns.resolve6, n) };
  }));
  const ufw = await runSafe('ufw', ['status']);
  return sslPrecheck({
    names,
    dns: records,
    serverIps: await serverIps(),
    port80: ufw.ok ? ufwAllows80(ufw.stdout) : true,
  });
}

module.exports = { checkSslPrereqs };
