# Límites por publicar en GitHub Pages

La web se publica gratis en GitHub Pages: un alojamiento que solo sirve
archivos, sin servidor propio ni configuración. Eso obliga a varios rodeos.
Aquí están todos, con lo que se hace hoy y lo que habría que hacer si un día
la web pasa a un alojamiento que lo permita (Netlify, Cloudflare Pages o un
servidor propio, por ejemplo).

Hay dos tipos de límite:

- **De la dirección provisional** (`a-herranz.github.io/amacgema-web/`): ya
  resueltos al pasar a mujerycancer.org. Ver
  [PUBLICAR-EN-DOMINIO.md](PUBLICAR-EN-DOMINIO.md).
- **De GitHub Pages en sí**: solo se arreglan cambiando de alojamiento.

Al quitar un rodeo, borrarlo también de esta lista.

**Decisión (21 de diciembre de 2026): seguir en GitHub Pages.** Tras pasar a
mujerycancer.org se valoró cambiar de alojamiento para quitar los límites de
abajo (Netlify, Cloudflare Pages o un hosting de Arsys con `.htaccess`) y se
decidió no hacerlo: la web funciona bien así. Si se retoma, Netlify es la
opción más sencilla: mantiene el DNS en Arsys y admite redirecciones 301,
también de `.php?ID=`, y cabeceras propias con dos archivos de texto.

## Resueltos con el dominio propio (21 de diciembre de 2026)

- `robots.txt` ya está en la raíz del dominio y los buscadores lo leen.
- Las direcciones de la web antigua (`mujerycancer.org/...`) llegan a esta
  web y llevan a su página nueva.
- La página 404 sigue necesitando su `<base href>` (`build.py`, junto a
  «GitHub Pages sirve 404.html…») mientras se esté en GitHub Pages.

## Direcciones sin «.html»

GitHub Pages sirve `contacto.html` cuando se pide `/contacto`, así que la web
se enlaza y se anuncia a Google sin «.html» (`ruta_publica` y
`acortar_enlaces` en `build.py`, `hrefDe` en `js/script.js`). Pero
`/contacto.html` también responde, con la misma página (su canonical dice
cuál es la buena), y para verla en local hace falta `scripts/servir.py`.
Con un alojamiento que lo permita: redirigir con 301 cada `.html` a su
forma corta.

## Solo se arreglan cambiando de alojamiento

| Límite | Qué se hace hoy | Con un alojamiento que lo permita |
|---|---|---|
| **No hay redirecciones de servidor (301).** | Cada dirección movida es una página mínima con `meta refresh`, JavaScript, `canonical` y `noindex` (`pagina_traslado`, `REDIRECCIONES`, `templates/web-antigua.txt`). Google suele seguirlas, pero transmiten peor la «fuerza» de los enlaces que una 301 | Convertir `REDIRECCIONES`, `WEB_ANTIGUA` y `web-antigua.txt` en un archivo de redirecciones 301 (`_redirects`, `.htaccess` o la configuración del servidor) y dejar de generar las páginas de traslado |
| **Las direcciones .php de la web antigua (`noticia.php?ID=120`) no se pueden redirigir**: GitHub Pages ignora lo que va tras el `?` | La 404 lleva dentro un script que lee la dirección y salta a su equivalente (`script_web_antigua`, `WEB_ANTIGUA_ID`). Pero el servidor responde «404», y Google la trata como página que no existe | Reglas de servidor que miren el `?ID=` y respondan 301 al destino correcto |
| **No se pueden poner cabeceras HTTP propias** (seguridad y caché) | Nada: sin `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy` ni `Permissions-Policy`. La caché la fija GitHub (10 minutos para todo) | Las cabeceras de [guias/03-SEGURIDAD.md](guias/03-SEGURIDAD.md) («Límites conocidos») y caché larga para `css/`, `js/`, `fonts/` e `img/` |
| **No hay formularios** (nada procesa lo que se envía) | Botones que abren el correo de la persona con asunto y plantilla (`templates/correos.txt`, comentario en `contacto.html`) | Se podría poner un formulario de contacto. Ojo: entonces la web guardaría datos de salud y cambiaría la política de privacidad. No hacerlo sin decidirlo con la asociación |
| **Nada se ejecuta al visitar la página**: lo que depende de la fecha (agenda, «+N años», páginas que se ocultan) solo cambia cuando se vuelve a generar la web | El workflow `publicar.yml` la regenera cada lunes aunque nadie toque nada | Con funciones de servidor o generación programada más frecuente, las citas pasadas desaparecerían el mismo día |
| **El buscador funciona en el navegador** | Pagefind crea un índice al generar la web y busca en el móvil u ordenador de quien visita | Suficiente para 80 páginas; no hace falta cambiarlo |
| **No hay registros del servidor** para saber cuántas visitas hay | Estadísticas con GoatCounter, un script en la página (`GOATCOUNTER` en `build.py`, aún sin activar: falta la cuenta). Los bloqueadores de publicidad lo frenan a veces | Las estadísticas del propio alojamiento, que no dependen de un script ni de cookies |
| **Topes de uso de GitHub**: 1 GB de web publicada y 100 GB al mes de tráfico (límites flexibles) | Hoy la web ocupa unos 10 MB; muy lejos | Revisar si el tráfico crece mucho (por ejemplo, vídeos alojados en la propia web) |
