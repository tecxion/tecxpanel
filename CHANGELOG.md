# Changelog

Versionado `MAYOR.MENOR.PARCHE`, empezando en 2.0.0:

- **Actualización grande** (funciones nuevas, cambios importantes): suma `0.1` → `2.1.0`, `2.2.0`…
- **Actualización pequeña** (arreglos, ajustes; todo cambio, por pequeño que sea, sube la versión): suma `0.0.1` → `2.1.1`, `2.1.2`…

Para publicar una versión: editar `VERSION` y `package.json`, añadir su sección aquí
(`## X.Y.Z — fecha`) y hacer push a `main`. Los paneles detectan el cambio de `VERSION`.

## 2.20.0 — 2026-12-04

- **Copias incrementales con restic.** Tarjeta nueva en Copias de seguridad, sobre el destino remoto S3/SFTP que ya tengas (restic usa rclone, con las mismas credenciales). Cada copia sube solo lo que cambió, va siempre cifrada con tu contraseña (guardada cifrada en el panel) y se conservan 7 diarias, 4 semanales y 12 mensuales. El panel instala restic si falta. Con ellas activas, la programación hace copias incrementales en vez de `.tar.gz` locales. Restaurar descarga la copia como backup local normal, crea el snapshot de seguridad y la aplica entera. En un VPS nuevo, activarlas con la misma contraseña y destino recupera las copias que había.
- Los sitios se copian conservando las fechas de los archivos.
- **Arreglo:** «Desconectar destino» no funcionaba (la ruta `DELETE /api/backups/remote` la capturaba la de borrar un backup por id).

## 2.19.0 — 2026-12-04

- **Actualizar apps Node sin ningún corte.** Las apps que arrancan con `node archivo.js`, `archivo.js` o `npm start` (si su script es `node archivo.js`) van en **modo cluster de PM2 con 1 instancia** (misma RAM que antes). `pm2 reload`, que se usa al sincronizar desde Git, en el webhook y en «Volver a esta», arranca la versión nueva y solo para la vieja cuando la nueva ya escucha. Las apps que ya estaban en modo fork se relanzan una vez en cluster en su próxima actualización (esa vez hay un corte de 1-2 s, como antes); si no arrancan en cluster, siguen en fork. Python, `next start` y comandos con opciones siguen como estaban.

## 2.18.2 — 2026-12-04

- **MCP y asistente IA: dos consultas nuevas de solo lectura.** `metricas_sistema` (historial de 24 h de CPU, RAM y disco, previsión de llenado del disco y peticiones por sitio) y `versiones_app` (versiones guardadas de una app). Los tokens `read` ya alcanzan `/api/system/metrics` y `/api/apps/:id/releases`; antes solo los de control total. El historial del `.env` sigue fuera a propósito (contiene secretos). MCP 0.2.1.

## 2.18.1 — 2026-12-03

- **PowerDNS en bucle**: en servidores donde la antigua página DNS instaló PowerDNS, `pdns.service` quedaba habilitado y, si no podía usar el puerto 53 (*Unable to bind to UDP socket*), systemd lo reintentaba sin parar y llenaba el log. El actualizador ahora lo **desactiva** si está habilitado pero no funciona (no borra nada; un PowerDNS que funciona no se toca). El panel ya no usa PowerDNS desde la 2.18.

## 2.18.0 — 2026-12-02

- **Vuelve la página DNS**, ahora conectada a la API de **Cloudflare** o **IONOS**: elige la cuenta y el dominio y gestiona sus registros **A, AAAA, CNAME, MX, TXT y CAA** (añadir, editar contenido/TTL/prioridad y borrar). En Cloudflare, también el **proxy** (nube naranja).
  - Usa las mismas credenciales cifradas que el certificado wildcard (2.13): si ya las pusiste, no hay que hacer nada más.
  - Botón **IP de este servidor** para apuntar un subdominio aquí en un clic.
  - Los registros **NS y SOA** (y cualquier otro tipo) se muestran pero no se pueden tocar: un error ahí deja el dominio sin resolver. Cada cambio queda en la auditoría.
  - El DNS autoritativo propio (PowerDNS) sigue desactivado.

## 2.17.0 — 2026-12-02

- **Asistente IA** en el panel (menú → Asistente IA): un chat que responde mirando el estado real del servidor con las herramientas del MCP (estado, servicios, sitios, apps, logs, bases de datos, contenedores, certificados, copias y errores recientes).
  - Usa **Claude** con tu clave de API de Anthropic (se prueba al guardarla y queda cifrada en el servidor). Modelos a elegir: Opus 5.5, Sonnet 5.5 o Haiku 5.5. El consumo se cobra en tu cuenta de Anthropic.
  - Las **acciones** (reiniciar app o contenedor, copia completa, renovar SSL) se paran hasta que pulsas **Autorizar**; si las rechazas no se ejecutan. No puede ejecutar comandos de shell.
  - Cada herramienta llama a la API del panel con tu sesión: mismos permisos y la misma auditoría que si lo hicieras tú.
  - Lo que consulta (incluidos logs) se envía a Anthropic para responder.
- Se regenera la fuente de iconos: algunos iconos recientes (catálogo, asistente) no se veían.

## 2.16.0 — 2026-12-02

- **Editor de código** en Archivos y en el editor de `.env` de las apps (CodeMirror 5, incluido en el panel, sin CDN): resaltado de sintaxis según la extensión (JS/TS, JSON, HTML, CSS, PHP, Python, shell, YAML, TOML, nginx, SQL, Markdown, Dockerfile, `.env`…), números de línea, cierre de paréntesis, **buscar y reemplazar** (Ctrl/Cmd+F), comentar líneas (Ctrl/Cmd+/) y guardar con Ctrl/Cmd+S. Sigue el tema claro/oscuro.
- Se carga solo al abrir un editor (unos 430 KB la primera vez). Si no carga, queda el cuadro de texto de siempre.

## 2.15.0 — 2026-12-02

- **Seis apps nuevas en el Catálogo**: **Gitea** (repositorios Git), **Plausible Analytics** (estadísticas web sin cookies), **Immich** (copia de fotos y vídeos), **Supabase** (backend sobre PostgreSQL), **MinIO** (almacenamiento S3) y **Ollama + Open WebUI** (IA local con interfaz de chat).
- Nuevo modo de instalación **Docker Compose** para apps de varios contenedores. Usa los ficheros oficiales de cada proyecto fijados a una versión (Immich v3.4.2, Supabase self-hosted v0.8.6, Plausible CE v3.2.2) o plantillas propias con imágenes fijadas (Gitea 28.4.0, Ollama 0.40.19, Open WebUI v0.13.5).
  - Los secretos se generan en cada instalación y se guardan en un `.env` con permisos 0600 en `/opt/txpl/data/catalog/<app>/`. Las credenciales se muestran una vez al terminar.
  - **Seguridad**: Docker se salta UFW, así que todo puerto publicado se ata a `127.0.0.1` y se comprueba con `docker compose config` antes de arrancar; si alguno quedara abierto a Internet, la instalación se cancela.
  - Si algo falla se deshace todo. Al reinstalar nunca se pisa la carpeta de una instalación anterior (puede tener tus datos, como las fotos de Immich).
- **MinIO** usa el fork comunitario `pgsty/minio`: MinIO dejó de publicar imágenes Docker oficiales.
- Cada app del catálogo puede mostrar avisos (RAM necesaria, primer usuario administrador…) en la ventana de instalación.

## 2.14.0 — 2026-12-02

- **Seguridad por sitio**: botón 🛡 en cada sitio web con tres protecciones que se aplican en Nginx:
  - **Límite de peticiones por IP** (por segundo, con ráfagas de hasta 4×; el exceso recibe 429). Frena bots y fuerza bruta.
  - **Bloqueo por país**: bloquear una lista de países o permitir solo unos. Usa el módulo `geoip2` de Nginx y la base gratuita de países de **DB-IP** (sin registro), que se instalan con un botón. La validación de Let's Encrypt (`/.well-known/`) y las IPs sin país (red local) nunca se bloquean.
  - **WAF básico**: bloquea escáneres conocidos (sqlmap, nikto, wpscan…), inyección SQL/XSS y rutas `../` típicas en la URL, y el acceso a `.env`, `.git` y copias `.sql`/`.bak`.
- Las reglas van en `/etc/nginx/txpl-security/<dominio>/` y el vhost las incluye con un comodín, así que no se pierde el SSL que añade certbot. Si `nginx -t` rechaza algo, se restauran los ficheros anteriores y la web sigue como estaba.
- Fail2Ban (listar y desbloquear IPs) sigue en **Logs → Fail2Ban**.

## 2.13.0 — 2026-12-02

- **Certificado wildcard** (`*.midominio.es`): en **SSL / HTTPS → Certificado wildcard** guardas la credencial de la API de tu DNS (**Cloudflare**: API token con permiso *Zone → DNS → Edit*; **IONOS**: API key `prefijo.secreto`) y pides un certificado para el dominio y todos sus subdominios. Let's Encrypt lo valida con el reto **DNS-01**: el panel crea el registro TXT `_acme-challenge` por la API, espera a que lo sirvan los DNS de la zona y lo borra al acabar. No hace falta abrir el puerto 80 ni que el dominio apunte al servidor.
- La credencial se comprueba contra la API antes de guardarla y se guarda cifrada (tabla `dns_api`). La **renovación automática** de certbot vuelve a usar el mismo mecanismo (`backend/scripts/dns01-hook.js`), sin intervención.
- **Usar en sitio**: instala el certificado wildcard en el vhost de un subdominio que ya exista en Sitios web (con redirección a HTTPS).
- **Renovar** ya no fuerza `--nginx`: certbot usa el método con el que se emitió cada certificado (necesario para los wildcard).

## 2.12.0 — 2026-12-02

- **Staging de sitios**: botón **🧪 Staging** en cada sitio (no proxy) que crea una copia de pruebas en otro dominio (o IP:puerto) con los mismos ficheros, tipo y versión de PHP. Opcionalmente **clona su base de datos** en una nueva con su propio usuario; en **WordPress** el `wp-config.php` del staging se ajusta solo (su base de datos y su dominio vía `WP_HOME`/`WP_SITEURL`). El vhost del staging lleva `X-Robots-Tag: noindex` para que los buscadores no lo indexen.
- **Publicar** el staging en producción: copia sus ficheros con un cambio instantáneo (`public.next` → `public`). Producción **conserva** su `wp-config.php`, su `.env` y sus subidas (`wp-content/uploads` se fusiona, gana producción). La base de datos de producción no se toca. **Deshacer publicación** vuelve a los ficheros de antes (y repetirlo la rehace).
- Arreglo: instalar desde el **Catálogo** una app con MySQL (WordPress, Ghost…) fallaba con `Cannot find module` (ruta de `require` equivocada). Las funciones de bases de datos pasan a `lib/databases/engine.js`, compartidas por la página Bases de datos, el catálogo y el staging.

## 2.11.0 — 2026-12-02

- **Más avisos del monitor** (Telegram/email):
  - **CPU o RAM altas de forma sostenida**: media ≥ 90 % en los últimos 30 min (un pico suelto no avisa). Van con la casilla «Recursos» (la del disco).
  - **App caída o reiniciándose en bucle**: una app que debería estar en marcha y PM2 no tiene online, o que se reinicia 3 o más veces en un minuto. Van con la casilla «Caídas».
  - **Web con muchos errores 5xx**: al menos 20 errores y un 20 % de las peticiones en la última muestra de 5 min de su `access.log`. También en «Caídas».
  - Todos avisan también cuando se recuperan, con el mismo anti-parpadeo de siempre.
- El Historial del Dashboard muestra los **errores 5xx por sitio** junto a las peticiones (columna `errors` en `site_requests`; los paneles instalados la añaden solos al arrancar).

## 2.10.4 — 2026-12-02

- Tests: los 293 pasan en local (con `@simplewebauthn/server` instalado; el de `system/exec` ya no falla en macOS, donde `/tmp` es `/private/tmp`).
- `package-lock.json` vuelve a estar sincronizado con la versión del panel (se había quedado en 2.5.0).

## 2.10.3 — 2026-12-01

- La wiki pasa a vivir solo en la pestaña **Wiki** de GitHub (https://github.com/tecxion/tecxpanel/wiki); se quita la carpeta `wiki/` del repositorio y los enlaces del README y del manual del panel apuntan allí.

## 2.10.2 — 2026-12-01

- **Manual de uso del panel** reescrito para la 2.10: nivel de cada apartado (básico / intermedio / avanzado), ruta recomendada para empezar, todas las novedades (versiones y vuelta atrás de apps, comprobación previa al SSL, historial de métricas, `.env` con historial, deshacer en cron, passkeys, aprobación por Telegram, IA/MCP) y problemas frecuentes. Quitada la sección de DNS (desactivada en la interfaz).
- **Wiki** en `wiki/` con guías para cualquier nivel y enlace desde el README.

## 2.10.1 — 2026-12-01

- Arreglo: el webhook de auto-despliegue instalaba las dependencias de las apps Python con `pip3` global (falla en Ubuntu/Debian recientes por PEP 668 y la app no las veía). Ahora usa la misma detección que el botón «Sincronizar y desplegar»: crea o reutiliza el `.venv` de la app e instala dentro.

## 2.10.0 — 2026-12-01

- **`.env` de apps con validación e historial**: al guardar se comprueba que cada línea sea `CLAVE=valor` (admite comentarios, `export`, comillas de varias líneas) y no se guarda si hay errores; las claves repetidas salen como aviso. Cada guardado deja la versión anterior en «Versiones anteriores» del editor, con «Ver» (la carga en el editor) y «Restaurar».
- **Cron con deshacer**: tarjeta «Historial de cambios» en Tareas programadas; cada crear, editar, pausar/activar o borrar se puede deshacer (una tarea borrada se recrea con su id y su log).
- Restaurar también guarda el estado actual, así que se puede deshacer lo deshecho. Historial cifrado en la tabla `config_history` (30 cambios por recurso); el del `.env` se borra al eliminar la app.

## 2.9.0 — 2026-12-01

- **Historial de métricas**: el panel guarda cada 5 min CPU, RAM y disco (30 días, tabla `metrics`) y cuenta las peticiones de cada sitio/app con dominio leyendo su `access.log` de Nginx (por hora, tabla `site_requests`; empieza a contar desde que arranca el panel). Tarjeta «Historial» en el panel principal con 24 h / 7 días / 30 días, medias y máximos y los sitios con más tráfico. Ruta `GET /api/system/metrics`.
- **Alerta de tendencia del disco**: si, al ritmo de los últimos 7 días, el disco se llena en menos de una semana, avisa por Telegram/email (va con el evento de disco de Notificaciones) y lo muestra en rojo en el panel.

## 2.8.0 — 2026-12-01

- **Versiones de apps y vuelta atrás instantánea**: antes de cada actualización desde Git (botón «Sincronizar y desplegar» o webhook) se copia la versión actual a `<base>/.txpl-releases/<app>/`. La app sigue sirviendo la versión vieja mientras se instala y compila; si algo falla se vuelve sola a la copia y no queda rota. En la ventana Git de la app, «Versiones anteriores» permite volver a cualquiera al instante (sin reinstalar ni compilar); la versión que se deja también se guarda y el `.env` se conserva. Se guardan las 4 últimas; un despliegue a la vez por app.

## 2.7.0 — 2026-12-01

- **Comprobación previa al SSL**: antes de llamar a Certbot (botón de SSL, sitios, catálogo, correo, Docker y phpMyAdmin/Adminer) se comprueba que el dominio y `www` resuelven a la IP del servidor, que no hay un AAAA ajeno (Let's Encrypt lo prefiere al A), que no pasa por el proxy de Cloudflare y que UFW permite el puerto 80. Si algo falla se explica qué corregir y no se pide el certificado, así no se gasta ninguno de los 5 intentos por hora de Let's Encrypt.

## 2.6.2 — 2026-12-01

- Vuelve la zona para **arrastrar y soltar el ZIP** (o hacer clic) al crear un sitio web o una app; se había perdido al rehacer el selector de origen del código.
- README actualizado con todas las novedades 2.1 → 2.6 (actualizador, passkeys, MCP, bot de Telegram, seguridad PHP) y un aviso sobre el límite de intentos de Let's Encrypt.

## 2.6.1 — 2026-11-14

- Arreglo: no se podía crear una passkey (el navegador fallaba al decodificar el id de usuario). Ahora se codifica como texto, que es como lo manda el servidor.

## 2.6.0 — 2026-11-14

- **Passkeys (WebAuthn)**: botón «Entrar con passkey» en el login (huella, Face ID, PIN o llave de seguridad) sin contraseña ni 2FA: la passkey ya cuenta como dos factores y no se puede phishear. Alta y baja desde Ajustes → Passkeys (piden la contraseña actual). Verificación de usuario obligatoria, retos de un solo uso (5 min) y contador anti-clonado. Requiere HTTPS; opcionalmente `TXPL_ORIGIN=https://tu-panel` en `.env` fija el dominio en vez de fiarse de la cabecera Host. Dependencia nueva: `@simplewebauthn/server` (la actualización la instala sola).

## 2.5.0 — 2026-11-14

- **Aprobar logins por Telegram**: con el interruptor activado en Ajustes, un login desde IP nueva o con «Recordar dispositivo» manda un mensaje con botones **Aprobar / Denegar** al chat de Telegram configurado; el navegador espera hasta 2 min. Los botones solo los acepta el chat autorizado y el navegador usa un secreto distinto del que viaja por Telegram. Si Telegram no responde al enviar, se deja entrar (queda en la auditoría).

## 2.4.0 — 2026-11-14

- **Recordar dispositivo**: casilla en el login («30 días»). Cookie `HttpOnly` + `SameSite=Strict` con secreto aleatorio que **rota en cada uso** (solo se guarda su SHA-256). Reusar una cookie ya rotada se trata como robo: se revocan todos los dispositivos y se avisa por Telegram/email.
- Ajustes → «Dispositivos recordados»: lista y revocación individual. Cambiar la contraseña o pulsar «Salir» los revoca.
- La sesión caducada (8 h) se renueva sola con la cookie, sin volver a pedir contraseña.

## 2.3.3 — 2026-11-14

- Arreglo: crear un token de control total con código 2FA ausente o incorrecto cerraba la sesión y dejaba la pantalla en blanco (el servidor devolvía 401). Ahora responde 403 y solo muestra el aviso.
- Arreglo: cerrar sesión sin haber abierto antes la Terminal ya no deja la pantalla en blanco.

## 2.3.2 — 2026-11-14

- Panel: botón **ⓘ** en la barra superior que abre una ventana con la guía del MCP (token, instalación por consola, ámbitos).
- README: sección MCP ampliada (ámbitos, interruptor, ejecución de comandos, URL propia, paso manual de nginx en paneles ya instalados).

## 2.3.1 — 2026-11-14

- MCP: `npm run setup` en `mcp/` registra el servidor en Claude Desktop o Claude Code por consola (con comprobación del token y copia de seguridad), sin editar JSON a mano. Instala el modo de solo lectura; las variables `TXPL_ENABLE_WRITE`/`TXPL_ENABLE_ADMIN` se añaden a mano.

## 2.3.0 — 2026-11-13

- **Ámbitos de token de API**: `read` (solo lectura), `write` «Lectura y acciones» (reiniciar app/contenedor, crear backup completo, renovar SSL; 30/90/365 días) y `admin` «Control total» (cualquier ruta `/api/*` salvo `/api/auth*`; caducidad 7 o 30 días). Los paneles ya instalados amplían solos el `CHECK` de `api_tokens` al arrancar.
- **Interruptor «Control total de IA»** en Ajustes (apagado por defecto, requiere contraseña): apagarlo neutraliza al instante los tokens `admin` (no deshace lo que ya hicieron: ante una sospecha, trátalo como un compromiso de root; ver `mcp/README.md`). Crear un token `admin` exige interruptor encendido, contraseña y código 2FA si está activo.
- **Auditoría**: toda petición no-GET con token de API queda como `apitoken.call`.
- **`POST /api/system/exec`** (solo tokens `admin`): `bash -lc` con límite de 1-110 s (60 por defecto); al agotarse se mata el grupo de procesos y se devuelven los últimos 64 KB de salida. El comando se audita antes de ejecutarse y corre con un entorno mínimo (sin los secretos del panel); la respuesta envía un espacio cada 10 s para que nginx no la corte a los 30 s.
- `POST /api/backups` con `kind: 'full'` y sin `resources` respalda todo.
- **MCP 0.2.0**: herramientas de acción (`reiniciar_app`, `reiniciar_contenedor`, `crear_backup`, `renovar_ssl`) con `TXPL_ENABLE_WRITE=1` y de control total (`ejecutar_comando`, `llamar_api`) con `TXPL_ENABLE_ADMIN=1`; sin variables solo las 13 de lectura. Guía y advertencias en `mcp/README.md`.

## 2.2.1 — 2026-11-13

- Arreglo: se sube la versión de los recursos del frontend (`ASSET_V` y `main.js?v=`) para que los navegadores recarguen `settings.js` y el botón «Crear token» funcione tras actualizar.

## 2.2.0 — 2026-11-13

- **Tokens de API** con permisos y caducidad (30/90/365 días): solo lectura, lista blanca de rutas (todo lo demás se deniega), gestión desde Ajustes → Tokens de API con la contraseña actual.
- **Servidor MCP de solo lectura para Claude** (13 herramientas, carpeta `mcp/`): corre en el ordenador del usuario, no en el VPS. Guía en `mcp/README.md`.
- Los tokens de API reciben las URLs de repositorio sin credenciales embebidas (webs y apps).

## 2.1.1 — 2026-10-26

- Terminal: las pestañas nuevas usan el número libre más bajo ("Terminal 1", "Terminal 2"…) en vez de seguir sumando.

## 2.1.0 — 2026-10-26

- Sitios y Apps: dos botones separados (**Nuevo sitio web** / **Nueva app**).
- Código por ZIP, archivos o carpeta sueltos, o GitHub (público o privado con token cifrado); webhook también para sitios.
- Sitios: modos HTML, PHP, React/Vue/Vite (build compilado) y Proxy a un puerto local.
- Nuevo actualizador: versión visible en Ajustes → Acerca de, botón **Actualizar** en segundo plano, `txpl update` descarga desde GitHub.
- `txpl-update.sh` por pasos que miran el estado real (PHP ya parcheado se omite), copia de BD consistente, comprobación de salud con rollback automático, modo `--check`.
- Aviso de notificaciones si hay PHP sin parchear.

## 2.0.0

- Reestructura modular del panel (backend por capas, frontend ES modules).
