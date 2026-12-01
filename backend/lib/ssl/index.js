'use strict';

// ============================================================
//  TecXPaneL — Helpers puros de SSL (Let's Encrypt / Certbot)
//
//  Parsea la salida de `certbot certificates` a datos estructurados
//  y clasifica el estado de cada certificado. Sin estado ni efectos:
//  la ejecución de certbot vive en routes/ssl.js.
// ============================================================

// Nombre de certificado de certbot: letras, números, punto, guion y guion
// bajo. Rechaza espacios, `..`, `/`, `;` y demás (defensa ante inyección al
// pasarlo como `--cert-name`).
const RE_CERT_NAME = /^[A-Za-z0-9._-]{1,253}$/;
const isValidCertName = (n) =>
  typeof n === 'string' && RE_CERT_NAME.test(n) && !n.includes('..');

// Parsea la salida de `certbot certificates`. Devuelve un array de
// { name, domains[], expiry, daysLeft, valid, path }. Tolera basura/vacío.
function parseCertbotCertificates(stdout) {
  if (!stdout || typeof stdout !== 'string') return [];
  const certs = [];
  // Cada certificado empieza en "Certificate Name:"; partimos por ahí.
  const blocks = stdout.split(/^\s*Certificate Name:\s*/m).slice(1);
  for (const block of blocks) {
    const nameMatch = block.match(/^(.+)/);
    if (!nameMatch) continue;
    const name = nameMatch[1].trim();

    const domMatch = block.match(/^\s*Domains:\s*(.+)$/m);
    const domains = domMatch ? domMatch[1].trim().split(/\s+/) : [];

    // Expiry Date: <fecha> (VALID: N days) | (INVALID: EXPIRED)
    const expMatch = block.match(/^\s*Expiry Date:\s*(.+?)\s*\((VALID|INVALID):\s*([^)]+)\)/m);
    let expiry = null, valid = false, daysLeft = null;
    if (expMatch) {
      expiry = expMatch[1].trim();
      valid = expMatch[2] === 'VALID';
      const daysMatch = expMatch[3].match(/(\d+)\s*day/);
      daysLeft = daysMatch ? parseInt(daysMatch[1], 10) : (valid ? null : 0);
    }

    const pathMatch = block.match(/^\s*Certificate Path:\s*(.+)$/m);
    const path = pathMatch ? pathMatch[1].trim() : null;

    certs.push({ name, domains, expiry, daysLeft, valid, path });
  }
  return certs;
}

// Clasifica un certificado para pintarlo: 'valid' | 'expiring' | 'expired'.
// Expira pronto = válido pero con menos de 30 días.
function certCategory({ valid, daysLeft }) {
  if (!valid || daysLeft === null || daysLeft <= 0) {
    // Un cert válido sin días parseados lo tratamos como válido (no expirado);
    // solo INVALID o 0 días cuenta como expirado.
    if (valid && daysLeft === null) return 'valid';
    return 'expired';
  }
  if (daysLeft < 30) return 'expiring';
  return 'valid';
}

// ── Comprobación previa a Certbot ──────────────────────────────
// Let's Encrypt bloquea 1 h un dominio tras 5 validaciones fallidas, así que
// antes de llamar a certbot se comprueba lo que suele hacerlas fallar.

// Rangos IPv4 de Cloudflare (https://www.cloudflare.com/ips-v4). Si el dominio
// resuelve aquí, la nube naranja intercepta el reto HTTP-01.
const CLOUDFLARE_V4 = [
  '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22',
  '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20',
  '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13',
  '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
];
const ip4ToInt = (ip) => ip.split('.').reduce((n, o) => n * 256 + Number(o), 0);
function isCloudflareIp(ip) {
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return false;
  const n = ip4ToInt(ip);
  return CLOUDFLARE_V4.some((c) => {
    const [base, bits] = c.split('/');
    const start = ip4ToInt(base);
    return n >= start && n < start + 2 ** (32 - Number(bits));
  });
}

// sslPrecheck: decide si merece la pena llamar a certbot.
//  names     — dominios a certificar (p. ej. ['ejemplo.com', 'www.ejemplo.com'])
//  dns       — { [name]: { a: [ip], aaaa: [ip] } } tal como resuelven hoy
//  serverIps — IPs (v4/v6) de este servidor; vacío = desconocidas (no se compara)
//  port80    — false si el firewall cierra el 80
// Devuelve { ok, problems: [texto para el usuario] }.
function sslPrecheck({ names = [], dns = {}, serverIps = [], port80 = true }) {
  const problems = [];
  const mine = new Set(serverIps);
  const known = mine.size > 0;
  const shown = known ? ` (${[...mine].join(', ')})` : '';
  for (const name of names) {
    const { a = [], aaaa = [] } = dns[name] || {};
    if (!a.length && !aaaa.length) {
      problems.push(`${name} no tiene registro A: créalo en tu proveedor de DNS apuntando a la IP del servidor${shown}.`);
      continue;
    }
    const cf = a.filter(isCloudflareIp);
    if (cf.length) {
      problems.push(`${name} pasa por el proxy de Cloudflare (${cf.join(', ')}): pon ese registro en «solo DNS» (nube gris) mientras se emite el certificado.`);
      continue;
    }
    if (!known) continue;
    const badA = a.filter((ip) => !mine.has(ip));
    if (badA.length) problems.push(`${name} apunta a ${badA.join(', ')}, no a este servidor${shown}. Corrige el registro A (si lo acabas de cambiar, espera a que propague).`);
    // Let's Encrypt prefiere IPv6: un AAAA viejo o ajeno tumba la validación aunque el A esté bien.
    const badAAAA = aaaa.filter((ip) => !mine.has(ip));
    if (badAAAA.length) problems.push(`${name} tiene un registro AAAA (${badAAAA.join(', ')}) que no es de este servidor. Bórralo o apúntalo a la IPv6 del servidor: Let's Encrypt lo usa antes que el A.`);
  }
  if (!port80) problems.push('El firewall (UFW) no permite el puerto 80: Let\'s Encrypt valida por HTTP. Ábrelo en Firewall (80/tcp).');
  return { ok: problems.length === 0, problems };
}

// ufwAllows80: lee `ufw status`. UFW inactivo o regla 80 / «Nginx Full|HTTP» → true.
function ufwAllows80(stdout) {
  const s = String(stdout || '');
  if (!/Status:\s*active/i.test(s)) return true;
  return /^\s*(80(\/tcp)?|80,443\/tcp|Nginx (Full|HTTP))(\s+\(v6\))?\s+(ALLOW|LIMIT)\b/mi.test(s);
}

module.exports = { parseCertbotCertificates, certCategory, isValidCertName, isCloudflareIp, sslPrecheck, ufwAllows80 };
