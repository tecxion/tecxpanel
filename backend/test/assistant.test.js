'use strict';

// Asistente de IA: herramientas contra la lista blanca real y bucle de chat con un
// cliente de Anthropic y un fetch interno falsos (sin red). BD temporal.
const fs = require('fs');
const os = require('os');
const path = require('path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-assistant-'));
process.env.TXPL_DIR = TMP;
process.env.TXPL_DB = path.join(TMP, 'test.db');

const test = require('node:test');
const assert = require('node:assert/strict');
require('../lib/crypto').initEncryption('clave-de-test-con-mas-de-32-caracteres!!');
const { queries } = require('../database');
const { isAllowed } = require('../lib/apitokens');
const A = require('../lib/assistant');
const engine = require('../lib/assistant/engine');

const KEY = 'sk-ant-api03-' + 'x'.repeat(40);

test('cada herramienta cae en la lista blanca de su ámbito y valida sus argumentos', () => {
  const sample = { idApp: 3, idContenedor: 'txpl-app-gitea', nombreCert: 'ejemplo.es', modo: 'reload' };
  for (const t of A.TOOLS) {
    const input = Object.fromEntries(Object.entries(t.args).map(([k, type]) => [k, sample[type]]));
    assert.ok(isAllowed(t.scope, t.method, A.toolPath(t, input)), t.name);
    if (t.scope === 'write') assert.ok(!isAllowed('read', t.method, A.toolPath(t, input)), t.name);
  }
  const logs = A.getTool('logs_contenedor');
  assert.throws(() => A.toolPath(logs, { id: '../auth' }));
  assert.throws(() => A.toolPath(logs, { id: '..' }));
  assert.throws(() => A.toolPath(A.getTool('reiniciar_app'), { id: 1, modo: 'stop' }));
  assert.throws(() => A.toolPath(A.getTool('logs_app'), { id: '1' }));
  const defs = A.apiTools();
  assert.equal(defs.length, A.TOOLS.length);
  assert.deepEqual(defs.find((d) => d.name === 'reiniciar_app').input_schema.required, ['id', 'modo']);
  assert.ok(A.isValidApiKey(KEY) && !A.isValidApiKey('sk-otra') && !A.isValidApiKey('sk-ant-a b'));
  assert.ok(A.isValidHistory([{ role: 'user', content: 'hola' }]));
  assert.ok(!A.isValidHistory([{ role: 'system', content: 'x' }]));
  assert.ok(!A.isValidHistory([{ role: 'assistant', content: 'x' }]));
});

// Cliente falso: devuelve las respuestas de `script` en orden y guarda las peticiones.
function fake(script) {
  const calls = [];
  engine.deps.client = (apiKey) => ({
    models: { retrieve: async (m) => { if (apiKey !== KEY) throw Object.assign(new Error('no'), { status: 401 }); return { id: m }; } },
    beta: { messages: { create: async (req) => { calls.push(JSON.parse(JSON.stringify(req))); return script.shift(); } } },
  });
  const fetched = [];
  engine.deps.fetch = async (url, opts) => { fetched.push({ url, ...opts }); return { ok: true, status: 200, text: async () => '{"sites":[]}' }; };
  return { calls, fetched };
}

test('config: la clave se prueba, se guarda cifrada y nunca se devuelve', async () => {
  fake([]);
  await assert.rejects(engine.saveConfig({ apiKey: 'sk-ant-' + 'y'.repeat(30), model: 'claude-opus-5-5' }), /rechazó/);
  await assert.rejects(engine.saveConfig({ apiKey: KEY, model: 'gpt-5' }), /Modelo/);
  await engine.saveConfig({ apiKey: KEY, model: 'claude-sonnet-5-5' });
  const stored = queries.getPanelFlag.get('assistant_key').value;
  assert.ok(stored.startsWith('enc:v1:') && !stored.includes(KEY));
  assert.deepEqual(engine.getConfig(), { configured: true, model: 'claude-sonnet-5-5' });
});

test('chat: ejecuta las consultas solo y para en las acciones hasta que el usuario decide', async () => {
  await engine.saveConfig({ apiKey: KEY, model: 'claude-opus-5-5' });
  const { calls, fetched } = fake([
    { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'listar_sitios', input: {} }] },
    { stop_reason: 'tool_use', content: [{ type: 'text', text: 'Voy a reiniciar.' }, { type: 'tool_use', id: 't2', name: 'reiniciar_app', input: { id: 4, modo: 'restart' } }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hecho.' }] },
  ]);
  const r1 = await engine.chat({ messages: [{ role: 'user', content: 'reinicia la app 4' }] }, 'Bearer jwt');
  assert.equal(fetched.length, 1);
  assert.ok(fetched[0].url.endsWith('/api/websites'));
  assert.equal(fetched[0].headers.Authorization, 'Bearer jwt');
  assert.deepEqual(r1.pending, [{ id: 't2', name: 'reiniciar_app', input: { id: 4, modo: 'restart' } }]);
  assert.equal(calls[0].model, 'claude-opus-5-5');
  assert.equal(calls[0].fallbacks, 'default');

  const r2 = await engine.chat({ messages: r1.messages, approve: true }, 'Bearer jwt');
  assert.equal(fetched[1].method, 'POST');
  assert.ok(fetched[1].url.endsWith('/api/apps/4/restart'));
  assert.equal(r2.pending, undefined);
  assert.equal(r2.messages.at(-1).content[0].text, 'Hecho.');
});

test('chat: una acción rechazada no se ejecuta y el modelo lo sabe', async () => {
  const { calls, fetched } = fake([{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Vale.' }] }]);
  const messages = [
    { role: 'user', content: 'haz un backup' },
    { role: 'assistant', content: [{ type: 'tool_use', id: 'b1', name: 'crear_backup', input: {} }] },
  ];
  const r = await engine.chat({ messages, approve: false }, 'Bearer jwt');
  assert.equal(fetched.length, 0);
  const result = calls[0].messages.at(-1).content[0];
  assert.equal(result.tool_use_id, 'b1');
  assert.equal(result.is_error, true);
  assert.equal(r.messages.at(-1).content[0].text, 'Vale.');
});

test('chat: herramienta inventada o argumentos malos no llegan a la API del panel', async () => {
  const { fetched } = fake([
    { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'x1', name: 'ejecutar_comando', input: { comando: 'rm -rf /' } }, { type: 'tool_use', id: 'x2', name: 'logs_contenedor', input: { id: '../../auth/tokens' } }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'No puedo.' }] },
  ]);
  const r = await engine.chat({ messages: [{ role: 'user', content: 'hola' }] }, 'Bearer jwt');
  assert.equal(fetched.length, 0);
  assert.ok(r.messages[2].content.every((x) => x.is_error));
});

test('chat: sin clave configurada responde 409', async () => {
  engine.deleteConfig();
  await assert.rejects(engine.chat({ messages: [{ role: 'user', content: 'hola' }] }, ''), (e) => e.http === 409);
});

test('las herramientas del asistente son las read/write del MCP (mcp/tools.js)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'mcp', 'tools.js'), 'utf8');
  const mcp = [...src.matchAll(/(?:get\(|post\('write', )'([a-z_]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(A.TOOLS.map((t) => t.name).sort(), mcp);
});
