/*
 * sala.js — Agente 6 (Sala multijugador) · Fase A con persistencia robusta (localStorage).
 * Transporte: Trystero (P2P) + BroadcastChannel (reserva mismo navegador / pestañas).
 */

const TRYSTERO_URL = 'https://cdn.jsdelivr.net/npm/trystero@0.27.0/+esm';
const APP_ID = 'nochevieja-party-sala';
const ACCIONES = ['hola', 'presente', 'empieza', 'voto', 'revela'];
const EMOJIS = ['🦊', '🐼', '🐸', '🦉', '🐙', '🐱', '🐶', '🦄', '🦁', '🐨'];
const PREGUNTAS = [
  '¿Quién es más probable que se quede dormido/a antes de las campanadas?',
  '¿Quién es más probable que llegue tarde a la cena?',
  '¿Quién es más probable que se coma las doce uvas antes de tiempo?',
  '¿Quién es más probable que baile toda la noche?',
  '¿Quién es más probable que pierda las llaves esta noche?',
  '¿Quién es más probable que haga una promesa de Año Nuevo que no cumpla?',
  '¿Quién es más probable que se ría en el momento equivocado?',
  '¿Quién es más probable que mande el mensaje de felicitación a la persona equivocada?',
  '¿Quién es más probable que se quede con el último trozo de roscón?',
  '¿Quién es más probable que cante a gritos su canción favorita?',
  '¿Quién es más probable que se duerma en el sofá?',
  '¿Quién es más probable que sea el primero/a en brindar?'
];

const $ = (id) => document.getElementById(id);
const els = {
  pantallaEntrar: $('pantalla-entrar'),
  pantallaSala: $('pantalla-sala'),
  nombre: $('nombre'),
  codigoUnirse: $('codigo-unirse'),
  btnCrear: $('btn-crear'),
  btnUnirme: $('btn-unirme'),
  mensajeError: $('mensaje-error'),
  codigoSala: $('codigo-sala'),
  enlaceSala: $('enlace-sala'),
  btnCopiar: $('btn-copiar-enlace'),
  estadoConexion: $('estado-conexion'),
  avisoSinConexion: $('aviso-sin-conexion'),
  listaJugadores: $('lista-jugadores'),
  btnEmpezar: $('btn-empezar'),
  esperandoAnfitrion: $('esperando-anfitrion'),
  btnAsumirHost: $('btn-asumir-host'),
  btnSalir: $('btn-salir'),
  zonaJuego: $('zona-juego'),
  numRonda: $('num-ronda'),
  pregunta: $('pregunta'),
  instruccionVoto: $('instruccion-voto'),
  listaVotacion: $('lista-votacion'),
  miVoto: $('mi-voto'),
  votosRecibidos: $('votos-recibidos'),
  btnRevelarYa: $('btn-revelar-ya'),
  panelRevela: $('panel-revela'),
  resultadoRevela: $('resultado-revela'),
  listaRecuento: $('lista-recuento'),
  listaVotosDetalle: $('lista-votos-detalle'),
  btnSiguiente: $('btn-siguiente'),
  esperandoSiguiente: $('esperando-siguiente'),
  toast: $('toast')
};

function nuevoId() {
  // sessionStorage: sobrevive a F5 (recarga de la misma pestaña) pero es ÚNICO
  // por pestaña — así dos pestañas del mismo navegador son jugadores distintos.
  let guardado = '';
  try { guardado = sessionStorage.getItem('nv-sala-mi-id'); } catch (e) {}
  if (guardado) return guardado;
  const nuevo = (window.crypto && typeof crypto.randomUUID === 'function')
    ? crypto.randomUUID()
    : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  try { sessionStorage.setItem('nv-sala-mi-id', nuevo); } catch (e) {}
  return nuevo;
}

function generarCodigo() {
  return 'UVAS' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
}

function normalizarCodigo(valor) {
  return String(valor || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9);
}

function esCodigoValido(codigo) {
  return /^UVAS\d{3,4}$/.test(codigo);
}

function emojiPara(id) {
  let hash = 0;
  const texto = String(id || '');
  for (let i = 0; i < texto.length; i++) hash = (hash * 31 + texto.charCodeAt(i)) >>> 0;
  return EMOJIS[hash % EMOJIS.length];
}

function escaparNombre(nombre) {
  return String(nombre || 'Jugador/a').trim().slice(0, 24) || 'Jugador/a';
}

let toastTimer = null;
function mostrarToast(texto) {
  els.toast.textContent = texto;
  els.toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('visible'), 2600);
}

function mostrarError(texto) {
  els.mensajeError.textContent = texto;
  els.mensajeError.classList.toggle('oculto', !texto);
}

/* ---------------- Estado con persistencia ---------------- */

const miId = nuevoId();
let miNombre = '';
let miEmoji = emojiPara(miId);
let codigo = '';
let soyHost = false;
let enSala = false;
let entradaEn = 0;

let fase = 'lobby'; // 'lobby' | 'votar' | 'revelado'
let ronda = 0;
let preguntaActual = '';
let miVoto = null;
let votosRevelados = [];
const votosHost = new Map();
let esperadosHost = new Set();

const jugadores = new Map();
const mensajesVistos = new Set();

let bc = null;
let bcActivo = false;
let roomTrystero = null;
const accionesTrystero = {};
let estadoTrystero = 'cargando';

/* ---------------- Transporte común ---------------- */

function nuevoIdMensaje() {
  // idMsg ÚNICO por mensaje: si repitiera el ID de la pestaña, la
  // deduplicación descartaría los latidos y la sala se quedaría ciega.
  return (window.crypto && typeof crypto.randomUUID === 'function')
    ? crypto.randomUUID()
    : 'm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function sobreOut(accion, payload) {
  return { accion, payload, fromId: miId, idMsg: nuevoIdMensaje(), ts: Date.now() };
}

function enviar(accion, payload) {
  if (!enSala || !codigo) return;
  const sobre = sobreOut(accion, payload);
  mensajesVistos.add(sobre.idMsg);

  if (bcActivo && bc) {
    try { bc.postMessage(sobre); } catch (e) {}
  }

  const accionTry = accionesTrystero[accion];
  if (accionTry && typeof accionTry.send === 'function') {
    try {
      const promesa = accionTry.send(sobre);
      if (promesa && typeof promesa.catch === 'function') promesa.catch(() => {});
    } catch (e) {}
  }
}

function manejarSobre(sobre, meta) {
  if (!sobre || typeof sobre !== 'object') return;
  if (sobre.fromId && sobre.fromId === miId) return;
  if (sobre.idMsg) {
    if (mensajesVistos.has(sobre.idMsg)) return;
    mensajesVistos.add(sobre.idMsg);
    if (mensajesVistos.size > 600) {
      const primero = mensajesVistos.values().next().value;
      mensajesVistos.delete(primero);
    }
  }
  const accion = sobre.accion;
  const payload = sobre.payload || {};
  if (!ACCIONES.includes(accion)) return;
  manejarAccion(accion, payload, meta);
}

function adaptarAccionTrystero(accionObj, accion) {
  if (typeof accionObj.onMessage === 'function') {
    accionObj.onMessage((data, meta) => manejarSobre(data, { accion, ...meta }));
  } else if (typeof accionObj.on === 'function') {
    accionObj.on((data, peerId) => manejarSobre(data, { accion, peerId }));
  }
}

function idPeerDe(arg) {
  if (!arg) return {};
  if (typeof arg === 'string') return { peerId: arg };
  return { peerId: arg.peerId || '', userId: arg.userId || '' };
}

async function iniciarTransporte() {
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel('nv-sala-' + codigo);
      bc.onmessage = (evento) => manejarSobre(evento.data, { via: 'bc' });
      bcActivo = true;
    } catch (e) {
      bc = null;
      bcActivo = false;
    }
  }
  actualizarEstadoConexion();

  (async () => {
    try {
      const modulo = await import(TRYSTERO_URL);
      const joinRoom = modulo.joinRoom || (modulo.default && modulo.default.joinRoom);
      if (typeof joinRoom !== 'function') throw new Error('joinRoom no disponible');
      roomTrystero = joinRoom({ appId: APP_ID }, codigo);

      for (const accion of ACCIONES) {
        try {
          accionesTrystero[accion] = roomTrystero.makeAction(accion);
          adaptarAccionTrystero(accionesTrystero[accion], accion);
        } catch (e) {}
      }

      if (typeof roomTrystero.onPeerJoin === 'function') {
        roomTrystero.onPeerJoin((arg) => {
          const { peerId, userId } = idPeerDe(arg);
          enviar('hola', datosPropios());
        });
      }
      if (typeof roomTrystero.onPeerLeave === 'function') {
        roomTrystero.onPeerLeave((arg) => {
          const { peerId, userId } = idPeerDe(arg);
          quitarPorPeer(peerId, userId);
        });
      }

      estadoTrystero = 'ok';
      actualizarEstadoConexion();
      enviar('hola', datosPropios());
    } catch (e) {
      estadoTrystero = 'fallo';
      actualizarEstadoConexion();
    }
  })();
}

function quitarPorPeer(peerId, userId) {
  if (!peerId && !userId) return;
  for (const [id, jugador] of jugadores) {
    if (id === miId) continue;
    if ((peerId && jugador.peerId === peerId) || (userId && jugador.userId === userId)) {
      jugadores.delete(id);
      break;
    }
  }
  renderTodo();
}

function actualizarEstadoConexion() {
  if (!enSala) return;
  const numJugadores = jugadores.size;
  const textoTry = estadoTrystero === 'ok' ? 'Conectado por internet' : estadoTrystero === 'fallo' ? 'Modo local (pestañas)' : 'Conectando…';
  els.estadoConexion.textContent = '📡 ' + textoTry + ' · 👥 Jugadores visibles: ' + numJugadores;
}

/* ---------------- Presencia ---------------- */

function datosPropios() {
  return { id: miId, nombre: miNombre, host: soyHost, emoji: miEmoji };
}

function registrarJugador(datos, meta) {
  if (!datos || typeof datos !== 'object') return;
  const id = datos.id || (meta && (meta.userId || meta.peerId)) || '';
  if (!id || id === miId) return;
  const anterior = jugadores.get(id);
  jugadores.set(id, {
    id,
    nombre: escaparNombre(datos.nombre || (anterior && anterior.nombre)),
    host: Boolean(datos.host),
    emoji: EMOJIS.includes(datos.emoji) ? datos.emoji : emojiPara(id),
    peerId: (meta && meta.peerId) || (anterior && anterior.peerId) || '',
    userId: (meta && meta.userId) || (anterior && anterior.userId) || '',
    lastSeen: Date.now()
  });
  renderTodo();
}

function nombreDe(id) {
  if (id === miId) return miNombre;
  const jugador = jugadores.get(id);
  return jugador ? jugador.nombre : 'Jugador/a';
}

function emojiDe(id) {
  if (id === miId) return miEmoji;
  const jugador = jugadores.get(id);
  return jugador ? jugador.emoji : emojiPara(id);
}

function hayOtros() {
  return jugadores.size > 1;
}

function purgarJugadores() {
  if (!enSala) return;
  const ahora = Date.now();
  let cambio = false;
  for (const [id, jugador] of jugadores) {
    if (id !== miId && ahora - jugador.lastSeen > 25000) {
      jugadores.delete(id);
      cambio = true;
    }
  }
  if (cambio) renderTodo();
}

/* ---------------- Protocolo del juego ---------------- */

function manejarAccion(accion, payload, meta) {
  switch (accion) {
    case 'hola': {
      registrarJugador(payload, meta);
      enviar('presente', datosPropios());
      if (soyHost && fase !== 'lobby') {
        enviar('empieza', { juego: 'has-sido-tu', ronda, pregunta: preguntaActual });
      }
      break;
    }
    case 'presente': {
      registrarJugador(payload, meta);
      break;
    }
    case 'empieza': {
      if (payload.juego && payload.juego !== 'has-sido-tu') return;
      if (typeof payload.ronda !== 'number' || !payload.pregunta) return;
      if (payload.ronda === ronda && fase !== 'lobby') return;
      if (payload.ronda < ronda) return;
      aplicarEmpieza(payload);
      break;
    }
    case 'voto': {
      if (!soyHost || fase !== 'votar') return;
      if (payload.ronda !== ronda) return;
      const votanteId = payload.id || (meta && (meta.userId || meta.peerId)) || '';
      if (!votanteId || !payload.objetivo) return;
      votosHost.set(votanteId, {
        objetivoId: payload.objetivo,
        objetivoNombre: payload.objetivoNombre || nombreDe(payload.objetivo),
        nombre: payload.nombre || nombreDe(votanteId)
      });
      renderTodo();
      comprobarRevelado();
      break;
    }
    case 'revela': {
      if (typeof payload.ronda !== 'number') return;
      if (payload.ronda < ronda) return;
      aplicarRevela(payload);
      break;
    }
  }
}

function elegirPregunta() {
  if (PREGUNTAS.length === 1) return PREGUNTAS[0];
  let pregunta = PREGUNTAS[Math.floor(Math.random() * PREGUNTAS.length)];
  while (pregunta === preguntaActual) {
    pregunta = PREGUNTAS[Math.floor(Math.random() * PREGUNTAS.length)];
  }
  return pregunta;
}

function aplicarEmpieza(datos) {
  ronda = datos.ronda;
  preguntaActual = datos.pregunta;
  fase = 'votar';
  miVoto = null;
  votosRevelados = [];
  if (soyHost) {
    votosHost.clear();
    esperadosHost = new Set(jugadores.keys());
    esperadosHost.add(miId);
  }
  renderTodo();
}

function empezarPartida() {
  if (!soyHost) return;
  const nuevaRonda = fase === 'lobby' ? 1 : ronda + 1;
  const payload = { juego: 'has-sido-tu', ronda: nuevaRonda, pregunta: elegirPregunta() };
  aplicarEmpieza(payload);
  enviar('empieza', payload);
}

function votar(objetivoId) {
  if (fase !== 'votar' || miVoto) return;
  miVoto = objetivoId;
  const objetivoNombre = nombreDe(objetivoId);
  enviar('voto', { ronda, objetivo: objetivoId, objetivoNombre, id: miId, nombre: miNombre });
  renderTodo();
  if (soyHost) {
    votosHost.set(miId, { objetivoId, objetivoNombre, nombre: miNombre });
    renderTodo();
    comprobarRevelado();
  }
}

function comprobarRevelado() {
  if (!soyHost || fase !== 'votar') return;
  if (esperadosHost.size === 0) esperadosHost = new Set(jugadores.keys());
  const todosHanVotado = [...esperadosHost].every((id) => votosHost.has(id));
  if (todosHanVotado && votosHost.size > 0) revelarAhora();
}

function revelarAhora() {
  if (!soyHost || fase !== 'votar') return;
  const votos = [...votosHost.entries()].map(([votanteId, voto]) => ({
    votanteId,
    votanteNombre: voto.nombre || nombreDe(votanteId),
    objetivoId: voto.objetivoId,
    objetivoNombre: voto.objetivoNombre || nombreDe(voto.objetivoId)
  }));
  const payload = { ronda, votos };
  aplicarRevela(payload);
  enviar('revela', payload);
}

function aplicarRevela(datos) {
  ronda = datos.ronda;
  fase = 'revelado';
  votosRevelados = Array.isArray(datos.votos) ? datos.votos : [];
  renderTodo();
}

/* ---------------- Render ---------------- */

function crearItemJugador(jugador) {
  const li = document.createElement('li');
  li.className = 'jugador-item';

  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.textContent = jugador.emoji;

  const nombre = document.createElement('span');
  nombre.className = 'nombre-jugador';
  nombre.textContent = jugador.nombre;

  const insignias = document.createElement('span');
  if (jugador.host) {
    const insignia = document.createElement('span');
    insignia.className = 'insignia-host';
    insignia.textContent = '👑 Anfitrión';
    insignias.appendChild(insignia);
  }
  if (jugador.id === miId) {
    const tu = document.createElement('span');
    tu.className = 'texto-secundario';
    tu.textContent = ' (Tú)';
    insignias.appendChild(tu);
  }

  li.append(avatar, nombre, insignias);
  return li;
}

function renderLobby() {
  els.listaJugadores.textContent = '';
  const lista = [...jugadores.values()].sort((a, b) => {
    if (a.host !== b.host) return a.host ? -1 : 1;
    if (a.id === miId) return -1;
    return a.nombre.localeCompare(b.nombre, 'es');
  });
  for (const jugador of lista) els.listaJugadores.appendChild(crearItemJugador(jugador));

  const sinConexion = enSala && !hayOtros() && Date.now() - entradaEn > 5000;
  els.avisoSinConexion.classList.toggle('oculto', !sinConexion);

  els.btnEmpezar.classList.toggle('oculto', !(soyHost && fase === 'lobby'));

  // Buscar si hay algún host activo en la lista
  const hayHostActivo = [...jugadores.values()].some(j => j.host);
  const esInvitadoLobby = !soyHost && fase === 'lobby';
  els.esperandoAnfitrion.classList.toggle('oculto', !esInvitadoLobby);
  if (els.btnAsumirHost) {
    els.btnAsumirHost.classList.toggle('oculto', !(esInvitadoLobby && !hayHostActivo));
  }

  if (esInvitadoLobby && hayHostActivo) {
    const hostObj = [...jugadores.values()].find(j => j.host);
    els.esperandoAnfitrion.textContent = '👑 Esperando a que ' + (hostObj ? hostObj.nombre : 'el anfitrión') + ' pulse «Empezar» en su pantalla…';
  } else if (esInvitadoLobby) {
    els.esperandoAnfitrion.textContent = 'No hay anfitrión en la sala todavía.';
  }
}

function renderVotacion() {
  els.listaVotacion.textContent = '';
  const lista = [...jugadores.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  for (const jugador of lista) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opcion-btn' + (miVoto === jugador.id ? ' elegida' : '');
    btn.textContent = jugador.emoji + ' ' + jugador.nombre;
    btn.disabled = fase !== 'votar' || Boolean(miVoto);
    btn.addEventListener('click', () => votar(jugador.id));
    els.listaVotacion.appendChild(btn);
  }
}

function renderRevela() {
  els.listaRecuento.textContent = '';
  els.listaVotosDetalle.textContent = '';
  if (fase !== 'revelado') return;

  if (votosRevelados.length === 0) {
    els.resultadoRevela.textContent = 'Sin votos esta vez. 🤷';
    return;
  }

  const recuento = new Map();
  for (const voto of votosRevelados) {
    const actual = recuento.get(voto.objetivoId) || {
      nombre: voto.objetivoNombre || nombreDe(voto.objetivoId),
      emoji: emojiDe(voto.objetivoId),
      votos: 0
    };
    actual.votos += 1;
    recuento.set(voto.objetivoId, actual);
  }
  const ordenado = [...recuento.values()].sort((a, b) => b.votos - a.votos || a.nombre.localeCompare(b.nombre, 'es'));
  const maximo = ordenado[0].votos;
  const ganadores = ordenado.filter((item) => item.votos === maximo);

  if (ganadores.length === 1) {
    els.resultadoRevela.textContent = '👉 ¡Has sido tú, ' + ganadores[0].nombre + '! 🎉';
  } else {
    els.resultadoRevela.textContent = '👉 ¡Empate! Ha sido ' + ganadores.map((g) => g.nombre).join(', ') + ' 🎉';
  }

  for (const item of ordenado) {
    const li = document.createElement('li');
    li.className = 'jugador-item' + (ganadores.some((g) => g.nombre === item.nombre) ? ' recuento-item ganador' : '');
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = item.emoji;
    const nombre = document.createElement('span');
    nombre.className = 'nombre-jugador';
    nombre.textContent = item.nombre;
    const badge = document.createElement('span');
    badge.className = 'insignia-host';
    badge.textContent = item.votos + ' voto' + (item.votos === 1 ? '' : 's');
    li.append(avatar, nombre, badge);
    els.listaRecuento.appendChild(li);
  }

  els.btnSiguiente.classList.toggle('oculto', !soyHost);
  els.esperandoSiguiente.classList.toggle('oculto', soyHost);
}

function renderJuego() {
  const enJuego = fase !== 'lobby';
  els.zonaJuego.classList.toggle('oculto', !enJuego);
  document.querySelector('.zona-sala').classList.toggle('oculto', enJuego);

  if (!enJuego) return;

  els.numRonda.textContent = String(ronda);
  els.pregunta.textContent = preguntaActual || '¿Preparados?';

  if (fase === 'votar') {
    els.panelRevela.classList.add('oculto');
    els.miVoto.classList.toggle('oculto', !miVoto);
    els.miVoto.textContent = miVoto ? '✅ Has votado a ' + nombreDe(miVoto) + '. Esperando a los demás…' : '';
    renderVotacion();
    if (soyHost) {
      const total = jugadores.size; // el mapa ya incluye al anfitrión
      const votados = votosHost.size;
      els.votosRecibidos.textContent = 'Votos recibidos: ' + votados + ' / ' + total;
      els.votosRecibidos.classList.remove('oculto');
      els.btnRevelarYa.classList.toggle('oculto', votados === 0);
    } else {
      els.votosRecibidos.classList.add('oculto');
      els.btnRevelarYa.classList.add('oculto');
    }
  } else if (fase === 'revelado') {
    els.panelRevela.classList.remove('oculto');
    els.miVoto.classList.add('oculto');
    els.votosRecibidos.classList.add('oculto');
    els.btnRevelarYa.classList.add('oculto');
    renderRevela();
  }
}

function renderTodo() {
  actualizarEstadoConexion();
  if (fase === 'lobby') {
    renderLobby();
  } else {
    renderJuego();
  }
}

/* ---------------- Entrar a la sala con persistencia ---------------- */

function enlaceDe(codigoSala) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('sala', codigoSala);
  return url.toString();
}

async function entrar({ esHost, codigoDestino }) {
  const nombre = escaparNombre(els.nombre.value);
  if (!String(els.nombre.value).trim()) {
    mostrarError('Escribe tu nombre para entrar en la sala.');
    els.nombre.focus();
    return;
  }
  const codigoFinal = normalizarCodigo(codigoDestino);
  if (!esCodigoValido(codigoFinal)) {
    mostrarError('Escribe un código válido, por ejemplo UVAS0482.');
    els.codigoUnirse.focus();
    return;
  }

  mostrarError('');
  miNombre = nombre;
  codigo = codigoFinal;
  soyHost = Boolean(esHost);
  enSala = true;
  entradaEn = Date.now();
  fase = 'lobby';
  ronda = 0;
  miVoto = null;
  votosHost.clear();
  esperadosHost.clear();
  jugadores.clear();

  // Persistencia POR PESTAÑA (sessionStorage): F5 recupera rol y sala sin
  // contaminar otras pestañas. En localStorage solo el nombre (comodidad).
  try {
    sessionStorage.setItem('nv-sala-nombre', miNombre);
    sessionStorage.setItem('nv-sala-codigo', codigo);
    sessionStorage.setItem('nv-sala-host', soyHost ? '1' : '0');
    localStorage.setItem('nv-sala-nombre', miNombre);
  } catch (e) {}

  jugadores.set(miId, { id: miId, nombre: miNombre, host: soyHost, emoji: miEmoji, peerId: '', userId: '', lastSeen: Date.now() });

  els.pantallaEntrar.classList.remove('activa');
  els.pantallaSala.classList.add('activa');
  els.codigoSala.textContent = codigo;
  els.enlaceSala.value = enlaceDe(codigo);
  try { history.replaceState({}, '', enlaceDe(codigo)); } catch (e) {}

  await iniciarTransporte();
  enviar('hola', datosPropios());
  renderTodo();
  mostrarToast('Has entrado en la sala ' + codigo + ' 🎉');

  setInterval(() => { if (enSala) enviar('presente', datosPropios()); }, 4000);
  setInterval(purgarJugadores, 5000);
}

/* ---------------- Eventos ---------------- */

els.btnCrear.addEventListener('click', () => entrar({ esHost: true, codigoDestino: generarCodigo() }));
els.btnUnirme.addEventListener('click', () => entrar({ esHost: false, codigoDestino: els.codigoUnirse.value }));

els.codigoUnirse.addEventListener('input', () => {
  els.codigoUnirse.value = normalizarCodigo(els.codigoUnirse.value);
});
els.nombre.addEventListener('keydown', (evento) => {
  if (evento.key !== 'Enter') return;
  const codigoEscrito = normalizarCodigo(els.codigoUnirse.value);
  entrar({ esHost: !codigoEscrito, codigoDestino: codigoEscrito || generarCodigo() });
});
els.codigoUnirse.addEventListener('keydown', (evento) => {
  if (evento.key === 'Enter') entrar({ esHost: false, codigoDestino: els.codigoUnirse.value });
});

els.btnCopiar.addEventListener('click', async () => {
  const enlace = els.enlaceSala.value;
  els.enlaceSala.focus();
  els.enlaceSala.select();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(enlace);
    } else {
      document.execCommand('copy');
    }
    mostrarToast('Enlace copiado 📋');
  } catch (e) {
    mostrarToast('Copia el enlace manualmente.');
  }
});

els.btnEmpezar.addEventListener('click', empezarPartida);
els.btnSiguiente.addEventListener('click', empezarPartida);
els.btnRevelarYa.addEventListener('click', revelarAhora);
els.btnAsumirHost.addEventListener('click', () => {
  soyHost = true;
  try { localStorage.setItem('nv-sala-host', '1'); } catch (e) {}
  enviar('presente', datosPropios());
  renderTodo();
  mostrarToast('¡Ahora eres el anfitrión 👑!');
});

els.btnSalir.addEventListener('click', () => {
  try {
    sessionStorage.removeItem('nv-sala-codigo');
    sessionStorage.removeItem('nv-sala-host');
    sessionStorage.removeItem('nv-sala-nombre');
  } catch (e) {}
  window.location.href = window.location.pathname;
});

/* ---------------- Arranque automático (recuperación por F5) ---------------- */

(function init() {
  const params = new URLSearchParams(window.location.search);
  const codigoUrl = normalizarCodigo(params.get('sala') || '');
  if (codigoUrl) {
    els.codigoUnirse.value = codigoUrl;
  }

  try {
    const nombreSesion = sessionStorage.getItem('nv-sala-nombre');
    const nombreGuardado = nombreSesion || localStorage.getItem('nv-sala-nombre');
    const codigoGuardado = sessionStorage.getItem('nv-sala-codigo');
    const hostGuardado = sessionStorage.getItem('nv-sala-host') === '1';
    if (nombreGuardado) els.nombre.value = nombreGuardado;

    // Recarga (F5) de una pestaña con sala activa: reconectar con SU rol.
    // Si la URL trae otra sala distinta, manda la URL (entrar como invitado).
    if (codigoGuardado && nombreGuardado && (codigoUrl === '' || codigoUrl === codigoGuardado)) {
      els.codigoUnirse.value = codigoGuardado;
      setTimeout(() => {
        entrar({ esHost: hostGuardado, codigoDestino: codigoGuardado });
      }, 200);
      return;
    }
  } catch (e) {}

  els.nombre.focus();
})();
