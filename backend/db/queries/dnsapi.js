'use strict';

// queries/dnsapi.js — credenciales de proveedores de DNS externos (lib/dnsapi).
const { db } = require('../client');

module.exports = {
  listDnsApi: db.prepare('SELECT provider, created_at FROM dns_api ORDER BY provider'),
  getDnsApi: db.prepare('SELECT * FROM dns_api WHERE provider = ?'),
  saveDnsApi: db.prepare(`INSERT INTO dns_api (provider, credentials) VALUES (?, ?)
    ON CONFLICT(provider) DO UPDATE SET credentials = excluded.credentials, created_at = datetime('now')`),
  deleteDnsApi: db.prepare('DELETE FROM dns_api WHERE provider = ?'),
};
