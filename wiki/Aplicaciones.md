# Aplicaciones (Node.js, Python, React, TypeScript) 🟡

Una **aplicación** es un programa que tiene que estar siempre encendido: una API, un servidor web en Node.js, un bot de Telegram en Python… El panel la instala, la arranca, la mantiene viva con **PM2** y la publica en tu dominio.

## Crear una app: el asistente de despliegue

En **Sitios y apps → Nueva app**:

1. Pon un **nombre** (letras, números, `-` y `_`), un **dominio** (opcional) y el **origen del código**:
   - **ZIP / tar.gz**: arrástralo a la zona de subida.
   - **Archivos o carpeta**.
   - **Git**: URL y rama (repos privados con token cifrado).
2. Pulsa **Desplegar**. Verás en una consola, en directo, cómo el panel:
   1. Extrae el código y **detecta** qué es (Node, React, Python…).
   2. Comprueba que el servidor tiene lo necesario (Node, npm, Python…).
   3. **Instala** las dependencias.
   4. **Compila** si hace falta (`npm run build`).
   5. **Arranca** la app con PM2 (o, si es una web estática como React/Vite, la sirve Nginx directamente).
   6. Abre el puerto y crea el **proxy** de Nginx si hay dominio.
3. Si algo falla, se para con un mensaje claro y **deshace** lo aplicado (proceso y proxy).

Cuando termina, la app aparece en la lista con su enlace (dominio o `IP:puerto`). Después, activa **HTTPS** en **SSL / HTTPS**.

## Qué detecta según la tecnología

| Tecnología | Qué hace el panel |
|---|---|
| **Node.js** | Detecta `npm`, `yarn` o `pnpm`; instala incluidas las dependencias de desarrollo (necesarias para compilar); arranca con `npm start` o el fichero principal. |
| **TypeScript** | Instala, compila y arranca el resultado. |
| **React / Vue / Vite** | Compila y sirve la carpeta generada por Nginx (sin proceso). |
| **Next.js** | Compila y arranca. Te avisa si intentas arrancar sin compilar. |
| **Python** | Crea un entorno aislado **`.venv`** para cada app. Distingue **servicio web** (Flask, FastAPI… con puerto y proxy) de **worker o bot** (sin puerto; eliges el `.py` de arranque). |

El **comando de arranque** se puede editar desde el botón de editar de la app. Si usas Git, tu comando se respeta en cada despliegue.

## Botones de cada app

- **Iniciar / Parar / Reiniciar** y **ver logs**.
- **Consola**: ejecuta comandos dentro de la carpeta de la app.
- **🚀 Redesplegar**: reinstala, recompila y reinicia con el código que ya está en el servidor. Útil tras cambiar ficheros o el `.env`.
- **Editar**: comando de arranque, puerto, dominio, modo web/worker.
- **.env**: editor de variables de entorno (ver abajo).
- **Git / Webhook** (solo apps con Git): URL del webhook, botón **Sincronizar y desplegar** y **versiones anteriores**.

## Actualizar desde Git sin miedo (versiones y vuelta atrás) — 2.8

Cada vez que la app se actualiza desde Git (con el botón **Sincronizar y desplegar** o con un `git push` vía webhook):

1. El panel **guarda una copia** de la versión actual.
2. Trae el código nuevo, instala y compila. Mientras tanto **la versión antigua sigue funcionando**.
3. Solo si todo va bien, reinicia la app con la versión nueva (un corte de 1-2 segundos).
4. **Si algo falla, vuelve sola a la copia**: la app queda como estaba.

En la ventana **Git / Webhook**, la sección **Versiones anteriores** lista las últimas copias con su fecha y commit. **Volver a esta** cambia de versión **al instante**, sin reinstalar ni compilar. La versión que dejas también se guarda, así que puedes deshacerlo. Tu `.env` actual se conserva.

> Se guardan las **4 últimas** versiones (cada una ocupa lo mismo que la app, `node_modules` incluido). Si tu app guarda datos en su propia carpeta (una base SQLite, subidas…), al volver atrás esos ficheros vuelven también a como estaban; no se pierden, quedan en la versión «descartada».

## Variables de entorno (`.env`) con historial — 2.10

El botón **.env** abre un editor del fichero `.env` de la app (se guarda con permisos `600`, solo legible por su dueño).

- **Validación al guardar:** cada línea debe ser `CLAVE=valor`. Se admiten comentarios (`#`), `export CLAVE=…`, espacios junto al `=` y valores entre comillas de varias líneas. Si hay errores, **no se guarda** y te dice en qué línea. Si una clave está repetida, se guarda y te avisa (vale la última).
- **Versiones anteriores:** cada guardado conserva la versión anterior (cifrada, las 30 últimas). **Ver** la carga en el editor para revisarla; **Restaurar** la aplica. Restaurar también guarda la actual, así que se puede deshacer.
- Después de cambiar el `.env`, **reinicia** la app para que lo lea.

## Problemas típicos

- **La app no arranca:** abre sus **logs**. Lo más habitual es un comando de arranque incorrecto o una variable que falta en el `.env`.
- **"Faltan las dependencias":** pulsa **Redesplegar**.
- **El dominio da error 502:** la app no está escuchando en el puerto configurado. Revisa que use la variable `PORT` o el puerto que aparece en la ficha.

Más en [Solución de problemas](Solucion-de-problemas.md).
