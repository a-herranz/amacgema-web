// Editor de la Agenda y de Actualidad. Ver admin/index.html y EDITOR.md.
(function () {
  "use strict";

  var SERVIDOR = document.querySelector('meta[name="servidor-editor"]').content.replace(/\/$/, "");
  var CLAVE_SESION = "editor-amacgema";
  var $ = function (id) { return document.getElementById(id); };

  var sesion = null;
  try { sesion = JSON.parse(localStorage.getItem(CLAVE_SESION)); } catch (e) { sesion = null; }

  // Datos cargados de cada archivo: {contenido, sha}. "original" para deshacer.
  var archivos = { agenda: null, actualidad: null };
  var originales = { agenda: null, actualidad: null };
  var pendientes = { agenda: false, actualidad: false };
  var pestana = "agenda";
  var contador = 0;
  var recienGuardado = { agenda: false, actualidad: false };

  // ---------- servidor ----------

  function pedir(metodo, ruta, datos) {
    var opciones = { method: metodo, headers: {} };
    if (sesion) opciones.headers.Authorization = "Bearer " + sesion.token;
    if (datos !== undefined) {
      opciones.headers["Content-Type"] = "application/json";
      opciones.body = JSON.stringify(datos);
    }
    return fetch(SERVIDOR + ruta, opciones).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (cuerpo) {
        if (r.status === 401 && ruta !== "/entrar") { cerrarSesion("La sesión ha caducado. Vuelve a entrar."); }
        if (!r.ok) {
          var error = new Error(cuerpo.error || "No se ha podido completar (" + r.status + ").");
          error.errores = cuerpo.errores || [];
          throw error;
        }
        return cuerpo;
      });
    }, function () {
      throw new Error("No hay conexión con el servidor del editor. Comprueba internet y vuelve a intentarlo.");
    });
  }

  function mensaje(id, texto, bien) {
    var el = $(id);
    el.textContent = texto || "";
    el.classList.toggle("bien", !!bien);
  }

  // ---------- entrar y salir ----------

  function mostrarPantalla() {
    var dentro = !!sesion;
    $("pantalla-entrar").hidden = dentro;
    $("pantalla-editor").hidden = !dentro;
    $("sesion").hidden = !dentro;
    if (dentro) {
      $("quien").textContent = sesion.usuario;
      $("pestana-editoras").hidden = sesion.rol !== "admin";
      abrirPestana(pestana);
    } else {
      $("usuario").focus();
    }
  }

  function cerrarSesion(aviso) {
    sesion = null;
    localStorage.removeItem(CLAVE_SESION);
    archivos = { agenda: null, actualidad: null };
    pendientes = { agenda: false, actualidad: false };
    actualizarBarra();
    mostrarPantalla();
    mensaje("mensaje-entrar", aviso || "");
  }

  $("form-entrar").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var boton = ev.target.querySelector("button");
    boton.disabled = true;
    mensaje("mensaje-entrar", "Entrando…", true);
    pedir("POST", "/entrar", { usuario: $("usuario").value, contrasena: $("contrasena").value })
      .then(function (r) {
        sesion = r;
        localStorage.setItem(CLAVE_SESION, JSON.stringify(r));
        $("contrasena").value = "";
        mensaje("mensaje-entrar", "");
        mostrarPantalla();
      })
      .catch(function (e) { mensaje("mensaje-entrar", e.message); })
      .then(function () { boton.disabled = false; });
  });

  $("salir").addEventListener("click", function () {
    if (hayPendientes() && !confirm("Hay cambios sin guardar. ¿Salir igualmente?")) return;
    cerrarSesion();
  });

  // ---------- pestañas ----------

  document.querySelectorAll("[data-pestana]").forEach(function (b) {
    b.addEventListener("click", function () { abrirPestana(b.dataset.pestana); });
  });

  function abrirPestana(nombre) {
    pestana = nombre;
    document.querySelectorAll("[data-pestana]").forEach(function (b) {
      if (b.dataset.pestana === nombre) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    ["agenda", "actualidad", "contrasena", "editoras"].forEach(function (p) {
      $("panel-" + p).hidden = p !== nombre;
    });
    if ((nombre === "agenda" || nombre === "actualidad") && !archivos[nombre]) cargar(nombre);
    if (nombre === "editoras") cargarEditoras();
    actualizarBarra();
  }

  // ---------- cargar y pintar ----------

  function estado(nombre, html) {
    $("estado-" + nombre).innerHTML = html;
  }

  function cargar(nombre) {
    $("contenido-" + nombre).hidden = true;
    estado(nombre, '<p class="cargando">Cargando…</p>');
    pedir("GET", "/datos/" + nombre).then(function (r) {
      archivos[nombre] = r;
      originales[nombre] = JSON.stringify(r.contenido);
      pendientes[nombre] = false;
      estado(nombre, recienGuardado[nombre] ?
        '<p class="aviso-bien">Guardado. La web se actualiza sola en unos 2 minutos.</p>' : "");
      recienGuardado[nombre] = false;
      pintar(nombre);
      $("contenido-" + nombre).hidden = false;
      actualizarBarra();
    }).catch(function (e) {
      estado(nombre, '<div class="aviso-error"><p></p><button type="button" class="boton-secundario">Volver a intentarlo</button></div>');
      $("estado-" + nombre).querySelector("p").textContent = e.message;
      $("estado-" + nombre).querySelector("button").addEventListener("click", function () { cargar(nombre); });
    });
  }

  function fechaLegible(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? m[3] + "/" + m[2] + "/" + m[1] : "Sin fecha";
  }

  // Asocia cada etiqueta con su campo (para lectores de pantalla y para
  // poder pulsar en la etiqueta)
  function enlazarEtiquetas(nodo) {
    nodo.querySelectorAll("label").forEach(function (label) {
      var campo = label.nextElementSibling;
      if (campo && /INPUT|TEXTAREA|SELECT/.test(campo.tagName)) {
        campo.id = "campo-" + (++contador);
        label.htmlFor = campo.id;
      }
    });
  }

  function rellenar(nodo, datos) {
    nodo.querySelectorAll("[data-campo]").forEach(function (campo) {
      campo.value = datos[campo.dataset.campo] || "";
    });
  }

  function resumen(nodo, datos, tipo) {
    nodo.querySelector(".ficha-fecha").textContent = tipo === "repetida" ? (datos.cuando || "Sin fecha") : fechaLegible(datos.fecha);
    nodo.querySelector(".ficha-titulo").textContent = datos.titulo || "Sin título";
  }

  function crearFicha(tipo, datos, lista, abierta) {
    var nodo = $("plantilla-" + tipo).content.firstElementChild.cloneNode(true);
    enlazarEtiquetas(nodo);
    rellenar(nodo, datos);
    resumen(nodo, datos, tipo);
    if (abierta) nodo.open = true;

    nodo.querySelector(".ficha-campos").addEventListener("input", function (ev) {
      var campo = ev.target;
      if (!campo.dataset.campo || campo.closest(".fuente")) return;
      if (campo.value.trim()) datos[campo.dataset.campo] = campo.value;
      else delete datos[campo.dataset.campo];
      resumen(nodo, datos, tipo);
      marcar();
    });
    nodo.querySelector(".boton-borrar").addEventListener("click", function () {
      var nombre = datos.titulo ? "«" + datos.titulo + "»" : "esta ficha";
      if (!confirm("¿Quitar " + nombre + "? Se quitará de la web al guardar.")) return;
      lista.splice(lista.indexOf(datos), 1);
      nodo.remove();
      pintarVacios();
      marcar();
    });

    if (tipo === "noticia") {
      datos.fuentes = datos.fuentes || [];
      var contenedor = nodo.querySelector(".lista-fuentes");
      datos.fuentes.forEach(function (f) { contenedor.appendChild(crearFuente(f, datos.fuentes)); });
      nodo.querySelector(".nueva-fuente").addEventListener("click", function () {
        var f = {};
        datos.fuentes.push(f);
        var fila = crearFuente(f, datos.fuentes);
        contenedor.appendChild(fila);
        fila.querySelector("input").focus();
        marcar();
      });
    }
    return nodo;
  }

  function crearFuente(f, lista) {
    var fila = $("plantilla-fuente").content.firstElementChild.cloneNode(true);
    enlazarEtiquetas(fila);
    fila.querySelectorAll("[data-campo]").forEach(function (campo) {
      campo.value = f[campo.dataset.campo] || "";
      campo.addEventListener("input", function () {
        f[campo.dataset.campo] = campo.value;
        marcar();
      });
    });
    fila.querySelector(".quitar-fuente").addEventListener("click", function () {
      lista.splice(lista.indexOf(f), 1);
      fila.remove();
      marcar();
    });
    return fila;
  }

  var LISTAS = {
    agenda: [["citas", "lista-citas", "cita", "Todavía no hay citas con fecha."],
             ["repetidas", "lista-repetidas", "repetida", "No hay citas que se repitan."]],
    actualidad: [["noticias", "lista-noticias", "noticia", "Todavía no hay noticias."]],
  };

  function pintar(nombre) {
    var contenido = archivos[nombre].contenido;
    LISTAS[nombre].forEach(function (def) {
      var lista = contenido[def[0]] = contenido[def[0]] || [];
      var cont = $(def[1]);
      cont.innerHTML = "";
      // Las citas, de la más reciente a la más antigua: las próximas arriba
      var orden = lista.slice();
      if (def[0] === "citas") orden.sort(function (a, b) { return (b.fecha || "").localeCompare(a.fecha || ""); });
      orden.forEach(function (d) { cont.appendChild(crearFicha(def[2], d, lista, false)); });
    });
    pintarVacios();
  }

  function pintarVacios() {
    ["agenda", "actualidad"].forEach(function (nombre) {
      if (!archivos[nombre]) return;
      LISTAS[nombre].forEach(function (def) {
        var cont = $(def[1]);
        var vacio = cont.querySelector(".vacio");
        var hay = cont.querySelector(".ficha");
        if (!hay && !vacio) {
          var p = document.createElement("p");
          p.className = "vacio";
          p.textContent = def[3];
          cont.appendChild(p);
        } else if (hay && vacio) {
          vacio.remove();
        }
      });
    });
  }

  function anadir(nombre, clave, idLista, tipo, inicial) {
    var lista = archivos[nombre].contenido[clave];
    var datos = inicial;
    lista.push(datos);
    var nodo = crearFicha(tipo, datos, lista, true);
    var cont = $(idLista);
    cont.insertBefore(nodo, cont.firstChild);
    pintarVacios();
    nodo.querySelector("input").focus();
    marcar();
  }

  function hoy() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  $("nueva-cita").addEventListener("click", function () { anadir("agenda", "citas", "lista-citas", "cita", {}); });
  $("nueva-repetida").addEventListener("click", function () { anadir("agenda", "repetidas", "lista-repetidas", "repetida", {}); });
  $("nueva-noticia").addEventListener("click", function () { anadir("actualidad", "noticias", "lista-noticias", "noticia", { fecha: hoy() }); });

  // ---------- guardar ----------

  function hayPendientes() { return pendientes.agenda || pendientes.actualidad; }

  function marcar() {
    pendientes[pestana] = true;
    if ($("estado-" + pestana).querySelector(".aviso-bien")) estado(pestana, "");
    actualizarBarra("Hay cambios sin guardar.");
  }

  function actualizarBarra(texto) {
    var visible = (pestana === "agenda" || pestana === "actualidad") && pendientes[pestana];
    $("barra-guardar").hidden = !visible;
    document.body.classList.toggle("con-barra", visible);
    if (texto) $("texto-guardar").textContent = texto;
  }

  $("guardar").addEventListener("click", function () {
    var nombre = pestana;
    var boton = $("guardar");
    boton.disabled = true;
    actualizarBarra("Guardando…");
    pedir("PUT", "/datos/" + nombre, { contenido: archivos[nombre].contenido, sha: archivos[nombre].sha })
      .then(function (r) {
        archivos[nombre].sha = r.sha;
        originales[nombre] = JSON.stringify(archivos[nombre].contenido);
        pendientes[nombre] = false;
        actualizarBarra();
        // Se vuelve a cargar para ver el archivo tal como ha quedado
        recienGuardado[nombre] = true;
        archivos[nombre] = null;
        cargar(nombre);
      })
      .catch(function (e) {
        var texto = e.message + (e.errores.length ? " " + e.errores.join(" ") : "");
        actualizarBarra(texto);
      })
      .then(function () { boton.disabled = false; });
  });

  $("descartar").addEventListener("click", function () {
    if (!confirm("¿Deshacer todos los cambios sin guardar?")) return;
    var nombre = pestana;
    archivos[nombre].contenido = JSON.parse(originales[nombre]);
    pendientes[nombre] = false;
    pintar(nombre);
    actualizarBarra();
  });

  window.addEventListener("beforeunload", function (ev) {
    if (hayPendientes()) { ev.preventDefault(); ev.returnValue = ""; }
  });

  // ---------- mi contraseña ----------

  $("form-contrasena").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if ($("nueva").value !== $("repetir").value) {
      mensaje("mensaje-contrasena", "Las dos contraseñas nuevas no coinciden.");
      return;
    }
    mensaje("mensaje-contrasena", "Cambiando…", true);
    pedir("POST", "/contrasena", { actual: $("actual").value, nueva: $("nueva").value })
      .then(function () {
        ev.target.reset();
        mensaje("mensaje-contrasena", "Contraseña cambiada.", true);
      })
      .catch(function (e) { mensaje("mensaje-contrasena", e.message); });
  });

  // ---------- editoras ----------

  function cargarEditoras() {
    estado("editoras", '<p class="cargando">Cargando…</p>');
    pedir("GET", "/usuarios").then(function (r) {
      estado("editoras", "");
      var ul = $("lista-editoras");
      ul.innerHTML = "";
      r.usuarios.forEach(function (u) {
        var li = document.createElement("li");
        var nombre = document.createElement("span");
        nombre.innerHTML = "<strong></strong> <span class=\"nota\"></span>";
        nombre.querySelector("strong").textContent = u.usuario;
        nombre.querySelector(".nota").textContent = u.rol === "admin" ? "administradora" : "editora";
        li.appendChild(nombre);
        if (u.usuario !== sesion.usuario) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "boton-texto";
          b.textContent = "Borrar";
          b.setAttribute("aria-label", "Borrar el usuario " + u.usuario);
          b.addEventListener("click", function () {
            if (!confirm("¿Borrar el usuario " + u.usuario + "? No podrá volver a entrar.")) return;
            pedir("DELETE", "/usuarios/" + encodeURIComponent(u.usuario)).then(cargarEditoras)
              .catch(function (e) { estado("editoras", ""); mensaje("mensaje-editora", e.message); });
          });
          li.appendChild(b);
        }
        ul.appendChild(li);
      });
    }).catch(function (e) {
      estado("editoras", '<p class="aviso-error"></p>');
      $("estado-editoras").querySelector("p").textContent = e.message;
    });
  }

  $("form-editora").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var usuario = $("nueva-usuaria").value.trim().toLowerCase();
    mensaje("mensaje-editora", "Creando…", true);
    pedir("POST", "/usuarios", { usuario: usuario, contrasena: $("nueva-clave").value, rol: $("nuevo-rol").value })
      .then(function () {
        ev.target.reset();
        mensaje("mensaje-editora", "Usuario " + usuario + " creado. Pásale el usuario y la contraseña, y la dirección del editor.", true);
        cargarEditoras();
      })
      .catch(function (e) { mensaje("mensaje-editora", e.message); });
  });

  mostrarPantalla();
})();
