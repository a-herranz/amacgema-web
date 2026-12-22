// Páginas médicas de «Hablando de cáncer»: se editan en el propio HTML.
// Cada párrafo, elemento de lista, título, pregunta o pie de foto es un
// «bloque» de texto con su número. Dentro del texto solo se admiten enlaces,
// negrita y cursiva, que se escriben así:
//   [texto](destino)   **negrita**   *cursiva*
// Todo bloque que tenga otra cosa (botones, tarjetas, marcadores {{...}},
// asteriscos sueltos, enlaces con clases...) queda bloqueado: se ve en la web
// pero el editor no lo toca.
//
// Estructura: se pueden añadir debajo de un bloque otro párrafo, otro
// elemento de lista, un título, un subtítulo o una pregunta desplegable (según
// dónde esté el bloque), y quitar bloques sueltos. También se crean páginas
// nuevas en una sección y se borran las que no enlaza nada más.
//
// La revisión profesional va en la cabecera de la página (revision: Nombre,
// cargo · AAAA-MM-DD), que ya lee scripts/build.py para el aviso y los datos
// estructurados. Solo la escribe el servidor.

// Las rutas son relativas a pages/. Se editan las páginas de «Hablando de
// cáncer» (menos las portadas y el glosario) y las fichas de las
// profesionales de «Qué hacemos».
export const CARPETA_PAGINAS = "pages/";
const HABLANDO = "hablando-de-cancer/";
// Las portadas y el glosario no tienen contenido médico propio (igual que
// SIN_PAGINA_MEDICA en scripts/build.py).
const SIN_REVISION = new Set([
  "hablando-de-cancer.html", "aspectos-generales.html", "cancer-de-mama.html",
  "cancer-ginecologico.html", "glosario.html",
]);

// Secciones donde se pueden crear páginas: carpeta, menú (templates/subnav)
// y portada, que lista sus páginas.
export const SECCIONES = {
  mama: { nombre: "Cáncer de mama", carpeta: HABLANDO + "cancer-de-mama/", subnav: "cancer-mama", portada: HABLANDO + "cancer-de-mama/cancer-de-mama.html" },
  gine: { nombre: "Cáncer ginecológico", carpeta: HABLANDO + "cancer-ginecologico/", subnav: "cancer-ginecologico", portada: HABLANDO + "cancer-ginecologico/cancer-ginecologico.html" },
  generales: { nombre: "Aspectos generales", carpeta: HABLANDO + "aspectos-generales/", subnav: "aspectos-generales", portada: HABLANDO + "aspectos-generales/aspectos-generales.html" },
};

// Fichas de las profesionales (sus servicios en «Qué hacemos»)
const FICHAS = "que-hacemos/ayuda-profesional/ayuda-profesional-";
export const FICHA_DE = {
  "trabajo-social": FICHAS + "trabajadorasocial.html",
  psicooncologia: FICHAS + "psicooncologa.html",
  fisioterapia: FICHAS + "fisioterapeuta.html",
};

// Qué páginas puede editar cada profesional: su ficha y las páginas de salud
// que son sobre todo de su especialidad. Una página mezclada (por ejemplo
// Después del tratamiento, con revisiones médicas y vuelta al trabajo) la
// revisa quien lleva la parte médica, no quien solo sabe de una de ellas.
// admin y medica editan todas.
export const PAGINAS_DE_ROL = {
  "trabajo-social": [FICHA_DE["trabajo-social"], HABLANDO + "aspectos-sociales.html"],
  psicooncologia: [FICHA_DE.psicooncologia, HABLANDO + "aspectos-psicologicos.html", HABLANDO + "familiares.html"],
  fisioterapia: [FICHA_DE.fisioterapia, HABLANDO + "linfedema.html"],
  // Ginecóloga: sin ficha (no es un servicio de la asociación). Las páginas
  // de cáncer ginecológico y las de fertilidad, anticoncepción y sexualidad.
  // No Me acaban de diagnosticar: es general y la lleva quien revise lo oncológico.
  ginecologia: [
    "cancer-de-ovario", "cancer-de-endometrio", "cancer-de-cervix", "cancer-de-vulva-y-vagina",
    "prevencion-diagnostico-precoz-ginecologico",
  ].map((p) => HABLANDO + "cancer-ginecologico/" + p + ".html")
    .concat([HABLANDO + "mujeres-jovenes.html", HABLANDO + "sexualidad.html"]),
  // Dietista-nutricionista: casi toda la página es nutrición
  nutricion: [HABLANDO + "alimentacion-y-ejercicio.html"],
  // Oncóloga médica: mama, aspectos generales y las páginas de seguimiento.
  // Si algún día hay una especialista en mama, se le pasan de aquí las de
  // Síntomas, Diagnóstico, Prevención y Cómo se diagnostica.
  oncologia: [
    "cancer-de-mama/sintomas", "cancer-de-mama/diagnostico", "cancer-de-mama/tratamiento",
    "cancer-de-mama/cancer-de-mama-avanzado", "cancer-de-mama/prevencion-diagnostico-precoz",
    "aspectos-generales/concepto", "aspectos-generales/itinerario-diagnostico",
    "aspectos-generales/planteamiento-terapeutico",
    "despues-del-tratamiento", "me-acaban-de-diagnosticar",
  ].map((p) => HABLANDO + p + ".html"),
};

export function esFicha(ruta) {
  return Object.values(FICHA_DE).includes(ruta);
}

export function esRutaDePagina(ruta) {
  if (esFicha(ruta)) return true;
  if (!ruta.startsWith(HABLANDO)) return false;
  const resto = ruta.slice(HABLANDO.length);
  if (!/^[a-z0-9-]+(\/[a-z0-9-]+)?\.html$/.test(resto)) return false;
  return !SIN_REVISION.has(resto.split("/").pop());
}

// Rutas que puede abrir este rol (todas para admin y medica)
export function puedeEditarPagina(rol, ruta) {
  if (!esRutaDePagina(ruta)) return false;
  if (rol === "admin" || rol === "medica") return true;
  return (PAGINAS_DE_ROL[rol] || []).includes(ruta);
}

const ENLACE = /^(https:\/\/[^\s)]+|[a-z0-9-]+\.html(#[a-z0-9-]+)?|tel:\+?[0-9]+|mailto:[^\s)@]+@[^\s)]+)$/i;
const BLOQUE = /<(p|li|h2|h3|h4|summary|dt|dd|figcaption|td|th)(\s[^>]*)?>((?:[^<]|<\/?(?:strong|em)>|<a\s[^>]*>|<\/a>)*)<\/\1>/g;
const ETIQUETA_A = /^<a\s+href="([^"]*)"(?:\s+target="_blank"\s+rel="noopener noreferrer")?>$/;
const MAX_TEXTO = 3000;
const MAX_CAMBIOS = 60;
const VACIAS = new Set(["br", "img", "hr", "input", "meta", "link", "source", "col", "wbr", "area", "base", "embed", "track"]);

export function separar(texto) {
  const m = texto.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  return m ? { cabecera: m[1], cuerpo: m[2] } : null;
}

function valorDe(cabecera, clave) {
  const m = cabecera.match(new RegExp("^" + clave + ":(.*)$", "m"));
  return m ? m[1].trim() : "";
}

const norm = (t) => t.replace(/\s+/g, " ").trim();

function desescapar(t) {
  return t.replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, n) =>
    ({ amp: "&", lt: "<", gt: ">", quot: '"', nbsp: "\u00a0", "#39": "'" })[n]);
}

function escapar(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\u00a0/g, "&nbsp;");
}

// HTML interior → texto con marcas. null si no se puede representar.
export function aMarcas(interior) {
  let salida = "";
  let resto = norm(interior);
  while (resto) {
    const m = resto.match(/^<(\/?)(strong|em)>|^(<a\s[^>]*>)|^<\/a>/);
    if (m) {
      resto = resto.slice(m[0].length);
      if (m[2]) salida += m[2] === "strong" ? "**" : "*";
      else if (m[3]) {
        const a = m[3].match(ETIQUETA_A);
        if (!a || !ENLACE.test(a[1])) return null;
        // el texto del enlace puede llevar negrita; su destino se añade al cerrar
        const cierre = resto.indexOf("</a>");
        if (cierre < 0) return null;
        const dentro = aMarcas(resto.slice(0, cierre));
        if (dentro === null || /[\[\]]/.test(dentro)) return null;
        salida += "[" + dentro + "](" + a[1] + ")";
        resto = resto.slice(cierre + 4);
      } else return null; // </a> suelto
      continue;
    }
    const i = resto.indexOf("<");
    const trozo = i < 0 ? resto : resto.slice(0, i);
    resto = i < 0 ? "" : resto.slice(i);
    const t = desescapar(trozo);
    if (/[*\[\]]|&[a-z#0-9]+;|\{\{/i.test(t)) return null;
    salida += t;
  }
  return salida;
}

// Texto con marcas → HTML interior. Devuelve { html } o { error }.
export function aHtml(texto) {
  const t = norm(String(texto || ""));
  if (!t) return { error: "Hay un texto vacío. Escríbelo o quita ese bloque." };
  if (t.length > MAX_TEXTO) return { error: "Un texto es demasiado largo." };
  if (/\{\{|\}\}/.test(t)) return { error: "No se pueden usar llaves dobles." };
  let error = "";
  let h = escapar(t).replace(/\[([^\]]+)\]\(([^)\s]*)\)/g, (_, txt, dest) => {
    if (!ENLACE.test(dest)) { error = "El enlace «" + dest + "» no vale. Usa https://…, una página .html, tel: o mailto:."; return txt; }
    const fuera = dest.startsWith("https://") ? ' target="_blank" rel="noopener noreferrer"' : "";
    return '<a href="' + dest + '"' + fuera + ">" + txt + "</a>";
  });
  if (error) return { error };
  h = h.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
  if (/[*\[\]]/.test(h.replace(/<a [^>]*>/g, ""))) return { error: "Sobra o falta un asterisco o un corchete en: «" + t.slice(0, 60) + "»." };
  return { html: h };
}

// Recorre las etiquetas del cuerpo y devuelve, por posición de apertura,
// el elemento con su padre, sus ancestros y dónde cierra.
function recorrer(cuerpo) {
  const pila = [];
  const abiertas = new Map();
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g;
  let m;
  while ((m = re.exec(cuerpo))) {
    if (!m[2]) continue; // comentario
    const tag = m[2].toLowerCase();
    if (m[1]) {
      let k = pila.length - 1;
      while (k >= 0 && pila[k].tag !== tag) k--;
      if (k < 0) continue;
      pila.length = k + 1;
      pila.pop().cierra = m.index + m[0].length;
    } else {
      if (VACIAS.has(tag) || m[3].trim().endsWith("/")) continue;
      const padre = pila[pila.length - 1] || null;
      const e = { tag, abre: m.index, attrs: m[3], padre, pila: pila.slice(), hijosLi: 0, cierra: -1 };
      if (tag === "li" && padre) padre.hijosLi++;
      pila.push(e);
      abiertas.set(m.index, e);
    }
  }
  return abiertas;
}

const detallesDe = (e) => [...e.pila].reverse().find((x) => x.tag === "details" && x.cierra > 0) || null;

// Qué se puede añadir debajo de un bloque: p, li, h2, h3 o pregunta
function opcionesDe(b) {
  const e = b.entrada;
  if (!e || e.cierra < 0 || b.marcas === null) return [];
  const det = detallesDe(e);
  const padre = e.padre ? e.padre.tag : "";
  if (b.etiqueta === "li") return padre === "ul" || padre === "ol" ? ["li"] : [];
  if (padre === "summary" || b.etiqueta === "summary") return det ? ["pregunta"] : [];
  if (!["p", "h2", "h3", "h4"].includes(b.etiqueta)) return [];
  const enFlujo = ["div", "section", "article"].includes(padre);
  const lectura = enFlujo && /contenido-lectura/.test(e.padre.attrs);
  const o = [];
  if (enFlujo || padre === "li") o.push("p");
  if (lectura && !det) o.push("h2", "h3", "pregunta");
  else if (enFlujo && det) o.push("h3", "pregunta");
  return o;
}

// Se puede quitar este bloque? Devuelve { desde, hasta } o { motivo }
function rangoDeQuitar(b, cuerpo) {
  const e = b.entrada;
  if (!e || e.cierra < 0 || b.marcas === null) return { motivo: "Este texto no se puede quitar desde el editor." };
  let a = e.abre, z = e.cierra;
  if (e.padre && e.padre.tag === "summary" || b.etiqueta === "summary") {
    const det = detallesDe(e);
    if (!det) return { motivo: "Este texto no se puede quitar desde el editor." };
    a = det.abre; z = det.cierra;
  } else if (!["p", "li", "h2", "h3", "h4"].includes(b.etiqueta)) {
    return { motivo: "Este tipo de texto no se puede quitar desde el editor." };
  } else if (/\sid\s*=/.test(" " + e.attrs)) {
    return { motivo: "Este título tiene un enlace interno desde otras páginas: que lo quite una administradora." };
  } else if (b.etiqueta === "li" && e.padre && e.padre.hijosLi < 2) {
    return { motivo: "Es el único elemento de la lista: que lo quite una administradora." };
  }
  // Se lleva también la sangría y el salto de línea de antes
  const previo = cuerpo.slice(0, a).match(/\n[ \t]*$/);
  if (previo) a -= previo[0].length;
  return { desde: a, hasta: z };
}

export function bloquesDe(cuerpo) {
  const abiertas = recorrer(cuerpo);
  const lista = [];
  for (const m of cuerpo.matchAll(BLOQUE)) {
    const interior = m[3];
    const ini = m.index + m[0].indexOf(">") + 1;
    let marcas = null;
    if (norm(interior)) {
      marcas = aMarcas(interior);
      if (marcas !== null) {
        const vuelta = aHtml(marcas);
        if (vuelta.error || norm(vuelta.html) !== norm(interior)) marcas = null;
      }
    }
    const entrada = abiertas.get(m.index);
    lista.push({ etiqueta: m[1], ini, fin: ini + interior.length, marcas, entrada: entrada && entrada.cierra === m.index + m[0].length ? entrada : null });
  }
  return lista;
}

export function leerPagina(texto) {
  const p = separar(texto);
  if (!p) return null;
  const bloques = [];
  bloquesDe(p.cuerpo).forEach((b, i) => {
    if (b.marcas === null) return;
    bloques.push({
      i, etiqueta: b.etiqueta, texto: b.marcas,
      permite: opcionesDe(b), quitable: !rangoDeQuitar(b, p.cuerpo).motivo,
    });
  });
  return {
    titulo: valorDe(p.cabecera, "title").replace(/\s*\|.*$/, ""),
    revision: valorDe(p.cabecera, "revision"),
    ia: valorDe(p.cabecera, "aviso") === "ia",
    creada: valorDe(p.cabecera, "creada") === "editor",
    bloques,
  };
}

function sangriaDe(cuerpo, pos) {
  const m = cuerpo.slice(0, pos).match(/(?:^|\n)([ \t]*)$/);
  return m ? m[1] : "                    ";
}

function htmlDeNuevo(n, sangria, estiloH2) {
  const t = aHtml(n.texto);
  if (t.error) return t;
  if (n.tipo === "pregunta") {
    const r = aHtml(n.respuesta);
    if (r.error) return { error: "Falta la respuesta de la pregunta nueva. " + r.error };
    const titulo = estiloH2 ? "<summary><h2>" + t.html + "</h2></summary>" : "<summary>" + t.html + "</summary>";
    return { html: "\n" + sangria + '<details class="desplegable">\n' + sangria + "    " + titulo + "\n" + sangria +
      '    <div class="desplegable-cuerpo">\n' + sangria + "    <p>" + r.html + "</p>\n" + sangria + "    </div>\n" + sangria + "</details>" };
  }
  return { html: "\n" + sangria + "<" + n.tipo + ">" + t.html + "</" + n.tipo + ">" };
}

// pedido: { cambios: [{i, antes, despues}], quitar: [{i, antes}],
//           nuevos: [{ despues_de, tipo, texto, respuesta? }] }
// revision: texto nuevo de «revision:», "" para quitarla o undefined.
export function aplicar(texto, pedido, revision) {
  const p = separar(texto);
  if (!p) return { error: "La página no tiene el formato esperado." };
  const cambios = pedido.cambios || [], quitar = pedido.quitar || [], nuevos = pedido.nuevos || [];
  if (cambios.length + quitar.length + nuevos.length > 3 * MAX_CAMBIOS) return { error: "Son demasiados cambios de una vez. Guarda por partes." };
  if (quitar.length > MAX_CAMBIOS || nuevos.length > MAX_CAMBIOS) return { error: "Son demasiados cambios de una vez. Guarda por partes." };
  const obsoleta = { error: "La página ha cambiado mientras editabas. Recarga y vuelve a hacer tu cambio." };
  const lista = bloquesDe(p.cuerpo);
  const cuerpo = p.cuerpo;
  const ops = [];
  const estiloH2 = /<summary>\s*<h2>/.test(cuerpo);
  for (const c of cambios) {
    const b = lista[c.i];
    if (!b || b.marcas === null || b.marcas !== c.antes) return obsoleta;
    if (norm(String(c.despues)) === b.marcas) continue;
    const nuevo = aHtml(c.despues);
    if (nuevo.error) return { error: nuevo.error };
    ops.push({ desde: b.ini, hasta: b.fin, texto: nuevo.html });
  }
  for (const q of quitar) {
    const b = lista[q.i];
    if (!b || b.marcas === null || b.marcas !== q.antes) return obsoleta;
    const r = rangoDeQuitar(b, cuerpo);
    if (r.motivo) return { error: r.motivo };
    ops.push({ desde: r.desde, hasta: r.hasta, texto: "" });
  }
  const grupos = new Map();
  for (const n of nuevos) {
    const b = lista[n.despues_de];
    if (!b || b.marcas === null) return obsoleta;
    if (!opcionesDe(b).includes(n.tipo)) return { error: "No se puede añadir ese tipo de texto debajo de «" + b.marcas.slice(0, 40) + "»." };
    const g = grupos.get(n.despues_de) || [];
    // Tras una pregunta desplegable solo caben más preguntas
    if (g.some((x) => x.tipo === "pregunta") && n.tipo !== "pregunta") return { error: "Después de una pregunta desplegable solo se pueden añadir más preguntas." };
    g.push(n);
    grupos.set(n.despues_de, g);
  }
  const insertos = new Map(); // posición → HTML
  for (const [i, g] of grupos) {
    const b = lista[i];
    const det = detallesDe(b.entrada);
    for (const n of g) {
      const pos = n.tipo === "pregunta" && det ? det.cierra : b.entrada.cierra;
      const h = htmlDeNuevo(n, sangriaDe(cuerpo, (n.tipo === "pregunta" && det ? det.abre : b.entrada.abre)), estiloH2);
      if (h.error) return { error: h.error };
      insertos.set(pos, (insertos.get(pos) || "") + h.html);
    }
  }
  for (const [pos, t] of insertos) ops.push({ desde: pos, hasta: pos, texto: t });
  // Nada se pisa con nada
  const ordenadas = [...ops].sort((a, b) => a.desde - b.desde || a.hasta - b.hasta);
  const rangos = ordenadas.filter((o) => o.hasta > o.desde);
  for (let k = 1; k < rangos.length; k++) if (rangos[k].desde < rangos[k - 1].hasta) return { error: "Has cambiado un texto que también quitas. Guarda por partes." };
  for (const o of ordenadas.filter((x) => x.hasta === x.desde))
    if (rangos.some((r) => o.desde > r.desde && o.desde < r.hasta)) return { error: "Has añadido algo dentro de un texto que quitas. Guarda por partes." };
  let nuevoCuerpo = cuerpo;
  for (const o of [...ops].sort((a, b) => b.desde - a.desde || b.hasta - a.hasta))
    nuevoCuerpo = nuevoCuerpo.slice(0, o.desde) + o.texto + nuevoCuerpo.slice(o.hasta);
  let cabecera = p.cabecera;
  if (revision !== undefined) {
    const sin = cabecera.split("\n").filter((l) => !/^revision:/.test(l));
    if (revision) sin.push("revision: " + revision);
    cabecera = sin.join("\n");
  }
  return { texto: "---\n" + cabecera + "\n---\n" + nuevoCuerpo, hubo: ops.length > 0 };
}

// ---------- páginas nuevas y borradas ----------

export function nombreDeArchivo(titulo) {
  return norm(String(titulo || "")).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
}

// Datos de una página nueva ya validados, o { error }
export function validarNueva(d) {
  const titulo = norm(String(d.titulo || "")), descripcion = norm(String(d.descripcion || ""));
  if (!SECCIONES[d.seccion]) return { error: "Elige la sección de la página." };
  if (titulo.length < 4 || titulo.length > 90) return { error: "El título debe tener entre 4 y 90 letras." };
  if (descripcion.length < 20 || descripcion.length > 200) return { error: "La descripción corta debe tener entre 20 y 200 letras." };
  if (/[<>{}|]/.test(titulo + descripcion)) return { error: "El título y la descripción no pueden llevar < > { } ni |." };
  const nombre = nombreDeArchivo(titulo);
  if (nombre.length < 3) return { error: "El título no sirve para formar el nombre de la página." };
  const parrafo = aHtml(d.parrafo);
  if (parrafo.error) return { error: "Escribe el primer párrafo de la página. " + parrafo.error };
  return { seccion: d.seccion, titulo, descripcion, nombre, archivo: nombre + ".html", parrafo: parrafo.html };
}

export function paginaNueva(v) {
  const s = SECCIONES[v.seccion];
  return "---\n" +
    "title: " + v.titulo + " | Hablando de cáncer | AMAC-GEMA\n" +
    "description: " + v.descripcion + "\n" +
    "nav: hablando-de-cancer.html\n" +
    "subnav: " + s.subnav + "\n" +
    "cierre: apoyo\n" +
    "creada: editor\n" +
    "---\n" +
    '<section class="hero hero-interior">\n' +
    '                <div class="contenedor">\n' +
    "                    <h1>" + escapar(v.titulo) + "</h1>\n" +
    "                    <p>" + escapar(v.descripcion) + "</p>\n" +
    "                </div>\n" +
    "            </section>\n\n" +
    '            <section class="seccion">\n' +
    '                <div class="contenedor contenido-lectura">\n\n' +
    "                    <p>" + v.parrafo + "</p>\n\n" +
    "                </div>\n" +
    "            </section>\n";
}

// Añade la página al menú de la sección (antes del enlace aparte al glosario)
export function anadirAlMenu(menu, archivo, titulo) {
  const m = menu.match(/^([ \t]*)<li class="subnav-aparte">/m);
  if (!m) return null;
  return menu.slice(0, m.index) + m[1] + '<li><a href="' + archivo + '"{{ACTIVE:' + archivo + "}}>" + escapar(titulo) + "</a></li>\n" + menu.slice(m.index);
}

// Y a la lista de la portada de la sección
export function anadirAPortada(portada, archivo, titulo, descripcion) {
  const todas = [...portada.matchAll(/^([ \t]*)<li><a class="arbol-nodo"[^\n]*<\/li>[ \t]*\n/gm)];
  const u = todas[todas.length - 1];
  if (!u) return null;
  const linea = u[1] + '<li><a class="arbol-nodo" href="' + archivo + '"><span class="arbol-titulo">' + escapar(titulo) +
    '</span><span class="arbol-desc">' + escapar(descripcion) + "</span></a></li>\n";
  return portada.slice(0, u.index + u[0].length) + linea + portada.slice(u.index + u[0].length);
}

export function quitarEnlaces(texto, archivo) {
  return texto.replace(new RegExp('^[^\\n]*href="' + archivo.replace(/[.]/g, "\\.") + '"[^\\n]*\\n', "gm"), "");
}
