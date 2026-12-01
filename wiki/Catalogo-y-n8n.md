# Catálogo de aplicaciones y n8n 🟢

## Catálogo: aplicaciones en un clic

En **Catálogo apps** instalas aplicaciones conocidas sin configurar nada a mano:

| App | Para qué |
|---|---|
| **WordPress** | Webs y blogs. |
| **Ghost** | Blog y newsletter modernos. |
| **Nextcloud** | Tu propia "nube" de ficheros, calendario y contactos. |
| **Vaultwarden** | Gestor de contraseñas compatible con Bitwarden. |
| **Uptime Kuma** | Vigila tus webs y te avisa si se caen. |

Al instalar eliges:
- **Cómo se ejecuta**: en **Docker**, de forma **nativa** (PHP-FPM) o con **PM2**, según la app.
- **Dominio** (opcional) y si quieres **HTTPS** automático.
- La **base de datos** la crea el panel por ti.

Si algo falla a mitad, la instalación se deshace sola.

> Consejo: para vigilar que tu servidor está vivo, instala **Uptime Kuma en otro servidor**. Si el VPS entero se cae, nada dentro de él podrá avisarte.

## Workflows con n8n 🟡

**n8n** es una herramienta para automatizar tareas conectando servicios (como Zapier, pero tuya). Necesita **Docker** (se instala desde **Plugins**).

1. En **Workflows** pulsa **Instalar n8n**. Verás la descarga en directo. Se crea el contenedor `txpl-n8n` con sus datos guardados de forma persistente.
2. Pulsa **Abrir en n8n**, crea tu cuenta y genera una **API key** en *Settings → API*.
3. Pega la API key en el panel (se valida y se guarda cifrada).
4. Desde **Workflows** ves tus flujos, los **activas o desactivas**, revisas las **ejecuciones recientes** y abres el editor.

Los flujos se **editan** dentro de n8n; el panel sirve para controlarlos y vigilarlos. Para usar n8n con dominio y HTTPS, indica el dominio al instalar y emite el certificado en **SSL / HTTPS**.
