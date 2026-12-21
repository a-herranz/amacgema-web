# Publicar la web en mujerycancer.org

Plan para el día en que la web pase de `a-herranz.github.io/amacgema-web` a
`mujerycancer.org`, el dominio que tiene AMAC-GEMA desde 2004. La web sigue
visible durante todo el proceso y cada paso se puede deshacer.

**Estado (diciembre de 2026): todo preparado, falta el acceso al dominio.**
La web ya se ha generado y comprobado como quedará en el dominio (ver
«Ensayo»), y `scripts/comprobar_dominio.py` dice en cualquier momento qué
falta. Hoy falla, como es normal: el dominio sigue apuntando al WordPress.

## 1. Antes (asociación)

- [ ] **Renovar el dominio**: caduca el **9 de enero de 2027**. Registrador:
      Arsys / Nicline; el DNS se gestiona en Interdominios. Si no se recupera
      el acceso a tiempo, pedir al menos que lo renueven.
- [ ] **Recuperar el acceso** al panel de Interdominios (o de Arsys) con
      permiso para cambiar el DNS. Lo está haciendo Alberto (dic. 2026).
- [x] **Correo `@mujerycancer.org`**: nadie lo usa (confirmado en dic. 2026);
      el correo oficial es amacgema@gmail.com. El dominio tiene servidor de
      correo propio (`mail.mujerycancer.org`); el cambio no lo toca. Como no
      se usa, el alojamiento actual se puede dar de baja después del cambio,
      pero **nunca antes de renovar el dominio** ni sin comprobar que la
      renovación del dominio no va en el mismo contrato.
- [ ] **Copia del WordPress actual** desde su panel de Plesk (aunque solo
      tenga contenido de ejemplo).
- [ ] **Datos legales** del aviso legal y la política de privacidad: con el
      dominio, la web pasa a ser la oficial.
- [ ] **Cuenta de Google de la asociación** para Search Console (si puede ser,
      la misma que tenga o vaya a tener la ficha de Google Maps).

## 2. Un día antes (quien tenga acceso al DNS)

- [ ] Hacer una **captura de pantalla** de la zona DNS tal como está: es la
      vuelta atrás.
- [ ] Si el panel deja cambiar el **TTL**, bajarlo a 300 segundos (5 minutos)
      en los registros `@` y `www`: así el cambio y una posible vuelta atrás
      llegan antes a todo el mundo.

## 3. El día del cambio

### 3.1 DNS (quien tenga acceso a Interdominios)

| Tipo | Nombre | Valor | Qué hacer |
|---|---|---|---|
| A | `@` | `93.174.4.71` | **Borrar** (es el WordPress actual) |
| A | `@` | `185.199.108.153` | Añadir |
| A | `@` | `185.199.109.153` | Añadir |
| A | `@` | `185.199.110.153` | Añadir |
| A | `@` | `185.199.111.153` | Añadir |
| CNAME | `www` | `a-herranz.github.io` | Añadir o sustituir |
| TXT | `_github-pages-challenge-a-herranz` | el valor que dé GitHub (abajo) | Añadir |
| TXT | `@` | el valor que dé Google Search Console (abajo) | Añadir |
| MX, `mail` y el resto | — | — | **No tocar** |

Los dos registros TXT no cambian nada de la web: solo demuestran que el
dominio es nuestro. Conviene ponerlos en la misma visita al panel:

- **GitHub** (evita que otra cuenta pueda usar el dominio): en GitHub,
  *Settings* de la cuenta → *Pages* → *Add a domain* → `mujerycancer.org`.
  Da el valor del TXT; tras añadirlo al DNS, pulsar *Verify*.
- **Google Search Console**: *Añadir propiedad* → *Dominio* →
  `mujerycancer.org`. Da el valor del TXT; tras añadirlo, pulsar *Verificar*.

Los cambios tardan en llegar entre unos minutos y unas horas.

### 3.2 Web (técnico)

1. Comprobar que el DNS ya apunta a GitHub:
   `python scripts/comprobar_dominio.py` (el apartado 1 debe salir en OK).
2. En `scripts/build.py`, poner `SITE_URL = DOMINIO_PROPIO`.
3. Decirle a GitHub Pages el dominio:
   `gh api -X PUT repos/a-herranz/amacgema-web/pages -f cname=mujerycancer.org`
   (o en *Settings → Pages → Custom domain* del repositorio). Con la
   publicación por GitHub Actions, el archivo `CNAME` que crea el build no
   basta: hace falta este paso.
4. Subir el cambio de `SITE_URL` a `main` (se publica solo).
5. Esperar al certificado (normalmente menos de una hora; en *Settings →
   Pages* deja de decir que está pendiente) y activar HTTPS:
   `gh api -X PUT repos/a-herranz/amacgema-web/pages -F https_enforced=true`.

### 3.3 Comprobaciones

`python scripts/comprobar_dominio.py` revisa solo: DNS, correo, HTTPS, www,
páginas clave, el QR y el PDF del folleto, direcciones de la web antigua y
que la dirección provisional redirige. Debe terminar en «Todo correcto».

A mano, además:
- [ ] Abrir la web en el móvil y en el ordenador, con el candado.
- [ ] Escanear el QR del folleto impreso nuevo: lleva a la dirección nueva.
- [ ] Una dirección de la web antigua .php, por ejemplo
      `mujerycancer.org/noticia.php?ID=120`, acaba en la Agenda.

### Si algo falla

Poner en el DNS el registro A antiguo (`93.174.4.71`), quitar los cuatro de
GitHub y el CNAME de `www`; en GitHub, quitar el dominio
(`gh api -X PUT repos/a-herranz/amacgema-web/pages -f cname=`) y volver a
poner la dirección provisional en `SITE_URL`. Todo queda como estaba.

## Ensayo (hecho en diciembre de 2026)

La web se generó con la dirección del dominio, sin publicarla:

    AMACGEMA_SITE_URL=https://mujerycancer.org/ python scripts/build.py
    python scripts/comprobar.py

Resultado: 0 errores; archivo `CNAME` con `mujerycancer.org`; canonical,
sitemap, robots, imágenes para compartir, datos para Google y QR del folleto
con la dirección nueva; ninguna referencia a la dirección provisional; las
149 direcciones de la web antigua y las .php de 2011-2019 llevan a su página.

## 4. Después

- [ ] **Search Console**: enviar `sitemap.xml`.
- [ ] **Google Business Profile**: ficha de la sede con la web nueva.
- [ ] Poner la web en la biografía de **Facebook** e **Instagram**.
- [ ] Pedir que actualicen el enlace: guía de asociaciones del Ayuntamiento de
      Zaragoza (que además tiene la dirección antigua, «3º C»), FECMA,
      Gobierno de Aragón y los medios que han entrevistado a la asociación.
- [ ] Imprimir el folleto nuevo (su QR ya lleva al dominio).
- [ ] Activar la **renovación automática** del dominio y dejar como contacto un
      correo de la asociación, no de una persona.
- [ ] Cuando se sepa que el correo no depende de él, dar de baja el
      alojamiento del WordPress antiguo.
- [ ] Repasar [LIMITES-GITHUB-PAGES.md](LIMITES-GITHUB-PAGES.md): los límites
      de la dirección provisional quedan resueltos; tacharlos de la lista.
- [ ] A medio plazo: pasar el repositorio de GitHub a una cuenta de la
      asociación (cambiaría el CNAME de `www`).
