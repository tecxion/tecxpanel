# Dominios y SSL (HTTPS) 🟢

## 1. Apuntar un dominio al servidor

En el panel de tu registrador (IONOS, Namecheap, Cloudflare…), zona DNS:

| Tipo | Nombre | Valor |
|---|---|---|
| A | `@` | IP del VPS |
| A | `www` | IP del VPS |

- **Elimina** otros registros A/AAAA de `@` y `www` que apunten a otro sitio.
- Si tu registrador añadió un **AAAA** (IPv6) por defecto y tu VPS no lo usa, **bórralo**: Let's Encrypt prueba primero por IPv6 y fallaría.
- Para un subdominio (por ejemplo `app.midominio.es`), crea un A con nombre `app`.

Comprueba que ya apunta (desde tu ordenador o el servidor):
```bash
dig +short midominio.es
```
Debe devolver la IP de tu VPS.

## 2. Emitir el certificado

En **SSL / HTTPS → Emitir certificado nuevo**, escribe el dominio y pulsa **Emitir**. El panel:

1. **Comprueba antes** (desde la 2.7) que:
   - el dominio y `www` apuntan a la IP del servidor,
   - no hay un registro **AAAA** que lleve a otro sitio,
   - no pasa por el **proxy de Cloudflare** (nube naranja),
   - el **puerto 80** está abierto en el firewall.
   
   Si algo falla, te explica qué corregir y **no pide el certificado**, así no gastas intentos.
2. Pide el certificado a Let's Encrypt, lo instala en Nginx y fuerza la redirección a HTTPS.

Los certificados **se renuevan solos** antes de caducar. En **SSL / HTTPS** ves todos, con los días que les quedan, y puedes **renovar** o **eliminar** cualquiera. Si activas las [notificaciones](Notificaciones-y-Telegram.md), te avisan cuando quedan 15, 7 y 1 día.

## 3. Si Let's Encrypt te bloquea

El error `too many failed authorizations` significa que hubo **5 intentos fallidos en una hora**. Let's Encrypt te bloquea durante esa hora.

1. Espera a la hora que indica el mensaje.
2. Corrige la causa (casi siempre DNS, un AAAA ajeno, Cloudflare o el puerto 80).
3. Si quieres probar sin gastar intentos, en el servidor:
   ```bash
   certbot certonly --nginx -d midominio.es -d www.midominio.es --dry-run
   ```

## Cloudflare 🟡

- Para **emitir** el certificado, pon los registros en **gris** ("DNS only").
- Después puedes activar la nube naranja si quieres; en Cloudflare usa el modo SSL **Full (strict)**.
- El correo **siempre** en gris (ver [Correo](Correo.md)).

## HTTPS para el propio panel

```bash
sudo txpl panel:ssl panel.midominio.es
```
(Antes, crea el registro A `panel` → IP del VPS.)
