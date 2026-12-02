'use strict';

// ============================================================
//  TecXPaneL — API de proveedores de DNS externos (efectos)
//
//  Crear y borrar registros TXT en Cloudflare / IONOS y esperar a que
//  los servidores autoritativos de la zona los sirvan. La credencial
//  vive cifrada en la tabla dns_api; nunca va en argv ni en logs.
// ============================================================

const dns = require('dns').promises;
const { queries } = require('../../database');
const { encryptSecret, decryptSecret } = require('../crypto');
const { isProvider, isValidCredential, zoneCandidates, pickZone, txtValue } = require('./index');

const httpError = (status, msg) => Object.assign(new Error(msg), { http: status });

async function call(url, { method = 'GET', headers = {}, body } = {}) {
  const r = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
  if (!r.ok) {
    const msg = (data && data.errors && data.errors[0] && data.errors[0].message)
      || (Array.isArray(data) && data[0] && data[0].message) || `HTTP ${r.status}`;
    throw httpError(502, `El proveedor de DNS respondió: ${msg}`);
  }
  return data;
}

// ── Cloudflare ──────────────────────────────────────────────
const CF = 'https://api.cloudflare.com/client/v4';
const cloudflare = {
  headers: (token) => ({ Authorization: `Bearer ${token}` }),
  async verify(token) {
    await call(`${CF}/zones?per_page=1`, { headers: this.headers(token) });
  },
  async zone(token, name) {
    for (const c of zoneCandidates(name)) {
      const d = await call(`${CF}/zones?name=${encodeURIComponent(c)}`, { headers: this.headers(token) });
      if (d && d.result && d.result[0]) return d.result[0];
    }
    throw httpError(404, `La zona de ${name} no está en esta cuenta de Cloudflare.`);
  },
  async addTxt(token, name, value) {
    const z = await this.zone(token, name);
    await call(`${CF}/zones/${z.id}/dns_records`, {
      method: 'POST', headers: this.headers(token),
      body: { type: 'TXT', name, content: value, ttl: 60 },
    });
    return z.name;
  },
  async removeTxt(token, name, value) {
    const z = await this.zone(token, name);
    const d = await call(`${CF}/zones/${z.id}/dns_records?type=TXT&name=${encodeURIComponent(name)}`, { headers: this.headers(token) });
    for (const rec of (d && d.result) || []) {
      if (txtValue(rec.content) === value) await call(`${CF}/zones/${z.id}/dns_records/${rec.id}`, { method: 'DELETE', headers: this.headers(token) });
    }
  },
};

// ── IONOS ───────────────────────────────────────────────────
const IONOS = 'https://api.hosting.ionos.com/dns/v1';
const ionos = {
  headers: (token) => ({ 'X-API-Key': token }),
  async verify(token) {
    await call(`${IONOS}/zones`, { headers: this.headers(token) });
  },
  async zone(token, name) {
    const z = pickZone(await call(`${IONOS}/zones`, { headers: this.headers(token) }), name);
    if (!z) throw httpError(404, `La zona de ${name} no está en esta cuenta de IONOS.`);
    return z;
  },
  async addTxt(token, name, value) {
    const z = await this.zone(token, name);
    await call(`${IONOS}/zones/${z.id}/records`, {
      method: 'POST', headers: this.headers(token),
      body: [{ name, type: 'TXT', content: value, ttl: 60, prio: 0, disabled: false }],
    });
    return z.name;
  },
  async removeTxt(token, name, value) {
    const z = await this.zone(token, name);
    const d = await call(`${IONOS}/zones/${z.id}?recordName=${encodeURIComponent(name)}&recordType=TXT`, { headers: this.headers(token) });
    for (const rec of (d && d.records) || []) {
      if (txtValue(rec.content) === value) await call(`${IONOS}/zones/${z.id}/records/${rec.id}`, { method: 'DELETE', headers: this.headers(token) });
    }
  },
};

const API = { cloudflare, ionos };

// ── Credenciales (cifradas en la BD) ───────────────────────────
function credential(provider) {
  const row = isProvider(provider) && queries.getDnsApi.get(provider);
  if (!row) throw httpError(404, `No hay credenciales de ${provider} guardadas en el panel.`);
  const token = decryptSecret(row.credentials);
  if (token === '(no descifrable)') throw httpError(500, 'No se pudo descifrar la credencial del proveedor de DNS.');
  return token;
}

// Comprueba la credencial contra la API y la guarda cifrada.
async function saveCredential(provider, token) {
  if (!isProvider(provider)) throw httpError(400, 'Proveedor no soportado.');
  if (!isValidCredential(provider, token)) throw httpError(400, 'El formato de la credencial no es válido.');
  await API[provider].verify(token);
  queries.saveDnsApi.run(provider, encryptSecret(token));
}

const addTxt = (provider, name, value) => API[provider].addTxt(credential(provider), name, value);
const removeTxt = (provider, name, value) => API[provider].removeTxt(credential(provider), name, value);

// Espera a que TODOS los servidores autoritativos de la zona sirvan el TXT (es lo que
// consulta Let's Encrypt). Preguntar a 1.1.1.1 no vale: cachea el "no existe".
async function waitForTxt(zone, name, value, { timeoutMs = 180_000, everyMs = 10_000, log = () => {} } = {}) {
  const servers = [];
  try {
    for (const ns of await dns.resolveNs(zone)) servers.push(...await dns.resolve4(ns).catch(() => []));
  } catch (_) { /* sin NS resolubles: se espera a ciegas */ }
  if (!servers.length) {
    log('  No se pudieron consultar los DNS de la zona; se espera 90 s a que propague.');
    await new Promise((r) => setTimeout(r, 90_000));
    return false;
  }
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const seen = await Promise.all(servers.map(async (ip) => {
      const res = new dns.Resolver({ timeout: 4000, tries: 1 });
      res.setServers([ip]);
      const txt = await res.resolveTxt(name).catch(() => []);
      return txt.some((parts) => parts.join('') === value);
    }));
    if (seen.every(Boolean)) return true;
    if (Date.now() > deadline) return false;
    log(`  Esperando a que propague el TXT (${seen.filter(Boolean).length}/${servers.length} servidores)...`);
    await new Promise((r) => setTimeout(r, everyMs));
  }
}

module.exports = { API, credential, saveCredential, addTxt, removeTxt, waitForTxt };
