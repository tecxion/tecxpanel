# Seguridad de tu cuenta 🟢

Tu panel controla todo el servidor, así que protegerlo es lo más importante. Todo se configura en **Ajustes**.

## Lo mínimo recomendado (5 minutos)

1. Una **contraseña larga** y única (**Guardar contraseña**).
2. **2FA** o una **passkey**.
3. **Recuperación de acceso** configurada.
4. El panel bajo **HTTPS** con tu dominio (`sudo txpl panel:ssl panel.midominio.es`).

## Verificación en dos pasos (2FA)

Además de la contraseña, te pide un código de 6 cifras que genera una app (Google Authenticator, Authy, Microsoft Authenticator, 1Password…). Actívalo en **Ajustes**: escanea el código QR con la app y confirma con un código.

## Passkeys: entrar sin contraseña

Una **passkey** te deja entrar con tu **huella**, **Face ID**, el **PIN** del ordenador o una **llave de seguridad**. Es más segura que contraseña + 2FA (no se puede robar con una web falsa) y cuenta como los dos factores.

1. **Ajustes → Passkeys → Añadir passkey** (te pide la contraseña actual).
2. En la pantalla de inicio, pulsa **Entrar con passkey**.

Necesita que el panel esté en **HTTPS**.

## Recordar este dispositivo

Al entrar, marca **«Recordar dispositivo (30 días)»** y no tendrás que volver a escribir la contraseña en ese navegador. Es seguro: si alguien copiara esa "llave" y la usara después de ti, el panel lo detecta, **cierra todos los dispositivos** y te avisa.

En **Ajustes → Dispositivos recordados** ves la lista y puedes revocar cualquiera. Cambiar la contraseña o pulsar **Salir** también los revoca.

## Recuperar el acceso

En **Ajustes** configura un **email y una pregunta de seguridad** (**Guardar recuperación**) para recuperar el acceso si olvidas la contraseña. Si tienes acceso al servidor por SSH, también puedes usar `sudo txpl reset-password`.

## Protecciones automáticas

No tienes que hacer nada, ya vienen activas:
- **Bloqueo temporal** de IPs que fallan la contraseña muchas veces.
- **Sesiones que caducan** (8 horas por defecto).
- Contraseñas guardadas con **bcrypt** y secretos (claves, tokens, contraseñas de bases de datos) **cifrados** con AES-256-GCM.
- **Auditoría** de todo lo que se hace (en **Logs del sistema → Auditoría**).
- Avisos de **IP nueva** y de bloqueos por [Telegram o email](Notificaciones-y-Telegram.md), y opción de **aprobar cada inicio de sesión** desde el móvil.

## Tokens de API e IA 🔴

En **Ajustes → Tokens de API** puedes crear accesos para programas o para una IA. Ver [IA y MCP](IA-y-MCP.md).
