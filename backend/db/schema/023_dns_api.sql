-- dns_api: credenciales de la API de un proveedor de DNS externo (cifradas con
-- AES-256-GCM), una fila por proveedor. Las usa el reto DNS-01 de los
-- certificados wildcard (lib/dnsapi + scripts/dns01-hook.js).
CREATE TABLE IF NOT EXISTS dns_api (
  provider    TEXT PRIMARY KEY CHECK (provider IN ('cloudflare', 'ionos')),
  credentials TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
