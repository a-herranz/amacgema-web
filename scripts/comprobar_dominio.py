"""Comprueba, desde fuera, si la web está bien publicada en el dominio propio.

Uso (desde la carpeta del proyecto):
    python scripts/comprobar_dominio.py

Se puede lanzar en cualquier momento: antes del cambio de DNS dice qué falta
por hacer; después, confirma que todo funciona. No cambia nada. Necesita
curl y nslookup (vienen con Windows 10 y con Linux).
Ver PUBLICAR-EN-DOMINIO.md.
"""
import re
import subprocess
import sys

DOMINIO = "mujerycancer.org"
WEB = "https://%s/" % DOMINIO
ANTIGUA = "https://a-herranz.github.io/amacgema-web/"
IPS_GITHUB = {"185.199.108.153", "185.199.109.153", "185.199.110.153", "185.199.111.153"}
IP_WORDPRESS = "93.174.4.71"
CNAME_WWW = "a-herranz.github.io"

resultados = []


def anotar(bien, que, detalle=""):
    resultados.append(bien)
    print("  %s %s%s" % ("OK   " if bien else "FALLA", que, (" · " + detalle) if detalle else ""))


def nslookup(tipo, nombre):
    r = subprocess.run(["nslookup", "-type=" + tipo, nombre, "8.8.8.8"],
                       capture_output=True, text=True, errors="replace")
    return r.stdout


def curl(url, *extra):
    """(código, dirección final, cabeceras + cuerpo)"""
    r = subprocess.run(["curl", "-s", "-m", "25", "-A", "Mozilla/5.0", "-D", "-",
                        "-w", "\n@@%{http_code} %{url_effective}"] + list(extra) + [url],
                       capture_output=True, text=True, errors="replace")
    salida = r.stdout
    m = re.search(r"\n@@(\d+) (\S*)$", salida)
    return (m.group(1), m.group(2), salida) if m else ("000", "", salida)


print("\n1. DNS (panel de Arsys: Entradas DNS de mujerycancer.org)")
a = nslookup("A", DOMINIO)
# Con varias direcciones, nslookup pone una por línea: se toman todas las
# que vienen después del primer nombre (las de antes son del servidor
# consultado). En Linux repite «Name:» antes de cada dirección.
clave = "Name:" if "Name:" in a else "Nombre:"
ips = set(re.findall(r"\b(\d{1,3}(?:\.\d{1,3}){3})\b", a.split(clave, 1)[-1]))
anotar(IPS_GITHUB <= ips, "%s apunta a GitHub Pages" % DOMINIO, ", ".join(sorted(ips)) or "sin respuesta")
anotar(IP_WORDPRESS not in ips, "ya no apunta al WordPress antiguo (%s)" % IP_WORDPRESS)
www = nslookup("CNAME", "www." + DOMINIO)
anotar(CNAME_WWW in www, "www.%s es un CNAME a %s" % (DOMINIO, CNAME_WWW))
mx = nslookup("MX", DOMINIO)
anotar("mail." + DOMINIO in mx or "exchanger" in mx, "el correo (MX) sigue configurado",
       "no tocar los registros MX")

print("\n2. La web en el dominio")
codigo, final, cuerpo = curl(WEB)
anotar(codigo == "200", "%s responde" % WEB, "código " + codigo)
anotar('rel="canonical" href="%s"' % WEB in cuerpo, "es la web nueva (canonical con el dominio)")
codigo, final, _ = curl("http://%s/" % DOMINIO, "-L")
anotar(final.startswith("https://"), "http:// lleva a https:// (Enforce HTTPS en GitHub)", final)
codigo, final, _ = curl("https://www.%s/" % DOMINIO, "-L")
anotar(final.rstrip("/") == WEB.rstrip("/"), "www lleva al dominio principal", final)
for pagina in ["me-acaban-de-diagnosticar.html", "contacto.html", "sitemap.xml", "robots.txt",
               "img/qr-primeros-pasos.svg", "docs/triptico-primeros-pasos.pdf"]:
    codigo, _, _ = curl(WEB + pagina)
    anotar(codigo == "200", pagina, "código " + codigo)

print("\n3. Direcciones de la web antigua (2004-2019)")
# Los destinos van sin «.html», como se publican (ver ruta_publica en build.py)
for antigua, destino in [("clinico/mama/causas.html", "cancer-de-mama"),
                         ("amac/conoce/fundadoras.html", "historia"),
                         ("proposito.html", "quienes-somos")]:
    codigo, _, cuerpo = curl(WEB + antigua)
    anotar(codigo == "200" and destino in cuerpo, antigua + " lleva a " + destino)
codigo, _, cuerpo = curl(WEB + "noticia.php?ID=120")
anotar(codigo == "404" and "reglas" in cuerpo, "noticia.php?ID=120: la 404 lleva a Actualidad",
       "lo hace el navegador al abrirla")

print("\n4. La dirección provisional")
codigo, final, _ = curl(ANTIGUA + "linfedema.html", "-L")
anotar(final.startswith(WEB), ANTIGUA + " redirige al dominio", final)

fallos = resultados.count(False)
print("\n%s\n" % ("Todo correcto." if not fallos else
                  "%d comprobaciones fallan. Antes del cambio de DNS es lo normal." % fallos))
sys.exit(1 if fallos else 0)
