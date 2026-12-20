# 2. Guía de arquitectura: cómo se organiza y se construye el proyecto

Manual detallado: [templates/README.md](../templates/README.md). Esta guía
da la visión de conjunto.

## La idea en una frase

Es una web **estática**: no hay servidor, ni base de datos, ni
administrador. Un script de Python (`scripts/build.py`) junta plantillas y
páginas y deja la web terminada en `publicar/`. GitHub Actions la comprueba
y la publica en GitHub Pages cada vez que se sube un cambio a `main`.

```
 pages/ + templates/ + css/ js/ img/ fonts/ docs/
              │
              ▼  python scripts/build.py
          publicar/        (se rehace entera; git la ignora)
              │
              ▼  python scripts/comprobar.py
       ¿0 errores?  ──no──▶  no se publica, la web sigue como estaba
              │ sí
              ▼
        GitHub Pages
```

## Mapa de carpetas

| Carpeta o archivo | Qué contiene | ¿Se publica? | ¿Se edita a mano? |
|---|---|---|---|
| `pages/` | El contenido de cada página (lo que va dentro de `<main>`) | Sí, generado | Sí |
| `templates/` | Esqueleto (`layout.html`), `navbar.html`, `footer.html`, submenús, iconos, bloques de cierre, textos de correos, agenda, galería | Sí, generado | Sí |
| `css/styles.css` | Una sola hoja de estilos | Sí, copiada tal cual | Sí |
| `js/script.js` | Un solo JavaScript | Sí, copiado tal cual | Sí |
| `img/` | Imágenes optimizadas (WebP, favicon, logo) | Sí | Sí |
| `fonts/` | Lora y Poppins en `.woff2` | Sí | Casi nunca |
| `docs/` | PDF descargables (estatutos, memoria) | Sí | Al añadir un PDF |
| `galeria/` | Fotos originales de la Agenda y de Regalos | **No**: el build crea miniaturas | Al subir fotos |
| `originales/` | Fotos y logo en alta calidad, sin optimizar | **No** | Al guardar originales |
| `scripts/` | `build.py`, `comprobar.py`, `comprobar_dominio.py`, `resumen_lighthouse.py` | No | Solo la parte técnica |
| `.github/workflows/` | `publicar.yml` (generar, comprobar, publicar) y `revisar.yml` (Lighthouse) | No | Solo la parte técnica |
| `guias/` | Estas guías | No | Sí |
| `anti-slop/` | Auditorías de tono y diseño | No | Al auditar |
| `*.md` de la raíz | Documentos de trabajo (ver el README de `guias/`) | No | Sí |
| `publicar/` | **La web generada** | Sí, es lo único que se publica | **Nunca** |

`ESTATICOS` en `build.py` es la lista exacta de carpetas que se copian a la
web: `css`, `js`, `img`, `docs`, `fonts`. Una carpeta nueva no se publica
hasta añadirla ahí.

## Anatomía de una página

Cada archivo de `pages/` empieza con un bloque de metadatos y sigue con el
contenido:

```
---
title: Linfedema: qué es, síntomas y ejercicios | AMAC-GEMA
description: Qué es el linfedema, ...
nav: hablando-de-cancer.html
subnav: hablando-de-cancer
aviso: ia
---
<section class="seccion"> ... </section>
```

| Campo | Qué hace |
|---|---|
| `title` | `<title>` y pestaña. De 30 a 70 caracteres |
| `description` | `<meta name="description">`. De 70 a 160 caracteres |
| `nav` | Qué enlace del menú principal se marca activo |
| `subnav` | Qué submenú de `templates/subnav/` se muestra |
| `aviso: ia` | Muestra el aviso de contenido elaborado con IA |
| `revision` | Quién revisó la página y cuándo (ver guía 8) |

`templates/layout.html` lleva los marcadores (`{{TITLE}}`, `{{NAVBAR}}`,
`{{CONTENT}}`, `{{FOOTER}}`…) que el build rellena.

## Reglas de organización

1. **Las subcarpetas de `pages/` son solo orden interno.** Todo se genera
   en la raíz de la web con el nombre del archivo. Mover un archivo dentro de
   `pages/` no cambia su dirección pública.
2. **Los nombres de archivo no se repiten** entre carpetas (saldrían en el
   mismo sitio).
3. **Nombres de archivo**: minúsculas, sin tildes ni eñes, palabras
   separadas por guiones (`ayuda-profesional-fisioterapeuta.html`). Una
   página se nombra por lo que dice, no por su sitio en el menú.
4. **Lo común se edita una sola vez.** Menú, pie, avisos y cierres viven en
   `templates/`. Nunca se copia un trozo común dentro de una página.
5. **`publicar/` es desechable.** Nada se arregla allí: el siguiente build lo
   borra.
6. **No se añaden librerías ni dependencias** sin motivo de peso. Hoy son
   solo cuatro: Python 3 (sin paquetes, salvo Pillow para las fotos),
   Pagefind (buscador), `qrcode` (código QR del folleto) y Lighthouse (solo
   en el flujo mensual). Todas con **versión fija** en el código.

## Lo que el build hace solo

No lo repitas a mano en las páginas:

- Etiquetas para compartir (Open Graph) y una imagen por página con Pillow.
- Canonical, `sitemap.xml` (con la fecha del último cambio, sacada de git),
  `robots.txt`, `noindex` donde toca y datos schema.org.
- Índice «En esta página» (`{{INDICE}}`), tiempo de lectura, botón de
  imprimir y enlaces «Anterior / Siguiente» (`RECORRIDOS`).
- Enlaces al glosario y definiciones al pulsar una palabra.
- Correos preparados (`{{CORREO:clave}}` y `templates/correos.txt`).
- Iconos (`{{ICONO:nombre}}`), citas de la Agenda con su `.ics` y galería.
- Redirecciones de páginas movidas o de la web antigua
  (`REDIRECCIONES`, `WEB_ANTIGUA`, `WEB_ANTIGUA_ID`).
- El buscador (Pagefind) y el archivo `CNAME` si el dominio es propio.

## Recetas rápidas

| Quiero… | Hago… |
|---|---|
| Cambiar un texto | Editar su archivo en `pages/` (ver COMO-EDITAR.md) |
| Cambiar el menú o el pie | Editar `templates/navbar.html` o `footer.html` |
| Crear una página | Archivo nuevo en la subcarpeta de `pages/` que toque, con su bloque de metadatos; enlazarla desde donde corresponda y, si es de un grupo, añadirla a su `templates/subnav/` |
| Mover o renombrar una página | Añadir el nombre antiguo a `REDIRECCIONES` en `build.py` |
| Cambiar de dominio | Cambiar `SITE_URL` (ver PUBLICAR-EN-DOMINIO.md) |
| Ver la web en local | `python scripts/build.py`, luego `python -m http.server -d publicar` y abrir `http://localhost:8000` |
| Generar sin Node | `python scripts/build.py --sin-buscador` |

## Qué no hacer

- Editar `publicar/` o la web publicada a mano.
- Crear páginas fuera de `pages/`.
- Añadir un framework, un paquete de npm o un servicio externo «porque es
  más cómodo». Esta web se mantiene durante años por voluntarias y personas
  técnicas que cambian: cuanto menos haya, mejor.
- Borrar o renombrar una página sin su redirección.
