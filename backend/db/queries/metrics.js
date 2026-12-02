'use strict';

// queries/metrics.js — historial de métricas (lib/metrics/engine.js) y peticiones por sitio.
const { db } = require('../client');

module.exports = {
  insertMetric: db.prepare('INSERT OR REPLACE INTO metrics (ts, cpu, mem, disk_used, disk_total) VALUES (?, ?, ?, ?, ?)'),
  listMetricsSince: db.prepare('SELECT ts, cpu, mem, disk_used, disk_total FROM metrics WHERE ts >= ? ORDER BY ts'),
  pruneMetrics: db.prepare('DELETE FROM metrics WHERE ts < ?'),
  addSiteRequests: db.prepare(`
    INSERT INTO site_requests (hour, domain, count, errors) VALUES (?, ?, ?, ?)
    ON CONFLICT(hour, domain) DO UPDATE SET count = count + excluded.count, errors = errors + excluded.errors`),
  listSiteRequestsSince: db.prepare('SELECT hour, domain, count, errors FROM site_requests WHERE hour >= ? ORDER BY hour'),
  pruneSiteRequests: db.prepare('DELETE FROM site_requests WHERE hour < ?'),
};
