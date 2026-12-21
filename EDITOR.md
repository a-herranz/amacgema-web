# El editor de la web: Agenda y Actualidad

Guía para quien, en la asociación, añade citas a la Agenda y noticias a
Actualidad. No hace falta saber nada técnico: es un formulario.

**Dirección del editor:** <https://mujerycancer.org/admin/>

Al pulsar «Guardar», la web se vuelve a publicar sola. Los cambios se ven en
la web en unos 2 minutos.

## Antes de la primera vez (una sola vez, con ayuda de quien lleva la web)

1. **Crear una cuenta de GitHub** en <https://github.com/signup>. Es gratis.
   Mejor con un correo de la asociación.
2. **Pedir permiso de edición:** quien lleva la web te añade al proyecto
   (GitHub › proyecto `amacgema-web` › *Settings* › *Collaborators* › *Add
   people*). Te llega un correo de invitación: acéptala.
3. **Crear tu llave de acceso (token)**. Es como una contraseña solo para
   el editor:
   1. Entra en <https://github.com/settings/tokens/new> (token «classic»:
      los de tipo *fine-grained* no sirven para un proyecto de otra persona).
   2. *Note*: `Editor web AMAC-GEMA`.
   3. *Expiration*: la fecha más lejana que deje (un año, o *No expiration*).
   4. Marca solo la casilla **`repo`**.
   5. Pulsa *Generate token* y copia el texto que empieza por `ghp_`. Solo
      se ve una vez.
4. Abre <https://mujerycancer.org/admin/>, pulsa **«Iniciar sesión con un
   token de acceso»** y pega el token. El navegador lo recuerda: las
   siguientes veces entrarás directamente.

El botón «Iniciar sesión con GitHub» no funciona en esta web. Usa siempre
el del token.

**El token es como una contraseña.** No lo mandes por correo ni por
WhatsApp. Si se pierde o se comparte por error, bórralo en
<https://github.com/settings/tokens> y crea otro. Cuando
caduque (GitHub avisa por correo una semana antes), crea uno nuevo igual.

## Añadir una cita a la Agenda

1. En el editor, entra en **Agenda**.
2. En **Citas con fecha**, pulsa **«Añadir cita»**.
3. Rellena:
   - **Fecha** y **Título**: obligatorios.
   - **Hora**: por ejemplo `18:00`.
   - **Lugar**: sala, dirección y localidad.
   - **Enlace**: si hay una página de la web que lo explique, su nombre
     (por ejemplo `proyecto-marcha-por-la-salud.html`), o una dirección
     completa (`https://...`). Si no hay, déjalo vacío.
   - **Descripción**: una o dos frases.
4. Pulsa **Guardar**.

Las citas pasadas se mueven solas a «Últimas fechas» y a los 6 meses dejan
de verse. No hace falta borrarlas.

**Citas que se repiten** (cafés, talleres, Jornadas de cada año): se
muestran siempre, en el orden de la lista. Cámbialas solo si cambia la
actividad.

Si en 12 meses no hay ninguna cita con fecha, la Agenda se oculta sola del
menú, para que la web no parezca abandonada.

## Añadir una noticia a Actualidad

1. Entra en **Actualidad** › **Noticias** y pulsa **«Añadir noticia»**.
2. Rellena la **Fecha**, el **Título** y un **Texto** de dos o tres frases:
   qué pasó, cuándo y dónde.
3. **Página relacionada**: la página de la web sobre esa actividad, si la
   hay.
4. **Fuentes**: si ha salido en prensa, añade el medio y la dirección de la
   noticia. Da credibilidad y ayuda en Google.
5. Pulsa **Guardar**.

Las tres últimas noticias salen en la portada. Si en 12 meses no hay
ninguna, Actualidad se oculta sola.

Mejor seis noticias al año de verdad que una al mes de relleno.

## Si algo sale mal

- **No se ve el cambio:** espera 2 o 3 minutos y recarga la página con
  Ctrl + F5.
- **La web no se ha actualizado y GitHub manda un correo de error:** suele
  ser una fecha mal escrita o un campo obligatorio vacío. Avisa a quien lleva
  la web; todo cambio se puede deshacer.
- Todo lo que se guarda queda registrado: se puede ver quién cambió qué y
  volver atrás.

## Para quien lleva la web

- El editor es [Sveltia CMS](https://github.com/sveltia/sveltia-cms). Se
  carga desde `admin/index.html` y se configura en `admin/config.yml`:
  qué se edita y con qué campos.
- Guarda en `datos/agenda.json` y `datos/actualidad.json`. `scripts/build.py`
  los convierte en las páginas y en los bloques de la portada. También se
  pueden editar a mano.
- Cada «Guardar» es un commit en `main` («Editor: cambia ...»), que lanza
  la publicación.
- Iniciar sesión con GitHub necesitaría un servidor de autorización (OAuth).
  GitHub Pages no lo tiene, así que se entra con un token personal.
- Para quitarle el acceso a alguien, sácalo de *Collaborators*. Su token
  deja de servir para este proyecto.
- Los tokens *fine-grained* (más limitados) solo sirven para proyectos
  propios o de una organización. Si el proyecto pasa a una organización de
  GitHub de la asociación, conviene cambiar el paso 3 a uno *fine-grained*
  con *Contents: Read and write* solo sobre `amacgema-web`.
- Para probar en local: `python scripts/servir.py` y abrir
  <http://localhost:8000/admin/> › «Trabajar con un repositorio local»
  (Chrome o Edge), eligiendo la carpeta del proyecto.
