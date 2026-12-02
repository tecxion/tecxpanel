'use strict';

// ============================================================
//  TecXPaneL — Helpers puros del Catálogo de aplicaciones
//
//  Definición DECLARATIVA de las apps instalables con un clic y
//  funciones puras (sin DB, sin efectos) para validar opciones y
//  construir configuraciones. Añadir una app nueva = añadir una
//  entrada a CATALOG + sus tests.
// ============================================================

const { isValidDomain } = require('../validators');

// Cada entrada declara: modos soportados, receta docker (imagen con TAG
// FIJADO — sin tag la Docker API descarga TODAS las etiquetas), receta
// nativa/pm2 y si necesita base de datos MySQL del host.
const CATALOG = [
  {
    id: 'wordpress',
    name: 'WordPress',
    description: 'El CMS más usado del mundo. Blogs, webs corporativas y tiendas (WooCommerce).',
    icon: 'ti-brand-wordpress',
    modes: ['docker', 'native'],
    docker: { image: 'wordpress', tag: '6.8-apache', port: 80, dataPath: '/var/www/html' },
    native: { type: 'php' },
    db: 'mysql',
  },
  {
    id: 'ghost',
    name: 'Ghost',
    description: 'Plataforma de publicación y newsletters, moderna y rápida (Node.js).',
    icon: 'ti-ghost',
    modes: ['docker', 'pm2'],
    docker: { image: 'ghost', tag: '5-alpine', port: 2368, dataPath: '/var/lib/ghost/content' },
    native: { type: 'node' },
    db: 'mysql',
  },
  {
    id: 'nextcloud',
    name: 'Nextcloud',
    description: 'Tu nube privada: archivos, fotos, calendario y contactos. (SQLite interno, válido para uso personal.)',
    icon: 'ti-cloud',
    modes: ['docker'],
    docker: { image: 'nextcloud', tag: '31-apache', port: 80, dataPath: '/var/www/html' },
    native: null,
    db: null,
  },
  {
    id: 'vaultwarden',
    name: 'Vaultwarden',
    description: 'Gestor de contraseñas compatible con Bitwarden, ligero y auto-alojado.',
    icon: 'ti-shield-lock',
    modes: ['docker'],
    docker: { image: 'vaultwarden/server', tag: '1.34.1', port: 80, dataPath: '/data' },
    native: null,
    db: null,
  },
  {
    id: 'uptime-kuma',
    name: 'Uptime Kuma',
    description: 'Monitorización de servicios con avisos: web, TCP, ping, certificados.',
    icon: 'ti-activity-heartbeat',
    modes: ['docker', 'pm2'],
    docker: { image: 'louislam/uptime-kuma', tag: '1.23.16', port: 3001, dataPath: '/app/data' },
    native: { type: 'node' },
    db: null,
  },
  // ── Multicontenedor (Docker Compose): recetas en ./compose.js ──
  {
    id: 'gitea',
    name: 'Gitea',
    description: 'Tu propio GitHub: repositorios Git, issues, pull requests y wiki. Ligero.',
    icon: 'ti-brand-git',
    modes: ['compose'],
    db: null,
    note: 'Al abrir la URL completa el asistente: deja SQLite como base de datos y crea tu usuario administrador. Se clona por HTTPS (SSH desactivado).',
  },
  {
    id: 'plausible',
    name: 'Plausible Analytics',
    description: 'Estadísticas web sencillas y respetuosas con la privacidad, sin cookies. Alternativa a Google Analytics.',
    icon: 'ti-chart-bar',
    modes: ['compose'],
    db: null,
    note: 'Necesita unos 2 GB de RAM libres (ClickHouse). Crea tu cuenta en la URL nada más instalar.',
  },
  {
    id: 'immich',
    name: 'Immich',
    description: 'Copia de tus fotos y vídeos desde el móvil, con búsqueda inteligente y caras. Alternativa a Google Fotos.',
    icon: 'ti-photo',
    modes: ['compose'],
    db: null,
    note: 'Necesita unos 4 GB de RAM libres. Las fotos se guardan en /opt/txpl/data/catalog/immich/library. Crea la cuenta de administrador en la URL nada más instalar.',
  },
  {
    id: 'supabase',
    name: 'Supabase',
    description: 'Backend completo sobre PostgreSQL: base de datos, autenticación, API REST, almacenamiento y tiempo real.',
    icon: 'ti-database-heart',
    modes: ['compose'],
    db: null,
    note: 'Unos 12 contenedores y 4 GB de RAM libres. Supabase Studio pide el usuario y la contraseña de arriba.',
  },
  {
    id: 'minio',
    name: 'MinIO',
    description: 'Almacenamiento de objetos compatible con S3 para copias, ficheros de apps y medios.',
    icon: 'ti-bucket',
    modes: ['compose'],
    db: null,
    note: 'Usa el fork comunitario pgsty/minio (MinIO ya no publica imágenes Docker). El dominio abre la consola; la API S3 queda en 127.0.0.1:TXPL_PORT_API (publícala con un sitio de tipo proxy si la necesitas fuera).',
  },
  {
    id: 'ollama',
    name: 'Ollama + Open WebUI',
    description: 'Modelos de IA en tu propio servidor con una interfaz tipo chat. Sin enviar datos a terceros.',
    icon: 'ti-robot',
    modes: ['compose'],
    db: null,
    note: 'La primera cuenta que se registre será la de administrador: créala nada más instalar. Sin GPU va lento; empieza con un modelo pequeño (p. ej. llama3.2:3b, unos 2 GB).',
  },
];

const getEntry = (id) => CATALOG.find((e) => e.id === id) || null;

const containerName = (id) => `txpl-app-${id}`;
const pm2Name = (id) => `txpl-app-${id}`;
const volumeName = (id) => `txpl_${id}_data`;
const nginxConfName = (id) => `txpl-app-${id}`;

// Valida y NORMALIZA las opciones de instalación. Devuelve
// { ok:true, opts:{ mode, domain, ssl } } o { ok:false, error }.
function validateInstallOptions(entry, raw = {}) {
  const mode = String(raw.mode || '');
  if (!entry.modes.includes(mode)) {
    return { ok: false, error: `La app ${entry.name} no soporta el modo "${mode}".` };
  }
  let domain = null;
  const domainRaw = String(raw.domain || '').trim();
  if (domainRaw) {
    if (!isValidDomain(domainRaw)) return { ok: false, error: 'Dominio inválido.' };
    domain = domainRaw;
  }
  // El modo nativo PHP escribe en /var/www/<dominio>: el dominio es obligatorio.
  if (mode === 'native' && !domain) {
    return { ok: false, error: 'El modo nativo requiere un dominio.' };
  }
  const ssl = !!raw.ssl;
  if (ssl && !domain) return { ok: false, error: 'SSL requiere un dominio.' };
  return { ok: true, opts: { mode, domain, ssl } };
}

// Env vars de conexión a la DB según la app. dbHost varía por modo:
// '172.17.0.1'/'host.docker.internal' (docker) o 'localhost' (nativo/pm2).
function buildDbEnv(entryId, dbCreds, dbHost) {
  if (!dbCreds) return [];
  if (entryId === 'wordpress') {
    return [
      `WORDPRESS_DB_HOST=${dbHost}`,
      `WORDPRESS_DB_NAME=${dbCreds.name}`,
      `WORDPRESS_DB_USER=${dbCreds.user}`,
      `WORDPRESS_DB_PASSWORD=${dbCreds.password}`,
    ];
  }
  if (entryId === 'ghost') {
    return [
      'database__client=mysql',
      `database__connection__host=${dbHost}`,
      `database__connection__database=${dbCreds.name}`,
      `database__connection__user=${dbCreds.user}`,
      `database__connection__password=${dbCreds.password}`,
    ];
  }
  return [];
}

// Config para POST /containers/create de la Docker API.
// El puerto host SIEMPRE se publica solo en 127.0.0.1: el acceso externo
// pasa por el proxy Nginx (o no existe, si el usuario no puso dominio).
function buildAppContainerConfig(entry, { hostPort, domain = null, dbCreds = null, dbHost = null } = {}) {
  const cPort = `${entry.docker.port}/tcp`;
  const env = [...buildDbEnv(entry.id, dbCreds, dbHost)];
  if (entry.id === 'ghost') {
    // Ghost necesita saber su URL pública para generar enlaces correctos.
    env.push(`url=${domain ? `https://${domain}` : `http://localhost:${hostPort}`}`);
  }
  if (entry.id === 'nextcloud' && domain) env.push(`NEXTCLOUD_TRUSTED_DOMAINS=${domain}`);
  if (entry.id === 'vaultwarden' && domain) env.push(`DOMAIN=https://${domain}`);
  return {
    Image: `${entry.docker.image}:${entry.docker.tag}`,
    Env: env,
    ExposedPorts: { [cPort]: {} },
    HostConfig: {
      RestartPolicy: { Name: 'unless-stopped' },
      PortBindings: { [cPort]: [{ HostIp: '127.0.0.1', HostPort: String(hostPort) }] },
      Binds: [`${volumeName(entry.id)}:${entry.docker.dataPath}`],
      // host-gateway permite al contenedor resolver host.docker.internal
      // hacia el host (para el MySQL del host) también en Linux.
      ExtraHosts: ['host.docker.internal:host-gateway'],
    },
    Labels: domain ? { 'txpl.domain': domain } : {},
  };
}

// Contenido completo de wp-config.php (modo nativo). salts = bloque de
// define() de claves (de api.wordpress.org o generado con crypto.js).
function buildWpConfig({ dbName, dbUser, dbPass, salts }) {
  return `<?php
define( 'DB_NAME', '${dbName}' );
define( 'DB_USER', '${dbUser}' );
define( 'DB_PASSWORD', '${dbPass}' );
define( 'DB_HOST', 'localhost' );
define( 'DB_CHARSET', 'utf8mb4' );
define( 'DB_COLLATE', '' );

${salts}

$table_prefix = 'wp_';
define( 'WP_DEBUG', false );

if ( ! defined( 'ABSPATH' ) ) {
\tdefine( 'ABSPATH', __DIR__ . '/' );
}
require_once ABSPATH . 'wp-settings.php';
`;
}

// config.production.json de Ghost en modo PM2.
function buildGhostConfig({ url, port, dbName, dbUser, dbPass, contentPath }) {
  return {
    url,
    server: { port, host: '127.0.0.1' },
    database: {
      client: 'mysql',
      connection: { host: 'localhost', database: dbName, user: dbUser, password: dbPass },
    },
    mail: { transport: 'Direct' },
    logging: { transports: ['file', 'stdout'] },
    process: 'local',
    paths: { contentPath },
  };
}

module.exports = {
  CATALOG, getEntry,
  containerName, pm2Name, volumeName, nginxConfName,
  validateInstallOptions,
  buildDbEnv, buildAppContainerConfig, buildWpConfig, buildGhostConfig,
};
