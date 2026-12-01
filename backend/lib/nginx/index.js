'use strict';

// ============================================================
//  TecXPaneL — Utilidades de Nginx (capa compartida)
//
//  ¿Por qué existe este archivo?
//  Antes, la lógica para crear configuraciones de Nginx ("vhosts")
//  estaba copiada en cuatro sitios distintos: sitios web, apps,
//  Docker y bases de datos (phpMyAdmin). Eso es frágil: si arreglas
//  algo en uno, los demás se quedan desactualizados.
//
//  Aquí lo unificamos todo en un único lugar:
//    1) GENERADORES: funciones que devuelven el TEXTO de un vhost.
//    2) OPERACIONES: funciones que escriben ese texto en disco,
//       comprueban que Nginx lo acepta y recargan el servicio.
//
//  Un "vhost" (virtual host) es un bloque `server { ... }` que le
//  dice a Nginx cómo atender un dominio o un puerto concreto.
// ============================================================

const path = require('path');
const fs = require('fs');
const { runSafe } = require('../common/run');
const { checkSslPrereqs } = require('../ssl/precheck');

// Carpetas estándar de Nginx en Debian/Ubuntu:
//  - sites-available: donde viven TODOS los ficheros de configuración.
//  - sites-enabled:   enlaces simbólicos a los que están ACTIVOS.
// Activar un sitio = crear un symlink de "available" a "enabled".
const NGINX_AVAILABLE = '/etc/nginx/sites-available';
const NGINX_ENABLED = '/etc/nginx/sites-enabled';

// Carpeta raíz donde se alojan los archivos de los sitios web.
// path.resolve normaliza la ruta (quita "..", barras dobles, etc.).
const SITES_DIR = path.resolve(process.env.SITES_DIR || '/var/www');

// Endurecimiento anti-webshell común a los sitios que sirven ficheros:
//  - DOTFILES_GUARD: nada de .git/.env/.htaccess (salvo .well-known de certbot).
//  - PHP_GUARD: aunque alguien suba un .php a una carpeta de subidas, no se
//    ejecuta; y las extensiones alternativas (.phtml/.phar/.php5…) no se sirven.
//    DEBE ir antes de `location ~ \.php$` (nginx usa la primera regex que casa).
const DOTFILES_GUARD = `    location ~ /\\.(?!well-known) { deny all; }\n`;
const PHP_GUARD = `    location ~* ^/(?:wp-content/uploads|uploads?|files|media|storage|tmp|cache)/.*\\.(?:php\\d?|phtml|phar)$ { deny all; }\n    location ~* \\.(?:phtml|phar|php[3-8])$ { deny all; }\n`;

// Detecta el socket de PHP-FPM instalado. En Debian/Ubuntu el socket real es
// versión-específico (/run/php/php8.3-fpm.sock); el genérico /run/php/php-fpm.sock
// solo existe cuando el paquete meta lo crea, y no siempre lo hace. Escaneamos
// /run/php/ y devolvemos el sock de la versión MÁS ALTA. Si no hay ninguno
// (PHP no instalado o FPM sin arrancar), devolvemos el genérico como fallback
// — nginx dará 502 con log claro en lugar de dejar el vhost roto en silencio.
function detectPhpFpmSock() {
  try {
    const socks = fs.readdirSync('/run/php')
      .filter((f) => /^php\d+\.\d+-fpm\.sock$/.test(f))
      .sort((a, b) => {
        const va = a.match(/php(\d+)\.(\d+)/).slice(1).map(Number);
        const vb = b.match(/php(\d+)\.(\d+)/).slice(1).map(Number);
        return (vb[0] - va[0]) || (vb[1] - va[1]);
      });
    if (socks.length) return `/run/php/${socks[0]}`;
  } catch (_) { /* /run/php inexistente = PHP no instalado */ }
  return '/run/php/php-fpm.sock';
}

// ── GENERADORES DE VHOST ──────────────────────────────────────

// Líneas de log propias de un dominio: permiten ver el tráfico de cada
// sitio por separado en la página Logs (en vez de mezclado en el global).
function buildLogLines(domain) {
  return `\n    access_log /var/log/nginx/${domain}.access.log;\n    error_log /var/log/nginx/${domain}.error.log;`;
}

// Genera el vhost de un SITIO WEB según su tipo.
//  - domain:    el dominio (ej. "ejemplo.com") o un nombre si se sirve por puerto.
//  - type:      'html' | 'php' | 'react' | 'nodejs' | 'python'.
//  - proxyPort: puerto local al que reenviar si es app Node/Python.
//  - opts.listenPort: si se sirve por IP:puerto en vez de por dominio.
//  - opts.phpVersion: versión de PHP-FPM a usar (ej. "8.3").
// Devuelve el texto del bloque `server { ... }` listo para guardar.
function buildSite(domain, type, proxyPort, opts = {}) {
  const { listenPort, phpVersion } = opts;
  // Carpeta pública del sitio (donde están los index.html, etc.).
  const root = path.join(SITES_DIR, domain, 'public');
  // Si hay puerto propio, Nginx escucha en él; si no, en el 80 (HTTP normal).
  const listen = listenPort ? `listen ${listenPort}` : 'listen 80';
  // El server_name solo tiene sentido cuando se accede por dominio.
  const serverName = listenPort ? '' : `\n    server_name ${domain} www.${domain};`;
  // Socket de PHP-FPM: el de la versión indicada o el más nuevo detectado.
  // El "genérico" /run/php/php-fpm.sock casi nunca existe en Ubuntu/Debian
  // (nginx daba 502 en modo autodetectar) — ver detectPhpFpmSock().
  const fpmSock = phpVersion ? `/run/php/php${phpVersion}-fpm.sock` : detectPhpFpmSock();

  // Node.js y Python no sirven archivos: se hace de "proxy inverso" hacia
  // el puerto donde corre su proceso.
  if (type === 'proxy' || type === 'nodejs' || type === 'python') {
    return `server {\n    ${listen};${serverName}${buildLogLines(domain)}\n    location / {\n        proxy_pass http://127.0.0.1:${proxyPort};\n        proxy_http_version 1.1;\n        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection "upgrade";\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n}\n`;
  }
  // HTML/PHP/React sí sirven archivos desde "root".
  //  - React: si no encuentra el archivo, devuelve index.html (rutas SPA).
  //  - PHP: añade el bloque que pasa los .php a PHP-FPM.
  return `server {\n    ${listen};${serverName}${buildLogLines(domain)}\n    root ${root};\n    index index.html index.htm${type === 'php' ? ' index.php' : ''};\n    location / { try_files $uri $uri/ ${type === 'react' ? '/index.html' : '=404'}; }\n${DOTFILES_GUARD}${type === 'php' ? PHP_GUARD + `    location ~ \\.php$ {\n        include snippets/fastcgi-php.conf;\n        fastcgi_pass unix:${fpmSock};\n    }\n` : ''}}\n`;
}

// Genera un vhost de PROXY INVERSO: el dominio reenvía todo el tráfico a
// un proceso que escucha en 127.0.0.1:<port> (una app o un contenedor).
//  - opts.www: si true, también responde a "www.<dominio>" (sitios/apps);
//    para subdominios tipo "app.midominio.com" se deja en false (Docker).
function buildProxy(domain, port, opts = {}) {
  const { www = false } = opts;
  const serverName = www ? `${domain} www.${domain}` : `${domain}`;
  return `server {\n    listen 80;\n    server_name ${serverName};${buildLogLines(domain)}\n    location / {\n        proxy_pass http://127.0.0.1:${port};\n        proxy_http_version 1.1;\n        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection "upgrade";\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n}\n`;
}

// Vhost ESTÁTICO para una SPA ya compilada (React/Vite): sirve un `root`
// arbitrario (la carpeta dist/ o build/ de la app) con fallback SPA a index.html.
// Por dominio (server_name) o por IP:puerto (listenPort), como los sitios web.
function buildStaticApp(name, root, opts = {}) {
  const { domain = null, listenPort = null } = opts;
  const listen = listenPort ? `listen ${listenPort}` : 'listen 80';
  const serverName = (!listenPort && domain) ? `\n    server_name ${domain} www.${domain};` : '';
  return `server {\n    ${listen};${serverName}${buildLogLines(domain || name)}\n    root ${root};\n    index index.html index.htm;\n    location / { try_files $uri $uri/ /index.html; }\n}\n`;
}

// Genera un vhost para una app PHP servida con PHP-FPM en un PUERTO propio
// (lo usa phpMyAdmin). server_name "_" = "responde a cualquier nombre".
//  - port: puerto en el que escucha (ej. 8081).
//  - root: carpeta con el código PHP (ej. /usr/share/phpmyadmin).
//  - sock: socket de PHP-FPM al que enviar los .php.
// Cuerpo común (root + PHP-FPM) de un sitio PHP servido por nginx.
function phpFpmBody(root, sock) {
  return `    root ${root};
    index index.php index.html;
    location / { try_files $uri $uri/ /index.php?$query_string; }
${DOTFILES_GUARD}${PHP_GUARD}    location ~ \\.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:${sock};
    }`;
}

// Bloque por IP:PUERTO (fichero propio del panel, se reescribe sin miedo).
//  - opts.sslCertDomain: si se indica y existe el certificado de ese dominio,
//    el puerto pasa a HTTPS (listen PORT ssl) reutilizando ese certificado.
//    Sin él, el puerto es HTTP normal. Es lo que activa/desactiva el botón
//    "HTTPS en el puerto". OJO: con HTTPS, http://IP:PORT deja de funcionar
//    (nginx no sirve HTTP y HTTPS en el mismo puerto).
function buildPhpFpmSite(port, root, sock, opts = {}) {
  const dom = opts.sslCertDomain;
  const useSsl = dom && fs.existsSync(`/etc/letsencrypt/live/${dom}/fullchain.pem`);
  const listen = useSsl
    ? `listen ${port} ssl;
    ssl_certificate     /etc/letsencrypt/live/${dom}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${dom}/privkey.pem;`
    : `listen ${port};`;
  return `server {
    ${listen}
    server_name _;
${phpFpmBody(root, sock)}
}
`;
}

// Bloque por DOMINIO en el puerto 80 (server_name dominio). Va en su PROPIO
// fichero para que certbot --nginx lo convierta a HTTPS (443) sin tocar el
// bloque del puerto. Así el botón de HTTPS-en-puerto nunca pisa a certbot.
function buildPhpFpmDomain(domain, root, sock) {
  return `server {
    listen 80;
    server_name ${domain};
${phpFpmBody(root, sock)}
}
`;
}

// ── OPERACIONES SOBRE NGINX ───────────────────────────────────

// Recarga Nginx para que aplique los cambios sin cortar el servicio.
async function reload() {
  await runSafe('systemctl', ['reload', 'nginx']);
}

// Activa un sitio de forma SEGURA:
//   1) escribe el fichero de configuración,
//   2) crea el enlace simbólico que lo activa,
//   3) ejecuta `nginx -t` para validar la sintaxis,
//   4) si la validación falla, DESHACE el enlace y lanza un error
//      (así nunca dejamos Nginx en un estado roto),
//   5) si todo va bien, recarga Nginx.
//  - name:    nombre del fichero (ej. "ejemplo.com" o "txpl-docker-app").
//  - content: el texto del vhost (lo que devuelven los generadores).
async function enableSite(name, content) {
  const confPath = path.join(NGINX_AVAILABLE, name);
  const linkPath = path.join(NGINX_ENABLED, name);

  fs.writeFileSync(confPath, content);
  try {
    fs.symlinkSync(confPath, linkPath);
  } catch (e) {
    // EEXIST = el enlace ya existía; cualquier otro error sí es un problema.
    if (e.code !== 'EEXIST') throw e;
  }

  const test = await runSafe('nginx', ['-t']);
  if (!test.ok) {
    // Quitamos el enlace para no dejar activa una config inválida.
    fs.rmSync(linkPath, { force: true });
    const detail = test.stderr.split('\n').find((l) => /error|emerg/i.test(l))
      || test.stderr.split('\n')[0] || 'config inválida';
    throw new Error('Config nginx inválida: ' + detail);
  }
  await reload();
}

// Desactiva y borra un sitio: elimina el enlace y el fichero de config.
// Solo recarga si realmente había algo que quitar.
async function removeSite(name) {
  const linkPath = path.join(NGINX_ENABLED, name);
  const confPath = path.join(NGINX_AVAILABLE, name);
  let removed = false;
  try {
    if (fs.existsSync(linkPath)) { fs.rmSync(linkPath, { force: true }); removed = true; }
  } catch (_) {}
  try { fs.rmSync(confPath, { force: true }); } catch (_) {}
  if (removed) await reload();
}

// Un dominio "apex" (raíz, p.ej. ejemplo.com) tiene 2 etiquetas. Solo para
// esos tiene sentido pedir también "www". Los subdominios (vps.ejemplo.com)
// rara vez tienen registro "www", y pedir el cert para él haría fallar TODA
// la emisión de certbot. Heurística imperfecta con TLDs compuestos (.co.uk),
// suficiente para los dominios simples que gestiona el panel.
function isApexDomain(domain) {
  return String(domain).split('.').length === 2;
}

// Instala un certificado HTTPS gratuito (Let's Encrypt) con Certbot y
// fuerza la redirección de HTTP a HTTPS.
//  - opts.www: si se omite, se pide "www.<dominio>" solo para dominios apex
//    (ver isApexDomain). Pásalo explícito para forzar el comportamiento.
// Lanza un error con el motivo si Certbot falla.
async function installSsl(domain, opts = {}) {
  const { www = isApexDomain(domain) } = opts;
  const args = ['--nginx', '-d', domain];
  if (www) args.push('-d', `www.${domain}`);
  // Sin esto, cada intento fallido cuenta para el bloqueo de 1 h de Let's Encrypt.
  const pre = await checkSslPrereqs(www ? [domain, `www.${domain}`] : [domain]);
  if (!pre.ok) throw new Error('No se pide el certificado todavía: ' + pre.problems.join(' '));
  // --expand: si ya hay un cert que cubre un subconjunto o superconjunto de
  //   estos dominios (típico: crear vhost con www cuando antes existía sin
  //   www, o al revés), lo reemplaza en vez de fallar en --non-interactive.
  //   Idempotente: si el set coincide exactamente, no hace nada.
  // --keep-until-expiring: no re-emite si el cert vigente sigue OK.
  // timeout 0: certbot puede tardar >30 s en el HTTP-01; el default de
  //   runSafe (30 s) lo mataba y devolvía stderr truncado.
  args.push('--expand', '--keep-until-expiring',
    '--non-interactive', '--agree-tos', '--redirect',
    '-m', process.env.SSL_EMAIL || `admin@${domain}`);
  const r = await runSafe('certbot', args, { timeout: 0, maxBuffer: 16 * 1024 * 1024 });
  if (!r.ok) {
    // certbot 2.x escribe Domain:/Detail:/Type: en stdout, no stderr. Mirar ambos.
    const combined = String(r.stdout || '') + '\n' + String(r.stderr || '');
    const hint = combined.match(/(Detail|Type|Problem|Domain|Timeout|Reason|Error creating new order):[^\n]+/g)?.slice(-4).join(' | ')
      || combined.split('\n').filter((l) => l.trim()).slice(-5).join(' ');
    throw new Error(hint || 'certbot falló — revisa /var/log/letsencrypt/letsencrypt.log');
  }
}

module.exports = {
  NGINX_AVAILABLE, NGINX_ENABLED, SITES_DIR,
  buildSite, buildProxy, buildStaticApp, buildPhpFpmSite, buildPhpFpmDomain,
  reload, enableSite, removeSite, installSsl, isApexDomain,
};
