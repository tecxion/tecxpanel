<p align="center">
  <img src="public/logo1.png" alt="TecXPaneL Logo" width="150" />
</p>

# ⚡ TecXPaneL

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-%3E%3D18-green?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js Version" />
  <img src="https://img.shields.io/badge/Database-SQLite-blue?style=for-the-badge&logo=sqlite&logoColor=white" alt="Database SQLite" />
  <img src="https://img.shields.io/badge/Security-JWT%20%26%20bcrypt-red?style=for-the-badge&logo=json-web-tokens&logoColor=white" alt="Security JWT" />
  <img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" alt="License MIT" />
  <img src="https://img.shields.io/badge/PRs-welcome-brightgreen?style=for-the-badge" alt="PRs Welcome" />
</p>

### Último commit

![GitHub last commit](https://img.shields.io/github/last-commit/tecxion/tecxpanel)

**TecXPaneL** es un panel de control autohospedado, moderno y extremadamente ligero diseñado para gestionar servidores VPS basados en **Ubuntu/Debian**. Ofrece una alternativa de alto rendimiento y bajo consumo a paneles pesados como cPanel o Plesk, consumiendo menos de **30 MB de RAM**.

Está desarrollado como una **SPA (Single Page Application)** modular en el frontend y un backend rápido en **Node.js** con base de datos **SQLite**.

> 📚 **¿Primera vez con un servidor?** La **[Wiki](https://github.com/tecxion/tecxpanel/wiki)** explica paso a paso, para cualquier nivel, cómo instalar el panel, publicar tu primera web con HTTPS y usar cada sección.

---

## 🖼️ Vista previa

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/panel_1.png" alt="Dashboard con métricas en tiempo real" /><p align="center"><sub><b>Dashboard</b> — CPU, RAM, disco y red en tiempo real, servicios y procesos top.</sub></p></td>
    <td width="50%"><img src="docs/capturas/panel_2.png" alt="Gestión de aplicaciones PM2" /><p align="center"><sub><b>Aplicaciones</b> — despliegue y gestión de apps sobre PM2 (Node, Python, React…).</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/capturas/panel_3.png" alt="Gestión de contenedores Docker" /><p align="center"><sub><b>Docker</b> — contenedores, imágenes, puertos y logs sin usar la CLI.</sub></p></td>
    <td width="50%"><img src="docs/capturas/panel_4.png" alt="Workflows con n8n" /><p align="center"><sub><b>Workflows (n8n)</b> — activa flujos y revisa las ejecuciones recientes.</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/capturas/panel_5.png" alt="Gestor de archivos web" /><p align="center"><sub><b>Gestor de archivos</b> — navega, edita y sube archivos con drag-and-drop.</sub></p></td>
    <td width="50%"><img src="docs/capturas/panel_6.png" alt="Instalador de plugins del servidor" /><p align="center"><sub><b>Plugins</b> — instala Docker, phpMyAdmin, Redis, Fail2Ban, rclone… en un clic.</sub></p></td>
  </tr>
</table>

---

## 🚀 Características Principales

- 🎨 **Tema Claro/Oscuro**: Interfaz adaptable al tema del sistema o elegible manualmente en Ajustes. Preferencia guardada y respuesta anti-flash al cargar.
- 🔍 **Búsqueda Global (Ctrl+K / Cmd+K)**: Palette de comandos integrada con 19 secciones de navegación, acciones de creación rápida y búsqueda de recursos (sitios, apps, bases de datos, contenedores) con caché inteligente.
- 📱 **Diseño Responsive Móvil**: Interface completa funcional en smartphones y tablets con sidebar off-canvas, navegación adaptada y grids responsivos para gestionar tu VPS desde cualquier dispositivo.
- 🌐 **Sitios y apps** (sección unificada, con dos botones: **Nuevo sitio web** / **Nueva app**): sitios **HTML**, **PHP** (selector de versión PHP-FPM, avisa si la versión no está parcheada), **React/Vue/Vite** (build compilado) y **Proxy** a un puerto local; en la misma pantalla, despliegue y gestión de aplicaciones **Node.js, Python, React y TypeScript**. El código llega por **ZIP** (arrastrar y soltar), **archivos o carpeta sueltos** o **GitHub** (público o privado con token cifrado), con webhook de auto-deploy también para sitios.
- 📦 **Asistente de despliegue de una pasada**: al elegir Node/React/Python se abre un asistente que hace todo seguido y en streaming (subir → detectar → *preflight* → instalar → compilar → arrancar → proxy) con **rollback** si algo falla, y **redespliegue en un clic** sobre el código actual. Arranca con **PM2** o sirve el build estático por **Nginx** según el proyecto. Soporta carga en `.zip`/`.tar.gz` o **clonado desde Git con auto-deploy por webhook**, y gestión de archivos `.env`. En **Python** aísla cada app en su propio **virtualenv (`.venv`)** y distingue **servicio web** (con puerto y proxy) de **worker/bot** (sin puerto, p. ej. un bot de Telegram), con comando de arranque editable.
- 🎁 **Catálogo de aplicaciones**: Instala WordPress, Ghost, Nextcloud, Vaultwarden y Uptime Kuma con un clic, en Docker, nativo (PHP-FPM) o PM2 según prefieras, con dominio + SSL opcionales y base de datos gestionada.
- 🐘 **Bases de Datos**: Creación instantánea de bases de datos MySQL (MariaDB) y PostgreSQL. Autogeneración de contraseñas seguras cifradas en reposo (AES-256-GCM).
- 🔒 **SSL Automático**: Instalación y renovación automática de certificados SSL gratuitos de **Let's Encrypt** mediante Certbot con redirección HTTPS forzada.
- 🛡️ **Firewall & Seguridad**: Gestión de **UFW** sin terminal: políticas de entrada/salida, activación, desactivación, recarga, vista previa y reglas `ALLOW`, `DENY`, `REJECT` o `LIMIT` para puertos y rangos, con auditoría de cambios. Autenticación **JWT** con expiración corta, bloqueo temporal de IPs por fuerza bruta e integración nativa de **2FA (TOTP)**.
- 📟 **Terminal SSH Integrada**: Consola interactiva en tiempo real directamente en el navegador utilizando WebSockets y `node-pty`.
- 📂 **Gestor de Archivos**: Explorador web para navegar, editar, renombrar, comprimir, extraer, eliminar y subir archivos (con drag-and-drop, barra de progreso, editor con guardado atómico, detección de binarios y vista previa HTML aislada).
- 📊 **Monitorización en Tiempo Real**: Dashboard con gráficas de **CPU, RAM y red** actualizadas cada 2 segundos vía WebSocket, lista de procesos del servidor y control de servicios (`systemctl`).
- 📋 **Visualizador de Logs Multi-Fuente**: Consola centralizada para consultar los registros del servidor en tiempo real. Permite visualizar logs globales de Nginx (acceso/error), logs del sistema, el **registro de auditoría completo del panel** (acciones de administración con IP, fecha y usuario), logs de aplicaciones PM2 y **logs específicos por sitio web/dominio** (access/error independientes autogenerados en Nginx). Incluye filtrado de texto interactivo, selector de líneas (de 50 a 2000), modo de actualización en vivo (auto-polling de 4s que se detiene al cambiar de sección), descarga directa en formato `.log` y coloreado automático de avisos y errores.
- 💾 **Copias de Seguridad Gestionadas**: Crea backups completos o por recurso (bases de datos, sitios, apps, config del panel) desde la UI, con **restauración granular** y **snapshot de seguridad automático** antes de sobrescribir. Programación por cron (diario/semanal + retención) y descarga directa del `.tar.gz`. Con destinos remotos opcionales (**S3-compatible o SFTP** vía `rclone`) y **cifrado** opcional con passphrase del usuario.
- ⏰ **Tareas Programadas (Cron)**: Crea y gestiona tareas cron desde la UI con un **constructor guiado** (cada minuto/hora/día/semana/mes o modo avanzado), actívalas/desactívalas, edítalas y consulta el **log de salida de cada tarea**. El panel gestiona solo sus propias tareas sin tocar el resto del crontab.
- 📧 **Correo Electrónico**: Servidor de correo autohospedado con **docker-mailserver** (Postfix + Dovecot + Rspamd + DKIM) en un solo contenedor. Instálalo desde el panel, configura el hostname con **TLS automático** (Certbot), gestiona **buzones** y **alias**, genera **DKIM** y consulta los **registros DNS** (MX/SPF/DKIM/DMARC) a añadir.
- 📬 **Webmail Roundcube**: interfaz web de correo instalable con un clic desde la página Correo, y publicación automática de los registros DNS (MX/SPF/DKIM/DMARC) en el DNS del panel. Avisos por Telegram/email cuando un certificado SSL está a punto de caducar.
- 🌐 **DNS**: gestiona los **registros** (A, AAAA, CNAME, MX, TXT, CAA) de tus dominios en **Cloudflare** o **IONOS** desde el panel, con su API (credencial cifrada). NS y SOA quedan en solo lectura.
- ⚡ **Plugins del Servidor**: Instalador no interactivo de dependencias críticas: **Docker**, **phpMyAdmin** (puerto 8081), **Adminer** (puerto 8082, gestiona MySQL y PostgreSQL), **Redis**, **Fail2Ban**, **Composer** y **Certbot**.
- 🐳 **Contenedores Docker**: Gestión completa de Docker sin usar la CLI: lista, arranca, detén, reinicia y elimina contenedores, y consulta sus **logs** en vivo. Despliega aplicaciones desde repositorios privados o públicos de GitHub con **re-despliegue automático en 1 clic** ("Actualizar desde Git") que guarda la configuración y el **token cifrado en reposo (AES-256-GCM)** en SQLite, descargando los últimos cambios y reconstruyendo el contenedor sin pedir credenciales. Permite crear contenedores desde imágenes del registro o compilando un Dockerfile/plantillas integradas (Node, Python, PHP, Estático), con mapeo de puertos, variables de entorno, **volúmenes persistentes** y proxy Nginx + SSL opcional por dominio. Incluye editor de **Dockerfile** y de **docker-compose** con despliegue en un clic.
- 🔗 **Workflows (n8n)**: Integración nativa de **n8n** para automatización de flujos. Instala n8n como contenedor Docker (volumen persistente y proxy Nginx opcional) desde el propio panel, con **barra de progreso de descarga en vivo**. Conecta tu API key (cifrada en reposo) y gestiona tus workflows sin salir de TecXPaneL: lístalos, actívalos/desactívalos, consulta las ejecuciones recientes y abre el editor de n8n con un clic.
- 🔔 **Notificaciones**: Avisos por **Telegram** (tu propio bot) y **email (SMTP)** cuando algo va mal: disco por encima del umbral, servicio o contenedor caído (con aviso de recuperación y anti-flapping), certificados a punto de caducar, PHP sin parchear y eventos de seguridad (bloqueo por fuerza bruta, login desde IP nueva). El bot de Telegram es además **interactivo**: menú con botones para consultar resumen, servicios, recursos, Docker, SSL, conexiones y errores, y para **aprobar o denegar inicios de sesión**. Credenciales cifradas en reposo y botón de prueba por canal.
- 🔐 **Acceso sin contraseña y sesiones seguras**: **passkeys (WebAuthn)** con huella/Face ID/llave, **2FA (TOTP)**, «**Recordar dispositivo**» 30 días con cookie rotativa y **aprobación de logins por Telegram**.
- 🤖 **Integración con IA (MCP)**: tokens de API con ámbitos (solo lectura, acciones, control total) y un servidor **MCP** para que Claude consulte o gestione el VPS sin SSH ni contraseña.
- 🔄 **Actualizador integrado**: versión visible en **Ajustes → Acerca de**, botón **Actualizar** desde el panel o `txpl update` en consola. Se actualiza por pasos con copia de seguridad y **rollback automático** si algo falla.
- 🐘 **Seguridad PHP (php2shell)**: detecta versiones de PHP-FPM vulnerables, las parchea y aplica una configuración endurecida; los vhosts PHP bloquean la ejecución de PHP en carpetas de subidas.

---

## 🆕 Novedades v2.0

- **Reestructura modular del backend**: la capa de datos vive en `backend/db/` (schema/*.sql + migrations/ + queries/*.js) y `backend/database.js` es un proxy de back-compat. Cada feature tiene su carpeta en `backend/lib/<feature>/` (docker, mail, backups, notifications, catalog, cron, dns, ssl, n8n, nginx, apps) con `index.js` que reexporta la API plana v1. Los ficheros planos antiguos en `lib/` son redirects — los 27 imports existentes siguen funcionando sin tocar.
- **Aplicación del esquema al arranque**: `db/schema.js` ejecuta los `CREATE TABLE IF NOT EXISTS` de `db/schema/*.sql` de forma idempotente. Sobre una BD nueva las crea todas; sobre una BD ya inicializada, no toca nada. Sin sistema de migraciones — cualquier cambio de columnas se hace editando el `.sql` correspondiente.
- **Docker desde Git — puesta a punto**: token cifrado (**AES-256-GCM**) en la nueva tabla `docker_deploys`, botón **«Actualizar desde Git»** que re-clona y reconstruye el contenedor con un clic, persistencia de `sub_dir` y `dockerfile_path` para reproducir despliegues no estándar, y aviso en la UI de que el contenido del repo se ejecuta en el servidor.
- **Frontend v2 con ES modules**: `frontend/index.html` carga `main.js` con `type="module"` + `<script type="importmap">` para `lit-html` vendorizada localmente (~5 KB, sin CDN ni bundler). Cada módulo termina con `Object.assign(window, {...})` para exponer sus funciones a los `onclick=` inline de las vistas (imprescindible porque las declaraciones top-level de un módulo ES no llegan a `window` por sí solas).
- **Iconos alojados en local**: la fuente Tabler Icons se sirve desde `frontend/vendor/tabler/` (solo woff2, ~811 KB). El panel funciona sin salida a internet.
- **UX**: tema claro/oscuro con anti-flash (variables CSS + `[data-theme="light"]`, preferencia en `localStorage`), **command palette Ctrl+K/Cmd+K** con 19 secciones + 8 acciones + búsqueda de recursos, **estados vacíos con CTA** en todos los listados y **responsive móvil** completo con sidebar off-canvas.

---

## 🆕 Novedades 2.1 → 2.20

Resumen de lo añadido tras la v2.0 (detalle completo en [`CHANGELOG.md`](CHANGELOG.md)):

| Versión | Qué trae |
|---|---|
| **2.1** | Sitios y apps fusionados con dos botones (**Nuevo sitio web** / **Nueva app**); código por ZIP, archivos/carpeta o GitHub (privado con token cifrado); modos HTML, PHP, React/Vue/Vite y Proxy; asistente de despliegue de una pasada con consola en vivo, rollback y **redespliegue en un clic**; **actualizador** por pasos con rollback (botón en Ajustes y `txpl update`); parche y endurecimiento de PHP (**php2shell**); terminal con pestañas numeradas. |
| **2.2** | **Tokens de API** con caducidad y lista blanca de rutas; **servidor MCP** de solo lectura para Claude (carpeta `mcp/`). |
| **2.3** | Ámbitos de token **Lectura y acciones** y **Control total** (con interruptor global, contraseña y 2FA); ejecución de comandos para la IA; auditoría `apitoken.call`; instalador del MCP por consola (`npm run setup`); botón **ⓘ** con la guía del MCP. |
| **2.4** | **Recordar dispositivo** 30 días (cookie `HttpOnly` rotativa, revocable desde Ajustes; reusar una cookie vieja revoca todo y avisa). |
| **2.5** | **Aprobación de inicios de sesión por Telegram** con botones Aprobar / Denegar. |
| **2.6** | **Passkeys (WebAuthn)**: entrar con huella, Face ID, PIN o llave de seguridad, sin contraseña ni 2FA. En 2.6.2 vuelve la zona para arrastrar el ZIP. |
| **2.7** | **Comprobación previa al SSL** (DNS, AAAA, Cloudflare y puerto 80) para no quemar los intentos de Let's Encrypt. |
| **2.8** | **Versiones de apps y vuelta atrás**: antes de cada actualización desde Git (botón o webhook) se guarda la versión actual; si falla, la app vuelve sola a ella, y desde la ventana Git se vuelve a cualquiera de las últimas al instante. |
| **2.9** | **Historial de métricas**: CPU, RAM, disco y peticiones por sitio de las últimas 24 h / 7 / 30 días en el panel principal, y aviso por Telegram/email si al ritmo actual **el disco se llenará en menos de una semana**. |
| **2.10** | **Historial de cambios que se puede deshacer** en el `.env` de las apps (validación al guardar, versiones anteriores con «Ver» y «Restaurar») y en las tareas cron (deshacer crear, editar, pausar o borrar). Guardado cifrado. |
| **2.11** | **Más avisos**: CPU o RAM altas durante 30 min, app caída o reiniciándose en bucle y webs con muchos errores 5xx (también se ven por sitio en el Historial). |
| **2.15** | **Catálogo ampliado**: Gitea, Plausible, Immich, Supabase, MinIO y Ollama + Open WebUI, con un modo **Docker Compose** que fija versiones, genera los secretos y nunca deja puertos abiertos a Internet. |
| **2.16** | **Editor de código** en Archivos y en el `.env` de las apps: resaltado, números de línea, buscar y reemplazar, Ctrl/Cmd+S. |
| **2.17** | **Asistente IA** en el panel: un chat con Claude que consulta tu servidor y pide permiso antes de reiniciar, hacer copias o renovar SSL. |
| **2.18** | **Página DNS** con la API de **Cloudflare** o **IONOS**: registros A, AAAA, CNAME, MX, TXT y CAA de tus dominios desde el panel, con botón «IP de este servidor». |
| **2.20** | **Copias incrementales con restic** en tu destino S3/SFTP: suben solo lo que cambió, cifradas, con 7 diarias, 4 semanales y 12 mensuales. |
| **2.19** | **Actualizar apps Node sin cortes**: arrancan en modo cluster de PM2 (1 instancia, misma RAM) y la versión nueva entra antes de parar la vieja. |
| **2.14** | **Seguridad por sitio**: límite de peticiones por IP, **bloqueo por país** (GeoIP de DB-IP) y **WAF básico**, con vuelta atrás automática si Nginx no acepta la configuración. |
| **2.13** | **Certificado wildcard** `*.midominio.es` por reto DNS con la API de **Cloudflare** o **IONOS** (credencial cifrada, renovación automática) y botón **Usar en sitio** para activarlo en cualquier subdominio. |
| **2.12** | **Staging de sitios**: copia de pruebas en un clic (con su propia base de datos y WordPress ajustado solo), **Publicar** a producción conservando su configuración y subidas, y **deshacer la publicación**. |

La versión instalada se ve en **Ajustes → Acerca de**; el panel avisa cuando hay una nueva.

---

## 🏗️ Arquitectura del Proyecto

El proyecto está estructurado de forma limpia y desacoplada (v2.0 — reestructura modular):

```text
/opt/txpl/
├── backend/
│   ├── server.js           # Punto de entrada de la API REST + WebSockets
│   ├── database.js         # Redirect → db/ (back-compat v1)
│   ├── db/                 # Capa de datos (v2): schema/*.sql, migrations/, queries/*.js
│   │   ├── client.js       # Abre better-sqlite3 (WAL, FK), singleton `db`
│   │   ├── schema.js       # Aplica schema/*.sql al arrancar (idempotente)
│   │   ├── core.js         # seedAdmin() + audit()
│   │   ├── schema/         # Un *.sql por tabla (CREATE TABLE IF NOT EXISTS, idempotentes)
│   │   └── queries/        # Prepared statements por dominio (users, apps, websites, ...)
│   │       └── index.js    # Agrega claves planas (back-compat con `queries` v1)
│   ├── routes/             # Un router por dominio (auth, apps, websites, docker, n8n, ...)
│   ├── lib/                # Helpers por feature (subcarpetas) + redirects a un index.js
│   │   ├── common/         # Helpers compartidos: http.js, run.js, streaming.js
│   │   ├── docker/         # socket, config, networking (DEPLOY_TEMPLATES, applyDockerNetworking)
│   │   ├── mail/           # config, validate, setup, dns, webmail (docker-mailserver)
│   │   ├── backups/        # manifest, cron, commands, engine, remote
│   │   ├── notifications/  # index (puros), monitor (vigilante 60s), executor
│   │   ├── catalog/        # index (CATALOG), engine (instalación con rollback)
│   │   ├── apitokens/      # tokens de API para IA/MCP (helpers + lista blanca ROUTES)
│   │   ├── deploy/         # origen del código: clonar/pull Git (token por env), extraer ZIP
│   │   ├── php/            # seguridad PHP (php2shell): comprobar, parchear, endurecer
│   │   ├── update/         # versión del panel y actualizador (consulta GitHub)
│   │   ├── cron/, dns/, ssl/, n8n/, nginx/, apps/  # 1 index.js por feature
│   │   ├── crypto.js       # AES-256-GCM encrypt/decrypt, TOTP (RFC 6238)
│   │   ├── validators.js, rclone.js, dockerDeploy.js, logs.js, websocket.js
│   │   └── <feature>.js (back-compat redirects a <feature>/index.js)
│   └── test/               # Tests unitarios (node:test)
├── frontend/
│   ├── index.html          # SPA con <script type="importmap"> + <script type="module" src="js/main.js">
│   ├── views/              # Plantillas HTML (sidebar, modals, pages/*.html) cargadas por fetch
│   ├── css/styles.css      # Estilos CSS modernos con variables [data-theme="light"]
│   ├── vendor/lit-html/    # lit-html (5 KB) copiada, sin CDN ni bundler
│   └── js/
│       ├── main.js         # Boot ES module: load templates + lazy imports + setup globals
│       ├── core/           # api.js, utils.js, theme.js, toast.js, stream.js, router.js
│       ├── pages/          # Páginas migradas a lit-html (tarea futura)
│       └── <dominio>.js    # 20 ficheros v1 (ES modules con export {} para back-compat)
├── mcp/                    # Servidor MCP (solo lectura por defecto; acciones opcionales; paquete aparte, corre en tu ordenador)
├── data/
│   └── txpl.db             # Base de datos SQLite del panel (se crea en el arranque)
├── public/                 # Assets estáticos (logotipos servidos por el panel)
├── scripts/update.d/       # Pasos del actualizador (backup, files, npm, python-venv, php, nginx)
├── VERSION, CHANGELOG.md   # Versión publicada (la que comparan los paneles) e historial
├── txpl-setup.sh           # Aprovisionamiento completo del VPS (logo ASCII + progreso)
├── txpl-update.sh          # Actualizador por pasos con rollback (--check simula, --force reaplica)
├── txpl-cli.sh             # CLI de administración (txpl status/restart/logs/backup…)
├── txpl-backup.sh          # Backup automático de DB + configs + sitios
└── ecosystem.config.js     # Configuración de ejecución continua en PM2
```

**Migración v1 → v2:** los archivos planos en `backend/lib/` (p. ej. `lib/mail.js`, `lib/backups.js`, `lib/dockerDeploy.js`) son redirects a sus nuevas subcarpetas (`lib/mail/index.js`, `lib/backups/index.js`, etc.). Los 27 archivos que importan `require('../database')` o `require('../lib/helpers')` siguen funcionando sin tocarlos — la API pública se mantiene intacta.

---

## 💿 Instalación en un VPS limpio

En un VPS limpio con **Ubuntu** o **Debian**, todo el proceso de aprovisionamiento se realiza mediante un script interactivo con **logo ASCII** y **barra de progreso** en tiempo real. Instala Node.js, Nginx, PM2, UFW y Certbot, configura un `.env` seguro con credenciales autogeneradas y arranca el panel.

> [!WARNING]
> **Instalación en servidor en producción:**
> El script de instalación configura el firewall UFW, crea bloques en Nginx y realiza modificaciones globales en los paquetes del sistema. Se recomienda **encarecidamente** ejecutarlo únicamente en un VPS limpio recién creado para evitar conflictos de puertos o configuraciones previas.

Ejecuta el siguiente comando como `root` o usando `sudo`:

```bash
git clone https://github.com/TU_USUARIO/tecxpanel.git && cd tecxpanel && sudo bash txpl-setup.sh
```

>[!WARNING]
>Al terminar, la consola imprimirá la dirección de acceso y las credenciales de administrador autogeneradas.

### 🔄 Actualizar el panel

Cuando hay una versión nueva, el panel lo indica en **Ajustes → Acerca de**: pulsa **Actualizar** y se aplica en segundo plano. Desde la consola del VPS:

```bash
sudo txpl update
```

Para ver qué cambiaría sin aplicar nada:

```bash
sudo txpl update:check
```

El actualizador descarga la última versión de GitHub y recorre unos pasos (`scripts/update.d/`): copia de seguridad de la BD, archivos, dependencias npm, entornos Python, parche de PHP y nginx. Cada paso mira antes el estado real del servidor y se omite si no hace falta. Si un paso falla o el panel no responde en `/api/health` tras recargar, **revierte** archivos, dependencias y base de datos. No sobrescribe los vhosts de nginx que ya tengas.

### 🔑 Configuración del archivo `.env` y Gestión de Credenciales

En producción, la configuración principal de TecXPaneL reside exclusivamente en **/opt/txpl/.env**. El archivo contiene las claves maestras de seguridad, puertos y contraseñas de administración.

> [!IMPORTANT]
> El archivo `/opt/txpl/.env` debe estar protegido con permisos estrictos de lectura solo para root (`chmod 600 /opt/txpl/.env`) y **nunca** subirse a repositorios públicos.

#### Estructura recomendada del archivo `/opt/txpl/.env`:

```env
# Puerto interno del servidor backend (Proxy Nginx atiende en 8080/8443)
TXPL_PORT=8585
TXPL_DIR=/opt/txpl
SITES_DIR=/var/www

# Clave secreta para firmar tokens JWT de sesión — MÍNIMO 32 CARACTERES.
# Genera una clave segura ejecutando: openssl rand -hex 32
JWT_SECRET=f9a87d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e

# Tiempo de vida de la sesión administrativa (8h, 1d, 30m)
TXPL_TOKEN_TTL=8h

# Usuario y contraseña para el primer acceso al panel de control.
# En el primer arranque se encripta con bcrypt en SQLite (/opt/txpl/data/txpl.db).
ADMIN_USER=admin
ADMIN_PASS=TuContraseñaSuperSegura2026!

# Contraseña de PostgreSQL (opcional). MySQL/MariaDB usa autenticación por socket de root, sin contraseña.
PG_PASSWORD=PasswordPostgreSQL

# Email para notificaciones y renovación automática de certificados SSL (Let's Encrypt)
SSL_EMAIL=admin@tudominio.com

# (Opcional) URL pública del panel para las passkeys; si falta, se usa la cabecera Host
TXPL_ORIGIN=https://panel.tudominio.com
```

#### 🛠️ Cómo rotar o cambiar la contraseña de administración:

1. **Vía CLI `txpl` (Recomendado)**:
   ```bash
   sudo txpl reset-password
   ```
2. **Vía `.env`**:
   Define `ADMIN_PASS=NuevaPassword` en `/opt/txpl/.env` y reinicia el panel forzando la rotación:
   ```bash
   TXPL_RESET_ADMIN_PASS=1 sudo bash txpl-update.sh
   ```

---

## 🛠️ Desarrollo y Pruebas Locales (Sin Servidor VPS)

Puedes clonar el repositorio y arrancar la aplicación de pruebas en tu máquina local (**Windows / macOS / Linux**):

1.  Crea un archivo `.env` en la raíz del proyecto:
    ```env
    TXPL_PORT=8585
    JWT_SECRET=un_secreto_muy_largo_de_mas_de_32_caracteres_de_prueba
    ADMIN_USER=admin
    ADMIN_PASS=contraseñadeprueba
    TXPL_DIR=./
    FRONTEND_DIR=./frontend
    ```
2.  Instala las dependencias y arranca el servidor local:
    ```bash
    npm install
    npm run dev
    ```
3.  Accede desde el navegador a: `http://localhost:8585`

> [!NOTE]
> **Limitaciones en Windows:**
> Al probar el panel de control localmente en Windows, las funciones específicas de Linux (como el Firewall UFW, la terminal SSH con `node-pty` y la gestión de servicios con `systemctl`) lanzarán excepciones controladas. Sin embargo, toda la interfaz, base de datos SQLite y gestor de archivos locales funcionarán al 100% para realizar pruebas de desarrollo.

---

## 💻 Comandos del CLI `txpl`

El panel incluye una herramienta de consola (`txpl`) instalada en `/usr/local/bin/txpl` para administrar el panel desde la terminal de tu VPS:

| Comando                    | Descripción                                                    |
| :------------------------- | :------------------------------------------------------------- |
| `txpl status`              | Muestra el estado del panel, servicios de red y consumo        |
| `txpl restart`             | Reinicia el panel sin pérdida de servicio (PM2 reload)         |
| `txpl logs`                | Muestra en vivo los registros de actividad del panel           |
| `txpl update`              | Descarga y aplica la última versión (con rollback si falla)    |
| `txpl update:check`        | Muestra qué cambiaría la actualización, sin aplicarla          |
| `txpl reset-password`      | Restablece la contraseña de un usuario del panel               |
| `txpl panel:ssl <dominio>` | Configura el dominio e instala HTTPS mediante Certbot          |
| `txpl sites`               | Lista los sitios web Nginx gestionados                         |
| `txpl apps`                | Muestra las aplicaciones en ejecución de PM2                   |
| `txpl dbs`                 | Lista las bases de datos SQLite, MySQL y Postgres              |
| `txpl backup`              | Crea una copia de seguridad empaquetada en `/opt/txpl/backups` |
| `txpl backup:cron`         | Instala un cron job diario para backups a las 03:00 AM         |
| `txpl backup:list`         | Lista todas las copias de seguridad disponibles                |

---

## 🌐 Despliegue de Sitios y apps

La sección **Sitios y apps** (antes «Sitios web» + «Aplicaciones», ahora fusionadas en una sola) genera y activa el bloque Nginx por ti (crea el vhost, valida con `nginx -t` y recarga) y, además, lista y gestiona las aplicaciones desplegadas. Tiene dos botones: **Nuevo sitio web** y **Nueva app**.

**Tipos de sitio web:**

- **HTML estático**: sirve directamente los archivos de la carpeta pública del sitio (`/var/www/<dominio>/public/`).
- **PHP (PHP-FPM)**: con **selector de versión** entre las versiones instaladas; marca cuáles están parcheadas contra *php2shell*. Los vhosts PHP impiden ejecutar `.php` en carpetas de subidas y ficheros ocultos.
- **React / Vue / Vite**: sirve el `build` compilado con *fallback* a `index.html` para el enrutado del lado del cliente.
- **Proxy**: proxy inverso de Nginx hacia un puerto local (cualquier servicio que ya escuche en el VPS).

**Origen del código** (opcional al crear el sitio): **ZIP**, **archivos o una carpeta entera** o **GitHub** (público o privado con token, guardado cifrado). Con GitHub se genera un **webhook**: cada `git push` actualiza el sitio.

**Flujo de uso:**

1.  Entra en **Sitios y apps** → **Nuevo sitio web**, escribe el dominio (apuntado por DNS a tu VPS), elige el tipo y, si quieres, el origen del código.
2.  Para una aplicación **Node.js/React/Python** pulsa **Nueva app**: abre el **asistente de despliegue** que sube el código y lo pone en marcha por ti (ver abajo).
3.  Emite el certificado **SSL** con un clic desde la sección **SSL** (Certbot) para forzar HTTPS.

> [!NOTE]
> **Comprobación previa al SSL:** antes de llamar a Let's Encrypt el panel comprueba que el dominio (y `www`) resuelve a la IP del servidor, que no hay un registro AAAA ajeno, que no pasa por el proxy de Cloudflare y que UFW deja el puerto 80. Si algo falla, te dice qué corregir y **no gasta intentos**.

> [!WARNING]
> **Si Certbot falla con `too many failed authorizations`**, Let's Encrypt te ha bloqueado una hora tras 5 validaciones fallidas. Espera a la hora indicada y, antes de reintentar, comprueba que los registros **A** de `@` y `www` apuntan a la IP del VPS (`dig +short tudominio.com`), que el puerto **80** está abierto en el firewall y que el dominio no pasa por un proxy como Cloudflare (nube naranja). Puedes probar sin gastar intentos con `certbot certonly --nginx -d tudominio.com -d www.tudominio.com --dry-run`.

> [!TIP]
> Todo vive en una sola sección. Para sitios estáticos o PHP basta con crear el vhost; para **Node.js/Python/React** con build, reinicio y logs, elige ese tipo y el asistente los despliega y los gestiona con **PM2** (o los sirve por **Nginx** si son un build estático).

---

## 📦 Asistente de despliegue (Node.js · Python · React · TypeScript)

Al pulsar **Nueva app** se abre un **asistente de una sola pasada** que hace todo el pipeline seguido y **en streaming**: sube el código → detecta el proyecto → *preflight* de requisitos (¿está node/npm/python?) → instala dependencias → compila → arranca (**PM2**, o **Nginx** si es un build estático como React/Vite) → configura el acceso (puerto/UFW y proxy si hay dominio). Si algún paso falla, se detiene con un mensaje claro y **revierte** lo aplicado (rollback: proceso y proxy). Detecta automáticamente el tipo de proyecto y los comandos de `install`/`build`/`start`.

**Cómo subir el código:**

- **Archivo comprimido**: arrastra el `.zip`/`.tar.gz` a la zona de subida (o haz clic para elegirlo) y el panel lo extrae en el directorio de la app (`/var/www/<nombre>/`).
- **Archivos o carpeta**: sube ficheros sueltos o una carpeta entera tal cual.
- **Clonado desde Git**: indica el repositorio y la rama; el panel lo clona y genera un **webhook de auto-deploy**. Cada `git push` dispara `git pull → instalar → build → reinicio` automáticamente (el webhook usa un secreto único por app).

**Por tecnología:**

- **Node.js**: detecta el gestor (`npm`/`yarn`/`pnpm`), instala dependencias (incluidas las *devDependencies* necesarias para compilar) y arranca con `npm start` o el `entry` del `package.json`.
- **TypeScript**: instala, compila y arranca el resultado transpilado.
- **React / Next.js**: compila (`npm run build`) y sirve el resultado. Detecta Next.js y avisa si intentas arrancar sin haber compilado antes.
- **Python**: aísla cada app en su propio **virtualenv (`.venv`)** y distingue dos modos:
    - **Servicio web** (con puerto y proxy Nginx): p. ej. una API Flask/FastAPI.
    - **Worker / bot** (sin puerto, no escucha en red): p. ej. un bot de Telegram. Puedes elegir el script `.py` de arranque y editar el comando.

**Flujo de uso:**

1.  En **Sitios y apps** → **Nueva app**, elige la tecnología (Node/React/Python) y el origen del código (ZIP o Git).
2.  El asistente detecta el proyecto y ejecuta todo el pipeline mostrando el progreso en vivo en una consola tipo terminal. Al terminar, el botón **Desplegar** desaparece y solo queda **Cerrar** (para volver a desplegar usa **Redesplegar** desde la lista). Gestiona las variables de entorno en el archivo **`.env`** desde el propio panel.
3.  Al terminar, la app aparece en la lista de **Aplicaciones desplegadas** de la misma sección, con acceso por dominio o `IP:puerto`.
4.  Emite **SSL** con un clic y, si usas Git, cada push desplegará la nueva versión automáticamente.

> [!NOTE]
> El comando de arranque es **editable**: si el proceso no levanta, ábrelo en la consola integrada, corrige el comando y reinicia. En apps con Git, tu comando editado se **preserva** entre despliegues automáticos.

> [!TIP]
> **Redespliegue en un clic:** cada app de la lista tiene un botón **🚀 Redesplegar** que reinstala dependencias, recompila y reinicia **sobre el código que ya hay en el servidor** (sin volver a subir nada) — útil tras editar ficheros por el gestor/consola o cambiar el `.env`. Para traer código nuevo de un repositorio Git, usa el botón **Git/Webhook** de la app (`git pull` + redeploy).

---

## 🐳 Contenedores Docker

El panel incluye un módulo de **Docker** que habla directamente con el socket del daemon (sin depender de la CLI ni de un SDK), pensado tanto para quien domina Docker como para quien no.

> [!NOTE]
> Requiere **Docker** instalado. Si no lo está, instálalo con un clic desde la sección **Plugins**.

**Qué puedes hacer:**

- **Gestionar contenedores**: listarlos con su estado y puertos, arrancarlos, detenerlos, reiniciarlos, eliminarlos y ver sus **logs** (últimas líneas) en vivo.
- **Inspeccionar recursos**: abre **Detalles** para consultar healthcheck, CPU, memoria, red, I/O, montajes y redes; la vista se actualiza automáticamente mientras el modal está abierto. La cabecera muestra también el número de imágenes, volúmenes y redes disponibles.
- **Despliegues largos**: las operaciones ZIP/Git crean jobs persistentes consultables desde `/api/docker/jobs`; cada job conserva estado, logs acotados a 64 KB y permite cancelación desde `/api/docker/jobs/:id/cancel`.
- **Despliegue y actualización desde Git**: despliega desde repositorios de GitHub (públicos o privados). El token introducido inicialmente se almacena **cifrado en reposo (AES-256-GCM)** en la BD. En cualquier momento puedes pulsar **"Actualizar desde Git"** en el contenedor para clonar la última versión del código y reconstruir la aplicación automáticamente sin volver a pedir credenciales.
- **Crear un contenedor**: a partir de una imagen del registro o **compilando un Dockerfile** desde el panel (con la salida de compilación en directo), definiendo puertos, variables de entorno, **volúmenes persistentes** y, opcionalmente, un dominio con proxy Nginx + HTTPS.
- **Despliegue desde código local**: sube un `.zip`/`.tar.gz`, elige una plantilla (Node.js, Python, Dockerfile a medida) y el panel construye la imagen y levanta el contenedor.
- **Editor de Dockerfile y docker-compose**: escribe tu `docker-compose.yml` o un `Dockerfile` global y despliégalo (`docker compose up -d`) sin salir del navegador.

> [!TIP]
> Esta es la misma base sobre la que corre la sección **Workflows (n8n)**: n8n se instala como un contenedor Docker gestionado automáticamente por el panel.

### 📦 Guía: desplegar una app Python (o cualquier Dockerfile) desde ZIP

El panel espera un formato muy concreto al subir un ZIP. Estos son los fallos más comunes:

1. **El fichero DEBE llamarse `Dockerfile`** (D mayúscula). En Linux el nombre distingue mayúsculas: `dockerfile` en minúscula no será encontrado.
2. **`docker-compose.yml` se ignora**. El panel monta el contenedor con la API de Docker directa; los puertos, volúmenes y variables de entorno se configuran desde la UI, no desde compose.
3. **No incluyas `.env` en el ZIP.** Es un secreto y además el `COPY .env .` del Dockerfile fallará el build. Las variables se pasan en la UI (campo "Envs").
4. **Fija versiones exactas** de Chrome/ChromeDriver (o cualquier par de binarios acoplados). Usar `latest` para uno y `stable` para el otro rompe la app en runtime.
5. **Usa `--signed-by` en vez de `apt-key`** en el Dockerfile — `apt-key` está deprecado desde Debian 11 y falla en Debian 12.

**Ejemplo mínimo válido** (app Python con Selenium + Chrome):

```dockerfile
FROM python:3.11-slim
ENV DEBIAN_FRONTEND=noninteractive PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends \
      wget gnupg unzip curl ca-certificates jq \
    && install -d -m 0755 /etc/apt/keyrings \
    && wget -qO- https://dl.google.com/linux/linux_signing_key.pub \
       | gpg --dearmor -o /etc/apt/keyrings/google-chrome.gpg \
    && echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/google-chrome.gpg] https://dl.google.com/linux/chrome/deb/ stable main" \
       > /etc/apt/sources.list.d/google-chrome.list \
    && apt-get update && apt-get install -y --no-install-recommends google-chrome-stable \
    && rm -rf /var/lib/apt/lists/*
RUN CHROME_VER=$(google-chrome --version | awk '{print $3}' | cut -d. -f1) \
    && URL=$(curl -fsSL https://googlechromelabs.github.io/chrome-for-testing/known-good-versions-with-downloads.json \
        | jq -r --arg m "$CHROME_VER" '[.versions[]|select(.version|startswith($m+"."))]|last|.downloads.chromedriver[]|select(.platform=="linux64").url') \
    && wget -qO /tmp/cd.zip "$URL" && unzip -j /tmp/cd.zip '*/chromedriver' -d /usr/local/bin/ \
    && chmod +x /usr/local/bin/chromedriver && rm /tmp/cd.zip
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "app.py"]
```

**Pasos en el panel:**

1. Comprime en `.zip` solo `Dockerfile` + tu código + `requirements.txt` (nunca `.env` ni `data/` ni `venv/`).
2. Docker → **Nuevo contenedor** → pestaña **"Subir ZIP"**.
3. Rellena:
   - **Nombre** del contenedor.
   - **Plantilla**: `dockerfile` (para usar el tuyo tal cual).
   - **Puertos**: solo si tu app expone HTTP (deja vacío para workers/cron).
   - **Volúmenes**: obligatorio si necesitas persistir datos entre reinicios (ej. `mi-app-data → /app/data`).
   - **Variables de entorno**: una por línea (`CLAVE=valor`), aquí van tus credenciales de BD.
4. Crear → verás el `docker build` en vivo. Si falla, el mensaje exacto de Docker aparece en la consola.

**Actualizar la app**: sube otro ZIP con el mismo nombre → el panel reconstruye la imagen y reemplaza el contenedor conservando volúmenes y envs. Alternativa: si tu código está en GitHub, usa el asistente **Git** (soporta repos privados con token) y el botón **"Actualizar desde Git"** para redesplegar con un clic.

---

## 🔗 Automatización con n8n (Workflows)

TecXPaneL integra **n8n** para que orquestes automatizaciones desde el mismo panel, sin instalarlo ni administrarlo a mano.

> [!NOTE]
> La sección **Workflows** requiere **Docker**. Si no está instalado, el panel te llevará a instalarlo desde **Plugins** con un clic.

**Flujo de uso:**

1.  Entra en la sección **Workflows** y pulsa **Instalar n8n**. El panel descarga la imagen (`n8nio/n8n:latest`) y crea el contenedor `txpl-n8n` con volumen persistente `n8n_data`, mostrando el progreso de descarga en directo.
2.  Abre n8n (botón **Abrir en n8n**, que apunta a la IP de tu servidor + puerto, o a tu dominio si lo configuraste), crea tu cuenta de propietario y genera tu **API key** en `Settings → API`.
3.  Pega la API key en el asistente del panel. Se valida contra n8n y se guarda **cifrada** (AES-256-GCM). No necesitas indicar ninguna URL.
4.  Desde el **dashboard de Workflows** puedes: ver tus workflows y su estado, **activarlos/desactivarlos**, revisar las **ejecuciones recientes**, ver la URL de webhook de un workflow y abrir el editor de n8n para editarlos.

> [!TIP]
> **Editar** workflows siempre se hace en la interfaz propia de n8n (enlace directo). El panel actúa como panel de control y monitorización, hablando con n8n de forma segura por *loopback*. Para instalar con dominio + HTTPS, indica el dominio al instalar y emite el certificado desde la sección **SSL**.

---

## 💾 Copias de Seguridad

TecXPaneL gestiona las copias desde el panel, con restauración granular estilo Plesk.

**Qué puedes respaldar (junto o por separado):**

- **Bases de datos** MySQL/PostgreSQL (dump individual por BD).
- **Sitios web** de `/var/www` con su configuración.
- **Aplicaciones** (código + `.env` + PM2).
- **Config del panel** (base de datos SQLite + `.env`).

**Flujo de uso:**

1.  Pulsa **Backup ahora** para un snapshot completo, o respalda un recurso concreto.
2.  Cada backup se guarda como `.tar.gz` con un `manifest.json` que describe su contenido.
3.  Para **restaurar**, elige todo el backup o una pieza suelta: el panel crea primero un **snapshot de seguridad** de lo que va a sobrescribir y luego aplica la restauración.
4.  Configura la **programación** (diario/semanal, hora y retención): el panel instala una tarea de cron que ejecuta el backup automáticamente.

> [!WARNING]
> Los backups locales incluyen el archivo `.env` (con `JWT_SECRET` y la clave de cifrado) y los dumps de tus bases de datos, **sin cifrar** dentro del `.tar.gz`. Guárdalos y transfiérelos por canales seguros, o usa un **destino remoto con cifrado** (ver más abajo) para que viajen y se guarden cifrados fuera del VPS.

### Destinos remotos (S3-compatible / SFTP)

Con **rclone** puedes replicar los backups fuera del VPS (S3, Backblaze B2, Wasabi,
MinIO, DigitalOcean Spaces, SFTP…). Configúralo en la tarjeta **Destino remoto**:

- Elige tipo (**S3-compatible** o **SFTP**) y rellena las credenciales.
- Activa **cifrado** para que los archivos viajen y se guarden cifrados con tu
  passphrase (modo `crypt` de rclone).
- Activa **subida automática** para replicar cada backup nuevo.

> [!WARNING]
> Si activas el cifrado, guarda la passphrase **fuera del VPS**. Sin ella no podrás
> descifrar los backups remotos si pierdes el servidor por completo (es un caso
> típico de "huevo y gallina" en la recuperación ante desastres).

### Copias incrementales (restic)

Con el destino remoto configurado, la tarjeta **Copias incrementales** activa
[restic](https://restic.net) (el panel lo instala si falta). Cada copia sube **solo lo
que cambió** desde la anterior, va **siempre cifrada** con tu contraseña y se conservan
7 diarias, 4 semanales y 12 mensuales. Con ellas activas, la **programación** hace
copias incrementales en vez de `.tar.gz` locales. **Restaurar** descarga la copia como
un backup local normal (con su snapshot de seguridad) y lo aplica entero.

> [!WARNING]
> Guarda la contraseña de restic **fuera del VPS**: sin ella nadie puede recuperar las
> copias. En un VPS nuevo, activa las copias incrementales con la **misma** contraseña
> y el mismo destino para ver y restaurar las que ya había.

> [!NOTE]
> `rclone` se instala desde **Plugins**. Las credenciales se guardan **cifradas** y
> se pasan al proceso de rclone por variables de entorno (nunca por `rclone.conf`
> en disco ni en la línea de comandos).

---

## ⏰ Tareas Programadas (Cron)

Gestiona el `cron` del servidor desde el panel, sin editar el crontab a mano.

**Qué puedes hacer:**

- Crear tareas con un **comando** y una **programación guiada** (presets "cada
  hora", "cada día a las HH:MM", "cada semana", "cada mes", o modo avanzado con
  los cinco campos cron).
- **Activar/desactivar** una tarea sin borrarla, **editarla** y **borrarla**.
- **Ejecutar ahora** una tarea con confirmación y ver su salida en una consola en
  tiempo real.
- Consultar el **log de salida** de cada tarea (se guarda en
  `/var/log/txpl/cron/<id>.log`).

Los cinco campos cron se validan con sus rangos reales (minuto `0-59`, hora
`0-23`, día del mes `1-31`, mes `1-12` y día de la semana `0-7`). La ejecución
manual usa el mismo comando guardado, con un límite de 10 minutos y 64 KiB de
salida; las tareas cron se ejecutan con los permisos del crontab administrado.

> [!NOTE]
> El panel gestiona **solo las tareas creadas desde aquí** (marcadas internamente
> en el crontab). Las líneas que hayas puesto a mano o las de otros módulos (como
> la programación de backups) se respetan y no se muestran ni se modifican.

---

## 📧 Correo Electrónico

TecXPaneL integra **docker-mailserver** (un contenedor ligero: Postfix, Dovecot,
Rspamd, DKIM) gestionado desde el panel — sin editar ficheros de configuración.
La sección está pensada para **gente que nunca ha gestionado correo**: asistente por
pasos, un **diagnóstico de "salud"** en lenguaje llano y un **relay** para cuando el
proveedor bloquea el envío directo.

> [!NOTE]
> Requiere **Docker** (desde Plugins) y ~1 GB de RAM para el contenedor.

### Flujo de uso (asistente: Instalar → Hostname/TLS → Buzones)

1.  **Instalar**: descarga docker-mailserver (con **barra de progreso**), crea el
    contenedor y abre los puertos SMTP/IMAP (25/465/587/143/993) en el firewall.
2.  **Configurar el hostname** (ej. `mail.tudominio.com`) y *Guardar y emitir TLS*. El
    panel **recrea** el contenedor con ese hostname (en Docker el hostname no se
    cambia en caliente) y pide el **certificado TLS** con Certbot.
    - Si el DNS aún no resuelve, queda como **«TLS pendiente»**: el correo **arranca
      igual sin TLS** (no se cae) y basta re-guardar cuando el registro A propague.
3.  Crea **buzones** (con contraseña) y **alias** desde la UI.
4.  Genera el **DKIM** y publica los registros DNS (botón **📋 Copiar todo** en *Ver
    registros DNS*).

### Registros DNS del correo

| Tipo | Nombre | Valor | Para qué |
|------|--------|-------|----------|
| **A** | `mail.tudominio.com` | IP del VPS | Apunta el correo al servidor (y habilita el TLS). |
| **MX** | `tudominio.com` | `mail.tudominio.com` (prio 10) | Dónde se recibe. |
| **TXT** (SPF) | `tudominio.com` | `v=spf1 mx ~all` | Autoriza el envío. |
| **TXT** (DKIM) | `mail._domainkey.tudominio.com` | *(lo genera el panel)* | Firma. |
| **TXT** (DMARC) | `_dmarc.tudominio.com` | `v=DMARC1; p=none; rua=mailto:postmaster@tudominio.com` | Política. |
| **PTR** (rDNS) | *(la IP)* | `mail.tudominio.com` | Se pide al **proveedor del VPS**, no en tu DNS. |

> [!WARNING]
> **Cloudflare**: el registro **A** del correo debe ir en **«DNS only» (nube gris)** —
> el proxy naranja solo cubre web (80/443), no el correo, y oculta tu IP real. Y
> **desactiva Email Routing** si lo tienes: se queda con el MX del dominio.

### Salud del correo (diagnóstico)

El botón **🔍 Comprobar** revisa y explica en llano, con «cómo arreglarlo» en cada
caso: **puerto 25 saliente**, **registro A**, **PTR**, **MX**, **SPF/DKIM/DMARC** y
**listas negras** (DNSBL). Es la forma rápida de saber qué falta para que el correo
salga y no caiga en spam.

### Enviar cuando el proveedor bloquea el puerto 25 (Relay SMTP)

Muchos VPS **bloquean el puerto 25 saliente** (el envío directo caduca con *timeout*;
lo confirmas con `docker exec txpl-mail postqueue -p`). Solución: **Envío por relay
SMTP** — el correo sale por el **587** de otro servicio. En la tarjeta *Envío por relay
SMTP* elige un preset (**Brevo**, SendGrid, Mailgun, SES, Gmail), pon usuario y
clave/API key y **Activa**. El panel recrea el contenedor con el relay; la contraseña
se guarda **cifrada** (AES-256-GCM).

### Probar y usar el buzón

- **✉️ Enviar prueba** manda un correo de prueba (usa una dirección de
  **mail-tester.com** como destino para ver tu **puntuación de entrega** /10).
- **Webmail (Roundcube)**: instálalo desde Correo. Con **dominio** (ej.
  `webmail.tudominio.com`, A en gris) se sirve por **HTTPS**; sin dominio queda en
  `127.0.0.1` (accede por túnel SSH). Entra con el email completo + contraseña.
- **Cliente** (Thunderbird/Outlook/móvil): **IMAP** `mail.tudominio.com:993` (SSL) y
  **SMTP** `mail.tudominio.com:587` (STARTTLS), usuario = email completo.

> [!WARNING]
> El correo autohospedado es **exigente**: sin **PTR + DKIM + DMARC** correctos, con el
> puerto 25 bloqueado o la IP en listas negras, lo que envíes puede rebotar o caer en
> spam. El diagnóstico te dice qué corregir. Para reproducibilidad, fija la imagen con
> `TXPL_MAIL_TAG` (y `TXPL_WEBMAIL_TAG`) en `.env` en vez de `latest`.

---

## 🌐 DNS Autoritativo (PowerDNS)

> [!NOTE]
> Esta sección está **desactivada temporalmente en la interfaz** (aún sin pulir del
> todo). El código sigue en el repo y se reactiva quitando los comentarios marcados
> `DNS desactivado`. Mientras tanto, gestiona el DNS del correo en tu registrador.

TecXPaneL puede convertir tu VPS en un **servidor DNS autoritativo** con PowerDNS
—como hace Hostinger/Plesk— para gestionar el DNS de tus dominios desde el panel.

> [!NOTE]
> PowerDNS se instala de forma nativa (apt), corre como servicio y escucha en el
> puerto 53. El panel lo gestiona por su API HTTP local con una clave cifrada.

**Flujo de uso:**

1.  En **DNS** pulsa **Instalar PowerDNS**: se instala, se abre el puerto 53 y
    arranca el servicio.
2.  Configura tus **nameservers** `ns1.tudominio.com` y `ns2.tudominio.com` (ambos
    apuntando a la IP de este VPS).
3.  Añade tus **dominios** (zonas) y gestiona sus **registros** (A/AAAA/CNAME/MX/TXT).
4.  En tu **registrador**, crea los **glue records** que el panel te muestra y
    cambia los **NS** del dominio a los tuyos. El panel **verifica** si la
    delegación ya está activa.

> [!WARNING]
> Crear los glue records y cambiar los nameservers en el **registrador** del
> dominio siempre lo haces tú (es externo al VPS). Hasta que la delegación esté
> propagada, el DNS del panel no responderá para ese dominio en Internet.

---

## 🔔 Notificaciones

TecXPaneL te avisa por **Telegram** y/o **email** cuando algo va mal, sin que tengas que estar mirando el panel: disco por encima del umbral, un servicio o contenedor caído (con aviso de recuperación y anti-flapping) y eventos de seguridad (bloqueo por fuerza bruta, inicio de sesión desde una IP nueva). Se configura en **Ajustes → Notificaciones**.

> [!NOTE]
> **No hay que desplegar nada aparte.** El propio panel habla con la API de Telegram (consulta saliente, sin webhook ni dominio). Solo atiende al chat configurado; los mensajes de cualquier otro chat se ignoran.

**Bot interactivo:** escribe `/start` (o `/menu`) a tu bot y te responde con un menú de botones: **Resumen**, **Servicios**, **Recursos**, **Docker**, **SSL**, **Conexiones** y **Errores**. Es de solo lectura: no reinicia ni borra nada.

**Aprobar inicios de sesión:** con el interruptor activado en Ajustes, un login desde una IP nueva o con «Recordar dispositivo» te llega con botones **Aprobar / Denegar**; el navegador espera hasta 2 minutos. Si Telegram no responde al enviar, se deja entrar y queda en la auditoría.

### Telegram

1. En Telegram, abre **@BotFather**, envía `/newbot` y sigue los pasos (un nombre y un usuario que acabe en `bot`). Te dará un **token** tipo `123456789:AAH...`.
2. Abre tu bot recién creado y pulsa **/start** (Telegram no permite que un bot te escriba si no le hablas primero).
3. En **Ajustes → Notificaciones**, activa Telegram, pega el token y pulsa **Detectar chat**: el panel llama a la API de Telegram y rellena tu **Chat ID** automáticamente.
4. Elige los eventos, pulsa **Guardar** y luego **Enviar prueba**.

### Email (SMTP)

Para configurar avisos por correo, debes completar los 4 campos obligatorios (**Host**, **Puerto**, **Email remitente** y **Email destinatario**):

| Puerto | Casilla SSL/TLS directa | Modo |
| :----- | :------------------ | :------------------------------------- |
| `587`  | **Desmarcada**      | STARTTLS (recomendado, el más compatible) |
| `465`  | **Marcada**         | SSL/TLS directo |

#### Configuraciones de proveedores comunes:

* **Hostinger Mail**:
  * **Host**: `smtp.hostinger.com` | **Puerto**: `465` | **SSL/TLS**: ☑️ *Marcado*
  * **Usuario y Remitente**: `tu-cuenta@tudominio.com`
* **Gmail (Requiere Contraseña de Aplicación)**:
  * **Host**: `smtp.gmail.com` | **Puerto**: `587` | **SSL/TLS**: ☐ *Desmarcado*
  * **Usuario y Remitente**: `tu-usuario@gmail.com`
  * **Contraseña**: Código de 16 caracteres generado en **Cuenta de Google → Seguridad → Verificación en 2 pasos → Contraseñas de aplicaciones**.
* **Outlook / Microsoft 365**:
  * **Host**: `smtp.office365.com` | **Puerto**: `587` | **SSL/TLS**: ☐ *Desmarcado*

> [!TIP]
> **Solución a `"Config SMTP incompleta o no válida"`**: Este error aparece si alguno de los campos clave (Host, Puerto 1-65535, Remitente o Destinatario) está vacío o el formato del correo no es válido (`usuario@dominio.com`). Revisa que hayas rellenado tanto el email de envío como el de recepción.

> [!WARNING]
> Si el VPS entero se cae, nada dentro de él puede avisarte. Para detectar una caída total usa un monitor **externo** (UptimeRobot, o un Uptime Kuma alojado en otro servidor).

---

## 🤖 Integración con IA (MCP)

Deja que una IA como **Claude** consulte y gestione tu VPS **sin darle contraseña ni SSH**. Funciona con la URL de *cada* panel (p. ej. `https://vps.tecxart.es` o `https://mipanel.elpanel.es`); la URL no está fijada en el código y debe ser **HTTPS**. Un token solo vale para el panel donde se creó.

> [!TIP]
> En el panel, el botón **ⓘ** de la barra superior abre una ventana con esta misma guía resumida.

**Ámbitos del token** (Ajustes → *Tokens de API (IA / MCP)*; se muestra una sola vez y solo se guarda su hash SHA-256):

| Ámbito | Qué permite | Caducidad |
|---|---|---|
| **Solo lectura** (por defecto) | Estado, apps, contenedores, logs, SSL, backups (lista blanca de rutas `GET`) | 30 / 90 / 365 días |
| **Lectura y acciones** | Lo anterior + reiniciar apps y contenedores, crear backups completos, renovar SSL | 30 / 90 / 365 días |
| **Control total** | Cualquier ruta `/api/*` salvo `/api/auth*`, incluida la ejecución de **comandos como root** (`POST /api/system/exec`) | 7 / 30 días |

Crear un token pide tu contraseña actual (y el código 2FA si lo tienes). El ámbito **Control total** exige además encender el interruptor global **«Control total de IA»** en Ajustes (apagado por defecto; apagarlo neutraliza al instante esos tokens). Toda acción no-GET de un token queda en la auditoría como `apitoken.call`. **Un token de control total equivale a dar root a la IA: úsalo solo si lo necesitas y revócalo después.**

**Puesta en marcha** (en tu ordenador, con Node.js 18+):

```bash
cd mcp && npm install
npm run setup                                   # Claude Desktop (pregunta URL y token)
npm run setup -- --code --url https://TU-PANEL  # Claude Code
npm run setup -- --both --write                 # ambos + acciones
npm run setup -- --code --admin                 # + control total y comandos
```

Sin editar JSON a mano: el instalador comprueba el token, hace copia de seguridad (`.bak`) y no pisa otros servidores MCP. Por defecto instala solo lectura; `--write` / `--admin` activan `TXPL_ENABLE_WRITE=1` / `TXPL_ENABLE_ADMIN=1`.

**Comandos desde la IA:** con token `admin` la herramienta `ejecutar_comando` hace lo que una terminal SSH (como root, sin TTY, máx. 110 s, devuelve los últimos 64 KB). Para tareas largas: `setsid nohup CMD >/dev/null 2>&1 &`.

> [!NOTE]
> **Paneles ya instalados:** el actualizador no toca un vhost de nginx existente. Para que `exec` aguante hasta 110 s, añade antes de `location /api/` un bloque `location = /api/system/exec` con `proxy_read_timeout 130s; proxy_send_timeout 130s;` (copia el de `txpl-nginx.conf`) y ejecuta `nginx -t && systemctl reload nginx`.

Guía completa, herramientas y límites de seguridad: [`mcp/README.md`](mcp/README.md).

---

## 🛡️ Seguridad Aplicada

> [!IMPORTANT]
> La seguridad es un pilar fundamental en TecXPaneL. El backend y los scripts están protegidos con políticas estrictas de control y aislamiento.

- **Zero Shell Interpolation**: Toda ejecución externa se hace con `execFile` pasando argumentos en arrays, imposibilitando los ataques de Command Injection.
- **Cifrado Robusto**: Contraseñas del administrador hasheadas con `bcrypt` (12 rondas). Secretos de bases de datos guardados en la base de datos local con cifrado simétrico AES-256-GCM.
- **Jaula de Rutas (Path Jail)**: Rutas del gestor de archivos validadas y resueltas para bloquear ataques de Path Traversal fuera del directorio base.
- **Protección contra Ataques**: Cabeceras de seguridad configuradas mediante `helmet`, rate limiting de solicitudes por IP y protección contra fuerza bruta integrada.
- **Recuperación de Contraseña**: Configura un email y una pregunta de seguridad desde el panel para poder recuperar el acceso en caso de olvido, sin depender de servicios externos.
- **Autenticación 2FA (TOTP)**: Segundo factor de autenticación compatible con Google Authenticator, Authy y similares. Se activa/desactiva desde la configuración del usuario.
- **Sesión recordada y aprobación por Telegram**: «Recordar este dispositivo» usa una cookie `HttpOnly` con secreto rotativo (solo se guarda su hash; reusar una cookie vieja revoca todos los dispositivos y avisa). Con Telegram enlazado puedes exigir **Aprobar/Denegar** desde el móvil en logins de IP nueva o con «recordar». Gestión en Ajustes.
- **Passkeys (WebAuthn)**: login sin contraseña con huella/Face ID/llave de seguridad (verificación de usuario obligatoria, resistente a phishing). Requiere HTTPS; `TXPL_ORIGIN` opcional en `.env`.
- **PHP endurecido (php2shell)**: el panel comprueba las versiones de PHP-FPM instaladas, aplica el parche y una configuración de mitigación (también en cada actualización) y los vhosts PHP no ejecutan scripts en carpetas de subidas ni ficheros ocultos.
- **Tokens de API denegados por defecto**: un token solo alcanza las rutas de su lista blanca; solo se guarda su hash y nunca puede gestionar otros tokens.
- **Registro de Auditoría**: Cada acción relevante (login, creación/borrado de sitios, apps, bases de datos, cambios de firewall…) se registra con usuario, IP y timestamp en una tabla de auditoría consultable desde el panel.
- **Despliegue Docker desde Git — endurecido**: el **token** de repos privados nunca viaja en la línea de comandos ni queda en `.git/config` (se envía como cabecera `Authorization` vía `GIT_CONFIG_*`). El **directorio `.git` se elimina** tras clonar. **Jaula anti-traversal** en `subDir` y `Dockerfile` (rechaza `..` fuera del repo). Validación de puertos `1-65535` y **timeout de 30 min** con `SIGKILL` en `docker build` / `docker compose up` para evitar cuelgues indefinidos.

---

## 🤝 Colaboración

¡Las contribuciones son lo que hacen a la comunidad de código abierto un lugar increíble para aprender, inspirar y crear! Cualquier colaboración que hagas será **muy apreciada**.

1.  Haz un **Fork** del proyecto.
2.  Crea una rama para tu característica (`git checkout -b feature/NuevaMejora`).
3.  Realiza tus cambios y haz un commit (`git commit -m 'Añade nueva funcionalidad'`).
4.  Sube la rama a tu fork (`git push origin feature/NuevaMejora`).
5.  Abre un **Pull Request**.

![GitHub contributors](https://img.shields.io/github/contributors/tecxion/tecxpanel)

---

## 💰 ¿Puedes ayudarme a crecer?

<h1 align="center">
   <a href="https://paypal.me/jfmpkiko">
<img src="https://img.shields.io/badge/PayPal-00457C?style=for-the-badge&logo=paypal&logoColor=white" alt="Paypal" />  </a><a href="https://buymeacoffee.com/tecxart"><img src="https://github.com/tecxion/TecXion/blob/main/Media/cafe1.png" alt="Cafe">   <img alt="GitHub watchers" src="https://img.shields.io/github/watchers/tecxion/tecxpanel">    <img alt="GitHub User's stars" src="https://img.shields.io/github/stars/tecxion/tecxpanel">

</a>
</h1>

<br />

### Gracias a todos los que hacen esto posible

<p align="center">
  <img src="public/logo2.png" alt="TecXPaneL Logo 2" width="150" />
</p>
