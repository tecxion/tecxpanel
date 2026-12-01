-- config_history: estado ANTERIOR a cada cambio de un .env de app (kind 'env', target = id
-- de la app) o de una tarea cron (kind 'cron', target = id de la tarea). `data` va cifrado
-- (JSON). Se conservan los 30 últimos por recurso. Permite deshacer cualquier cambio.
CREATE TABLE IF NOT EXISTS config_history (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  kind       TEXT NOT NULL,
  target     TEXT NOT NULL,
  data       TEXT NOT NULL,
  username   TEXT NOT NULL,
  label      TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_config_history_target ON config_history (kind, target, id);
