# Conceptos básicos 🟢

Si nunca has tenido un servidor, esta página te da el vocabulario mínimo para usar el panel con confianza. No hace falta memorizarlo: vuelve aquí cuando lo necesites.

## El servidor (VPS)

Un **VPS** (servidor privado virtual) es un ordenador que alquilas en internet y que está encendido las 24 horas. Lo contratas a un proveedor (IONOS, Hetzner, OVH, DigitalOcean, Contabo…) y te da:

- Una **dirección IP pública**, por ejemplo `38.19.202.241`. Es la "dirección postal" de tu servidor.
- Un acceso de administrador (**root**).

TecXPaneL se instala en ese VPS y te deja manejarlo desde el navegador.

## El dominio

Un **dominio** es un nombre fácil de recordar, como `miweb.es`, que compras en un **registrador** (IONOS, Namecheap, Cloudflare, DonDominio…). Por sí solo no lleva a ningún sitio: hay que decirle a qué IP apuntar.

## El DNS

El **DNS** es la "agenda" de internet: traduce `miweb.es` a la IP de tu servidor. En el registrador creas **registros**:

| Registro | Para qué sirve | Ejemplo |
|---|---|---|
| **A** | Apunta un nombre a una IP (IPv4). | `@` → `38.19.202.241` |
| **AAAA** | Lo mismo con IPv6. | Solo si tu VPS tiene IPv6. |
| **CNAME** | Hace que un nombre sea alias de otro. | `blog` → `miweb.es` |
| **MX** | Indica qué servidor recibe el correo. | Ver [Correo](Correo.md). |
| **TXT** | Texto de verificación (SPF, DKIM…). | Ver [Correo](Correo.md). |

`@` significa "el dominio solo" (`miweb.es`) y `www` es `www.miweb.es`. Lo normal es crear un registro **A** para cada uno.

> Los cambios de DNS tardan en **propagarse**: normalmente minutos, a veces unas horas.

## HTTPS y el certificado SSL

**HTTPS** es la versión cifrada de una web (el candado del navegador). Para tenerlo hace falta un **certificado SSL**. TecXPaneL los pide gratis a **Let's Encrypt** y los renueva solo. Ver [Dominios y SSL](Dominios-y-SSL.md).

## Sitio web y aplicación: ¿cuál es la diferencia?

- Un **sitio web** son ficheros que se envían tal cual al navegador (HTML, imágenes) o que interpreta PHP (WordPress, por ejemplo). No hay un programa "encendido" propio.
- Una **aplicación** es un programa que está siempre en marcha (Node.js, Python…) y escucha en un **puerto**. El panel la mantiene viva con **PM2** y la publica en tu dominio con **Nginx**.

## Puerto

Un número (de 1 a 65535) que identifica un servicio dentro del servidor: la web usa el **80** (HTTP) y el **443** (HTTPS); tus apps usan puertos como el 3000. El **firewall** decide qué puertos se pueden alcanzar desde fuera.

## Las piezas que instala el panel

| Pieza | Qué hace |
|---|---|
| **Nginx** | El "portero": recibe las visitas y las manda a cada web o app. |
| **PM2** | Mantiene tus aplicaciones encendidas y las reinicia si se caen. |
| **Certbot** | Pide y renueva los certificados SSL. |
| **UFW** | El firewall: abre y cierra puertos. |
| **SQLite** | La pequeña base de datos donde el panel guarda su configuración. |

¿Te encuentras otra palabra rara? Mira el **[Glosario](Glosario.md)**.
