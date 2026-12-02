'use strict';

// ============================================================
//  TecXPaneL — Certificados SSL (Let's Encrypt / Certbot)
//
//  Dashboard real de certificados: lista lo que hay en el sistema
//  (`certbot certificates`), permite renovar, eliminar y emitir para
//  un dominio nuevo. Fuente de la verdad = certbot, no la BD del panel.
//  JWT ya aplicado por el middleware global de /api.
// ============================================================

const express = require('express');
const { ok, fail, clientIp, run, runSafe, wrap } = require('../lib/helpers');
const { isValidDomain } = require('../lib/validators');
const { parseCertbotCertificates, certCategory, isValidCertName } = require('../lib/ssl');
const nginx = require('../lib/nginx');
const { checkSslPrereqs } = require('../lib/ssl/precheck');
const dnsapi = require('../lib/dnsapi');
const dnsEngine = require('../lib/dnsapi/engine');
const { audit, queries } = require('../database');

const router = express.Router();

// Certbot puede tardar; sin límite de tiempo para renovar/emitir.
const LONG = { timeout: 0, maxBuffer: 16 * 1024 * 1024 };

// Comprueba si certbot está instalado.
async function certbotInstalled() {
  const r = await runSafe('certbot', ['--version']);
  return r.ok;
}

// Cabeceras + helpers de streaming (patrón plugins/n8n/catalog).
function startStream(res) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  return {
    write: (s) => res.write(s),
    done: (code) => res.end(`\n__TXPL_DONE__${code}`),
  };
}

// GET /certificates — lista real de certificados con su estado.
router.get('/certificates', wrap(async (req, res) => {
  if (!(await certbotInstalled())) {
    return ok(res, { certbot: false, certificates: [] });
  }
  const r = await runSafe('certbot', ['certificates']);
  if (!r.ok) return fail(res, 500, 'No se pudo consultar certbot: ' + (r.stderr || '').split('\n')[0]);
  const certificates = parseCertbotCertificates(r.stdout).map((c) => ({
    ...c, category: certCategory(c),
  }));
  ok(res, { certbot: true, certificates });
}));

// POST /:name/renew — renueva un certificado concreto (si toca). Streaming.
router.post('/:name/renew', wrap(async (req, res) => {
  const name = req.params.name;
  if (!isValidCertName(name)) return fail(res, 400, 'Nombre de certificado inválido.');
  const force = req.query.force === 'true';

  audit(req.user.username, clientIp(req), 'ssl.renew', name + (force ? ' (forzada)' : ''));
  const { write, done } = startStream(res);
  write(`▶ Renovando certificado ${name}${force ? ' (forzado)' : ''}...\n\n`);
  try {
    // Sin --nginx: certbot usa el método con que se emitió (los wildcard van por DNS-01).
    const args = ['renew', '--cert-name', name, '--non-interactive'];
    if (force) args.push('--force-renewal');
    const r = await runSafe('certbot', args, LONG);
    write((r.stdout || '') + (r.stderr || ''));
    write(r.ok ? '\n✓ Proceso de renovación terminado.\n' : '\n✖ Certbot devolvió un error.\n');
    return done(r.ok ? 0 : 1);
  } catch (e) {
    write(`\n✖ ${e.message}\n`);
    return done(1);
  }
}));

// POST /issue — emite un certificado nuevo para un dominio (proxy a certbot --nginx).
// El dominio debe apuntar ya por DNS a este servidor y tener un vhost en Nginx.
// Corre certbot directamente en streaming: si delegásemos en installSsl se usaría
// el timeout de 30 s por defecto de runSafe y stderr aparecería truncado.
router.post('/issue', wrap(async (req, res) => {
  const domain = String((req.body && req.body.domain) || '').trim();
  const bodyWww = req.body && req.body.www;
  if (!isValidDomain(domain)) return fail(res, 400, 'Dominio inválido.');
  const www = (bodyWww === undefined || bodyWww === null)
    ? nginx.isApexDomain(domain) : !!bodyWww;

  audit(req.user.username, clientIp(req), 'ssl.issue', domain);
  const { write, done } = startStream(res);
  write(`▶ Emitiendo certificado para ${domain}${www ? ' (+www)' : ''}...\n`);
  write('  Comprobando DNS, IP y puerto 80 antes de llamar a Let\'s Encrypt...\n');
  const pre = await checkSslPrereqs(www ? [domain, `www.${domain}`] : [domain]);
  if (!pre.ok) {
    for (const p of pre.problems) write(`  ✖ ${p}\n`);
    write('\nNo se ha pedido el certificado (así no gastas intentos: Let\'s Encrypt bloquea 1 h tras 5 fallos). Corrígelo y vuelve a intentarlo.\n');
    return done(1);
  }
  write('  ✓ Todo en orden.\n\n');

  const args = ['--nginx', '-d', domain];
  if (www) args.push('-d', `www.${domain}`);
  args.push('--non-interactive', '--agree-tos', '--redirect',
    '-m', process.env.SSL_EMAIL || `admin@${domain}`);

  const r = await runSafe('certbot', args, LONG);
  write((r.stdout || '') + (r.stderr || ''));
  if (r.ok) {
    write('\n✓ Certificado emitido y HTTPS activo.\n');
    return done(0);
  }
  // certbot 2.x escribe Domain:/Detail:/Type: en stdout, no stderr. Mirar ambos.
  const combined = String(r.stdout || '') + '\n' + String(r.stderr || '');
  const hint = combined.match(/(Detail|Type|Problem|Domain|Timeout|Reason|Error creating new order):[^\n]+/g)?.slice(-4).join(' | ')
    || combined.split('\n').filter((l) => l.trim()).slice(-5).join(' ');
  write(`\n✖ Certbot falló. ${hint || 'Revisa /var/log/letsencrypt/letsencrypt.log'}\n`);
  return done(1);
}));

// ── Wildcard (*.dominio) por reto DNS-01 ───────────────────────
// GET /dns-providers — proveedores de DNS con credencial guardada (sin secretos).
router.get('/dns-providers', wrap(async (req, res) => {
  const saved = new Set(queries.listDnsApi.all().map((r) => r.provider));
  const providers = Object.entries(dnsapi.PROVIDERS).map(([id, p]) => ({ id, ...p, configured: saved.has(id) }));
  ok(res, { success: true, providers });
}));

// PUT /dns-providers/:provider { token } — prueba la credencial contra la API y la guarda cifrada.
router.put('/dns-providers/:provider', wrap(async (req, res) => {
  const { provider } = req.params;
  await dnsEngine.saveCredential(provider, String((req.body && req.body.token) || '').trim());
  audit(req.user.username, clientIp(req), 'ssl.dnsapi.save', provider);
  ok(res, { success: true });
}));

router.delete('/dns-providers/:provider', wrap(async (req, res) => {
  const { provider } = req.params;
  if (!dnsapi.isProvider(provider)) return fail(res, 400, 'Proveedor no soportado.');
  queries.deleteDnsApi.run(provider);
  audit(req.user.username, clientIp(req), 'ssl.dnsapi.delete', provider);
  ok(res, { success: true });
}));

// POST /wildcard { domain, provider } — certificado para dominio + *.dominio. Streaming.
// certbot llama a scripts/dns01-hook.js, que crea/borra el TXT en el proveedor; el
// mismo hook queda guardado para las renovaciones automáticas.
router.post('/wildcard', wrap(async (req, res) => {
  const domain = String((req.body && req.body.domain) || '').trim().toLowerCase();
  const provider = String((req.body && req.body.provider) || '');
  if (!isValidDomain(domain)) return fail(res, 400, 'Dominio inválido.');
  if (!dnsapi.isProvider(provider)) return fail(res, 400, 'Proveedor no soportado.');
  if (!queries.getDnsApi.get(provider)) return fail(res, 400, `Guarda antes la credencial de ${dnsapi.PROVIDERS[provider].label}.`);

  audit(req.user.username, clientIp(req), 'ssl.wildcard', `${domain} (${provider})`);
  const { write, done } = startStream(res);
  write(`▶ Emitiendo certificado wildcard para ${domain} y *.${domain} (reto DNS por ${dnsapi.PROVIDERS[provider].label})...\n`);
  write('  Se creará un registro TXT temporal en tu DNS; puede tardar unos minutos en propagar.\n\n');
  const args = ['certonly', '--manual', '--preferred-challenges', 'dns',
    '--manual-auth-hook', dnsapi.hookCommand(provider, 'auth'),
    '--manual-cleanup-hook', dnsapi.hookCommand(provider, 'cleanup'),
    '--cert-name', dnsapi.wildcardCertName(domain), '-d', domain, '-d', `*.${domain}`,
    '--non-interactive', '--agree-tos', '-m', process.env.SSL_EMAIL || `admin@${domain}`];
  const r = await runSafe('certbot', args, LONG);
  write((r.stdout || '') + (r.stderr || ''));
  write(r.ok
    ? `\n✓ Certificado ${dnsapi.wildcardCertName(domain)} emitido. Úsalo en cualquier subdominio con «Usar en sitio»; se renovará solo.\n`
    : '\n✖ Certbot falló. Revisa arriba el mensaje del proveedor de DNS o /var/log/letsencrypt/letsencrypt.log\n');
  return done(r.ok ? 0 : 1);
}));

// POST /:name/install { domain } — instala un certificado ya emitido (p. ej. el wildcard)
// en el vhost de Nginx de `domain`, con redirección a HTTPS. Streaming.
router.post('/:name/install', wrap(async (req, res) => {
  const name = req.params.name;
  const domain = String((req.body && req.body.domain) || '').trim().toLowerCase();
  if (!isValidCertName(name)) return fail(res, 400, 'Nombre de certificado inválido.');
  if (!isValidDomain(domain)) return fail(res, 400, 'Dominio inválido.');
  const list = await runSafe('certbot', ['certificates', '--cert-name', name]);
  const cert = parseCertbotCertificates(list.stdout).find((c) => c.name === name);
  if (!cert) return fail(res, 404, 'Certificado no encontrado.');
  if (!dnsapi.coversDomain(cert.domains, domain)) return fail(res, 400, `El certificado ${name} no cubre ${domain}.`);

  audit(req.user.username, clientIp(req), 'ssl.install', `${name} → ${domain}`);
  const { write, done } = startStream(res);
  write(`▶ Instalando ${name} en ${domain}...\n\n`);
  const r = await runSafe('certbot', ['install', '--nginx', '--cert-name', name, '-d', domain, '--redirect', '--non-interactive'], LONG);
  write((r.stdout || '') + (r.stderr || ''));
  write(r.ok ? `\n✓ ${domain} sirve ya HTTPS con ${name}.\n` : `\n✖ No se pudo instalar. ¿Existe un sitio en Nginx para ${domain}?\n`);
  return done(r.ok ? 0 : 1);
}));

// DELETE /:name — elimina un certificado (revoca + borra sus ficheros). Streaming.
router.delete('/:name', wrap(async (req, res) => {
  const name = req.params.name;
  if (!isValidCertName(name)) return fail(res, 400, 'Nombre de certificado inválido.');

  audit(req.user.username, clientIp(req), 'ssl.delete', name);
  const { write, done } = startStream(res);
  write(`▶ Eliminando certificado ${name}...\n\n`);
  try {
    // Revoca best-effort (si la clave existe) y luego borra los ficheros.
    const rev = await runSafe('certbot', ['revoke', '--cert-name', name, '--non-interactive', '--no-delete-after-revoke'], LONG);
    if (rev.ok) write('✓ Certificado revocado.\n');
    const del = await runSafe('certbot', ['delete', '--cert-name', name, '--non-interactive'], LONG);
    write((del.stdout || '') + (del.stderr || ''));
    write(del.ok ? '\n✓ Certificado eliminado.\n' : '\n✖ No se pudo eliminar.\n');
    return done(del.ok ? 0 : 1);
  } catch (e) {
    write(`\n✖ ${e.message}\n`);
    return done(1);
  }
}));

module.exports = router;
