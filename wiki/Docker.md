# Docker 🟡

**Docker** ejecuta aplicaciones dentro de "contenedores": cajas aisladas que traen todo lo que necesitan. El panel lo gestiona sin que tengas que usar la consola. Si no lo tienes, instálalo desde **Plugins** con un clic.

## Qué puedes hacer

- **Ver tus contenedores** con su estado y puertos; **arrancar, parar, reiniciar y eliminar**.
- **Ver los logs** en directo.
- **Detalles**: salud, CPU, memoria, red, disco, carpetas montadas y redes, actualizados mientras la ventana está abierta.
- **Crear un contenedor**:
  - desde una **imagen** del registro (por ejemplo `nginx:1.27`), o
  - **compilando un Dockerfile** (ves la compilación en directo), o
  - con una **plantilla** (Node.js, Python, PHP, estático).
  
  Defines **puertos**, **variables de entorno**, **volúmenes** (carpetas que conservan los datos al reiniciar) y, si quieres, un **dominio con HTTPS**.
- **Desplegar desde GitHub** (público o privado; el token se guarda cifrado). El botón **Actualizar desde Git** trae los últimos cambios y reconstruye el contenedor sin pedirte credenciales.
- **Desplegar desde un ZIP** con tu código.
- **Editor de docker-compose y Dockerfile** para desplegar con un clic.

## Guía: desplegar tu app desde un ZIP

1. Comprime en `.zip` tu código, el `Dockerfile` y el fichero de dependencias (`requirements.txt`, `package.json`…). **No metas** `.env`, `venv/`, `node_modules/` ni datos.
2. **Docker → Nuevo contenedor → Subir ZIP**.
3. Rellena: **nombre**, **plantilla** `dockerfile` (para usar el tuyo), **puertos** (solo si la app sirve web), **volúmenes** (si guarda datos, por ejemplo `mi-app-data → /app/data`) y **variables de entorno** (una por línea, `CLAVE=valor`).
4. Pulsa **Crear** y mira la compilación. Si falla, verás el error exacto de Docker.

Para actualizarla, sube otro ZIP con el **mismo nombre**: se reconstruye y conserva volúmenes y variables.

### Errores típicos

1. El fichero debe llamarse **`Dockerfile`** con D mayúscula.
2. El **`docker-compose.yml` del ZIP se ignora**: puertos, volúmenes y variables se configuran en el formulario.
3. **No copies el `.env`** en el Dockerfile: las variables van en el formulario.
4. En Debian 12, usa `signed-by` en lugar de `apt-key` en tu Dockerfile.

> El código de un repositorio o ZIP **se ejecuta en tu servidor**. Despliega solo código en el que confíes.
