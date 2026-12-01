# Sitios web 🟢

En **Sitios y apps → Nuevo sitio web** publicas una web en un dominio (o en `IP:puerto` si aún no tienes dominio). El panel crea la carpeta, configura Nginx, comprueba la configuración y la activa.

## Tipos de sitio

| Tipo | Úsalo para | Dónde van los ficheros |
|---|---|---|
| **HTML estático** | Webs hechas a mano, landings, plantillas HTML. | `/var/www/<dominio>/public/` |
| **PHP** | WordPress, Laravel, cualquier web PHP. Eliges la **versión de PHP** entre las instaladas; el panel marca las que no tienen el último parche de seguridad. | `/var/www/<dominio>/public/` |
| **React / Vue / Vite** | Webs que se "compilan" (`npm run build`). Se sirve el resultado y todas las rutas acaban en `index.html`. | `/var/www/<dominio>/public/` |
| **Proxy** | Publicar en tu dominio algo que ya escucha en un puerto del servidor (por ejemplo, un servicio en el 3000). | — |

> Para una **aplicación Node.js o Python** que tiene que estar encendida, usa **Nueva app** (ver [Aplicaciones](Aplicaciones.md)).

## Con dominio o sin dominio

- **Con dominio:** escribe `midominio.es`. Antes crea en tu DNS los registros **A** de `@` y `www` apuntando a la IP del servidor ([cómo](Dominios-y-SSL.md)).
- **Sin dominio (IP:Puerto):** marca esa opción y el panel asigna un puerto libre. Entrarás por `http://TU_IP:puerto`. Sin dominio **no hay HTTPS**.

## Cómo subir tu web

Al crear el sitio (o después) puedes elegir el **origen del código**:

1. **Archivo ZIP:** arrástralo a la zona de subida o haz clic para elegirlo. Se descomprime solo; si el ZIP trae una carpeta raíz, se "aplana".
2. **Archivos o carpeta:** sube ficheros sueltos o una carpeta entera tal cual.
3. **GitHub:** pega la URL del repositorio y la rama. Si es privado, añade un **token de acceso** (se guarda cifrado). El panel te da una **URL de webhook**: ponla en GitHub (*Settings → Webhooks*, tipo `application/json`) y cada `git push` actualizará la web sola.

También puedes subir o editar ficheros en cualquier momento desde **[Archivos](Archivos-terminal-y-logs.md)**.

## Después de crearlo

- Activa **HTTPS** en **SSL / HTTPS** ([guía](Dominios-y-SSL.md)).
- Cada sitio tiene sus propios **logs** (visitas y errores) en **Logs del sistema**.
- Si necesitas una base de datos (WordPress, por ejemplo), créala en **[Bases de datos](Bases-de-datos.md)**. Para WordPress es más fácil el **[Catálogo](Catalogo-y-n8n.md)**.

## Seguridad de las webs PHP 🟡

Los sitios PHP vienen protegidos por defecto:
- No se puede ejecutar PHP en carpetas de subidas (`uploads`) ni acceder a ficheros ocultos (`.env`, `.git`…).
- El panel detecta versiones de PHP-FPM vulnerables (fallo conocido como *php2shell*), las parchea y aplica una configuración endurecida. Si hay alguna sin parchear, te avisa en las notificaciones.
