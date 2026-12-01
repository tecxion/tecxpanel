# Instalación y actualización 🟢

## Qué necesitas

- Un **VPS recién creado** con **Ubuntu** (22.04 o 24.04) o **Debian** (11 o 12). Con **1 GB de RAM** basta para el panel y unas cuantas webs; si vas a montar el correo o muchas apps, mejor 2-4 GB.
- Acceso como **root** (o un usuario con `sudo`) por SSH. Tu proveedor te da la IP y la contraseña o clave.
- Opcional, pero recomendable: un **dominio** para tus webs y para el propio panel.

> ⚠️ Instálalo en un servidor **limpio**. El instalador configura el firewall, Nginx y paquetes del sistema; en un servidor que ya tiene otras cosas podría chocar con ellas.

## Instalar paso a paso

1. **Conéctate al servidor** por SSH desde tu ordenador (en Windows puedes usar PowerShell o PuTTY):
   ```bash
   ssh root@TU_IP
   ```
2. **Lanza el instalador** (copia y pega la línea entera):
   ```bash
   git clone https://github.com/tecxion/tecxpanel.git && cd tecxpanel && sudo bash txpl-setup.sh
   ```
   Si te dice que `git` no existe, instálalo antes con `apt update && apt install -y git`.
3. **Espera** a que termine (unos minutos). Verás una barra de progreso. Instala Node.js, Nginx, PM2, el firewall (UFW) y Certbot, y genera credenciales seguras.
4. Al final te muestra la **dirección del panel** y el **usuario y contraseña** del administrador. **Apúntalos.**
5. Abre en tu navegador `http://TU_IP:8080` y entra.

> El instalador abre en el firewall los puertos **22** (SSH), **80** y **443** (webs) y **8080** (panel).

## Primer acceso: lo que conviene hacer

1. **Cambia la contraseña** en **Ajustes** por una tuya.
2. **Activa el 2FA** o crea una **passkey** (ver [Seguridad de la cuenta](Seguridad-de-la-cuenta.md)).
3. **Pon el panel bajo HTTPS** con tu propio dominio (por ejemplo `panel.midominio.com`):
   1. Crea en tu DNS un registro **A** `panel` → IP del servidor.
   2. En el servidor, ejecuta:
      ```bash
      sudo txpl panel:ssl panel.midominio.com
      ```
   Las passkeys y el bot de Telegram para aprobar inicios de sesión funcionan mejor con HTTPS.
4. Configura las **[notificaciones](Notificaciones-y-Telegram.md)** para enterarte si algo falla.

## Actualizar el panel

Cuando hay versión nueva, el panel lo avisa en **Ajustes → Acerca de**. Tienes dos formas:

- **Desde el panel:** pulsa **Actualizar**. Se hace en segundo plano; espera un minuto y recarga.
- **Desde la consola:**
  ```bash
  sudo txpl update
  ```
  Para ver qué cambiaría sin aplicar nada: `sudo txpl update:check`.

**¿Es seguro?** Sí. El actualizador:
- Hace antes una **copia de la base de datos** del panel.
- Va por pasos (archivos, dependencias, entornos Python, parche de PHP, Nginx) y se salta los que no hacen falta.
- Si algo falla o el panel no responde al terminar, **vuelve automáticamente a la versión anterior**.
- No toca la configuración de Nginx de tus webs.

## El fichero de configuración `.env` 🟡

La configuración principal vive en `/opt/txpl/.env` (solo lo puede leer root). Lo crea el instalador; normalmente no tienes que tocarlo.

| Variable | Para qué |
|---|---|
| `TXPL_PORT` | Puerto interno del panel (8585). Nginx lo publica en el 8080. |
| `JWT_SECRET` | Clave para firmar las sesiones. Mínimo 32 caracteres. **Nunca la compartas.** |
| `TXPL_TOKEN_TTL` | Cuánto dura una sesión (por defecto `8h`). |
| `ADMIN_USER` / `ADMIN_PASS` | Usuario y contraseña iniciales del administrador. |
| `PG_PASSWORD` | Contraseña de PostgreSQL, si lo usas. MySQL/MariaDB no la necesita. |
| `SSL_EMAIL` | Email para Let's Encrypt (avisos de caducidad). |
| `TXPL_ORIGIN` | (Opcional) URL pública del panel, para las passkeys. |

Tras cambiarlo, reinicia el panel con `sudo txpl restart`.

## ¿Has olvidado la contraseña?

En la consola del servidor:
```bash
sudo txpl reset-password
```

## Probarlo en tu ordenador (sin VPS) 🔴

Para desarrollar o curiosear en Windows, macOS o Linux:

1. Crea un `.env` en la carpeta del proyecto:
   ```env
   TXPL_PORT=8585
   JWT_SECRET=un_secreto_muy_largo_de_mas_de_32_caracteres_de_prueba
   ADMIN_USER=admin
   ADMIN_PASS=contraseñadeprueba
   TXPL_DIR=./
   FRONTEND_DIR=./frontend
   ```
2. `npm install` y `npm run dev`.
3. Abre `http://localhost:8585`.

Las funciones que dependen de Linux (terminal, firewall, servicios, Nginx) darán un error controlado; el resto de la interfaz funciona.
