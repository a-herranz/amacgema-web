// Páginas médicas de «Hablando de cáncer»: se editan en el propio HTML, sin
// tocar la estructura. Cada párrafo, elemento de lista, título, pregunta o
// pie de foto es un «bloque» de texto con su número. Dentro del texto solo
// se admiten enlaces, negrita y cursiva, que se escriben así:
//   [texto](destino)   **negrita**   *cursiva*
// Todo bloque que tenga otra cosa (botones, tarjetas, marcadores {{...}},
// asteriscos sueltos, enlaces con clases...) queda bloqueado: se ve en la web
// pero el editor no lo toca. La estructura la sigue cambiando un admin.
//
// La revisión profesional va en la cabecera de la página (revision: Nombre,
// cargo · AAAA-MM-DD), que ya lee scripts/build.py para el aviso y los datos
// estructurados. Solo la escribe el servidor.

export const CARPETA_PAGINAS = "pages/hablando-de-cancer/";
// Las portadas y el glosario no tienen contenido médico propio (igual que
// SIN_PAGINA_MEDICA en scripts/build.py).
const SIN_REVISION = new Set([
  "hablando-de-cancer.html", "aspectos-generales.html", "cancer-de-mama.html",
  "cancer-ginecologico.html", "glosario.html",
]);

export function esRutaDePagina(ruta) {
  if (!/^[a-z0-9-]+(\/[a-z0-9-]+)?\.html$/.test(ruta)) return false;
  return !SIN_REVISION.has(ruta.split("/").pop());
}

const ENLACE = /^(https:\/\/[^\s)]+|[a-z0-9-]+\.html(#[a-z0-9-]+)?|tel:\+?[0-9]+|mailto:[^\s)@]+@[^\s)]+)$/i;
const BLOQUE = /<(p|li|h2|h3|h4|summary|dt|dd|figcaption|td|th)(\s[^>]*)?>((?:[^<]|<\/?(?:strong|em)>|<a\s[^>]*>|<\/a>)*)<\/\1>/g;
const ETIQUETA_A = /^<a\s+href="([^"]*)"(?:\s+target="_blank"\s+rel="noopener noreferrer")?>$/;
const MAX_TEXTO = 3000;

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
  if (!t) return { error: "Hay un texto vacío. Si quieres quitarlo, díselo a una administradora." };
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

export function bloquesDe(cuerpo) {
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
    lista.push({ etiqueta: m[1], ini, fin: ini + interior.length, marcas });
  }
  return lista;
}

export function leerPagina(texto) {
  const p = separar(texto);
  if (!p) return null;
  const bloques = [];
  bloquesDe(p.cuerpo).forEach((b, i) => {
    if (b.marcas !== null) bloques.push({ i, etiqueta: b.etiqueta, texto: b.marcas });
  });
  return {
    titulo: valorDe(p.cabecera, "title").replace(/\s*\|.*$/, ""),
    revision: valorDe(p.cabecera, "revision"),
    ia: valorDe(p.cabecera, "aviso") === "ia",
    bloques,
  };
}

// cambios: [{ i, antes, despues }]. revision: texto nuevo de «revision:»,
// "" para quitarla o undefined para dejarla como está.
export function aplicar(texto, cambios, revision) {
  const p = separar(texto);
  if (!p) return { error: "La página no tiene el formato esperado." };
  const lista = bloquesDe(p.cuerpo);
  let cuerpo = p.cuerpo;
  let hubo = false;
  const ordenados = [...cambios].sort((a, b) => b.i - a.i);
  for (const c of ordenados) {
    const b = lista[c.i];
    if (!b || b.marcas === null || b.marcas !== c.antes) return { error: "La página ha cambiado mientras editabas. Recarga y vuelve a hacer tu cambio." };
    if (norm(String(c.despues)) === b.marcas) continue;
    const nuevo = aHtml(c.despues);
    if (nuevo.error) return { error: nuevo.error };
    cuerpo = cuerpo.slice(0, b.ini) + nuevo.html + cuerpo.slice(b.fin);
    hubo = true;
  }
  let cabecera = p.cabecera;
  if (revision !== undefined) {
    const sin = cabecera.split("\n").filter((l) => !/^revision:/.test(l));
    if (revision) sin.push("revision: " + revision);
    cabecera = sin.join("\n");
  }
  return { texto: "---\n" + cabecera + "\n---\n" + cuerpo, hubo };
}
