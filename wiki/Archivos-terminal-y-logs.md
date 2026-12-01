# Archivos, terminal y logs 🟢

## Archivos

Un explorador de ficheros del servidor, como el de tu ordenador:

- **Navegar** por carpetas, **crear** carpetas y ficheros, **renombrar**, **borrar**.
- **Subir** arrastrando (con barra de progreso) y **descargar**.
- **Comprimir** y **descomprimir** ZIP y tar.gz.
- **Editar** ficheros de texto en el navegador. El guardado es seguro (no deja ficheros a medias) y avisa si el fichero es binario.
- **Vista previa** de HTML en un entorno aislado.

Tus webs están en `/var/www/<dominio>/public/` y tus apps en `/var/www/<nombre>/`.

> Cuidado: tienes acceso a ficheros del sistema. Si no sabes qué es un fichero, no lo borres.

## Terminal

Una terminal real del servidor dentro del navegador. Pulsa **Conectar** y úsala como si entraras por SSH: colores, autocompletado, `nano`, `vim`, `htop`… Puedes abrir **varias pestañas** (Terminal 1, Terminal 2…).

Útil para lo que aún no tiene botón en el panel. Ten en cuenta que los comandos se ejecutan con permisos de administrador.

## Logs del sistema

Un visor de registros en directo para saber qué pasa:

| Pestaña | Qué ves |
|---|---|
| **Nginx Access / Error** | Visitas y errores de todas las webs. |
| **Por sitio** | Visitas y errores de un dominio concreto. |
| **Sistema** | Registro general del servidor. |
| **Errores** | Solo los fallos. |
| **Auditoría** | Todo lo que se ha hecho en el panel: quién, desde qué IP y cuándo (inicios de sesión, cambios de firewall, sitios creados…). |
| **Seguridad** / **Fail2Ban** | Intentos de acceso sospechosos e IPs bloqueadas. |
| **Apps (PM2)** | Salida de tus aplicaciones. |

Puedes **filtrar** por texto, elegir cuántas líneas ver (de 50 a 2000), activar el **modo en vivo** (se actualiza cada 4 segundos) y **descargar** el log. Los avisos salen en amarillo y los errores en rojo.
