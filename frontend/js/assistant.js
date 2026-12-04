// TecXPaneL — Asistente de IA (Claude con las herramientas del MCP)
//
// El historial vive aquí (en memoria) y se manda entero en cada turno: incluye los
// bloques de thinking/tool_use tal cual los devolvió la API, que deben volver sin tocar.

let aiMessages = [];
let aiPending = null;
let aiBusy = false;
let aiConfig = null;

const AI_LABELS = {
  estado_sistema: 'Consultando CPU, memoria y disco', estado_servicios: 'Revisando servicios', version_panel: 'Mirando la versión del panel', metricas_sistema: 'Revisando el historial de CPU, RAM y disco', versiones_app: 'Mirando las versiones de la app',
  listar_sitios: 'Listando sitios', listar_apps: 'Listando apps', logs_app: 'Leyendo logs de la app', listar_bases_datos: 'Listando bases de datos',
  listar_contenedores: 'Listando contenedores', logs_contenedor: 'Leyendo logs del contenedor', stats_contenedor: 'Midiendo el contenedor',
  certificados_ssl: 'Revisando certificados', listar_backups: 'Listando copias', errores_recientes: 'Buscando errores recientes',
  reiniciar_app: 'Reiniciar app', reiniciar_contenedor: 'Reiniciar contenedor', crear_backup: 'Crear copia de seguridad completa', renovar_ssl: 'Renovar certificado SSL',
};

// Markdown mínimo sobre texto ya escapado: bloques de código, `código` y **negrita**.
function aiFormat(text) {
  return esc(text)
    .replace(/```[\w-]*\n?([\s\S]*?)```/g, '<pre class="console">$1</pre>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
}

const aiArgs = (input) => Object.entries(input || {}).map(([k, v]) => `${k}: ${v}`).join(', ');

function aiRender() {
  const log = document.getElementById('ai-log');
  if (!log) return;
  let html = '';
  for (const m of aiMessages) {
    if (typeof m.content === 'string') { html += `<div class="ai-msg ai-user">${esc(m.content)}</div>`; continue; }
    for (const b of m.content) {
      if (b.type === 'text' && b.text) html += `<div class="ai-msg ai-bot">${aiFormat(b.text)}</div>`;
      else if (b.type === 'tool_use') html += `<div class="ai-tool"><i class="ti ti-tool"></i> ${esc(AI_LABELS[b.name] || b.name)}${b.input && Object.keys(b.input).length ? ` <span>(${esc(aiArgs(b.input))})</span>` : ''}</div>`;
      else if (b.type === 'tool_result' && b.is_error) html += `<div class="ai-tool ai-tool-err"><i class="ti ti-alert-triangle"></i> ${esc(String(b.content).slice(0, 200))}</div>`;
    }
  }
  if (aiPending) {
    html += `<div class="ai-confirm"><strong><i class="ti ti-hand-stop"></i> El asistente quiere:</strong><ul>${aiPending.map((p) => `<li>${esc(AI_LABELS[p.name] || p.name)}${Object.keys(p.input || {}).length ? ` (${esc(aiArgs(p.input))})` : ''}</li>`).join('')}</ul>
      <div style="display:flex;gap:8px"><button class="btn btn-primary btn-sm" onclick="aiDecide(true)"><i class="ti ti-check"></i> Autorizar</button><button class="btn btn-sm" onclick="aiDecide(false)"><i class="ti ti-x"></i> Rechazar</button></div></div>`;
  }
  if (aiBusy) html += '<div class="ai-tool"><i class="ti ti-loader-2 ti-spin"></i> Pensando…</div>';
  if (!html) html = '<div class="ai-empty"><i class="ti ti-robot"></i><p>Pregúntame lo que quieras sobre tu servidor.</p></div>';
  log.innerHTML = html;
  log.scrollTop = log.scrollHeight;
  const send = document.getElementById('ai-send');
  if (send) send.disabled = aiBusy || !!aiPending;
}

async function aiTurn(body) {
  aiBusy = true; aiRender();
  try {
    const r = await req('POST', '/assistant/chat', body);
    if (!r) return;
    if (r.error) { toast(r.error, 'error'); return; }
    aiMessages = r.messages;
    aiPending = r.pending || null;
    if (r.notice) toast(r.notice, 'warning');
  } catch (e) {
    toast('No se pudo hablar con el asistente', 'error');
  } finally {
    aiBusy = false; aiRender();
  }
}

function aiSend() {
  const ta = document.getElementById('ai-text');
  const text = ta.value.trim();
  if (!text || aiBusy || aiPending) return;
  ta.value = '';
  aiMessages.push({ role: 'user', content: text });
  aiTurn({ messages: aiMessages });
}

function aiDecide(approve) {
  if (!aiPending || aiBusy) return;
  aiPending = null;
  aiTurn({ messages: aiMessages, approve });
}

function aiReset() {
  if (aiBusy) return;
  aiMessages = []; aiPending = null; aiRender();
}

function aiShowSetup(show) {
  document.getElementById('ai-setup').style.display = show ? '' : 'none';
  document.getElementById('ai-chat').style.display = show ? 'none' : '';
  document.getElementById('ai-cancel-setup').style.display = show && aiConfig?.configured ? '' : 'none';
  document.getElementById('ai-delete-key').style.display = show && aiConfig?.configured ? '' : 'none';
  document.getElementById('ai-key').placeholder = aiConfig?.configured ? 'Déjala vacía para conservar la actual' : 'sk-ant-…';
}

async function loadAssistant() {
  const r = await req('GET', '/assistant/config');
  if (!r || r.error) return;
  aiConfig = r;
  document.getElementById('ai-model').innerHTML = r.models.map((m) => `<option value="${esc(m.id)}"${m.id === r.model ? ' selected' : ''}>${esc(m.label)}</option>`).join('');
  const label = r.models.find((m) => m.id === r.model);
  document.getElementById('ai-model-label').textContent = label ? label.label.replace(/ \(.*\)$/, '') : '';
  aiShowSetup(!r.configured);
  aiRender();
}

async function aiSaveConfig() {
  const apiKey = document.getElementById('ai-key').value.trim();
  const model = document.getElementById('ai-model').value;
  const r = await req('PUT', '/assistant/config', { apiKey, model });
  if (!r) return;
  if (r.error) { toast(r.error, 'error'); return; }
  document.getElementById('ai-key').value = '';
  toast('Asistente configurado', 'success');
  loadAssistant();
}

async function aiDeleteConfig() {
  if (!confirm('¿Borrar la clave de API? El asistente dejará de funcionar hasta que pongas otra.')) return;
  const r = await req('DELETE', '/assistant/config');
  if (r?.error) { toast(r.error, 'error'); return; }
  toast('Clave borrada', 'success');
  loadAssistant();
}

Object.assign(window, { loadAssistant, aiSend, aiDecide, aiReset, aiShowSetup, aiSaveConfig, aiDeleteConfig });
