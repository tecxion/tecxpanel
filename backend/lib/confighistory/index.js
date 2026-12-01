'use strict';

// ============================================================
//  TecXPaneL — Historial de cambios de configuración (.env y cron)
//
//  validateEnv es puro. record/list/load guardan el estado ANTERIOR a
//  cada cambio en `config_history`, cifrado (un .env o un comando de
//  cron pueden llevar contraseñas), y conservan los KEEP últimos.
// ============================================================

const { encryptSecret, decryptSecret } = require('../crypto');

const KEEP = 30;
const RE_KEY = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

// validateEnv(text) → { errors: [], warnings: [] } con mensajes "Línea N: …".
// Admite comentarios, `export KEY=…`, espacios junto al = y valores entre
// comillas de varias líneas (como dotenv).
function validateEnv(text) {
  const errors = [], warnings = [], seen = new Map();
  const lines = String(text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith('#')) continue;
    const n = i + 1;
    const m = raw.replace(/^export\s+/, '').match(/^([^=\s]+)\s*=\s*(.*)$/);
    if (!m) { errors.push(`Línea ${n}: debe tener la forma CLAVE=valor.`); continue; }
    const [, key, value] = m;
    if (!RE_KEY.test(key)) errors.push(`Línea ${n}: «${key}» no es un nombre de variable válido (letras, números y _; no puede empezar por número).`);
    if (seen.has(key)) warnings.push(`Línea ${n}: ${key} ya estaba en la línea ${seen.get(key)}; vale la última.`);
    seen.set(key, n);
    const quote = value[0];
    if ((quote === '"' || quote === "'" || quote === '`') && value.indexOf(quote, 1) === -1) {
      // Comilla abierta: se cierra en una línea siguiente (valor multilínea) o es un error.
      let j = i + 1;
      while (j < lines.length && !lines[j].includes(quote)) j++;
      if (j >= lines.length) { errors.push(`Línea ${n}: la comilla ${quote} de ${key} no se cierra.`); break; }
      i = j;
    }
  }
  return { errors, warnings };
}

// ---- Persistencia (cifrada) ----
// La BD se carga al usarla para que validateEnv (puro) no la abra.
const db = () => require('../../database').queries;

function record(kind, target, data, username, label) {
  const t = String(target);
  db().insertConfigHistory.run(kind, t, encryptSecret(JSON.stringify(data)), username || 'system', label);
  db().pruneConfigHistory.run(kind, t, kind, t, KEEP);
}

// Sin target: todo el historial de ese tipo (cron, para recuperar tareas borradas).
const list = (kind, target) => (target == null
  ? db().listConfigHistoryKind.all(kind)
  : db().listConfigHistory.all(kind, String(target)));

// { row, data } o null si no existe, es de otro tipo o no se puede descifrar.
function load(id, kind) {
  const row = db().getConfigHistory.get(+id);
  if (!row || row.kind !== kind) return null;
  try { return { row, data: JSON.parse(decryptSecret(row.data)) }; } catch (_) { return null; }
}

module.exports = { validateEnv, record, list, load, KEEP };
