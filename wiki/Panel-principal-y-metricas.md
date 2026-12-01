# El panel principal y las métricas 🟢

La pantalla de inicio te dice de un vistazo cómo está tu servidor.

## En tiempo real

- **CPU, RAM, disco y red**, con gráficas que se actualizan cada 2 segundos.
- **Servicios del sistema** (Nginx, MySQL, PostgreSQL, Redis, SSH): ves si están en marcha y puedes arrancarlos, pararlos o reiniciarlos.
- **Procesos que más consumen**, con su CPU y memoria.
- **Información del sistema**: nombre del servidor, sistema operativo, IP pública, tiempo encendido y versiones de Node.js, Nginx, PHP y Docker.

## Historial (desde la versión 2.9)

La tarjeta **Historial** guarda una muestra cada 5 minutos y la conserva **30 días**. Elige **24 h**, **7 días** o **30 días** para ver:

- Una gráfica con **CPU**, **RAM** y **disco**, con la media y el máximo de cada uno.
- Las **peticiones por sitio**: qué webs y apps reciben más visitas. Se cuentan desde los logs de Nginx de cada dominio.
- Una **previsión del disco**: si el disco crece, te dice cuántos días faltan para que se llene. Si son menos de 7, sale en rojo y, si tienes las [notificaciones](Notificaciones-y-Telegram.md) activadas, te llega un aviso.

> Tras instalar o actualizar, las gráficas tardan en llenarse. La previsión necesita al menos 12 horas de datos.

## Atajos útiles

- **Ctrl + K** (o **Cmd + K** en Mac): buscador global. Escribe "ssl", "backup", el nombre de una web… y salta directamente.
- **Tema claro/oscuro**: en **Ajustes** (o automático, según tu sistema).
- El panel funciona bien en **móvil y tablet**: el menú lateral se abre con el botón de arriba a la izquierda.
