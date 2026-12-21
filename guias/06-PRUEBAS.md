# 6. Guía de pruebas

## Cómo se prueba esta web

Es una web estática sin lógica de negocio: no hay base de datos ni cálculos
que probar con tests unitarios. Lo que puede romperse es:

1. **Enlaces y estructura** (una página borrada, un ancla mal escrita).
2. **El build** (una plantilla o una clave que falta).
3. **La experiencia** (móvil, teclado, letra grande, impresión).
4. **Lo que dice** (cifras, datos de contacto, contenido médico).

Las dos primeras se comprueban **solas, en cada cambio**. Las dos últimas
requieren que alguien mire. Hoy **no hay una batería de tests automáticos**
más allá de lo que se describe aquí; la sección «Lo que falta» dice qué se
podría añadir.

## Pruebas automáticas (en cada push)

El flujo `.github/workflows/publicar.yml` ejecuta, en este orden:

| Paso | Qué hace | Si falla |
|---|---|---|
| `python scripts/build.py` | Genera `publicar/`. Falla si falta una plantilla, una clave de correo, el índice del buscador (en CI)… | No se publica |
| `python scripts/comprobar.py` | Revisa las páginas generadas (ver abajo) | No se publica |
| Publicar | Solo en `main` y solo si todo lo anterior fue bien | – |

En ramas distintas de `main` y en pull requests, genera y comprueba **sin
publicar**: sirve para saber si algo se ha roto antes de unirlo.

### Qué comprueba `scripts/comprobar.py`

- Enlaces internos a páginas, imágenes o archivos que **no existen**.
- Enlaces a un ancla (`#...`) que **no existe** en la página de destino.
- `id` **repetidos** en una misma página.
- Imágenes **sin `alt`**.
- Páginas **sin `<title>` o sin `<h1>`**.

No comprueba los enlaces externos (dependen de otras webs). Con un solo error
sale con código 1, y en GitHub aparece como `::error` en la pestaña Actions.

### Avisos del build (no bloquean, pero se leen)

El build avisa, al terminar, de:

- Páginas con `aviso: ia` sin `revision:` (revisión médica pendiente).
- `<mark class="pendiente">` en los textos legales (datos por rellenar).
- Cuántas páginas de salud siguen sin revisar.

En GitHub, estos avisos salen en el resumen de cada publicación.

## Pruebas automáticas programadas

`.github/workflows/revisar.yml` («Revisar calidad»): pasa **Lighthouse** en
versión móvil por seis páginas (portada, Me acaban de diagnosticar,
Tratamiento, Contacto, Agenda, Quiénes somos). Corre el día 1 de cada mes y
a mano desde Actions (se puede elegir rama o una dirección).

- Deja una tabla de notas en el resumen y los informes completos como
  archivo descargable.
- Objetivo: **Rendimiento, Accesibilidad, Buenas prácticas y SEO por encima
  de 95** (el punto de partida en diciembre de 2026 es 98-100). Una caída
  por debajo se trata como un fallo y se arregla antes del siguiente cambio.

Cada lunes, `publicar.yml` también regenera la web sola para que las citas
pasadas de la Agenda desaparezcan.

## Pruebas del dominio

`python scripts/comprobar_dominio.py` mira desde fuera si `mujerycancer.org`
está bien configurado (DNS, HTTPS, redirecciones, canonical). Se ejecuta
antes del cambio de DNS (dice qué falta) y después (confirma que todo
funciona). No cambia nada.

## Antes de subir un cambio: en tu ordenador

```bash
python scripts/build.py          # o con --sin-buscador si no tienes Node
python scripts/comprobar.py      # debe decir "0 errores"
python scripts/servir.py         # no python -m http.server: ver abajo
```

Y abre `http://localhost:8000`. Las páginas se enlazan sin «.html»
(`/contacto`), igual que en GitHub Pages; `python -m http.server` no lo
entiende y daría enlaces rotos. Para comprobar cómo quedará en el dominio
propio sin publicar nada:

```bash
AMACGEMA_SITE_URL=https://mujerycancer.org/ python scripts/build.py
```

## Pruebas a mano: lista de revisión

No se automatizan y se hacen **cada vez que cambia el diseño, el menú o una
página importante**. Basta con 10 minutos.

### Siempre

- [ ] Se lee bien en **móvil** (360 px de ancho, sin desbordes ni texto
      cortado).
- [ ] Se lee bien en **escritorio**.
- [ ] El menú de móvil se abre, se cierra con Escape y devuelve el foco.
- [ ] Todos los **botones y enlaces** nuevos hacen lo que dice su texto.
- [ ] **Teléfono y correo**: 976 297 764 y amacgema@gmail.com, iguales en la
      página, el pie y Contacto.

### Accesibilidad (guía 7)

- [ ] Se puede **navegar solo con el teclado** (Tab, Mayús+Tab, Intro,
      Escape) y siempre se ve dónde está el foco.
- [ ] Con el tamaño de letra **«muy grande»** (botón «Aa») nada se solapa.
- [ ] Contraste de cada color nuevo: **4,5:1 o más**.
- [ ] Las imágenes nuevas tienen `alt`.
- [ ] Con el **lector de pantalla** (NVDA en Windows, VoiceOver en móvil)
      las páginas clave se entienden. Probar al menos una vez por cambio
      grande.

### Imprimir

- [ ] «Imprimir esta página» (Ctrl+P) en una página de Hablando de cáncer:
      cabecera con logo, sin menú, pie con el teléfono.

### Sin JavaScript

- [ ] Las guías por opciones, los desplegables y los pasos se leen enteros.
      Se prueba desactivando JS en el navegador.

### Contenido

- [ ] Cifras, fechas y nombres **reales y comprobables** (guía 8).
- [ ] Léelo **en voz alta**: ¿suena a algo que dirías en la acogida?
- [ ] Páginas médicas nuevas: llevan `aviso: ia` si se redactaron con IA y
      están en el registro de `PENDIENTES.md`.

### Compartir y buscar

- [ ] Al pegar el enlace en WhatsApp sale título, descripción e imagen.
- [ ] El buscador (Buscar) encuentra la página nueva.
- [ ] Título entre 30 y 70 caracteres y descripción entre 70 y 160.

## Cuando se mueve o borra una página

1. Añadir su nombre antiguo a `REDIRECCIONES` en `scripts/build.py`.
2. Generar y comprobar: `comprobar.py` detecta los enlaces que quedaron rotos.
3. Abrir la dirección antigua en local y comprobar que lleva a la nueva.

## Si una comprobación falla

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| `enlace roto: linfedma.html` | Una errata o una página que ya no existe | Corregir el enlace en el archivo que dice |
| `ancla inexistente: x.html#abc` | El `id` de destino no existe | Poner el `id` o corregir el ancla |
| `id repetido: "x"` | Dos elementos con el mismo `id` | Cambiar uno |
| `imagen sin alt: ...` | Falta texto alternativo | Añadir `alt` (o `alt=""` si es decorativa) |
| `sin <title>` / `sin <h1>` | Falta el bloque de metadatos o el título | Completar la página |
| Error del build con una clave | Se pide un `{{CORREO:clave}}` que no existe | Añadirla a `templates/correos.txt` |

**Nunca se desactiva una comprobación para que pase.** Se arregla lo que
falla.

## Lo que falta (propuestas, por orden de utilidad)

Hoy no existe, y se podría añadir sin dependencias pesadas:

1. **Comprobar enlaces externos** con un flujo mensual que avise de los
   rotos, sin bloquear la publicación (las webs ajenas caen a veces).
2. **Pruebas de contenido en `comprobar.py`**: teléfono y correo iguales en
   todas las páginas; títulos y descripciones dentro de longitud; ausencia
   de `—` en los textos; todos los `target="_blank"` con
   `rel="noopener noreferrer"`.
3. **Axe o pa11y** (comprobador automático de accesibilidad) en el flujo
   mensual, junto a Lighthouse.
4. **Una prueba del JavaScript** con un navegador sin cabeza que abra las
   guías por opciones y las listas imprimibles.

Cualquiera de ellas se añade como un paso más del flujo, con versión fija.
