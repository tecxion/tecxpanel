# Correo electrónico 🟡

Con **Correo** tienes tu propio servidor de correo (`tu@midominio.es`) dentro del VPS, basado en **docker-mailserver** (Postfix, Dovecot, Rspamd y DKIM en un solo contenedor). Está pensado para quien nunca ha montado un correo: asistente por pasos y un diagnóstico que explica qué falta.

> **Requisitos:** Docker (desde **Plugins**) y unos **1 GB de RAM** libres para el correo.

> **Aviso honesto:** el correo propio es exigente. Si el proveedor bloquea el puerto 25, la IP está en listas negras o faltan registros DNS, lo que envíes puede rebotar o acabar en spam. El diagnóstico te dice qué corregir, y el **relay** soluciona el bloqueo del puerto 25.

## Puesta en marcha (asistente)

1. **Instalar:** descarga el servidor (verás el progreso), crea el contenedor y abre los puertos del correo (25, 465, 587, 143, 993).
2. **Nombre del servidor:** escribe `mail.midominio.es` y pulsa **Guardar y emitir TLS**. El panel pide el certificado.
   - Si el DNS todavía no apunta, queda como **«TLS pendiente»**: el correo funciona igualmente y basta con volver a guardar cuando propague.
3. **Buzones y alias:** crea cuentas (con contraseña) y alias (direcciones que reenvían a otra).
4. **DKIM y DNS:** genera el DKIM y abre **Ver registros DNS**. Con **📋 Copiar todo** te llevas los registros para pegarlos en tu registrador.

## Registros DNS que necesitas

| Tipo | Nombre | Valor | Para qué |
|---|---|---|---|
| **A** | `mail.midominio.es` | IP del VPS | Dónde está el servidor de correo. |
| **MX** | `midominio.es` | `mail.midominio.es` (prioridad 10) | Dónde se recibe el correo. |
| **TXT** (SPF) | `midominio.es` | `v=spf1 mx ~all` | Autoriza a tu servidor a enviar. |
| **TXT** (DKIM) | `mail._domainkey.midominio.es` | *(lo genera el panel)* | Firma tus correos. |
| **TXT** (DMARC) | `_dmarc.midominio.es` | `v=DMARC1; p=none; rua=mailto:postmaster@midominio.es` | Política anti-suplantación. |
| **PTR** (DNS inverso) | *(la IP)* | `mail.midominio.es` | **Se pide al proveedor del VPS**, no en tu DNS. |

> **Cloudflare:** el registro A de `mail` debe ir en **gris** (DNS only) y desactiva *Email Routing* si lo tienes.

## Diagnóstico de salud

El botón **🔍 Comprobar** revisa y explica en lenguaje llano, con la solución de cada caso: **puerto 25 saliente**, registro **A**, **PTR**, **MX**, **SPF**, **DKIM**, **DMARC** y **listas negras**.

## Si tu proveedor bloquea el puerto 25: relay SMTP

Muchos proveedores bloquean el envío directo por el puerto 25. La solución es enviar a través de otro servicio por el puerto 587. En **Envío por relay SMTP** elige **Brevo**, **SendGrid**, **Mailgun**, **Amazon SES** o **Gmail**, pon usuario y clave, y pulsa **Activar**. La clave se guarda cifrada.

## Usar el correo

- **✉️ Enviar prueba**: manda un correo de prueba. Usa como destino una dirección de **mail-tester.com** para ver tu nota de entrega (sobre 10).
- **Webmail (Roundcube):** instálalo desde **Correo**. Con un dominio (por ejemplo `webmail.midominio.es`, en gris en Cloudflare) funciona con HTTPS. Entras con el email completo y su contraseña.
- **En tu móvil u ordenador** (Thunderbird, Outlook, Gmail app…):
  - **Entrada (IMAP):** `mail.midominio.es`, puerto **993**, SSL/TLS.
  - **Salida (SMTP):** `mail.midominio.es`, puerto **587**, STARTTLS.
  - **Usuario:** el email completo.
