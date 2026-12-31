# El editor de la web: Agenda, Actualidad, Prensa y Manualidades

> **En desuso (dic. 2026).** La asociación decidió que nadie mantendrá la
> Agenda ni Actualidad: la web es estática y solo se añaden a mano las cosas
> clave (Jornadas, Marcha y poco más), por quien lleva la web. El editor, el
> servidor (`editor-servidor/`) y los datos no se han borrado, por si se
> retoma. Mientras tanto no se crean usuarios ni se conectan las redes, y
> las preguntas sobre ello se quitaron del cuestionario. La página Agenda se
> quitó de la web (menú, pie, buscador y mapa del sitio): las fechas clave y las
> actividades que se repiten están en «Qué hacemos > Durante el año»
> (`pages/que-hacemos/que-hacemos.html`, texto fijo). `pages/agenda.html` queda
> como página sin enlazar que remite ahí; `datos/agenda.json` no se lee. Para
> recuperarla, ver el comentario en `build.py` (`agenda_visible`).
>
> Lo mismo con **Actualidad** (dic. 2026): fuera del menú, del pie, de la
> portada («Lo último de la asociación»), del buscador y del mapa del sitio.
> `pages/actualidad.html` queda sin enlazar y avisa de que ya no se actualiza;
> `datos/actualidad.json` no se lee. Para recuperarla, `actualidad_visible` en
> `build.py`.

Guía para quien, en la asociación, añade citas a la Agenda, noticias a
Actualidad o fotos de los detalles de manualidades. Es un formulario con usuario y contraseña. No hace falta cuenta
de GitHub ni saber nada técnico.

**Dirección del editor:** <https://mujerycancer.org/admin/>

Nada se publica sin verlo antes. Al terminar, pulsa **«Vista previa»**: se
abre la página de la web tal como quedará con tus cambios (se puede ver
como en el **ordenador** o en el **móvil**). Si está bien, **«Publicar»**;
si no, **«Seguir editando»**. Después de publicar, los cambios se ven en
la web en unos 2 minutos.

## Entrar

Quien lleva la web te da un **usuario** y una **contraseña**. Entra en
<https://mujerycancer.org/admin/> con ellos. La primera vez, cambia la
contraseña en la pestaña **«Mi contraseña»** (8 caracteres o más).

El navegador te deja dentro 30 días. Para salir antes, pulsa «Salir»
arriba a la derecha. Hazlo siempre en un ordenador que no sea tuyo.

## Añadir una cita a la Agenda

Arriba de la pestaña **Agenda** hay un **calendario del mes**. Los días con
cita salen en rosa con un punto. Pulsa un día para ver sus citas (y abrir
la que quieras) o para **añadir una cita ese día**: la fecha ya viene
puesta. «Anterior», «Siguiente» y «Hoy» cambian de mes. Las citas que se
repiten no salen en el calendario porque no tienen un día fijo.

En la web pública, cada cita con fecha que aún no ha pasado lleva el
enlace **«Añadir a mi calendario»**: descarga un archivo que abre Google
Calendar, el móvil o Outlook. Se genera solo con la fecha, la hora, el lugar
y la descripción de la cita.

1. Pestaña **Agenda** › **«Añadir cita»** (o pulsa un día del calendario).
2. Rellena:
   - **Fecha** y **Título**: obligatorios.
   - **Hora**: por ejemplo `18:00`.
   - **Lugar**: sala, dirección y localidad.
   - **Enlace**: si hay una página de la web que lo explique, su nombre
     (por ejemplo `proyecto-marcha-por-la-salud.html`), o una dirección
     completa (`https://...`). Si no hay, déjalo vacío.
   - **Descripción**: una o dos frases.
3. **Cartel o foto** (opcional): «Añadir foto». Se verá junto a la cita.
4. Pulsa **«Vista previa»** en la barra de abajo y, si está bien, **«Publicar»**.

Para cambiar una cita, pulsa en ella para abrirla, cambia lo que haga falta
y guarda. Para quitarla, ábrela y pulsa «Quitar esta cita».

Las citas pasadas se mueven solas a «Últimas fechas» y a los 6 meses dejan
de verse. No hace falta borrarlas. Si en 12 meses no hay ninguna cita con
fecha, la Agenda se oculta sola del menú, para que la web no parezca
abandonada.

**Citas que se repiten** (cafés, talleres, Jornadas de cada año): se
muestran siempre, en el orden de la lista. Cámbialas solo si cambia la
actividad.

## Prensa: apariciones en medios

Pestaña **Prensa** (administradoras, editoras y trabajo social). Cada aparición
lleva año y mes (`2026-10`, o solo el año si no se sabe el mes), medio,
título y dirección `https://`. Salen en la página Prensa agrupadas por años,
y las cinco más recientes salen solas en Sensibilización: ya no hay que
apuntarlas en dos sitios. Los datos están en `datos/prensa.json`. Solo van
noticias en las que AMAC-GEMA es protagonista u organizadora; conviene
apuntar también cada una en `FUENTES-PRENSA.md`.

## Añadir una noticia a Actualidad

1. Pestaña **Actualidad** › **«Añadir noticia»**. La fecha de hoy ya viene
   puesta: cámbiala si la noticia es de otro día.
2. **Título** y **Texto** de dos o tres frases: qué pasó, cuándo y dónde.
3. **Página relacionada**: la página de la web sobre esa actividad, si la
   hay.
4. **Fuentes**: si ha salido en prensa, «Añadir fuente» con el medio y la
   dirección de la noticia. Da credibilidad y ayuda en Google.
5. **Fotos** (hasta 8): «Añadir fotos» y elige una o varias del móvil o del
   ordenador. Debajo de cada una, escribe **qué se ve** (por ejemplo «Socias
   en el stand de la Marcha, en el Parque Grande»): lo leen las personas que
   no ven bien y Google. Sube solo fotos en las que todas las personas que
   salen hayan dado permiso.
6. **«Vista previa»** y **«Publicar»**.

### Crónicas de lo que ya ha pasado

Cuando una cita de la Agenda ya ha pasado y no tiene noticia, la pestaña
Actualidad lo avisa con un número, por ejemplo «Actualidad (1)», y arriba
aparece **«Citas que ya han pasado»**:

- **«Escribir la crónica»** crea una noticia con la fecha, el título y el
  enlace de la cita. Cuenta cómo fue y añade fotos. Al publicarla, la cita
  de la Agenda enlaza con ella («Lee cómo fue»).
- **«No hace falta»** la quita de la lista para siempre (al guardar).

Se sugieren las citas de los últimos 6 meses.

### Noticias a partir de Instagram y Facebook

En Actualidad aparece también **«Publicado en Instagram y Facebook»**: las
publicaciones de los últimos 60 días de las cuentas de la asociación que aún
no están en la web. Lo publicado a la vez en las dos redes sale una sola
vez.

- **«Crear noticia»** copia la fecha, el texto (sin emojis ni etiquetas #),
  hasta 8 fotos y el enlace a la publicación como fuente. El título es la
  primera frase. **Repásalo antes de guardar:** lo que se escribe para las
  redes no siempre sirve tal cual para la web. Escribe qué se ve en cada
  foto y guarda.
- **«No hace falta»** la quita de la lista para siempre (al guardar).

La lista se actualiza cada hora como mucho.

Las tres últimas noticias salen en la portada. Si en 12 meses no hay
ninguna, Actualidad se oculta sola. Mejor seis noticias al año de verdad
que una al mes de relleno.

## Manualidades: fotos de los detalles

Para las voluntarias de manualidades. Las fotos salen en la página
[Regalos solidarios](https://mujerycancer.org/como-ayudar-regalos.html),
en «Detalles que hemos preparado», agrupadas por tipo de detalle (Tres en
raya, Bolsas de tela, Llaveros…). Cada tipo sale con su título, un texto
corto y sus fotos en pequeño; al pulsar una foto se ve en grande con su
descripción.

**Tipos de detalle.** Arriba de la pestaña está la lista de tipos, en el
orden en que salen en la página:

- **«Añadir un tipo»**: escribe el título y, si quieres, un texto corto.
- Cambia el título o el texto de cualquier tipo cuando quieras.
- **«Subir» / «Bajar»** cambian el orden.
- **«Quitar»** solo funciona si el tipo no tiene fotos: pásalas antes a
  otro tipo o quítalas.

**Fotos.**

1. **«Añadir fotos»**. Se pueden elegir varias a la vez, también desde el
   móvil. Las nuevas salen las primeras de su tipo.
2. En cada foto, elige el **tipo de detalle** y cuenta **qué es** (por
   ejemplo «Bolsitas de tela para una boda»). Las dos cosas son
   obligatorias: la descripción sale al ampliar la foto y es lo que oye
   quien no puede verla.
3. **«Vista previa»** y **«Publicar»**.

Para quitar una foto de la web: «Quitar» y guardar.

Si en el detalle aparecen nombres o datos de una familia (en una tarjeta,
por ejemplo), pide permiso antes de publicar la foto.

## Textos médicos: revisión por una profesional

Para una oncóloga, ginecóloga u otra profesional que revise los textos de
salud. Tiene su propio usuario y solo ve **«Textos médicos»**, **«Páginas
médicas»** y «Mi contraseña». «Textos médicos» son las preguntas de
[Información médica](https://mujerycancer.org/preguntas-frecuentes.html) en
Preguntas frecuentes; «Páginas médicas» son las 22 páginas de «Hablando de
cáncer» (mama, ginecológico y generales).

1. Pestaña **«Textos médicos»**. Cada pregunta se abre para cambiar la
   pregunta y la respuesta. «Añadir pregunta» y «Quitar esta pregunta»
   funcionan igual que en la Agenda. El título de cada sección se cambia
   en su cuadro, «Quitar sección» la quita con todas sus preguntas, y
   «Añadir sección» (abajo) crea otra.
2. Un enlace dentro de una respuesta se escribe `[texto](pagina.html)`
   (una página de la web) o `[texto](https://...)`. Si está mal escrito, el
   editor lo dice al guardar.
3. **«Vista previa»** y **«Publicar»** publica los cambios, sin firmar la
   revisión.
4. **«Marcar como revisada…»** (abajo del todo) abre la vista previa y
   **«Publicar y marcar como revisada»** guarda y firma: la
   página muestra «Respuestas revisadas por *Nombre*, *cargo* · Última
   revisión: *mes y año*», y el aviso de arriba dice que esa parte está
   revisada.

### Páginas médicas

1. Pestaña **«Páginas médicas»**. Primero se elige la **categoría** (Cáncer
   de mama, Cáncer ginecológico, Aspectos generales, Vivir con el cáncer o
   Servicios de la asociación) y luego la **página**. Cada categoría dice
   cuántas páginas tiene pendientes de revisar y cuántas revisadas, y la lista
   de páginas las separa en **«Pendientes de revisar»** y **«Revisadas»** (con
   el nombre de quien las firmó). Una etiqueta de color repite el estado
   dentro de la página. Las fichas de servicios van aparte, porque no se
   firman. Quien solo tiene una categoría la ve ya elegida.
2. Cada párrafo, elemento de lista, título o pregunta es un cuadro de texto.
   Los que se cambian se marcan en rosa. Enlaces: `[texto](pagina.html)`;
   negrita: `**así**`; cursiva: `*así*`.
3. **«Vista previa»** enseña la página con los cambios marcados con una
   línea de puntos; **«Publicar»** los publica y borra la revisión de esa
   página. **«Marcar como revisada…»** y luego **«Publicar y marcar como
   revisada»** guarda y firma la página
   entera: sale «Revisado por *Nombre*, *cargo*», el aviso de IA deja de
   salir y los datos para Google (`MedicalWebPage`) llevan quién y cuándo.
4. **Añadir texto.** Debajo de cada cuadro hay un desplegable «Añadir
   debajo…» con lo que cabe en ese sitio: un párrafo, un elemento de lista
   (solo debajo de otro elemento), un título o subtítulo (en el cuerpo de
   la página) o una pregunta desplegable con su respuesta. Lo nuevo sale con
   borde discontinuo; «Quitar» lo descarta.
5. **Quitar texto.** «Quitar» en un párrafo, elemento de lista, título o
   pregunta desplegable (se va la pregunta entera). No deja quitar el único
   elemento de una lista ni un título que otras páginas enlazan por dentro
   (ve un aviso): eso lo hace una administradora.
6. **Página nueva.** «Nueva página»: sección (mama, ginecológico o aspectos
   generales), título, descripción corta y primer párrafo. **«Vista previa»**
   enseña cómo quedará, con la cabecera y el menú de su sección, y
   **«Crear la página»** la crea. El servidor crea
   el archivo, la pone en el menú de la sección y en su portada, y la deja
   abierta para seguir añadiendo texto. Su nombre sale del título y no puede
   repetir el de otra página.
7. **Borrar página.** Solo las creadas desde el editor (llevan `creada: editor`
   en la cabecera), y solo si ninguna otra página de «Hablando de cáncer» las
   enlaza. Se borra el archivo y su fila en el menú y en la portada. Las
   páginas de siempre las borra una administradora, porque otros sitios
   (la portada de Hablando de cáncer, `scripts/build.py`...) las nombran.

Lo que no se puede hacer desde aquí: imágenes, botones, tarjetas, tablas y los
textos con marcadores especiales (algunos botones, la guía de enlaces, el
correo de trabajo social). Esos bloques no salen en la lista. Una página
nueva entra sola al final de «Anterior / Siguiente» de su sección (por orden
alfabético si hay varias; lo hace `ampliar_recorridos` en `scripts/build.py`).
No sale en la portada de Hablando de cáncer: si interesa, lo añade una
administradora.

La firma va en la cabecera de la página (`revision:`), como ya hacía el
build; el editor la escribe en el archivo `pages/hablando-de-cancer/...`.
Las cinco páginas sin contenido médico propio (portada de Hablando de
cáncer, Aspectos generales, Cáncer de mama, Cáncer ginecológico y Glosario)
no aparecen.

## Profesionales: su ficha y sus páginas de salud

Usuarios con alcance limitado a unas páginas, que solo ven **«Páginas médicas»** y «Mi
contraseña». Cada uno edita su ficha de servicio (la página de «Qué
hacemos») y las páginas de salud que son sobre todo de su especialidad:

| Permiso | Ficha | Páginas de salud |
|---|---|---|
| Trabajo social | Trabajo social | Aspectos sociales |
| Psicooncología | Apoyo psicológico | Aspectos psicológicos, Familiares |
| Fisioterapia | Fisioterapia y linfedema | Linfedema |
| Ginecología | (no tiene) | Ovario, Endometrio, Cuello de útero, Vulva y vagina, Prevención ginecológica, Mujeres jóvenes, Sexualidad |
| Nutrición | (no tiene) | Alimentación y ejercicio |
| Oncología | (no tiene) | Las 5 de cáncer de mama (Síntomas, Diagnóstico, Tratamiento, Cáncer avanzado, Prevención), las 3 de Aspectos generales, Después del tratamiento y Me acaban de diagnosticar |

Entre estos permisos se reparten las 22 páginas de salud sin repetir ninguna.
«Revisión médica» edita todas, para una revisora general o para suplir a alguien.

Criterio: solo páginas donde casi todo es de su área. Las páginas mezcladas
las revisa quien lleva la parte médica (la revisora médica o una
administradora), porque firmar «Revisado por» una fisioterapeuta en una
página que habla también de fármacos o de fertilidad sería engañar. Por eso
no están, por ejemplo, Después del tratamiento (revisiones médicas y vuelta al trabajo),
Alimentación y ejercicio (casi todo es nutrición) ni Me acaban de
diagnosticar (esta la lleva quien revise lo oncológico, es decir, la revisora
médica). **Ginecología** es el permiso para una ginecóloga: sin ficha (no es
un servicio de la asociación) y solo con lo ginecológico; una oncóloga o una
revisora médica general usa «Revisión médica», que edita todo. Cada página
guarda una sola firma, la de la última revisora: conviene no repartir la
misma página entre dos. Una página nueva creada en la sección ginecológica
no entra sola en la lista de Ginecología. Para cambiar la lista, `PAGINAS_DE_ROL` en
`editor-servidor/paginas.js`.

- Editan igual que la revisora médica (cambiar, añadir y quitar textos), pero
  **no** crean ni borran páginas.
- En una página de salud pueden **«Marcar como revisada y publicar»**: sale
  «Revisado por *nombre*, *cargo*» con su cargo, y cualquier cambio sin marca
  borra la firma.
- En su **ficha** no firman: la web no muestra revisión en esas páginas.
- El servidor lo comprueba: si intentan abrir otra página, crear o borrar, o
  entrar en Actualidad, Manualidades, Textos médicos, usuarios o visitas, recibe un
  403.

### Trabajo social, Psicooncología y Fisioterapia: actividades, redes y materiales

**Trabajo social** lleva las redes sociales, así que además de su ficha edita
la **Agenda**, **Actualidad** (con las sugerencias de Instagram y Facebook) y
**Prensa** de la asociación, igual que una editora (pero no Manualidades).

**Psicooncología y Fisioterapia**, que trabajan en la asociación, tienen la
pestaña **Mis actividades**; y las tres tienen **Materiales**:

- **Mis actividades** (solo psicooncología y fisioterapia): es el mismo
  formulario que la Agenda (citas con fecha y citas que se repiten), pero cada
  una guarda lo suyo en `datos/actividades-<permiso>.json`. No pueden tocar
  la agenda de la asociación ni las actividades de otra. La web las junta en Agenda, en
  Próximas fechas y en la portada, y cada una sale con «Con el servicio de
  fisioterapia» (o el que sea). También tienen su botón «Añadir a mi
  calendario». Antes de publicar ven la vista previa de sus actividades.
- **Materiales**: suben PDF (guías de ejercicios, documentos, trámites; unos
  10 MB como máximo cada uno) con un título y una descripción. Salen en su
  ficha, en un bloque «Para descargar» (si no hay ninguno, no sale nada).
  Los PDF viven en `docs/materiales/<permiso>/` y la lista en
  `datos/materiales-<permiso>.json`. Quitar un material borra el PDF.
  **Todo es público**: lo descarga cualquiera, sea socia o no. Ocultarlo
  solo a socias exigiría una clave de socias que el servidor comprobase; hoy
  no existe. Por eso el editor avisa de no subir datos de pacientes.

La ficha de cada una lleva la marca `{{MATERIALES:<permiso>}}` al final: no la
borres al editar la página a mano.

La administradora los crea en «Editoras» con el permiso que corresponda y
pone **nombre** (como debe salir, por ejemplo «Lucía Gómez») y **cargo**
(«fisioterapeuta de AMAC-GEMA»). Sin los dos datos no se crea.

### Reglas del servidor (en ambas)

Reglas que aplica el servidor, no solo el formulario:

- La revisión la escribe solo el servidor, con el nombre y el cargo del
  usuario y la fecha de hoy. Nadie puede ponerla a mano.
- Si el texto de una sección médica cambia sin marcarla (lo cambie quien lo
  cambie, también una administradora), la revisión anterior se borra:
  ya no vale. La revisora la vuelve a marcar.
- En «Textos médicos» la revisora cambia las preguntas de las secciones
  médicas de Preguntas frecuentes y puede añadir, renombrar y quitar
  secciones médicas (las que crea siempre son médicas). Lo demás de la
  página (horario, servicios...) no lo puede tocar. Una administradora
  también puede crear secciones normales; al crear una, el editor le
  pregunta si es médica. Las secciones no pueden repetir título ni quedar
  sin preguntas.
- En las páginas médicas, cada texto se comprueba contra lo que hay
  guardado: si alguien ha cambiado la página mientras tanto, el editor
  pide recargar.

La administradora crea el usuario en «Editoras» con el permiso **«Revisión
médica»**, y pone el **nombre** (como debe salir, por ejemplo «Dra. Ana
López») y el **cargo**. Sin esos dos datos no se crea: son lo que aparece
en la web como «Revisado por». Lo ideal es hacerlo solo con quien haya
aceptado aparecer así.

## Si algo sale mal

- **El editor dice qué falta** (por ejemplo «falta el título»): complétalo
  y vuelve a guardar.
- **«Otra persona ha guardado cambios mientras editabas»**: recarga la
  página y vuelve a hacer tu cambio.
- **No se ve el cambio en la web:** espera 2 o 3 minutos y recarga con
  Ctrl + F5.
- **Una foto no se sube:** comprueba la conexión, quítala y vuelve a
  añadirla. Las fotos se reducen solas antes de subirlas: no hace falta
  prepararlas.
- **Has olvidado la contraseña:** pide a quien lleva la web que te ponga
  una nueva.
- Todo lo que se guarda queda registrado con tu usuario: se puede ver quién
  cambió qué y volver atrás.

## Para quien administra (crear y borrar usuarios)

Las administradoras ven además la pestaña **«Editoras»**:

- **Crear un usuario:** usuario (sin tildes ni espacios, por ejemplo
  `maria.lopez`), una contraseña provisional y los permisos. *Editora*
  edita Agenda, Actualidad y Manualidades. *Manualidades* solo ve esa
  pestaña: es para las voluntarias que suben las fotos de los detalles.
  *Administradora* además crea y borra usuarios.
  Pásale el usuario, la contraseña y la dirección del editor. Ella la puede
  cambiar luego en «Mi contraseña».
- **Cambiar los permisos:** elígelos en el desplegable de su fila. Se
  aplican al momento y no cambian su contraseña. Los tuyos no se pueden
  cambiar desde tu usuario (así nunca te quedas sin acceso): pídeselo a
  otra administradora.
- **Editar nombre, cargo o contraseña:** «Editar» junto a su nombre. Para las
  revisoras el nombre y el cargo son lo que sale en «Revisado por», y no se
  pueden dejar vacíos. Tu propia fila también tiene «Editar» (nombre y
  cargo; tu contraseña la cambias en «Mi contraseña»).
- **Contraseña olvidada:** «Editar» y escribe una contraseña nueva (8
  caracteres o más). Sustituye a la anterior; díselo por un medio seguro y
  que la cambie luego en «Mi contraseña».
- **Quitar el acceso:** «Borrar» junto a su nombre. Deja de poder entrar al
  momento.

## Visitas: cuánta gente entra y qué miran más

Las administradoras ven la pestaña **«Visitas»**. Muestra, para los últimos
7 días, 30 días, 3 meses o 1 año:

- **Visitas**: personas que entran en la web (aunque abran varias páginas).
- **Páginas vistas**: cada página que se abre.
- **Clics que ayudan**: cuántas veces se ha pulsado el teléfono, el correo o
  la descarga del tríptico, y desde qué páginas. Cuenta la pulsación, no si
  luego se hizo la llamada o se envió el correo.
- **Visitas por día**: un gráfico de barras; pasa el ratón o el dedo por una
  barra para ver el día.
- **Apartados más vistos**: Portada, Quiénes somos, Qué hacemos, Hablando de
  cáncer, Cómo ayudar, etc.
- **Páginas más vistas**: las 25 primeras, con su enlace.

Además de las cifras de arriba, el panel enseña:

- **Estado del sistema** (arriba del todo, con «Comprobar ahora»): si
  funcionan los usuarios del editor, el contador, la conexión con GitHub
  (guardar cambios), la última publicación de la web y Instagram/Facebook.
  En rojo = algo falla y lo explica; en amarillo = aviso, no urgente.
- **Comparativa**: cada cifra dice cuánto sube o baja respecto al mismo
  número de días anteriores.
- **Cuándo nos visitan**: por día de la semana y por hora (hora de España).
- **De dónde llegan**: buscadores, redes sociales, otras webs o directo.
  Solo se guarda el tipo de web o su dominio, nunca la dirección completa.
- **Desde qué dispositivo**: móvil, tablet u ordenador, según el ancho de la
  pantalla.
- **Páginas menos vistas**: las que casi nadie abre, para saber qué enlazar
  mejor.
- **Descargar CSV**: el periodo elegido, para abrir en Excel o LibreOffice.

Es un contador anónimo hecho para la asociación: solo guarda «esta página se
ha visto N veces este día». No usa cookies, no guarda la dirección IP ni
nada que identifique a nadie, no cuenta robots ni a quien tiene activado «No
rastrear» en el navegador, y no cuenta las visitas desde el editor. Como no
identifica a las personas, una misma persona que entre desde otro
dispositivo, o después de cerrar el navegador, cuenta como otra visita.
Las cifras cuentan desde que se activó; no hay datos de antes.

## Para quien lleva la web (parte técnica)

Cómo funciona:

- `admin/` (en la web) es el formulario. No habla con GitHub: habla con el
  **servidor del editor**, una función gratuita en Cloudflare
  (`editor-servidor/worker.js`), en
  <https://editor-amacgema.portodoloalto.workers.dev>.
- El servidor comprueba usuario y contraseña. Las contraseñas se guardan
  cifradas (PBKDF2) en Cloudflare KV, nunca en claro. Después guarda los
  cambios en `datos/agenda.json`, `datos/actualidad.json`,
  `datos/regalos.json` o `datos/preguntas-frecuentes.json` con un token de
  GitHub que solo conoce él. Cada guardado es un commit en `main`
  («Editor (usuario): cambia ...»), que lanza la publicación.
- El servidor valida lo que llega (fechas, títulos, direcciones de las
  fuentes, descripción de cada foto) y quita campos desconocidos antes de
  escribir.
- **Fotos:** el navegador las reduce a 2000 px (JPEG) y las sube al
  servidor (`/fotos`), que las deja en GitHub como blob suelto. Al guardar,
  entran en el mismo commit que el JSON, en `galeria/noticias/`,
  `galeria/agenda/` o `galeria/regalos/` (`<fecha>-<título o texto>-<id>.jpg`). Las que se quitan en el
  editor se borran en ese commit. `scripts/build.py` hace la miniatura y la
  versión grande (WebP) como con las galerías, y se abren en el mismo visor.
- **Crónicas:** la noticia creada desde una cita guarda `"cita":
  "<fecha>|<título>"`. Con eso la Agenda enlaza la cita con su noticia. Las
  citas descartadas se guardan en `descartadas` de `datos/actualidad.json`.
- **Permisos:** el rol `manualidades` solo puede leer y guardar
  `datos/regalos.json` (y subir fotos). `editora` y `admin`, los tres
  archivos. Lo comprueba el servidor (`PERMISOS` en `worker.js`), no solo
  el formulario.
- Tras 10 contraseñas erróneas seguidas, ese usuario queda bloqueado 15
  minutos.
- `scripts/build.py` convierte los JSON en las páginas y en los bloques de
  la portada. Los JSON también se pueden editar a mano.

### Conectar Instagram y Facebook

El servidor lee las publicaciones con la API oficial de Meta. Hace falta
hacerlo una vez, con alguien que administre las cuentas de la asociación:

1. **Instagram tiene que ser una cuenta profesional** (de empresa o de
   creador). En la aplicación: Configuración › Tipo de cuenta y
   herramientas › Cambiar a cuenta profesional. Es gratis y no cambia nada
   de lo publicado.
2. En <https://developers.facebook.com> › *Mis apps* › *Crear app*, de tipo
   empresa. Puede quedarse en modo de desarrollo: solo lee las cuentas de
   quien la crea.
3. **Instagram:** en la app, añadir el producto *Instagram* › *Configuración
   de la API con inicio de sesión de Instagram* › *Generar token* para la
   cuenta de la asociación. Copiar el token y, desde `editor-servidor/`,
   ejecutar `npx wrangler secret put IG_TOKEN` y pegarlo. El servidor lo
   renueva solo cada 20 días.
4. **Facebook:** en el *Explorador de la API Graph*, con la app elegida,
   pedir un token de usuario con los permisos `pages_show_list` y
   `pages_read_engagement`. Cambiarlo por uno de larga duración (botón
   *i* › *Abrir en la herramienta de token de acceso* › *Ampliar token de
   acceso*). Con ese, consultar `me/accounts`: el `access_token` de la página
   AMAC-GEMA no caduca. Ponerlo con `npx wrangler secret put FB_TOKEN`.

Si solo se conecta una de las dos redes, se lee solo esa. Si una deja de
funcionar (por ejemplo, porque alguien quita los permisos), el editor lo
dice en la caja de sugerencias.

Para comprobarlo sin esperar a la hora de caché:
`/redes?actualizar=1` en el servidor (con sesión iniciada).

Secretos del servidor (Cloudflare › Workers › `editor-amacgema` ›
Settings › Variables, o `npx wrangler secret put NOMBRE` desde
`editor-servidor/`):

| Secreto | Qué es |
|---|---|
| `GITHUB_TOKEN` | Token *fine-grained* de GitHub, solo para el repositorio `amacgema-web`, con **Contents: Read and write**. Cuando caduque, crear otro y volver a ponerlo. |
| `FIRMA` | Texto aleatorio con el que se firman las sesiones. Cambiarlo cierra todas las sesiones abiertas. |
| `IG_TOKEN` | Token de Instagram (ver «Conectar Instagram y Facebook»). Opcional. |
| `FB_TOKEN` | Token de la página de Facebook. Opcional. |
| `CLAVE_ADMIN` | Clave de emergencia para crear una administradora si nadie puede entrar (ver abajo). Guardarla en un gestor de contraseñas. |

Crear una administradora de emergencia:

```
curl -X POST https://editor-amacgema.portodoloalto.workers.dev/inicial \
  -H "Authorization: Bearer CLAVE_ADMIN" \
  -d '{"usuario":"nombre","contrasena":"contraseña-provisional"}'
```

Cambiar el servidor: editar `editor-servidor/worker.js` y, desde esa
carpeta, `npm install` (una vez) y `npx wrangler deploy`. La dirección del
servidor está en `admin/index.html` (`<meta name="servidor-editor">`). Las
webs que pueden usarlo están en `wrangler.toml` (`ORIGENES`).

Probar en local:
1. En `editor-servidor/`, crear `.dev.vars` (no se sube a GitHub) con
   `GITHUB_TOKEN=...`, `FIRMA=...`, `CLAVE_ADMIN=...` y
   `RAMA=una-rama-de-prueba`.
2. `npx wrangler dev --port 8799`.
3. Generar la web, cambiar en `publicar/admin/index.html` la dirección del
   servidor por `http://localhost:8799` y servir con
   `python scripts/servir.py`.

### Activar el contador de visitas

Una sola vez (necesita la cuenta de Cloudflare del editor):

1. `cd editor-servidor && npx wrangler d1 create amacgema-estadisticas`.
   Muestra un `database_id`.
2. En `wrangler.toml`, quita los `#` del bloque `[[d1_databases]]` del final
   y pega ese `database_id`.
3. `npx wrangler deploy`. La tabla se crea sola con la primera visita.

Mientras no se haga, la web funciona igual y la pestaña «Visitas» avisa de
que falta activarlas. El aviso de la web (`ESTADISTICAS_URL` en
`scripts/build.py`) ya está puesto; con `ESTADISTICAS_URL = ""` se desactiva
el contador y las políticas de privacidad y cookies dejan de mencionarlo.
Se conservan 400 días de datos. En el plan gratuito de Cloudflare caben
100.000 visitas al día.
