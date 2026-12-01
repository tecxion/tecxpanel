# Firewall y plugins 🟡

## Firewall (UFW)

El **firewall** decide qué puertos del servidor se pueden alcanzar desde internet. En **Firewall UFW**:

- **Activar / Desactivar / Recargar** el firewall.
- Ver las **reglas** y crear una **Nueva regla**: puerto o rango, protocolo (TCP/UDP) y acción:
  - **ALLOW**: permitir.
  - **DENY**: bloquear sin responder.
  - **REJECT**: bloquear avisando.
  - **LIMIT**: permitir, pero bloquear a quien abra demasiadas conexiones seguidas (ideal para SSH).
- Cambiar la **política por defecto** de entrada y salida.

Cada cambio queda en la **auditoría**.

> ⚠️ **No cierres el puerto 22 (SSH)** ni el **8080** (el panel) o te quedarás fuera. Las webs necesitan el **80** y el **443**. El panel abre por ti los puertos que necesitan tus apps, el correo y las herramientas.

## Plugins

Instala con un clic programas que el servidor puede necesitar:

| Plugin | Para qué |
|---|---|
| **Docker** | Contenedores, catálogo, n8n y correo. |
| **phpMyAdmin** | Gestionar MySQL/MariaDB desde el navegador (puerto 8081). |
| **Adminer** | Gestionar MySQL y PostgreSQL (puerto 8082). |
| **Redis** | Caché en memoria para apps. |
| **Fail2Ban** | Bloquea IPs que intentan adivinar contraseñas (SSH, etc.). Muy recomendable. |
| **Composer** | Dependencias de proyectos PHP (Laravel…). |
| **Certbot** | Certificados SSL (ya viene con el instalador). |
| **rclone** | Enviar copias de seguridad a S3/SFTP. |

La instalación se ve en directo y no pide nada por consola.
