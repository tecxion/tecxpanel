'use strict';

// ============================================================
//  TecXPaneL — Seguridad por sitio (helpers puros)
//
//  Límite de peticiones, bloqueo por país y WAF básico para un sitio.
//  Las reglas van en /etc/nginx/txpl-security/<dominio>/rules.conf, que
//  cada vhost incluye con un comodín (si no hay reglas, no incluye nada);
//  lo que Nginx exige a nivel http (zonas de limit_req y la base GeoIP)
//  va en /etc/nginx/conf.d/txpl-security.conf, generado para todos los sitios.
// ============================================================

const SEC_DIR = '/etc/nginx/txpl-security';
const GEOIP_DB = '/var/lib/txpl/geoip/dbip-country-lite.mmdb';

const DEFAULTS = Object.freeze({ rate: 0, waf: false, geo: { mode: 'off', countries: [] } });
const httpError = (msg) => Object.assign(new Error(msg), { http: 400 });

// Valida y normaliza lo que llega de la UI. Lanza error 400 si algo no vale.
function normalizeSecurity(input = {}) {
  const rate = Number(input.rate || 0);
  if (!Number.isInteger(rate) || rate < 0 || rate > 1000) throw httpError('Límite de peticiones inválido (0 = sin límite, máximo 1000 por segundo).');
  const mode = (input.geo && input.geo.mode) || 'off';
  if (!['off', 'block', 'allow'].includes(mode)) throw httpError('Modo de bloqueo por país inválido.');
  const raw = (input.geo && input.geo.countries) || [];
  const list = (Array.isArray(raw) ? raw : String(raw).split(/[\s,;]+/)).map((c) => String(c).trim().toUpperCase()).filter(Boolean);
  const countries = [...new Set(list)];
  if (countries.length > 250 || countries.some((c) => !/^[A-Z]{2}$/.test(c))) throw httpError('Países inválidos: usa códigos de 2 letras (ES, FR, CN…).');
  if (mode !== 'off' && !countries.length) throw httpError('Indica al menos un país.');
  return { rate, waf: !!input.waf, geo: { mode, countries: mode === 'off' ? [] : countries } };
}

// Lee la columna websites.security (JSON) tolerando vacío o basura.
function parseSecurity(text) {
  try { return normalizeSecurity(JSON.parse(text || '{}')); } catch (_) { return { ...DEFAULTS, geo: { ...DEFAULTS.geo } }; }
}

const isActive = (sec) => !!(sec && (sec.rate > 0 || sec.waf || (sec.geo && sec.geo.mode !== 'off')));
const usesGeo = (sec) => !!(sec && sec.geo && sec.geo.mode !== 'off');

const WAF = `# WAF básico: escáneres conocidos, inyección SQL/XSS/rutas en la URL y ficheros sensibles.
if ($http_user_agent ~* "(sqlmap|nikto|nmap|masscan|wpscan|acunetix|nessus|dirbuster|gobuster|zgrab|nuclei)") { return 403; }
if ($query_string ~* "(union[^a-z]+select|<script|%3Cscript|\\.\\./|%2e%2e%2f|/etc/passwd|base64_decode\\(|benchmark\\()") { return 403; }
location ~* /\\.(env|git|svn|hg|htpasswd|DS_Store)(/|$) { deny all; }
location ~* \\.(sql|bak|old|orig|swp)$ { deny all; }
`;

// Reglas del bloque server{} de un sitio (contenido de rules.conf).
function buildRules(siteId, sec) {
  let out = '# Generado por TecXPaneL (Seguridad del sitio). No editar a mano.\n';
  if (sec.rate > 0) {
    out += `limit_req zone=txpl_site_${siteId} burst=${sec.rate * 4} nodelay;\nlimit_req_status 429;\n`;
  }
  if (usesGeo(sec)) {
    const re = `^(${sec.geo.countries.join('|')})$`;
    out += 'set $txpl_geo 0;\n';
    out += sec.geo.mode === 'block'
      ? `if ($txpl_country ~ "${re}") { set $txpl_geo 1; }\n`
      : `if ($txpl_country !~ "${re}") { set $txpl_geo 1; }\n`;
    // IPs sin país (red local, el propio servidor) y la validación de Let's Encrypt pasan siempre.
    out += 'if ($txpl_country = "") { set $txpl_geo 0; }\n';
    out += 'if ($uri ~ "^/\\.well-known/") { set $txpl_geo 0; }\n';
    out += 'if ($txpl_geo) { return 403; }\n';
  }
  if (sec.waf) out += WAF;
  return out;
}

// conf.d/txpl-security.conf: zonas de limit_req de todos los sitios y la base GeoIP.
//  sites: [{ id, sec }]  ·  geoip: true si el módulo y la base están instalados.
function buildHttpConf(sites, { geoip = false } = {}) {
  let out = '# Generado por TecXPaneL (Seguridad de sitios). No editar a mano.\n';
  for (const { id, sec } of sites) {
    if (sec.rate > 0) out += `limit_req_zone $binary_remote_addr zone=txpl_site_${id}:2m rate=${sec.rate}r/s;\n`;
  }
  if (geoip && sites.some((s) => usesGeo(s.sec))) {
    out += `geoip2 ${GEOIP_DB} {\n    $txpl_country country iso_code;\n}\n`;
  }
  return out;
}

// Mete en cada bloque server{} del vhost el include de las reglas del sitio
// (idempotente: quita los que hubiera y los vuelve a poner). Comodín = si la
// carpeta no existe Nginx no falla.
const includeLine = (domain) => `    include ${SEC_DIR}/${domain}/*.conf;\n`;
function withSecurityInclude(conf, domain) {
  const line = includeLine(domain);
  const clean = String(conf).split(line).join('');
  return clean.replace(/server\s*\{\n/g, (m) => m + line);
}

// Base de países gratuita de DB-IP (CC BY 4.0, sin registro), una por mes.
function dbipUrl(date = new Date()) {
  const ym = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  return `https://download.db-ip.com/free/dbip-country-lite-${ym}.mmdb.gz`;
}

module.exports = {
  SEC_DIR, GEOIP_DB, DEFAULTS, normalizeSecurity, parseSecurity, isActive, usesGeo,
  buildRules, buildHttpConf, withSecurityInclude, includeLine, dbipUrl,
};
