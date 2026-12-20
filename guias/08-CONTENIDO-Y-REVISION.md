# 8. Guía de contenido y revisión médica

La voz completa, con ejemplos y la lista de palabras a evitar, está en
[GUIA-DE-TONO.md](../GUIA-DE-TONO.md). Esta guía la resume y añade lo que
se refiere a información de salud.

## La idea en una frase

Escribe como hablaría una voluntaria de la acogida a una mujer que acaba de
sentarse enfrente: cerca, sin prisa, diciendo las cosas claras.

## Cómo escribimos

1. **De tú** a quien lee. A la asociación, en primera persona del plural y
   en femenino («estamos», «nosotras»).
2. **Qué pasa, quién lo hace, cuándo y dónde**, antes que para qué sirve.
3. **Frases cortas**, una idea por frase.
4. **Palabras de la calle.** Una palabra médica se explica la primera vez
   o se enlaza al glosario.
5. **Situaciones concretas**, no categorías: «si no duermes desde el
   diagnóstico».
6. **Mostrar, no decir cómo somos.** No escribir «cálidas» ni «de
   referencia»: poner un dato real.
7. **Sin presionar.** Nada de «guerreras», «batallas» ni «tú puedes con
   todo». Nunca prometer resultados.
8. **Nada inventado.** Cifras, citas, nombres y fechas solo si son reales y
   comprobables. Mejor no poner un dato que poner uno dudoso.

Detalles de estilo: sin raya larga (—), comillas «así», horas «9:00»,
teléfono «976 297 764», miles con punto «2.500». Botones que dicen lo que
pasa («Pide cita con la fisioterapeuta»). Un botón principal por pantalla.
Títulos que dicen qué hay.

Antes de publicar, **léelo en voz alta**. Si suena a folleto, vuelve a
escribirlo.

## Contenido de salud: reglas propias

Una página de Hablando de cáncer puede cambiar lo que decide una persona.
Se trata con más cuidado que el resto.

1. **Informamos, no diagnosticamos ni recomendamos tratamientos.** Cada
   página debe recordar que para cada caso vale lo que diga el equipo médico
   (hoy lo hacen pocas páginas: conviene extenderlo).
2. **Cada afirmación médica tiene una fuente fiable**: guías de sociedades
   científicas (SEOM, GEICAM, OMS), AECC, hospitales públicos. Las fuentes
   se anotan en el registro de `PENDIENTES.md` y en `FUENTES-PRENSA.md` si son
   noticias sobre la asociación.
3. **Sin lenguaje que culpabilice.** «Haber tenido muchas parejas sexuales,
   porque aumenta la exposición al virus», no «promiscuidad». Los factores de
   riesgo se dicen sin juzgar.
4. **Sin cifras de supervivencia sin fuente y fecha**, y con cuidado: pueden
   asustar. Se explican con contexto.
5. **Fecha de actualización y revisión**: una página médica antigua resta a
   toda la web. Cada página se repasa al menos una vez al año.
6. Hablamos de **mujeres, de sus familias y de lo cotidiano**: pelo, sueño,
   trabajo, pareja, miedo. No solo de células.
7. Las cosas que la asociación no sabe, se dicen: «pregunta a tu
   oncóloga».

## La inteligencia artificial en el contenido

Parte de los textos de «Hablando de cáncer» se redactaron con ayuda de IA y
**todavía no los ha revisado un profesional**. Hay que decirlo, siempre.

| Situación | Qué se hace |
|---|---|
| Página redactada con IA, sin revisar | `aviso: ia` en su bloque de metadatos (muestra el aviso de `templates/aviso-ia.html`) **y** una línea en el registro de revisión de `PENDIENTES.md` |
| Página revisada por una profesional | `revision: Dra. Nombre Apellido, oncóloga del Hospital Miguel Servet · 2027-03` |

Al poner `revision:`, el build:

- muestra al final «Revisado por…» con el cargo y la fecha;
- quita el aviso grande de IA (queda mencionado en esa misma línea) y los
  avisos pequeños de los recuadros;
- añade `reviewedBy` y `lastReviewed` a los datos para Google
  (`MedicalWebPage`).

Después, **se anota la revisión en el registro de `PENDIENTES.md`**.

**Orden de revisión recomendado**: Me acaban de diagnosticar, Diagnóstico,
Tratamiento y Linfedema; luego los tipos de cáncer; al final lo demás.

Reglas sobre el uso de IA al escribir:

- La IA puede ayudar a ordenar o a proponer. **Nunca se publica sin leerlo,
  contrastarlo y adaptarlo al tono.**
- Nunca se inventan citas, nombres, cifras ni testimonios.
- Las citas de la presidenta y de las socias son **reales y se copian tal
  cual**, con permiso.

## Personas reales y permisos

- **Fotos, nombres e historias de personas**: solo con **permiso por
  escrito** (guía 3).
- Las historias de socias se cuentan con su ayuda, en su voz y con su
  aprobación del texto final.
- No se publican datos de salud de nadie reconocible.

## Datos que se repiten en muchas páginas

Dirección, teléfono, horario y correo salen en el pie, la portada, Contacto,
las páginas legales y los datos para Google. Se cambian **siempre en todos
sitios a la vez** (`templates/footer.html`, `pages/index.html`,
`pages/contacto.html`, `data-horario`, `templates/correos.txt` y
`datos_estructurados` en `scripts/build.py`).

- Teléfono: **976 297 764**
- Correo: **amacgema@gmail.com**
- Dirección: **Plaza del Pilar, 14, 1º izquierda, 50003 Zaragoza**

El horario actual está en [PENDIENTES.md](../PENDIENTES.md) (punto 3), donde
consta cómo se unifica.

## Antes de publicar un texto

- [ ] ¿Suena a lo que dirías en la acogida?
- [ ] ¿Dice qué pasa, quién, cuándo y dónde?
- [ ] ¿Cada palabra médica está explicada o enlazada al glosario?
- [ ] ¿Cada cifra y cada cita son reales y comprobables?
- [ ] ¿Sin «guerreras», sin promesas, sin culpar?
- [ ] ¿Sin palabras de la lista de GUIA-DE-TONO.md?
- [ ] ¿Está el aviso de IA o la revisión que toca, y registrado?
- [ ] ¿Título de 30 a 70 caracteres y descripción de 70 a 160?
- [ ] ¿Se ha anotado en `FUENTES-PRENSA.md` toda fuente externa nueva sobre
      AMAC-GEMA?
