# Tareas programadas (cron) 🟡

Una **tarea programada** es un comando que el servidor ejecuta solo cada cierto tiempo: limpiar temporales, lanzar un script cada noche, avisar a una URL cada hora… En **Tareas programadas** las gestionas sin editar el *crontab* a mano.

## Crear una tarea

1. Escribe un **nombre** y el **comando** (una sola línea).
2. Elige la **frecuencia**: cada minuto, cada hora, cada día, cada semana, cada mes, o **Avanzado (Cron)** para escribir los cinco campos.
3. Guarda. La tarea queda **activa**.

En modo avanzado, los campos son (con sus rangos): **minuto** `0-59`, **hora** `0-23`, **día del mes** `1-31`, **mes** `1-12` y **día de la semana** `0-7` (0 y 7 son domingo). Se aceptan `*`, listas (`1,15`), rangos (`1-5`) y pasos (`*/10`). El panel comprueba que sean válidos.

Ejemplos:
| Quieres… | Minuto | Hora | Día mes | Mes | Día semana |
|---|---|---|---|---|---|
| Todos los días a las 03:30 | `30` | `3` | `*` | `*` | `*` |
| Cada 10 minutos | `*/10` | `*` | `*` | `*` | `*` |
| Lunes a viernes a las 9:00 | `0` | `9` | `*` | `*` | `1-5` |

## Gestionar tareas

- **Activar / pausar** sin borrarla.
- **Editar** y **borrar**.
- **Ejecutar ahora**: la lanza al momento y ves la salida en directo (máximo 10 minutos y 64 KB de salida).
- **Ver log**: lo que imprimió en sus ejecuciones (`/var/log/txpl/cron/<id>.log`).

Una misma tarea **nunca se ejecuta dos veces a la vez**: si aún está corriendo, la siguiente ejecución se salta.

## Deshacer cambios (2.10)

La tarjeta **Historial de cambios** registra cada vez que **creas, editas, pausas/activas o borras** una tarea. Pulsa **Deshacer** en cualquier cambio y la tarea vuelve a como estaba justo antes:
- ¿Borraste una tarea? Deshacer la **recrea** con su mismo número y su log.
- ¿La creaste por error? Deshacer la **borra**.
- Deshacer también queda en el historial, así que puedes **rehacer**.

El historial se guarda **cifrado** (los comandos pueden llevar contraseñas) y conserva los 30 últimos cambios de cada tarea.

> El panel solo toca **sus propias tareas**. Las líneas que añadiste a mano al crontab o las de las copias de seguridad se respetan y no aparecen aquí.
