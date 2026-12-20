# 7. Guía de accesibilidad

## Por qué pesa tanto aquí

Quien lee esta web suele estar asustada, cansada o buscando algo concreto
para su madre, su hermana o su amiga. Muchas son mayores, leen en el móvil,
tienen la vista cansada o han pasado por quimioterapia (que también afecta a
la concentración). **Si algo no se puede usar, para esa persona no existe.**

Meta: cumplir **WCAG 2.2 nivel AA**, y en lo posible no solo cumplir, sino
que se lea con comodidad.

## Lo que ya tiene la web (no se pierde)

| Qué | Dónde |
|---|---|
| Enlace «Saltar al contenido principal» | `templates/layout.html`, `.enlace-saltar` |
| Idioma de la página (`lang="es"`) | `layout.html` |
| Botón «Aa» de tamaño de letra: normal, grande (112,5 %) y muy grande (125 %) | Menú y `js/script.js` |
| Texto base de 18 px, todo en `rem` | `css/styles.css` |
| Contraste de 4,5:1 o más en todas las parejas de color | Guía 1 |
| Foco visible con `:focus-visible` | CSS |
| Botones de al menos 44 px de alto | CSS |
| `prefers-reduced-motion` respetado | CSS, sección 17 |
| Menú móvil con `aria-expanded`, cierre con Escape y vuelta del foco | `js/script.js` |
| Iconos decorativos con `aria-hidden="true"` | `templates/iconos/` |
| Aviso de «se abre en pestaña nueva» para lectores de pantalla | Lo pone el build |
| Funciona sin JavaScript (se leen todos los paneles seguidos) | Guía 5 |
| Versión para imprimir | CSS, sección 18 |
| Lectura fácil | `pages/lectura-facil.html` |
| Buscador y glosario con definiciones al pulsar | Hablando de cáncer |
| Comprobación automática de `alt`, `h1`, `title` e `id` repetidos | `scripts/comprobar.py` |

## Reglas para cada cambio

### Estructura

1. **HTML semántico**: `main`, `nav`, `section`, `header`, `footer`, `ul`,
   `button`. Un `div` no es un botón.
2. **Un `<h1>`** y niveles de encabezado sin saltos. Quien usa lector de
   pantalla navega por ellos.
3. Cada `nav` con varias en una página lleva `aria-label` que las distinga
   («Menú principal», «Submenú de la sección»).
4. En el menú, la página actual lleva `aria-current="page"` (el build lo
   pone a partir de `nav:`).

### Texto y enlaces

5. **Texto de enlace con sentido solo**: «Ver horario de los cafés», nunca
   «pulsa aquí» ni «saber más».
6. Un enlace que abre pestaña nueva lo avisa (el build lo hace).
7. **Una idea por frase, palabras de la calle**, y se explica o enlaza al
   glosario cada palabra médica (guía 8). Es accesibilidad cognitiva.
8. Un enlace no se distingue solo por el color: lleva subrayado.
9. Las fechas y las horas, completas («martes 12 de enero, de 17:00 a
   19:00»).

### Imágenes

10. Toda `<img>` lleva `alt`.
    - Informativa: describe lo que se ve («Sala de fisioterapia de la sede,
      con la camilla y las ventanas a la plaza»).
    - Decorativa: `alt=""`.
    - El logo, que repite el nombre, lleva `alt` con el nombre solo la
      primera vez.
11. **Nada de texto dentro de una imagen** (carteles, folletos): se pone
    también como texto en la página. Los PDF tienen su página HTML.
12. Si una imagen es un gráfico con datos, los datos van también en
    texto.

### Color y contraste

13. **4,5:1 para texto normal, 3:1 para texto grande y para bordes de campos
    y botones.** Comprobar con un medidor antes de usar un color.
14. Nunca transmitir algo **solo con color** («lo verde es lo gratuito»).
    Se añade texto o un icono.
15. Los tonos rosa y verde del logo no llevan texto (guía 1).

### Teclado y foco

16. **Todo se puede hacer con el teclado**: menú, desplegables, guías por
    opciones, listas marcables.
17. El orden de tabulación sigue el orden visual. No se usa `tabindex`
    mayor que 0.
18. **Nunca `outline: none`** sin un foco igual de visible en su lugar.
19. Los desplegables usan `<details>/<summary>`; las guías, `button` con
    `aria-controls`/`aria-expanded` y paneles con su `id`.
20. Si el JS abre o mueve algo, **mueve el foco** a donde toca y lo devuelve.

### Móvil y tamaño

21. **Zonas pulsables de 44×44 px** como mínimo y con espacio entre ellas.
22. Nunca se bloquea el zoom (`user-scalable=no` está prohibido).
23. El contenido no se pierde ni desborda con letra «muy grande»
    ni a 320 px de ancho.

### Movimiento

24. Sin animaciones que parpadeen, sin carruseles automáticos, sin
    reproducción automática de vídeo o sonido.
25. Todo movimiento se desactiva con `prefers-reduced-motion: reduce`.

### Formularios (hoy casi no hay)

26. Cada campo con su `<label>` visible, asociado con `for`/`id`.
27. Las instrucciones y los errores se dicen con texto, no solo con color, y
    junto al campo.
28. Sin `placeholder` como única etiqueta.

### Vídeo y audio (si se añaden)

29. **Subtítulos** siempre, y transcripción en texto. Sin autoplay.
30. Los vídeos largos con un resumen escrito.

## Cómo comprobar

| Prueba | Cómo | Cuándo |
|---|---|---|
| Automática | `comprobar.py` en cada push; Lighthouse cada mes (Accesibilidad ≥ 95) | Siempre |
| Teclado | Recorrer la página con Tab, Mayús+Tab, Intro y Escape | Cada cambio de interfaz |
| Letra | Pulsar «Aa» hasta «muy grande» | Cada cambio de diseño |
| Contraste | Medidor de contraste con los dos colores | Cada color nuevo |
| Lector de pantalla | NVDA (Windows) o VoiceOver (iPhone) en las páginas clave | Cada cambio grande y una vez al año |
| Sin JS | Desactivar JavaScript y leer | Cada cambio de `script.js` |
| Móvil | 360 px de ancho y zoom del 200 % | Cada cambio de diseño |
| Con una persona | Dejar que una socia mayor use la web y mirar dónde se pierde | Cada año; es lo más valioso |

## Qué no hacer

- Quitar el contorno del foco «porque queda feo».
- Cambiar texto por una imagen.
- Meter un widget externo de «accesibilidad» que prometa arreglarlo todo.
  No sustituye el trabajo, y carga código de un tercero (guía 3).
- Poner `title` en un enlace como si fuera su texto.
- Esconder contenido solo con `display: none` si debe poder leerse con un
  lector de pantalla. Para eso existe `.sr-only`.
