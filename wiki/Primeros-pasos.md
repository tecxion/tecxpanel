# Primeros pasos: tu primera web con HTTPS 🟢

En esta guía publicas una web sencilla en tu dominio y le pones el candado de HTTPS. Tardarás unos 15 minutos (más lo que tarde el DNS).

**Antes de empezar:** tienes el panel instalado ([Instalación](Instalacion-y-actualizacion.md)) y un dominio comprado.

## 1. Apunta el dominio a tu servidor

En el panel de tu **registrador** (donde compraste el dominio), ve a la zona DNS y crea o edita:

| Tipo | Nombre | Valor |
|---|---|---|
| A | `@` | IP de tu VPS |
| A | `www` | IP de tu VPS |

Borra cualquier otro registro **A** o **AAAA** de `@` y `www` que apunte a otro sitio (por ejemplo, a la "página de aparcamiento" del registrador).

> Si usas **Cloudflare**, pon la nube en **gris** ("DNS only") al menos mientras emites el certificado.

## 2. Crea el sitio

1. En el panel entra en **Sitios y apps** y pulsa **Nuevo sitio web**.
2. Escribe el dominio (`midominio.es`).
3. Elige el tipo **HTML** (o **PHP** si tu web es PHP).
4. Si ya tienes la web, súbela: arrastra un **.zip** a la zona de subida, elige **archivos o carpeta**, o conecta un repositorio de **GitHub**. Si no, déjalo vacío; podrás subirla después desde **Archivos**.
5. Pulsa **Crear**.

El panel crea la carpeta `/var/www/midominio.es/public/` y la configuración de Nginx.

## 3. Comprueba que se ve

Abre `http://midominio.es`. Si sale tu web (o una página vacía), el DNS ya funciona. Si no, espera unos minutos a que propague.

## 4. Activa HTTPS

1. Ve a **SSL** y pulsa **Emitir certificado** para tu dominio (incluye `www`).
2. El panel comprueba primero que todo está bien (DNS, IPv6, Cloudflare, puerto 80). Si algo falla, te dice qué corregir **sin gastar intentos** de Let's Encrypt.
3. En un minuto tendrás `https://midominio.es` con candado. Se renueva solo.

## 5. Y ahora…

- ¿Quieres un WordPress? Usa el **[Catálogo](Catalogo-y-n8n.md)**: un clic.
- ¿Tienes una app en Node.js o Python? Mira **[Aplicaciones](Aplicaciones.md)**.
- Programa **[copias de seguridad](Copias-de-seguridad.md)** automáticas.
- Configura **[avisos en Telegram](Notificaciones-y-Telegram.md)**.
