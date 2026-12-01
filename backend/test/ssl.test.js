'use strict';

const test = require('node:test');
const assert = require('node:assert');
const {
  parseCertbotCertificates, certCategory, isValidCertName,
} = require('../lib/ssl');

const SAMPLE = `Saving debug log to /var/log/letsencrypt/letsencrypt.log

Found the following certs:
  Certificate Name: vps.tecxart.es
    Serial Number: 3f1abc
    Key Type: ECDSA
    Domains: vps.tecxart.es
    Expiry Date: 2026-09-15 10:20:30+00:00 (VALID: 60 days)
    Certificate Path: /etc/letsencrypt/live/vps.tecxart.es/fullchain.pem
    Private Key Path: /etc/letsencrypt/live/vps.tecxart.es/privkey.pem
  Certificate Name: blog.ejemplo.com
    Serial Number: aa11
    Key Type: RSA
    Domains: blog.ejemplo.com www.blog.ejemplo.com
    Expiry Date: 2026-07-20 00:00:00+00:00 (VALID: 7 days)
    Certificate Path: /etc/letsencrypt/live/blog.ejemplo.com/fullchain.pem
    Private Key Path: /etc/letsencrypt/live/blog.ejemplo.com/privkey.pem
  Certificate Name: caducado.com
    Domains: caducado.com
    Expiry Date: 2025-01-01 00:00:00+00:00 (INVALID: EXPIRED)
    Certificate Path: /etc/letsencrypt/live/caducado.com/fullchain.pem
`;

test('parseCertbotCertificates: extrae todos los certificados', () => {
  const certs = parseCertbotCertificates(SAMPLE);
  assert.strictEqual(certs.length, 3);

  assert.deepStrictEqual(certs[0], {
    name: 'vps.tecxart.es',
    domains: ['vps.tecxart.es'],
    expiry: '2026-09-15 10:20:30+00:00',
    daysLeft: 60,
    valid: true,
    path: '/etc/letsencrypt/live/vps.tecxart.es/fullchain.pem',
  });

  assert.deepStrictEqual(certs[1].domains, ['blog.ejemplo.com', 'www.blog.ejemplo.com']);
  assert.strictEqual(certs[1].daysLeft, 7);
  assert.strictEqual(certs[1].valid, true);

  assert.strictEqual(certs[2].name, 'caducado.com');
  assert.strictEqual(certs[2].valid, false);
  assert.strictEqual(certs[2].daysLeft, 0);
});

test('parseCertbotCertificates: sin certificados devuelve []', () => {
  assert.deepStrictEqual(parseCertbotCertificates('No certificates found.'), []);
  assert.deepStrictEqual(parseCertbotCertificates(''), []);
  assert.deepStrictEqual(parseCertbotCertificates(null), []);
});

test('certCategory: clasifica por días/validez', () => {
  assert.strictEqual(certCategory({ valid: true, daysLeft: 60 }), 'valid');
  assert.strictEqual(certCategory({ valid: true, daysLeft: 29 }), 'expiring');
  assert.strictEqual(certCategory({ valid: true, daysLeft: 0 }), 'expired');
  assert.strictEqual(certCategory({ valid: false, daysLeft: 0 }), 'expired');
  assert.strictEqual(certCategory({ valid: false, daysLeft: null }), 'expired');
});

test('isValidCertName: acepta nombres de certbot, rechaza inyección', () => {
  assert.strictEqual(isValidCertName('vps.tecxart.es'), true);
  assert.strictEqual(isValidCertName('blog.ejemplo.com-0001'), true);
  assert.strictEqual(isValidCertName('a_b.com'), true);
  assert.strictEqual(isValidCertName('../etc'), false);
  assert.strictEqual(isValidCertName('a b'), false);
  assert.strictEqual(isValidCertName('a;rm -rf'), false);
  assert.strictEqual(isValidCertName(''), false);
  assert.strictEqual(isValidCertName(null), false);
});

// ── Comprobación previa a Certbot ──
const { isCloudflareIp, sslPrecheck, ufwAllows80 } = require('../lib/ssl');
const SRV = ['38.19.202.241'];
const names = ['ejemplo.es', 'www.ejemplo.es'];

test('sslPrecheck: todo apuntando al servidor → ok', () => {
  const dns = { 'ejemplo.es': { a: SRV }, 'www.ejemplo.es': { a: SRV } };
  assert.deepStrictEqual(sslPrecheck({ names, dns, serverIps: SRV }), { ok: true, problems: [] });
});

test('sslPrecheck: falta www, IP ajena, AAAA ajeno y puerto 80 cerrado', () => {
  const dns = { 'ejemplo.es': { a: ['1.2.3.4'], aaaa: ['2001:db8::1'] } };
  const r = sslPrecheck({ names, dns, serverIps: SRV, port80: false });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.problems.length, 4);
  assert.match(r.problems.join('\n'), /no a este servidor/);
  assert.match(r.problems.join('\n'), /AAAA/);
  assert.match(r.problems.join('\n'), /www\.ejemplo\.es no tiene registro A/);
  assert.match(r.problems.join('\n'), /puerto 80/);
});

test('sslPrecheck: Cloudflare se detecta y, sin IPs del servidor, no se compara', () => {
  const dns = { 'ejemplo.es': { a: ['104.21.3.4'] }, 'www.ejemplo.es': { a: ['9.9.9.9'] } };
  const r = sslPrecheck({ names, dns, serverIps: [] });
  assert.strictEqual(r.problems.length, 1);
  assert.match(r.problems[0], /Cloudflare/);
});

test('isCloudflareIp', () => {
  assert.ok(isCloudflareIp('104.16.0.1'));
  assert.ok(isCloudflareIp('172.67.200.1'));
  assert.ok(!isCloudflareIp('38.19.202.241'));
  assert.ok(!isCloudflareIp('no-ip'));
});

test('ufwAllows80', () => {
  assert.ok(ufwAllows80('Status: inactive'));
  assert.ok(ufwAllows80('Status: active\n\nTo   Action  From\n80/tcp   ALLOW   Anywhere\n'));
  assert.ok(ufwAllows80('Status: active\nNginx Full                 ALLOW       Anywhere\n'));
  assert.ok(!ufwAllows80('Status: active\n22/tcp   ALLOW   Anywhere\n8080/tcp   ALLOW   Anywhere\n'));
});
