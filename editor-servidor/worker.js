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
//
// Secretos (npx wrangler secret put ...): GITHUB_TOKEN, FIRMA, CLAVE_ADMIN.
// Configuración: wrangler.toml. Guía: EDITOR.md.

const ARCHIVOS = { agenda: "datos/agenda.json", actualidad: "datos/actualidad.json" };
const DIAS_SESION = 30;
const ITERACIONES = 100000; // el máximo que permite Cloudflare para PBKDF2
const MAX_FALLOS = 10;      // intentos fallidos antes de bloquear 15 minutos
const MAX_BYTES = 300000;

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
  return guardado ? { usuario: sesion.u, rol: guardado.rol } : null;
}

function normalizarUsuario(u) {
  return String(u || "").trim().toLowerCase();
}

async function guardarUsuario(env, usuario, contrasena, rol) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  await env.USUARIOS.put("u:" + usuario, JSON.stringify({
    sal: b64url(sal), hash: await hashContrasena(contrasena, sal), rol,
  }));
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

function validar(nombre, datos) {
  const errores = [];
  if (!datos || typeof datos !== "object") return ["El contenido no es válido."];
  if (nombre === "agenda") {
    for (const c of datos.citas || []) {
      if (!FECHA.test(texto(c.fecha))) errores.push(`${cual("Cita", c)}: falta la fecha.`);
      if (!texto(c.titulo)) errores.push(`${cual("Cita", c)}: falta el título.`);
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
    }
  }
  return errores;
}

// Deja solo los campos conocidos, sin espacios sobrantes ni campos vacíos
function limpiar(nombre, datos) {
  const solo = (o, campos) => {
    const r = {};
    for (const c of campos) if (texto(o[c])) r[c] = texto(o[c]);
    return r;
  };
  if (nombre === "agenda") {
    return {
      citas: (datos.citas || []).map((c) => solo(c, ["fecha", "titulo", "hora", "lugar", "enlace", "texto"]))
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
      repetidas: (datos.repetidas || []).map((c) => solo(c, ["cuando", "titulo", "enlace", "texto"])),
    };
  }
  return {
    noticias: (datos.noticias || []).map((n) => {
      const r = solo(n, ["fecha", "titulo", "enlace", "texto"]);
      const fuentes = (n.fuentes || []).map((f) => solo(f, ["medio", "url"])).filter((f) => f.url);
      if (fuentes.length) r.fuentes = fuentes;
      return r;
    }).sort((a, b) => b.fecha.localeCompare(a.fecha)),
  };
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

// ---------- respuestas ----------

function cabecerasCors(env, peticion) {
  const origen = peticion.headers.get("Origin") || "";
  const permitidos = env.ORIGENES.split(",").map((s) => s.trim());
  return {
    "Access-Control-Allow-Origin": permitidos.includes(origen) ? origen : permitidos[0],
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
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
      // de administración: lo usa scripts/editoras.py
      if (ruta === "/inicial" && peticion.method === "POST") {
        const clave = (peticion.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
        if (!env.CLAVE_ADMIN || !iguales(clave, env.CLAVE_ADMIN)) return error("Clave incorrecta.", 401);
        const d = await cuerpo();
        const usuario = normalizarUsuario(d.usuario);
        if (!usuario || String(d.contrasena || "").length < 8) return error("Usuario y contraseña de 8 caracteres o más.");
        await guardarUsuario(env, usuario, d.contrasena, d.rol === "editora" ? "editora" : "admin");
        return responder({ ok: true, usuario });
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
        return responder({ token: await crearSesion(env, usuario, guardado.rol), usuario, rol: guardado.rol });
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
        await guardarUsuario(env, sesion.usuario, d.nueva, guardado.rol);
        return responder({ ok: true });
      }

      const mDatos = ruta.match(/^\/datos\/(agenda|actualidad)$/);
      if (mDatos) {
        const nombre = mDatos[1];
        const archivo = ARCHIVOS[nombre];
        if (peticion.method === "GET") {
          const r = await github(env, "/contents/" + archivo + "?ref=" + env.RAMA);
          if (!r.ok) return error("No se ha podido leer de GitHub (" + r.status + ").", 502);
          return responder({ contenido: JSON.parse(b64aUtf8(r.cuerpo.content)), sha: r.cuerpo.sha });
        }
        if (peticion.method === "PUT") {
          const d = await cuerpo();
          const errores = validar(nombre, d.contenido);
          if (errores.length) return responder({ error: "Revisa estos campos:", errores }, 422);
          const contenido = JSON.stringify(limpiar(nombre, d.contenido), null, 2) + "\n";
          const r = await github(env, "/contents/" + archivo, {
            method: "PUT",
            body: JSON.stringify({
              message: `Editor (${sesion.usuario}): cambia ${archivo}`,
              content: utf8aB64(contenido),
              sha: d.sha,
              branch: env.RAMA,
            }),
          });
          if (r.status === 409 || r.status === 422) {
            return error("Otra persona ha guardado cambios mientras editabas. Recarga la página y vuelve a hacer tu cambio.", 409);
          }
          if (!r.ok) return error("GitHub no ha aceptado el cambio (" + r.status + ").", 502);
          return responder({ ok: true, sha: r.cuerpo.content.sha });
        }
      }

      // Gestión de editoras: solo administradoras
      if (ruta.startsWith("/usuarios")) {
        if (sesion.rol !== "admin") return error("Solo una administradora puede gestionar usuarios.", 403);
        if (ruta === "/usuarios" && peticion.method === "GET") {
          const lista = await env.USUARIOS.list({ prefix: "u:" });
          const usuarios = [];
          for (const k of lista.keys) {
            const u = await env.USUARIOS.get(k.name, "json");
            usuarios.push({ usuario: k.name.slice(2), rol: u ? u.rol : "editora" });
          }
          return responder({ usuarios });
        }
        if (ruta === "/usuarios" && peticion.method === "POST") {
          const d = await cuerpo();
          const usuario = normalizarUsuario(d.usuario);
          if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return error("El usuario: de 3 a 40 letras sin tildes, números, punto o guion.");
          if (String(d.contrasena || "").length < 8) return error("La contraseña debe tener 8 caracteres o más.");
          await guardarUsuario(env, usuario, d.contrasena, d.rol === "admin" ? "admin" : "editora");
          return responder({ ok: true, usuario });
        }
        const mBorrar = ruta.match(/^\/usuarios\/([a-z0-9._-]+)$/);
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
