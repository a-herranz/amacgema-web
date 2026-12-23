// Servidor del editor de la web (Cloudflare Worker).
//
// El editor (admin/ en la web) no habla con GitHub directamente: habla con
// este servidor, que comprueba usuario y contraseña y guarda los cambios en
// GitHub con una llave (token) que solo conoce él. Así las editoras no
// necesitan cuenta de GitHub.
//
// Guarda:
//   - Usuarios en KV (USUARIOS): usuario -> {sal, hash, rol}. Contraseñas
//     con PBKDF2-SHA256; nunca en claro.
//   - Sesiones: firmadas con FIRMA (HMAC), duran 30 días. No se guardan.
//   - Estadísticas de visitas en D1 (ESTADISTICAS): contadores por día y
//     página, sin datos personales.
//
// Secretos (npx wrangler secret put ...): GITHUB_TOKEN, FIRMA, CLAVE_ADMIN.
// Configuración: wrangler.toml. Guía: EDITOR.md.

import { CARPETA_PAGINAS, SECCIONES, esRutaDePagina, esFicha, puedeEditarPagina, leerPagina, aplicar, validarNueva, paginaNueva, anadirAlMenu,
  anadirAPortada, quitarEnlaces } from "./paginas.js";

const ARCHIVOS = {
  agenda: "datos/agenda.json", actualidad: "datos/actualidad.json", regalos: "datos/regalos.json",
  preguntas: "datos/preguntas-frecuentes.json", prensa: "datos/prensa.json",
};
// Qué puede editar cada rol. «manualidades»: solo las fotos de Regalos
// solidarios. «medica»: solo las secciones médicas de los textos (ver
// fusionarPreguntas) y es la única que puede marcarlas como revisadas.
const PERMISOS = {
  admin: ["agenda", "actualidad", "prensa", "regalos", "preguntas", "paginas"],
  editora: ["agenda", "actualidad", "prensa", "regalos"],
  manualidades: ["regalos"],
  medica: ["preguntas", "paginas"],
  // Profesionales de la asociación: su ficha y las páginas de salud de su
  // especialidad (ver PAGINAS_DE_ROL en paginas.js)
  // Las tres trabajan en la asociación y suben materiales a su ficha.
  // Psicooncología y fisioterapia apuntan sus actividades en la Agenda (cada
  // una en su archivo, ver archivoDeDatos). Trabajo social lleva las redes:
  // edita la Agenda y Actualidad de la asociación, y Prensa.
  "trabajo-social": ["paginas", "agenda", "actualidad", "prensa", "materiales"],
  psicooncologia: ["paginas", "agenda", "materiales"],
  fisioterapia: ["paginas", "agenda", "materiales"],
  ginecologia: ["paginas"],
  nutricion: ["paginas"],
  oncologia: ["paginas"],
};
// Quienes pueden firmar «Revisado por…»: necesitan nombre y cargo
const PROFESIONALES_DEL_SERVICIO = ["psicooncologia", "fisioterapia"];
// Dónde guarda cada rol cada cosa. Las profesionales no tocan la agenda de la
// asociación: la suya es datos/actividades-<rol>.json (la web las junta).
function archivoDeDatos(nombre, rol) {
  if (nombre === "agenda" && PROFESIONALES_DEL_SERVICIO.includes(rol)) return `datos/actividades-${rol}.json`;
  if (nombre === "materiales") return `datos/materiales-${rol}.json`;
  return ARCHIVOS[nombre];
}
const REVISORAS = ["medica", "trabajo-social", "psicooncologia", "fisioterapia", "ginecologia", "nutricion", "oncologia"];
const ROLES = Object.keys(PERMISOS);
const DIAS_SESION = 30;
const ITERACIONES = 100000; // el máximo que permite Cloudflare para PBKDF2
const MAX_FALLOS = 10;      // intentos fallidos antes de bloquear 15 minutos
const MAX_BYTES = 300000;
const MAX_FOTO_B64 = 4 * 1024 * 1024; // unos 3 MB de foto
const MAX_PDF_B64 = 14 * 1024 * 1024; // unos 10 MB de PDF
const MAX_MATERIALES = 20;
const MAX_MEDIOS = 400;

const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- utilidades ----------

function b64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function deB64url(texto) {
  const s = atob(texto.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
function utf8aB64(texto) {
  let s = "";
  for (const b of enc.encode(texto)) s += String.fromCharCode(b);
  return btoa(s);
}
function b64aUtf8(b64) {
  return dec.decode(Uint8Array.from(atob(b64.replace(/\n/g, "")), (c) => c.charCodeAt(0)));
}
function iguales(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function hashContrasena(contrasena, sal) {
  const clave = await crypto.subtle.importKey("raw", enc.encode(contrasena), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: ITERACIONES }, clave, 256);
  return b64url(bits);
}

async function hmac(env, texto) {
  const clave = await crypto.subtle.importKey("raw", enc.encode(env.FIRMA),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", clave, enc.encode(texto)));
}

async function crearSesion(env, usuario, rol) {
  const datos = b64url(enc.encode(JSON.stringify({ u: usuario, r: rol, exp: Date.now() + DIAS_SESION * 864e5 })));
  return datos + "." + (await hmac(env, datos));
}

async function leerSesion(env, peticion) {
  const cabecera = peticion.headers.get("Authorization") || "";
  const token = cabecera.replace(/^Bearer\s+/i, "");
  const [datos, firma] = token.split(".");
  if (!datos || !firma || !iguales(firma, await hmac(env, datos))) return null;
  const sesion = JSON.parse(dec.decode(deB64url(datos)));
  if (sesion.exp < Date.now()) return null;
  // El usuario puede haberse borrado después de entrar
  const guardado = await env.USUARIOS.get("u:" + sesion.u, "json");
  return guardado ? { usuario: sesion.u, rol: guardado.rol, nombre: guardado.nombre || "", cargo: guardado.cargo || "" } : null;
}

function normalizarUsuario(u) {
  return String(u || "").trim().toLowerCase();
}

// perfil: {nombre, cargo}. Solo lo necesita la revisora médica, para firmar
// «Revisado por …» en la web.
async function guardarUsuario(env, usuario, contrasena, rol, perfil = {}) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const guardado = { sal: b64url(sal), hash: await hashContrasena(contrasena, sal), rol };
  if (perfil.nombre) guardado.nombre = perfil.nombre;
  if (perfil.cargo) guardado.cargo = perfil.cargo;
  await env.USUARIOS.put("u:" + usuario, JSON.stringify(guardado));
}

// Nombre y cargo tal como saldrán en la web («Dra. Ana López, oncóloga»).
// La coma y el punto medio separan las partes de «Revisado por»: no valen.
function perfilDe(d) {
  const nombre = texto(d.nombre), cargo = texto(d.cargo);
  if (nombre.length > 80 || cargo.length > 120 || /[,·\n]/.test(nombre) || /[·\n]/.test(cargo)) return null;
  return { nombre, cargo };
}

// ---------- validación de los datos ----------

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function texto(v) {
  return typeof v === "string" ? v.trim() : "";
}

function cual(tipo, o) {
  // Cómo se llama una ficha en los mensajes: por su título o su fecha
  if (texto(o.titulo)) return `${tipo} «${texto(o.titulo)}»`;
  const f = texto(o.fecha).split("-");
  return f.length === 3 ? `${tipo} del ${f[2]}/${f[1]}/${f[0]}` : `Una ${tipo.toLowerCase()} nueva`;
}

const ENLACE_RESPUESTA = /^(https:\/\/[^\s)]+|[a-z0-9-]+\.html(#[a-z0-9-]+)?|tel:\+?[0-9]+|mailto:[^\s)@]+@[^\s)]+)$/i;
const MAX_FOTOS = { agenda: 1, noticias: 8, regalos: 150 };
// Tipos de detalle de Regalos solidarios: los editan las voluntarias en
// datos/regalos.json (categorias: [{clave, titulo, texto}])
const CLAVE_TIPO = /^[a-z0-9][a-z0-9-]{0,49}$/;
const MAX_TIPOS = 30;
const ARCHIVO_FOTO = /^[a-z0-9][a-z0-9/_.-]*\.(jpe?g|png|webp)$/i;
const SHA = /^[0-9a-f]{40}$/;
const ARCHIVO_MATERIAL = /^materiales\/[a-z-]+\/[a-z0-9-]+\.pdf$/;

function validarFotos(errores, tipo, o, max) {
  const fotos = o.fotos || [];
  if (!Array.isArray(fotos)) return;
  if (fotos.length > max) errores.push(`${cual(tipo, o)}: como mucho ${max} ${max === 1 ? "foto" : "fotos"}.`);
  for (const f of fotos) {
    if (!texto(f.texto)) errores.push(`${cual(tipo, o)}: describe cada foto (qué se ve en ella).`);
    if (!ARCHIVO_FOTO.test(texto(f.archivo)) && !SHA.test(texto(f.nueva))) errores.push(`${cual(tipo, o)}: una foto no se ha subido bien. Quítala y vuelve a añadirla.`);
  }
}

function validar(nombre, datos) {
  const errores = [];
  if (!datos || typeof datos !== "object") return ["El contenido no es válido."];
  if (nombre === "prensa") {
    const lista = datos.medios || [];
    if (lista.length > MAX_MEDIOS) errores.push(`Como máximo ${MAX_MEDIOS} apariciones.`);
    for (const m of lista) {
      const q = texto(m.titulo) || texto(m.medio) || "(sin título)";
      if (!/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(texto(m.fecha))) errores.push(`«${q}»: la fecha debe ser el año (2026) o el año y el mes (2026-10).`);
      if (!texto(m.medio)) errores.push(`«${q}»: falta el medio (por ejemplo, Heraldo de Aragón).`);
      if (!texto(m.titulo)) errores.push(`«${q}»: falta el título.`);
      if (!/^https:\/\/[^\s]+$/.test(texto(m.url))) errores.push(`«${q}»: la dirección debe empezar por https://`);
    }
    return errores;
  }
  if (nombre === "materiales") {
    const lista = datos.materiales || [];
    if (lista.length > MAX_MATERIALES) errores.push(`Como máximo ${MAX_MATERIALES} materiales.`);
    for (const m of lista) {
      const q = texto(m.titulo) || "(sin título)";
      if (!texto(m.titulo)) errores.push("Hay un material sin título.");
      if (texto(m.titulo).length > 100) errores.push(`«${q}»: el título es demasiado largo (máximo 100 letras).`);
      if (texto(m.descripcion).length > 300) errores.push(`«${q}»: la descripción es demasiado larga (máximo 300 letras).`);
      if (!SHA.test(texto(m.nueva)) && !ARCHIVO_MATERIAL.test(texto(m.archivo))) errores.push(`«${q}»: falta el PDF.`);
    }
    return errores;
  }
  if (nombre === "regalos") {
    const fotos = datos.fotos || [];
    const tipos = datos.categorias;
    if (!Array.isArray(tipos) || !tipos.length) return ["Tiene que haber al menos un tipo de detalle."];
    if (tipos.length > MAX_TIPOS) errores.push(`Como mucho ${MAX_TIPOS} tipos de detalle.`);
    const claves = new Set(), titulos = new Set();
    tipos.forEach((c, i) => {
      const titulo = texto(c.titulo);
      if (!titulo) errores.push(`El tipo n.º ${i + 1} no tiene título.`);
      else if (titulo.length > 60) errores.push(`«${titulo}»: el título es demasiado largo.`);
      else if (titulos.has(titulo.toLowerCase())) errores.push(`Hay dos tipos llamados «${titulo}». Cámbiale el nombre a uno.`);
      titulos.add(titulo.toLowerCase());
      if (texto(c.texto).length > 400) errores.push(`«${titulo}»: el texto es demasiado largo (400 letras como mucho).`);
      if (!CLAVE_TIPO.test(texto(c.clave)) || claves.has(texto(c.clave))) errores.push(`El tipo «${titulo}» no es válido. Recarga la página.`);
      claves.add(texto(c.clave));
    });
    if (fotos.length > MAX_FOTOS.regalos) errores.push(`Como mucho ${MAX_FOTOS.regalos} fotos.`);
    fotos.forEach((f, i) => {
      if (!texto(f.texto)) errores.push(`Foto ${i + 1}: cuenta qué es.`);
      if (texto(f.fecha) && !FECHA.test(texto(f.fecha))) errores.push(`Foto ${i + 1}: la fecha no es válida.`);
      if (!claves.has(texto(f.categoria))) errores.push(`Foto ${i + 1}: elige el tipo de detalle.`);
      if (!ARCHIVO_FOTO.test(texto(f.archivo)) && !SHA.test(texto(f.nueva))) errores.push(`Foto ${i + 1}: no se ha subido bien. Quítala y vuelve a añadirla.`);
    });
    return errores;
  }
  if (nombre === "preguntas") {
    const secciones = datos.secciones;
    if (!Array.isArray(secciones) || !secciones.length || secciones.length > 20) return ["Las secciones no son válidas."];
    const titulos = new Set();
    for (const sec of secciones) {
      if (!texto(sec.titulo)) errores.push("Hay una sección sin título.");
      else if (titulos.has(texto(sec.titulo).toLowerCase())) errores.push(`Hay dos secciones llamadas «${texto(sec.titulo)}». Cámbiale el nombre a una.`);
      titulos.add(texto(sec.titulo).toLowerCase());
      if (Array.isArray(sec.preguntas) && !sec.preguntas.length) errores.push(`«${texto(sec.titulo)}»: añade al menos una pregunta o quita la sección.`);
      const preguntas = sec.preguntas;
      if (!Array.isArray(preguntas) || preguntas.length > 60) { errores.push(`«${texto(sec.titulo)}»: las preguntas no son válidas.`); continue; }
      for (const p of preguntas) {
        const q = texto(p.pregunta) || "(sin escribir)";
        if (!texto(p.pregunta)) errores.push(`«${texto(sec.titulo)}»: hay una pregunta sin escribir.`);
        if (!texto(p.respuesta)) errores.push(`«${q}»: falta la respuesta.`);
        if (texto(p.respuesta).length > 3000) errores.push(`«${q}»: la respuesta es demasiado larga (máximo 3000 letras).`);
        // Enlaces [texto](destino): solo a páginas de la web, https, teléfono o correo
        for (const m of texto(p.respuesta).matchAll(/\[([^\]]*)\]\(([^)]*)\)/g)) {
          if (!m[1].trim() || !ENLACE_RESPUESTA.test(m[2])) errores.push(`«${q}»: el enlace «${m[0]}» no es válido. Escríbelo así: [texto](pagina.html) o [texto](https://...).`);
        }
      }
    }
    return errores;
  }
  if (nombre === "agenda") {
    for (const c of datos.citas || []) {
      if (!FECHA.test(texto(c.fecha))) errores.push(`${cual("Cita", c)}: falta la fecha.`);
      if (!texto(c.titulo)) errores.push(`${cual("Cita", c)}: falta el título.`);
      validarFotos(errores, "Cita", c, MAX_FOTOS.agenda);
    }
    for (const c of datos.repetidas || []) {
      if (!texto(c.cuando)) errores.push(`${cual("Cita", c)}: falta cuándo se repite.`);
      if (!texto(c.titulo)) errores.push(`Una cita que se repite no tiene título.`);
    }
  } else {
    for (const n of datos.noticias || []) {
      if (!FECHA.test(texto(n.fecha))) errores.push(`${cual("Noticia", n)}: falta la fecha.`);
      if (!texto(n.titulo)) errores.push(`${cual("Noticia", n)}: falta el título.`);
      for (const f of n.fuentes || []) {
        if ((texto(f.url) || texto(f.medio)) && !/^https?:\/\//.test(texto(f.url))) {
          errores.push(`${cual("Noticia", n)}: la dirección de la fuente debe empezar por https://`);
        }
      }
      validarFotos(errores, "Noticia", n, MAX_FOTOS.noticias);
    }
  }
  return errores;
}

function slug(t) {
  return texto(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "");
}

// Da nombre a las fotos recién subidas (galeria/<carpeta>/<fecha>-<título>-<id>.jpg)
// y devuelve las entradas que hay que añadir al commit
function nombrarFotosNuevas(lista, carpeta) {
  const nuevas = [];
  for (const o of lista || []) {
    for (const f of o.fotos || []) {
      if (SHA.test(texto(f.nueva))) {
        f.archivo = `${carpeta}/${texto(o.fecha)}-${slug(o.titulo) || "foto"}-${f.nueva.slice(0, 7)}.jpg`;
        nuevas.push({ path: "galeria/" + f.archivo, sha: f.nueva });
      }
    }
  }
  return nuevas;
}

function archivosDeFotos(nombre, datos) {
  const r = new Set();
  if (nombre === "regalos") {
    for (const f of datos.fotos || []) if (texto(f.archivo)) r.add(texto(f.archivo));
    return r;
  }
  if (nombre === "materiales") {
    for (const m of datos.materiales || []) if (texto(m.archivo)) r.add(texto(m.archivo));
    return r;
  }
  if (nombre === "prensa") return r;
  const listas = nombre === "agenda" ? [datos.citas, datos.repetidas] : [datos.noticias];
  for (const l of listas) for (const o of l || []) for (const f of o.fotos || []) if (texto(f.archivo)) r.add(texto(f.archivo));
  return r;
}

// Deja solo los campos conocidos, sin espacios sobrantes ni campos vacíos
function limpiar(nombre, datos) {
  const solo = (o, campos) => {
    const r = {};
    for (const c of campos) if (texto(o[c])) r[c] = texto(o[c]);
    return r;
  };
  const conFotos = (r, o) => {
    const fotos = (o.fotos || []).map((f) => solo(f, ["archivo", "texto"])).filter((f) => ARCHIVO_FOTO.test(f.archivo || ""));
    if (fotos.length) r.fotos = fotos;
    return r;
  };
  if (nombre === "preguntas") {
    return {
      secciones: (datos.secciones || []).map((sec) => {
        const r = { titulo: texto(sec.titulo) };
        if (sec.medica === true) r.medica = true;
        if (texto(sec.revision)) r.revision = texto(sec.revision);
        r.preguntas = (sec.preguntas || []).map((p) => ({ pregunta: texto(p.pregunta), respuesta: texto(p.respuesta) }));
        return r;
      }),
    };
  }
  if (nombre === "prensa") {
    return {
      medios: (datos.medios || []).map((m) => solo(m, ["fecha", "medio", "titulo", "url"]))
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    };
  }
  if (nombre === "materiales") {
    return {
      materiales: (datos.materiales || []).map((m) => solo(m, ["titulo", "descripcion", "archivo"]))
        .filter((m) => ARCHIVO_MATERIAL.test(m.archivo || "")),
    };
  }
  if (nombre === "regalos") {
    return {
      categorias: (datos.categorias || []).map((c) => solo(c, ["clave", "titulo", "texto"])),
      fotos: (datos.fotos || []).map((f) => solo(f, ["archivo", "texto", "fecha", "enlace", "categoria"]))
        .filter((f) => ARCHIVO_FOTO.test(f.archivo || "")),
    };
  }
  if (nombre === "agenda") {
    return {
      citas: (datos.citas || []).map((c) => conFotos(solo(c, ["fecha", "titulo", "hora", "lugar", "enlace", "texto"]), c))
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
      repetidas: (datos.repetidas || []).map((c) => solo(c, ["cuando", "titulo", "enlace", "texto"])),
    };
  }
  const r = {
    noticias: (datos.noticias || []).map((n) => {
      const r = solo(n, ["fecha", "titulo", "enlace", "cita", "publicacion", "texto"]);
      const fuentes = (n.fuentes || []).map((f) => solo(f, ["medio", "url"])).filter((f) => f.url);
      if (fuentes.length) r.fuentes = fuentes;
      return conFotos(r, n);
    }).sort((a, b) => b.fecha.localeCompare(a.fecha)),
  };
  // Citas pasadas para las que alguien ha dicho que no hace falta crónica
  const descartadas = [...new Set((datos.descartadas || []).map(texto).filter(Boolean))].sort();
  if (descartadas.length) r.descartadas = descartadas;
  return r;
}

// Textos médicos: quién puede cambiar qué, y quién firma la revisión.
// - La revisión («Nombre, cargo · fecha») solo la escribe el servidor, cuando
//   una revisora médica pulsa «Marcar como revisada». Lo que mande el
//   navegador en «revision» se ignora.
// - Si el texto de una sección médica cambia sin esa marca (lo toque quien lo
//   toque), la revisión anterior se borra: ya no vale.
// - La revisora médica solo cambia las secciones médicas (preguntas, y añadir,
//   renombrar o quitar secciones); el
//   resto del archivo es el que ya había.
function fusionarPreguntas(guardado, nuevo, sesion, revisada, hoy) {
  const antes = guardado.secciones || [];
  const mismas = (a, b) => JSON.stringify(a.preguntas || []) === JSON.stringify(b.preguntas || []);
  let secciones;
  if (sesion.rol === "medica") {
    // Puede añadir, cambiar de título y quitar secciones médicas; las demás
    // tienen que seguir tal cual y en el mismo orden relativo
    const ns = nuevo.secciones || [];
    const fijas = antes.filter((a) => a.medica !== true);
    const fijasNuevas = ns.filter((s) => s.medica !== true);
    if (fijasNuevas.length !== fijas.length || fijasNuevas.some((s, i) => texto(s.titulo) !== fijas[i].titulo)) {
      return { error: "La página ha cambiado mientras editabas. Recarga y vuelve a hacer tu cambio." };
    }
    let k = 0;
    secciones = ns.map((s) => (s.medica === true ? { ...s, medica: true } : fijas[k++]));
  } else {
    secciones = nuevo.secciones || [];
  }
  if (revisada && (sesion.rol !== "medica" || !sesion.nombre || !sesion.cargo)) {
    return { error: "Solo una revisora médica con nombre y cargo puede marcar la revisión." };
  }
  secciones = secciones.map((s) => {
    const limpio = { ...s };
    delete limpio.revision;
    if (s.medica !== true) return limpio;
    const previa = antes.find((a) => a.titulo === texto(s.titulo) && a.medica === true);
    if (revisada) limpio.revision = `${sesion.nombre}, ${sesion.cargo} · ${hoy}`;
    else if (previa && previa.revision && mismas(previa, s)) limpio.revision = previa.revision;
    return limpio;
  });
  return { datos: { secciones } };
}

// Un solo commit con varios archivos (el JSON, las fotos nuevas y las
// fotos quitadas). Falla con 409 si la rama ha cambiado entretanto.
async function commitArchivos(env, mensaje, entradas) {
  const ref = await github(env, "/git/ref/heads/" + env.RAMA);
  if (!ref.ok) throw new Error("No se ha podido leer la rama (" + ref.status + ")");
  const padre = ref.cuerpo.object.sha;
  const commitPadre = await github(env, "/git/commits/" + padre);
  const arbol = await github(env, "/git/trees", {
    method: "POST",
    body: JSON.stringify({ base_tree: commitPadre.cuerpo.tree.sha, tree: entradas }),
  });
  if (!arbol.ok) throw new Error("GitHub no ha aceptado los archivos (" + arbol.status + ")");
  const commit = await github(env, "/git/commits", {
    method: "POST",
    body: JSON.stringify({ message: mensaje, tree: arbol.cuerpo.sha, parents: [padre] }),
  });
  if (!commit.ok) throw new Error("GitHub no ha aceptado el cambio (" + commit.status + ")");
  const mover = await github(env, "/git/refs/heads/" + env.RAMA, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.cuerpo.sha, force: false }),
  });
  return mover.ok ? null : mover.status;
}

// Crea una página en una sección: el archivo, su enlace en el menú de la
// sección y su fila en la portada, en un solo commit.
async function crearPagina(env, sesion, d, responder, error) {
  const v = validarNueva(d);
  if (v.error) return error(v.error, 422);
  const s = SECCIONES[v.seccion];
  const arbol = await github(env, "/git/trees/" + env.RAMA + "?recursive=1");
  if (!arbol.ok) return error("No se ha podido leer de GitHub (" + arbol.status + ").", 502);
  // Los nombres de página no se repiten en toda la web (todas salen a la misma carpeta)
  const existe = arbol.cuerpo.tree.some((e) => e.path.startsWith("pages/") && e.path.split("/").pop() === v.archivo);
  if (existe) return error("Ya hay una página con ese nombre (" + v.archivo + "). Cambia un poco el título.", 409);
  const rutaMenu = "templates/subnav/" + s.subnav + ".html", rutaPortada = CARPETA_PAGINAS + s.portada;
  const [menu, portada] = await Promise.all([github(env, "/contents/" + rutaMenu + "?ref=" + env.RAMA), github(env, "/contents/" + rutaPortada + "?ref=" + env.RAMA)]);
  if (!menu.ok || !portada.ok) return error("No se ha podido leer la sección de GitHub.", 502);
  const nuevoMenu = anadirAlMenu(b64aUtf8(menu.cuerpo.content).replace(/\r\n/g, "\n"), v.archivo, v.titulo);
  const nuevaPortada = anadirAPortada(b64aUtf8(portada.cuerpo.content).replace(/\r\n/g, "\n"), v.archivo, v.titulo, v.descripcion);
  if (!nuevoMenu || !nuevaPortada) return error("No encuentro dónde poner la página en esa sección. Pídeselo a una administradora.", 500);
  const fallo = await commitArchivos(env, `Editor (${sesion.usuario}): crea la página ${v.archivo}`, [
    { path: CARPETA_PAGINAS + s.carpeta + v.archivo, mode: "100644", type: "blob", content: paginaNueva(v) },
    { path: rutaMenu, mode: "100644", type: "blob", content: nuevoMenu },
    { path: rutaPortada, mode: "100644", type: "blob", content: nuevaPortada },
  ]);
  if (fallo === 409 || fallo === 422) return error("Otra persona ha guardado cambios mientras tanto. Vuelve a intentarlo.", 409);
  if (fallo) return error("GitHub no ha aceptado el cambio (" + fallo + ").", 502);
  return responder({ ok: true, ruta: s.carpeta + v.archivo });
}

// Borra una página solo si la creó el editor (lleva «creada: editor» en la
// cabecera) y ninguna otra página de «Hablando de cáncer» la enlaza: si no,
// la web dejaría de publicarse por un enlace roto. Las páginas de siempre
// las borra una administradora a mano, porque hay más sitios que las nombran.
async function borrarPagina(env, sesion, rel, responder, error) {
  const nombre = rel.split("/").pop();
  const seccion = Object.values(SECCIONES).find((s) => rel.startsWith(s.carpeta));
  const propia = CARPETA_PAGINAS + rel;
  const actual = await github(env, "/contents/" + propia + "?ref=" + env.RAMA);
  if (!actual.ok) return error("No se ha podido leer de GitHub (" + actual.status + ").", 502);
  if (!seccion || !/^creada: editor$/m.test(b64aUtf8(actual.cuerpo.content))) {
    return error("Esta página no se puede borrar desde el editor: solo las que se crean desde aquí. Si hay que borrarla, díselo a una administradora.", 403);
  }
  const rutaMenu = "templates/subnav/" + seccion.subnav + ".html", rutaPortada = CARPETA_PAGINAS + seccion.portada;
  const arbol = await github(env, "/git/trees/" + env.RAMA + "?recursive=1");
  if (!arbol.ok) return error("No se ha podido leer de GitHub (" + arbol.status + ").", 502);
  const otras = arbol.cuerpo.tree.map((e) => e.path)
    .filter((p) => p.startsWith(CARPETA_PAGINAS + "hablando-de-cancer/") && p.endsWith(".html") && p !== propia && p !== rutaPortada);
  const leidas = await Promise.all(otras.map((p) => github(env, "/contents/" + p + "?ref=" + env.RAMA)));
  if (leidas.some((r) => !r.ok)) return error("No he podido comprobar si otras páginas enlazan a esta. No se borra por seguridad.", 502);
  const enlazan = otras.filter((p, i) => b64aUtf8(leidas[i].cuerpo.content).includes(nombre));
  if (enlazan.length) {
    return error("No se puede borrar: estas páginas la enlazan: " + enlazan.slice(0, 4).map((p) => p.split("/").pop()).join(", ") +
      ". Quita primero esos enlaces.", 409);
  }
  const [menu, portada] = await Promise.all([github(env, "/contents/" + rutaMenu + "?ref=" + env.RAMA), github(env, "/contents/" + rutaPortada + "?ref=" + env.RAMA)]);
  if (!menu.ok || !portada.ok) return error("No se ha podido leer la sección de GitHub.", 502);
  const fallo = await commitArchivos(env, `Editor (${sesion.usuario}): borra la página ${nombre}`, [
    { path: propia, mode: "100644", type: "blob", sha: null },
    { path: rutaMenu, mode: "100644", type: "blob", content: quitarEnlaces(b64aUtf8(menu.cuerpo.content).replace(/\r\n/g, "\n"), nombre) },
    { path: rutaPortada, mode: "100644", type: "blob", content: quitarEnlaces(b64aUtf8(portada.cuerpo.content).replace(/\r\n/g, "\n"), nombre) },
  ]);
  if (fallo === 409 || fallo === 422) return error("Otra persona ha guardado cambios mientras tanto. Vuelve a intentarlo.", 409);
  if (fallo) return error("GitHub no ha aceptado el cambio (" + fallo + ").", 502);
  return responder({ ok: true });
}

// ---------- GitHub ----------

async function github(env, ruta, opciones = {}) {
  const r = await fetch("https://api.github.com/repos/" + env.REPO + ruta, {
    ...opciones,
    headers: {
      Authorization: "Bearer " + env.GITHUB_TOKEN,
      Accept: "application/vnd.github+json",
      "User-Agent": "editor-web-amacgema",
      ...(opciones.headers || {}),
    },
  });
  const cuerpo = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, cuerpo };
}

// ---------- Instagram y Facebook ----------
// Lee las últimas publicaciones de las cuentas de la asociación con la API
// oficial de Meta, para que el editor las sugiera como noticias. Tokens:
//   IG_TOKEN: Instagram (API con inicio de sesión de Instagram). Caduca a
//     los 60 días: se renueva solo cada 20 días y el nuevo se guarda en KV.
//   FB_TOKEN: token de la página de Facebook (no caduca).
// Si falta alguno, esa red no se lee. La lista se guarda en KV una hora.
const DIAS_REDES = 60;
const CACHE_REDES = 3600;
const HOSTS_IMAGEN = /(^|\.)(cdninstagram\.com|fbcdn\.net)$/;

function fechaMadrid(iso) {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
}

async function tokenInstagram(env) {
  const guardado = await env.USUARIOS.get("redes:ig_token", "json");
  let token = guardado ? guardado.token : env.IG_TOKEN;
  const renovado = guardado ? guardado.renovado : 0;
  if (token && Date.now() - renovado > 20 * 864e5) {
    const r = await fetch("https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=" + encodeURIComponent(token));
    const c = await r.json().catch(() => ({}));
    if (r.ok && c.access_token) {
      token = c.access_token;
      await env.USUARIOS.put("redes:ig_token", JSON.stringify({ token, renovado: Date.now() }));
    }
  }
  return token;
}

async function leerInstagram(env) {
  const token = await tokenInstagram(env);
  if (!token) return null;
  const campos = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}";
  const r = await fetch("https://graph.instagram.com/me/media?limit=30&fields=" + encodeURIComponent(campos) + "&access_token=" + encodeURIComponent(token));
  const c = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("Instagram: " + ((c.error && c.error.message) || r.status));
  const imagen = (m) => (m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url);
  return (c.data || []).map((m) => ({
    id: "ig:" + m.id,
    red: "Instagram",
    fecha: fechaMadrid(m.timestamp),
    texto: m.caption || "",
    enlace: m.permalink,
    imagenes: (m.children ? m.children.data.map(imagen) : [imagen(m)]).filter(Boolean),
  }));
}

async function leerFacebook(env) {
  if (!env.FB_TOKEN) return null;
  const campos = "id,message,created_time,permalink_url,full_picture,attachments{media,subattachments{media}}";
  const r = await fetch("https://graph.facebook.com/me/posts?limit=30&fields=" + encodeURIComponent(campos) + "&access_token=" + encodeURIComponent(env.FB_TOKEN));
  const c = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("Facebook: " + ((c.error && c.error.message) || r.status));
  return (c.data || []).filter((p) => p.message).map((p) => {
    const adjuntos = (p.attachments && p.attachments.data) || [];
    let imagenes = [];
    for (const a of adjuntos) {
      const subs = (a.subattachments && a.subattachments.data) || [];
      for (const s of subs) if (s.media && s.media.image) imagenes.push(s.media.image.src);
      if (!subs.length && a.media && a.media.image) imagenes.push(a.media.image.src);
    }
    if (!imagenes.length && p.full_picture) imagenes = [p.full_picture];
    return { id: "fb:" + p.id, red: "Facebook", fecha: fechaMadrid(p.created_time), texto: p.message, enlace: p.permalink_url, imagenes };
  });
}

async function publicacionesRedes(env, forzar) {
  if (!forzar) {
    const cache = await env.USUARIOS.get("redes:cache", "json");
    if (cache) return cache;
  }
  const errores = [];
  const lista = [];
  let configurado = false;
  for (const leer of [leerInstagram, leerFacebook]) {
    try {
      const r = await leer(env);
      if (r) { configurado = true; lista.push(...r); }
    } catch (e) {
      configurado = true;
      errores.push(String(e.message || e));
    }
  }
  const desde = new Date(Date.now() - DIAS_REDES * 864e5).toISOString().slice(0, 10);
  // Lo que se publica a la vez en las dos redes aparece una sola vez (la de Instagram)
  const huella = (p) => p.fecha + "|" + p.texto.replace(/\s+/g, " ").trim().slice(0, 80).toLowerCase();
  const vistas = new Set(lista.filter((p) => p.red === "Instagram").map(huella));
  const publicaciones = lista
    .filter((p) => p.fecha >= desde && p.texto.trim())
    .filter((p) => p.red === "Instagram" || !vistas.has(huella(p)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const resultado = { configurado, publicaciones, errores, leido: new Date().toISOString() };
  if (!errores.length) await env.USUARIOS.put("redes:cache", JSON.stringify(resultado), { expirationTtl: CACHE_REDES });
  return resultado;
}

// ---------- estadísticas de visitas ----------
//
// Contador propio, sin cookies ni datos personales: cada visita suma 1 a
// los contadores de «día + página». No se guarda la IP, ni el navegador, ni
// nada que identifique a quien visita (D1, binding ESTADISTICAS).

const RUTA_PAGINA = /^\/[a-z0-9\/_-]{0,100}$/;
const SECCION = /^[a-z0-9-]{0,40}$/;
const ROBOTS = /bot|crawl|spider|slurp|preview|lighthouse|headless|curl|wget|python|monitor|uptime/i;
// Clics que se cuentan (los manda js/script.js). Solo cuentan pulsaciones: no
// se sabe si la llamada o el correo se llegó a hacer.
const EVENTOS = ["llamar", "escribir-correo", "descargar-triptico"];
const DISPOSITIVOS = ["movil", "tablet", "escritorio"];
const MAX_ORIGENES_DIA = 40; // tope de orígenes distintos al día
const BUSCADORES = /(^|\.)(google|bing|duckduckgo|ecosia|yahoo|qwant|startpage|yandex|baidu)\./i;
const REDES = /(^|\.)(facebook|instagram|whatsapp|t|twitter|x|linkedin|youtube|pinterest|tiktok|telegram|threads)\.(com|me|co|org|net)$|^l\.(facebook|instagram)\.com$|^lm\.facebook\.com$/i;
const MAX_PAGINAS_DIA = 400; // tope de páginas distintas al día, contra relleno de basura
const DIAS_GUARDADOS = 400;

let tablaLista = false;
async function prepararEstadisticas(db) {
  if (tablaLista) return;
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS visitas (dia TEXT NOT NULL, ruta TEXT NOT NULL, seccion TEXT NOT NULL DEFAULT '', " +
    "titulo TEXT NOT NULL DEFAULT '', vistas INTEGER NOT NULL DEFAULT 0, entradas INTEGER NOT NULL DEFAULT 0, " +
    "PRIMARY KEY (dia, ruta))").run();
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS clics (dia TEXT NOT NULL, evento TEXT NOT NULL, ruta TEXT NOT NULL, " +
    "n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (dia, evento, ruta))").run();
  // Contexto de cada visita (de dónde llega, desde qué dispositivo, a qué hora):
  // contadores sueltos, sin relación entre sí ni con la persona
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS contexto (dia TEXT NOT NULL, tipo TEXT NOT NULL, valor TEXT NOT NULL, " +
    "n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (dia, tipo, valor))").run();
  tablaLista = true;
}

// De dónde llega una visita, sin guardar la dirección completa: solo una
// categoría o el dominio. «» = directo (o el navegador no lo dice).
function origenDe(referrer, hostPropio) {
  let host;
  try { host = new URL(String(referrer || "")).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) { return "Directo"; }
  if (!host || host === hostPropio) return "Directo";
  if (BUSCADORES.test(host)) return "Buscadores";
  if (REDES.test(host)) return "Redes sociales";
  return /^[a-z0-9.-]{3,60}$/.test(host) ? "Web: " + host : "Otras webs";
}

// Fecha de hoy en España (AAAA-MM-DD), para que el «día» cambie a medianoche de allí
function diaDeHoy(ahora = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(ahora);
}

async function contarVisita(env, peticion, d) {
  if (!env.ESTADISTICAS) return;
  if (ROBOTS.test(peticion.headers.get("User-Agent") || "")) return;
  const origen = peticion.headers.get("Origin") || "";
  const permitidos = env.ORIGENES.split(",").map((s) => s.trim());
  // Solo las visitas a la web publicada (no las de la copia local)
  if (!permitidos.includes(origen) || /localhost|127\.0\.0\.1/.test(origen)) return;
  let ruta = String(d.ruta || "").split(/[?#]/)[0].replace(/\.html$/, "").replace(/\/index$/, "/");
  if (ruta.length > 1) ruta = ruta.replace(/\/+$/, "");
  if (!RUTA_PAGINA.test(ruta)) return;
  // Un clic en llamar, escribir o descargar el tríptico
  if (d.evento !== undefined) {
    if (!EVENTOS.includes(d.evento)) return;
    await prepararEstadisticas(env.ESTADISTICAS);
    await env.ESTADISTICAS.prepare(
      "INSERT INTO clics (dia, evento, ruta, n) VALUES (?1, ?2, ?3, 1) " +
      "ON CONFLICT (dia, evento, ruta) DO UPDATE SET n = n + 1")
      .bind(diaDeHoy(), d.evento, ruta).run();
    return;
  }
  const seccion = SECCION.test(String(d.seccion || "")) ? String(d.seccion || "") : "";
  const titulo = String(d.titulo || "").replace(/\s*[|·–-]\s*AMAC-GEMA\s*$/i, "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 100);
  await prepararEstadisticas(env.ESTADISTICAS);
  const dia = diaDeHoy();
  const entrada = d.entrada ? 1 : 0;
  await env.ESTADISTICAS.prepare(
    "INSERT INTO visitas (dia, ruta, seccion, titulo, vistas, entradas) " +
    "SELECT ?1, ?2, ?3, ?4, 1, ?5 " +
    "WHERE (SELECT COUNT(*) FROM visitas WHERE dia = ?1) < " + MAX_PAGINAS_DIA +
    " OR EXISTS (SELECT 1 FROM visitas WHERE dia = ?1 AND ruta = ?2) " +
    "ON CONFLICT (dia, ruta) DO UPDATE SET vistas = vistas + 1, entradas = entradas + ?5, " +
    "seccion = excluded.seccion, titulo = excluded.titulo")
    .bind(dia, ruta, seccion, titulo, entrada).run();
  // De dónde llega, desde qué dispositivo y a qué hora: solo en la primera página de cada visita
  if (entrada) {
    const hora = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", hour12: false }).format(new Date()).slice(0, 2);
    const pares = [["hora", hora], ["origen", origenDe(d.origen, new URL(origen).hostname.replace(/^www\./, ""))]];
    if (DISPOSITIVOS.includes(d.dispositivo)) pares.push(["dispositivo", d.dispositivo]);
    await env.ESTADISTICAS.batch(pares.map(([tipo, valor]) => env.ESTADISTICAS.prepare(
      "INSERT INTO contexto (dia, tipo, valor, n) SELECT ?1, ?2, ?3, 1 " +
      "WHERE ?2 <> 'origen' OR (SELECT COUNT(*) FROM contexto WHERE dia = ?1 AND tipo = 'origen') < " + MAX_ORIGENES_DIA +
      " OR EXISTS (SELECT 1 FROM contexto WHERE dia = ?1 AND tipo = ?2 AND valor = ?3) " +
      "ON CONFLICT (dia, tipo, valor) DO UPDATE SET n = n + 1").bind(dia, tipo, valor)));
  }
  // De vez en cuando, se borra lo más antiguo
  if (Math.random() < 0.01) {
    const limite = diaDeHoy(new Date(Date.now() - DIAS_GUARDADOS * 864e5));
    await env.ESTADISTICAS.batch([
      env.ESTADISTICAS.prepare("DELETE FROM visitas WHERE dia < ?1").bind(limite),
      env.ESTADISTICAS.prepare("DELETE FROM clics WHERE dia < ?1").bind(limite),
      env.ESTADISTICAS.prepare("DELETE FROM contexto WHERE dia < ?1").bind(limite),
    ]);
  }
}

async function resumenEstadisticas(env, dias) {
  await prepararEstadisticas(env.ESTADISTICAS);
  const desde = diaDeHoy(new Date(Date.now() - (dias - 1) * 864e5));
  const db = env.ESTADISTICAS;
  const antes = diaDeHoy(new Date(Date.now() - (2 * dias - 1) * 864e5));
  const [porDia, porPagina, porSeccion, porClic, previo, contexto, semana, pocas] = await db.batch([
    db.prepare("SELECT dia, SUM(vistas) AS vistas, SUM(entradas) AS visitas FROM visitas WHERE dia >= ?1 GROUP BY dia ORDER BY dia").bind(desde),
    db.prepare("SELECT ruta, MAX(titulo) AS titulo, MAX(seccion) AS seccion, SUM(vistas) AS vistas, SUM(entradas) AS entradas " +
      "FROM visitas WHERE dia >= ?1 GROUP BY ruta ORDER BY vistas DESC, ruta LIMIT 25").bind(desde),
    db.prepare("SELECT seccion, SUM(vistas) AS vistas FROM visitas WHERE dia >= ?1 GROUP BY seccion ORDER BY vistas DESC").bind(desde),
    db.prepare("SELECT evento, ruta, SUM(n) AS n FROM clics WHERE dia >= ?1 GROUP BY evento, ruta ORDER BY n DESC, ruta").bind(desde),
    db.prepare("SELECT SUM(vistas) AS vistas, SUM(entradas) AS visitas FROM visitas WHERE dia >= ?1 AND dia < ?2").bind(antes, desde),
    db.prepare("SELECT tipo, valor, SUM(n) AS n FROM contexto WHERE dia >= ?1 GROUP BY tipo, valor ORDER BY n DESC").bind(desde),
    db.prepare("SELECT CAST(strftime('%w', dia) AS INTEGER) AS d, SUM(entradas) AS visitas, SUM(vistas) AS vistas, COUNT(DISTINCT dia) AS dias " +
      "FROM visitas WHERE dia >= ?1 GROUP BY d").bind(desde),
    db.prepare("SELECT ruta, MAX(titulo) AS titulo, SUM(vistas) AS vistas FROM visitas WHERE dia >= ?1 GROUP BY ruta ORDER BY vistas ASC, ruta LIMIT 10").bind(desde),
  ]);
  const de = (tipo) => contexto.results.filter((f) => f.tipo === tipo).map((f) => ({ valor: f.valor, n: f.n }));
  const horas = Array.from({ length: 24 }, (_, h) => {
    const f = contexto.results.find((x) => x.tipo === "hora" && x.valor === String(h).padStart(2, "0"));
    return { hora: h, n: f ? f.n : 0 };
  });
  // Lunes = 0 … domingo = 6; vistas por día (la media), para que un periodo con más lunes no engañe
  const diasSemana = Array.from({ length: 7 }, (_, i) => {
    const f = semana.results.find((x) => x.d === (i + 1) % 7);
    return { dia: i, visitas: f ? f.visitas : 0, media: f && f.dias ? Math.round((f.visitas / f.dias) * 10) / 10 : 0 };
  });
  // Por cada clic: el total y las 5 páginas desde las que más se pulsa
  const clics = EVENTOS.map((evento) => {
    const filas = porClic.results.filter((f) => f.evento === evento);
    return { evento, n: filas.reduce((t, f) => t + f.n, 0), paginas: filas.slice(0, 5).map((f) => ({ ruta: f.ruta, n: f.n })) };
  });
  // Todos los días del periodo, también los que no tuvieron visitas
  const mapa = new Map(porDia.results.map((f) => [f.dia, f]));
  const serie = [];
  for (let i = dias - 1; i >= 0; i--) {
    const dia = diaDeHoy(new Date(Date.now() - i * 864e5));
    const f = mapa.get(dia);
    serie.push({ dia, vistas: f ? f.vistas : 0, visitas: f ? f.visitas : 0 });
  }
  return {
    dias, desde,
    visitas: serie.reduce((t, f) => t + f.visitas, 0),
    vistas: serie.reduce((t, f) => t + f.vistas, 0),
    serie, paginas: porPagina.results, secciones: porSeccion.results, clics,
    anterior: { visitas: (previo.results[0] || {}).visitas || 0, vistas: (previo.results[0] || {}).vistas || 0 },
    horas, diasSemana, origenes: de("origen"), dispositivos: de("dispositivo"), pocas: pocas.results,
  };
}

// Cada comprobación termina siempre con ok, aviso o fallo y un texto claro:
// quien lo lee no tiene por qué saber qué es D1 ni un token.
async function estadoDelSistema(env) {
  const pruebas = [];
  const probar = async (nombre, fn) => {
    try { pruebas.push({ nombre, ...(await fn()) }); }
    catch (e) { pruebas.push({ nombre, estado: "fallo", detalle: String((e && e.message) || e).slice(0, 160) }); }
  };
  await probar("Usuarios del editor", async () => {
    const l = await env.USUARIOS.list({ prefix: "u:" });
    return { estado: "ok", detalle: l.keys.length + (l.keys.length === 1 ? " usuario" : " usuarios") };
  });
  await probar("Contador de visitas", async () => {
    if (!env.ESTADISTICAS) return { estado: "aviso", detalle: "Sin activar: falta la base de datos (ver EDITOR.md)." };
    await prepararEstadisticas(env.ESTADISTICAS);
    const f = await env.ESTADISTICAS.prepare("SELECT MAX(dia) AS ultimo, COUNT(*) AS filas FROM visitas").first();
    if (!f || !f.ultimo) return { estado: "aviso", detalle: "Activo, pero aún no ha recibido ninguna visita." };
    const dias = Math.round((Date.parse(diaDeHoy()) - Date.parse(f.ultimo)) / 864e5);
    return dias > 3
      ? { estado: "aviso", detalle: "Última visita registrada hace " + dias + " días (" + f.ultimo + "). ¿Se ha roto el aviso de la web?" }
      : { estado: "ok", detalle: "Última visita registrada el " + f.ultimo.split("-").reverse().join("/") + "." };
  });
  await probar("GitHub (guardar cambios)", async () => {
    const r = await github(env, "/commits/" + env.RAMA);
    if (r.status === 401 || r.status === 403) return { estado: "fallo", detalle: "GitHub no acepta la llave del editor (" + r.status + "): hay que renovarla." };
    if (!r.ok) return { estado: "fallo", detalle: "GitHub responde " + r.status + "." };
    const c = r.cuerpo.commit || {};
    return { estado: "ok", detalle: "Último cambio: " + String((c.committer || {}).date || "").slice(0, 10).split("-").reverse().join("/") + "." };
  });
  await probar("Publicación de la web", async () => {
    const r = await github(env, "/actions/runs?branch=" + encodeURIComponent(env.RAMA) + "&per_page=1");
    if (!r.ok) return { estado: "aviso", detalle: "No se puede consultar (" + r.status + ")." };
    const e = (r.cuerpo.workflow_runs || [])[0];
    if (!e) return { estado: "aviso", detalle: "Aún no hay publicaciones." };
    const cuando = String(e.updated_at || "").slice(0, 10).split("-").reverse().join("/");
    if (e.status !== "completed") return { estado: "ok", detalle: "Publicándose ahora." };
    return e.conclusion === "success"
      ? { estado: "ok", detalle: "Última publicación correcta (" + cuando + ")." }
      : { estado: "fallo", detalle: "La última publicación falló (" + cuando + "). La web sigue con la versión anterior." };
  });
  await probar("Instagram y Facebook", async () => {
    const ig = await env.USUARIOS.get("redes:ig_token", "json");
    const partes = [(ig || env.IG_TOKEN) && "Instagram", env.FB_TOKEN && "Facebook"].filter(Boolean);
    return partes.length ? { estado: "ok", detalle: "Conectado: " + partes.join(" y ") + "." }
      : { estado: "aviso", detalle: "Sin conectar (es opcional)." };
  });
  return { ahora: new Date().toISOString(), pruebas };
}

// ---------- respuestas ----------

function cabecerasCors(env, peticion) {
  const origen = peticion.headers.get("Origin") || "";
  const permitidos = env.ORIGENES.split(",").map((s) => s.trim());
  return {
    "Access-Control-Allow-Origin": permitidos.includes(origen) ? origen : permitidos[0],
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(env, peticion, datos, estado = 200) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cabecerasCors(env, peticion) },
  });
}

// ---------- rutas ----------

export default {
  async fetch(peticion, env) {
    if (peticion.method === "OPTIONS") return new Response(null, { headers: cabecerasCors(env, peticion) });
    const url = new URL(peticion.url);
    const ruta = url.pathname.replace(/\/+$/, "");
    const responder = (datos, estado) => json(env, peticion, datos, estado);
    const error = (mensaje, estado = 400) => responder({ error: mensaje }, estado);
    const cuerpo = async () => {
      const t = await peticion.text();
      if (t.length > MAX_BYTES) throw new Error("Demasiado grande");
      return t ? JSON.parse(t) : {};
    };

    try {
      // Crear la primera administradora (o cualquier usuario) con la clave
      // de administración (ver EDITOR.md)
      if (ruta === "/inicial" && peticion.method === "POST") {
        const clave = (peticion.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
        if (!env.CLAVE_ADMIN || !iguales(clave, env.CLAVE_ADMIN)) return error("Clave incorrecta.", 401);
        const d = await cuerpo();
        const usuario = normalizarUsuario(d.usuario);
        if (!usuario || String(d.contrasena || "").length < 8) return error("Usuario y contraseña de 8 caracteres o más.");
        const perfilInicial = perfilDe(d);
        if (!perfilInicial) return error("El nombre y el cargo no son válidos.");
        await guardarUsuario(env, usuario, d.contrasena, ROLES.includes(d.rol) ? d.rol : "admin", perfilInicial);
        return responder({ ok: true, usuario });
      }

      // Visita a una página de la web (la envía js/script.js al cargarla).
      // Pública, y no devuelve nada: solo suma a los contadores.
      if (ruta === "/visita" && peticion.method === "POST") {
        try { await contarVisita(env, peticion, await cuerpo()); } catch (e) { /* una visita que no se cuenta no se avisa */ }
        return new Response(null, { status: 204, headers: cabecerasCors(env, peticion) });
      }

      if (ruta === "/entrar" && peticion.method === "POST") {
        const d = await cuerpo();
        const usuario = normalizarUsuario(d.usuario);
        const claveFallos = "f:" + usuario;
        const fallos = parseInt((await env.USUARIOS.get(claveFallos)) || "0", 10);
        if (fallos >= MAX_FALLOS) return error("Demasiados intentos. Espera 15 minutos.", 429);
        const guardado = usuario && (await env.USUARIOS.get("u:" + usuario, "json"));
        if (!guardado || !iguales(await hashContrasena(String(d.contrasena || ""), deB64url(guardado.sal)), guardado.hash)) {
          await env.USUARIOS.put(claveFallos, String(fallos + 1), { expirationTtl: 900 });
          return error("Usuario o contraseña incorrectos.", 401);
        }
        await env.USUARIOS.delete(claveFallos);
        return responder({ token: await crearSesion(env, usuario, guardado.rol), usuario, rol: guardado.rol,
          nombre: guardado.nombre || "", cargo: guardado.cargo || "" });
      }

      // A partir de aquí, hace falta haber entrado
      const sesion = await leerSesion(env, peticion);
      if (!sesion) return error("La sesión ha caducado. Vuelve a entrar.", 401);

      if (ruta === "/contrasena" && peticion.method === "POST") {
        const d = await cuerpo();
        const guardado = await env.USUARIOS.get("u:" + sesion.usuario, "json");
        if (!iguales(await hashContrasena(String(d.actual || ""), deB64url(guardado.sal)), guardado.hash)) {
          return error("La contraseña actual no es correcta.", 403);
        }
        if (String(d.nueva || "").length < 8) return error("La contraseña nueva debe tener 8 caracteres o más.");
        await guardarUsuario(env, sesion.usuario, d.nueva, guardado.rol, { nombre: guardado.nombre, cargo: guardado.cargo });
        return responder({ ok: true });
      }

      const mDatos = ruta.match(/^\/datos\/(agenda|actualidad|regalos|preguntas|materiales|prensa)$/);
      if (mDatos) {
        const nombre = mDatos[1];
        if (!(PERMISOS[sesion.rol] || []).includes(nombre)) return error("Tu usuario no puede editar esta parte de la web.", 403);
        const archivo = archivoDeDatos(nombre, sesion.rol);
        if (peticion.method === "GET") {
          const r = await github(env, "/contents/" + archivo + "?ref=" + env.RAMA);
          if (!r.ok) return error("No se ha podido leer de GitHub (" + r.status + ").", 502);
          return responder({ contenido: JSON.parse(b64aUtf8(r.cuerpo.content)), sha: r.cuerpo.sha });
        }
        if (peticion.method === "PUT") {
          const d = await cuerpo();
          const errores = validar(nombre, d.contenido);
          if (errores.length) return responder({ error: "Revisa estos campos:", errores }, 422);
          // Comprueba que nadie ha guardado este archivo desde que se abrió
          const actual = await github(env, "/contents/" + archivo + "?ref=" + env.RAMA);
          if (!actual.ok) return error("No se ha podido leer de GitHub (" + actual.status + ").", 502);
          if (actual.cuerpo.sha !== d.sha) {
            return error("Otra persona ha guardado cambios mientras editabas. Recarga la página y vuelve a hacer tu cambio.", 409);
          }
          const carpeta = { agenda: "agenda", actualidad: "noticias", regalos: "regalos", preguntas: "preguntas",
            materiales: "materiales/" + sesion.rol }[nombre];
          let nuevas;
          if (nombre === "preguntas") {
            const fusion = fusionarPreguntas(JSON.parse(b64aUtf8(actual.cuerpo.content)), d.contenido, sesion,
              d.revisada === true, fechaMadrid(new Date().toISOString()));
            if (fusion.error) return error(fusion.error, 409);
            d.contenido = fusion.datos;
            nuevas = [];
          } else if (nombre === "prensa") {
            nuevas = [];
          } else if (nombre === "materiales") {
            // Cada PDF vive en docs/materiales/<rol>/: solo los suyos
            nuevas = [];
            for (const m of d.contenido.materiales || []) {
              if (SHA.test(texto(m.nueva))) {
                m.archivo = `materiales/${sesion.rol}/${slug(m.titulo) || "material"}-${m.nueva.slice(0, 7)}.pdf`;
                nuevas.push({ path: "docs/" + m.archivo, sha: m.nueva });
              } else if (!texto(m.archivo).startsWith(`materiales/${sesion.rol}/`)) {
                return error("Un material no es tuyo. Recarga la página.", 422);
              }
            }
          } else if (nombre === "regalos") {
            // Cada foto es una ficha: el nombre sale de su fecha y su texto
            const hoy = fechaMadrid(new Date().toISOString());
            nuevas = [];
            for (const f of d.contenido.fotos || []) {
              if (!SHA.test(texto(f.nueva))) continue;
              f.archivo = `regalos/${texto(f.fecha) || hoy}-${slug(f.texto) || "detalle"}-${f.nueva.slice(0, 7)}.jpg`;
              nuevas.push({ path: "galeria/" + f.archivo, sha: f.nueva });
            }
          } else {
            nuevas = nombrarFotosNuevas(nombre === "agenda" ? d.contenido.citas : d.contenido.noticias, carpeta);
          }
          const limpio = limpiar(nombre, d.contenido);
          // Las fotos que se han quitado se borran (solo las que subió el editor)
          const antes = archivosDeFotos(nombre, JSON.parse(b64aUtf8(actual.cuerpo.content)));
          const ahora = archivosDeFotos(nombre, limpio);
          const borrar = [...antes].filter((a) => !ahora.has(a) && a.startsWith(carpeta + "/"))
            .map((a) => ({ path: (nombre === "materiales" ? "docs/" : "galeria/") + a, mode: "100644", type: "blob", sha: null }));
          const entradas = [
            { path: archivo, mode: "100644", type: "blob", content: JSON.stringify(limpio, null, 2) + "\n" },
            ...nuevas.map((n) => ({ path: n.path, mode: "100644", type: "blob", sha: n.sha })),
            ...borrar,
          ];
          const fallo = await commitArchivos(env, `Editor (${sesion.usuario}): ${d.revisada === true ? "marca como revisado" : "cambia"} ${archivo}`, entradas);
          if (fallo === 409 || fallo === 422) {
            return error("Otra persona ha guardado cambios mientras editabas. Recarga la página y vuelve a hacer tu cambio.", 409);
          }
          if (fallo) return error("GitHub no ha aceptado el cambio (" + fallo + ").", 502);
          return responder({ ok: true });
        }
      }

      // Visitas y páginas más vistas: solo administradoras
      if (ruta === "/estadisticas" && peticion.method === "GET") {
        if (sesion.rol !== "admin") return error("Solo una administradora puede ver las estadísticas.", 403);
        if (!env.ESTADISTICAS) return error("Las estadísticas aún no están activadas en el servidor (falta la base de datos: ver EDITOR.md).", 503);
        const dias = Math.min(365, Math.max(1, parseInt(url.searchParams.get("dias") || "30", 10) || 30));
        return responder(await resumenEstadisticas(env, dias));
      }

      // Lo mismo, en CSV para abrir en Excel o LibreOffice
      if (ruta === "/estadisticas.csv" && peticion.method === "GET") {
        if (sesion.rol !== "admin") return error("Solo una administradora puede ver las estadísticas.", 403);
        if (!env.ESTADISTICAS) return error("Las estadísticas aún no están activadas en el servidor.", 503);
        const dias = Math.min(365, Math.max(1, parseInt(url.searchParams.get("dias") || "30", 10) || 30));
        const r = await resumenEstadisticas(env, dias);
        // Un texto que empieza por = + - @ lo ejecutaría Excel como fórmula: los títulos llegan del navegador y se pueden falsificar
        const celda = (v) => {
          let t = String(v ?? "");
          if (typeof v === "string" && /^[=+\-@\t\r]/.test(t)) t = "'" + t;
          return /[",;\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
        };
        const filas = [["dia", "visitas", "paginas_vistas"], ...r.serie.map((f) => [f.dia, f.visitas, f.vistas]),
          [], ["pagina", "titulo", "paginas_vistas"], ...r.paginas.map((f) => [f.ruta, f.titulo, f.vistas]),
          [], ["origen", "visitas"], ...r.origenes.map((f) => [f.valor, f.n]),
          [], ["dispositivo", "visitas"], ...r.dispositivos.map((f) => [f.valor, f.n]),
          [], ["clic", "total"], ...r.clics.map((f) => [f.evento, f.n])];
        return new Response("\ufeff" + filas.map((f) => f.map(celda).join(";")).join("\n"), {
          headers: { "Content-Type": "text/csv; charset=utf-8", ...cabecerasCors(env, peticion) },
        });
      }

      // Estado del sistema: qué funciona y qué no. Solo administradoras.
      if (ruta === "/estado" && peticion.method === "GET") {
        if (sesion.rol !== "admin") return error("Solo una administradora puede ver el estado.", 403);
        return responder(await estadoDelSistema(env));
      }

      // Páginas médicas de «Hablando de cáncer» (ver paginas.js)
      if (ruta === "/paginas" || ruta.startsWith("/paginas/")) {
        if (!(PERMISOS[sesion.rol] || []).includes("paginas")) return error("Tu usuario no puede editar estas páginas.", 403);
        if (ruta === "/paginas" && peticion.method === "GET") {
          const arbol = await github(env, "/git/trees/" + env.RAMA + "?recursive=1");
          if (!arbol.ok) return error("No se ha podido leer de GitHub (" + arbol.status + ").", 502);
          const rutas = arbol.cuerpo.tree.map((e) => e.path)
            .filter((p) => p.startsWith(CARPETA_PAGINAS) && puedeEditarPagina(sesion.rol, p.slice(CARPETA_PAGINAS.length))).sort();
          const paginas = await Promise.all(rutas.map(async (p) => {
            const r = await github(env, "/contents/" + p + "?ref=" + env.RAMA);
            const pg = r.ok ? leerPagina(b64aUtf8(r.cuerpo.content)) : null;
            const rel = p.slice(CARPETA_PAGINAS.length);
          return { ruta: rel, titulo: pg ? pg.titulo : p, revision: pg ? pg.revision : "", ficha: esFicha(rel) };
          }));
          return responder({ paginas });
        }
        const entera = sesion.rol === "admin" || sesion.rol === "medica"; // crear y borrar páginas
        if (ruta === "/paginas" && peticion.method === "POST") {
          if (!entera) return error("Tu usuario no puede crear páginas.", 403);
          return await crearPagina(env, sesion, await cuerpo(), responder, error);
        }
        const rel = decodeURIComponent(ruta.slice("/paginas/".length));
        if (!esRutaDePagina(rel)) return error("No encontrado", 404);
        if (!puedeEditarPagina(sesion.rol, rel)) return error("Tu usuario no puede editar esta página.", 403);
        const archivo = CARPETA_PAGINAS + rel;
        const actual = await github(env, "/contents/" + archivo + "?ref=" + env.RAMA);
        if (!actual.ok) return error("No se ha podido leer de GitHub (" + actual.status + ").", 502);
        const fuente = b64aUtf8(actual.cuerpo.content).replace(/\r\n/g, "\n");
        if (peticion.method === "GET") {
          const pg = leerPagina(fuente);
          if (!pg) return error("La página no tiene el formato esperado.", 500);
          return responder({ ...pg, sha: actual.cuerpo.sha, ficha: esFicha(rel) });
        }
        if (peticion.method === "DELETE") {
          if (!entera) return error("Tu usuario no puede borrar páginas.", 403);
          return await borrarPagina(env, sesion, rel, responder, error);
        }
        if (peticion.method === "PUT") {
          const d = await cuerpo();
          if (actual.cuerpo.sha !== d.sha)
            return error("Otra persona ha guardado cambios mientras editabas. Recarga la página y vuelve a hacer tu cambio.", 409);
          const revisada = d.revisada === true;
          if (revisada && (!REVISORAS.includes(sesion.rol) || !sesion.nombre || !sesion.cargo))
            return error("Solo una revisora con nombre y cargo puede marcar la revisión.", 403);
          // En la ficha de una profesional la web no muestra revisión: no se firma
          if (revisada && esFicha(rel)) return error("Las fichas de los servicios no llevan firma de revisión. Guarda sin marcarla.", 422);
          const cambios = (Array.isArray(d.cambios) ? d.cambios : []).slice(0, 2000).map((c) => ({
            i: Number(c.i), antes: texto(c.antes), despues: texto(c.despues),
          }));
          if (cambios.some((c) => !Number.isInteger(c.i) || c.i < 0)) return error("Cambio no válido.", 422);
          const hoy = fechaMadrid(new Date().toISOString());
          // La firma solo la pone el servidor; cualquier cambio sin marca la borra
          const nuevaRevision = revisada ? `${sesion.nombre}, ${sesion.cargo} · ${hoy}` : undefined;
          const lista = (v) => (Array.isArray(v) ? v : []).slice(0, 200);
          const quitar = lista(d.quitar).map((q) => ({ i: Number(q.i), antes: texto(q.antes) }));
          const nuevos = lista(d.nuevos).map((n) => ({ despues_de: Number(n.despues_de), tipo: texto(n.tipo), texto: texto(n.texto), respuesta: texto(n.respuesta) }));
          if (quitar.some((q) => !Number.isInteger(q.i) || q.i < 0) || nuevos.some((n) => !Number.isInteger(n.despues_de) || n.despues_de < 0))
            return error("Cambio no válido.", 422);
          let r = aplicar(fuente, { cambios, quitar, nuevos }, nuevaRevision);
          if (r.error) return error(r.error, r.error.startsWith("La página ha cambiado") ? 409 : 422);
          if (!revisada && r.hubo) r = aplicar(r.texto, {}, "");
          if (r.texto === fuente) return responder({ ok: true });
          const fallo = await commitArchivos(env, `Editor (${sesion.usuario}): ${revisada ? "marca como revisado" : "cambia"} ${archivo}`,
            [{ path: archivo, mode: "100644", type: "blob", content: r.texto }]);
          if (fallo === 409 || fallo === 422)
            return error("Otra persona ha guardado cambios mientras editabas. Recarga la página y vuelve a hacer tu cambio.", 409);
          if (fallo) return error("GitHub no ha aceptado el cambio (" + fallo + ").", 502);
          return responder({ ok: true });
        }
      }
      // Publicaciones de Instagram y Facebook para sugerir noticias
      if (ruta === "/redes" && peticion.method === "GET") {
        if (!PERMISOS[sesion.rol]?.includes("actualidad")) return error("Tu usuario no puede ver esto.", 403);
        return responder(await publicacionesRedes(env, url.searchParams.get("actualizar") === "1"));
      }

      // Las fotos de Instagram y Facebook no se pueden leer desde otra web
      // (CORS): el servidor las pasa tal cual para que el editor las reduzca
      // y las suba como cualquier otra foto.
      if (ruta === "/redes/imagen" && peticion.method === "GET") {
        if (!PERMISOS[sesion.rol]?.includes("actualidad")) return error("Tu usuario no puede ver esto.", 403);
        let origen;
        try { origen = new URL(url.searchParams.get("url")); } catch (e) { return error("Dirección no válida."); }
        // HOST_IMAGEN_PRUEBA solo se usa al probar en local (.dev.vars)
        const deRedes = origen.protocol === "https:" && HOSTS_IMAGEN.test(origen.hostname);
        if (!deRedes && origen.host !== env.HOST_IMAGEN_PRUEBA) return error("Solo fotos de Instagram o Facebook.", 403);
        const r = await fetch(origen.toString());
        if (!r.ok) return error("No se ha podido descargar la foto (" + r.status + ").", 502);
        return new Response(r.body, {
          headers: { "Content-Type": r.headers.get("Content-Type") || "image/jpeg", ...cabecerasCors(env, peticion) },
        });
      }

      // Subir una foto (JPEG, ya reducida en el navegador). Se guarda en
      // GitHub como «blob» suelto; entra en la web al guardar la ficha.
      if (ruta === "/fotos" && peticion.method === "POST") {
        const b64 = (await peticion.text()).trim();
        if (b64.length > MAX_FOTO_B64) return error("La foto es demasiado grande.", 413);
        if (!b64.startsWith("/9j/") || !/^[A-Za-z0-9+/]+=*$/.test(b64)) return error("La foto debe ser JPEG.");
        const r = await fetch("https://api.github.com/repos/" + env.REPO + "/git/blobs", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + env.GITHUB_TOKEN,
            Accept: "application/vnd.github+json",
            "User-Agent": "editor-web-amacgema",
            "Content-Type": "application/json",
          },
          // Se monta a mano para no tener que analizar la foto entera
          body: '{"encoding":"base64","content":"' + b64 + '"}',
        });
        const blob = await r.json().catch(() => ({}));
        if (!r.ok) return error("GitHub no ha aceptado la foto (" + r.status + ").", 502);
        return responder({ nueva: blob.sha });
      }

      // Subir un PDF (materiales de las profesionales): igual que las fotos, un
  // blob suelto que entra en la web al guardar la lista de materiales.
  if (ruta === "/pdf" && peticion.method === "POST") {
    if (!(PERMISOS[sesion.rol] || []).includes("materiales")) return error("Tu usuario no puede subir materiales.", 403);
    const b64 = (await peticion.text()).trim();
    if (b64.length > MAX_PDF_B64) return error("El PDF es demasiado grande (máximo unos 10 MB).", 413);
    if (!b64.startsWith("JVBERi0") || !/^[A-Za-z0-9+/]+=*$/.test(b64)) return error("El archivo debe ser un PDF.");
    const r = await fetch("https://api.github.com/repos/" + env.REPO + "/git/blobs", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.GITHUB_TOKEN,
        Accept: "application/vnd.github+json",
        "User-Agent": "editor-web-amacgema",
        "Content-Type": "application/json",
      },
      body: '{"encoding":"base64","content":"' + b64 + '"}',
    });
    const blob = await r.json().catch(() => ({}));
    if (!r.ok) return error("GitHub no ha aceptado el PDF (" + r.status + ").", 502);
    return responder({ nueva: blob.sha });
  }

  // Gestión de editoras: solo administradoras
      if (ruta.startsWith("/usuarios")) {
        if (sesion.rol !== "admin") return error("Solo una administradora puede gestionar usuarios.", 403);
        if (ruta === "/usuarios" && peticion.method === "GET") {
          const lista = await env.USUARIOS.list({ prefix: "u:" });
          const usuarios = [];
          for (const k of lista.keys) {
            const u = await env.USUARIOS.get(k.name, "json");
            usuarios.push({ usuario: k.name.slice(2), rol: u ? u.rol : "editora", nombre: (u && u.nombre) || "", cargo: (u && u.cargo) || "" });
          }
          return responder({ usuarios });
        }
        if (ruta === "/usuarios" && peticion.method === "POST") {
          const d = await cuerpo();
          const usuario = normalizarUsuario(d.usuario);
          if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return error("El usuario: de 3 a 40 letras sin tildes, números, punto o guion.");
          if (String(d.contrasena || "").length < 8) return error("La contraseña debe tener 8 caracteres o más.");
          const rol = ROLES.includes(d.rol) ? d.rol : "editora";
          const perfil = perfilDe(d);
          if (!perfil) return error("El nombre no puede llevar comas ni «·», y el cargo, solo texto corto.");
          if (REVISORAS.includes(rol) && (!perfil.nombre || !perfil.cargo)) return error("Una revisora necesita nombre y cargo: es lo que saldrá en la web como «Revisado por».");
          await guardarUsuario(env, usuario, d.contrasena, rol, perfil);
          return responder({ ok: true, usuario });
        }
        const mBorrar = ruta.match(/^\/usuarios\/([a-z0-9._-]+)$/);
        // Editar un usuario: permisos, nombre, cargo y, si hace falta, una
        // contraseña nueva. Lo que no se envía no se toca.
        if (mBorrar && peticion.method === "PATCH") {
          const d = await cuerpo();
          const propio = mBorrar[1] === sesion.usuario;
          const guardado = await env.USUARIOS.get("u:" + mBorrar[1], "json");
          if (!guardado) return error("Ese usuario no existe.", 404);
          const rol = d.rol === undefined ? guardado.rol : d.rol;
          if (!ROLES.includes(rol)) return error("Permisos no válidos.");
          if (propio && rol !== guardado.rol) return error("No puedes cambiar tus propios permisos.");
          const perfil = perfilDe(d);
          if (!perfil) return error("El nombre no puede llevar comas ni «·», y el cargo, solo texto corto.");
          if (d.nombre !== undefined) { if (perfil.nombre) guardado.nombre = perfil.nombre; else delete guardado.nombre; }
          if (d.cargo !== undefined) { if (perfil.cargo) guardado.cargo = perfil.cargo; else delete guardado.cargo; }
          if (REVISORAS.includes(rol) && (!guardado.nombre || !guardado.cargo)) return error("Una revisora necesita nombre y cargo: es lo que saldrá en la web como «Revisado por».");
          guardado.rol = rol;
          if (texto(d.contrasena)) {
            if (propio) return error("Tu contraseña la cambias en «Mi contraseña».");
            if (String(d.contrasena).length < 8) return error("La contraseña nueva debe tener 8 caracteres o más.");
            const sal = crypto.getRandomValues(new Uint8Array(16));
            guardado.sal = b64url(sal);
            guardado.hash = await hashContrasena(String(d.contrasena), sal);
          }
          await env.USUARIOS.put("u:" + mBorrar[1], JSON.stringify(guardado));
          return responder({ ok: true });
        }
        if (mBorrar && peticion.method === "DELETE") {
          if (mBorrar[1] === sesion.usuario) return error("No puedes borrar tu propio usuario.");
          await env.USUARIOS.delete("u:" + mBorrar[1]);
          return responder({ ok: true });
        }
      }

      return error("No encontrado.", 404);
    } catch (e) {
      return error("Error del servidor: " + (e && e.message ? e.message : e), 500);
    }
  },
};
