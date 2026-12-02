'use strict';

// ============================================================
//  TecXPaneL — Registros DNS en Cloudflare / IONOS (página DNS)
//  Las credenciales se guardan en /api/ssl/dns-providers (las mismas del wildcard).
//  GET    /api/dns-ext/:provider/zones
//  GET    /api/dns-ext/:provider/zones/:zone/records
//  POST   /api/dns-ext/:provider/zones/:zone/records      { type, name, content, ttl, prio, proxied }
//  PUT    /api/dns-ext/:provider/zones/:zone/records/:id  { content, ttl, prio, proxied }
//  DELETE /api/dns-ext/:provider/zones/:zone/records/:id
// ============================================================

const express = require('express');
const { ok, fail, clientIp, wrap } = require('../lib/helpers');
const { isProvider } = require('../lib/dnsapi');
const engine = require('../lib/dnsapi/engine');
const { audit } = require('../database');

const router = express.Router();

router.param('provider', (req, res, next, p) => (isProvider(p) ? next() : fail(res, 400, 'Proveedor no soportado.')));

const describe = (req, r) => `${req.params.provider}: ${r.type} ${r.name} → ${r.content}`;

router.get('/:provider/zones', wrap(async (req, res) => {
  ok(res, { success: true, zones: await engine.listZones(req.params.provider) });
}));

router.get('/:provider/zones/:zone/records', wrap(async (req, res) => {
  ok(res, { success: true, ...(await engine.listRecords(req.params.provider, req.params.zone)) });
}));

router.post('/:provider/zones/:zone/records', wrap(async (req, res) => {
  const rec = await engine.createRecord(req.params.provider, req.params.zone, req.body || {});
  audit(req.user.username, clientIp(req), 'dnsext.create', describe(req, rec));
  ok(res, { success: true });
}));

router.put('/:provider/zones/:zone/records/:id', wrap(async (req, res) => {
  const rec = await engine.updateRecord(req.params.provider, req.params.zone, req.params.id, req.body || {});
  audit(req.user.username, clientIp(req), 'dnsext.update', describe(req, rec));
  ok(res, { success: true });
}));

router.delete('/:provider/zones/:zone/records/:id', wrap(async (req, res) => {
  const rec = await engine.deleteRecord(req.params.provider, req.params.zone, req.params.id);
  audit(req.user.username, clientIp(req), 'dnsext.delete', describe(req, rec));
  ok(res, { success: true });
}));

module.exports = router;
