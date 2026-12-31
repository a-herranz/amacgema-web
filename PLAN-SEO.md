# Plan de SEO y posicionamiento a largo plazo (2027-2028)

Objetivo: que una mujer de Aragón que acaba de recibir un diagnóstico, o su
familia, encuentre AMAC-GEMA en Google y en Google Maps, confíe en lo que lee
y llame o escriba. No se trata de tener muchas visitas, sino de que lleguen
las personas a las que la asociación puede ayudar.

Este plan empieza el día en que la web se publique en mujerycancer.org (ver
[PUBLICAR-EN-DOMINIO.md](PUBLICAR-EN-DOMINIO.md)). Lo que es solo de la
asociación está marcado con **(asociación)**.

## Punto de partida (diciembre de 2026)

- **Técnica, bien:** Lighthouse 98-100, canonical, sitemap con fechas,
  datos estructurados (asociación, rutas, preguntas frecuentes, eventos),
  títulos y descripciones revisados, redirecciones de la web antigua.
- **Visibilidad, nula:** la web está en una dirección provisional, sin Search
  Console, sin ficha de Google Maps y sin estadísticas. Google no la muestra.
- **Activo principal sin usar:** mujerycancer.org, de 2004, con enlaces de
  años (Ayuntamiento, prensa, otras asociaciones).
- **Punto débil:** el contenido de salud no tiene revisión profesional, y
  Google exige más a las webs de salud que a ninguna otra.

## Las búsquedas que importan

Tres tipos, por orden de importancia para la asociación:

| Tipo | Ejemplos | Página que debe salir |
|---|---|---|
| **Local: busco ayuda** | asociación cáncer de mama Zaragoza · apoyo psicológico cáncer Zaragoza · fisioterapia linfedema Zaragoza · pelucas oncológicas Zaragoza · voluntarias hospital cáncer de mama | Portada, Qué hacemos, cada servicio, Contacto, ficha de Google Maps |
| **Me acaban de diagnosticar** | qué hacer tras diagnóstico cáncer de mama · preguntas para el oncólogo · estadios cáncer de mama · ganglio centinela qué es | Primeros pasos, Diagnóstico, Tratamiento, Glosario |
| **Información general** | síntomas cáncer de ovario · autoexploración mamaria · linfedema brazo · cáncer de endometrio sangrado | Páginas de Hablando de cáncer |

Las de tipo general compiten con la AECC, la SEOM y los hospitales: no son
la prioridad. Las locales sí se pueden ganar, y son las que traen socias.

**Títulos de pestaña con la búsqueda** (dic. 2026): cada página de
Hablando de cáncer y de servicios lleva en su `title:` la frase que la
gente escribe («Síntomas del cáncer de mama», «Cáncer de ovario: síntomas,
diagnóstico y tratamiento»), no solo el nombre del apartado. El título
visible de la página (el `<h1>`) no cambia.
Medida orientativa: título de 30 a 70 caracteres y descripción de 70 a
160 (Google corta lo que pasa de ahí). Revisado en dic. 2026: todas
cumplen salvo Aviso legal, que no importa.

**Una página por búsqueda.** Si dos páginas compiten por lo mismo (por
ejemplo, Diagnóstico y Cómo se diagnostica), Google duda entre ellas. Cada
página nueva o cambio grande se comprueba contra esta tabla.

## Fase 1 · Primer mes tras el cambio de dominio

**El cambio se hizo el 21 de diciembre de 2026**: la web ya está en
https://mujerycancer.org/ (ver [PUBLICAR-EN-DOMINIO.md](PUBLICAR-EN-DOMINIO.md)).

Objetivo: que Google conozca la web y la asocie con la asociación.

- [ ] **Search Console**: con la cuenta de la asociación,
      `amacgema@gmail.com`. Propiedad de dominio (su TXT va en *Entradas DNS*
      de Arsys), enviar `sitemap.xml`, pedir la indexación de la portada y de
      las diez páginas principales. Quien lleve la web puede entrar como
      usuario añadido, sin compartir la contraseña.
- [ ] **Bing Webmaster Tools**: importar desde Search Console (cinco minutos;
      Bing alimenta también a otros buscadores y asistentes).
      Adelantado (21 dic. 2026): Bing ya conoce las 64 páginas del sitemap por
      IndexNow (clave publicada en la raíz; `python scripts/indexnow.py`, o
      con nombres de página para avisar solo de esas). Usarlo tras cambios de
      verdad, no en cada publicación.
- [x] **Velocidad y calidad técnica en el dominio** (Lighthouse en móvil,
      21 dic. 2026): portada, Me acaban de diagnosticar, Hablando de cáncer,
      Contacto y Agenda dan 95-100 en rendimiento y 100 en accesibilidad,
      buenas prácticas y SEO (LCP 1,5-2,4 s, CLS 0). Lo que queda es menor:
      caché de 10 minutos (límite de GitHub Pages, ver
      [LIMITES-GITHUB-PAGES.md](LIMITES-GITHUB-PAGES.md)) y unos 10 KB de CSS
      sin minificar. Repetir si se añaden fotos grandes o scripts.
- [x] **Google Business Profile** (verificada por llamada, dic. 2026; falta completar descripción, servicios y fotos) **(asociación; no depende del dominio, se puede hacer ya: guía paso a paso en [GOOGLE-MAPS.md](GOOGLE-MAPS.md))**: categoría «Asociación
      benéfica» o «Grupo de apoyo»; dirección exacta («1º izquierda»),
      horario, teléfono, web, servicios, 10 fotos reales de la sede y del
      equipo. Con la cuenta `amacgema@gmail.com`. Verificación por carta o vídeo:
      puede tardar semanas, empezar ya.
- [ ] **Estadísticas (GoatCounter)** **(asociación crea la cuenta, con
      `amacgema@gmail.com`)**: ya
      cuenta las llamadas, los correos y las descargas del folleto.
- [ ] **Mismos datos en todas partes** **(asociación)**: nombre, dirección,
      teléfono y web idénticos en FECMA, el Gobierno de Aragón, Facebook, Instagram y Google Maps (el
      Ayuntamiento dice «3º C» y se deja así).
- [ ] **Vigilar la web antigua** en Search Console: el informe de páginas no
      encontradas dirá qué direcciones antiguas siguen recibiendo visitas;
      añadir regla en `WEB_ANTIGUA` a las que falten.
      Preparado (dic. 2026): las páginas `.php` de 2011-2019 con número
      (`seccion.php?ID=99`, `noticia.php?ID=129`...) llevan a su página
      equivalente (`WEB_ANTIGUA_ID` en `build.py`): temas médicos, premios,
      Jornadas, Marcha, «Yo me muevo», Contigo. Las demás, a la Agenda o a
      la portada.

## Fase 2 · Meses 1 a 3: confianza (lo que más pesa en salud)

Google valora en las webs de salud quién escribe, quién revisa y si la
entidad es real y reconocida.

- [ ] **Revisión profesional** **(asociación)** de las páginas de Hablando de
      cáncer, empezando por Primeros pasos, Diagnóstico, Tratamiento y
      Linfedema. Al revisar cada una, poner `revision:` en su cabecera.
- [x] **«Revisado por» visible y en los datos para Google** (preparado en dic. 2026; sale solo al poner `revision:`): nombre, cargo y
      fecha al final de cada página, y en sus datos estructurados
      (`MedicalWebPage` con `reviewedBy` y `lastReviewed`). Técnico: preparar
      ya la plantilla para que salga sola al rellenar `revision:`.
- [ ] **Quitar el aviso de IA** de cada página en cuanto esté revisada.
- [ ] **Página de equipo con nombre y cara** **(asociación, fotos y permisos)**:
      psicooncóloga, fisioterapeuta, trabajadora social, junta. Datos
      estructurados `Person` enlazados a la asociación.
- [ ] **Actualizar lo antiguo**: Tratamiento sin inmunoterapia, factores de
      riesgo revisados. Una página desfasada resta a toda la web.
      Hecho en parte (dic. 2026): Tratamiento ya menciona la inmunoterapia.
      Los factores de riesgo los tiene que revisar un profesional.
- [x] **Ficha de la asociación más completa para Google** (dic. 2026):
      fundadoras, premios, redes de las que forma parte y un identificador
      común que enlaza la ficha con las páginas médicas y los eventos. Los
      datos salen de Historia y de Equipo y organización (`datos_estructurados`
      en `build.py`): si cambian allí, cambiarlos también ahí.
- [x] **Wikidata** (creada en dic. 2026: Q143453559, ya enlazada en `sameAs`): crear la ficha de AMAC-GEMA (fundación, sede, web, redes)
      y enlazarla desde los datos de la asociación (`sameAs`). Ayuda a que
      Google la reconozca como entidad. Wikipedia solo si fuentes de prensa
      independientes lo justifican, y escrita por alguien ajeno a la
      asociación.

## Fase 3 · Meses 3 a 12: autoridad local y contenido vivo

### Enlaces (lo que más mueve el posicionamiento)

**Descartado en dic. 2026: la asociación no enviará correos pidiendo enlaces.** Solo
quedan los enlaces que lleguen solos (prensa, Wikidata, redes). Nunca comprar enlaces ni intercambiarlos en masa. Donde ya había
relación se podían pedir **(asociación; lista, correos modelo y datos para Wikidata en [ENLACES.md](ENLACES.md))**. Las noticias y páginas que ya hablan de AMAC-GEMA están en [FUENTES-PRENSA.md](FUENTES-PRENSA.md):

| Quién | Qué pedir |
|---|---|
| Ayuntamiento de Zaragoza | Guía de asociaciones, fichas de subvenciones, noticias de la ciudad |
| Gobierno de Aragón | Cartera de servicios, Salud Informa, programa de detección precoz |
| Hospitales (Miguel Servet, Clínico, Provincial) | Información para pacientes de las unidades de mama y ginecología |
| FECMA, GEPAC, POP, Europa Donna | Listado de asociaciones miembro |
| AECC Zaragoza, ASACO, asociaciones afines | Enlaces recíprocos en recursos |
| Medios (Heraldo, COPE, Aragón TV, Aragón Digital, El Periódico de Aragón) | Que las noticias enlacen a la web; cada nota de prensa con el enlace |
| Empresas colaboradoras (Martín Martín, Ruberte, Pedrola…) | Enlace en su web o en su memoria de responsabilidad social |
| Universidad de Zaragoza | Prácticas de Trabajo Social y Psicología, proyectos |

- [x] **Página «Prensa»** (dic. 2026, [prensa.html](pages/prensa.html); faltan las notas de prensa): notas de prensa, fotos descargables, logo, datos de
      contacto para medios y la cifra clave del año. Los periodistas enlazan
      lo que les ponen fácil.

### Calendario de contenido

Fechas fijas en las que la gente busca y la prensa escribe. Para cada una,
una cita en la Agenda (sale en Google como evento) y, si hay algo que
contar, una entrada breve con fotos:

| Fecha | Ocasión |
|---|---|
| 5 de febrero | Santa Águeda, con mesas informativas (el 4 de febrero, Día Mundial contra el Cáncer, la asociación no hace actividades) |
| Mayo | Día Mundial del Cáncer de Ovario (8 de mayo) · Marcha por la Salud · Jornada de cáncer ginecológico |
| Septiembre | Mes de concienciación del cáncer ginecológico |
| Octubre | 19 de octubre, Día del Cáncer de Mama · Jornada Aragonesa de Cáncer de Mama |
| Cada trimestre | Inicio de talleres y actividades |

- [x] **Sección «Actualidad»** (la web antigua tenía «Noticias» y fue lo más
      visitado): entradas cortas con fecha, foto y enlace a la página que toque.
      Mejor seis al año de verdad que una al mes de relleno.
      Hecho (dic. 2026): [actualidad.html](pages/actualidad.html), con las
      noticias de 2025 y 2026 sacadas de la prensa, cada una con su fuente. Se
      escriben desde el editor de la web (/admin, ver [EDITOR.md](EDITOR.md)); las tres últimas salen en la
      portada y la página se oculta sola si pasa un año sin noticias. Las
      direcciones de «noticias» de la web antigua llevan aquí. Faltan las
      fotos y que la asociación decida quién añade las noticias.
- [ ] **Las Jornadas, cada año en su página** con resumen, vídeo o fotos y
      ponentes: es el contenido que más enlaces y búsquedas atrae.
      Hecho en parte (dic. 2026): la página de la Jornada de cáncer de mama
      recoge las ediciones de 2003 a 2016 recuperadas de la web antigua
      (textos, dípticos y recortes de prensa), con el número de edición
      donde las fuentes lo dan. La de cáncer ginecológico, sus primeras
      ediciones (2016-2018). Faltan las de 2017 a 2024 de mama y de 2019 a
      2024 de ginecológico (preguntado a la asociación).
      Buscado en prensa (dic. 2026): no hay noticias de las ediciones de 2017
      a 2024 de mama ni de 2019 a 2024 de ginecológico; solo puede darlas la
      asociación.
- [ ] **Historias de socias** **(con permiso por escrito)**: el contenido más
      difícil de copiar y el que más confianza da.

### Contenido nuevo que falta (respondiendo a búsquedas reales)

Decidir con los datos de Search Console (qué buscan quienes ya llegan).
Candidatas, por la experiencia de la asociación:
- Imagen y cuidados durante el tratamiento: pelo, pelucas, piel, ropa y
  bañadores adaptados, prótesis (la web antigua lo tenía).
  Hecho en parte (dic. 2026): el apartado «Pelucas, prótesis y cambios
  físicos» de Aspectos sociales recoge lo de la web antigua (caída del pelo,
  prótesis externa o reconstrucción). Una página propia tendría sentido si
  Search Console muestra que se busca.
- Qué llevar al hospital el día de la operación.
- Derechos laborales y trámites, paso a paso (con la trabajadora social).
- Cáncer de mama en hombres (se busca mucho y casi nadie lo explica cerca).

## Fase 4 · Año 2 en adelante

- [ ] **Vídeo**: charlas de las Jornadas y explicaciones cortas de las
      profesionales en YouTube, incrustadas en su página. Google muestra
      vídeos en muchas búsquedas de salud.
- [ ] **Guías descargables** (alimentación, linfedema, primeros pasos), con
      su página HTML: el PDF solo no posiciona.
- [ ] **Revisión anual del contenido médico** (cada página con su fecha de
      última revisión) y de las cifras de la memoria.
- [ ] **Auditoría técnica anual**: enlaces rotos, velocidad, accesibilidad,
      datos estructurados (el flujo «Revisar calidad» ya mide lo técnico cada
      mes).
      Primera revisión hecha (dic. 2026): los 97 enlaces externos responden
      (Facebook rechaza las comprobaciones automáticas, pero los enlaces
      funcionan); cada página indexable tiene un solo título principal y su dirección
      canónica (404, buscador y folleto imprimible llevan noindex); ninguna imagen pasa de 150 KB. Lo más pesado es el PDF de los
      Estatutos (2,7 MB, escaneado; es la única versión que hay y se deja así).

## Medir

Revisión de **30 minutos al mes** (quien edite la web) y **una al trimestre**
con la junta.

| Qué | Dónde | Señal de que va bien |
|---|---|---|
| Búsquedas en que aparece la web y clics | Search Console | Suben las locales («… Zaragoza») |
| Posición en las búsquedas locales de la tabla de arriba | Search Console | Primera página en 6-12 meses |
| Llamadas, cómo llegar y visitas a la web desde Maps | Google Business Profile | Crecen cada trimestre |
| Clics en «Llamar», correos y descargas del folleto | GoatCounter | Crecen |
| Páginas no encontradas | Search Console | Cero, o con su redirección |
| Lo que de verdad importa | Registro de la asociación | ¿Cómo nos conociste? en la acogida: anotar «por internet» |

Expectativa realista: con el dominio antiguo y la ficha de Maps, las
búsquedas con el nombre de la asociación en semanas; las locales de
servicios, entre 3 y 12 meses; las de información general, solo algunas y a
largo plazo.

## Qué no hacer

- Comprar enlaces, publicar en «directorios» de pago o en granjas de
  artículos: Google castiga y en salud no se recupera fácil.
- Contenido médico sin revisar, o textos para buscadores en vez de para
  personas.
- Cambiar direcciones de páginas sin añadir su redirección
  (`REDIRECCIONES` en `build.py`).
- Dos páginas para lo mismo.
- Dejar caducar el dominio, o cambiar los datos de contacto en un sitio y no
  en los demás.

## Quién hace qué

| Tarea | Quién |
|---|---|
| Datos, fotos, permisos, revisión médica, Google Maps, pedir enlaces | Asociación |
| Search Console, estadísticas, datos estructurados, redirecciones, auditorías | Técnico |
| Agenda, actualidad, revisión mensual | Persona de la asociación que edite la web (con [COMO-EDITAR.md](COMO-EDITAR.md)) |
