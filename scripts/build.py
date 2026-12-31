"""Genera la web completa en la carpeta publicar/ a partir de templates/ +
pages/ y los archivos estáticos (css/, js/, img/, docs/).

Uso:
    python scripts/build.py                  (web + índice del buscador)
    python scripts/build.py --sin-buscador   (sin Node.js: sin buscador ni QR)

No hace falta ejecutarlo antes de hacer commit: al subir cambios a main,
GitHub Actions (.github/workflows/publicar.yml) lo ejecuta y publica la
carpeta publicar/. En local sirve para ver la web antes de subirla:
    python -m http.server -d publicar
"""
import datetime
import html
import json
import hashlib
import os
import re
import shutil
import subprocess
import sys
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

# Dirección pública del sitio, con "/" final. Se usa en las etiquetas para
# compartir (WhatsApp y redes exigen URLs absolutas) y en la página 404.
# Si la web pasa a un dominio propio, cambia solo esta línea.
# Desde el 21 de diciembre de 2026, el dominio propio (ver
# PUBLICAR-EN-DOMINIO.md). Antes era la dirección provisional de GitHub
# Pages, que ahora redirige aquí sola. Para probar en local con otra
# dirección sin publicar nada:
#     AMACGEMA_SITE_URL=https://otra-direccion/ python scripts/build.py
DOMINIO_PROPIO = "https://mujerycancer.org/"
# (Dirección provisional anterior: https://a-herranz.github.io/amacgema-web/)
SITE_URL = os.environ.get("AMACGEMA_SITE_URL", DOMINIO_PROPIO)


# Direcciones sin «.html»: GitHub Pages sirve contacto.html cuando se pide
# /contacto, así que en enlaces, canonical, sitemap y datos para Google se
# publica la forma corta (mujerycancer.org/contacto). Las páginas se siguen
# escribiendo con .html en pages/ y templates/: el build las acorta al final
# (acortar_enlaces). Las direcciones con .html siguen funcionando, y su
# canonical dice a Google cuál es la buena. Para verlas en local hace falta
# python scripts/servir.py (python -m http.server no las entiende).
def ruta_publica(enlace):
    """«contacto.html#mapa» → «contacto#mapa»; «index.html» → «». Lo que no
    es una página de la web (http..., img/..., #ancla) no cambia."""
    m = re.fullmatch(r"([a-z0-9-]+)\.html([#?].*)?", enlace)
    if not m:
        return enlace
    nombre, resto = m.group(1), m.group(2) or ""
    return ("" if nombre == "index" else nombre) + resto


def url_publica(enlace):
    """Dirección completa de una página de la web, sin «.html»."""
    return enlace if enlace.startswith("http") else SITE_URL + ruta_publica(enlace)


def acortar_enlaces(texto, paginas):
    """Quita «.html» de los href y action que llevan a páginas de la web
    (paginas: nombres de archivo que existen, incluidas las redirecciones).
    La portada queda como «./»."""
    def cambiar(m):
        if m.group(2) + ".html" not in paginas:
            return m.group(0)
        return '%s="%s"' % (m.group(1), ruta_publica(m.group(2) + ".html" + (m.group(3) or "")) or "./")
    return re.sub(r'\b(href|action)="([a-z0-9-]+)\.html([#?][^"]*)?"', cambiar, texto)

# Estadísticas de visitas con GoatCounter (gratuito para asociaciones, sin
# cookies ni datos personales). Vacío = desactivadas. Para activarlas, crea
# la cuenta en https://www.goatcounter.com y pon aquí su código: si el panel
# es https://amacgema.goatcounter.com, el código es "amacgema". Al activarlo,
# la política de cookies y la de privacidad lo mencionan solas.
GOATCOUNTER = ""

# Contador de visitas propio: cada página avisa al servidor del editor
# (editor-servidor/), que suma a unos contadores por día y página. Sin
# cookies, sin IP y sin datos personales. Se ve en el editor, pestaña
# «Visitas». Vacío = desactivado.
ESTADISTICAS_URL = "https://editor-amacgema.portodoloalto.workers.dev/visita"

# Verificación de la web en Google Search Console (método «etiqueta HTML»):
# el valor de content="..." que da Google. Vacío = sin verificar.
VERIFICACION_GOOGLE = "kkmBwjvhluow937guCpB4iwNg90Wd3NhSdrQMIqCtYk"

NAV_LINKS = [
    "index.html", "quienes-somos.html", "que-hacemos.html",
    "agenda.html", "hablando-de-cancer.html", "como-ayudar.html", "buscar.html",
    "contacto.html",
]

# Carpeta con la web generada, la única que se publica. Se borra y se
# rehace entera en cada build: nada de lo que hay dentro se edita a mano.
SALIDA = "publicar"

# Carpetas que se copian tal cual a la web publicada
ESTATICOS = ["css", "js", "img", "docs", "fonts", "admin"]

# En GitHub Actions (variable CI), un fallo del buscador detiene la
# publicación; en local solo avisa.
EN_CI = bool(os.environ.get("CI"))

# Páginas que no deben aparecer en el buscador ni en el sitemap
SIN_INDEXAR = {"404.html", "buscar.html", "folleto-primeros-pasos.html"}

# Versión fija de Pagefind (el buscador): una versión nueva podría cambiar
# el formato del índice o de la interfaz sin avisar.
PAGEFIND = "pagefind@1.3.0"
# Igual para el generador del código QR del folleto «Primeros pasos»
QRCODE = "qrcode@1.5.4"

# Bloques de cierre opcionales: una pieza común que se añade al final del
# contenido de una página (dentro de <main>, después de {{CONTENT}}), antes
# de </main>. A diferencia del subnav (que depende de a qué grupo de
# páginas pertenece la página), el cierre no tiene tokens {{ACTIVE:...}}:
# es el mismo bloque para cualquier página que lo active.
CIERRE_FILES = {
    "apoyo": "templates/cierre-apoyo.html",
}

# Aviso de contenido elaborado con IA, al principio de <main>. Lo activa
# "aviso: ia" en los metadatos de la página. Mientras la página no tenga
# "revision: <quién> · <cuándo>", el aviso dice que está pendiente de
# revisión profesional. Cada revisión se anota también en el registro de
# PENDIENTES.md.
AVISO_IA_FILE = "templates/aviso-ia.html"


def leer_revision(texto):
    """«Dra. Ana López, oncóloga · 2027-03» → (quién, cargo, fecha ISO, fecha
    legible). La fecha puede ir como 2027-03, 2027-03-15 o «marzo de 2027»;
    sin fecha, o con una que no se entiende, la fecha ISO queda vacía."""
    quien, _, cuando = texto.partition("·")
    quien, cuando = quien.strip(), cuando.strip()
    nombre, _, cargo = quien.partition(",")
    iso, legible = "", cuando
    m = re.fullmatch(r"(\d{4})-(\d{2})(?:-(\d{2}))?", cuando)
    if m:
        iso = cuando
        legible = "%s de %s" % (MESES[int(m.group(2)) - 1], m.group(1))
    else:
        m = re.fullmatch(r"([a-záéíóú]+) de (\d{4})", cuando.lower())
        if m and m.group(1) in MESES:
            iso = "%s-%02d" % (m.group(2), MESES.index(m.group(1)) + 1)
    return nombre.strip(), cargo.strip(), iso, legible


# Al final de cada página de Hablando de cáncer revisada por un profesional:
# quién la revisó y cuándo. Lo pone el build a partir de «revision:».
# Páginas de Hablando de cáncer que solo reparten a otras (no llevan los
# datos de página de salud ni cuentan como pendientes de revisión)
SIN_PAGINA_MEDICA = {"hablando-de-cancer.html", "aspectos-generales.html",
                     "cancer-de-mama.html", "cancer-ginecologico.html", "glosario.html"}
NOTA_IA_RECUADRO = ('<p class="nota">Resumen elaborado con inteligencia artificial a partir '
                    'de esta página, pendiente de revisión profesional.</p>')


def nota_revision(revision, con_ia):
    nombre, cargo, _, fecha = leer_revision(revision)
    esc = html.escape
    quien = "<strong>%s</strong>%s" % (esc(nombre), ", " + esc(cargo) if cargo else "")
    return ('\n<aside class="revision-medica contenedor" aria-label="Revisión profesional">\n'
            '  <p>%s %s%s.</p>\n</aside>\n'
            % ("Texto elaborado con ayuda de inteligencia artificial y revisado por" if con_ia
               else "Revisado por", quien,
               " · Última revisión: %s" % esc(fecha) if fecha else ""))


def pagina_medica(meta, fname, titulos, page_path):
    """MedicalWebPage: para Google, una página de información de salud, para
    pacientes, de una asociación; con quién la revisó y cuándo, si consta."""
    carpeta = os.path.normpath(page_path).split(os.sep)
    tema = ("Cáncer de mama" if "cancer-de-mama" in carpeta
            else "Cáncer ginecológico" if "cancer-ginecologico" in carpeta
            else "Cáncer")
    datos = {"@context": "https://schema.org", "@type": "MedicalWebPage",
             "name": titulos.get(fname, ""), "url": url_publica(fname),
             "inLanguage": "es",
             "about": {"@type": "MedicalCondition", "name": tema},
             "medicalAudience": {"@type": "MedicalAudience", "audienceType": "Patient"},
             "publisher": {"@type": "NGO", "@id": ID_ASOCIACION, "name": "AMAC-GEMA", "url": SITE_URL},
             "dateModified": fecha_modificacion(page_path)}
    if meta.get("revision"):
        nombre, cargo, iso, _ = leer_revision(meta["revision"])
        persona = {"@type": "Person", "name": nombre}
        if cargo:
            persona["jobTitle"] = cargo
        datos["reviewedBy"] = persona
        if iso:
            datos["lastReviewed"] = iso
    return json_ld(datos)


def aviso_ia(plantilla, revision, en_hablando, estado=None):
    if estado:
        pass  # la página ya dice qué parte está revisada (Preguntas frecuentes)
    elif revision:
        estado = "Revisado por %s." % revision
    else:
        estado = "Pendiente de revisión por un profesional."
    nota = " No sustituye la consulta con tu equipo médico." if en_hablando else ""
    return (plantilla.replace("{{ESTADO_REVISION}}", estado)
            .replace("{{NOTA_MEDICA}}", nota))

# Cada submenú de sección es una plantilla en templates/subnav/<grupo>.html.
# Las páginas lo eligen con "subnav: <grupo>" en su bloque de metadatos.
# La lista de enlaces de cada grupo se lee de los propios tokens
# {{ACTIVE:pagina.html}} de la plantilla, así que añadir una página a un
# submenú es tocar solo la plantilla.
SUBNAV_FILES = {
    os.path.splitext(name)[0]: os.path.join("templates", "subnav", name)
    for name in sorted(os.listdir(os.path.join("templates", "subnav")))
    if name.endswith(".html")
}

SUBNAV_LINKS = {
    key: re.findall(r"\{\{ACTIVE:([^}]+)\}\}", open(path, encoding="utf-8").read())
    for key, path in SUBNAV_FILES.items()
}


# ---------- Enlaces automáticos al glosario ----------
# En las páginas de Hablando de cáncer, la primera aparición de cada término
# del glosario se enlaza a su definición. Los términos se leen del propio
# glosario (cada <dt id="...">), así que añadir una definición basta para
# que se enlace. Nunca se enlaza dentro de títulos, menús ni enlaces.
GLOSARIO_FUENTE = os.path.join("pages", "hablando-de-cancer", "glosario.html")
GLOSARIO_SIN_ENLACE = {"glosario.html", "hablando-de-cancer.html"}
# Un término no se enlaza en la página que ya trata ese tema
TERMINO_PAGINA_PROPIA = {"linfedema": "linfedema.html"}
ETIQUETAS_SIN_ENLACE = {"a", "h1", "h2", "h3", "h4", "h5", "h6", "nav",
                        "button", "script", "style", "dt", "label", "title"}


def leer_terminos_glosario():
    texto = open(GLOSARIO_FUENTE, encoding="utf-8").read()
    terminos = []
    for ident, etiqueta in re.findall(r'<dt id="([^"]+)">([^<]+)</dt>', texto):
        base = etiqueta.split(" (")[0].strip()
        terminos.append((ident, base))
    # Los más largos primero: "neo-adyuvante" antes que "adyuvante"
    return sorted(terminos, key=lambda t: -len(t[1]))


def leer_definiciones_glosario():
    """{id: (término tal cual, definición en texto)} para los recuadros que
    se abren al pulsar una palabra enlazada (js/script.js)."""
    texto = open(GLOSARIO_FUENTE, encoding="utf-8").read()
    definiciones = {}
    for ident, termino, dd in re.findall(
            r'<dt id="([^"]+)">([^<]+)</dt>\s*<dd>(.*?)</dd>', texto, re.S):
        definiciones[ident] = (html.unescape(termino.strip()),
                               html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", dd)).strip()))
    return definiciones


def definiciones_de_pagina(content, definiciones):
    """Las definiciones de los términos enlazados en esta página, como JSON
    dentro de la propia página: así el recuadro se abre al instante y
    funciona también sin conexión."""
    usados = dict.fromkeys(re.findall(r'class="termino-glosario" href="glosario\.html#([^"]+)"', content))
    datos = {i: {"termino": definiciones[i][0], "definicion": definiciones[i][1]}
             for i in usados if i in definiciones}
    if not datos:
        return ""
    return ('\n<script type="application/json" id="definiciones-glosario">%s</script>\n'
            % json.dumps(datos, ensure_ascii=False).replace("</", "<\\/"))


def enlazar_glosario(content, fname, terminos):
    for ident, base in terminos:
        if TERMINO_PAGINA_PROPIA.get(ident) == fname:
            continue
        patron = re.compile(r"(?<![\w-])(" + re.escape(base) + r"(?:es|s)?)(?!\w)",
                            re.IGNORECASE)
        partes = re.split(r"(<[^>]+>)", content)
        profundidad = 0
        for i, parte in enumerate(partes):
            if parte.startswith("<"):
                m = re.match(r"<(/?)([a-zA-Z0-9]+)", parte)
                if m and m.group(2).lower() in ETIQUETAS_SIN_ENLACE:
                    profundidad += -1 if m.group(1) else 1
                continue
            if profundidad > 0:
                continue
            m = patron.search(parte)
            if m:
                enlace = ('<a class="termino-glosario" href="glosario.html#%s" '
                          'title="Ver en el glosario">%s</a>' % (ident, m.group(1)))
                partes[i] = parte[:m.start()] + enlace + parte[m.end():]
                break
        content = "".join(partes)
    return content


AVISO_PESTANA ='<span class="sr-only"> (se abre en otra pestaña)</span>'


def avisar_pestana_nueva(html):
    """Añade un aviso para lectores de pantalla a cada enlace que abre una
    pestaña nueva: perder la página de origen sin aviso desorienta (el botón
    de volver deja de funcionar). El icono visible lo pone el CSS."""
    def poner(m):
        if AVISO_PESTANA in m.group(2):
            return m.group(0)
        return m.group(1) + m.group(2) + AVISO_PESTANA + m.group(3)
    return re.sub(r'(<a\b[^>]*\btarget="_blank"[^>]*>)(.*?)(</a>)', poner, html, flags=re.S)


# ---------- Correos preparados ----------
# Los enlaces del tipo "escríbenos" abren un correo ya redactado. Los textos
# viven en templates/correos.txt y en las páginas se usa
# href="{{CORREO:clave}}". Todos los asuntos empiezan por "[Web] " para que
# la asociación distinga en su bandeja lo que llega desde la web.
CORREO_DESTINO = "amacgema@gmail.com"
CORREOS_FUENTE = os.path.join("templates", "correos.txt")


def leer_correos():
    correos, clave, lineas = {}, None, []

    def guardar():
        if clave is None:
            return
        cabecera = lineas[0] if lineas else ""
        if not cabecera.startswith("asunto:"):
            raise ValueError("El correo [%s] no empieza por 'asunto:'" % clave)
        cuerpo = "\n".join(lineas[1:]).strip("\n")
        correos[clave] = (cabecera[len("asunto:"):].strip(), cuerpo)

    for linea in open(CORREOS_FUENTE, encoding="utf-8").read().splitlines():
        if linea.startswith("#"):
            continue
        m = re.match(r"^\[([a-z0-9-]+)\]\s*$", linea)
        if m:
            guardar()
            clave, lineas = m.group(1), []
        elif clave is not None:
            lineas.append(linea)
    guardar()
    return correos


def enlace_correo(asunto, cuerpo):
    from urllib.parse import quote
    url = "mailto:%s?subject=%s" % (CORREO_DESTINO, quote("[Web] " + asunto, safe=""))
    if cuerpo.strip():
        url += "&body=" + quote(cuerpo.replace("\n", "\r\n") + "\r\n", safe="")
    return url.replace("&", "&amp;")


def poner_correos(html, correos, fname):
    def cambiar(m):
        clave = m.group(1)
        if clave not in correos:
            raise ValueError("%s usa {{CORREO:%s}}, que no está en %s"
                             % (fname, clave, CORREOS_FUENTE))
        return enlace_correo(*correos[clave])
    return re.sub(r"\{\{CORREO:([a-z0-9-]+)\}\}", cambiar, html)


# ---------- Agenda ----------
# Las citas viven en datos/agenda.json, que se edita desde el editor de la
# web (/admin, configurado en admin/config.yml). {{AGENDA}} pinta la página completa y {{PROXIMAS_CITAS}} el
# bloque de la portada, que solo aparece si hay citas con fecha por venir.
# Las citas pasadas pasan solas al bloque «Últimas fechas» de la página y,
# tras MESES_ULTIMAS_FECHAS, desaparecen: el workflow regenera la web cada lunes.
AGENDA_FUENTE = os.path.join("datos", "agenda.json")
DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
         "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
CITAS_EN_PORTADA = 3
# Cuánto tiempo siguen visibles, en «Últimas fechas», las citas ya pasadas
MESES_ULTIMAS_FECHAS = 6
# La Agenda solo se enlaza (menú, pie, buscador, sitemap) si hay alguna cita
# con fecha de los últimos AGENDA_VISIBLE_MESES meses o por venir: una agenda
# sin fechas recientes da sensación de web abandonada. Las citas «cada...»
# no cuentan, porque nunca caducan.
AGENDA_VISIBLE_MESES = 12


def vista(nombre, contenido):
    """Marca entre comentarios lo que pinta cada archivo de datos, para que la
    vista previa del editor (/admin) lo sustituya por lo que se está
    editando sin tocar el resto de la página."""
    return "<!-- vista:%s -->\n%s\n<!-- /vista:%s -->" % (nombre, contenido, nombre)


def leer_json(ruta):
    """Lee un archivo de datos JSON con un error claro si está mal escrito."""
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except json.JSONDecodeError as e:
        raise ValueError("%s, línea %d: el archivo está mal escrito (%s)" % (ruta, e.lineno, e.msg))


def leer_fotos(lista, donde):
    """Fotos de una cita o noticia: [{"archivo", "texto"}], con el archivo
    relativo a galeria/ (el editor las sube a galeria/agenda/ y
    galeria/noticias/). El texto describe la foto: es obligatorio."""
    fotos = []
    for f in lista or []:
        archivo, texto = (f.get("archivo") or "").strip(), (f.get("texto") or "").strip()
        if not archivo:
            continue
        if not os.path.isfile(os.path.join(GALERIA_ORIGENES, archivo)):
            raise ValueError("%s: no existe la foto %s/%s" % (donde, GALERIA_ORIGENES, archivo))
        if not texto:
            raise ValueError("%s: la foto %s no tiene descripción" % (donde, archivo))
        fotos.append({"archivo": archivo, "texto": texto})
    return fotos


def clave_cita(fecha, titulo):
    """Identifica una cita de la agenda; la noticia que es su crónica la
    guarda en su campo «cita» (lo pone el editor al escribir la crónica)."""
    return "%s|%s" % (fecha, titulo.strip())


def solo_si(texto, marca, mostrar):
    """Quita el bloque {{SI_MARCA}}...{{FIN_SI_MARCA}} si no hay que
    mostrarlo; si hay que mostrarlo, quita solo las marcas."""
    patron = r"\{\{SI_%s\}\}(.*?)\{\{FIN_SI_%s\}\}" % (marca, marca)
    return re.sub(patron, (lambda m: m.group(1)) if mostrar else "", texto, flags=re.S)


# Las profesionales de la asociación apuntan sus propias actividades
# (talleres, grupos) desde el editor, cada una en su archivo:
# datos/actividades-<rol>.json, con el mismo formato que agenda.json.
# Salen en la agenda junto a las demás fechas, con el nombre del servicio.
ACTIVIDADES_DE = {"psicooncologia": "psicooncología", "fisioterapia": "fisioterapia"}


def leer_agenda():
    """Devuelve (con_fecha, repetidas): con_fecha ordenadas por fecha.
    datos/agenda.json lo escribe el editor de la web (/admin) o se edita a
    mano: {"citas": [...], "repetidas": [...]}. Se le suman las actividades
    de cada profesional (ACTIVIDADES_DE)."""
    fuentes = [(AGENDA_FUENTE, leer_json(AGENDA_FUENTE), "")]
    for rol, servicio in ACTIVIDADES_DE.items():
        ruta = os.path.join("datos", "actividades-%s.json" % rol)
        if os.path.exists(ruta):
            fuentes.append((ruta, leer_json(ruta), servicio))
    citas = []
    for fuente, datos, quien in fuentes:
        for tipo, lista, clave in (("fecha", "citas", "fecha"), ("cada", "repetidas", "cuando")):
            for numero, d in enumerate(datos.get(lista) or [], 1):
                cuando = str(d.get(clave) or "").strip()[:10 if tipo == "fecha" else None]
                cita = {"tipo": tipo, "cuando": cuando,
                        "titulo": (d.get("titulo") or "").strip(),
                        "texto": [t for t in [(d.get("texto") or "").strip()] if t]}
                if quien:
                    cita["quien"] = quien
                for campo in ("hora", "lugar", "enlace"):
                    if (d.get(campo) or "").strip():
                        cita[campo] = d[campo].strip()
                cita["fotos"] = leer_fotos(d.get("fotos"), "%s: «%s»" % (fuente, cita["titulo"]))
                if tipo == "fecha":
                    try:
                        cita["fecha"] = datetime.date.fromisoformat(cuando)
                    except ValueError:
                        raise ValueError("%s: la cita n.º %d de «%s» no tiene una fecha válida (AAAA-MM-DD)"
                                         % (fuente, numero, lista))
                if not cita["titulo"]:
                    raise ValueError("%s: la cita [%s: %s] no tiene título" % (fuente, tipo, cuando))
                citas.append(cita)
    con_fecha = sorted((c for c in citas if c["tipo"] == "fecha"), key=lambda c: c["fecha"])
    return con_fecha, [c for c in citas if c["tipo"] == "cada"]


# Cada cita futura tiene su archivo .ics («Añadir a mi calendario»), que el
# móvil o el ordenador abren con su calendario. La hora se toma de «hora:»
# (la primera, y la segunda si hay un «de 10:00 a 12:00»); sin hora, la cita
# ocupa el día entero, y sin hora de fin, dura dos horas.
# (No «agenda»: una carpeta con el nombre de una página, en /agenda sin
# «.html», podría tapar la página.)
CALENDARIO_SALIDA = "calendario"
CALENDARIO_ZONA = """BEGIN:VTIMEZONE
TZID:Europe/Madrid
BEGIN:STANDARD
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
END:STANDARD
BEGIN:DAYLIGHT
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
END:DAYLIGHT
END:VTIMEZONE"""


def _ics_texto(texto):
    return (texto.replace("\\", "\\\\").replace(";", "\\;")
            .replace(",", "\\,").replace("\n", "\\n"))


def preparar_calendarios(citas):
    os.makedirs(os.path.join(SALIDA, CALENDARIO_SALIDA), exist_ok=True)
    ahora = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    for cita in citas:
        nombre = "%s-%s.ics" % (cita["fecha"].isoformat(), _slug(cita["titulo"])[:50])
        horas = re.findall(r"(\d{1,2})[:.](\d{2})", cita.get("hora", ""))
        dia = cita["fecha"].strftime("%Y%m%d")
        if horas:
            inicio = datetime.datetime.combine(cita["fecha"], datetime.time(int(horas[0][0]), int(horas[0][1])))
            fin = (datetime.datetime.combine(cita["fecha"], datetime.time(int(horas[1][0]), int(horas[1][1])))
                   if len(horas) > 1 else inicio + datetime.timedelta(hours=2))
            cuando = ["DTSTART;TZID=Europe/Madrid:" + inicio.strftime("%Y%m%dT%H%M%S"),
                      "DTEND;TZID=Europe/Madrid:" + fin.strftime("%Y%m%dT%H%M%S")]
        else:
            manana = (cita["fecha"] + datetime.timedelta(days=1)).strftime("%Y%m%d")
            cuando = ["DTSTART;VALUE=DATE:" + dia, "DTEND;VALUE=DATE:" + manana]
        descripcion = " ".join(cita["texto"])
        enlace = cita.get("enlace", "")
        if enlace:
            url = url_publica(enlace)
            descripcion = (descripcion + "\n\n" if descripcion else "") + url
        lineas = (["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AMAC-GEMA//Agenda//ES",
                   "CALSCALE:GREGORIAN"] + CALENDARIO_ZONA.split("\n") + ["BEGIN:VEVENT",
                   "UID:%s@amac-gema" % nombre[:-4], "DTSTAMP:" + ahora]
                  + cuando
                  + ["SUMMARY:" + _ics_texto(cita["titulo"])]
                  + (["LOCATION:" + _ics_texto(cita["lugar"])] if cita.get("lugar") else [])
                  + (["DESCRIPTION:" + _ics_texto(descripcion)] if descripcion else [])
                  + ["END:VEVENT", "END:VCALENDAR"])
        with open(os.path.join(SALIDA, CALENDARIO_SALIDA, nombre), "w", encoding="utf-8", newline="") as fh:
            fh.write("\r\n".join(lineas) + "\r\n")
        cita["ics"] = CALENDARIO_SALIDA + "/" + nombre


# «+N años acompañando» (portada y Quiénes somos): se calcula desde la
# fundación, en noviembre de 1994 (sin día: se cuenta desde el 1), para que
# no se quede viejo.
FUNDACION = datetime.date(1994, 11, 1)


def anios_acompanando(hoy):
    return hoy.year - FUNDACION.year - ((hoy.month, hoy.day) < (FUNDACION.month, FUNDACION.day))


def fecha_larga(fecha):
    return "%s %d de %s de %d" % (DIAS[fecha.weekday()], fecha.day,
                                  MESES[fecha.month - 1], fecha.year)


def fotos_html(fotos, clase=""):
    """Miniaturas que se abren en el visor de fotos (js/script.js)."""
    if not fotos:
        return ""
    esc = html.escape
    elementos = []
    for foto in fotos:
        (mini, (ancho, alto)), (grande, _) = foto["mini"], foto["grande"]
        elementos.append(
            '    <li><a class="galeria-foto" href="%s" data-pie="%s"><img src="%s" width="%d" '
            'height="%d" alt="%s" loading="lazy" decoding="async"></a></li>'
            % (grande, esc(foto["texto"]), mini, ancho, alto, esc(foto["texto"])))
    return '  <ul class="galeria fotos-cita%s">\n%s\n  </ul>' % (" " + clase if clase else "",
                                                               "\n".join(elementos))


def cita_html(cita, nivel="h3"):
    esc = html.escape
    if cita["tipo"] == "fecha":
        cuando = fecha_larga(cita["fecha"])
        fecha_attr = ' datetime="%s"' % cita["fecha"].isoformat()
    else:
        cuando, fecha_attr = cita["cuando"], ""
    if cita.get("hora"):
        cuando += " · " + cita["hora"]
    titulo = esc(cita["titulo"])
    enlace = cita.get("enlace")
    if enlace:
        externo = ' target="_blank" rel="noopener noreferrer"' if enlace.startswith("http") else ""
        titulo = '<a href="%s"%s>%s</a>' % (esc(enlace), externo, titulo)
    partes = ['<li class="cita">',
              '  <p class="cita-cuando"><time%s>%s</time></p>' % (fecha_attr, esc(cuando)),
              '  <%s>%s</%s>' % (nivel, titulo, nivel)]
    if cita.get("quien"):
        partes.append('  <p class="cita-quien">Con el servicio de %s</p>' % esc(cita["quien"]))
    if cita.get("lugar"):
        partes.append('  <p class="cita-lugar">%s</p>' % esc(cita["lugar"]))
    if cita["texto"]:
        partes.append("  <p>%s</p>" % esc(" ".join(cita["texto"])))
    if cita.get("fotos"):
        partes.append(fotos_html(cita["fotos"]))
    if cita.get("cronica"):
        partes.append('  <p class="cita-cronica"><a href="actualidad.html#%s">Lee cómo fue</a></p>'
                      % cita["cronica"])
    if cita.get("ics"):
        partes.append('  <p class="cita-calendario"><a href="%s" download>Añadir a mi calendario</a></p>'
                      % cita["ics"])
    partes.append("</li>")
    return "\n".join(partes)


# Materiales para descargar (PDF) que suben las profesionales desde el editor:
# datos/materiales-<rol>.json, con los PDF en docs/materiales/<rol>/. Se pintan
# donde la ficha tenga {{MATERIALES:<rol>}}; sin materiales, no sale nada.
def materiales_html(rol):
    ruta = os.path.join("datos", "materiales-%s.json" % rol)
    items = []
    for m in (leer_json(ruta).get("materiales") or []) if os.path.exists(ruta) else []:
        titulo = (m.get("titulo") or "").strip()
        archivo = (m.get("archivo") or "").strip()
        fisico = os.path.join("docs", archivo.replace("/", os.sep))
        if not titulo or not archivo or not os.path.exists(fisico):
            raise ValueError("%s: el material «%s» no tiene título o su PDF no existe (%s)" % (ruta, titulo, archivo))
        peso = os.path.getsize(fisico) / 1048576
        peso = ("%.1f MB" % peso).replace(".", ",") if peso >= 1 else "%d KB" % max(1, round(peso * 1024))
        desc = (m.get("descripcion") or "").strip()
        items.append('        <li><a href="docs/%s" download>%s</a> <span class="descarga-peso">(PDF, %s)</span>%s</li>'
                     % (html.escape(archivo), html.escape(titulo), peso,
                        "<br>\n          <span class=\"descarga-desc\">%s</span>" % html.escape(desc) if desc else ""))
    if not items:
        return vista("materiales", "")
    return vista("materiales", '<section class="seccion seccion-alt">\n  <div class="contenedor contenido-lectura">\n'
                 '    <h2>Para descargar</h2>\n    <ul class="lista-apoyo lista-descargas">\n%s\n    </ul>\n'
                 '  </div>\n</section>' % "\n".join(items))


# AMAC-GEMA en los medios: datos/prensa.json lo escribe el editor (/admin,
# pestaña Prensa) o se edita a mano: {"medios": [{"fecha": "2026-10" o "2019",
# "medio", "titulo", "url"}]}. La página Prensa los pinta agrupados por años
# ({{PRENSA_MEDIOS}}) y Sensibilización muestra los más recientes
# ({{PRENSA_RECIENTES}}).
PRENSA_FUENTE = os.path.join("datos", "prensa.json")
PRENSA_EN_SENSIBILIZACION = 5


def leer_prensa():
    medios = []
    for n, m in enumerate(leer_json(PRENSA_FUENTE).get("medios") or [], 1):
        fecha = str(m.get("fecha") or "").strip()
        if not re.fullmatch(r"\d{4}(-(0[1-9]|1[0-2]))?", fecha):
            raise ValueError("%s: el medio n.º %d no tiene una fecha válida (AAAA o AAAA-MM)" % (PRENSA_FUENTE, n))
        medio = {"fecha": fecha, "medio": (m.get("medio") or "").strip(),
                 "titulo": (m.get("titulo") or "").strip(), "url": (m.get("url") or "").strip()}
        if not (medio["medio"] and medio["titulo"] and medio["url"].startswith("https://")):
            raise ValueError("%s: el medio n.º %d necesita medio, título y una dirección https://" % (PRENSA_FUENTE, n))
        medios.append(medio)
    return sorted(medios, key=lambda m: m["fecha"], reverse=True)


def prensa_etiqueta(m):
    anio, _, mes = m["fecha"].partition("-")
    return "%s · %s" % (m["medio"], ("%s de %s" % (MESES[int(mes) - 1], anio)) if mes else anio)


def prensa_li(m, sangria):
    i = " " * sangria
    return ('%s<li>\n%s  <p class="etiqueta">%s</p>\n%s  <a href="%s" target="_blank" rel="noopener noreferrer">%s</a>\n%s</li>'
            % (i, i, html.escape(prensa_etiqueta(m)), i, html.escape(m["url"]), html.escape(m["titulo"]), i))


def prensa_html(medios):
    if not medios:
        return '    <p class="citas-vacio">Todavía no hay apariciones en medios publicadas.</p>'
    corte = int(medios[0]["fecha"][:4]) - 2   # los años anteriores van juntos
    grupos = []
    for m in medios:
        anio = int(m["fecha"][:4])
        titulo = str(anio) if anio >= corte else "%d y anteriores" % (corte - 1)
        if not grupos or grupos[-1][0] != titulo:
            grupos.append((titulo, []))
        grupos[-1][1].append(m)
    return "\n".join('    <h3>%s</h3>\n    <ul class="lista-medios">\n%s\n    </ul>'
                     % (t, "\n".join(prensa_li(m, 6) for m in ms)) for t, ms in grupos)


def prensa_recientes_html(medios):
    return ('                <ul class="lista-medios">\n%s\n                </ul>'
            % "\n".join(prensa_li(m, 20) for m in medios[:PRENSA_EN_SENSIBILIZACION]))


def lista_citas(citas):
    return ('<ul class="citas">\n%s\n</ul>'
            % "\n".join(cita_html(c) for c in citas))


def es_anual(cita):
    return re.match(r"(?i)cada (año|%s)" % "|".join(MESES), cita["cuando"]) is not None


def hace_meses(fecha, meses):
    """La misma fecha N meses antes (el 31 de agosto menos 6 meses es el
    28 o 29 de febrero, el último día que existe)."""
    total = fecha.year * 12 + fecha.month - 1 - meses
    anio, mes = divmod(total, 12)
    mes += 1
    siguiente = datetime.date(anio + (mes == 12), mes % 12 + 1, 1)
    ultimo_dia = (siguiente - datetime.timedelta(days=1)).day
    return datetime.date(anio, mes, min(fecha.day, ultimo_dia))


def agenda_html(con_fecha, pasadas, repetidas):
    if con_fecha:
        proximas = lista_citas(con_fecha)
    else:
        proximas = ('<p class="citas-vacio">Todavía no hay fechas publicadas para '
                    'los próximos meses. Llámanos al <a href="tel:+34976297764">976 297 764</a> '
                    'y te informamos.</p>')
    mensuales = [c for c in repetidas if not es_anual(c)]
    anuales = [c for c in repetidas if es_anual(c)]
    bloques = ['<h2 id="proximas-fechas">Próximas fechas</h2>', proximas]
    if pasadas:
        bloques += ['<h2 id="ultimas-fechas">Últimas fechas</h2>',
                    lista_citas(pasadas).replace('<ul class="citas">',
                                                 '<ul class="citas citas-pasadas">', 1)]
    if mensuales:
        bloques += ['<h2 id="cada-mes">Durante el curso</h2>', lista_citas(mensuales)]
    if anuales:
        bloques += ['<h2 id="cada-anio">Cada año</h2>', lista_citas(anuales)]
    return "\n".join(bloques)


def proximas_citas_html(con_fecha):
    if not con_fecha:
        return ""
    return ('<div class="citas-portada">\n'
            '  <div class="seccion-titulo">\n'
            '    <h2 id="proximas-citas">Próximas citas</h2>\n'
            '  </div>\n'
            '  %s\n'
            '  <p class="ver-mas"><a href="agenda.html" class="enlace-flecha">Ver la agenda completa</a></p>\n'
            '</div>' % lista_citas(con_fecha[:CITAS_EN_PORTADA]))


# ---------- Actualidad ----------
# Las noticias viven en datos/actualidad.json, que se edita desde el editor
# de la web (/admin, configurado en admin/config.yml). {{ACTUALIDAD}} pinta la página completa, agrupada por
# años, y {{ULTIMAS_NOTICIAS}} el bloque de la portada. Como la Agenda, la
# página solo se enlaza (pie, portada, buscador, sitemap) si hay alguna
# noticia de los últimos ACTUALIDAD_VISIBLE_MESES meses: una sección de
# noticias parada da peor imagen que no tenerla.
ACTUALIDAD_FUENTE = os.path.join("datos", "actualidad.json")
ACTUALIDAD_VISIBLE_MESES = 12
NOTICIAS_EN_PORTADA = 3


def leer_actualidad():
    """Noticias de la más reciente a la más antigua. datos/actualidad.json lo
    escribe el editor de la web (/admin) o se edita a mano: {"noticias": [...]}."""
    noticias = []
    for numero, d in enumerate(leer_json(ACTUALIDAD_FUENTE).get("noticias") or [], 1):
        try:
            fecha = datetime.date.fromisoformat(str(d.get("fecha") or "").strip()[:10])
        except ValueError:
            raise ValueError("%s: la noticia n.º %d no tiene una fecha válida (AAAA-MM-DD)"
                             % (ACTUALIDAD_FUENTE, numero))
        noticia = {"fecha": fecha, "titulo": (d.get("titulo") or "").strip(),
                   "texto": [t for t in [(d.get("texto") or "").strip()] if t], "fuentes": []}
        for campo in ("enlace", "cita"):
            if (d.get(campo) or "").strip():
                noticia[campo] = d[campo].strip()
        noticia["fotos"] = leer_fotos(d.get("fotos"), "%s: «%s»" % (ACTUALIDAD_FUENTE, noticia["titulo"]))
        noticia["id"] = "noticia-%s-%s" % (fecha.isoformat(), _slug(noticia["titulo"])[:50].strip("-"))
        for f in d.get("fuentes") or []:
            medio, url = (f.get("medio") or "").strip(), (f.get("url") or "").strip()
            if not url.startswith("http"):
                raise ValueError("%s: en «%s», la dirección de la fuente debe empezar por https://"
                                 % (ACTUALIDAD_FUENTE, noticia["titulo"]))
            noticia["fuentes"].append((medio, url))
        if not noticia["titulo"]:
            raise ValueError("%s: la noticia del %s no tiene título" % (ACTUALIDAD_FUENTE, fecha.isoformat()))
        noticias.append(noticia)
    return sorted(noticias, key=lambda n: n["fecha"], reverse=True)


def noticia_html(noticia, nivel="h3", breve=False):
    """breve: solo fecha y título (bloque de la portada)."""
    esc = html.escape
    fecha = noticia["fecha"]
    titulo = esc(noticia["titulo"])
    if noticia.get("enlace"):
        titulo = '<a href="%s">%s</a>' % (esc(noticia["enlace"]), titulo)
    partes = ['<li class="cita noticia"%s>' % ("" if breve else ' id="%s"' % noticia["id"]),
              '  <p class="cita-cuando"><time datetime="%s">%d de %s de %d</time></p>'
              % (fecha.isoformat(), fecha.day, MESES[fecha.month - 1], fecha.year),
              '  <%s>%s</%s>' % (nivel, titulo, nivel)]
    if noticia["texto"] and not breve:
        partes.append("  <p>%s</p>" % esc(" ".join(noticia["texto"])))
    if noticia["fotos"] and not breve:
        partes.append(fotos_html(noticia["fotos"]))
    if noticia["fuentes"] and not breve:
        enlaces = ", ".join('<a href="%s" target="_blank" rel="noopener noreferrer">%s</a>'
                            % (esc(url), esc(medio)) for medio, url in noticia["fuentes"])
        partes.append('  <p class="noticia-fuente">%s: %s</p>'
                      % ("Fuente" if len(noticia["fuentes"]) == 1 else "Fuentes", enlaces))
    partes.append("</li>")
    return "\n".join(partes)


def actualidad_html(noticias):
    if not noticias:
        return ('<p class="citas-vacio">Todavía no hay noticias publicadas. Mientras, '
                'puedes ver lo que hacemos en <a href="sensibilizacion.html">charlas, '
                'jornadas y campañas</a>.</p>')
    bloques = []
    for anio in sorted({n["fecha"].year for n in noticias}, reverse=True):
        del_anio = [n for n in noticias if n["fecha"].year == anio]
        bloques += ['<h2 id="actualidad-%d">%d</h2>' % (anio, anio),
                    '<ul class="citas">\n%s\n</ul>' % "\n".join(noticia_html(n) for n in del_anio)]
    return "\n".join(bloques)


def ultimas_noticias_html(noticias, visible):
    if not visible or not noticias:
        return ""
    return ('<div class="citas-portada">\n'
            '  <div class="seccion-titulo">\n'
            '    <h2 id="ultimas-noticias">Lo último de la asociación</h2>\n'
            '  </div>\n'
            '  <ul class="citas">\n%s\n</ul>\n'
            '  <p class="ver-mas"><a href="actualidad.html" class="enlace-flecha">Ver toda la actualidad</a></p>\n'
            '</div>' % "\n".join(noticia_html(n, breve=True) for n in noticias[:NOTICIAS_EN_PORTADA]))


# ---------- Galerías de fotos ----------
# Las fotos originales se suben a galeria/ (no se publica; se pueden ordenar
# en subcarpetas, como galeria/regalos/) y cada galería se describe en su
# archivo de templates/. El build prepara de cada foto una miniatura y una
# versión grande en WebP (necesita Pillow) y el marcador de la galería
# ({{GALERIA}}, {{GALERIA_REGALOS}}...) la pinta; si no tiene fotos, no pinta
# nada, para no dejar un hueco vacío.
GALERIA_ORIGENES = "galeria"
GALERIA_SALIDA = os.path.join("img", "galeria")
GALERIA_MINIATURA = 600   # px del lado mayor
GALERIA_GRANDE = 1600
INSTAGRAM = "https://www.instagram.com/amacgema/"

GALERIAS = {
    "GALERIA": {
        "fuente": os.path.join("templates", "galeria.txt"),
        "id": "galeria",
        "titulo": "Galería",
        "intro": "Algunos momentos de nuestras actividades y encuentros.",
        "clase": "seccion seccion-alt",
        "instagram": True,
    },
    "GALERIA_REGALOS": {
        # Lo editan las voluntarias de manualidades desde el editor (/admin)
        "fuente": os.path.join("datos", "regalos.json"),
        "id": "detalles",
        "titulo": "Detalles que hemos preparado",
        "intro": ("Algunos de los detalles hechos a mano en la asociación, para la "
                  "venta en la sede y en stands o personalizados para celebraciones. "
                  "Con lo recaudado seguimos acompañando a mujeres con cáncer de "
                  "mama y ginecológico. Pulsa una foto para verla en grande y leer qué es."),
        "clase": "seccion",
        "instagram": False,
        "categorias": True,
    },
}

def leer_galeria(fuente):
    if fuente.endswith(".json"):
        return leer_galeria_json(fuente)
    fotos, actual = [], None
    for numero, linea in enumerate(read(fuente).splitlines(), 1):
        if linea.startswith("#") or not linea.strip():
            continue
        m = re.match(r"^\[foto:\s*(.+?)\]\s*$", linea)
        if m:
            actual = {"archivo": m.group(1), "linea": numero}
            fotos.append(actual)
            continue
        campo = re.match(r"^(texto|fecha|enlace):\s*(.*)$", linea)
        if actual is None or not campo:
            raise ValueError("%s, línea %d: no se entiende «%s»" % (fuente, numero, linea))
        actual[campo.group(1)] = campo.group(2).strip()
    for foto in fotos:
        donde = "%s, línea %d" % (fuente, foto["linea"])
        if not foto.get("texto"):
            raise ValueError("%s: la foto %s no tiene texto" % (donde, foto["archivo"]))
        if not os.path.isfile(os.path.join(GALERIA_ORIGENES, foto["archivo"])):
            raise ValueError("%s: no existe %s/%s" % (donde, GALERIA_ORIGENES, foto["archivo"]))
        if foto.get("fecha"):
            try:
                foto["fecha"] = datetime.date.fromisoformat(foto["fecha"])
            except ValueError:
                raise ValueError("%s: la fecha debe ser AAAA-MM-DD" % donde)
    # Más recientes primero; las que no tienen fecha, al final y en su orden
    con_fecha = sorted((f for f in fotos if f.get("fecha")), key=lambda f: f["fecha"], reverse=True)
    return con_fecha + [f for f in fotos if not f.get("fecha")]


def leer_galeria_json(fuente):
    """Galería escrita por el editor: {"fotos": [{archivo, texto, fecha?, enlace?}]}."""
    fotos = []
    for numero, d in enumerate(leer_json(fuente).get("fotos") or [], 1):
        donde = "%s, foto n.º %d" % (fuente, numero)
        foto = {"archivo": (d.get("archivo") or "").strip(), "texto": (d.get("texto") or "").strip()}
        if not foto["archivo"] or not foto["texto"]:
            raise ValueError("%s: falta el archivo o la descripción" % donde)
        if not os.path.isfile(os.path.join(GALERIA_ORIGENES, foto["archivo"])):
            raise ValueError("%s: no existe %s/%s" % (donde, GALERIA_ORIGENES, foto["archivo"]))
        if (d.get("enlace") or "").strip():
            foto["enlace"] = d["enlace"].strip()
        if (d.get("categoria") or "").strip():
            foto["categoria"] = d["categoria"].strip()
        if (d.get("fecha") or "").strip():
            try:
                foto["fecha"] = datetime.date.fromisoformat(d["fecha"].strip()[:10])
            except ValueError:
                raise ValueError("%s: la fecha debe ser AAAA-MM-DD" % donde)
        fotos.append(foto)
    con_fecha = sorted((f for f in fotos if f.get("fecha")), key=lambda f: f["fecha"], reverse=True)
    return con_fecha + [f for f in fotos if not f.get("fecha")]


def preparar_fotos(fotos):
    """Miniatura y versión grande de cada foto en publicar/img/galeria/,
    respetando la subcarpeta que tenga dentro de galeria/."""
    if not fotos:
        return
    try:
        from PIL import Image, ImageOps
    except ImportError:
        raise SystemExit("Las galerías necesitan Pillow: pip install pillow")
    for foto in fotos:
        base = os.path.splitext(foto["archivo"])[0]
        subcarpeta = os.path.dirname(base)
        destino = os.path.join(SALIDA, GALERIA_SALIDA, subcarpeta)
        os.makedirs(destino, exist_ok=True)
        imagen = Image.open(os.path.join(GALERIA_ORIGENES, foto["archivo"]))
        imagen = ImageOps.exif_transpose(imagen).convert("RGB")  # fotos de móvil giradas
        for lado, sufijo, calidad in ((GALERIA_MINIATURA, "mini", 78), (GALERIA_GRANDE, "grande", 82)):
            copia = imagen.copy()
            copia.thumbnail((lado, lado), Image.LANCZOS)
            nombre = "%s-%s.webp" % (os.path.basename(base), sufijo)
            copia.save(os.path.join(destino, nombre), "WEBP", quality=calidad, method=6)
            ruta = os.path.join(GALERIA_SALIDA, subcarpeta, nombre).replace(os.sep, "/")
            foto[sufijo] = (ruta, copia.size)


def foto_galeria_html(foto, con_pie=True):
    esc = html.escape
    (mini, (ancho, alto)), (grande, _) = foto["mini"], foto["grande"]
    pie = esc(foto["texto"])
    if foto.get("fecha"):
        pie += " · %d de %s de %d" % (foto["fecha"].day, MESES[foto["fecha"].month - 1],
                                     foto["fecha"].year)
    enlace = ' data-enlace="%s"' % esc(foto["enlace"]) if foto.get("enlace") else ""
    return ('    <li>\n'
            '      <a class="galeria-foto" href="%s" data-pie="%s"%s>'
            '<img src="%s" width="%d" height="%d" alt="%s" loading="lazy" decoding="async"></a>\n'
            '%s'
            '    </li>' % (grande, pie, enlace, mini, ancho, alto, esc(foto["texto"]),
                         '      <p class="galeria-pie">%s</p>\n' % pie if con_pie else ""))


def galeria_por_categorias(fotos, fuente, prefijo):
    """Regalos solidarios: un índice de saltos y un bloque por tipo de
    detalle. Los tipos (clave, título y texto) los editan las voluntarias
    en el mismo archivo que las fotos (datos/regalos.json, «categorias»),
    y salen en ese orden. Los tipos sin fotos no salen; las fotos sin tipo
    conocido van al final, en «Otros detalles»."""
    tipos = [(c["clave"], c["titulo"], c.get("texto", ""))
             for c in leer_json(fuente).get("categorias") or []]
    claves = {c for c, _, _ in tipos}
    grupos = [(c, t, x, [f for f in fotos if f.get("categoria") == c]) for c, t, x in tipos]
    otras = [f for f in fotos if f.get("categoria") not in claves]
    grupos = [g for g in grupos + [("otros", "Otros detalles", "", otras)] if g[3]]
    indice = "\n".join('        <li><a href="#%s-%s">%s <span class="indice-numero">(%d)</span></a></li>'
                       % (prefijo, c, t, len(fs)) for c, t, _, fs in grupos)
    # Sin pie bajo cada foto: la descripción sale al ampliarla
    bloques = "\n".join(
        '    <div class="galeria-categoria">\n'
        '      <h3 id="%s-%s">%s</h3>\n'
        '%s'
        '      <ul class="galeria galeria-compacta">\n%s\n      </ul>\n'
        '    </div>' % (prefijo, c, t, '      <p>%s</p>\n' % html.escape(x) if x else "",
                       "\n".join(foto_galeria_html(f, con_pie=False) for f in fs))
        for c, t, x, fs in grupos)
    return ('    <nav class="indice-rapido" aria-label="Tipos de detalle">\n'
            '      <p class="indice-rapido-titulo">Tipos de detalle</p>\n'
            '      <ul>\n%s\n      </ul>\n'
            '    </nav>\n%s\n' % (indice, bloques))


def galeria_html(fotos, ajustes):
    if not fotos:
        return ""
    if ajustes.get("categorias"):
        cuerpo = vista("regalos", galeria_por_categorias(fotos, ajustes["fuente"], ajustes["id"])) + "\n"
    else:
        cuerpo = '    <ul class="galeria">\n%s\n    </ul>\n' % "\n".join(foto_galeria_html(f) for f in fotos)
    instagram = ""
    if ajustes["instagram"]:
        instagram = ('    <p class="ver-mas"><a href="%s" class="enlace-flecha" target="_blank" '
                     'rel="noopener noreferrer">Más fotos en Instagram</a></p>\n' % INSTAGRAM)
    return ('<section class="%s" aria-labelledby="%s-titulo">\n'
            '  <div class="contenedor">\n'
            '    <div class="seccion-titulo">\n'
            '      <h2 id="%s-titulo">%s</h2>\n'
            '      <p>%s</p>\n'
            '    </div>\n'
            '%s'
            '%s'
            '  </div>\n'
            '</section>' % (ajustes["clase"], ajustes["id"], ajustes["id"], ajustes["titulo"],
                            ajustes["intro"], cuerpo, instagram))


# ---------- Índice de página ----------
# ---------- Iconos ----------
# {{ICONO:nombre}} se sustituye por el dibujo de templates/iconos/nombre.svg,
# metido en la página: así toma el color del texto (currentColor) y no
# cuesta ninguna descarga. Para un icono nuevo basta con añadir su .svg.
ICONOS = "templates/iconos"


def poner_iconos(content):
    def icono(m):
        ruta = os.path.join(ICONOS, m.group(1) + ".svg")
        if not os.path.exists(ruta):
            raise ValueError("No existe el icono %s" % ruta)
        return read(ruta).strip()
    return re.sub(r"\{\{ICONO:([a-z0-9-]+)\}\}", icono, content)


# ---------- Imagen para compartir de cada página ----------
# Al compartir un enlace en WhatsApp, Facebook..., se ve una tarjeta con la
# imagen de og:image. La portada usa img/compartir.jpg (el logo); el resto
# de páginas, una imagen hecha aquí con su sección, su título y el logo,
# para que se sepa de qué trata antes de abrirla. Si Pillow no está
# instalado, todas usan la de la portada.
COMPARTIR_GENERICA = "img/compartir.jpg"
COMPARTIR_SALIDA = "img/compartir"
COMPARTIR_TAMANO = (1200, 630)
COMPARTIR_COLORES = {"fondo": "#F8F0F4", "arco": "#EACDDB", "sobrelinea": "#417168",
                     "titulo": "#8F3D66"}
# Cáncer ginecológico: el verde del logo pasa a principal (es el color que
# se asocia a este cáncer), igual que en sus páginas (ver TEMAS)
COMPARTIR_COLORES_TEMA = {"ginecologico": {"fondo": "#EEF5F3", "arco": "#D2E5E1",
                                           "sobrelinea": "#A14573", "titulo": "#2F514B"}}
_compartir_pil = None

# ---------- Temas de color por sección ----------
# Las páginas de una carpeta llevan <body data-tema="..."> y el CSS cambia
# sus colores (sección «Temas» de styles.css). La cabecera y el pie no
# cambian: siguen siendo los de la asociación.
TEMAS = {os.path.join("hablando-de-cancer", "cancer-ginecologico"): "ginecologico"}


def tema_de(page_path):
    carpeta = os.path.relpath(os.path.dirname(page_path), "pages")
    return TEMAS.get(carpeta, "")


def _pil():
    global _compartir_pil
    if _compartir_pil is None:
        try:
            from PIL import Image, ImageDraw, ImageFont
            _compartir_pil = (Image, ImageDraw, ImageFont)
        except ImportError:
            avisar("sin Pillow, todas las páginas comparten con img/compartir.jpg "
                   "(pip install pillow).")
            _compartir_pil = False
    return _compartir_pil


def _partir_lineas(draw, texto, fuente, ancho):
    lineas, actual = [], ""
    for palabra in texto.split():
        prueba = (actual + " " + palabra).strip()
        if actual and draw.textlength(prueba, font=fuente) > ancho:
            lineas.append(actual)
            actual = palabra
        else:
            actual = prueba
    return lineas + [actual]


def imagen_compartir(fname, titulo, content, tema=""):
    """Devuelve la ruta (relativa a la web) de la imagen de og:image."""
    pil = _pil()
    if fname == "index.html" or not pil:
        return COMPARTIR_GENERICA
    Image, ImageDraw, ImageFont = pil
    ancho, alto = COMPARTIR_TAMANO
    margen = 80
    c = COMPARTIR_COLORES_TEMA.get(tema, COMPARTIR_COLORES)
    lienzo = Image.new("RGB", COMPARTIR_TAMANO, c["fondo"])
    draw = ImageDraw.Draw(lienzo)

    # El arco de la «M» del logo, grande y suave, asomando por la derecha
    draw.arc((890, 200, 1370, 680), 180, 360, fill=c["arco"], width=64)

    # Arriba, el nombre de la asociación (las páginas ya no llevan
    # antetítulo: lo quitó la auditoría antislop de diciembre de 2026).
    fuente = ImageFont.truetype("fonts/poppins-600-latin.woff2", 26)
    draw.text((margen, 90), "AMAC-GEMA", font=fuente, fill=c["sobrelinea"])

    # El título, lo más grande posible sin pasar de tres líneas
    titulo = html.unescape(titulo.split(" | ")[0]).strip()
    for tamano in range(76, 40, -4):
        fuente = ImageFont.truetype("fonts/poppins-700-latin.woff2", tamano)
        lineas = _partir_lineas(draw, titulo, fuente, 760)
        if len(lineas) <= 3:
            break
    interlinea = int(tamano * 1.18)
    y = 150 + (260 - interlinea * len(lineas)) // 2
    for linea in lineas:
        draw.text((margen, y), linea, font=fuente, fill=c["titulo"])
        y += interlinea

    logo = Image.open("img/amac-gema-logo.png").convert("RGBA")
    logo.thumbnail((260, 150), Image.LANCZOS)
    lienzo.paste(logo, (margen - 10, alto - margen - logo.height + 20), logo)

    ruta = "%s/%s.jpg" % (COMPARTIR_SALIDA, os.path.splitext(fname)[0])
    os.makedirs(os.path.join(SALIDA, COMPARTIR_SALIDA), exist_ok=True)
    lienzo.save(os.path.join(SALIDA, ruta), "JPEG", quality=85, optimize=True)
    return ruta


# ---------- «Anterior / Siguiente» ----------
# Páginas que se leen en orden: al final de cada una, un enlace a la
# anterior y a la siguiente, para recorrer la sección sin volver al menú.
RECORRIDOS = [
    ["sintomas.html", "diagnostico.html", "tratamiento.html",
     "cancer-de-mama-avanzado.html", "prevencion-diagnostico-precoz.html"],
    ["cancer-de-ovario.html", "cancer-de-endometrio.html", "cancer-de-cervix.html",
     "cancer-de-vulva-y-vagina.html", "prevencion-diagnostico-precoz-ginecologico.html"],
    ["concepto.html", "itinerario-diagnostico.html", "planteamiento-terapeutico.html"],
]


def ampliar_recorridos(subnav_de, creadas):
    """Añade al final de cada recorrido las páginas creadas desde el editor
    («creada: editor» en la cabecera) que son de su misma sección (mismo
    «subnav»), por orden alfabético. Así entran solas en «Anterior / Siguiente»."""
    for fname in sorted(creadas):
        for recorrido in RECORRIDOS:
            if subnav_de.get(recorrido[0]) == subnav_de.get(fname) and fname not in recorrido:
                recorrido.append(fname)
                break


def anterior_siguiente(fname, titulos):
    for recorrido in RECORRIDOS:
        if fname not in recorrido:
            continue
        i = recorrido.index(fname)
        partes = []
        for clase, etiqueta, j in (("anterior", "Anterior", i - 1), ("siguiente", "Siguiente", i + 1)):
            if 0 <= j < len(recorrido):
                partes.append('      <a class="paso-%s" href="%s"><span class="paso-etiqueta">%s</span>'
                              '<span class="paso-titulo">%s</span></a>'
                              % (clase, recorrido[j], etiqueta, titulos[recorrido[j]]))
        return ('\n<nav class="anterior-siguiente" aria-label="Seguir leyendo" data-pagefind-ignore>\n'
                '  <div class="contenedor">\n    <p class="paso-cuenta">%d de %d</p>\n%s\n  </div>\n</nav>\n'
                % (i + 1, len(recorrido), "\n".join(partes)))
    return ""


# ---------- Tiempo de lectura ----------
# En las páginas de Hablando de cáncer, bajo el título: «Lectura de N
# minutos», a 200 palabras por minuto, para saber de antemano cuánto es.
SIN_TIEMPO_LECTURA = {"glosario.html"}


def tiempo_lectura(content):
    texto = re.sub(r"<!--.*?-->|<script.*?</script>|<[^>]+>", " ", content, flags=re.S)
    palabras = len(re.findall(r"\w+", texto))
    minutos = max(1, round(palabras / 200))
    return "Lectura de 1 minuto" if minutos == 1 else "Lectura de %d minutos" % minutos


# ---------- Botón «Imprimir esta página» ----------
# Las páginas de Hablando de cáncer se imprimen a menudo para llevarlas a la
# consulta: el botón se añade solo, al final de su cabecera. Las portadas de
# sección, que solo reparten a otras páginas, no lo llevan.
SIN_BOTON_IMPRIMIR = {"hablando-de-cancer.html", "aspectos-generales.html",
                      "cancer-de-mama.html", "cancer-ginecologico.html"}
BOTON_IMPRIMIR = ('\n                    <p class="hero-imprimir" data-pagefind-ignore>%s'
                  '<button class="boton-imprimir" type="button" data-imprimir hidden>'
                  'Imprimir esta página</button></p>')
# Al pie de la hoja impresa (templates/layout.html), solo en estas páginas
NOTA_IMPRESION = "<p>Esta información no sustituye la de tu equipo médico: llévala a la consulta y pregunta todo lo que necesites.</p>"


def poner_boton_imprimir(content, tiempo=""):
    extra = '<span class="tiempo-lectura">%s</span>' % tiempo if tiempo else ""
    return re.sub(r'(<section class="hero[^"]*">.*?)(\s*</div>\s*</section>)',
                  lambda m: m.group(1) + BOTON_IMPRIMIR % extra + m.group(2),
                  content, count=1, flags=re.S)


# En una página larga, el marcador {{INDICE}} se sustituye por un índice de
# salto con sus títulos <h2>. Los <h2> sin id reciben uno a partir del texto,
# así que basta con escribir el marcador donde deba aparecer el índice.
def _slug(texto):
    texto = re.sub(r"<[^>]+>", "", texto).lower()
    for origen, destino in zip("áéíóúüñ", "aeiouun"):
        texto = texto.replace(origen, destino)
    return re.sub(r"[^a-z0-9]+", "-", texto).strip("-")


def generar_indice(content):
    if "{{INDICE}}" not in content:
        return content
    antes, despues = content.split("{{INDICE}}", 1)
    entradas, usados = [], set()

    def poner_id(m):
        attrs, texto = m.group(1), m.group(2)
        ident = re.search(r'\bid="([^"]+)"', attrs)
        if ident:
            ident = ident.group(1)
        else:
            ident = base = _slug(texto) or "seccion"
            n = 2
            while ident in usados:
                ident, n = "%s-%d" % (base, n), n + 1
            attrs += ' id="%s"' % ident
        usados.add(ident)
        entradas.append((ident, re.sub(r"<[^>]+>", "", texto).strip()))
        return "<h2%s>%s</h2>" % (attrs, texto)

    despues = re.sub(r"<h2([^>]*)>(.*?)</h2>", poner_id, despues, flags=re.S)
    enlaces = "\n".join('      <li><a href="#%s">%s</a></li>' % e for e in entradas)
    indice = ('<nav class="indice-rapido" aria-label="Índice de esta página" data-pagefind-ignore>\n'
              '    <p class="indice-rapido-titulo">En esta página</p>\n'
              '    <ul>\n%s\n    </ul>\n  </nav>' % enlaces)
    return antes + indice + despues


# ---------- Estadísticas y verificación de Google ----------
TEXTO_ANALITICA = {
    False: "ni utiliza herramientas de analítica o publicidad.",
    "propia": ("ni utiliza publicidad. Para saber cuántas personas nos visitan y qué "
               "apartados miran más, la web suma una visita a un contador propio de la "
               "asociación: solo guarda cuántas veces se ha visto cada página cada día, "
               "cuántas veces se pulsan los botones de llamar, escribir o descargar el tríptico, "
               "y, de forma agregada, desde qué tipo de web llega la gente (un buscador, una red "
               "social u otra web), si usa móvil, tablet u ordenador y a qué hora, "
               "sin cookies y sin guardar la dirección IP ni nada que te identifique. "
               "Si tu navegador envía la señal «No rastrear», ni siquiera se cuenta."),
    True: ("ni utiliza publicidad. Para saber qué páginas se visitan usamos "
           "GoatCounter, un servicio de estadísticas que no instala cookies ni "
           "recoge datos personales: solo cuenta visitas de forma anónima."),
}
PROVEEDOR_PROPIO = (
    "      <li><strong>Contador de visitas de la asociación:</strong> suma cuántas veces se ve "
    "cada página, sin cookies y sin guardar la dirección IP. Funciona en un servidor de "
    "Cloudflare, el mismo que usa la asociación para el editor de la web.</li>\n")
PROVEEDOR_ESTADISTICAS = (
    "      <li><strong>GoatCounter (estadísticas de visitas):</strong> cuenta las "
    "páginas visitadas de forma anónima, sin cookies y sin guardar la dirección IP.</li>\n")

# Clics que interesa contar en las estadísticas: cuántas personas llaman,
# escriben o descargan el tríptico desde la web.
CLICS_CONTADOS = [
    (r'href="tel:', "llamar"),
    (r'href="mailto:', "escribir-correo"),
    (r'href="docs/triptico-primeros-pasos\.pdf"', "descargar-triptico"),
]


def cabecera_extra():
    partes = []
    if VERIFICACION_GOOGLE:
        partes.append('  <meta name="google-site-verification" content="%s">\n'
                      % VERIFICACION_GOOGLE)
    if ESTADISTICAS_URL:
        partes.append('  <meta name="estadisticas" content="%s">\n' % ESTADISTICAS_URL)
    if GOATCOUNTER:
        partes.append('  <script data-goatcounter="https://%s.goatcounter.com/count" '
                      'async src="https://gc.zgo.at/count.js"></script>\n' % GOATCOUNTER)
    return "".join(partes)


def marcar_clics(html):
    """Con GoatCounter activo, cada enlace de CLICS_CONTADOS lleva
    data-goatcounter-click y su clic se cuenta como un evento."""
    if not GOATCOUNTER:
        return html
    for patron, evento in CLICS_CONTADOS:
        html = re.sub(r"<a (?=[^>]*%s)" % patron,
                      '<a data-goatcounter-click="%s" ' % evento, html)
    return html


# ---------- Datos para buscadores (Google y similares) ----------
# Ficha de la asociación en formato schema.org, solo en la portada: es lo
# que permite a Google mostrar nombre, logo, dirección y redes juntos.
# Identificador de la asociación en los datos estructurados: las páginas
# médicas y los eventos lo citan para que Google los una a la misma ficha
ID_ASOCIACION = SITE_URL + "#asociacion"


def datos_estructurados():
    datos = {
        "@context": "https://schema.org",
        "@type": "NGO",
        "@id": ID_ASOCIACION,
        "name": "AMAC-GEMA",
        "alternateName": "Asociación de Mujeres Aragonesas de Cáncer Genital y de Mama",
        "url": SITE_URL,
        "logo": SITE_URL + "img/amac-gema-logo.png",
        "foundingDate": "1994-11",
        "telephone": "+34 976 297 764",
        "email": CORREO_DESTINO,
        "address": {
            "@type": "PostalAddress",
            "streetAddress": "Plaza del Pilar, 14, 1º izq.",
            "postalCode": "50003",
            "addressLocality": "Zaragoza",
            "addressRegion": "Aragón",
            "addressCountry": "ES",
        },
        "description": ("Asociación de pacientes que acompaña desde 1994 a mujeres con cáncer "
                        "de mama y ginecológico y a sus familias en Aragón."),
        "areaServed": [{"@type": "AdministrativeArea", "name": provincia}
                       for provincia in ("Provincia de Zaragoza", "Provincia de Huesca",
                                         "Provincia de Teruel")],
        "knowsAbout": ["Cáncer de mama", "Cáncer ginecológico", "Linfedema",
                       "Apoyo psicológico oncológico", "Voluntariado hospitalario"],
        # Mismo horario que data-horario en index.html y contacto.html
        "openingHoursSpecification": [
            {"@type": "OpeningHoursSpecification",
             "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday"],
             "opens": "09:00", "closes": "13:30"},
            {"@type": "OpeningHoursSpecification",
             "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday"],
             "opens": "16:00", "closes": "20:00"},
            {"@type": "OpeningHoursSpecification", "dayOfWeek": "Friday",
             "opens": "09:00", "closes": "14:00"},
        ],
        "sameAs": [
            "https://www.facebook.com/amac.gema/",
            "https://www.instagram.com/amacgema/",
            "https://maps.app.goo.gl/iqPRvy6upT3NCryE8",
            "https://www.wikidata.org/wiki/Q143453559",
        ],
        # Lo mismo que cuentan Historia (fundadoras, #reconocimientos) y
        # Equipo y organización (redes): si cambia allí, cambiar aquí
        "founder": [{"@type": "Person", "name": nombre} for nombre in (
            "María José Aybar", "Soledad Bolea", "Pilar Muñoz", "Aurora Marín")],
        "award": [
            "Hija Predilecta de Zaragoza (2018)",
            "Premio Solidario de Responsabilidad Social Empresarial, Ayuntamiento de Pedrola (2025)",
            "IX Premio Martina Bescós, Programa Aragonés Mujer y Corazón (2018)",
            "Aragoneses del Año, categoría Valores Humanos, El Periódico de Aragón (2015)",
            "II Premio del Concurso de Cortos de la SEOM (2015)",
            "I Premio Albert Jovell, GEPAC (2014)",
            "Premio Sanitaria 2000 a la mejor asociación de pacientes de Aragón (2011)",
            "Premio Ebrópolis a las buenas prácticas ciudadanas (2004)",
        ],
        "memberOf": [{"@type": "Organization", "name": nombre} for nombre in (
            "Federación Española de Cáncer de Mama (FECMA)",
            "Plataforma de Organizaciones de Pacientes (POP)",
            "Grupo Español de Pacientes con Cáncer (GEPAC)")],
    }
    return json_ld(datos)


def json_ld(datos):
    return ('  <script type="application/ld+json">\n%s\n  </script>\n'
            % json.dumps(datos, ensure_ascii=False, indent=2).replace("</", "<\\/"))


def migas(fname, meta, subnav_tpl, titulos):
    """BreadcrumbList: Inicio › sección › niveles de la barra › página. Los
    niveles salen de los <li class="subnav-nivel"> de la barra de sección."""
    if fname == "index.html":
        return ""
    ruta = ["index.html"]
    seccion = meta.get("nav", "")
    if seccion and seccion != fname and seccion != "index.html":
        ruta.append(seccion)
    for nivel in re.findall(r'<li class="subnav-nivel"><a href="([^"#]+)"', subnav_tpl or ""):
        if nivel not in ruta and nivel != fname:
            ruta.append(nivel)
    ruta.append(fname)
    elementos = []
    for i, p in enumerate(ruta, 1):
        nombre = "Inicio" if p == "index.html" else titulos.get(p, p)
        elementos.append({"@type": "ListItem", "position": i, "name": nombre,
                          "item": url_publica(p)})
    return json_ld({"@context": "https://schema.org", "@type": "BreadcrumbList",
                    "itemListElement": elementos})


def _texto_plano(fragmento):
    return html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", fragmento))).strip()


# Preguntas frecuentes: datos/preguntas-frecuentes.json, que edita el
# administrador (todo) y una profesional con rol «medica» (solo las secciones
# con "medica": true) desde /admin. {{PREGUNTAS_FRECUENTES}} pinta las
# secciones. Las respuestas llevan enlaces como [texto](destino).
PREGUNTAS_FUENTE = os.path.join("datos", "preguntas-frecuentes.json")


def respuesta_html(texto):
    """Respuesta con enlaces [texto](destino) → HTML. Todo lo demás se escapa."""
    def enlace(m):
        destino = m.group(2)
        externo = ' target="_blank" rel="noopener noreferrer"' if destino.startswith("http") else ""
        return '<a href="%s"%s>%s</a>' % (html.escape(destino, quote=True), externo, m.group(1))
    return re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", enlace, html.escape(texto, quote=False))


def leer_preguntas(fuente=PREGUNTAS_FUENTE):
    """Secciones validadas: [{titulo, medica, revision, preguntas:[(p, r)]}]."""
    secciones = []
    for n, sec in enumerate(leer_json(fuente).get("secciones") or [], 1):
        titulo = (sec.get("titulo") or "").strip()
        if not titulo:
            raise ValueError("%s: la sección %d no tiene título" % (fuente, n))
        preguntas = []
        for d in sec.get("preguntas") or []:
            p, r = (d.get("pregunta") or "").strip(), (d.get("respuesta") or "").strip()
            if not p or not r:
                raise ValueError("%s, «%s»: falta la pregunta o la respuesta" % (fuente, titulo))
            preguntas.append((p, r))
        secciones.append({"titulo": titulo, "medica": bool(sec.get("medica")),
                          "revision": (sec.get("revision") or "").strip(), "preguntas": preguntas})
    return secciones


def preguntas_frecuentes_html(secciones):
    """(HTML de las secciones, texto del aviso de IA o None). Si todas las
    secciones médicas están revisadas, el aviso lo dice; si no, queda el
    «pendiente de revisión» de siempre."""
    esc = html.escape
    partes = []
    for sec in secciones:
        partes.append("    <h2>%s</h2>" % esc(sec["titulo"]))
        if sec["revision"]:
            nombre, cargo, _, fecha = leer_revision(sec["revision"])
            partes.append('    <p class="revision-seccion">Respuestas revisadas por <strong>%s</strong>%s%s.</p>'
                          % (esc(nombre), ", " + esc(cargo) if cargo else "",
                             " · Última revisión: " + esc(fecha) if fecha else ""))
        partes.append('    <div class="preguntas">')
        for pregunta, respuesta in sec["preguntas"]:
            partes.append("      <details>\n        <summary>%s</summary>\n        <p>%s</p>\n      </details>"
                          % (esc(pregunta, quote=False), respuesta_html(respuesta)))
        partes.append("    </div>\n")
    medicas = [x for x in secciones if x["medica"]]
    estado = None
    if medicas and all(x["revision"] for x in medicas):
        nombre, cargo, _, fecha = leer_revision(medicas[0]["revision"])
        estado = "Las respuestas de «%s» las ha revisado %s%s%s." % (
            medicas[0]["titulo"], nombre, ", " + cargo if cargo else "",
            " (" + fecha + ")" if fecha else "")
    return "\n".join(partes), estado


def preguntas_estructuradas(content):
    """FAQPage a partir de los <details> de Preguntas frecuentes."""
    preguntas = [{"@type": "Question", "name": _texto_plano(pregunta),
                  "acceptedAnswer": {"@type": "Answer", "text": _texto_plano(respuesta)}}
                 for pregunta, respuesta in re.findall(
                     r"<details>\s*<summary>(.*?)</summary>(.*?)</details>", content, re.S)]
    if not preguntas:
        return ""
    return json_ld({"@context": "https://schema.org", "@type": "FAQPage",
                    "mainEntity": preguntas})


def eventos_estructurados(citas):
    """Event de cada cita futura de la agenda, para que Google pueda
    mostrarlas con su fecha."""
    eventos = []
    for cita in citas:
        horas = re.findall(r"(\d{1,2})[:.](\d{2})", cita.get("hora", ""))
        inicio = cita["fecha"].isoformat()
        if horas:
            # Hora de España: +02:00 en horario de verano (aprox. abril-octubre)
            verano = 3 < cita["fecha"].month < 11
            inicio += "T%02d:%s:00%s" % (int(horas[0][0]), horas[0][1], "+02:00" if verano else "+01:00")
        evento = {"@context": "https://schema.org", "@type": "Event",
                  "name": cita["titulo"], "startDate": inicio,
                  "eventStatus": "https://schema.org/EventScheduled",
                  "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
                  "organizer": {"@type": "NGO", "@id": ID_ASOCIACION, "name": "AMAC-GEMA", "url": SITE_URL}}
        if cita.get("lugar"):
            evento["location"] = {"@type": "Place", "name": cita["lugar"], "address": cita["lugar"]}
        if cita["texto"]:
            evento["description"] = " ".join(cita["texto"])
        enlace = cita.get("enlace", "")
        if enlace:
            evento["url"] = url_publica(enlace)
        eventos.append(json_ld(evento))
    return "".join(eventos)


def fecha_modificacion(ruta):
    """Fecha del último commit que tocó el archivo (AAAA-MM-DD), o la de hoy
    si no hay git o el archivo aún no está guardado en él."""
    try:
        fecha = subprocess.run(["git", "log", "-1", "--format=%cs", "--", ruta],
                               capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        fecha = ""
    return fecha or datetime.date.today().isoformat()


def escribir_sitemap(paginas, sin_indexar, fuentes=None):
    """sitemap.xml para Google Search Console y robots.txt que lo anuncia.
    Ojo: los buscadores solo leen robots.txt en la raíz de un dominio, así
    que en github.io/amacgema-web/ no tiene efecto hasta tener dominio
    propio; el sitemap sí se puede enviar a mano en Search Console."""
    fuentes = fuentes or {}
    urls = "\n".join(
        "  <url><loc>%s</loc>%s</url>" % (
            url_publica(p),
            "<lastmod>%s</lastmod>" % fecha_modificacion(fuentes[p]) if p in fuentes else "")
        for p in sorted(paginas) if p not in sin_indexar)
    with open(os.path.join(SALIDA, "sitemap.xml"), "w", encoding="utf-8") as fh:
        fh.write('<?xml version="1.0" encoding="UTF-8"?>\n'
                 '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                 '%s\n</urlset>\n' % urls)
    with open(os.path.join(SALIDA, "robots.txt"), "w", encoding="utf-8") as fh:
        # /admin es el editor de la web: no es contenido
        fh.write("User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: %ssitemap.xml\n" % SITE_URL)


# IndexNow: protocolo con el que Bing (y otros buscadores que lo comparten)
# se enteran al momento de las páginas nuevas o cambiadas, sin cuenta. La
# clave es pública: solo demuestra que quien avisa controla la web, porque
# está publicada en la raíz como <clave>.txt. Los avisos los manda
# scripts/indexnow.py.
INDEXNOW_CLAVE = "e31317dd71dabe9b5b12a34efe276252"


def escribir_indexnow():
    if not urlparse(SITE_URL).hostname.endswith("github.io"):
        with open(os.path.join(SALIDA, INDEXNOW_CLAVE + ".txt"), "w", encoding="utf-8") as fh:
            fh.write(INDEXNOW_CLAVE)


def escribir_cname():
    """Con dominio propio, GitHub Pages necesita un archivo CNAME con él."""
    dominio = urlparse(SITE_URL).hostname
    if not dominio.endswith("github.io"):
        with open(os.path.join(SALIDA, "CNAME"), "w", encoding="utf-8") as fh:
            fh.write(dominio + "\n")


# ---------- Páginas trasladadas ----------
# Cuando una página se integra en otra o se divide, su dirección antigua no
# debe dar error (enlaces guardados, resultados de Google, folletos
# impresos). Cada entrada genera una página mínima que lleva a la nueva.
# Formato: "antigua.html": ("destino por defecto", {"ancla antigua": "destino"}).
REDIRECCIONES = {
    "anatomia.html": ("cancer-de-mama.html#anatomia", {}),
    "factores-asociados.html": ("cancer-de-mama.html#factores-de-riesgo", {}),
    "anatomia-genital.html": ("cancer-ginecologico.html#anatomia", {}),
    "cancer-por-localizacion.html": ("cancer-ginecologico.html", {
        "cancer-ovario": "cancer-de-ovario.html",
        "cancer-utero": "cancer-de-endometrio.html",
        "cancer-vagina": "cancer-de-vulva-y-vagina.html#cancer-vagina",
        "cancer-vulva": "cancer-de-vulva-y-vagina.html#cancer-vulva",
    }),
    "proyecto-espacio-cuerpo.html": ("sensibilizacion.html#espacio-cuerpo", {}),
    # Quiénes somos pasó de 5 páginas a 3 (nov. 2026)
    "proposito.html": ("quienes-somos.html#proposito", {}),
    "sede-social.html": ("contacto.html#como-llegar", {}),
}


def escribir_redirecciones(paginas):
    for antigua, (destino, por_ancla) in REDIRECCIONES.items():
        if antigua in paginas:
            raise ValueError("%s es a la vez una página y una redirección" % antigua)
        with open(os.path.join(SALIDA, antigua), "w", encoding="utf-8") as fh:
            fh.write(pagina_traslado(url_publica(destino), ruta_publica(destino) or "./",
                                     {a: ruta_publica(d) for a, d in por_ancla.items()}))


# ---------- Direcciones de la web antigua (mujerycancer.org) ----------
# Reglas para llevar cada dirección de la web antigua (2004-2019) a su
# equivalente: la primera que encaje gana, así que las más concretas van
# antes. Cada regla es el principio de la ruta antigua (sin la barra
# inicial); "" es la portada. Las direcciones concretas están en
# templates/web-antigua.txt; las demás (sobre todo las .php) las resuelve la
# página 404 con estas mismas reglas.
WEB_ANTIGUA_FUENTE = os.path.join("templates", "web-antigua.txt")
WEB_ANTIGUA = [
    ("amac/conoce/fundadoras", "historia.html"),
    ("amac/conoce/sede", "contacto.html#como-llegar"),
    ("amac/conoce/objetivos", "quienes-somos.html#proposito"),
    ("amac/conoce/", "quienes-somos.html"),
    ("amac/mundo/jornadas", "proyecto-jornada-cancer-mama.html"),
    ("amac/mundo/fotos", "agenda.html"),
    ("amac/mundo/noticias", "actualidad.html"),
    ("amac/mundo/", "historia.html"),
    ("amac/recursos/individual", "ayuda-profesional.html"),
    ("amac/recursos/grupal", "ayuda-testimonial-cafes.html"),
    ("amac/recursos/voluntariado", "ayuda-testimonial-voluntariado.html"),
    ("amac/recursos/folletos", "folleto-primeros-pasos.html"),
    ("amac/", "que-hacemos.html"),
    ("clinico/diagnostico/", "diagnostico.html"),
    ("clinico/genital/endometrio", "cancer-de-endometrio.html"),
    ("clinico/genital/ovario", "cancer-de-ovario.html"),
    ("clinico/genital/vagina", "cancer-de-vulva-y-vagina.html"),
    ("clinico/genital/", "cancer-ginecologico.html"),
    ("clinico/linfedema/", "linfedema.html"),
    ("clinico/mama/causas", "cancer-de-mama.html#factores-de-riesgo"),
    ("clinico/mama/fases", "diagnostico.html"),
    ("clinico/mama/", "cancer-de-mama.html"),
    ("clinico/prevencion/sintomas", "sintomas.html"),
    ("clinico/prevencion/", "prevencion-diagnostico-precoz.html"),
    ("clinico/tratamiento/", "tratamiento.html"),
    ("clinico/", "hablando-de-cancer.html"),
    ("humano/curacion+accion/familia", "familiares.html"),
    ("humano/", "aspectos-psicologicos.html"),
    ("psicologico/identidad/", "sexualidad.html"),
    ("psicologico/", "aspectos-psicologicos.html"),
    ("utilidades/glosario/", "glosario.html"),
    ("utilidades/preguntas/", "preguntas-frecuentes.html"),
    ("utilidades/historia/", "ayuda-testimonial-historias.html"),
    ("utilidades/noticias/", "actualidad.html"),
    ("utilidades/", "hablando-de-cancer.html"),
    ("dilocaminando/", "sensibilizacion.html"),
    ("portada/premio", "historia.html#reconocimientos"),
    ("premio", "historia.html#reconocimientos"),
    ("portada/", "historia.html"),
    ("cancion", "historia.html"),
    ("disco", "historia.html"),
    ("pelicula", "historia.html"),
    ("decalogo", "historia.html"),
    ("libro", "historia.html"),
    ("contacto.php", "contacto.html"),
    ("inscripcion_socios.php", "como-ayudar-socias.html"),
    # Web de 2011-2019: noticias y actividades (charlas, Terapia Show,
    # desfiles, Marcha por la Salud, jornadas...)
    ("agenda.php", "agenda.html"),
    ("informaciongeneral.php", "agenda.html"),
    ("noticia.php", "actualidad.html"),
    ("titular", "actualidad.html"),
    ("index.", ""),
    ("seccion", ""),
]

# Páginas .php de la web de 2011-2019 que llevan a una página concreta
# según su número (?ID=... o ?E=...). Sacadas de las copias del archivo de
# internet (originales/web-antigua/textos/). Los números que no están aquí
# siguen las reglas de WEB_ANTIGUA (agenda o portada).
_JORNADA_MAMA = "proyecto-jornada-cancer-mama.html"
_JORNADA_GINE = "proyecto-jornada-cancer-ginecologico.html"
_MARCHA = "proyecto-marcha-por-la-salud.html"
_YO_ME_MUEVO = "proyecto-yo-me-muevo.html"
_CONTIGO = "proyecto-contigo.html"
_PREMIOS = "historia.html#reconocimientos"
_GALAS = "investigacion.html"
WEB_ANTIGUA_ID = {
    "seccion.php": ("ID", {
        "97": "aspectos-psicologicos.html",
        "98": "aspectos-sociales.html",
        "99": "linfedema.html",
        "101": "cancer-ginecologico.html",
        "102": "cancer-ginecologico.html#anatomia",
        "104": "prevencion-diagnostico-precoz.html",
        "105": "tratamiento.html",
        "106": "diagnostico.html",
        "107": "sintomas.html",
        "108": "cancer-de-mama.html#factores-de-riesgo",
        "109": "cancer-de-mama.html#anatomia",
        "111": "planteamiento-terapeutico.html",
        "113": "concepto.html",
        "114": "aspectos-generales.html",
        "118": _PREMIOS,
        "119": _PREMIOS,
        "120": "historia.html#logo",
        "121": "ayuda-profesional-psicooncologa.html",
        "122": "sensibilizacion.html",
        "123": "ayuda-testimonial.html",
        "126": "quienes-somos.html",
        "127": "quienes-somos.html",
    }),
    "seccion_std.php": ("ID", {
        "130": "politica-privacidad.html",
    }),
    "noticia.php": ("ID", {
        "20": _PREMIOS, "81": _PREMIOS, "106": _PREMIOS,
        "26": _JORNADA_MAMA, "30": _JORNADA_MAMA, "40": _JORNADA_MAMA,
        "63": _JORNADA_MAMA, "94": _JORNADA_MAMA,
        "127": _JORNADA_GINE, "128": _JORNADA_GINE,
        "78": _MARCHA, "105": _MARCHA, "129": _MARCHA,
        "71": _YO_ME_MUEVO, "76": _YO_ME_MUEVO, "77": _YO_ME_MUEVO,
        "82": _YO_ME_MUEVO, "83": _YO_ME_MUEVO, "84": _YO_ME_MUEVO,
        "85": _YO_ME_MUEVO, "91": _YO_ME_MUEVO,
        "86": _CONTIGO, "98": _CONTIGO,
        "74": "historia.html", "88": "historia.html", "96": "historia.html",
        "101": "historia.html",
        "41": _GALAS, "62": _GALAS,
        "119": "como-ayudar-voluntaria.html",
    }),
    "titular.php": ("ID", {
        "8": _PREMIOS, "25": _PREMIOS, "37": _PREMIOS,
        "18": _JORNADA_MAMA,
        "21": _YO_ME_MUEVO,
        "14": _CONTIGO, "26": _CONTIGO, "32": _CONTIGO,
        "22": "historia.html", "33": "historia.html",
        "17": _GALAS,
    }),
    "informaciongeneral.php": ("E", {
        "38": _JORNADA_MAMA, "54": _JORNADA_MAMA, "55": _JORNADA_MAMA,
        "77": _JORNADA_MAMA,
        "70": _JORNADA_GINE, "71": _JORNADA_GINE,
        "53": _MARCHA, "72": _MARCHA,
        "37": _GALAS, "78": _GALAS, "86": _GALAS,
    }),
}


def script_web_antigua():
    """Para la página 404: si la dirección pedida es de la web antigua (por
    ejemplo noticia.php?ID=120), lleva a su equivalente con WEB_ANTIGUA."""
    base = urlparse(SITE_URL).path
    reglas = json.dumps([[r[0], ruta_publica(r[1])] for r in WEB_ANTIGUA if r[0]],
                        ensure_ascii=False)
    por_id = json.dumps({k: [v[0], {i: ruta_publica(d) for i, d in v[1].items()}]
                         for k, v in WEB_ANTIGUA_ID.items()}, ensure_ascii=False)
    return "\n".join([
        "<script>",
        "  (function () {",
        "    var reglas = %s;" % reglas,
        "    var porId = %s;" % por_id,
        "    var ruta = decodeURIComponent(window.location.pathname);",
        "    if (ruta.indexOf(%s) === 0) ruta = ruta.slice(%d);" % (json.dumps(base), len(base)),
        "    ruta = ruta.replace(/^\\//, '');",
        "    if (!ruta) return;",
        "    var conId = porId[ruta];",
        "    if (conId) {",
        "      var m = window.location.search.match(new RegExp('[?&]' + conId[0] + '=\\\\s*(\\\\d+)'));",
        "      if (m && conId[1][m[1]]) {",
        "        window.location.replace(%s + conId[1][m[1]]);" % json.dumps(SITE_URL),
        "        return;",
        "      }",
        "    }",
        "    for (var i = 0; i < reglas.length; i++) {",
        "      if (ruta.indexOf(reglas[i][0]) === 0) {",
        "        window.location.replace(%s + reglas[i][1]);" % json.dumps(SITE_URL),
        "        return;",
        "      }",
        "    }",
        "  })();",
        "</script>",
    ])


def destino_web_antigua(ruta):
    for principio, destino in WEB_ANTIGUA:
        if ruta.startswith(principio):
            return destino
    return None


def escribir_web_antigua(paginas):
    """Una página de traslado en cada dirección conocida de la web antigua.
    Solo tiene sentido cuando la web se publica en mujerycancer.org; antes
    no estorba (son direcciones que nadie usa en github.io)."""
    destinos = [d for _, d in WEB_ANTIGUA]
    destinos += [d for _, mapa in WEB_ANTIGUA_ID.values() for d in mapa.values()]
    for d in destinos:
        pagina = d.split("#")[0]
        if pagina and pagina not in paginas and pagina not in REDIRECCIONES:
            raise ValueError("WEB_ANTIGUA lleva a una página que no existe: %s" % d)
    if not os.path.exists(WEB_ANTIGUA_FUENTE):
        return
    for linea in read(WEB_ANTIGUA_FUENTE).splitlines():
        ruta = linea.strip()
        if not ruta or ruta.startswith("#"):
            continue
        destino = destino_web_antigua(ruta)
        if destino is None:
            avisar("la dirección antigua %s no tiene regla en WEB_ANTIGUA" % ruta)
            continue
        if "/" not in ruta and ruta in paginas:
            raise ValueError("%s es a la vez una página y una dirección antigua" % ruta)
        archivo = os.path.join(SALIDA, *ruta.split("/"))
        os.makedirs(os.path.dirname(archivo), exist_ok=True)
        with open(archivo, "w", encoding="utf-8") as fh:
            fh.write(pagina_traslado(url_publica(destino), url_publica(destino), {}))


def pagina_traslado(canonica, destino, por_ancla):
    esc = html.escape
    return ('<!DOCTYPE html>\n<html lang="es">\n<head>\n'
            '  <meta charset="UTF-8">\n'
            '  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n'
            '  <meta name="robots" content="noindex">\n'
            '  <title>Página trasladada | AMAC-GEMA</title>\n'
            '  <link rel="canonical" href="%s">\n'
            '  <meta http-equiv="refresh" content="0; url=%s">\n'
            '  <script>\n'
            '    // Las anclas antiguas llevan a su página nueva\n'
            '    var anclas = %s;\n'
            '    var ancla = window.location.hash.slice(1);\n'
            '    window.location.replace(anclas[ancla] || "%s");\n'
            '  </script>\n'
            '</head>\n<body>\n'
            '  <h1>Esta página se ha trasladado</h1>\n'
            '  <p>Su contenido está ahora en <a href="%s">esta otra página</a>.</p>\n'
            '</body>\n</html>\n'
            % (esc(canonica), esc(destino), json.dumps(por_ancla), destino, esc(destino)))


def ejecutar_npx(argumentos, que):
    """Ejecuta una herramienta de Node con npx. Sin Node.js, o si falla, la
    web se genera igual sin esa parte; en GitHub Actions, en cambio, se
    detiene la publicación."""
    npx = shutil.which("npx")
    if not npx:
        print("AVISO: sin Node.js (npx) no se ha generado %s." % que)
        if EN_CI:
            sys.exit(1)
        return
    # stdin cerrado: qrcode lee el texto de la entrada estándar si no es una
    # terminal, y con una tubería abierta (VS Code, tareas en segundo plano)
    # se quedaba esperando para siempre. El límite de tiempo, por si acaso.
    try:
        resultado = subprocess.run(
            [npx, "-y"] + argumentos, stdin=subprocess.DEVNULL, timeout=300,
            capture_output=True, text=True, encoding="utf-8", errors="replace")
    except subprocess.TimeoutExpired:
        print("AVISO: no se ha podido generar %s: tardaba más de 5 minutos." % que)
        if EN_CI:
            sys.exit(1)
        return
    if resultado.returncode != 0:
        print("AVISO: no se ha podido generar %s:\n%s%s"
              % (que, resultado.stdout[-1500:], resultado.stderr[-1500:]))
        if EN_CI:
            sys.exit(1)
    else:
        print("Generado %s." % que)


def generar_buscador():
    """Índice del buscador (publicar/pagefind/). En cada página indexa solo
    lo que va dentro de <main data-pagefind-body>."""
    ejecutar_npx([PAGEFIND, "--site", SALIDA], "el índice del buscador")


def generar_qr():
    """QR del folleto, con la dirección pública de Primeros pasos: si cambia
    SITE_URL (dominio propio), el QR cambia solo en la siguiente publicación."""
    ejecutar_npx([QRCODE, "-t", "svg", "-e", "M",
                  "-o", os.path.join(SALIDA, "img", "qr-primeros-pasos.svg"),
                  url_publica("me-acaban-de-diagnosticar.html")],
                 "el código QR del folleto")


# Navegadores con los que se puede «imprimir» el tríptico a PDF sin abrir
# ventana: en GitHub Actions (Ubuntu) viene Google Chrome; en Windows, Chrome
# o Edge en su ruta habitual.
NAVEGADORES_PDF = [
    "google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]
PDF_TRIPTICO = os.path.join("docs", "triptico-primeros-pasos.pdf")


def generar_pdf_triptico():
    """PDF del tríptico, listo para imprimir: A4 apaisado, dos caras y con
    los colores, igual en cualquier ordenador (imprimir directamente desde
    el navegador depende de sus opciones). Necesita el QR ya generado."""
    navegador = None
    for nombre in NAVEGADORES_PDF:
        navegador = shutil.which(nombre) or (nombre if os.path.isfile(nombre) else None)
        if navegador:
            break
    if not navegador:
        print("AVISO: sin Chrome ni Edge no se ha generado el PDF del tríptico.")
        if EN_CI:
            sys.exit(1)
        return
    pagina = "file:///" + os.path.abspath(
        os.path.join(SALIDA, "folleto-primeros-pasos.html")).replace(os.sep, "/").lstrip("/")
    destino = os.path.abspath(os.path.join(SALIDA, PDF_TRIPTICO))
    resultado = subprocess.run(
        [navegador, "--headless=new", "--disable-gpu", "--no-sandbox",
         "--no-pdf-header-footer", "--print-to-pdf=" + destino, pagina],
        capture_output=True, text=True, encoding="utf-8", errors="replace")
    if resultado.returncode != 0 or not os.path.isfile(destino):
        print("AVISO: no se ha podido generar el PDF del tríptico:\n"
              + resultado.stderr[-1500:])
        if EN_CI:
            sys.exit(1)
    else:
        print("Generado el PDF del tríptico.")


def avisar(mensaje):
    """Aviso en la consola y, en GitHub Actions, también en el resumen de
    la publicación (formato ::warning::)."""
    print("AVISO: " + mensaje)
    if EN_CI:
        print("::warning::" + mensaje)


def read(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def apply_active(template_text, links, active_href):
    """Sustituye cada token {{ACTIVE:href}} por aria-current="page" si
    coincide con el enlace activo, o lo elimina si no."""
    out = template_text
    for href in links:
        token = "{{ACTIVE:%s}}" % href
        replacement = ' aria-current="page"' if href == active_href else ""
        out = out.replace(token, replacement)
    return out


def parse_page(text):
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if not m:
        raise ValueError("Página sin bloque de metadatos (front matter) válido")
    meta_block, body = m.group(1), m.group(2)
    meta = {}
    for line in meta_block.splitlines():
        if not line.strip():
            continue
        key, _, value = line.partition(":")
        meta[key.strip()] = value.strip()
    return meta, body.strip("\n")


def versionar_editor():
    """Pone ?v=<huella> a editor.js y editor.css en /admin/index.html. GitHub
    Pages deja los archivos 10 minutos en la caché del navegador: sin esto, tras
    un cambio, el navegador podía mezclar un index.html nuevo con un editor.js
    viejo y el editor salía a medias (listas vacías)."""
    carpeta = os.path.join(SALIDA, "admin")
    ruta = os.path.join(carpeta, "index.html")
    if not os.path.exists(ruta):
        return
    huella = hashlib.sha1()
    for nombre in ("editor.js", "editor.css"):
        with open(os.path.join(carpeta, nombre), "rb") as fh:
            huella.update(fh.read())
    v = huella.hexdigest()[:10]
    texto = read(ruta)
    for nombre in ("editor.js", "editor.css"):
        texto = texto.replace('"%s"' % nombre, '"%s?v=%s"' % (nombre, v))
    with open(ruta, "w", encoding="utf-8", newline="") as fh:
        fh.write(texto)


def build():
    layout = read("templates/layout.html")
    navbar_tpl = read("templates/navbar.html")
    footer = read("templates/footer.html")

    subnav_templates = {key: read(path) for key, path in SUBNAV_FILES.items()}
    cierre_templates = {key: read(path) for key, path in CIERRE_FILES.items()}
    aviso_ia_tpl = read(AVISO_IA_FILE)
    terminos_glosario = leer_terminos_glosario()
    definiciones_glosario = leer_definiciones_glosario()
    correos = leer_correos()
    citas_con_fecha, citas_repetidas = leer_agenda()
    medios_prensa = leer_prensa()
    hoy = datetime.date.today()
    citas_futuras = [c for c in citas_con_fecha if c["fecha"] >= hoy]
    desde = hace_meses(hoy, MESES_ULTIMAS_FECHAS)
    citas_pasadas = [c for c in reversed(citas_con_fecha) if desde <= c["fecha"] < hoy]
    # La Agenda queda fuera de la web (dic. 2026): nadie la mantiene. Las fechas
    # clave y las actividades recurrentes están en «Qué hacemos > Durante el
    # año». Para recuperarla, volver a la comprobación de citas recientes:
    #   any(c["fecha"] >= hace_meses(hoy, AGENDA_VISIBLE_MESES) for c in citas_con_fecha)
    agenda_visible = False
    navbar_tpl = solo_si(navbar_tpl, "AGENDA", agenda_visible)
    footer = solo_si(footer, "AGENDA", agenda_visible)
    sin_indexar = set(SIN_INDEXAR) | (set() if agenda_visible else {"agenda.html"})
    noticias = leer_actualidad()
    # Cada cita pasada enlaza con su crónica, si la hay en Actualidad
    cronicas = {n["cita"]: n["id"] for n in noticias if n.get("cita")}
    for cita in citas_pasadas:
        cita["cronica"] = cronicas.get(clave_cita(cita["fecha"].isoformat(), cita["titulo"]))
    # Actualidad queda fuera de la web (dic. 2026): nadie la mantiene. Para
    # recuperarla, volver a la comprobación de noticias recientes:
    #   any(n["fecha"] >= hace_meses(hoy, ACTUALIDAD_VISIBLE_MESES) for n in noticias)
    actualidad_visible = False
    footer = solo_si(footer, "ACTUALIDAD", actualidad_visible)
    if not actualidad_visible:
        sin_indexar.add("actualidad.html")

    page_paths = []
    for dirpath, _dirnames, filenames in os.walk("pages"):
        for name in filenames:
            if name.endswith(".html"):
                page_paths.append(os.path.join(dirpath, name))
    page_paths.sort()

    seen = {}
    for page_path in page_paths:
        fname = os.path.basename(page_path)
        if fname in seen:
            raise ValueError(f"Nombre de página duplicado: {page_path} y {seen[fname]}")
        seen[fname] = page_path
    # Título corto de cada página (sin « | Sección | AMAC-GEMA»), para los
    # enlaces «Anterior / Siguiente»
    titulos = {}
    subnav_de, creadas = {}, []
    for p in page_paths:
        # El nombre visible de la página es su <h1>; el título de la pestaña
        # puede llevar además el lugar («… en Zaragoza») para los buscadores
        meta_p, contenido_p = parse_page(read(p))
        h1 = re.search(r"<h1[^>]*>(.*?)</h1>", contenido_p, re.S)
        titulos[os.path.basename(p)] = (_texto_plano(h1.group(1)) if h1
                                        else meta_p.get("title", "").split(" | ")[0])
        subnav_de[os.path.basename(p)] = meta_p.get("subnav", "")
        if meta_p.get("creada") == "editor":
            creadas.append(os.path.basename(p))
    ampliar_recorridos(subnav_de, creadas)

    # La salida se rehace desde cero: así una página borrada o renombrada en
    # pages/ no deja un .html huérfano publicado.
    if os.path.isdir(SALIDA):
        shutil.rmtree(SALIDA)
    os.makedirs(SALIDA)
    for carpeta in ESTATICOS:
        shutil.copytree(carpeta, os.path.join(SALIDA, carpeta))
    versionar_editor()
    preparar_calendarios(citas_futuras)
    # Fotos subidas desde el editor: miniatura y versión grande, como las galerías
    preparar_fotos([f for c in citas_con_fecha + citas_repetidas for f in c["fotos"]]
                   + [f for n in noticias for f in n["fotos"]])
    galerias = {}
    for marcador, ajustes in GALERIAS.items():
        fotos = leer_galeria(ajustes["fuente"])
        preparar_fotos(fotos)
        galerias[marcador] = galeria_html(fotos, ajustes)

    built = []
    # Páginas a las que se puede enlazar sin «.html» (ver acortar_enlaces)
    paginas_publicadas = set(seen) | set(REDIRECCIONES)
    sin_revisar = []
    sin_revision_medica = []

    for page_path in page_paths:
        fname = os.path.basename(page_path)
        meta, content = parse_page(read(page_path))

        navbar = apply_active(navbar_tpl, NAV_LINKS, meta.get("nav", ""))

        subnav_html = ""
        subnav_key = meta.get("subnav", "")
        if subnav_key:
            tpl = subnav_templates[subnav_key]
            subnav_html = apply_active(tpl, SUBNAV_LINKS[subnav_key], fname)

        estado_preguntas = None
        if "{{PREGUNTAS_FRECUENTES}}" in content:
            preguntas_html, estado_preguntas = preguntas_frecuentes_html(leer_preguntas())
            content = content.replace("{{PREGUNTAS_FRECUENTES}}", vista("preguntas", preguntas_html))
        content = (content
                   .replace("{{AGENDA}}", vista("agenda", agenda_html(citas_futuras, citas_pasadas, citas_repetidas)))
                   .replace("{{PROXIMAS_CITAS}}", proximas_citas_html(citas_futuras))
                   .replace("{{ACTUALIDAD}}", vista("actualidad", actualidad_html(noticias)))
                   .replace("{{ULTIMAS_NOTICIAS}}", ultimas_noticias_html(noticias, actualidad_visible))
                   .replace("{{ANIOS_ACOMPANANDO}}", str(anios_acompanando(hoy)))
                   .replace("{{URL_PRIMEROS_PASOS}}",
                            url_publica("me-acaban-de-diagnosticar.html").split("://", 1)[1]))
        if "{{PRENSA_MEDIOS}}" in content:
            content = content.replace("{{PRENSA_MEDIOS}}", vista("prensa", prensa_html(medios_prensa)))
        content = content.replace("{{PRENSA_RECIENTES}}", prensa_recientes_html(medios_prensa))
        content = re.sub(r"\{\{MATERIALES:([a-z-]+)\}\}", lambda m: materiales_html(m.group(1)), content)
        for marcador, pintada in galerias.items():
            content = content.replace("{{%s}}" % marcador, pintada)
        content = generar_indice(content)
        content = poner_iconos(content)

        en_hablando = os.path.normpath(page_path).split(os.sep)[1] == "hablando-de-cancer"
        if en_hablando and fname not in GLOSARIO_SIN_ENLACE:
            content = enlazar_glosario(content, fname, terminos_glosario)
            content += definiciones_de_pagina(content, definiciones_glosario)
        if en_hablando and fname not in SIN_BOTON_IMPRIMIR:
            tiempo = "" if fname in SIN_TIEMPO_LECTURA else tiempo_lectura(content)
            content = poner_boton_imprimir(content, tiempo)
        content += anterior_siguiente(fname, titulos)

        revision = meta.get("revision", "")
        con_ia = meta.get("aviso") == "ia"
        # Revisada: el aviso grande de IA desaparece y la revisión (con la
        # mención a la IA, si la hubo) va al final de la página
        if con_ia and not (en_hablando and revision):
            content = aviso_ia(aviso_ia_tpl, revision, en_hablando, estado_preguntas) + content
        if en_hablando and revision:
            # Pegada al contenido: antes de «Anterior / Siguiente», si lo hay
            nota = nota_revision(revision, con_ia)
            content = content.replace(NOTA_IA_RECUADRO, "")
            if '<nav class="anterior-siguiente"' in content:
                content = content.replace('\n<nav class="anterior-siguiente"',
                                          nota + '<nav class="anterior-siguiente"', 1)
            else:
                content += nota
        medica = en_hablando and fname not in SIN_PAGINA_MEDICA
        if medica and not revision:
            sin_revision_medica.append(fname)

        cierre_html = ""
        cierre_key = meta.get("cierre", "")
        if cierre_key:
            cierre_html = cierre_templates[cierre_key]

        page_html = (
            layout
            .replace("{{URL}}", url_publica(fname))
            .replace("{{IMAGEN_COMPARTIR}}",
                     SITE_URL + imagen_compartir(fname, meta.get("title", ""), content,
                                                 tema_de(page_path)))
            .replace("{{SITE_URL}}", SITE_URL)
            .replace("{{TITLE}}", meta.get("title", ""))
            .replace("{{DESCRIPTION}}", meta.get("description", ""))
            .replace("{{NAVBAR}}", navbar)
            .replace("{{SUBNAV}}", subnav_html)
            .replace("{{CONTENT}}", content)
            .replace("{{CIERRE}}", cierre_html)
            .replace("{{FOOTER}}", footer)
            .replace("{{NOTA_IMPRESION}}", NOTA_IMPRESION if en_hablando else "")
            .replace("{{CANONICAL}}",
                     '<meta name="robots" content="noindex">'
                     if fname in sin_indexar or fname == "404.html"
                     else '<link rel="canonical" href="%s">'
                     % url_publica(fname))
            .replace("{{DATOS_ESTRUCTURADOS}}",
                     (datos_estructurados() if fname == "index.html" else "")
                     + ("" if fname in sin_indexar or fname == "404.html"
                        else migas(fname, meta, subnav_templates.get(subnav_key), titulos))
                     + (preguntas_estructuradas(content) if fname == "preguntas-frecuentes.html" else "")
                     + (eventos_estructurados(citas_futuras) if fname == "agenda.html" else "")
                     + (pagina_medica(meta, fname, titulos, page_path) if medica else ""))
            .replace("{{CABECERA_EXTRA}}", cabecera_extra())
            .replace("{{TEXTO_ANALITICA}}",
                     TEXTO_ANALITICA[True if GOATCOUNTER else "propia" if ESTADISTICAS_URL else False])
            .replace("{{PROVEEDOR_ESTADISTICAS}}",
                     (PROVEEDOR_ESTADISTICAS if GOATCOUNTER else "")
                     + (PROVEEDOR_PROPIO if ESTADISTICAS_URL else ""))
        )

        if fname in sin_indexar:
            page_html = page_html.replace(" data-pagefind-body", "", 1)

        if tema_de(page_path):
            page_html = page_html.replace("<body>", '<body data-tema="%s">' % tema_de(page_path), 1)
        # Sección de la página, para el contador de visitas (nav sin .html)
        page_html = page_html.replace(
            "<body", '<body data-seccion="%s"' % (meta.get("nav", "").replace(".html", "") or "otras"), 1)
        page_html = avisar_pestana_nueva(page_html)
        page_html = poner_correos(page_html, correos, fname)
        page_html = marcar_clics(page_html)

        page_html = acortar_enlaces(page_html, paginas_publicadas)

        # GitHub Pages sirve 404.html para cualquier ruta inexistente, incluso
        # a varias carpetas de profundidad: sin <base>, sus rutas relativas
        # (CSS, imágenes, enlaces) apuntarían a sitios que no existen.
        if fname == "404.html":
            page_html = page_html.replace("{{WEB_ANTIGUA}}", script_web_antigua())
            page_html = page_html.replace(
                '<meta charset="UTF-8">',
                '<meta charset="UTF-8">\n  <base href="%s">' % SITE_URL, 1)

        with open(os.path.join(SALIDA, fname), "w", encoding="utf-8") as fh:
            fh.write(page_html)
        built.append(fname)

        if meta.get("aviso") == "ia" and not meta.get("revision") and not estado_preguntas:
            sin_revisar.append(fname)

    print(f"Generadas {len(built)} páginas en {SALIDA}/.")
    pendientes = sorted(f for f in built
                        if 'class="pendiente"' in read(os.path.join(SALIDA, f)))
    if pendientes:
        avisar("datos marcados como pendientes en: " + ", ".join(pendientes))
    if sin_revisar:
        avisar("contenido elaborado con IA sin revisión profesional en: "
               + ", ".join(sorted(sin_revisar)) + " (ver PENDIENTES.md)")
    if sin_revision_medica:
        avisar("%d páginas de Hablando de cáncer sin «revision:» (nadie ha "
               "revisado su contenido médico)" % len(sin_revision_medica))

    escribir_sitemap(built, sin_indexar, seen)
    escribir_cname()
    escribir_indexnow()
    escribir_redirecciones(set(built))
    escribir_web_antigua(set(built))
    if "--sin-buscador" in sys.argv:
        print("AVISO: sin buscador, QR ni PDF del tríptico (--sin-buscador).")
    else:
        generar_buscador()
        generar_qr()
        generar_pdf_triptico()


if __name__ == "__main__":
    build()
