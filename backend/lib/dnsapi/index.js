'use strict';

// ============================================================
//  TecXPaneL — API de proveedores de DNS externos (helpers puros)
//
//  Para el reto DNS-01 de Let's Encrypt (certificados wildcard
//  *.dominio): el panel crea un TXT _acme-challenge.<dominio> en el
//  proveedor donde está la zona (Cloudflare o IONOS) y lo borra después.
// ============================================================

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

module.exports = {
  PROVIDERS, isProvider, isValidCredential, acmeName, zoneCandidates, pickZone,
  txtValue, hookCommand, wildcardCertName, coversDomain,
};
