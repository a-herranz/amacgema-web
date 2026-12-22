// Editor de la Agenda, Actualidad y las fotos de Manualidades. Ver admin/index.html y EDITOR.md.
(function () {
  "use strict";

  var SERVIDOR = document.querySelector('meta[name="servidor-editor"]').content.replace(/\/$/, "");
  var CLAVE_SESION = "editor-amacgema";
  var $ = function (id) { return document.getElementById(id); };

  var sesion = null;
  try { sesion = JSON.parse(localStorage.getItem(CLAVE_SESION)); } catch (e) { sesion = null; }

  // Datos cargados de cada archivo: {contenido, sha}. "original" para deshacer.
  // Profesionales de la asociación: su ficha y las páginas de salud de su especialidad
  var PROFESIONALES = ["trabajo-social", "psicooncologia", "fisioterapia", "ginecologia", "nutricion", "oncologia"];
  var NOMBRE_ROL = { admin: "administradora", manualidades: "manualidades", medica: "revisión médica",
    "trabajo-social": "trabajo social", psicooncologia: "psicooncología", fisioterapia: "fisioterapia", ginecologia: "ginecología", nutricion: "nutrición", oncologia: "oncología" };
  var DATOS = ["agenda", "actualidad", "regalos", "preguntas"];
  var archivos = { agenda: null, actualidad: null, regalos: null, preguntas: null };
  var originales = { agenda: null, actualidad: null, regalos: null, preguntas: null };
  var pendientes = { agenda: false, actualidad: false, regalos: false, preguntas: false };
  var pestana = "agenda";
  var contador = 0;
  var recienGuardado = { agenda: false, actualidad: false, regalos: false, preguntas: false };

  // Pestañas que ve cada rol. Las voluntarias de manualidades solo suben
  // las fotos de los detalles (Regalos solidarios).
  function pestanasDelRol() {
    if (sesion.rol === "manualidades") return ["regalos", "contrasena"];
    if (sesion.rol === "medica") return ["preguntas", "paginas", "contrasena"];
    if (PROFESIONALES.indexOf(sesion.rol) >= 0) return ["paginas", "contrasena"];
    var p = ["agenda", "actualidad", "regalos"];
    if (sesion.rol === "admin") p.push("preguntas", "paginas");
    p.push("contrasena");
    if (sesion.rol === "admin") p.push("visitas", "editoras");
    return p;
  }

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
    $("menu-editor").hidden = !dentro;
    $("boton-menu").hidden = !dentro;
    cerrarMenu();
    if (dentro) {
      $("quien").textContent = sesion.usuario;
      var permitidas = pestanasDelRol();
      document.querySelectorAll("[data-pestana]").forEach(function (b) {
        b.parentNode.hidden = permitidas.indexOf(b.dataset.pestana) < 0;
      });
      if (permitidas.indexOf(pestana) < 0) pestana = permitidas[0];
      abrirPestana(pestana);
    } else {
      $("usuario").focus();
    }
  }

  function cerrarSesion(aviso) {
    sesion = null;
    localStorage.removeItem(CLAVE_SESION);
    archivos = { agenda: null, actualidad: null, regalos: null, preguntas: null };
    pendientes = { agenda: false, actualidad: false, regalos: false, preguntas: false };
    pestana = "agenda";
    listaPaginas = null;
    pagina = null;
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

  // ---------- menú (hamburguesa en móvil, como en la web) ----------

  function cerrarMenu() {
    $("menu-editor").classList.remove("menu-abierto");
    $("boton-menu").setAttribute("aria-expanded", "false");
    $("boton-menu").querySelector(".sr-only").textContent = "Abrir menú";
  }

  $("boton-menu").addEventListener("click", function () {
    var abrir = !$("menu-editor").classList.contains("menu-abierto");
    if (!abrir) { cerrarMenu(); return; }
    $("menu-editor").classList.add("menu-abierto");
    $("boton-menu").setAttribute("aria-expanded", "true");
    $("boton-menu").querySelector(".sr-only").textContent = "Cerrar menú";
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && $("menu-editor").classList.contains("menu-abierto")) {
      cerrarMenu();
      $("boton-menu").focus();
    }
  });

  // ---------- pestañas ----------

  document.querySelectorAll("[data-pestana]").forEach(function (b) {
    b.addEventListener("click", function () { cerrarMenu(); abrirPestana(b.dataset.pestana); });
  });

  function abrirPestana(nombre) {
    pestana = nombre;
    document.querySelectorAll("[data-pestana]").forEach(function (b) {
      if (b.dataset.pestana === nombre) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    ["agenda", "actualidad", "regalos", "preguntas", "paginas", "contrasena", "visitas", "editoras"].forEach(function (p) {
      $("panel-" + p).hidden = p !== nombre;
    });
    if (DATOS.indexOf(nombre) >= 0 && !archivos[nombre]) cargar(nombre);
    if (nombre === "editoras") cargarEditoras();
    if (nombre === "visitas") cargarVisitas();
    if (nombre === "paginas" && !listaPaginas) cargarListaPaginas();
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
      pintarSugerencias();
      if (!redes && nombre === "actualidad") cargarRedes();
      // Las sugerencias de crónica necesitan las dos listas
      if (!archivos.actualidad && nombre === "agenda") cargarEnSilencio("actualidad");
      if (!archivos.agenda && nombre === "actualidad") cargarEnSilencio("agenda");
    }).catch(function (e) {
      estado(nombre, '<div class="aviso-error"><p></p><button type="button" class="boton-secundario">Volver a intentarlo</button></div>');
      $("estado-" + nombre).querySelector("p").textContent = e.message;
      $("estado-" + nombre).querySelector("button").addEventListener("click", function () { cargar(nombre); });
    });
  }

  // Carga un archivo sin pintarlo (para las sugerencias); se pinta al abrir su pestaña
  function cargarEnSilencio(nombre) {
    pedir("GET", "/datos/" + nombre).then(function (r) {
      if (archivos[nombre]) return;
      archivos[nombre] = r;
      originales[nombre] = JSON.stringify(r.contenido);
      pintar(nombre);
      $("contenido-" + nombre).hidden = false;
      pintarSugerencias();
      if (!redes && nombre === "actualidad") cargarRedes();
    }).catch(function () {});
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
    nodo._datos = datos;  // el calendario encuentra así la ficha de cada cita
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
      pintarSugerencias();
    });

    if (tipo === "cita" || tipo === "noticia") prepararFotos(nodo, datos);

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

  // ---------- fotos ----------
  // Se reducen en el navegador (lado mayor 2000 px, JPEG) y se suben al
  // momento; entran en la web al guardar la ficha.
  var LADO_MAXIMO = 2000;

  function reducir(archivo) {
    return createImageBitmap(archivo).then(function (imagen) {
      var escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
      var lienzo = document.createElement("canvas");
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      return lienzo.toDataURL("image/jpeg", 0.85);
    });
  }

  function subirFoto(dataUrl) {
    return fetch(SERVIDOR + "/fotos", {
      method: "POST",
      headers: { Authorization: "Bearer " + sesion.token, "Content-Type": "text/plain" },
      body: dataUrl.split(",")[1],
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (c) {
        if (!r.ok) throw new Error(c.error || "No se ha podido subir (" + r.status + ").");
        return c.nueva;
      });
    });
  }

  function vistaPublicada(archivo) {
    return "/img/galeria/" + archivo.replace(/\.[a-z]+$/i, "") + "-mini.webp";
  }

  function prepararFotos(nodo, datos) {
    var caja = nodo.querySelector(".fotos");
    var max = parseInt(caja.dataset.max, 10);
    var lista = caja.querySelector(".lista-fotos");
    var elegir = caja.querySelector(".elegir-fotos");
    // Manualidades: cada foto es un detalle, con su texto y su tipo, y las
    // nuevas van arriba (sin fecha)
    var detalles = caja.hasAttribute("data-detalles");
    var conCategoria = caja.hasAttribute("data-con-categoria");
    datos.fotos = datos.fotos || [];

    function actualizarBoton() {
      caja.querySelector(".boton-archivo").hidden = datos.fotos.length >= max;
    }

    function pintarFoto(f, vista, nueva) {
      var fila = $("plantilla-foto").content.firstElementChild.cloneNode(true);
      enlazarEtiquetas(fila);
      var img = fila.querySelector("img");
      vista = vista || f._vista;
      if (vista || f.archivo) img.src = vista || vistaPublicada(f.archivo);
      // Una foto recién guardada aún no tiene miniatura en la web
      img.addEventListener("error", function () { img.replaceWith(Object.assign(document.createElement("span"), { className: "foto-vista sin-vista", textContent: "Foto" })); });
      var campo = fila.querySelector("[data-foto=texto]");
      campo.value = f.texto || "";
      campo.addEventListener("input", function () { f.texto = campo.value; marcar(); });
      if (conCategoria) {
        var bloqueCat = fila.querySelector(".foto-categoria");
        bloqueCat.hidden = false;
        var sel = bloqueCat.querySelector("select");
        sel._foto = f;
        opcionesTipo(sel, datos.categorias || []);
        sel.addEventListener("change", function () {
          if (sel.value) f.categoria = sel.value; else delete f.categoria;
          actualizarRecuentos(datos);
          marcar();
        });
      }
      if (detalles) fila.querySelector(".foto-texto-etiqueta").textContent = caja.dataset.etiqueta;
      fila.querySelector(".quitar-foto").addEventListener("click", function () {
        datos.fotos.splice(datos.fotos.indexOf(f), 1);
        fila.remove();
        actualizarBoton();
        if (conCategoria) actualizarRecuentos(datos);
        marcar();
      });
      if (detalles && nueva) lista.insertBefore(fila, lista.firstChild);
      else lista.appendChild(fila);
      return fila;
    }

    datos.fotos.forEach(function (f) { pintarFoto(f); });
    actualizarBoton();

    elegir.addEventListener("change", function () {
      var archivosElegidos = Array.prototype.slice.call(elegir.files, 0, max - datos.fotos.length);
      elegir.value = "";
      archivosElegidos.forEach(function (archivo) {
        var f = { texto: "" };
        if (detalles) datos.fotos.unshift(f); else datos.fotos.push(f);
        actualizarBoton();
        var fila = pintarFoto(f, "", true);
        var aviso = fila.querySelector(".foto-estado");
        aviso.textContent = "Preparando la foto…";
        reducir(archivo).then(function (dataUrl) {
          fila.querySelector("img").src = dataUrl;
          aviso.textContent = "Subiendo…";
          return subirFoto(dataUrl);
        }).then(function (sha) {
          f.nueva = sha;
          aviso.textContent = conCategoria ? "Subida. Elige el tipo, cuenta qué es y guarda." : "Subida. Describe la foto y guarda.";
          fila.querySelector("[data-foto=texto]").focus();
          marcar();
        }).catch(function (e) {
          aviso.textContent = "No se ha podido subir: " + e.message + " Quítala y prueba otra vez.";
          aviso.classList.add("error");
        });
      });
    });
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
    if (nombre === "regalos") { pintarRegalos(contenido); return; }
    if (nombre === "preguntas") { pintarPreguntas(contenido); return; }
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
    if (nombre === "agenda") pintarCalendario();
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

  // ---------- calendario de la Agenda ----------
  // Cuadrícula del mes para ver qué días tienen cita y añadir una en un día
  // concreto. Solo muestra las citas con fecha; las que se repiten no tienen
  // un día fijo.
  var MESES_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  var calMes = null;   // {a: año, m: mes 0-11}
  var calDia = "";     // día elegido, AAAA-MM-DD

  function isoDia(a, m, d) {
    return a + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  }

  function diaLargo(iso) {
    var p = iso.split("-");
    return parseInt(p[2], 10) + " de " + MESES_ES[parseInt(p[1], 10) - 1] + " de " + p[0];
  }

  function abrirFichaDe(cita) {
    var fichas = $("lista-citas").querySelectorAll("details.ficha");
    for (var i = 0; i < fichas.length; i++) {
      if (fichas[i]._datos === cita) {
        fichas[i].open = true;
        fichas[i].scrollIntoView({ block: "start" });
        fichas[i].querySelector("summary").focus();
        return;
      }
    }
  }

  function pintarCalendario(enfocar) {
    if (!archivos.agenda) return;
    var citas = archivos.agenda.contenido.citas || [];
    var hoyIso = hoy();
    if (!calMes) {
      var h = hoyIso.split("-");
      calMes = { a: parseInt(h[0], 10), m: parseInt(h[1], 10) - 1 };
    }
    var porDia = {};
    citas.forEach(function (c) {
      if (c.fecha) (porDia[c.fecha] = porDia[c.fecha] || []).push(c);
    });
    $("mes-titulo").textContent = MESES_ES[calMes.m].charAt(0).toUpperCase() + MESES_ES[calMes.m].slice(1) + " de " + calMes.a;

    var antes = (new Date(calMes.a, calMes.m, 1).getDay() + 6) % 7;  // la semana empieza en lunes
    var dias = new Date(calMes.a, calMes.m + 1, 0).getDate();
    var cuerpo = $("calendario-cuerpo");
    cuerpo.innerHTML = "";
    var fila;
    var botonElegido = null;
    for (var i = 0; i < antes + dias; i++) {
      if (i % 7 === 0) { fila = document.createElement("tr"); cuerpo.appendChild(fila); }
      var celda = document.createElement("td");
      fila.appendChild(celda);
      if (i < antes) continue;
      var d = i - antes + 1;
      var iso = isoDia(calMes.a, calMes.m, d);
      var n = (porDia[iso] || []).length;
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = d;
      b.dataset.dia = iso;
      b.className = "dia" + (n ? " con-citas" : "");
      b.setAttribute("aria-label", diaLargo(iso) + (n ? ", " + n + (n === 1 ? " cita" : " citas") : ", sin citas"));
      b.setAttribute("aria-pressed", iso === calDia ? "true" : "false");
      if (iso === hoyIso) b.setAttribute("aria-current", "date");
      b.addEventListener("click", function () { calDia = this.dataset.dia; pintarCalendario(true); });
      celda.appendChild(b);
      if (iso === calDia) botonElegido = b;
    }

    // Detalle del día elegido: sus citas y el botón para añadir otra
    var detalle = $("calendario-dia");
    detalle.innerHTML = "";
    if (calDia) {
      var titulo = document.createElement("p");
      titulo.className = "calendario-dia-titulo";
      titulo.textContent = diaLargo(calDia);
      detalle.appendChild(titulo);
      var delDia = porDia[calDia] || [];
      if (!delDia.length) {
        var vacio = document.createElement("p");
        vacio.className = "vacio";
        vacio.textContent = "No hay citas este día.";
        detalle.appendChild(vacio);
      }
      var lista = document.createElement("ul");
      delDia.forEach(function (c) {
        var li = document.createElement("li");
        var ver = document.createElement("button");
        ver.type = "button";
        ver.className = "boton-texto";
        ver.textContent = (c.titulo || "Cita sin título") + (c.hora ? " (" + c.hora + ")" : "");
        ver.addEventListener("click", function () { abrirFichaDe(c); });
        li.appendChild(ver);
        lista.appendChild(li);
      });
      detalle.appendChild(lista);
      var nueva = document.createElement("button");
      nueva.type = "button";
      nueva.className = "boton-secundario";
      nueva.textContent = "Añadir cita el " + diaLargo(calDia);
      nueva.addEventListener("click", function () {
        anadir("agenda", "citas", "lista-citas", "cita", { fecha: calDia });
      });
      detalle.appendChild(nueva);
    }
    if (enfocar && botonElegido) botonElegido.focus();
  }

  function moverMes(delta) {
    var f = new Date(calMes.a, calMes.m + delta, 1);
    calMes = { a: f.getFullYear(), m: f.getMonth() };
    pintarCalendario();
  }
  $("mes-anterior").addEventListener("click", function () { moverMes(-1); });
  $("mes-siguiente").addEventListener("click", function () { moverMes(1); });
  $("mes-hoy").addEventListener("click", function () {
    calMes = null;
    calDia = hoy();
    pintarCalendario(true);
  });

  // ---------- textos médicos (Preguntas frecuentes) ----------
  // datos/preguntas-frecuentes.json: secciones con sus preguntas. La
  // revisora médica solo ve y cambia las secciones médicas; el servidor lo
  // vuelve a comprobar. La revisión («Revisado por…») la escribe el servidor.
  function textoRevision(revision) {
    var partes = (revision || "").split("·");
    var cuando = (partes[1] || "").trim();
    return partes[0].trim() + (cuando ? ", el " + fechaLegible(cuando) : "");
  }

  function pintarPreguntas(contenido) {
    var cont = $("lista-preguntas");
    cont.innerHTML = "";
    contenido.secciones = contenido.secciones || [];
    contenido.secciones.forEach(function (sec) {
      sec.preguntas = sec.preguntas || [];
      if (sesion.rol === "medica" && !sec.medica) return;
      var grupo = document.createElement("div");
      grupo.className = "grupo";
      var cab = document.createElement("div");
      cab.className = "grupo-cabecera";
      var h = document.createElement("input");
      h.className = "grupo-titulo";
      h.value = sec.titulo;
      h.setAttribute("aria-label", "Título de la sección");
      h.placeholder = "Título de la sección";
      h.addEventListener("input", function () { sec.titulo = h.value; marcar(); });
      cab.appendChild(h);
      var nueva = document.createElement("button");
      nueva.type = "button";
      nueva.className = "boton-secundario";
      nueva.textContent = "Añadir pregunta";
      cab.appendChild(nueva);
      var quitarSec = document.createElement("button");
      quitarSec.type = "button";
      quitarSec.className = "boton-texto";
      quitarSec.textContent = "Quitar sección";
      quitarSec.addEventListener("click", function () {
        if (!confirm("¿Quitar la sección «" + (sec.titulo || "sin título") + "» con sus " + sec.preguntas.length + " preguntas? Se quitará de la web al guardar.")) return;
        contenido.secciones.splice(contenido.secciones.indexOf(sec), 1);
        marcar();
        pintarPreguntas(contenido);
      });
      cab.appendChild(quitarSec);
      grupo.appendChild(cab);
      if (sec.medica) {
        var estadoRev = document.createElement("p");
        estadoRev.className = "ayuda revision-estado";
        estadoRev.append(insignia(!!sec.revision), sec.revision
          ? " Sección médica, por " + textoRevision(sec.revision) + "."
          : " Sección médica: nadie la ha revisado todavía.");
        grupo.appendChild(estadoRev);
      }
      var lista = document.createElement("div");
      sec.preguntas.forEach(function (q) { lista.appendChild(fichaPregunta(q, sec, false)); });
      grupo.appendChild(lista);
      nueva.addEventListener("click", function () {
        var q = { pregunta: "", respuesta: "" };
        sec.preguntas.push(q);
        var ficha = fichaPregunta(q, sec, true);
        lista.appendChild(ficha);
        ficha.querySelector("input").focus();
        marcar();
      });
      cont.appendChild(grupo);
    });
    var anadir = document.createElement("button");
    anadir.type = "button";
    anadir.className = "boton-secundario";
    anadir.textContent = "Añadir sección";
    anadir.addEventListener("click", function () {
      var nueva = { titulo: "", preguntas: [{ pregunta: "", respuesta: "" }] };
      // Una sección de una administradora es médica solo si ella lo dice; la de la revisora, siempre
      if (sesion.rol === "medica" || confirm("¿La sección es médica (la revisa la profesional)? Aceptar: sí. Cancelar: no, es una sección normal.")) nueva.medica = true;
      contenido.secciones.push(nueva);
      marcar();
      pintarPreguntas(contenido);
      var campos = cont.querySelectorAll(".grupo-titulo");
      campos[campos.length - 1].focus();
    });
    cont.appendChild(anadir);
    actualizarRevisar();
  }

  function fichaPregunta(q, sec, abierta) {
    var nodo = $("plantilla-pregunta").content.firstElementChild.cloneNode(true);
    enlazarEtiquetas(nodo);
    var titulo = nodo.querySelector(".ficha-titulo");
    titulo.textContent = q.pregunta || "Pregunta nueva";
    nodo.querySelectorAll("[data-campo]").forEach(function (campo) {
      campo.value = q[campo.dataset.campo] || "";
      campo.addEventListener("input", function () {
        q[campo.dataset.campo] = campo.value;
        titulo.textContent = q.pregunta || "Pregunta nueva";
        marcar();
      });
    });
    nodo.querySelector(".boton-borrar").addEventListener("click", function () {
      if (!confirm("¿Quitar la pregunta «" + (q.pregunta || "sin escribir") + "»? Se quitará de la web al guardar.")) return;
      sec.preguntas.splice(sec.preguntas.indexOf(q), 1);
      nodo.remove();
      marcar();
    });
    if (abierta) nodo.open = true;
    return nodo;
  }

  // Bloque «Marcar como revisada»: solo para la revisora médica
  function actualizarRevisar() {
    var bloque = $("bloque-revisar");
    bloque.hidden = sesion.rol !== "medica";
    if (bloque.hidden || !archivos.preguntas) return;
    var medicas = archivos.preguntas.contenido.secciones.filter(function (x) { return x.medica; });
    var revisada = medicas.length && medicas.every(function (x) { return x.revision; });
    $("texto-revisar").textContent = revisada
      ? "Revisada por " + textoRevision(medicas[0].revision) + ". Si cambias una respuesta, la revisión se borra hasta que la marques otra vez."
      : "Cuando des por buenas las respuestas, márcalas como revisadas: la web mostrará «Revisado por " +
        sesion.nombre + ", " + sesion.cargo + "» con la fecha de hoy.";
  }

  $("marcar-revisada").addEventListener("click", function () {
    if (!confirm("La web mostrará «Revisado por " + sesion.nombre + ", " + sesion.cargo + "» con la fecha de hoy. ¿Publicar la revisión?")) return;
    guardarDatos("preguntas", true);
  });

  // ---------- manualidades ----------
  // Las fotos de los detalles de la página Regalos solidarios
  // (datos/regalos.json). El panel entero hace de «ficha».
  function pintarRegalos(contenido) {
    var vieja = $("fotos-regalos");
    var caja = vieja.cloneNode(true);  // sin los eventos de la vez anterior
    caja.querySelector(".lista-fotos").innerHTML = "";
    vieja.replaceWith(caja);
    contenido.categorias = contenido.categorias || [];
    pintarTipos(contenido);
    prepararFotos($("contenido-regalos"), contenido);
  }

  // Desplegable «Tipo de detalle» de una foto, con los tipos que haya ahora
  function opcionesTipo(sel, categorias) {
    var f = sel._foto;
    sel.innerHTML = "";
    sel.appendChild(new Option("Elige el tipo…", ""));
    categorias.forEach(function (c) { sel.appendChild(new Option(c.titulo || "(tipo sin nombre)", c.clave)); });
    sel.value = f.categoria || "";
  }

  function refrescarDesplegables(contenido) {
    document.querySelectorAll("#fotos-regalos [data-foto=categoria]").forEach(function (sel) {
      opcionesTipo(sel, contenido.categorias);
    });
  }

  function claveNueva(titulo, categorias, propia) {
    var base = (titulo || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "tipo";
    var clave = base, n = 2;
    while (categorias.some(function (c) { return c !== propia && c.clave === clave; })) clave = base + "-" + n++;
    return clave;
  }

  // Tipos de detalle: título y texto que salen en la página, en este orden.
  // Un tipo nuevo toma su clave del título hasta que se guarda; después la
  // conserva aunque se cambie el título, para no descolgar sus fotos.
  function pintarTipos(contenido) {
    var lista = $("lista-tipos");
    lista.innerHTML = "";
    var cats = contenido.categorias;
    cats.forEach(function (c, i) {
      var fila = $("plantilla-tipo").content.firstElementChild.cloneNode(true);
      enlazarEtiquetas(fila);
      var titulo = fila.querySelector("[data-tipo=titulo]");
      var texto = fila.querySelector("[data-tipo=texto]");
      titulo.value = c.titulo || "";
      texto.value = c.texto || "";
      titulo.addEventListener("input", function () {
        c.titulo = titulo.value;
        if (c._nuevo) c.clave = claveNueva(c.titulo, cats, c);
        refrescarDesplegables(contenido);
        marcar();
      });
      texto.addEventListener("input", function () { c.texto = texto.value; marcar(); });
      var subir = fila.querySelector(".subir-tipo"), bajar = fila.querySelector(".bajar-tipo");
      subir.disabled = i === 0;
      bajar.disabled = i === cats.length - 1;
      function mover(d) {
        cats.splice(i, 1);
        cats.splice(i + d, 0, c);
        pintarTipos(contenido);
        refrescarDesplegables(contenido);
        marcar();
      }
      subir.addEventListener("click", function () { mover(-1); });
      bajar.addEventListener("click", function () { mover(1); });
      fila.querySelector(".quitar-tipo").addEventListener("click", function () {
        var usadas = (contenido.fotos || []).filter(function (f) { return f.categoria === c.clave; }).length;
        if (usadas) {
          alert("«" + (c.titulo || "Este tipo") + "» tiene " + usadas + (usadas === 1 ? " foto" : " fotos") +
            ". Pásalas antes a otro tipo o quítalas.");
          return;
        }
        if (!confirm("¿Quitar el tipo «" + (c.titulo || "sin nombre") + "»? Se quitará de la web al guardar.")) return;
        cats.splice(cats.indexOf(c), 1);
        pintarTipos(contenido);
        refrescarDesplegables(contenido);
        marcar();
      });
      lista.appendChild(fila);
    });
    actualizarRecuentos(contenido);
  }

  function actualizarRecuentos(contenido) {
    var filas = $("lista-tipos").querySelectorAll(".tipo-fotos");
    (contenido.categorias || []).forEach(function (c, i) {
      var n = (contenido.fotos || []).filter(function (f) { return f.categoria === c.clave; }).length;
      if (filas[i]) filas[i].textContent = n === 1 ? "1 foto" : n + " fotos";
    });
  }

  $("anadir-tipo").addEventListener("click", function () {
    var contenido = archivos.regalos && archivos.regalos.contenido;
    if (!contenido) return;
    var c = { clave: claveNueva("", contenido.categorias), titulo: "", texto: "", _nuevo: true };
    contenido.categorias.push(c);
    pintarTipos(contenido);
    refrescarDesplegables(contenido);
    marcar();
    var campos = $("lista-tipos").querySelectorAll("[data-tipo=titulo]");
    campos[campos.length - 1].focus();
  });

  // ---------- crónicas de citas pasadas ----------
  // En Actualidad se sugieren las citas de la Agenda de los últimos 6 meses
  // que ya han pasado y no tienen crónica. «No hace falta» las apunta en
  // actualidad.json (descartadas) para no volver a sugerirlas.
  function normal(t) { return (t || "").trim().toLowerCase(); }
  function claveCita(c) { return c.fecha + "|" + (c.titulo || "").trim(); }

  function citasSinCronica() {
    if (!archivos.agenda || !archivos.actualidad) return [];
    var act = archivos.actualidad.contenido;
    var noticias = act.noticias || [];
    var descartadas = act.descartadas || [];
    var hoyIso = hoy();
    var desde = new Date();
    desde.setMonth(desde.getMonth() - 6);
    var desdeIso = desde.toISOString().slice(0, 10);
    return (archivos.agenda.contenido.citas || []).filter(function (c) {
      if (!c.fecha || !c.titulo || c.fecha >= hoyIso || c.fecha < desdeIso) return false;
      var clave = claveCita(c);
      if (descartadas.indexOf(clave) >= 0) return false;
      return !noticias.some(function (n) {
        return n.cita === clave || (n.fecha === c.fecha && normal(n.titulo) === normal(c.titulo));
      });
    }).sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
  }

  function pintarSugerencias() {
    var pendientesCronica = citasSinCronica();
    var total = pendientesCronica.length + pintarRedes();
    var boton = document.querySelector('[data-pestana="actualidad"]');
    boton.textContent = total ? "Actualidad (" + total + ")" : "Actualidad";
    boton.setAttribute("aria-label", total ? "Actualidad: " + total + " sugerencias de noticias" : "Actualidad");
    var caja = $("sugerencias");
    caja.hidden = !archivos.actualidad || !pendientesCronica.length;
    var ul = $("lista-sugerencias");
    ul.innerHTML = "";
    pendientesCronica.forEach(function (c) {
      var li = document.createElement("li");
      var p = document.createElement("p");
      p.innerHTML = '<span class="ficha-fecha"></span> <strong></strong>';
      p.querySelector("span").textContent = fechaLegible(c.fecha);
      p.querySelector("strong").textContent = c.titulo;
      var escribir = document.createElement("button");
      escribir.type = "button";
      escribir.className = "boton-secundario";
      escribir.textContent = "Escribir la crónica";
      escribir.addEventListener("click", function () {
        var noticia = { fecha: c.fecha, titulo: c.titulo, cita: claveCita(c) };
        if (c.enlace) noticia.enlace = c.enlace;
        anadir("actualidad", "noticias", "lista-noticias", "noticia", noticia);
        var abierta = $("lista-noticias").querySelector("details[open] [data-campo=texto]");
        if (abierta) abierta.focus();
        pintarSugerencias();
      });
      var descartar = document.createElement("button");
      descartar.type = "button";
      descartar.className = "boton-texto";
      descartar.textContent = "No hace falta";
      descartar.setAttribute("aria-label", "No hace falta crónica de " + c.titulo);
      descartar.addEventListener("click", function () {
        var act = archivos.actualidad.contenido;
        act.descartadas = act.descartadas || [];
        act.descartadas.push(claveCita(c));
        marcar();
        pintarSugerencias();
      });
      li.appendChild(p);
      li.appendChild(escribir);
      li.appendChild(descartar);
      ul.appendChild(li);
    });
  }

  // ---------- sugerencias desde Instagram y Facebook ----------
  // El servidor lee las publicaciones (GET /redes). Se sugieren las que no
  // tienen noticia (campo «publicacion») ni se han descartado («red:<id>»).
  var redes = null;

  function cargarRedes() {
    pedir("GET", "/redes").then(function (r) {
      redes = r;
      pintarSugerencias();
    }).catch(function (e) {
      redes = { configurado: true, publicaciones: [], errores: [e.message] };
      pintarSugerencias();
    });
  }

  // Del texto de una publicación: sin etiquetas (#) al final, sin emojis
  function limpiarTexto(t) {
    return (t || "")
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
      .split("\n").map(function (l) { return l.trim(); })
      .filter(function (l) { return l && !/^([#@][\wáéíóúñü]+\s*)+$/i.test(l); })
      .join(" ")
      .replace(/(\s+#[\wáéíóúñü]+)+\s*$/i, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function tituloDe(texto) {
    // La primera frase; el punto final sobra en un título, «!» y «?» no
    var frase = texto.split(/(?<=[.!?])\s/)[0].replace(/\.$/, "");
    if (frase.length <= 90) return frase;
    var corte = frase.slice(0, 90);
    return corte.slice(0, corte.lastIndexOf(" ")) + "…";
  }

  function redesPendientes() {
    if (!redes || !archivos.actualidad) return [];
    var act = archivos.actualidad.contenido;
    var usadas = (act.noticias || []).map(function (n) { return n.publicacion; });
    var descartadas = act.descartadas || [];
    return (redes.publicaciones || []).filter(function (p) {
      return usadas.indexOf(p.id) < 0 && descartadas.indexOf("red:" + p.id) < 0;
    });
  }

  // Pinta la caja y devuelve cuántas hay
  function pintarRedes() {
    var caja = $("redes");
    if (!redes || !redes.configurado || !archivos.actualidad) { caja.hidden = true; return 0; }
    var lista = redesPendientes();
    var errores = redes.errores || [];
    $("redes-error").hidden = !errores.length;
    $("redes-error").textContent = errores.length ? "No se han podido leer todas las redes: " + errores.join(" ") : "";
    caja.hidden = !lista.length && !errores.length;
    var ul = $("lista-redes");
    ul.innerHTML = "";
    lista.forEach(function (p) {
      var li = document.createElement("li");
      li.className = "publicacion";
      if (p.imagenes[0]) {
        var img = document.createElement("img");
        img.src = p.imagenes[0];
        img.alt = "";
        img.width = 64;
        img.height = 64;
        img.loading = "lazy";
        li.appendChild(img);
      }
      var cuerpo = document.createElement("div");
      cuerpo.innerHTML = '<p class="publicacion-cabecera"><span class="ficha-fecha"></span> · <a target="_blank" rel="noopener noreferrer"></a></p><p class="publicacion-texto"></p><p class="foto-estado" aria-live="polite"></p>';
      cuerpo.querySelector(".ficha-fecha").textContent = fechaLegible(p.fecha);
      var enlace = cuerpo.querySelector("a");
      enlace.href = p.enlace;
      enlace.textContent = p.red + (p.imagenes.length ? " (" + p.imagenes.length + (p.imagenes.length === 1 ? " foto)" : " fotos)") : "");
      var resumenTexto = limpiarTexto(p.texto);
      cuerpo.querySelector(".publicacion-texto").textContent = resumenTexto.length > 220 ? resumenTexto.slice(0, 220) + "…" : resumenTexto;
      var botones = document.createElement("div");
      botones.className = "publicacion-botones";
      var crear = document.createElement("button");
      crear.type = "button";
      crear.className = "boton-secundario";
      crear.textContent = "Crear noticia";
      crear.addEventListener("click", function () { crearDesdeRed(p, crear, cuerpo.querySelector(".foto-estado")); });
      var descartar = document.createElement("button");
      descartar.type = "button";
      descartar.className = "boton-texto";
      descartar.textContent = "No hace falta";
      descartar.setAttribute("aria-label", "No hace falta noticia de la publicación del " + fechaLegible(p.fecha));
      descartar.addEventListener("click", function () {
        var act = archivos.actualidad.contenido;
        act.descartadas = act.descartadas || [];
        act.descartadas.push("red:" + p.id);
        marcar();
        pintarSugerencias();
      });
      botones.appendChild(crear);
      botones.appendChild(descartar);
      cuerpo.appendChild(botones);
      li.appendChild(cuerpo);
      ul.appendChild(li);
    });
    return lista.length;
  }

  function crearDesdeRed(p, boton, aviso) {
    boton.disabled = true;
    var texto = limpiarTexto(p.texto);
    var noticia = {
      fecha: p.fecha,
      titulo: tituloDe(texto),
      texto: texto,
      publicacion: p.id,
      fuentes: [{ medio: p.red + " de AMAC-GEMA", url: p.enlace }],
      fotos: [],
    };
    var imagenes = p.imagenes.slice(0, 8);
    var hechas = 0;
    // Las fotos, una a una: descargar (a través del servidor), reducir y subir
    var cadena = Promise.resolve();
    imagenes.forEach(function (urlImagen) {
      cadena = cadena.then(function () {
        aviso.textContent = "Copiando las fotos (" + (hechas + 1) + " de " + imagenes.length + ")…";
        return fetch(SERVIDOR + "/redes/imagen?url=" + encodeURIComponent(urlImagen), {
          headers: { Authorization: "Bearer " + sesion.token },
        }).then(function (r) {
          if (!r.ok) throw new Error("descarga " + r.status);
          return r.blob();
        }).then(reducir).then(function (dataUrl) {
          return subirFoto(dataUrl).then(function (sha) {
            noticia.fotos.push({ nueva: sha, texto: "", _vista: dataUrl });
            hechas++;
          });
        }).catch(function () { /* una foto que falla no impide crear la noticia */ });
      });
    });
    cadena.then(function () {
      aviso.textContent = "";
      boton.disabled = false;
      anadir("actualidad", "noticias", "lista-noticias", "noticia", noticia);
      var nueva = $("lista-noticias").querySelector("details[open]");
      if (nueva) nueva.scrollIntoView({ block: "start" });
      if (hechas < imagenes.length) {
        estado("actualidad", '<p class="aviso-error">No se han podido copiar ' + (imagenes.length - hechas) +
          " fotos. Puedes descargarlas de la publicación y añadirlas a mano.</p>");
      }
      pintarSugerencias();
    });
  }

  // ---------- guardar ----------

  function hayPendientes() { return pendientes.agenda || pendientes.actualidad || pendientes.regalos || cambiosPagina() > 0; }

  function marcar() {
    pendientes[pestana] = true;
    if ($("estado-" + pestana).querySelector(".aviso-bien")) estado(pestana, "");
    actualizarBarra("Hay cambios sin guardar.");
    pintarCalendario();
  }

  function actualizarBarra(texto) {
    var visible = DATOS.indexOf(pestana) >= 0 && pendientes[pestana];
    $("barra-guardar").hidden = !visible;
    document.body.classList.toggle("con-barra", visible);
    if (texto) $("texto-guardar").textContent = texto;
  }

  $("guardar").addEventListener("click", function () { guardarDatos(pestana, false); });

  // revisada: la revisora médica marca las secciones médicas como revisadas
  function guardarDatos(nombre, revisada) {
    var boton = $("guardar");
    boton.disabled = true;
    $("marcar-revisada").disabled = true;
    pendientes[nombre] = true;
    actualizarBarra("Guardando… (con fotos puede tardar unos segundos)");
    var contenido = JSON.parse(JSON.stringify(archivos[nombre].contenido, function (k, v) {
      return k.charAt(0) === "_" ? undefined : v;
    }));
    var cuerpo = { contenido: contenido, sha: archivos[nombre].sha };
    if (revisada) cuerpo.revisada = true;
    pedir("PUT", "/datos/" + nombre, cuerpo)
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
      .then(function () { boton.disabled = false; $("marcar-revisada").disabled = false; });
  }

  $("descartar").addEventListener("click", function () {
    if (!confirm("¿Deshacer todos los cambios sin guardar?")) return;
    var nombre = pestana;
    archivos[nombre].contenido = JSON.parse(originales[nombre]);
    pendientes[nombre] = false;
    pintar(nombre);
    actualizarBarra();
    pintarSugerencias();
  });

  window.addEventListener("beforeunload", function (ev) {
    if (hayPendientes()) { ev.preventDefault(); ev.returnValue = ""; }
  });


  // ---------- páginas médicas ----------
  // Los textos de las páginas de «Hablando de cáncer». El servidor lee el
  // HTML, da cada texto como un bloque y escribe de vuelta solo lo que
  // cambia (editor-servidor/paginas.js). Debajo de cada bloque se pueden
  // añadir textos nuevos (b.hijos) y los bloques se pueden quitar (b.quitado).
  var listaPaginas = null;
  var pagina = null;   // { ruta, sha, revision, bloques: [{i, etiqueta, texto, nuevo, permite, quitable, quitado, hijos}] }
  var NOMBRE_BLOQUE = { h2: "Título", h3: "Subtítulo", h4: "Subtítulo", p: "Párrafo", li: "Elemento de lista",
    summary: "Pregunta", dd: "Definición", dt: "Término", figcaption: "Pie de foto", td: "Celda", th: "Celda" };
  var NOMBRE_NUEVO = { p: "párrafo", li: "elemento de lista", h2: "título", h3: "subtítulo", pregunta: "pregunta desplegable" };

  function cambiosPagina() {
    if (!pagina) return 0;
    return pagina.bloques.reduce(function (n, b) {
      return n + (b.quitado ? 1 : b.nuevo !== b.texto ? 1 : 0) + b.hijos.length;
    }, 0);
  }

  function textoOpcion(r) {
    var o = document.createElement("option");
    o.value = r.valor;
    o.textContent = r.texto;
    return o;
  }

  // «Revisada» o «Pendiente de revisar», como etiqueta de color
  function insignia(revisada) {
    var s = document.createElement("span");
    s.className = "insignia " + (revisada ? "insignia-ok" : "insignia-pendiente");
    s.textContent = revisada ? "Revisada" : "Pendiente de revisar";
    return s;
  }

  // Primero se elige la categoría y luego la página. Las categorías salen de
  // la carpeta de cada página.
  var CATEGORIAS = [
    ["mama", "Cáncer de mama"],
    ["gine", "Cáncer ginecológico"],
    ["generales", "Aspectos generales"],
    ["vivir", "Vivir con el cáncer"],
    ["servicios", "Servicios de la asociación (fichas)"]
  ];

  function categoriaDe(ruta) {
    if (ruta.indexOf("que-hacemos/") === 0) return "servicios";
    if (ruta.indexOf("hablando-de-cancer/cancer-de-mama/") === 0) return "mama";
    if (ruta.indexOf("hablando-de-cancer/cancer-ginecologico/") === 0) return "gine";
    if (ruta.indexOf("hablando-de-cancer/aspectos-generales/") === 0) return "generales";
    return "vivir";
  }

  function textoCuentas(paginas) {
    var pend = paginas.filter(function (p) { return !p.ficha && !p.revision; }).length;
    var rev = paginas.filter(function (p) { return !p.ficha && p.revision; }).length;
    var partes = [];
    if (pend) partes.push(pend + (pend === 1 ? " pendiente de revisar" : " pendientes de revisar"));
    if (rev) partes.push(rev + (rev === 1 ? " revisada" : " revisadas"));
    return partes.join(" · ");
  }

  // Segundo desplegable: las páginas de la categoría, separadas en pendientes y revisadas
  function pintarSelectorPaginas() {
    var cat = $("sel-categoria");
    var elegida = cat.value;
    cat.innerHTML = '<option value="">Elige una categoría…</option>';
    CATEGORIAS.forEach(function (c) {
      var delaCat = listaPaginas.filter(function (p) { return categoriaDe(p.ruta) === c[0]; });
      if (!delaCat.length) return;
      var cuentas = c[0] === "servicios" ? delaCat.length + (delaCat.length === 1 ? " página" : " páginas") : textoCuentas(delaCat);
      cat.appendChild(textoOpcion({ valor: c[0], texto: c[1] + "  ·  " + cuentas }));
    });
    // Si solo hay una categoría, ya viene elegida
    if (cat.options.length === 2) elegida = cat.options[1].value;
    cat.value = elegida;
    pintarSubselector();
    $("recuento-paginas").textContent = textoCuentas(listaPaginas) ? "En total: " + textoCuentas(listaPaginas) : "";
  }

  function pintarSubselector() {
    var sel = $("sel-pagina");
    var actual = sel.value;
    var cat = $("sel-categoria").value;
    sel.innerHTML = "";
    sel.disabled = !cat;
    sel.appendChild(textoOpcion({ valor: "", texto: cat ? "Elige una página…" : "Primero elige una categoría" }));
    if (!cat) return;
    var delaCat = listaPaginas.filter(function (p) { return categoriaDe(p.ruta) === cat; });
    var grupos = [
      ["Pendientes de revisar", function (p) { return !p.ficha && !p.revision; }, function (p) { return p.titulo; }],
      ["Revisadas", function (p) { return !p.ficha && p.revision; }, function (p) {
        return p.titulo + "  ·  " + p.revision.split("·")[0].split(",")[0].trim();
      }],
      ["Fichas (no se firman)", function (p) { return p.ficha; }, function (p) { return p.titulo; }]
    ];
    var hayGrupos = grupos.filter(function (g) { return delaCat.some(g[1]); }).length;
    grupos.forEach(function (g) {
      var items = delaCat.filter(g[1]);
      if (!items.length) return;
      var padre = sel;
      if (hayGrupos > 1) {
        padre = document.createElement("optgroup");
        padre.label = g[0] + " (" + items.length + ")";
        sel.appendChild(padre);
      }
      items.forEach(function (p) { padre.appendChild(textoOpcion({ valor: p.ruta, texto: g[2](p) })); });
    });
    sel.value = actual;
  }

  // Abre una página colocando antes su categoría
  function elegirPagina(ruta) {
    $("sel-categoria").value = categoriaDe(ruta);
    pintarSubselector();
    $("sel-pagina").value = ruta;
    abrirPagina(ruta);
  }

  function cargarListaPaginas(elegir, aviso) {
    estado("paginas", '<p class="cargando">Cargando…</p>');
    pedir("GET", "/paginas").then(function (r) {
      listaPaginas = r.paginas;
      // Solo admin y la revisora médica crean páginas nuevas
      $("nueva-pagina").hidden = PROFESIONALES.indexOf(sesion.rol) >= 0;
      pintarSelectorPaginas();
      estado("paginas", aviso ? '<p class="aviso-bien">' + aviso + "</p>" : "");
      if (elegir) { elegirPagina(elegir); }
    }).catch(function (e) { estado("paginas", '<p class="aviso-error">' + e.message + "</p>"); });
  }

  function actualizarGuardarPagina() {
    var n = cambiosPagina();
    $("texto-guardar-pagina").textContent = n
      ? (n === 1 ? "Hay 1 cambio sin guardar." : "Hay " + n + " cambios sin guardar.")
      : "Aún no has cambiado nada.";
    $("guardar-pagina").disabled = n === 0;
    // Firman medica y las profesionales, pero no en las fichas de servicio (la web no muestra revisión ahí)
    $("revisar-pagina").hidden = !(sesion.rol === "medica" || PROFESIONALES.indexOf(sesion.rol) >= 0) || !!(pagina && pagina.ficha);
  }

  // Opciones de «Añadir debajo» que dejan el orden válido: tras una pregunta
  // desplegable solo caben más preguntas
  function opcionesNuevo(b, posicion) {
    return b.permite.filter(function (t) {
      if (t === "pregunta") return true;
      return !b.hijos.slice(0, posicion).some(function (h) { return h.tipo === "pregunta"; }) &&
        !b.hijos.slice(posicion).some(function (h) { return h.tipo === "pregunta"; });
    });
  }

  function menuAnadir(b, posicion) {
    var opciones = opcionesNuevo(b, posicion);
    if (!opciones.length) return null;
    var sel = document.createElement("select");
    sel.className = "anadir-debajo";
    sel.setAttribute("aria-label", "Añadir debajo de este texto");
    sel.appendChild(textoOpcion({ valor: "", texto: "Añadir debajo…" }));
    opciones.forEach(function (t) { sel.appendChild(textoOpcion({ valor: t, texto: "Un " + NOMBRE_NUEVO[t] })); });
    sel.addEventListener("change", function () {
      if (!sel.value) return;
      var h = { tipo: sel.value, texto: "", respuesta: "" };
      b.hijos.splice(posicion, 0, h);
      pintarPagina(h);
    });
    return sel;
  }

  function cajaBloque(b) {
    var caja = document.createElement("div");
    caja.className = "bloque bloque-" + b.etiqueta + (b.quitado ? " quitado" : "");
    var id = "bloque-" + b.i;
    var cab = document.createElement("div");
    cab.className = "bloque-cabecera";
    var et = document.createElement("label");
    et.htmlFor = id;
    et.textContent = (NOMBRE_BLOQUE[b.etiqueta] || "Texto") + (b.quitado ? " (se quitará al guardar)" : "");
    cab.appendChild(et);
    if (b.quitable) {
      var q = document.createElement("button");
      q.type = "button";
      q.className = "boton-texto";
      q.textContent = b.quitado ? "Deshacer" : "Quitar";
      q.addEventListener("click", function () {
        if (!b.quitado && b.etiqueta !== "li" && b.etiqueta !== "p" && !confirm("¿Quitar este texto de la página? Se quitará de la web al guardar.")) return;
        b.quitado = !b.quitado;
        pintarPagina();
      });
      cab.appendChild(q);
    }
    var area = document.createElement("textarea");
    area.id = id;
    area.value = b.nuevo;
    area.disabled = !!b.quitado;
    area.rows = Math.max(1, Math.ceil(b.texto.length / 90));
    area.addEventListener("input", function () {
      b.nuevo = area.value;
      caja.classList.toggle("cambiado", b.nuevo !== b.texto);
      mensaje("mensaje-pagina", "");
      actualizarGuardarPagina();
    });
    caja.classList.toggle("cambiado", b.nuevo !== b.texto);
    caja.append(cab, area);
    return caja;
  }

  function cajaNuevo(b, h, posicion) {
    var caja = document.createElement("div");
    caja.className = "bloque bloque-nuevo bloque-" + (h.tipo === "pregunta" ? "h2" : h.tipo);
    var cab = document.createElement("div");
    cab.className = "bloque-cabecera";
    var et = document.createElement("label");
    et.textContent = "Nuevo: " + NOMBRE_NUEVO[h.tipo];
    cab.appendChild(et);
    var q = document.createElement("button");
    q.type = "button";
    q.className = "boton-texto";
    q.textContent = "Quitar";
    q.addEventListener("click", function () { b.hijos.splice(b.hijos.indexOf(h), 1); pintarPagina(); });
    cab.appendChild(q);
    caja.appendChild(cab);
    h.campo = null;
    var campos = h.tipo === "pregunta" ? [["texto", "Pregunta"], ["respuesta", "Respuesta"]] : [["texto", ""]];
    campos.forEach(function (c) {
      if (c[1]) { var l = document.createElement("span"); l.className = "nota"; l.textContent = c[1]; caja.appendChild(l); }
      var area = document.createElement("textarea");
      area.value = h[c[0]];
      area.rows = c[0] === "respuesta" ? 3 : 2;
      area.setAttribute("aria-label", "Nuevo " + NOMBRE_NUEVO[h.tipo] + (c[1] ? ": " + c[1].toLowerCase() : ""));
      area.addEventListener("input", function () { h[c[0]] = area.value; mensaje("mensaje-pagina", ""); actualizarGuardarPagina(); });
      caja.appendChild(area);
      h.campo = h.campo || area;
    });
    return caja;
  }

  function pintarPagina(enfocar) {
    var cont = $("lista-bloques");
    cont.innerHTML = "";
    $("resumen-pagina").innerHTML = "";
    var web = document.createElement("a");
    web.href = "/" + pagina.ruta.split("/").pop();
    web.target = "_blank";
    web.rel = "noopener";
    web.textContent = "Ver la página en la web";
    var estadoRev = pagina.ficha ? "Ficha de un servicio de la asociación: no lleva firma de revisión. "
      : pagina.revision
      ? " por " + textoRevision(pagina.revision) + ". Si se cambia algo, la revisión se borra hasta que se marque otra vez. "
      : ". Nadie ha revisado todavía esta página. ";
    if (!pagina.ficha) $("resumen-pagina").append(insignia(!!pagina.revision));
    $("resumen-pagina").append(estadoRev, web, ".");
    pagina.bloques.forEach(function (b) {
      cont.appendChild(cajaBloque(b));
      var m = b.quitado ? null : menuAnadir(b, 0);
      if (m) cont.appendChild(m);
      b.hijos.forEach(function (h, k) {
        cont.appendChild(cajaNuevo(b, h, k));
        var mh = menuAnadir(b, k + 1);
        if (mh) cont.appendChild(mh);
      });
    });
    $("borrar-pagina").parentNode.hidden = !pagina.creada;
    actualizarGuardarPagina();
    if (enfocar && enfocar.campo) enfocar.campo.focus();
  }

  function abrirPagina(ruta, aviso) {
    pagina = null;
    $("contenido-paginas").hidden = true;
    if (!ruta) { estado("paginas", ""); return; }
    estado("paginas", '<p class="cargando">Cargando la página…</p>');
    pedir("GET", "/paginas/" + ruta).then(function (r) {
      r.bloques.forEach(function (b) { b.nuevo = b.texto; b.quitado = false; b.hijos = []; });
      pagina = { ruta: ruta, sha: r.sha, revision: r.revision, creada: r.creada, ficha: r.ficha, bloques: r.bloques };
      estado("paginas", aviso ? '<p class="aviso-bien">' + aviso + "</p>" : "");
      $("contenido-paginas").hidden = false;
      pintarPagina();
    }).catch(function (e) { estado("paginas", '<p class="aviso-error">' + e.message + "</p>"); });
  }

  $("sel-pagina").addEventListener("change", function () {
    var ruta = $("sel-pagina").value;
    if (cambiosPagina() > 0 && !confirm("Hay cambios sin guardar en esta página. ¿Dejarlos?")) {
      $("sel-pagina").value = pagina.ruta;
      return;
    }
    abrirPagina(ruta);
  });

  $("sel-categoria").addEventListener("change", function () {
    // Cambiar de categoría cierra la página abierta, salvo que sea de la nueva
    if (pagina && categoriaDe(pagina.ruta) !== $("sel-categoria").value) {
      if (cambiosPagina() > 0 && !confirm("Hay cambios sin guardar en esta página. ¿Dejarlos?")) {
        $("sel-categoria").value = categoriaDe(pagina.ruta);
        return;
      }
      abrirPagina("");
    }
    $("sel-pagina").value = "";
    pintarSubselector();
    if (pagina) $("sel-pagina").value = pagina.ruta;
  });

  function guardarPagina(revisada) {
    if (!pagina) return;
    var cambios = [], quitar = [], nuevos = [], vacio = false;
    pagina.bloques.forEach(function (b) {
      if (b.quitado) quitar.push({ i: b.i, antes: b.texto });
      else if (b.nuevo !== b.texto) cambios.push({ i: b.i, antes: b.texto, despues: b.nuevo });
      b.hijos.forEach(function (h) {
        if (!h.texto.trim() || (h.tipo === "pregunta" && !h.respuesta.trim())) vacio = true;
        nuevos.push({ despues_de: b.i, tipo: h.tipo, texto: h.texto, respuesta: h.respuesta });
      });
    });
    if (vacio) { mensaje("mensaje-pagina", "Hay un texto nuevo sin escribir. Escríbelo o quítalo."); return; }
    $("guardar-pagina").disabled = true;
    $("revisar-pagina").disabled = true;
    mensaje("mensaje-pagina", "Guardando… (tarda unos segundos)");
    var ruta = pagina.ruta;
    pedir("PUT", "/paginas/" + ruta, { sha: pagina.sha, cambios: cambios, quitar: quitar, nuevos: nuevos, revisada: !!revisada }).then(function () {
      // vuelve a leer la página para tener los números, el sha y la revisión al día
      return pedir("GET", "/paginas/" + ruta);
    }).then(function (r) {
      r.bloques.forEach(function (b) { b.nuevo = b.texto; b.quitado = false; b.hijos = []; });
      pagina = { ruta: ruta, sha: r.sha, revision: r.revision, creada: r.creada, ficha: r.ficha, bloques: r.bloques };
      listaPaginas.forEach(function (p) { if (p.ruta === ruta) p.revision = r.revision; });
      pintarSelectorPaginas();
      pintarPagina();
      mensaje("mensaje-pagina", "Guardado. La web se actualiza en un par de minutos.", true);
    }).catch(function (e) {
      mensaje("mensaje-pagina", e.message + (e.errores && e.errores.length ? " " + e.errores.join(" ") : ""));
      actualizarGuardarPagina();
    }).then(function () { $("revisar-pagina").disabled = false; });
  }

  $("guardar-pagina").addEventListener("click", function () { guardarPagina(false); });
  $("revisar-pagina").addEventListener("click", function () {
    if (!confirm("La web mostrará «Revisado por " + sesion.nombre + ", " + sesion.cargo + "» con la fecha de hoy. ¿Publicar la revisión?")) return;
    guardarPagina(true);
  });

  // Página nueva: sección, título, descripción corta y primer párrafo
  $("nueva-pagina").addEventListener("click", function () {
    var f = $("form-nueva-pagina");
    f.hidden = !f.hidden;
    if (!f.hidden) {
      // La sección de la página nueva es la categoría que se está mirando, si se puede crear ahí
      var cat = $("sel-categoria").value;
      if (cat === "mama" || cat === "gine" || cat === "generales") $("np-seccion").value = cat;
      $("np-seccion").focus();
    }
  });
  $("np-cancelar").addEventListener("click", function () { $("form-nueva-pagina").hidden = true; });
  $("form-nueva-pagina").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var boton = $("np-crear");
    boton.disabled = true;
    mensaje("mensaje-nueva-pagina", "Creando la página… (tarda unos segundos)", true);
    pedir("POST", "/paginas", {
      seccion: $("np-seccion").value, titulo: $("np-titulo").value,
      descripcion: $("np-descripcion").value, parrafo: $("np-parrafo").value
    }).then(function (r) {
      $("form-nueva-pagina").reset();
      $("form-nueva-pagina").hidden = true;
      mensaje("mensaje-nueva-pagina", "");
      pagina = null;
      cargarListaPaginas(r.ruta, "Página creada. Sale en el menú de su sección en un par de minutos. Añade más textos y márcala como revisada cuando esté lista.");
    }).catch(function (e) { mensaje("mensaje-nueva-pagina", e.message); })
      .then(function () { boton.disabled = false; });
  });

  $("borrar-pagina").addEventListener("click", function () {
    if (!pagina) return;
    var ruta = pagina.ruta;
    if (!confirm("¿Borrar la página «" + ruta.split("/").pop() + "» de la web? También sale del menú y de la portada de su sección. Si otra página la enlaza, no se borra.")) return;
    mensaje("mensaje-pagina", "Borrando… (tarda unos segundos)", true);
    pedir("DELETE", "/paginas/" + ruta).then(function () {
      pagina = null;
      $("contenido-paginas").hidden = true;
      mensaje("mensaje-pagina", "");
      cargarListaPaginas(null, "Página borrada. La web se actualiza en un par de minutos.");
    }).catch(function (e) { mensaje("mensaje-pagina", e.message); });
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

  // ---------- visitas ----------

  var diasVisitas = 30;
  // Nombre de cada apartado de la web (el «nav» de sus páginas)
  var APARTADOS = {
    "index": "Portada", "quienes-somos": "Quiénes somos", "que-hacemos": "Qué hacemos",
    "agenda": "Agenda", "hablando-de-cancer": "Hablando de cáncer", "como-ayudar": "Cómo ayudar",
    "buscar": "Buscar", "contacto": "Contacto", "otras": "Otras páginas (legales, actualidad, prensa…)"
  };

  document.querySelectorAll("[data-dias]").forEach(function (b) {
    b.addEventListener("click", function () {
      diasVisitas = parseInt(b.dataset.dias, 10);
      cargarVisitas();
    });
  });

  var CLICS = {
    "llamar": "Pulsar el teléfono para llamar",
    "escribir-correo": "Pulsar el correo para escribir",
    "descargar-triptico": "Descargar el tríptico «Primeros pasos»"
  };

  var DIAS_SEMANA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  var DISPOSITIVOS = { movil: "Móvil", tablet: "Tablet", escritorio: "Ordenador" };

  // «+12 % respecto a los 30 días anteriores» (o «sin datos antes»)
  function comparar(el, ahora, antes, dias) {
    var cuando = dias === 1 ? "al día anterior" : "a los " + dias + " días anteriores";
    el.className = "";
    if (!antes) { el.textContent = ahora ? "Sin datos de antes con los que comparar" : ""; return; }
    var cambio = Math.round((ahora - antes) / antes * 100);
    el.className = cambio > 0 ? "sube" : cambio < 0 ? "baja" : "";
    el.textContent = (cambio > 0 ? "▲ +" : cambio < 0 ? "▼ " : "= ") + cambio + " % respecto " + cuando;
  }

  function numero(n) { return Number(n || 0).toLocaleString("es-ES"); }

  function listaConBarras(ol, filas, total) {
    ol.innerHTML = "";
    if (!filas.length) { ol.innerHTML = '<li class="nota">Aún no hay visitas en este periodo.</li>'; return; }
    var maximo = Math.max.apply(null, filas.map(function (f) { return f.vistas; })) || 1;
    filas.forEach(function (f) {
      var li = document.createElement("li");
      var nombre = document.createElement("span");
      nombre.className = "visitas-nombre";
      if (f.enlace) {
        var a = document.createElement("a");
        a.href = f.enlace; a.target = "_blank"; a.rel = "noopener"; a.textContent = f.nombre;
        nombre.appendChild(a);
      } else nombre.textContent = f.nombre;
      var barra = document.createElement("span");
      barra.className = "visitas-barra"; barra.setAttribute("aria-hidden", "true");
      var relleno = document.createElement("span");
      relleno.style.width = Math.max(2, Math.round(f.vistas / maximo * 100)) + "%";
      barra.appendChild(relleno);
      var cifra = document.createElement("span");
      cifra.className = "visitas-cifra";
      cifra.textContent = numero(f.vistas) + (total ? " · " + Math.round(f.vistas / total * 100) + " %" : "");
      li.appendChild(nombre); li.appendChild(barra); li.appendChild(cifra);
      ol.appendChild(li);
    });
  }

  var ICONOS_ESTADO = { ok: "✔ Bien", aviso: "● Aviso", fallo: "✖ Falla" };

  function cargarEstado() {
    var ul = $("estado-sistema");
    ul.innerHTML = '<li class="cargando">Comprobando…</li>';
    pedir("GET", "/estado").then(function (r) {
      ul.innerHTML = "";
      r.pruebas.forEach(function (p) {
        var li = document.createElement("li");
        li.className = "estado-" + p.estado;
        var marca = document.createElement("strong");
        marca.textContent = ICONOS_ESTADO[p.estado] || p.estado;
        var nombre = document.createElement("span");
        nombre.className = "estado-nombre";
        nombre.textContent = p.nombre;
        var detalle = document.createElement("span");
        detalle.className = "nota";
        detalle.textContent = p.detalle;
        li.appendChild(marca); li.appendChild(nombre); li.appendChild(detalle);
        ul.appendChild(li);
      });
    }).catch(function (e) {
      ul.innerHTML = "";
      var li = document.createElement("li");
      li.className = "estado-fallo";
      li.textContent = e.message;
      ul.appendChild(li);
    });
  }
  $("comprobar-estado").addEventListener("click", cargarEstado);

  $("descargar-csv").addEventListener("click", function () {
    mensaje("mensaje-csv", "Preparando…", true);
    fetch(SERVIDOR + "/estadisticas.csv?dias=" + diasVisitas, { headers: { Authorization: "Bearer " + sesion.token } })
      .then(function (r) { if (!r.ok) throw new Error("No se ha podido descargar (" + r.status + ")."); return r.blob(); })
      .then(function (blob) {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "visitas-" + new Date().toISOString().slice(0, 10) + ".csv";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        mensaje("mensaje-csv", "Descargado. Ábrelo con Excel o LibreOffice.", true);
      })
      .catch(function (e) { mensaje("mensaje-csv", e.message || "No hay conexión con el servidor."); });
  });

  function cargarVisitas() {
    cargarEstado();
    document.querySelectorAll("[data-dias]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(parseInt(b.dataset.dias, 10) === diasVisitas));
    });
    estado("visitas", '<p class="cargando">Cargando…</p>');
    $("contenido-visitas").hidden = true;
    pedir("GET", "/estadisticas?dias=" + diasVisitas).then(function (r) {
      estado("visitas", "");
      $("contenido-visitas").hidden = false;
      $("cifra-visitas").textContent = numero(r.visitas);
      $("cifra-vistas").textContent = numero(r.vistas);
      $("cifra-media").textContent = (r.visitas / r.dias).toLocaleString("es-ES", { maximumFractionDigits: 1 });

      var grafico = $("visitas-dias");
      grafico.innerHTML = "";
      var tope = Math.max.apply(null, r.serie.map(function (f) { return f.visitas; })) || 1;
      r.serie.forEach(function (f) {
        var col = document.createElement("span");
        col.className = "visitas-col";
        col.title = f.dia.split("-").reverse().join("/") + ": " + numero(f.visitas) + " visitas, " + numero(f.vistas) + " páginas vistas";
        var alto = document.createElement("span");
        alto.style.height = f.visitas ? Math.max(3, Math.round(f.visitas / tope * 100)) + "%" : "0";
        col.appendChild(alto);
        grafico.appendChild(col);
      });
      var primero = r.serie[0].dia.split("-").reverse().join("/");
      var ultimo = r.serie[r.serie.length - 1].dia.split("-").reverse().join("/");
      $("visitas-dias-pie").textContent = primero + " – " + ultimo + ". Día con más visitas: " + numero(tope) + ". Pasa el ratón o el dedo por una barra para ver el día.";

      comparar($("cmp-visitas"), r.visitas, r.anterior.visitas, r.dias);
      comparar($("cmp-vistas"), r.vistas, r.anterior.vistas, r.dias);
      $("cifra-paginas").textContent = r.visitas ? (r.vistas / r.visitas).toLocaleString("es-ES", { maximumFractionDigits: 1 }) : "0";

      listaConBarras($("visitas-semana"), r.diasSemana.map(function (d) {
        return { nombre: DIAS_SEMANA[d.dia] + (d.media ? " · " + d.media.toLocaleString("es-ES") + " de media" : ""), vistas: d.visitas };
      }), r.visitas);
      var horas = $("visitas-horas");
      horas.innerHTML = "";
      var topeHora = Math.max.apply(null, r.horas.map(function (h) { return h.n; })) || 1;
      var mejorHora = r.horas.reduce(function (m, h) { return h.n > m.n ? h : m; }, r.horas[0]);
      r.horas.forEach(function (h) {
        var col = document.createElement("span");
        col.className = "visitas-col";
        col.title = h.hora + ":00 – " + h.hora + ":59: " + numero(h.n) + " visitas";
        var alto = document.createElement("span");
        alto.style.height = h.n ? Math.max(3, Math.round(h.n / topeHora * 100)) + "%" : "0";
        col.appendChild(alto);
        horas.appendChild(col);
      });
      $("visitas-horas-pie").textContent = mejorHora.n
        ? "Hora con más visitas: de " + mejorHora.hora + ":00 a " + mejorHora.hora + ":59 (" + numero(mejorHora.n) + ")."
        : "Aún no hay visitas con hora en este periodo.";
      listaConBarras($("visitas-origenes"), r.origenes.map(function (o) { return { nombre: o.valor, vistas: o.n }; }),
        r.origenes.reduce(function (t, o) { return t + o.n; }, 0));
      listaConBarras($("visitas-dispositivos"), r.dispositivos.map(function (o) { return { nombre: DISPOSITIVOS[o.valor] || o.valor, vistas: o.n }; }),
        r.dispositivos.reduce(function (t, o) { return t + o.n; }, 0));
      listaConBarras($("visitas-pocas"), r.pocas.map(function (p) {
        return { nombre: p.titulo || p.ruta, enlace: p.ruta, vistas: p.vistas };
      }), r.vistas);

      var ul = $("visitas-clics");
      ul.innerHTML = "";
      r.clics.forEach(function (c) {
        var li = document.createElement("li");
        var t = document.createElement("strong");
        t.textContent = numero(c.n);
        li.appendChild(t);
        li.appendChild(document.createTextNode(" " + (CLICS[c.evento] || c.evento)));
        if (c.paginas.length) {
          var d = document.createElement("span");
          d.className = "nota";
          d.textContent = " · sobre todo desde: " + c.paginas.map(function (p) { return p.ruta + " (" + numero(p.n) + ")"; }).join(", ");
          li.appendChild(d);
        }
        ul.appendChild(li);
      });

      listaConBarras($("visitas-secciones"), r.secciones.map(function (s) {
        return { nombre: APARTADOS[s.seccion] || s.seccion || "Otras páginas", vistas: s.vistas };
      }), r.vistas);
      listaConBarras($("visitas-paginas"), r.paginas.map(function (p) {
        return { nombre: p.titulo || p.ruta, enlace: p.ruta, vistas: p.vistas };
      }), r.vistas);
    }).catch(function (e) {
      estado("visitas", '<p class="aviso-error"></p>');
      $("estado-visitas").querySelector("p").textContent = e.message;
    });
  }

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
        nombre.querySelector(".nota").textContent = (NOMBRE_ROL[u.rol] || "editora") +
          (u.nombre ? " · " + u.nombre + (u.cargo ? ", " + u.cargo : "") : "");
        li.appendChild(nombre);
        if (u.usuario !== sesion.usuario) {
          // Permisos: se cambian al momento, sin tocar la contraseña
          var rol = document.createElement("select");
          rol.setAttribute("aria-label", "Permisos de " + u.usuario);
          [["editora", "Editora"], ["manualidades", "Manualidades"], ["medica", "Revisión médica"], ["trabajo-social", "Trabajo social"], ["psicooncologia", "Psicooncología"], ["fisioterapia", "Fisioterapia"], ["ginecologia", "Ginecología"], ["nutricion", "Nutrición"], ["oncologia", "Oncología"], ["admin", "Administradora"]].forEach(function (o) {
            rol.add(new Option(o[1], o[0], false, o[0] === (u.rol || "editora")));
          });
          rol.addEventListener("change", function () {
            var cambio = { rol: rol.value };
            if ((rol.value === "medica" || PROFESIONALES.indexOf(rol.value) >= 0) && !(u.nombre && u.cargo)) {
              // La revisora firma «Revisado por …» en la web: hace falta su nombre y cargo
              var nom = prompt("Nombre con el que firmará «Revisado por» (por ejemplo: Dra. Ana López):");
              var car = nom && prompt("Cargo (por ejemplo: oncóloga del Hospital Miguel Servet):");
              if (!nom || !car) { cargarEditoras(); return; }
              cambio.nombre = nom;
              cambio.cargo = car;
            }
            rol.disabled = true;
            pedir("PATCH", "/usuarios/" + encodeURIComponent(u.usuario), cambio)
              .then(function () {
                mensaje("mensaje-editoras", "Permisos de " + u.usuario + " cambiados. Se aplican al momento.", true);
                cargarEditoras();
              })
              .catch(function (e) { mensaje("mensaje-editoras", e.message); rol.disabled = false; });
          });
          // El tipo de permiso ya lo dice el selector; queda solo quién es
          var nota = nombre.querySelector(".nota");
          if (u.nombre) nota.textContent = u.nombre + (u.cargo ? ", " + u.cargo : "");
          else nota.remove();
          li.appendChild(rol);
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

  // El nombre y el cargo solo se piden para la revisión médica
  $("nuevo-rol").addEventListener("change", function () {
    $("perfil-medica").hidden = !($("nuevo-rol").value === "medica" || PROFESIONALES.indexOf($("nuevo-rol").value) >= 0);
    $("nuevo-nombre").required = $("nuevo-cargo").required = !$("perfil-medica").hidden;
  });

  $("form-editora").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var usuario = $("nueva-usuaria").value.trim().toLowerCase();
    mensaje("mensaje-editora", "Creando…", true);
    pedir("POST", "/usuarios", { usuario: usuario, contrasena: $("nueva-clave").value, rol: $("nuevo-rol").value,
      nombre: $("nuevo-nombre").value, cargo: $("nuevo-cargo").value })
      .then(function () {
        ev.target.reset();
        mensaje("mensaje-editora", "Usuario " + usuario + " creado. Pásale el usuario y la contraseña, y la dirección del editor.", true);
        cargarEditoras();
      })
      .catch(function (e) { mensaje("mensaje-editora", e.message); });
  });

  mostrarPantalla();
})();
