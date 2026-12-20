# 4. Guía de SEO y visibilidad

Lista de tareas con fechas y casillas: [PLAN-SEO.md](../PLAN-SEO.md). Esta
guía son los **principios** para decidir cada vez que se escribe o cambia
una página.

## El objetivo

Que una mujer de Aragón que acaba de recibir un diagnóstico, o su familia,
encuentre AMAC-GEMA en Google y en Google Maps, confíe en lo que lee y llame
o escriba.

No se busca tener muchas visitas, sino que lleguen **las personas a las que
la asociación puede ayudar**. Una visita de otra ciudad no ayuda a nadie.

## Los tres tipos de búsqueda

| Tipo | Ejemplo | Prioridad |
|---|---|---|
| Local, buscan ayuda | «apoyo psicológico cáncer Zaragoza» | La más alta: trae socias |
| Recién diagnosticadas | «qué hacer tras un diagnóstico de cáncer de mama» | Alta |
| Información general | «síntomas cáncer de ovario» | Baja: compiten la AECC y los hospitales |

## Principios

1. **Una página por búsqueda.** Si dos páginas compiten por lo mismo, Google
   duda entre las dos. Antes de crear una página, mira si ya existe una que
   cubra esa búsqueda.
2. **Se escribe para personas, no para buscadores.** Nada de repetir
   palabras clave. Si el texto suena raro en voz alta, está mal (guía 8).
3. **En salud, la confianza pesa más que cualquier truco.** Google exige
   más a las webs de salud: quién escribe, quién revisa, si la entidad es
   real y reconocida. Por eso la revisión médica y el «Revisado por» son
   tareas de SEO (guía 8).
4. **Lo local manda.** Los títulos de servicios llevan «en Zaragoza». Nombre,
   dirección y teléfono son idénticos en todas partes.
5. **Los enlaces se ganan, no se compran.** Nunca comprar enlaces ni
   intercambiarlos en masa.
6. **Una dirección no cambia sin redirección.** Cada dirección que existió
   puede estar en Google o en una web ajena.
7. **Lo antiguo resta.** Una página desfasada baja a toda la web. Lo médico
   se revisa cada año.

## Lo técnico: lo que el build ya hace

No se repite a mano en las páginas (ver guía 2):

- `<title>`, descripción y canonical en cada página.
- `sitemap.xml` con la fecha real de cambio, y `robots.txt`.
- `noindex` en 404, Buscar y el folleto (`SIN_INDEXAR`).
- Etiquetas para compartir en WhatsApp y redes (Open Graph).
- Datos estructurados schema.org: la asociación y su horario, ruta de cada
  página (`BreadcrumbList`), preguntas frecuentes (`FAQPage`), citas
  futuras de la Agenda (`Event`) y `MedicalWebPage` en las páginas de salud
  (con `reviewedBy` y `lastReviewed` cuando hay `revision:`).
- Redirecciones de las direcciones antiguas.
- Lighthouse mensual en el flujo «Revisar calidad».

## Lo que sí se decide a mano en cada página

### Título (`title:`)

- De **30 a 70 caracteres**.
- Lleva la frase que la gente escribe, no solo el nombre del apartado:
  «Cáncer de ovario: síntomas, diagnóstico y tratamiento | AMAC-GEMA».
- Termina con `| AMAC-GEMA`.
- Lo que se ve en la página (`<h1>`) puede ser más corto y más cercano.

### Descripción (`description:`)

- De **70 a 160 caracteres**: Google corta lo que pasa de ahí.
- Dice para quién es y qué va a encontrar. Es lo que se lee en el
  resultado de Google: debe invitar a pulsar.
- Única en cada página.

### Encabezados

- Un solo `<h1>` por página, con lo principal.
- `<h2>` y `<h3>` en orden, sin saltarse niveles, redactados como preguntas
  que se hace quien lee («¿Qué síntomas tiene?»). El índice «En esta página»
  sale de los `<h2>`.

### Imágenes

- `alt` descriptivo (si es decorativa, `alt=""`). `comprobar.py` falla si
  falta.
- WebP, con `width` y `height`. Nombre de archivo descriptivo
  (`proyecto-marcha-salud.webp`).

### Enlaces

- Enlazar entre páginas relacionadas, con texto que diga a dónde llevan
  («la guía de linfedema»), nunca «pulsa aquí».
- Las páginas importantes están a un máximo de dos clics de la portada.

## Presencia fuera de la web

Cuentan tanto como la propia web **(las hace la asociación)**:

- **Google Business Profile**: ficha de Maps con dirección exacta, horario,
  teléfono y fotos reales ([GOOGLE-MAPS.md](../GOOGLE-MAPS.md)).
- **Search Console** y **Bing Webmaster Tools**: enviar el sitemap y vigilar
  errores.
- **Mismos datos en todas partes**: Ayuntamiento, Gobierno de Aragón,
  FECMA, Facebook, Instagram.
- **Enlaces desde sitios con relación real**: lista en
  [ENLACES.md](../ENLACES.md). Las noticias que ya hablan de la asociación
  están en [FUENTES-PRENSA.md](../FUENTES-PRENSA.md); **toda fuente nueva se
  anota ahí**.

## El cambio de dominio

La web vive hoy en una dirección provisional de GitHub. El destino es
`mujerycancer.org`, un dominio de 2004 con enlaces de años: es el mayor
activo de visibilidad. El cambio sigue
[PUBLICAR-EN-DOMINIO.md](../PUBLICAR-EN-DOMINIO.md) y se comprueba con
`python scripts/comprobar_dominio.py`. **`SITE_URL` en `build.py` es la única
línea que cambia.**

## Cómo medir

Revisión de **30 minutos al mes**: Search Console (búsquedas, clics, páginas
no encontradas), Google Business Profile (llamadas, cómo llegar) y
GoatCounter (clics en «Llamar», correos, descargas).

Lo que de verdad importa: preguntar en la acogida «¿cómo nos conociste?» y
anotar cuántas dicen «por internet».

Expectativa realista: el nombre de la asociación, en semanas; las
búsquedas locales de servicios, entre 3 y 12 meses; las de información
general, solo algunas y a largo plazo.

## Qué no hacer

- Comprar enlaces o pagar directorios y «granjas de artículos».
- Publicar contenido médico sin revisar.
- Escribir textos pensando en palabras clave en vez de en personas.
- Cambiar una dirección sin redirección.
- Dos páginas para lo mismo.
- Cambiar los datos de contacto en un sitio y no en los demás.
- Dejar caducar el dominio.
