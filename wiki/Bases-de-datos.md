# Bases de datos 🟢

Muchas webs y apps guardan su información en una **base de datos**. En **Bases de datos** creas una en segundos.

## Crear una base de datos

1. Elige el motor: **MySQL/MariaDB** (lo usan WordPress y la mayoría de webs PHP) o **PostgreSQL** (habitual en apps modernas).
2. Escribe el **nombre**. El usuario puede generarse solo.
3. El panel crea la base de datos, el usuario y una **contraseña segura**, que se guarda **cifrada**.

En la lista, cada base de datos tiene botones para:
- **Ver la contraseña** (icono del ojo) y copiarla.
- **Cambiar la contraseña** (escribes una o se genera una aleatoria de 24 caracteres, que se copia al portapapeles).
- **Probar la conexión**.
- **Descargar** una copia (volcado) y **restaurar** desde un fichero.

Para conectarte desde tu web o app usa:
- **Servidor (host):** `localhost`
- **Puerto:** `3306` (MySQL) o `5432` (PostgreSQL)
- **Base de datos, usuario y contraseña:** los que te muestra el panel.

> Si los motores no están instalados, el instalador del panel puede añadirlos, o instálalos desde la terminal.

## Gestionarlas con una interfaz web

Desde **Plugins** puedes instalar:
- **phpMyAdmin** (MySQL/MariaDB), en el puerto **8081**.
- **Adminer** (MySQL y PostgreSQL), en el puerto **8082**.

Desde **Bases de datos** puedes darles un **dominio con HTTPS** o activar HTTPS en su puerto.

## Copias de seguridad

Las bases de datos se incluyen en las **[copias de seguridad](Copias-de-seguridad.md)**, y puedes restaurar una sola sin tocar el resto.
