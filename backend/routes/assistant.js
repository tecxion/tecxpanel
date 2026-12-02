'use strict';

// ============================================================
//  TecXPaneL — Asistente de IA (Claude + herramientas del MCP)
//  GET    /api/assistant/config → { configured, model, models }
//  PUT    /api/assistant/config → { apiKey?, model } (la clave se prueba y se guarda cifrada)
//  DELETE /api/assistant/config → borra la clave
//  POST   /api/assistant/chat   → { messages, approve? } → { messages, pending?, notice? }
// ============================================================

const express = require('express');
const { ok, clientIp, wrap } = require('../lib/helpers');
const { MODELS } = require('../lib/assistant');
const engine = require('../lib/assistant/engine');
const { audit } = require('../database');

const router = express.Router();

router.get('/config', (req, res) => ok(res, { success: true, ...engine.getConfig(), models: MODELS }));

router.put('/config', wrap(async (req, res) => {
  const { apiKey, model } = req.body || {};
  await engine.saveConfig({ apiKey: apiKey ? String(apiKey).trim() : '', model: String(model || '') });
  audit(req.user.username, clientIp(req), 'assistant.config', String(model || '')); // nunca la clave
  ok(res, { success: true });
}));

router.delete('/config', (req, res) => {
  engine.deleteConfig();
  audit(req.user.username, clientIp(req), 'assistant.config.delete', '');
  ok(res, { success: true });
});

router.post('/chat', wrap(async (req, res) => {
  const { messages, approve } = req.body || {};
  if (typeof approve === 'boolean') audit(req.user.username, clientIp(req), 'assistant.approve', approve ? 'autorizada' : 'rechazada');
  ok(res, { success: true, ...(await engine.chat({ messages, approve }, req.headers.authorization || '')) });
}));

module.exports = router;
