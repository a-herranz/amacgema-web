"""Revisión de salud de la web publicada: lo que se puede estropear solo,
sin que nadie toque nada.

Uso (desde la carpeta del proyecto, después de scripts/build.py):
    python scripts/vigilar.py [informe.md]

Comprueba:
  1. Enlaces externos: que las webs a las que enlazamos siguen existiendo.
  2. Certificado HTTPS del dominio: días que le quedan (GitHub lo renueva
     solo; si baja de 20 días, algo falla).
  3. Caducidad del dominio en el registro público (RDAP): avisa si quedan
     menos de 45 días.
  4. Publicación en el dominio (scripts/comprobar_dominio.py): DNS, HTTPS,
     www, páginas clave y direcciones de la web antigua.

Escribe un informe en Markdown (por defecto en pantalla) y termina con
código 1 si hay algún problema. Lo lanza cada mes el flujo
.github/workflows/vigilar.yml, que abre una incidencia en GitHub si falla.
No cambia nada.
"""
import concurrent.futures
import datetime
import json
import os
import re
import socket
import ssl
import subprocess
import sys
import urllib.error
import urllib.request
from html.parser import HTMLParser

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, "publicar")
DOMINIO = "mujerycancer.org"
RDAP = "https://rdap.publicinterestregistry.org/rdap/domain/" + DOMINIO
DIAS_CERTIFICADO = 20
DIAS_DOMINIO = 45
# Algunas webs responden 404 a lo que no parece un navegador
AGENTE = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
          "(KHTML, like Gecko) Chrome/130.0 Safari/537.36")

# Webs que rechazan a los programas (piden iniciar sesión o devuelven 403
# siempre): no se pueden comprobar así y no se cuentan como rotas.
SIN_COMPROBAR = ("facebook.com", "instagram.com", "linkedin.com", "x.com",
                 "twitter.com", "tiktok.com", "wa.me", "maps.app.goo.gl")

problemas = []   # cosas que hay que arreglar
avisos = []      # cosas que conviene mirar, pero pueden ser falsas alarmas
lineas = []


class Enlaces(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = set()

    def handle_starttag(self, tag, attrs):
        for nombre, valor in attrs:
            if nombre in ("href", "src") and valor and valor.startswith(("http://", "https://")):
                self.urls.add(valor.split("#")[0])


def enlaces_externos():
    """{url: [páginas donde aparece]}"""
    donde = {}
    for carpeta, _, archivos in os.walk(SALIDA):
        for archivo in archivos:
            if not archivo.endswith(".html"):
                continue
            ruta = os.path.join(carpeta, archivo)
            p = Enlaces()
            with open(ruta, encoding="utf-8") as f:
                p.feed(f.read())
            pagina = os.path.relpath(ruta, SALIDA).replace(os.sep, "/")
            for url in p.urls:
                if DOMINIO in url.split("/")[2]:
                    continue  # enlaces a la propia web: los revisa comprobar.py
                donde.setdefault(url, []).append(pagina)
    return donde


def probar(url):
    """(estado, detalle): estado es 'ok', 'roto' o 'dudoso'."""
    host = url.split("/")[2].lower()
    if any(host == d or host.endswith("." + d) for d in SIN_COMPROBAR):
        return "ok", "no se comprueba"
    for metodo in ("HEAD", "GET"):
        peticion = urllib.request.Request(url, method=metodo, headers={"User-Agent": AGENTE})
        try:
            with urllib.request.urlopen(peticion, timeout=25) as r:
                return "ok", str(r.status)
        except urllib.error.HTTPError as e:
            if metodo == "HEAD":
                continue  # muchas webs no aceptan HEAD: se repite con GET
            if e.code in (404, 410):
                return "roto", "código %d (la página ya no existe)" % e.code
            return "dudoso", "código %d" % e.code
        except (urllib.error.URLError, socket.timeout, ssl.SSLError, ConnectionError) as e:
            motivo = getattr(e, "reason", e)
            if isinstance(motivo, socket.gaierror):
                return "roto", "el dominio ya no existe"
            if metodo == "HEAD":
                continue
            return "dudoso", str(motivo)[:80]
    return "dudoso", "sin respuesta"


def revisar_enlaces():
    lineas.append("## 1. Enlaces externos\n")
    donde = enlaces_externos()
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as hilos:
        resultados = dict(zip(donde, hilos.map(probar, donde)))
    rotos = {u: r for u, r in resultados.items() if r[0] == "roto"}
    dudosos = {u: r for u, r in resultados.items() if r[0] == "dudoso"}
    lineas.append("%d enlaces revisados: %d rotos, %d que no se han podido confirmar.\n"
                  % (len(resultados), len(rotos), len(dudosos)))
    for titulo, grupo, lista in (("Rotos (hay que cambiarlos o quitarlos)", rotos, problemas),
                                 ("Sin confirmar (abrirlos a mano; suele ser la web que rechaza programas)", dudosos, avisos)):
        if grupo:
            lineas.append("**%s**\n" % titulo)
            for url, (_, detalle) in sorted(grupo.items()):
                paginas = ", ".join(sorted(set(donde[url]))[:4])
                lineas.append("- %s · %s · en %s" % (url, detalle, paginas))
                lista.append(url)
            lineas.append("")


def revisar_certificado():
    lineas.append("## 2. Certificado HTTPS\n")
    try:
        contexto = ssl.create_default_context()
        with socket.create_connection((DOMINIO, 443), timeout=20) as s:
            with contexto.wrap_socket(s, server_hostname=DOMINIO) as t:
                caduca = datetime.datetime.strptime(t.getpeercert()["notAfter"], "%b %d %H:%M:%S %Y %Z")
        ahora = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
        dias = (caduca - ahora).days
        texto = "Caduca el %s (quedan %d días). GitHub lo renueva solo." % (caduca.date(), dias)
        if dias < DIAS_CERTIFICADO:
            problemas.append("certificado")
            texto += " **Quedan menos de %d: revisar Settings > Pages en GitHub.**" % DIAS_CERTIFICADO
    except Exception as e:  # sin certificado válido, la web no abre
        problemas.append("certificado")
        texto = "**No se ha podido comprobar: %s**" % e
    lineas.append(texto + "\n")


def revisar_dominio():
    lineas.append("## 3. Caducidad del dominio\n")
    try:
        peticion = urllib.request.Request(RDAP, headers={"User-Agent": AGENTE})
        with urllib.request.urlopen(peticion, timeout=30) as r:
            datos = json.load(r)
        fecha = next(e["eventDate"] for e in datos.get("events", []) if e.get("eventAction") == "expiration")
        caduca = datetime.date.fromisoformat(fecha[:10])
        dias = (caduca - datetime.date.today()).days
        texto = "%s caduca el %s (quedan %d días)." % (DOMINIO, caduca, dias)
        if dias < DIAS_DOMINIO:
            problemas.append("dominio")
            texto += " **Comprobar en el panel de Arsys que la renovación está pagada.**"
    except Exception as e:
        avisos.append("dominio")
        texto = "No se ha podido consultar el registro público (%s). Mirarlo en el panel de Arsys." % e
    lineas.append(texto + "\n")


def revisar_publicacion():
    lineas.append("## 4. Publicación en el dominio\n")
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "comprobar_dominio.py")],
                       capture_output=True, text=True, errors="replace")
    fallos = [l.strip() for l in r.stdout.splitlines() if l.strip().startswith("FALLA")]
    if r.returncode == 0:
        lineas.append("Todo correcto: DNS, HTTPS, www, páginas clave y direcciones de la web antigua.\n")
    else:
        problemas.append("publicación")
        lineas.append("**Fallan estas comprobaciones** (detalles: `python scripts/comprobar_dominio.py`):\n")
        lineas.extend("- " + l[5:].strip() for l in fallos)
        lineas.append("")


def main():
    if not os.path.isdir(SALIDA):
        sys.exit("Falta la carpeta publicar/: ejecuta antes python scripts/build.py")
    lineas.append("# Revisión de la web, %s\n" % datetime.date.today().strftime("%d/%m/%Y"))
    revisar_enlaces()
    revisar_certificado()
    revisar_dominio()
    revisar_publicacion()
    n, m = len(problemas), len(avisos)
    resumen = ("Todo en orden." if not n else
               "%d %s que arreglar." % (n, "problema" if n == 1 else "problemas"))
    if m:
        resumen += " %d %s que mirar a mano." % (m, "cosa" if m == 1 else "cosas")
    lineas.insert(1, "**%s**\n" % resumen)
    informe = "\n".join(lineas) + "\n"
    if len(sys.argv) > 1:
        with open(sys.argv[1], "w", encoding="utf-8") as f:
            f.write(informe)
    print(informe)
    sys.exit(1 if problemas else 0)


if __name__ == "__main__":
    main()
