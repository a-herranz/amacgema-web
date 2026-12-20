# 5. Guía de estilo de código

Principio general: **código sencillo, comentado en español y que pueda
mantener alguien que no lo ha escrito**. Esta web se mantiene durante años,
por personas distintas. Se prefiere lo aburrido y claro a lo ingenioso.

## Reglas comunes a todos los lenguajes

1. **Todo en español**: comentarios, nombres de clases, de funciones y de
   variables (`cerrarMenuMovil`, `boton-letra`, `SIN_INDEXAR`). Las
   palabras técnicas que no tienen traducción corriente (`hover`, `build`)
   se dejan.
2. **Los comentarios explican el porqué**, no el qué. Un buen comentario
   dice por qué existe algo («solo en rem, para que lo agrande el botón
   Aa»), qué pasa si se quita o de dónde sale un valor.
3. **No se borran comentarios ajenos** al cambiar una línea.
4. **Sangrado de 2 espacios** en CSS y JS, **4** en Python y en el HTML de
   `pages/`. Sin tabuladores. Se respeta el de cada archivo.
5. **UTF-8**, sin BOM, finales de línea consistentes. Líneas de unos 80-100
   caracteres en JS y Python.
6. **Sin dependencias nuevas** sin motivo de peso (guía 2). Sin frameworks.
7. **Sin código muerto ni comentado**: git guarda el historial.
8. **Cambios pequeños y con un solo propósito.** Un commit, una idea.
9. **Sin rayas largas (—)** en textos ni en comentarios visibles. Usa dos
   puntos, comas o paréntesis.

## HTML (`pages/` y `templates/`)

- HTML5 semántico: `main`, `section`, `nav`, `article`, `header`, `footer`,
  `ul`/`li` para listas, `button` para acciones y `a` para ir a otro sitio.
  Nunca un `div` que hace de botón.
- Una página empieza por su bloque de metadatos (guía 2) y sigue con
  `<section class="seccion">` o `<section class="seccion-alt">`
  alternando fondo.
- Un solo `<h1>` por página. Niveles de encabezado en orden.
- **Nada de estilos en línea** (`style="..."`) ni de scripts en la página.
  Todo va en `styles.css` y `script.js`.
- Todo `id` es único y en minúsculas con guiones. `comprobar.py` falla con
  ids repetidos.
- Enlaces internos **relativos** al nivel raíz: `linfedema.html`, no
  `/linfedema.html` ni la dirección completa (la web puede cambiar de
  dominio).
- Imágenes con `alt`, `width`, `height` y `loading="lazy"` (salvo la
  primera visible).
- Teléfonos con `tel:+34976297764`. Correos preparados con
  `{{CORREO:clave}}`, no con un `mailto:` escrito a mano.
- Las marcas del build (`{{INDICE}}`, `{{ICONO:...}}`, `{{CORREO:...}}`,
  `{{ACTIVE:...}}`) se escriben tal cual; no se inventan nuevas sin tocar
  `build.py`.
- Comillas dobles en atributos. Texto con comillas angulares «así».

## CSS (`css/styles.css`)

- **Un solo archivo**, ordenado por las secciones del índice del principio.
  Cada bloque nuevo va en su sección. Si hace falta una nueva, se añade al
  índice.
- **Colores, fuentes, radios y sombras solo con variables**
  (`var(--color-acento)`). Ningún `#hex` suelto fuera de `:root` y de los
  temas.
- **Unidades**: `rem` para tamaños de letra y espacios (así escala con «Aa»);
  `px` solo para bordes finos, sombras y radios.
- **Nombres de clase en español, en minúsculas y con guiones**:
  `.tarjeta-servicio`, `.cierre-apoyo-acciones`. El nombre dice lo que es,
  no cómo se ve (`.aviso-ia`, no `.caja-amarilla`). El prefijo repite el
  componente: `.subnav`, `.subnav-nivel`, `.subnav-aparte`.
- Selectores simples y poco anidados. Sin `!important` salvo en las reglas de
  impresión y de movimiento reducido, y con comentario.
- **Móvil primero**: las reglas base valen para móvil, y las `@media` van
  añadiendo. Hoy hay pocos puntos de ruptura (guía 1): se reutilizan.
- Cada bloque con **comentario** que cuenta para qué es y cualquier valor
  no obvio, con su contraste si es un color.
- Foco visible siempre (`:focus-visible`); no se quita nunca el contorno sin
  ponerle otro.
- Hay que cuidar tres modos: pantalla, `prefers-reduced-motion` e impresión.

## JavaScript (`js/script.js`)

- **Un solo archivo, JavaScript clásico (ES5)**: `var`, `function`,
  `addEventListener`. Sin `let`, `const`, flechas ni módulos, sin
  frameworks, sin jQuery. Funciona en móviles y ordenadores antiguos, que es
  lo que usa parte del público.
- Todo dentro del manejador `DOMContentLoaded`. Sin variables globales.
- **La web debe funcionar sin JavaScript** (mejora progresiva). El JS añade
  comodidad: guías por opciones, filtros, listas imprimibles. Sin él, todos
  los paneles se leen seguidos. Nunca se esconde contenido con CSS esperando
  que el JS lo muestre.
- Se enlaza con **atributos `data-`** (`data-guia`, `data-guia-boton`,
  `data-lista-marcable`…), no con clases de estilo. Cada comportamiento se
  documenta en `templates/README.md`.
- Se comprueba que el elemento existe antes de usarlo (`if (boton) {...}`):
  el mismo script se carga en todas las páginas.
- Accesibilidad: actualizar `aria-expanded`, devolver el foco, cerrar con
  Escape.
- Todo lo que llega de la lectora se escapa antes de ir a `innerHTML`
  (guía 3).
- `localStorage` siempre dentro de `try/catch` y con prefijo `amacgema-`.
- Nombres de variables y funciones en español y en `camelCase`
  (`cerrarMenuMovil`, `mostrarAvisoCorreo`).

## Python (`scripts/`)

- Python 3.12, **sin librerías externas** (excepto Pillow para las fotos).
  Biblioteca estándar.
- Cada archivo empieza con una **docstring** que dice qué hace, cómo se
  usa y con qué otras cosas se relaciona.
- Constantes en `MAYUSCULAS` al principio del archivo y con comentario
  (`SITE_URL`, `SIN_INDEXAR`, `REDIRECCIONES`, `RECORRIDOS`). Los datos
  que cambian a menudo van ahí, no escondidos en el código.
- Funciones cortas, con nombre en español y docstring si no son evidentes.
- **El build falla ruidosamente.** Una clave que no existe, una plantilla
  que falta o una versión mal puesta detienen el proceso con un mensaje
  claro. Mejor no publicar que publicar mal. Los avisos que no deben
  bloquear (`AVISO:`) van claramente separados de los errores.
- **Reproducible**: el mismo contenido da la misma web. Sin fechas ni
  aleatoriedad en la salida (salvo la fecha de git en el sitemap).
- Versiones fijas de todo lo que se descarga (`pagefind@1.3.0`).
- Rutas con `os.path`, funcionando en Windows y Linux. Mensajes de salida
  en español.

## Git

- Rama `main`: todo lo que llega allí se publica. Para cambios grandes, una
  rama y comprobar antes de unir (el flujo ya genera y comprueba en cada
  rama).
- **Mensajes de commit en español, en una línea, y dicen qué se ha cambiado y
  dónde**: «Aspectos sociales: caída del pelo y prótesis externa, de la web
  antigua». Si hace falta el porqué, va en el cuerpo.
- Un commit = un cambio con sentido. No mezclar diseño, texto y código.
- No se suben: `publicar/`, `__pycache__/`, datos privados ni la copia de
  la web antigua (ya están en `.gitignore`).

## Lista de comprobación antes de dar por bueno un cambio

- [ ] `python scripts/build.py` termina sin errores
- [ ] `python scripts/comprobar.py` dice 0 errores
- [ ] Se ve bien en móvil, escritorio e impresión
- [ ] Sin estilos en línea, ni valores de color sueltos, ni rayas largas
- [ ] Los comentarios explican el porqué
