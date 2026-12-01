# Notificaciones y bot de Telegram 🟢

El panel te avisa en el móvil o por email cuando algo va mal, sin que tengas que estar mirándolo. Se configura en **Ajustes → Notificaciones**.

## Qué te avisa

- **Disco** por encima del umbral que elijas (por defecto 90 %).
- **Disco que se llenará pronto**: si, al ritmo de la última semana, se llenará en menos de 7 días (desde la 2.9).
- **Servicio caído** (Nginx, MySQL, PostgreSQL, Redis, SSH) o **contenedor** del panel parado, y cuando **se recupera**. Hay protección anti-"parpadeo": no te llena de avisos si algo se cae y levanta en segundos.
- **Certificados SSL** a punto de caducar (15, 7 y 1 día).
- **PHP sin parchear**.
- **Seguridad**: IP bloqueada por intentos de contraseña, inicio de sesión desde una IP nueva.

> Si el servidor entero se apaga, nada dentro de él puede avisarte. Para eso usa un monitor **externo** (UptimeRobot, o Uptime Kuma en otro servidor).

## Configurar Telegram (recomendado)

No necesitas instalar nada: el panel habla directamente con Telegram.

1. En Telegram busca **@BotFather**, envía `/newbot` y sigue los pasos (un nombre y un usuario que acabe en `bot`). Te dará un **token** como `123456789:AAH…`.
2. Abre tu bot nuevo y pulsa **Iniciar** (`/start`). Telegram no deja que un bot te escriba si no le hablas primero.
3. En **Ajustes → Notificaciones**, activa Telegram, pega el token y pulsa **Detectar chat**: tu *Chat ID* se rellena solo.
4. Elige qué avisos quieres, pulsa **Guardar notificaciones** y luego **Enviar prueba**.

### El bot también responde

Escríbele `/start` o `/menu` y te muestra botones para consultar: **Resumen**, **Servicios**, **Recursos**, **Docker**, **SSL**, **Conexiones** y **Errores**. Es de solo lectura: no puede reiniciar ni borrar nada. Solo responde a tu chat; ignora a cualquier otro.

### Aprobar inicios de sesión desde el móvil

Con el interruptor activado en **Ajustes**, cuando alguien entra desde una **IP nueva** o con «Recordar dispositivo», te llega un mensaje con **Aprobar** / **Denegar**. El navegador espera hasta 2 minutos tu respuesta. Si Telegram no responde, se permite el acceso y queda registrado.

## Configurar email (SMTP)

Rellena **Host**, **Puerto**, **Email remitente** y **Email destinatario** (y usuario/contraseña si el servidor los pide).

| Puerto | Casilla «SSL/TLS directo» |
|---|---|
| `587` | Desmarcada (STARTTLS, el más compatible) |
| `465` | Marcada |

Ejemplos:
- **Gmail:** `smtp.gmail.com`, puerto `587`, casilla desmarcada. La contraseña es una **contraseña de aplicación** (Cuenta de Google → Seguridad → Verificación en 2 pasos → Contraseñas de aplicaciones).
- **Outlook / Microsoft 365:** `smtp.office365.com`, puerto `587`, casilla desmarcada.
- **Hostinger:** `smtp.hostinger.com`, puerto `465`, casilla marcada.

Si sale *"Config SMTP incompleta o no válida"*, revisa que estén los cuatro campos y que los emails tengan el formato `usuario@dominio.com`.
