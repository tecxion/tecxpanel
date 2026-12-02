'use strict';

// ============================================================
//  TecXPaneL — API de proveedores de DNS externos (helpers puros)
//
//  Para el reto DNS-01 de Let's Encrypt (certificados wildcard
//  *.dominio): el panel crea un TXT _acme-challenge.<dominio> en el
//  proveedor donde está la zona (Cloudflare o IONOS) y lo borra después.
// ============================================================

const net = require('net');
const path = require('path');

const PROVIDERS = {
  cloudflare: { label: 'Cloudflare', help: 'API token con permiso Zone → DNS → Edit' },
  ionos: { label: 'IONOS', help: 'API key de developer.hosting.ionos.es (prefijo.secreto)' },
};

const isProvider = (p) => Object.prototype.hasOwnProperty.call(PROVIDERS, p);

// Formato de la credencial (no prueba que funcione: eso lo hace verify() del engine).
function isValidCredential(provider, token) {
  const t = String(token || '');
  if (provider === 'cloudflare') return /^[A-Za-z0-9_-]{30,120}$/.test(t);
  if (provider === 'ionos') return t.length <= 300 && /^[A-Za-z0-9]+\.[A-Za-z0-9_-]+$/.test(t);
  return false;
}

// Nombre del registro TXT del reto para un dominio (sin el "*." del wildcard).
const acmeName = (domain) => `_acme-challenge.${String(domain).replace(/^\*\./, '')}`;

// Posibles zonas de un nombre, de la más larga a la más corta (mínimo 2 etiquetas):
// "_acme-challenge.a.b.es" → ["_acme-challenge.a.b.es", "a.b.es", "b.es"]
function zoneCandidates(name) {
  const labels = String(name).toLowerCase().replace(/\.$/, '').split('.');
  const out = [];
  for (let i = 0; i <= labels.length - 2; i++) out.push(labels.slice(i).join('.'));
  return out;
}

// De una lista de zonas [{ id, name }], la que contiene `name` (la más específica).
function pickZone(zones, name) {
  const byName = new Map((zones || []).map((z) => [String(z.name).toLowerCase(), z]));
  for (const c of zoneCandidates(name)) if (byName.has(c)) return byName.get(c);
  return null;
}

// Los proveedores devuelven el contenido TXT a veces entre comillas.
const txtValue = (s) => String(s || '').replace(/^"(.*)"$/, '$1');

// Comando que certbot guarda en renewal/<cert>.conf y ejecuta (con shell) en cada
// renovación. Lleva rutas absolutas entre comillas simples; sin secretos (el script
// lee la credencial cifrada de la BD del panel).
function hookCommand(provider, phase, { node = process.execPath, script = path.join(__dirname, '../../scripts/dns01-hook.js') } = {}) {
  if (!isProvider(provider) || !['auth', 'cleanup'].includes(phase)) throw new Error('hook inválido');
  for (const p of [node, script]) if (/['\n]/.test(p)) throw new Error('ruta con caracteres no admitidos');
  return `'${node}' '${script}' ${provider} ${phase}`;
}

// Nombre del certificado wildcard (aparte del de HTTP-01 del mismo dominio).
const wildcardCertName = (domain) => `wildcard.${domain}`;

// ¿Cubre un certificado (lista de dominios) a `domain`? "*.a.es" cubre "x.a.es", no "y.x.a.es".
function coversDomain(certDomains, domain) {
  const d = String(domain).toLowerCase();
  return (certDomains || []).some((c) => {
    const n = String(c).toLowerCase();
    if (n === d) return true;
    return n.startsWith('*.') && d.endsWith(n.slice(1)) && !d.slice(0, -n.length + 1).includes('.');
  });
}

// ── Gestión de registros (página DNS) ─────────────────────────
// Tipos que el panel deja crear, editar y borrar. NS/SOA y el resto se muestran
// pero no se tocan: un error ahí deja el dominio entero sin resolver.
const RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'CAA'];

// Ids de zona/registro de Cloudflare (hex) e IONOS (UUID): van en la URL de la API.
const isApiId = (id) => typeof id === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(id);

const RE_HOST = /^(?=.{1,253}$)(\*\.)?([A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9])?\.)*[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9])?$/;
const isIPv4 = (v) => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(v);
const isIPv6 = (v) => net.isIPv6(v);

// Nombre relativo ("www", "@", "") o completo → FQDN dentro de la zona; null si se sale.
function fqdn(name, zone) {
  const n = String(name || '').trim().toLowerCase().replace(/\.$/, '');
  const z = String(zone).toLowerCase();
  if (n === '' || n === '@') return z;
  const full = n === z || n.endsWith('.' + z) ? n : `${n}.${z}`;
  return RE_HOST.test(full) ? full : null;
}

// Valida y normaliza un registro que viene del formulario. Devuelve { ok, rec } o { ok:false, error }.
function validateRecord(raw = {}, zone, { update = false } = {}) {
  const type = String(raw.type || '').toUpperCase();
  if (!RECORD_TYPES.includes(type)) return { ok: false, error: `Tipo no soportado. Usa ${RECORD_TYPES.join(', ')}.` };
  const name = fqdn(raw.name, zone);
  if (!update && !name) return { ok: false, error: 'Nombre no válido.' };
  const content = String(raw.content || '').trim();
  const bad = (m) => ({ ok: false, error: m });
  if (!content || content.length > 2048 || /[\r\n]/.test(content)) return bad('Contenido vacío, demasiado largo o con saltos de línea.');
  if (type === 'A' && !isIPv4(content)) return bad('Un registro A necesita una IPv4 (p. ej. 203.0.113.10).');
  if (type === 'AAAA' && !isIPv6(content)) return bad('Un registro AAAA necesita una IPv6.');
  if ((type === 'CNAME' || type === 'MX') && !RE_HOST.test(content.replace(/\.$/, ''))) return bad(`Un registro ${type} apunta a un nombre de host (p. ej. mail.ejemplo.com).`);
  if (type === 'CAA' && !/^\d{1,3} (issue|issuewild|iodef) "[^"]{1,250}"$/.test(content)) return bad('CAA: formato 0 issue "letsencrypt.org".');
  if (type === 'CNAME' && name === String(zone).toLowerCase()) return bad('No se puede poner un CNAME en el dominio raíz.');
  const ttl = raw.ttl === undefined || raw.ttl === '' ? 3600 : Number(raw.ttl);
  if (!Number.isInteger(ttl) || ttl < 60 || ttl > 86400) return bad('TTL entre 60 y 86400 segundos.');
  const prio = type === 'MX' ? Number(raw.prio ?? 10) : 0;
  if (!Number.isInteger(prio) || prio < 0 || prio > 65535) return bad('Prioridad entre 0 y 65535.');
  const proxied = ['A', 'AAAA', 'CNAME'].includes(type) && raw.proxied === true;
  return { ok: true, rec: { type, name, content: type === 'CNAME' || type === 'MX' ? content.replace(/\.$/, '') : content, ttl, prio, proxied } };
}

module.exports = {
  PROVIDERS, isProvider, isValidCredential, acmeName, zoneCandidates, pickZone,
  txtValue, hookCommand, wildcardCertName, coversDomain,
  RECORD_TYPES, isApiId, fqdn, validateRecord,
};
