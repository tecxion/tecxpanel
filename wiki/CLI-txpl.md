# Comandos de consola `txpl` 🟡

Además del panel web, tienes la herramienta `txpl` en la consola del servidor (conéctate por SSH o usa la **Terminal** del panel). Casi todos necesitan `sudo`.

## El panel

| Comando | Qué hace |
|---|---|
| `txpl status` | Estado del panel, servicios y consumo. |
| `txpl start` / `txpl stop` | Arranca o para el panel. |
| `txpl restart` | Reinicia el panel sin cortar el servicio. |
| `txpl logs` | Registro del panel en directo. |
| `txpl update` | Descarga e instala la última versión (vuelve atrás sola si falla). |
| `txpl update:check` | Muestra qué cambiaría la actualización, sin aplicarla. |
| `txpl reset-password` | Restablece la contraseña de un usuario del panel. |
| `txpl panel:ssl <dominio>` | Pone el panel en tu dominio con HTTPS. |

## Webs, apps y bases de datos

| Comando | Qué hace |
|---|---|
| `txpl sites` | Lista los sitios web. |
| `txpl site:add` | Crea un sitio (te pregunta los datos). |
| `txpl site:ssl` | Instala SSL en un sitio. |
| `txpl apps` | Lista las aplicaciones. |
| `txpl app:start <id>` / `txpl app:stop <id>` | Arranca o para una app. |
| `txpl app:logs <id>` | Logs de una app. |
| `txpl dbs` | Lista las bases de datos. |
| `txpl db:add` | Crea una base de datos. |

## Servidor y copias

| Comando | Qué hace |
|---|---|
| `txpl stats` | CPU, RAM y disco en directo (Ctrl+C para salir). |
| `txpl info` | Información del sistema. |
| `txpl firewall` | Reglas del firewall. |
| `txpl backup` | Hace una copia de seguridad ahora. |
| `txpl backup:cron` | Programa una copia diaria a las 03:00. |
| `txpl backup:list` | Lista las copias. |

`txpl help` muestra la lista completa.
