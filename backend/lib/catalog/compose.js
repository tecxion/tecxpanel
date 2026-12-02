'use strict';

// ============================================================
//  TecXPaneL — Catálogo: apps multicontenedor con Docker Compose
//
//  Helpers puros y recetas de las apps en modo 'compose' (Gitea,
//  Plausible, Immich, Supabase, MinIO, Ollama). Cada receta trae sus
//  ficheros (plantilla propia o los oficiales del proyecto, fijados a una
//  versión), las variables del .env (con secretos generados) y el puerto
//  que se publica en el dominio. SEGURIDAD: Docker se salta UFW, así que
//  todo puerto publicado se ata a 127.0.0.1 y se verifica antes de arrancar.
// ============================================================

// Fuerza a 127.0.0.1 cada puerto publicado de un docker-compose.yml (sintaxis
// corta: "8000:8000", "${PORT}:80/tcp"). Los que ya llevan IP se respetan.
function bindLocalPorts(yaml) {
  const lines = String(yaml).split('\n');
  let portsIndent = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const indent = line.search(/\S/);
    if (indent === -1) continue;
    if (portsIndent >= 0 && indent <= portsIndent) portsIndent = -1;
    const m = /^(\s*)ports:\s*$/.exec(line);
    if (m) { portsIndent = m[1].length; continue; }
    if (portsIndent < 0) continue;
    const item = /^(\s*-\s*)(['"]?)(.+?)\2\s*$/.exec(line);
    if (!item) continue;
    const value = item[3];
    if (/^(\d{1,3}(\.\d{1,3}){3}|\[[^\]]*\]):/.test(value) || !value.includes(':')) continue;
    lines[i] = `${item[1]}${item[2]}127.0.0.1:${value}${item[2]}`;
  }
  return lines.join('\n');
}

// Puertos publicados fuera de 127.0.0.1 según `docker compose config --format json`.
function exposedPorts(config) {
  const out = [];
  for (const [name, svc] of Object.entries((config && config.services) || {})) {
    for (const p of svc.ports || []) {
      if (p.published && p.host_ip !== '127.0.0.1') out.push(`${name}:${p.published}`);
    }
  }
  return out;
}

// Sustituye en un .env de ejemplo las claves dadas y añade las que falten.
function mergeEnv(text, values) {
  const pending = new Map(Object.entries(values).map(([k, v]) => [k, String(v)]));
  const lines = String(text || '').split('\n').map((line) => {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)=/.exec(line);
    if (!m || !pending.has(m[1])) return line;
    const v = pending.get(m[1]);
    pending.delete(m[1]);
    return `${m[1]}=${v}`;
  });
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  for (const [k, v] of pending) lines.push(`${k}=${v}`);
  return lines.join('\n') + '\n';
}

// Lee un .env a objeto (para mostrar las credenciales finales).
function parseEnv(text) {
  const out = {};
  for (const line of String(text || '').split('\n')) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
  return out;
}

// ── Plantillas propias ───────────────────────────────────────
const GITEA_YML = `services:
  gitea:
    image: gitea/gitea:28.4.0
    restart: unless-stopped
    environment:
      - USER_UID=1000
      - USER_GID=1000
      - GITEA__server__ROOT_URL=\${ROOT_URL}
      - GITEA__server__DOMAIN=\${PUBLIC_HOST}
      - GITEA__server__DISABLE_SSH=true
    volumes:
      - gitea-data:/data
    ports:
      - "127.0.0.1:\${TXPL_PORT}:3000"
volumes:
  gitea-data:
`;

const MINIO_YML = `services:
  minio:
    image: pgsty/minio:RELEASE.2026-08-04T00-00-00Z
    restart: unless-stopped
    command: server /data --console-address :9001
    environment:
      - MINIO_ROOT_USER=\${MINIO_ROOT_USER}
      - MINIO_ROOT_PASSWORD=\${MINIO_ROOT_PASSWORD}
      - MINIO_BROWSER_REDIRECT_URL=\${PUBLIC_URL}
    volumes:
      - minio-data:/data
    ports:
      - "127.0.0.1:\${TXPL_PORT}:9001"
      - "127.0.0.1:\${TXPL_PORT_API}:9000"
volumes:
  minio-data:
`;

const OLLAMA_YML = `services:
  ollama:
    image: ollama/ollama:0.40.19
    restart: unless-stopped
    volumes:
      - ollama:/root/.ollama
  open-webui:
    image: ghcr.io/open-webui/open-webui:v0.13.5
    restart: unless-stopped
    depends_on:
      - ollama
    environment:
      - OLLAMA_BASE_URL=http://ollama:11434
      - WEBUI_SECRET_KEY=\${WEBUI_SECRET_KEY}
      - WEBUI_URL=\${PUBLIC_URL}
    volumes:
      - open-webui:/app/backend/data
    ports:
      - "127.0.0.1:\${TXPL_PORT}:8080"
volumes:
  ollama:
  open-webui:
`;

// Plausible: compose oficial de community-edition (rama v3.2.2) + override con el puerto.
const PLAUSIBLE_RAW = 'https://raw.githubusercontent.com/plausible/community-edition/5ce37d85f75fba08f2aeef016310f9f7abab5804';
const PLAUSIBLE_OVERRIDE = `services:
  plausible:
    ports:
      - "127.0.0.1:\${TXPL_PORT}:8000"
`;
const IMMICH_REL = 'https://github.com/immich-app/immich/releases/download/v3.4.2';

// ctx: { ports:[n…], url (sin / final), host, hex(n), b64(n) }
const RECIPES = {
  gitea: {
    ports: 1,
    templates: { 'docker-compose.yml': GITEA_YML },
    env: (c) => ({ TXPL_PORT: c.ports[0], ROOT_URL: c.url + '/', PUBLIC_HOST: c.host }),
  },
  plausible: {
    ports: 1,
    download: {
      'compose.yml': `${PLAUSIBLE_RAW}/compose.yml`,
      'clickhouse/logs.xml': `${PLAUSIBLE_RAW}/clickhouse/logs.xml`,
      'clickhouse/ipv4-only.xml': `${PLAUSIBLE_RAW}/clickhouse/ipv4-only.xml`,
      'clickhouse/low-resources.xml': `${PLAUSIBLE_RAW}/clickhouse/low-resources.xml`,
      'clickhouse/default-profile-low-resources-overrides.xml': `${PLAUSIBLE_RAW}/clickhouse/default-profile-low-resources-overrides.xml`,
    },
    templates: { 'compose.override.yml': PLAUSIBLE_OVERRIDE },
    env: (c) => ({ TXPL_PORT: c.ports[0], BASE_URL: c.url, SECRET_KEY_BASE: c.b64(48), TOTP_VAULT_KEY: c.b64(32), HTTP_PORT: 8000 }),
  },
  immich: {
    ports: 0,
    fixedPort: 2283, // la publica su compose oficial
    download: { 'docker-compose.yml': `${IMMICH_REL}/docker-compose.yml`, 'example.env': `${IMMICH_REL}/example.env` },
    envFrom: 'example.env',
    env: (c) => ({ IMMICH_VERSION: 'v3.4.2', DB_PASSWORD: c.hex(16), UPLOAD_LOCATION: './library', DB_DATA_LOCATION: './postgres' }),
  },
  supabase: {
    ports: 3,
    git: { repo: 'https://github.com/supabase/supabase.git', ref: 'self-hosted/v0.8.6', path: 'docker' },
    envFrom: '.env.example',
    env: (c) => ({
      SUPABASE_PUBLIC_URL: c.url, API_EXTERNAL_URL: c.url + '/auth/v1', SITE_URL: c.url, PROXY_DOMAIN: c.host,
      API_GW_HTTP_PORT: c.ports[0], KONG_HTTP_PORT: c.ports[0], POSTGRES_PORT: c.ports[1], POOLER_PROXY_PORT_TRANSACTION: c.ports[2],
      POOLER_TENANT_ID: c.hex(8),
    }),
    // Generadores oficiales de Supabase: secretos, claves JWT y claves asimétricas.
    post: [['sh', ['utils/generate-keys.sh', '--update-env']], ['sh', ['utils/add-new-auth-keys.sh', '--update-env']]],
    show: ['DASHBOARD_USERNAME', 'DASHBOARD_PASSWORD', 'ANON_KEY', 'SERVICE_ROLE_KEY', 'POSTGRES_PASSWORD'],
  },
  minio: {
    ports: 2,
    templates: { 'docker-compose.yml': MINIO_YML },
    env: (c) => ({ TXPL_PORT: c.ports[0], TXPL_PORT_API: c.ports[1], MINIO_ROOT_USER: 'admin', MINIO_ROOT_PASSWORD: c.hex(16), PUBLIC_URL: c.url }),
    show: ['MINIO_ROOT_USER', 'MINIO_ROOT_PASSWORD', 'TXPL_PORT_API'],
  },
  ollama: {
    ports: 1,
    templates: { 'docker-compose.yml': OLLAMA_YML },
    env: (c) => ({ TXPL_PORT: c.ports[0], WEBUI_SECRET_KEY: c.hex(32), PUBLIC_URL: c.url }),
  },
};

module.exports = { bindLocalPorts, exposedPorts, mergeEnv, parseEnv, RECIPES };
