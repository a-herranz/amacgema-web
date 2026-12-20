# 1. Guía de diseño: colores, letra y estilo

Fuente de verdad: `css/styles.css` (los valores están en la sección 1,
«Tokens», al principio). Si cambia un valor allí, cambia aquí.

## La idea en una frase

Los dos colores del logo, Lora para leer, Poppins para títulos y botones, el
arco de la «M» como único adorno, fotos reales y una cosa importante por
pantalla. Tranquila, sin animaciones salvo las de pasar el ratón.

Diales de diseño: energía 1, ritmo 2, movimiento 1 (de 1 a 10).

## Colores

La web entera gira alrededor de dos colores, los del logo en alta resolución
(`originales/amac-gema-logo-original.png`). Todos los demás son el mismo
matiz con distinta luminosidad.

| Token | Valor | Uso |
|---|---|---|
| `--color-primario` | `#CE8CAD` rosa de la «M» | Solo decoración: bordes, rellenos, arcos |
| `--color-secundario` | `#58998D` verde del triángulo | Solo decoración |
| `--color-primario-claro` | `#F3E2EB` | Fondos y franjas suaves |
| `--color-secundario-claro` | `#E5F0EE` | Franja «colabora» |
| `--color-accion` | `#A14573` | Fondo de botón (blanco encima: 5,81:1) |
| `--color-acento` | `#8F3D66` | Texto, enlaces y títulos (6,75:1) |
| `--color-acento-oscuro` | `#723152` | Enlace al pasar el ratón (8,97:1) |
| `--color-secundario-oscuro` | `#417168` | Texto pequeño y etiquetas (5,40:1) |
| `--color-fondo` | `#FFFBFA` | Fondo de página |
| `--color-fondo-alt` | `#F8F0F4` | Fondo de secciones alternas |
| `--color-texto` | `#333333` | Texto normal |
| `--color-texto-suave` | `#6E6666` | Texto secundario |

### Reglas de color

1. **Los tonos del logo nunca llevan texto.** El rosa del logo sobre blanco
   da 2,35:1, muy por debajo del mínimo de 4,5:1 (WCAG AA). Sirve para
   decorar, no para leer.
2. **Claros para fondos, del logo para decorar, oscuros para texto.** Cada
   tono tiene un papel y no se usa fuera de él.
3. **Toda pareja texto/fondo nueva se verifica a 4,5:1 o más** antes de
   usarla. Parte del público tiene más de 50 años.
4. **Sin blanco ni negro puro.** Los neutros son cálidos.
5. **Nada de colores nuevos sueltos.** Si hace falta un tono, se crea como
   token en `:root` con el mismo matiz, y se anota aquí con su contraste.

### Tema verde (cáncer ginecológico)

Las páginas de `pages/hablando-de-cancer/cancer-ginecologico/` llevan
`<body data-tema="ginecologico">` (lo pone el build, `TEMAS`). Dentro de
`<main>`, del submenú y de «Volver arriba», el verde pasa a ser el color
principal y el rosa el secundario. Cabecera, menú y pie no cambian. El
verde del logo va tal cual solo en lo decorativo; el texto y los botones usan
tonos más oscuros del mismo matiz (títulos 8,5:1, botones 5,6:1).

## Tipografía

| Uso | Fuente | Pesos | Archivo |
|---|---|---|---|
| Texto corrido | Lora (con serifa) | 400 y 500 | `fonts/lora-latin.woff2` (variable) |
| Títulos, botones, menú | Poppins | 600 y 700 | `fonts/poppins-600-latin.woff2`, `poppins-700-latin.woff2` |

- Las fuentes están **en la propia web**, no en Google Fonts: cargan antes y
  no envían la IP de nadie a Google. Licencia SIL OFL (`fonts/LICENCIA.txt`).
- Solo alfabeto latino (cubre el español). `font-display: swap`.
- Texto base: `1.125rem` (18 px). h2 `1.8rem`, h3 `1.4rem`.
- **Todo en `rem`**, nunca en `px` para texto. Así escala entera con el botón
  «Aa» del menú (normal, 112,5 % y 125 %).
- Las dos fuentes principales llevan `preload` en `templates/layout.html`.
  Una fuente nueva solo se añade si hay motivo de peso.

## Forma y profundidad

| Token | Valor | Uso |
|---|---|---|
| `--radio-borde` | 14 px | Tarjetas, bloques, contenedores |
| `--radio-chico` | 8 px | Imágenes y campos de formulario |
| `--radio-pill` | 50 px | Botones y pastillas |
| `--sombra-suave` / `--sombra-elevada` | tinte cálido, poco opaco | Tarjetas, y tarjetas al pasar el ratón |
| `--sombra-foco` | anillo rosa | Foco de teclado |
| `--transicion` | `0.25s ease` | Todo movimiento |

## Componentes y estilo

- **Un botón principal por pantalla** (`.boton-primario`). Lo demás, botones
  secundarios o enlaces. Altura táctil mínima de 44 px.
- **Texto del botón = lo que pasa al pulsar** («Pide cita con la
  fisioterapeuta»). Sin flechas decorativas. Ver guía 8.
- **Arco de la «M»** como único adorno, muy suave, en la esquina de las
  cabeceras interiores y los recuadros rosas.
- **Iconos**: SVG de líneas de 24×24 en `templates/iconos/`, que toman el
  color del texto. Se insertan con `{{ICONO:nombre}}` y llevan `aria-hidden`.
- **Fotos**: solo reales, con luz natural y permiso por escrito de quien
  salga. Nunca de banco de imágenes ni ilustraciones. Cada foto con `alt`
  descriptivo y `width`/`height`. Formato WebP.
- **Movimiento**: solo el de pasar el ratón. Todo respeta
  `prefers-reduced-motion` (sección 17 del CSS).
- **Impresión**: la hoja impresa conserva colores y tipografías, con logo
  arriba y recuadro de contacto abajo (sección 18). Todo diseño nuevo debe
  verse bien impreso: muchas lectoras imprimen las páginas médicas.

## Responsive

- Se diseña **primero para móvil**: muchas lectoras entran desde el teléfono.
- Puntos de ruptura usados: 1024 px (el menú pasa a hamburguesa; el mismo
  valor está en `js/script.js`), 768, 700, 640 y 600 px. Antes de añadir uno
  nuevo, comprueba si sirve uno de estos.
- Nada debe desbordar en 360 px de ancho.

## Qué evitar (lista de «parece hecho por una IA»)

Resumen de la auditoría `anti-slop/audit-001-2026-12-19.md`:

- Rayas largas (—) en los textos.
- Antetítulos en mayúsculas repetidos sobre cada título.
- Tarjetas idénticas en cuadrícula sin motivo, degradados decorativos,
  emojis como iconos, sombras exageradas.
- Frases de folleto (ver guía 8).

## Al cambiar el diseño

1. Edita solo `css/styles.css`, en la sección que toque (el índice está al
   principio del archivo).
2. Usa los tokens (`var(--color-acento)`), no valores sueltos.
3. Mira el resultado en móvil, escritorio, con letra «muy grande» y en
   «Imprimir».
4. Ejecuta las pruebas de la guía 6, incluido Lighthouse.
