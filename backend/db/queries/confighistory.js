'use strict';

// queries/confighistory.js — historial de cambios de .env y cron (lib/confighistory).
const { db } = require('../client');

const COLS = 'id, kind, target, username, label, created_at';

module.exports = {
  insertConfigHistory: db.prepare('INSERT INTO config_history (kind, target, data, username, label) VALUES (?, ?, ?, ?, ?)'),
  listConfigHistory: db.prepare(`SELECT ${COLS} FROM config_history WHERE kind = ? AND target = ? ORDER BY id DESC`),
  listConfigHistoryKind: db.prepare(`SELECT ${COLS} FROM config_history WHERE kind = ? ORDER BY id DESC LIMIT 100`),
  getConfigHistory: db.prepare('SELECT * FROM config_history WHERE id = ?'),
  deleteConfigHistoryTarget: db.prepare('DELETE FROM config_history WHERE kind = ? AND target = ?'),
  pruneConfigHistory: db.prepare(`
    DELETE FROM config_history WHERE kind = ? AND target = ? AND id NOT IN (
      SELECT id FROM config_history WHERE kind = ? AND target = ? ORDER BY id DESC LIMIT ?)`),
};
