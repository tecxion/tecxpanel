'use strict';

// ============================================================
//  TecXPaneL — Asistente de IA: motor
//
//  Config (clave de la API de Anthropic cifrada + modelo) en panel_flags.
//  El historial lo guarda el navegador y lo reenvía entero en cada turno.
//  Las herramientas llaman a la propia API del panel por 127.0.0.1 con la
//  misma cabecera Authorization del usuario: mismos permisos y misma auditoría
//  que si las pulsara él. Las de ámbito `write` se detienen hasta que el
//  usuario las autoriza (pending → approve true/false).
// ============================================================

const Anthropic = require('@anthropic-ai/sdk');
const { queries } = require('../../database');
const { encryptSecret, decryptSecret } = require('../crypto');
const { isAllowed } = require('../apitokens');
const A = require('./index');

const PORT = parseInt(process.env.TXPL_PORT || '8585', 10);
const MAX_STEPS = 12; // vueltas de herramientas por mensaje, para no quemar tokens en un bucle

const flag = (k) => queries.getPanelFlag.get(k)?.value || '';

function getConfig() {
  const model = flag('assistant_model');
  return { configured: !!flag('assistant_key'), model: A.isModel(model) ? model : A.DEFAULT_MODEL };
}

// Para tests: se puede sustituir el cliente y el fetch interno.
const deps = {
  client: (apiKey) => new Anthropic({ apiKey }),
  fetch: (...a) => fetch(...a),
};

async function saveConfig({ apiKey, model }) {
  if (!A.isModel(model)) throw Object.assign(new Error('Modelo no válido.'), { http: 400 });
  if (apiKey) {
    if (!A.isValidApiKey(apiKey)) throw Object.assign(new Error('La clave debe empezar por sk-ant-.'), { http: 400 });
    try { await deps.client(apiKey).models.retrieve(model); } catch (e) {
      throw Object.assign(new Error(`Anthropic rechazó la clave (${e.status || 'sin conexión'}).`), { http: 400 });
    }
    queries.setPanelFlag.run('assistant_key', encryptSecret(apiKey));
  } else if (!flag('assistant_key')) {
    throw Object.assign(new Error('Falta la clave de la API.'), { http: 400 });
  }
  queries.setPanelFlag.run('assistant_model', model);
}

function deleteConfig() {
  queries.setPanelFlag.run('assistant_key', '');
}

// Ejecuta una herramienta contra la API del panel. Devuelve un bloque tool_result.
async function runTool(block, authorization) {
  const result = (text, isError) => ({ type: 'tool_result', tool_use_id: block.id, content: A.clip(text), ...(isError ? { is_error: true } : {}) });
  const tool = A.getTool(block.name);
  if (!tool) return result('Herramienta desconocida.', true);
  let path;
  try { path = A.toolPath(tool, block.input); } catch (e) { return result(e.message, true); }
  if (!isAllowed(tool.scope, tool.method, path)) return result('Ruta no permitida.', true);
  try {
    const r = await deps.fetch(`http://127.0.0.1:${PORT}${path}`, {
      method: tool.method,
      headers: { Authorization: authorization, 'Content-Type': 'application/json' },
      body: tool.body ? JSON.stringify(tool.body) : undefined,
      signal: AbortSignal.timeout(tool.scope === 'write' ? 600_000 : 60_000),
    });
    const text = await r.text();
    return result(r.ok ? text : `HTTP ${r.status}: ${text}`, !r.ok);
  } catch (e) {
    return result(`No se pudo ejecutar: ${e.message}`, true);
  }
}

const toolUses = (msg) => (Array.isArray(msg?.content) ? msg.content.filter((b) => b.type === 'tool_use') : []);
const isWrite = (b) => A.getTool(b.name)?.scope === 'write';

// Un turno de conversación. `messages` es el historial completo (se devuelve ampliado).
// Si el último mensaje del asistente tiene acciones pendientes, `approve` decide.
async function chat({ messages, approve }, authorization) {
  if (!A.isValidHistory(messages)) throw Object.assign(new Error('Conversación no válida.'), { http: 400 });
  const stored = flag('assistant_key');
  if (!stored) throw Object.assign(new Error('Configura antes la clave de la API de Anthropic.'), { http: 409 });
  const { model } = getConfig();
  const client = deps.client(decryptSecret(stored));
  const msgs = messages.slice();

  for (let step = 0; step < MAX_STEPS; step++) {
    const last = msgs[msgs.length - 1];
    const uses = last.role === 'assistant' ? toolUses(last) : [];
    if (uses.length) {
      if (uses.some(isWrite) && typeof approve !== 'boolean') {
        return { messages: msgs, pending: uses.filter(isWrite).map((b) => ({ id: b.id, name: b.name, input: b.input })) };
      }
      const results = [];
      for (const b of uses) {
        results.push(isWrite(b) && !approve
          ? { type: 'tool_result', tool_use_id: b.id, content: 'El usuario NO autorizó esta acción. No la repitas salvo que te lo pida.', is_error: true }
          : await runTool(b, authorization));
      }
      approve = undefined; // la autorización vale solo para las acciones que se le mostraron
      msgs.push({ role: 'user', content: results });
    } else if (last.role === 'assistant') {
      return { messages: msgs };
    }

    let res;
    try {
      res = await client.beta.messages.create({
        model,
        max_tokens: 16000,
        system: A.SYSTEM_PROMPT,
        tools: A.apiTools(),
        output_config: { effort: 'medium' },
        ...(A.usesFallbacks(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
        messages: msgs,
      });
    } catch (e) {
      const msg = e.status === 401 ? 'La clave de la API no es válida o se revocó.'
        : e.status === 429 ? 'Límite de uso de la API alcanzado. Prueba en un momento.'
        : `Error de la API de Anthropic: ${e.message}`;
      throw Object.assign(new Error(msg), { http: 502 });
    }
    msgs.push({ role: 'assistant', content: res.content });
    if (res.stop_reason === 'refusal') return { messages: msgs, notice: 'El modelo se negó a responder a esta petición.' };
    if (res.stop_reason === 'max_tokens') return { messages: msgs, notice: 'La respuesta se cortó por larga.' };
  }
  return { messages: msgs, notice: 'Demasiados pasos seguidos; pídele que continúe si hace falta.' };
}

module.exports = { getConfig, saveConfig, deleteConfig, chat, runTool, deps };
