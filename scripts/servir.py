"""Sirve publicar/ en http://localhost:8000 como lo hace GitHub Pages.

La web enlaza sus páginas sin «.html» (/contacto en vez de /contacto.html;
ver ruta_publica en build.py). GitHub Pages lo entiende, pero
python -m http.server no: este servidor añade «.html» cuando la dirección
no existe tal cual, y sirve 404.html si tampoco existe así.

    python scripts/build.py
    python scripts/servir.py          (o: python scripts/servir.py 8080)
"""
import functools
import http.server
import os
import sys

SALIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "publicar")


class Manejador(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        ruta, _, resto = self.path.partition("?")
        ruta = ruta.split("#")[0]
        local = self.translate_path(ruta)
        if not os.path.exists(local) and os.path.isfile(local + ".html"):
            self.path = ruta + ".html" + ("?" + resto if resto else "")
        elif not os.path.exists(local):
            self.path = "/404.html"
        return super().send_head()


if __name__ == "__main__":
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    manejador = functools.partial(Manejador, directory=os.path.abspath(SALIDA))
    print("Web en http://localhost:%d (Ctrl+C para parar)" % puerto)
    http.server.ThreadingHTTPServer(("", puerto), manejador).serve_forever()
