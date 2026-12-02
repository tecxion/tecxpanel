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
const { isProvider, isValidCredential, zoneCandidates, pickZone, txtValue, RECORD_TYPES, isApiId, validateRecord } = require('./index');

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
  // Todas las páginas de un listado de Cloudflare.
  async all(token, url) {
    const out = [];
    for (let page = 1; ; page++) {
      const d = await call(`${url}${url.includes('?') ? '&' : '?'}page=${page}`, { headers: this.headers(token) });
      out.push(...((d && d.result) || []));
      if (!d || !d.result_info || page >= d.result_info.total_pages) return out;
    }
  },
  async zones(token) {
    return (await this.all(token, `${CF}/zones?per_page=50`)).map((z) => ({ id: z.id, name: z.name }));
  },
  async records(token, zoneId) {
    return (await this.all(token, `${CF}/zones/${zoneId}/dns_records?per_page=500`)).map((r) => ({
      id: r.id, type: r.type, name: r.name, content: r.content, ttl: r.ttl, prio: r.priority || 0, proxied: !!r.proxied,
    }));
  },
  body: (rec) => ({ content: rec.content, ttl: rec.proxied ? 1 : rec.ttl, proxied: rec.proxied, ...(rec.type === 'MX' ? { priority: rec.prio } : {}) }),
  async create(token, zoneId, rec) {
    await call(`${CF}/zones/${zoneId}/dns_records`, { method: 'POST', headers: this.headers(token), body: { type: rec.type, name: rec.name, ...this.body(rec) } });
  },
  async update(token, zoneId, id, rec) {
    await call(`${CF}/zones/${zoneId}/dns_records/${id}`, { method: 'PATCH', headers: this.headers(token), body: this.body(rec) });
  },
  async remove(token, zoneId, id) {
    await call(`${CF}/zones/${zoneId}/dns_records/${id}`, { method: 'DELETE', headers: this.headers(token) });
  },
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
  async zones(token) {
    return ((await call(`${IONOS}/zones`, { headers: this.headers(token) })) || []).map((z) => ({ id: z.id, name: z.name }));
  },
  async records(token, zoneId) {
    const d = await call(`${IONOS}/zones/${zoneId}`, { headers: this.headers(token) });
    return ((d && d.records) || []).map((r) => ({ id: r.id, type: r.type, name: r.name, content: r.content, ttl: r.ttl, prio: r.prio || 0, proxied: false }));
  },
  async create(token, zoneId, rec) {
    await call(`${IONOS}/zones/${zoneId}/records`, { method: 'POST', headers: this.headers(token), body: [{ name: rec.name, type: rec.type, content: rec.content, ttl: rec.ttl, prio: rec.prio, disabled: false }] });
  },
  async update(token, zoneId, id, rec) {
    await call(`${IONOS}/zones/${zoneId}/records/${id}`, { method: 'PUT', headers: this.headers(token), body: { content: rec.content, ttl: rec.ttl, prio: rec.prio, disabled: false } });
  },
  async remove(token, zoneId, id) {
    await call(`${IONOS}/zones/${zoneId}/records/${id}`, { method: 'DELETE', headers: this.headers(token) });
  },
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

// ── Registros (página DNS) ─────────────────────────────────────
const listZones = (provider) => API[provider].zones(credential(provider));

async function zoneById(provider, token, zoneId) {
  if (!isApiId(zoneId)) throw httpError(400, 'Zona no válida.');
  const z = (await API[provider].zones(token)).find((x) => x.id === zoneId);
  if (!z) throw httpError(404, 'La zona no existe en esta cuenta.');
  return z;
}

async function listRecords(provider, zoneId) {
  const token = credential(provider);
  const zone = await zoneById(provider, token, zoneId);
  const records = await API[provider].records(token, zoneId);
  return { zone, records: records.map((r) => ({ ...r, editable: RECORD_TYPES.includes(r.type) })) };
}

async function createRecord(provider, zoneId, raw) {
  const token = credential(provider);
  const zone = await zoneById(provider, token, zoneId);
  const v = validateRecord(raw, zone.name);
  if (!v.ok) throw httpError(400, v.error);
  if (provider !== 'cloudflare') v.rec.proxied = false;
  await API[provider].create(token, zoneId, v.rec);
  return v.rec;
}

// Registro existente y editable (NS, SOA… no se tocan desde el panel).
async function existing(provider, token, zoneId, id) {
  if (!isApiId(id)) throw httpError(400, 'Registro no válido.');
  const rec = (await API[provider].records(token, zoneId)).find((r) => r.id === id);
  if (!rec) throw httpError(404, 'El registro ya no existe.');
  if (!RECORD_TYPES.includes(rec.type)) throw httpError(400, `Los registros ${rec.type} no se modifican desde el panel.`);
  return rec;
}

// Solo cambia contenido, TTL, prioridad y proxy: el tipo y el nombre se quedan.
async function updateRecord(provider, zoneId, id, raw) {
  const token = credential(provider);
  const zone = await zoneById(provider, token, zoneId);
  const old = await existing(provider, token, zoneId, id);
  const v = validateRecord({ ...raw, type: old.type, name: old.name }, zone.name);
  if (!v.ok) throw httpError(400, v.error);
  if (provider !== 'cloudflare') v.rec.proxied = false;
  await API[provider].update(token, zoneId, id, v.rec);
  return v.rec;
}

async function deleteRecord(provider, zoneId, id) {
  const token = credential(provider);
  await zoneById(provider, token, zoneId);
  const old = await existing(provider, token, zoneId, id);
  await API[provider].remove(token, zoneId, id);
  return old;
}

module.exports = {
  API, credential, saveCredential, addTxt, removeTxt, waitForTxt,
  listZones, listRecords, createRecord, updateRecord, deleteRecord,
};
