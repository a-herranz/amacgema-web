"""Avisa a Bing (IndexNow) de las páginas de la web publicada.

IndexNow es el protocolo con el que Bing, Yandex, Seznam y otros se enteran
al momento de las páginas nuevas o cambiadas (Google no lo usa: para Google,
el sitemap en Search Console). No hace falta cuenta: basta la clave que el
build publica en la raíz (INDEXNOW_CLAVE en build.py).

    python scripts/indexnow.py                 todas las páginas del sitemap
    python scripts/indexnow.py contacto agenda solo esas

Úsalo tras cambios de verdad (una página nueva, una revisión), no en cada
publicación: avisar de páginas que no cambian no ayuda y puede restar.
"""
import json
import os
import re
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import INDEXNOW_CLAVE, SITE_URL, url_publica  # noqa: E402

SITEMAP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "publicar", "sitemap.xml")


def main():
    if len(sys.argv) > 1:
        urls = [url_publica(p if p.endswith(".html") else p + ".html") for p in sys.argv[1:]]
    else:
        with open(SITEMAP, encoding="utf-8") as fh:
            urls = re.findall(r"<loc>([^<]+)</loc>", fh.read())
    host = re.match(r"https?://([^/]+)/", SITE_URL).group(1)
    datos = {"host": host, "key": INDEXNOW_CLAVE,
             "keyLocation": SITE_URL + INDEXNOW_CLAVE + ".txt", "urlList": urls}
    peticion = urllib.request.Request(
        "https://api.indexnow.org/indexnow", data=json.dumps(datos).encode("utf-8"),
        headers={"Content-Type": "application/json; charset=utf-8"}, method="POST")
    with urllib.request.urlopen(peticion, timeout=30) as respuesta:
        print("IndexNow: %d direcciones enviadas, respuesta %d" % (len(urls), respuesta.status))
    # 200 o 202: recibido. 403: la clave no está publicada todavía.


if __name__ == "__main__":
    main()
