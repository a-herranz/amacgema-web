# 3. Guía de seguridad

## Qué protegemos

1. **A las personas que nos leen.** Muchas acaban de recibir un diagnóstico.
   Lo que busquen, lo que escriban o lo que guarden en su navegador es
   privado.
2. **La web tal como está publicada.** Que nadie la cambie sin que se sepa
   quién, cuándo y por qué.
3. **La confianza.** Un fallo de privacidad en una web de salud hace más daño
   que en cualquier otra.

## Por qué la web es segura por diseño

Es una web estática (guía 2): no hay servidor propio, base de datos,
formularios que envíen datos, inicio de sesión ni administrador. Casi todo
lo que suele fallar en una web, aquí no existe. **Cada cosa nueva que se
añada a la web rompe esta ventaja: antes de añadirla, pregúntate si
de verdad hace falta.**

## Reglas de datos personales

1. **No se recogen datos en la web.** Contactar es por teléfono o por
   correo (`mailto:`). No hay formularios que envíen información.
2. **No se pide información médica por correo.** Lo dice la política de
   privacidad; los textos de `templates/correos.txt` no deben pedirla.
3. **Nada de cookies de seguimiento ni de publicidad.** Las estadísticas son
   un contador propio (`ESTADISTICAS_URL` en `scripts/build.py`; lo recibe el
   servidor del editor y lo guarda en Cloudflare D1): solo suma «página +
   día», sin cookies, sin IP, sin nada que identifique a nadie, y respeta
   «No rastrear». Se ve en el editor, pestaña «Visitas». También puede usarse
   GoatCounter poniendo su código en `GOATCOUNTER`. Con cualquiera de los
   dos, las políticas de cookies y privacidad lo mencionan solas.
4. **Lo que se guarda en el navegador se queda allí.** `localStorage` guarda
   solo preferencias y listas de la propia lectora: `amacgema-letra`,
   `amacgema-guia-*` y las listas de preguntas y marcas. Nada se envía a
   ningún sitio. No se guardan datos personales en `localStorage`.
5. **Personas reales en la web = permiso por escrito.** Fotos, nombres,
   testimonios e historias. Sin permiso, no se publica. Tampoco se usa
   información privada de personas reales.
6. **La copia de la web antigua** (`originales/web-antigua/`) contiene cartas
   y datos de personas reales: está en `.gitignore`, solo vive en local y
   **nunca se sube al repositorio**.
7. **Textos legales completos antes de publicar.** Los datos que faltan
   (NIF, plazos de conservación) llevan `<mark class="pendiente">`. El build
   avisa de ellos: no se publica en el dominio definitivo sin rellenarlos.

## Terceros: qué contactan con servidores ajenos

Cada tercero recibe la IP de quien visita. Por eso hay pocos y están
declarados en la política de privacidad y en la de cookies.

| Tercero | Para qué | Dónde se declara |
|---|---|---|
| GitHub Pages | Alojar la web | Política de privacidad |
| Google Maps (iframe en Contacto) | Mapa de la sede | Política de cookies |
| Google (Gmail) | Correo de la asociación | Política de privacidad |
| Cloudflare (servidor del editor y contador de visitas) | Contador anónimo de páginas vistas | Política de privacidad, de forma automática |
| GoatCounter (si se activa) | Estadísticas sin cookies | Ambas, de forma automática |
| Facebook, Instagram | Enlaces del pie (solo enlaces, no cargan nada) | Política de privacidad |

Reglas:

- **Prohibido** cargar scripts, fuentes, imágenes o iframes de terceros sin
  hablarlo antes y sin declararlo en las políticas. Por eso las fuentes están
  alojadas en `fonts/`.
- Nada de botones «compartir» que cargan código de redes. Para compartir se
  usan enlaces normales.
- Un vídeo incrustado (por ejemplo YouTube) carga cookies: usar el dominio
  `youtube-nocookie.com` y declararlo.
- El `iframe` del mapa lleva `loading="lazy"`, `referrerpolicy` y `title`.

## Reglas de código

1. **Enlaces externos**: `target="_blank"` siempre con
   `rel="noopener noreferrer"` (el build lo pone en los enlaces de la
   Agenda; en `pages/` hay que ponerlo a mano).
2. **Nada de `javascript:` ni de `eval`** ni de código en atributos
   (`onclick="..."`).
3. **Texto de la lectora dentro de HTML = siempre escapado.** Patrón que ya
   usa `js/script.js`: crear un nodo, asignar `textContent` y solo entonces
   leer su `innerHTML`. Si hay que meter un texto que escribe la lectora,
   nunca se concatena directo en `innerHTML`.
4. **`innerHTML` solo con contenido propio** (de la página o del build), no
   con nada que llegue de la dirección (`location`), de un parámetro de la URL
   o de un campo de texto sin escapar.
5. **Sin claves, contraseñas ni tokens en el repositorio.** Ni en el código,
   ni en comentarios, ni en `.md`. Tampoco `.env` ni copias de datos de
   socias.
6. **Versiones fijas** de lo que descarga el build o la publicación
   (`pagefind@1.3.0`, `qrcode@1.5.4`, `lighthouse@12.2.1`, `pillow==10.4.0`,
   acciones de GitHub con versión mayor). Una versión nueva no se cuela sin
   que alguien la revise.

## Accesos y publicación

- **Quién puede publicar**: quien tenga permiso de escritura en el
  repositorio de GitHub. Dar ese permiso es dar el control de la web: solo a
  personas de confianza, y con **verificación en dos pasos** activada en su
  cuenta de GitHub.
- **Todo cambio queda registrado** (historial de cada archivo). Los
  mensajes de commit dicen qué se cambió.
- **El flujo `publicar.yml` es la única vía de publicación.** Con un solo
  error en las comprobaciones, no se publica nada y la web sigue como estaba.
- **Permisos mínimos en los flujos**: `contents: read`; `pages: write` e
  `id-token: write` solo para publicar. No se amplían sin motivo.
- **Dominio** (`mujerycancer.org`): solo lo gestionan dos personas de
  confianza, con verificación en dos pasos en el registrador. Si caduca o lo
  roba alguien, se pierde la web. Poner renovación automática y un correo de
  contacto que vigile alguien de la junta. Ver
  [PUBLICAR-EN-DOMINIO.md](../PUBLICAR-EN-DOMINIO.md).
- Activar **HTTPS obligatorio** en Settings › Pages (con dominio propio
  también).

## Límites conocidos

GitHub Pages **no permite poner cabeceras HTTP propias**, así que no hay
`Content-Security-Policy` ni `X-Frame-Options` reales. Es un límite aceptado:
la web no tiene formularios, sesiones ni datos que robar. Si algún día se
mueve a un alojamiento que permita cabeceras, activar al menos:

- `Content-Security-Policy` que solo permita `self`, Google Maps (frame) y
  GoatCounter si está activo y el servidor del editor (`connect-src`, para el
  contador de visitas);
- `X-Content-Type-Options: nosniff`;
- `Referrer-Policy: strict-origin-when-cross-origin`;
- `Permissions-Policy` sin cámara, micrófono ni geolocalización.

Todos los límites de GitHub Pages, no solo este, están en
[LIMITES-GITHUB-PAGES.md](../LIMITES-GITHUB-PAGES.md).

## Si algo va mal

| Situación | Qué hacer |
|---|---|
| Se publicó un dato privado | Quitarlo y publicar ya. Pedir a GitHub que limpie el historial si es grave, y **avisar a la persona**. Informar a la junta (posible obligación de avisar a la AEPD en 72 horas) |
| Cuenta de GitHub sospechosa | Cambiar contraseña, cerrar sesiones, revisar el historial de cambios y quitar el acceso |
| Cambio publicado por error | Volver a editar el archivo (GitHub guarda las versiones) o revertir el commit |
| La web enseña algo raro | Mirar Actions: ¿qué commit lo publicó? Revertirlo |
| Una persona pide que quitemos sus datos o su foto | Hacerlo en el día y confirmárselo. Es un derecho (política de privacidad) |

## Antes de publicar un cambio, pregúntate

1. ¿Carga algo de otra web? Si sí, ¿está declarado?
2. ¿Recoge o guarda algún dato de la lectora?
3. ¿Sale alguna persona real? ¿Hay permiso por escrito?
4. ¿Hay claves, datos privados o información médica de alguien?
5. ¿Los enlaces externos llevan `rel="noopener noreferrer"`?
