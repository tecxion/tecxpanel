# Copias de seguridad 🟢

Una copia de seguridad te salva si borras algo por error, una actualización sale mal o el servidor se estropea. En **Copias de seguridad** lo haces todo sin comandos.

## Qué se puede copiar

Todo junto o cada cosa por separado:
- **Bases de datos** MySQL y PostgreSQL.
- **Sitios web** (`/var/www`) con su configuración.
- **Aplicaciones** (código, `.env` y su configuración de PM2).
- **Configuración del panel** (su base de datos y su `.env`).

## Hacer una copia

Pulsa **Crear backup ahora** para una copia completa, o respalda un recurso concreto. Cada copia es un fichero `.tar.gz` que puedes **descargar**.

## Programar copias automáticas

En la programación eliges **diaria o semanal**, la **hora** y cuántas copias **conservar** (las más antiguas se borran solas). Pulsa **Guardar programación**.

## Restaurar

Elige una copia y restaura **todo** o **solo una pieza** (por ejemplo, una base de datos). Antes de sobrescribir nada, el panel hace una **copia de seguridad de lo que vas a reemplazar**, por si te equivocas de copia.

## Guardar copias fuera del servidor (recomendado) 🟡

Si el servidor se pierde, las copias que están dentro se pierden con él. En **Destino remoto** puedes enviarlas a:

- Almacenamiento **compatible con S3**: Amazon S3, Backblaze B2, Wasabi, MinIO, DigitalOcean Spaces…
- Un servidor **SFTP**.

Pasos: instala **rclone** desde **Plugins**, elige el tipo, rellena las credenciales, pulsa **Probar** y **Guardar**. Activa:
- **Subida automática**, para enviar cada copia nueva.
- **Cifrado**, para que viajen y se guarden cifradas con una contraseña tuya.

> ⚠️ Si activas el cifrado, **guarda esa contraseña fuera del servidor** (en tu gestor de contraseñas). Sin ella no podrás abrir las copias si pierdes el VPS.

> ⚠️ Las copias **locales** incluyen el `.env` del panel y los volcados de tus bases de datos **sin cifrar**. Trátalas como información sensible.
