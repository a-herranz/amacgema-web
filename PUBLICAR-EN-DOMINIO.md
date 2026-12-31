# Publicar la web en mujerycancer.org

Plan para el día en que la web pase de `a-herranz.github.io/amacgema-web` a
`mujerycancer.org`, el dominio que tiene AMAC-GEMA desde 2004. La web sigue
visible durante todo el proceso y cada paso se puede deshacer.

**Estado: hecho el 21 de diciembre de 2026.** La web se publica en
https://mujerycancer.org/ con HTTPS; `www` y la dirección provisional
redirigen al dominio, y `scripts/comprobar_dominio.py` termina en «Todo
correcto». Quedan las tareas de «4. Después».

Cómo se hizo (distinto de lo previsto): el DNS **ya no está en
Interdominios**. En el panel de Arsys (cuenta de la asociación, producto
«Registro .org mujerycancer.org») se preparó la zona en *Panel de control ›
Entradas DNS* (registros de la tabla de abajo, más una copia del correo:
MX 10 `mail.mujerycancer.org`, `mail` y `webmail` a `93.174.4.71` y el TXT
de SPF) y después, en *Panel de control › Servidores DNS › Modificar*, se
cambiaron los servidores del dominio a `dns1.servidoresdns.net` y
`dns2.servidoresdns.net`. El botón «Asignar los servidores DNS del hosting
al dominio» daba «Error desconocido». **Vuelta atrás**: poner de nuevo
`dns1.interdominios.com` y `dns2.interdominios.com` en ese mismo sitio (la
zona antigua de Interdominios sigue allí, intacta).

## 1. Antes (asociación)

- [x] **Renovar el dominio**: pagos gestionados con Arsys (dic. 2026). El
      panel dice «Renovación: 09/01/2028».
- [x] **Acceso al panel de Arsys** (dic. 2026), donde están el registro y,
      desde el cambio, el DNS.
- [x] **Confirmar los datos del titular** del dominio con Arsys (dic. 2026).
- [x] **Contraseña de Arsys** en manos de la asociación (dic. 2026).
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
- [x] **Cuenta de Google de la asociación**: `amacgema@gmail.com` (dic. 2026).
      Con ella se crean Search Console y la ficha de Google Maps.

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

- [x] **GitHub**: dominio verificado en <https://github.com/settings/pages> (el
      TXT `_github-pages-challenge-a-herranz` está en la zona de Arsys; no borrarlo).
- [ ] **Search Console**: crear la propiedad de dominio, añadir su TXT en
      *Entradas DNS* de Arsys, verificar y enviar `sitemap.xml`.
- [ ] **mujerycancer.com** (está en la misma cuenta de Arsys): la asociación
      confirmó en dic. 2026 que debe redirigir a https://mujerycancer.org/. Se
      hace en el panel de Arsys, como redirección web permanente (301), y no
      en esta web, porque GitHub Pages solo sirve un dominio. Su correo
      («Correo Básico») se deja sin uso. **amacgema.org**: no se va a comprar.
- [x] **Google Business Profile**: ficha creada (dic. 2026), https://maps.app.goo.gl/iqPRvy6upT3NCryE8. Verificada por llamada con código (dic. 2026). Falta completar descripción, servicios y fotos (ver [GOOGLE-MAPS.md](GOOGLE-MAPS.md)).
- [ ] Poner la web en la biografía de **Facebook** e **Instagram**.
- [ ] Pedir que actualicen el enlace: guía de asociaciones del Ayuntamiento de
      Zaragoza (la asociación decidió dejar su dirección como está), FECMA,
      Gobierno de Aragón y los medios que han entrevistado a la asociación.
- [ ] Imprimir el folleto nuevo (su QR ya lleva al dominio).
- [x] Renovación del dominio y datos del titular resueltos con Arsys
      (dic. 2026).
- [ ] Cuando se sepa que el correo no depende de él, dar de baja el
      alojamiento del WordPress antiguo.
- [x] Repasar [LIMITES-GITHUB-PAGES.md](LIMITES-GITHUB-PAGES.md): los límites
      de la dirección provisional quedan resueltos.
- [ ] A medio plazo: pasar el repositorio de GitHub a una cuenta de la
      asociación (cambiaría el CNAME de `www`).
