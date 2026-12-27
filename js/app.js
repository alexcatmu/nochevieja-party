/* app.js — Agente 4 (Integración + QA): pantallas, turnos, campanadas.
   Pega las piezas de los agentes 1-3 sin reescribirlas:
   window.CONTENIDO (contenido.js) y window.JUEGOS (minijuegos.js). */
"use strict";

const $ = (s) => document.querySelector(s);
const AVATARES = ["🦊", "🐼", "🦁", "🐸", "🦄", "🐙", "🦉", "🐯"];
const NIVELES = ["suave", "fiesta", "fuerte"];

let jugadores = [];
let nivel = "fiesta";
let turnoIndex = 0;
let temporizadorCampanadas = null;
let firmaUltimaPartida = null;

function normalizarNombre(nombre) {
  return String(nombre).trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function sanearJugadores(valor) {
  if (!Array.isArray(valor)) return [];
  const vistos = new Set();
  const limpios = [];
  for (const item of valor) {
    if (typeof item !== "string") continue;
    const nombre = item.trim();
    if (!nombre) continue;
    const clave = normalizarNombre(nombre);
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    limpios.push(nombre);
    if (limpios.length >= 8) break;
  }
  return limpios;
}

function firmaJugadores() {
  return JSON.stringify(jugadores);
}

try {
  jugadores = sanearJugadores(JSON.parse(localStorage.getItem("nv-jugadores") || "[]"));
  const n = localStorage.getItem("nv-nivel");
  if (NIVELES.includes(n)) nivel = n;
} catch (e) { jugadores = []; /* localStorage no disponible: se juega sin persistir */ }

function guardar() {
  try {
    localStorage.setItem("nv-jugadores", JSON.stringify(jugadores));
    localStorage.setItem("nv-nivel", nivel);
  } catch (e) { /* sin persistencia */ }
}

function azar(arr) {
  if (!arr || !arr.length) return undefined;
  return arr[Math.floor(Math.random() * arr.length)];
}

let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("visible"), 2600);
}

let beberPendientes = [];
let beberTimer = null;

function mostrarBeberPendientes() {
  beberTimer = null;
  const pendientes = beberPendientes;
  beberPendientes = [];
  if (!pendientes.length) return;
  const nombres = pendientes.map((b) => b.nombre + (b.tragos > 1 ? " x" + b.tragos : ""));
  let lista;
  if (nombres.length === 1) lista = nombres[0];
  else if (nombres.length === 2) lista = nombres[0] + " y " + nombres[1];
  else lista = nombres.slice(0, -1).join(", ") + " y " + nombres[nombres.length - 1];
  toast("🍻 ¡A beber: " + lista + "!");
}

function registrarBeber(nombre, tragos) {
  const limpio = nombre || turnoActual();
  if (!limpio) return;
  const clave = normalizarNombre(limpio);
  if (!beberPendientes.some((b) => b.clave === clave)) {
    beberPendientes.push({ nombre: limpio, clave: clave, tragos: tragos && tragos > 1 ? tragos : 1 });
  }
  if (!beberTimer) beberTimer = setTimeout(mostrarBeberPendientes, 60);
}

function salirAlMenu() {
  try { window.__detenerJuego?.(); } catch (e) { /* la salida al menú no debe fallar */ }
  mostrarPantalla("pantalla-menu");
}

function mostrarPantalla(id) {
  document.querySelectorAll(".pantalla").forEach((p) => p.classList.toggle("activa", p.id === id));
  window.scrollTo(0, 0);
}

function turnoActual() { return jugadores[turnoIndex] || ""; }

function renderBarraJugadores(el) {
  if (!el) return;
  el.innerHTML = "";
  jugadores.forEach((nombre, i) => {
    const chip = document.createElement("span");
    chip.className = "chip-jugador" + (i === turnoIndex ? " activo" : "");
    chip.innerHTML = '<span class="avatar"></span>';
    chip.querySelector(".avatar").textContent = AVATARES[i % AVATARES.length];
    chip.appendChild(document.createTextNode(nombre));
    el.appendChild(chip);
  });
}

function refrescarBarras() {
  renderBarraJugadores($("#jugadores-bar-menu"));
  renderBarraJugadores($("#jugadores-bar-juego"));
}

/* ---------------- Inicio: jugadores y nivel ---------------- */

function actualizarBtnVolverInicio() {
  const btn = $("#btn-volver-inicio");
  if (!btn) return;
  const visible = jugadores.length >= 2;
  btn.hidden = !visible;
  btn.style.display = visible ? "" : "none";
}

function renderListaInicio() {
  const ul = $("#lista-jugadores");
  ul.innerHTML = "";
  jugadores.forEach((nombre, i) => {
    const li = document.createElement("li");
    li.className = "jugador-item";
    const etiqueta = document.createElement("span");
    etiqueta.textContent = AVATARES[i % AVATARES.length] + " " + nombre;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-eliminar";
    btn.textContent = "✕";
    btn.setAttribute("aria-label", "Quitar a " + nombre);
    btn.addEventListener("click", () => {
      jugadores.splice(i, 1);
      guardar();
      renderListaInicio();
    });
    li.appendChild(etiqueta);
    li.appendChild(btn);
    ul.appendChild(li);
  });
  actualizarBtnVolverInicio();
}

function anadirJugador() {
  const input = $("#input-nombre");
  const nombre = input.value.trim();
  if (!nombre) { toast("Escribe un nombre ✍️"); return; }
  if (jugadores.length >= 8) { toast("Máximo 8 jugadores 🙈"); return; }
  if (jugadores.some((j) => normalizarNombre(j) === normalizarNombre(nombre))) {
    toast("Ese nombre ya está en la lista 🙂");
    return;
  }
  jugadores.push(nombre);
  input.value = "";
  input.focus();
  guardar();
  renderListaInicio();
}

function marcarNivel() {
  document.querySelectorAll("[data-nivel]").forEach((b) => {
    const activo = b.dataset.nivel === nivel;
    b.className = "btn " + (activo ? "btn-primario" : "btn-secundario");
  });
}

$("#btn-anadir").addEventListener("click", anadirJugador);
$("#input-nombre").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); anadirJugador(); }
});
document.querySelectorAll("[data-nivel]").forEach((b) => {
  b.addEventListener("click", () => {
    nivel = b.dataset.nivel;
    guardar();
    marcarNivel();
    construirMenu();
  });
});

$("#btn-empezar").addEventListener("click", () => {
  if (jugadores.length < 2) {
    toast("Añade al menos 2 jugadores 👥");
    return;
  }
  const firma = firmaJugadores();
  if (firma !== firmaUltimaPartida) turnoIndex = 0;
  firmaUltimaPartida = firma;
  if (jugadores.length) turnoIndex = ((turnoIndex % jugadores.length) + jugadores.length) % jugadores.length;
  guardar();
  construirMenu();
  mostrarPantalla("pantalla-menu");
  toast("🎉 ¡A jugar! Turno de " + turnoActual());
});

$("#btn-volver-inicio").addEventListener("click", () => {
  if (jugadores.length) turnoIndex = ((turnoIndex % jugadores.length) + jugadores.length) % jugadores.length;
  firmaUltimaPartida = firmaJugadores();
  guardar();
  construirMenu();
  mostrarPantalla("pantalla-menu");
});

$("#btn-editar-jugadores").addEventListener("click", () => {
  actualizarBtnVolverInicio();
  mostrarPantalla("pantalla-inicio");
});

/* ---------------- Menú y apertura de juegos ---------------- */

function construirMenu() {
  const menu = $("#menu-juegos");
  menu.innerHTML = "";
  const juegos = window.JUEGOS || {};
  const ids = Object.keys(juegos);

  if (!ids.length) {
    menu.innerHTML = '<p class="texto-grande">No se han cargado los minijuegos 😢</p>';
    return;
  }

  ids.forEach((id) => {
    const j = juegos[id];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tarjeta-juego";
    btn.innerHTML =
      '<span class="icono"></span>' +
      '<span class="tarjeta-texto">' +
      '<span class="titulo-juego"></span>' +
      '<span class="descripcion-juego"></span>' +
      '</span>';
    btn.querySelector(".icono").textContent = j.icono || "🎲";
    btn.querySelector(".titulo-juego").textContent = j.titulo || id;
    btn.querySelector(".descripcion-juego").textContent = j.descripcion || "";
    if (j.nivel) {
      const tag = document.createElement("span");
      tag.className = "tag-nivel " + j.nivel;
      tag.textContent = j.nivel === "fuerte" ? "🔥 Fuerte" : "Suave";
      btn.appendChild(tag);
    }
    const bloqueado = nivel === "suave" && j.nivel === "fuerte";
    if (bloqueado) {
      btn.disabled = true;
      btn.setAttribute("disabled", "");
      const aviso = document.createElement("span");
      aviso.className = "tarjeta-bloqueada";
      aviso.textContent = "🔒 disponible en Fiesta/Fuerte";
      btn.appendChild(aviso);
    } else {
      btn.removeAttribute("disabled");
      btn.addEventListener("click", () => abrirJuego(id));
    }
    menu.appendChild(btn);
  });

  refrescarBarras();
}

function abrirJuego(id) {
  const juego = (window.JUEGOS || {})[id];
  if (!juego || typeof juego.render !== "function") {
    toast("Este juego no está disponible 😢");
    return;
  }
  if (nivel === "suave" && juego.nivel === "fuerte") {
    toast("🔒 disponible en Fiesta/Fuerte");
    return;
  }
  $("#juego-titulo").textContent = (juego.icono || "") + " " + (juego.titulo || id);
  $("#juego-descripcion").textContent = juego.descripcion || "";
  mostrarPantalla("pantalla-juego");
  refrescarBarras();

  const zona = $("#zona-juego");
  const ctx = {
    jugadores: jugadores.slice(),
    nivel: nivel,
    pasarTurno() {
      if (!jugadores.length) return;
      turnoIndex = (turnoIndex + 1) % jugadores.length;
      refrescarBarras();
      toast("🔄 Turno de " + turnoActual());
    },
    beber(nombre, tragos) {
      registrarBeber(nombre, tragos);
    },
    azar: azar,
    salir() { salirAlMenu(); },
  };
  Object.defineProperty(ctx, "turno", { get: turnoActual, enumerable: true, configurable: true });

  try {
    juego.render(zona, ctx);
  } catch (err) {
    zona.innerHTML = '<p class="texto-grande">Ups… este juego ha fallado 😢</p>';
  }
}

$("#btn-volver-menu").addEventListener("click", () => salirAlMenu());

/* ---------------- Las 12 Campanadas ---------------- */

function sonarCampana() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!sonarCampana._ctx) sonarCampana._ctx = new AC();
    const ctx = sonarCampana._ctx;
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime;
    // Campana simple: dos parciales con decaimiento (sin archivos de audio).
    [1568, 2093].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      gain.gain.setValueAtTime(i === 0 ? 0.35 : 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.3);
    });
  } catch (e) { /* sin audio: la cuenta sigue visualmente */ }
}

function pararCampanadas() {
  if (temporizadorCampanadas) {
    clearInterval(temporizadorCampanadas);
    temporizadorCampanadas = null;
  }
}

function reiniciarCampanadas() {
  pararCampanadas();
  $("#numero-campanada").textContent = "—";
  $("#campana-frase").textContent = "Pulsa iniciar cuando estéis todos con las uvas en la mano.";
  $("#campanada-contador").textContent = "Campanada 0 / 12";
  $("#btn-iniciar-campanadas").disabled = false;
}

function iniciarCampanadas() {
  pararCampanadas();
  const frases = (window.CONTENIDO && window.CONTENIDO.campanadas) || [];
  let n = 0;
  $("#btn-iniciar-campanadas").disabled = true;
  $("#numero-campanada").textContent = "🍇";
  $("#campana-frase").textContent = "¡Primera campanada en 1…!";
  toast("🔔 ¡Atención a las campanadas!");

  temporizadorCampanadas = setInterval(() => {
    n++;
    sonarCampana();
    $("#numero-campanada").textContent = String(n);
    $("#campanada-contador").textContent = "Campanada " + n + " / 12";
    if (n >= 12) {
      pararCampanadas();
      $("#btn-iniciar-campanadas").disabled = false;
      $("#campana-frase").textContent = frases[11] || "🎆 ¡Feliz Año Nuevo! ¡A comer las uvas! 🍇🥂";
      toast("🎆 ¡FELIZ AÑO NUEVO! 🍇🥂");
    } else {
      $("#campana-frase").textContent =
        frases[n - 1] || "🔔 Campanada " + n + " de 12…";
    }
  }, 1000);
}

$("#btn-ir-campanadas").addEventListener("click", () => {
  reiniciarCampanadas();
  mostrarPantalla("pantalla-campanadas");
});
$("#btn-volver-campanadas").addEventListener("click", () => {
  pararCampanadas();
  mostrarPantalla("pantalla-menu");
});
$("#btn-iniciar-campanadas").addEventListener("click", iniciarCampanadas);
$("#btn-reiniciar-campanadas").addEventListener("click", reiniciarCampanadas);

/* ---------------- Arranque ---------------- */

marcarNivel();
renderListaInicio();
