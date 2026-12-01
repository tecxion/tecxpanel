# Solución de problemas 🟢

## No puedo entrar al panel

- **¿La dirección es correcta?** Sin dominio es `http://TU_IP:8080` (con el `:8080`).
- **¿El panel está encendido?** En el servidor: `sudo txpl status`. Si está parado: `sudo txpl start`.
- **¿He olvidado la contraseña?** `sudo txpl reset-password`.
- **"Demasiados intentos":** tu IP está bloqueada temporalmente por fallar la contraseña. Espera unos minutos.
- **¿Perdí el móvil del 2FA?** Usa la recuperación configurada en Ajustes o, desde el servidor, `sudo txpl reset-password`.

## Mi dominio no muestra mi web

1. Comprueba el DNS: `dig +short midominio.es` debe dar la IP de tu VPS. Si no, revisa los registros A y espera a que propague.
2. ¿Hay un registro **AAAA** viejo? Bórralo.
3. ¿Creaste el sitio con ese dominio exacto (con o sin `www`)?
4. Mira **Logs del sistema → Nginx Error**.

## El certificado SSL falla

- Lee el mensaje de la comprobación previa: te dice qué corregir (DNS, AAAA, Cloudflare o puerto 80).
- `too many failed authorizations`: Let's Encrypt te ha bloqueado una hora. Espera, corrige y vuelve a intentarlo. Más en [Dominios y SSL](Dominios-y-SSL.md).

## Mi web da "502 Bad Gateway"

Nginx no consigue hablar con tu app.
- ¿La app está **en marcha**? Mírala en **Sitios y apps** y abre sus **logs**.
- ¿Escucha en el **puerto** que tiene configurado? La app debe usar la variable `PORT` o ese puerto.
- Prueba **Redesplegar**.

## Una actualización desde Git ha roto mi app

Abre **Git / Webhook → Versiones anteriores** y pulsa **Volver a esta** en la versión buena. Es instantáneo. Ver [Aplicaciones](Aplicaciones.md).

## He estropeado el `.env` o una tarea programada

- `.env`: en el editor, **Versiones anteriores → Restaurar**.
- Cron: **Tareas programadas → Historial de cambios → Deshacer**.

## El disco está lleno

- En el **panel principal**, la tarjeta **Historial** muestra cómo ha crecido.
- Revisa copias de seguridad antiguas (baja la retención o envíalas a un destino remoto), logs grandes en `/var/log` e imágenes de Docker sin usar.
- Cada app con Git guarda hasta 4 versiones en `/var/www/.txpl-releases/`.

## No me llegan las notificaciones

- **Telegram:** ¿pulsaste **Iniciar** en tu bot antes de **Detectar chat**? Prueba **Enviar prueba**.
- **Email:** revisa host, puerto y la casilla SSL/TLS; en Gmail usa una contraseña de aplicación.

## Mis correos van a spam o no salen

Pulsa **🔍 Comprobar** en **Correo**. Lo más habitual: falta el **PTR** (se pide al proveedor del VPS), falta DKIM/DMARC, o el proveedor **bloquea el puerto 25** (usa el **relay SMTP**). Ver [Correo](Correo.md).

## La actualización del panel falló

El actualizador vuelve solo a la versión anterior. Para ver qué pasó: `sudo txpl update:check` y `sudo txpl logs`. Si el problema sigue, abre un [issue](https://github.com/tecxion/tecxpanel/issues) con el mensaje de error.

## ¿Sigues atascado?

Abre un [issue en GitHub](https://github.com/tecxion/tecxpanel/issues) explicando qué hiciste, qué esperabas y qué pasó (con capturas o el texto del error; **nunca** pegues contraseñas ni tokens).
