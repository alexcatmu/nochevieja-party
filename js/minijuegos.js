/*
 * Minijuegos de Nochevieja: define window.JUEGOS con 6 juegos.
 * Lee los datos de window.CONTENIDO si existen y usa valores por defecto
 * cortos si falta alguna lista. JS clásico, sin módulos.
 */
(function () {
  "use strict";

  /* ---------------- Datos por defecto (respaldo) ---------------- */

  var DEF_YO_NUNCA = [
    { texto: "He enviado un mensaje a la persona equivocada", nivel: "suave" },
    { texto: "He fingido saber la letra de una canción", nivel: "suave" },
    { texto: "He bailado en una fiesta sin conocer a casi nadie", nivel: "suave" },
    { texto: "He dicho que ya salía de casa y todavía estaba en pijama", nivel: "suave" },
    { texto: "He comido algo que se había caído al suelo", nivel: "fuerte" },
    { texto: "He perdido el móvil durante una fiesta", nivel: "fuerte" },
    { texto: "He brindado con la copa equivocada", nivel: "suave" }
  ];

  var DEF_QUE_PREFIERES = [
    { a: "Cantar en público", b: "Bailar en público" },
    { a: "Pasar Nochevieja en casa", b: "Pasarla fuera con amigos" },
    { a: "Comer las 12 uvas una a una", b: "Comerlas todas de golpe" },
    { a: "Ser el primero en brindar", b: "Ser el último en brindar" }
  ];

  var DEF_VERDAD = [
    "¿Cuál es tu vergüenza más graciosa de una fiesta?",
    "¿Qué canción bailas siempre aunque dices que no te gusta?",
    "¿Cuál fue tu último mensaje borrado?",
    "¿Quién de aquí crees que aguantará más esta noche?",
    "¿Qué fue lo primero que pensaste al llegar hoy?"
  ];

  var DEF_RETO = [
    "Canta el estribillo de tu canción favorita de fiesta durante 20 segundos.",
    "Imita a un presentador de las campanadas durante 15 segundos.",
    "Baila 15 segundos como si estuvieras en la pista de Nochevieja.",
    "Inventa un brindis de Año Nuevo en verso y dilo en voz alta."
  ];

  var DEF_TRIVIA = [
    {
      pregunta: "¿Cuántas uvas se comen tradicionalmente en Nochevieja en España?",
      opciones: ["10", "12", "14", "24"],
      correcta: 1,
      explicacion: "Se comen 12 uvas, una por cada campanada."
    },
    {
      pregunta: "¿Cuál es la capital de España?",
      opciones: ["Sevilla", "Valencia", "Madrid", "Bilbao"],
      correcta: 2,
      explicacion: "La capital de España es Madrid."
    },
    {
      pregunta: "¿Qué se hace al brindar?",
      opciones: ["Chocar las copas deseando algo bueno", "Servir la mesa", "Apagar las luces", "Comer rápido"],
      correcta: 0,
      explicacion: "Al brindar se chocan las copas expresando un deseo."
    },
    {
      pregunta: "¿De qué color suele ser la ropa interior de la suerte en Nochevieja?",
      opciones: ["Verde", "Azul", "Negro", "Rojo"],
      correcta: 3,
      explicacion: "El rojo se asocia tradicionalmente con la suerte."
    }
  ];

  /* ---------------- Utilidades generales ---------------- */

  var intervalosActivos = [];
  var ultimasClaves = {};
  var tokenRenders = 0;

  function claveAnteriorDe(juego) {
    return ultimasClaves[juego] || null;
  }

  function guardarClave(juego, clave) {
    if (clave) ultimasClaves[juego] = clave;
  }

  function crearIntervalo(fn, ms) {
    var id = setInterval(fn, ms);
    intervalosActivos.push(id);
    return id;
  }

  function detenerIntervalo(id) {
    clearInterval(id);
    var i = intervalosActivos.indexOf(id);
    if (i >= 0) intervalosActivos.splice(i, 1);
  }

  function detenerTodosIntervalos() {
    var copia = intervalosActivos.slice();
    intervalosActivos.length = 0;
    for (var i = 0; i < copia.length; i++) clearInterval(copia[i]);
  }

  function jugadoresDe(ctx) {
    if (ctx && Array.isArray(ctx.jugadores) && ctx.jugadores.length) {
      return ctx.jugadores.slice();
    }
    if (ctx && ctx.turno) return [ctx.turno];
    return ["Jugador 1"];
  }

  function turnoActual(ctx) {
    if (ctx && ctx.turno) return ctx.turno;
    return jugadoresDe(ctx)[0];
  }

  function vecino(ctx, desplazamiento) {
    var jugadores = jugadoresDe(ctx);
    if (jugadores.length <= 1) return turnoActual(ctx);
    var indice = jugadores.indexOf(turnoActual(ctx));
    if (indice < 0) indice = -1;
    var posicion = ((indice + desplazamiento) % jugadores.length + jugadores.length) % jugadores.length;
    return jugadores[posicion];
  }

  function beberSeguro(ctx, nombre, tragos) {
    if (ctx && typeof ctx.beber === "function") {
      ctx.beber(nombre, tragos || 1);
    }
  }

  function azarSeguro(ctx, arr) {
    if (!arr || !arr.length) return undefined;
    if (ctx && typeof ctx.azar === "function") {
      try {
        var valor = ctx.azar(arr);
        if (valor !== undefined && valor !== null) return valor;
      } catch (e) { /* se usa el azar propio como respaldo */ }
    }
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function elegirDistinta(ctx, lista, claveAnterior, obtenerClave) {
    if (!lista || !lista.length) return undefined;
    var candidata = azarSeguro(ctx, lista);
    var intentos = 0;
    while (lista.length > 1 && obtenerClave(candidata) === claveAnterior && intentos < 5) {
      candidata = azarSeguro(ctx, lista);
      intentos++;
    }
    return candidata;
  }

  function sinDuplicados(arr) {
    var vistos = {};
    var salida = [];
    arr.forEach(function (valor) {
      if (!vistos[valor]) {
        vistos[valor] = true;
        salida.push(valor);
      }
    });
    return salida;
  }

  /* ---------------- Datos de CONTENIDO (con respaldo) -------- */

  function obtenerLista(nombre, defecto) {
    var contenido = (typeof window !== "undefined" && window.CONTENIDO) ? window.CONTENIDO : null;
    if (contenido && Array.isArray(contenido[nombre]) && contenido[nombre].length) {
      return contenido[nombre];
    }
    return defecto;
  }

  function normalizarYoNunca(item) {
    if (typeof item === "string") return { texto: item, nivel: "suave" };
    if (item && typeof item === "object") {
      return {
        texto: item.texto || item.pregunta || item.enunciado || "Yo nunca nunca...",
        nivel: item.nivel || item.intensidad || "suave"
      };
    }
    return { texto: "Yo nunca nunca...", nivel: "suave" };
  }

  function normalizarQuePrefieres(item) {
    if (typeof item === "string") {
      var partes = item.split(/\s+o\s+/i);
      if (partes.length >= 2) return { a: partes[0], b: partes.slice(1).join(" o ") };
      return { a: item, b: "La otra opción" };
    }
    if (item && typeof item === "object") {
      var a = item.a || item.opcionA || item.opcion1 || item.izquierda || "";
      var b = item.b || item.opcionB || item.opcion2 || item.derecha || "";
      if ((!a || !b) && item.texto) {
        var p = String(item.texto).split(/\s+o\s+/i);
        if (p.length >= 2) { a = p[0]; b = p.slice(1).join(" o "); }
      }
      return { a: a || "Opción A", b: b || "Opción B" };
    }
    return { a: "Opción A", b: "Opción B" };
  }

  function normalizarVerdad(item) {
    if (typeof item === "string") return item;
    if (item && typeof item === "object") return item.texto || item.pregunta || "Cuenta algo divertido de ti.";
    return "Cuenta algo divertido de ti.";
  }

  function normalizarReto(item) {
    if (typeof item === "string") return item;
    if (item && typeof item === "object") return item.texto || item.pregunta || item.reto || "Haz un reto divertido ante el grupo.";
    return "Haz un reto divertido ante el grupo.";
  }

  function textoOpcion(opcion) {
    if (opcion && typeof opcion === "object") {
      return String(opcion.texto || opcion.label || opcion.nombre || opcion.a || "");
    }
    return String(opcion);
  }

  function indiceCorrecta(cruda, opciones) {
    var i;
    if (typeof cruda === "number" && isFinite(cruda)) {
      var n = Math.floor(cruda);
      if (n === 4) return 3;
      if (n >= 0 && n < opciones.length) return n;
      return 0;
    }
    if (typeof cruda === "string") {
      var limpio = cruda.trim();
      for (i = 0; i < opciones.length; i++) {
        if (opciones[i].trim().toLowerCase() === limpio.toLowerCase()) return i;
      }
      if (/^[A-Da-d]$/.test(limpio)) return limpio.toUpperCase().charCodeAt(0) - 65;
      if (/^\d+$/.test(limpio)) {
        var num = parseInt(limpio, 10);
        if (num === 4) return 3;
        if (num >= 0 && num < opciones.length) return num;
      }
    }
    return 0;
  }

  function normalizarTrivia(item) {
    var opcionesCrudas = (item && Array.isArray(item.opciones)) ? item.opciones : [];
    var opciones = opcionesCrudas.map(textoOpcion);
    var cruda = (item && item.correcta !== undefined) ? item.correcta : (item ? item.respuesta : undefined);
    return {
      pregunta: (item && (item.pregunta || item.texto)) || "Pregunta de trivia",
      opciones: opciones.length ? opciones : ["Opción A", "Opción B", "Opción C", "Opción D"],
      correctaIndice: indiceCorrecta(cruda, opciones.length ? opciones : ["Opción A", "Opción B", "Opción C", "Opción D"]),
      explicacion: (item && item.explicacion) || ""
    };
  }

  /* ---------------- Elementos de interfaz -------------------- */

  function crearElemento(etiqueta, clase, texto) {
    var el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto !== undefined) el.textContent = texto;
    return el;
  }

  function crearBoton(texto, clase, alPulsar) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = clase;
    b.textContent = texto;
    if (alPulsar) {
      b.addEventListener("click", alPulsar);
    }
    return b;
  }

  function tituloYTurno(contenedor, titulo, ctx) {
    contenedor.appendChild(crearElemento("p", "resultado", "Turno de: " + turnoActual(ctx)));
  }

  function botonPasarTurno(id, contenedor, ctx) {
    return crearBoton("Pasar turno", "btn btn-primario", function () {
      pasarYReiniciar(id, contenedor, ctx);
    });
  }

  function anadirNavegacion(contenedor, ctx, botonesExtra) {
    var caja = document.createElement("div");
    if (botonesExtra) {
      botonesExtra.forEach(function (b) { caja.appendChild(b); });
    }
    contenedor.appendChild(caja);
    return caja;
  }

  function pasarYReiniciar(id, contenedor, ctx) {
    detenerTodosIntervalos();
    if (ctx && typeof ctx.pasarTurno === "function") {
      try { ctx.pasarTurno(); } catch (e) { /* la app manda */ }
    }
    contenedor.innerHTML = "";
    if (window.JUEGOS && window.JUEGOS[id] && typeof window.JUEGOS[id].render === "function") {
      window.JUEGOS[id].render(contenedor, ctx);
    }
  }

  function anadirSelectorJugadores(zona, ctx, instruccion, alElegir) {
    zona.appendChild(crearElemento("p", "resultado", instruccion));
    var caja = document.createElement("div");
    zona.appendChild(caja);
    var botones = [];
    var yaElegido = false;
    jugadoresDe(ctx).forEach(function (nombre) {
      var b = crearBoton(nombre, "btn opcion-btn", function () {
        if (yaElegido) return;
        yaElegido = true;
        botones.forEach(function (x) { x.disabled = true; });
        alElegir(nombre);
      });
      botones.push(b);
      caja.appendChild(b);
    });
  }

  /* ---------------- Los 6 minijuegos ------------------------- */

  var JUEGOS = {

    "ruleta-shots": {
      titulo: "Ruleta de Shots",
      descripcion: "Gira la ruleta y asume lo que toque.",
      icono: "🍸",
      nivel: "fuerte",
      render: function (contenedor, ctx) {
        contenedor.innerHTML = "";
        detenerTodosIntervalos();

        var intervalo = null;
        var girando = false;
        var zona = null;
        var textoGrande = null;
        var botonGirar = null;
        var repartidos = [];

        var resultados = [
          { texto: "¡SHOT!", tipo: "bebe-turno", tragos: 1 },
          { texto: "Shot doble", tipo: "bebe-turno", tragos: 2 },
          { texto: "Beben todos", tipo: "beben-todos" },
          { texto: "Bebe el siguiente en la lista", tipo: "bebe-siguiente" },
          { texto: "Bebe el anterior en la lista", tipo: "bebe-anterior" },
          { texto: "¡Descansas!", tipo: "descansa" },
          { texto: "Reparte 2 shots", tipo: "reparte" },
          { texto: "El siguiente elige quién bebe", tipo: "elige" }
        ];

        function aplicarResultado(resultado) {
          var turno = turnoActual(ctx);
          if (resultado.tipo === "bebe-turno") {
            beberSeguro(ctx, turno, resultado.tragos || 1);
            return resultado.tragos === 2
              ? "¡Shot doble para " + turno + "!"
              : "¡Shot para " + turno + "!";
          }
          if (resultado.tipo === "beben-todos") {
            var todos = jugadoresDe(ctx);
            todos.forEach(function (nombre) { beberSeguro(ctx, nombre, 1); });
            return "Beben todos 1 shot: " + todos.join(", ") + ".";
          }
          if (resultado.tipo === "bebe-siguiente") {
            var sig = vecino(ctx, 1);
            beberSeguro(ctx, sig, 1);
            return sig + " (el siguiente en la lista) bebe 1 shot.";
          }
          if (resultado.tipo === "bebe-anterior") {
            var ant = vecino(ctx, -1);
            beberSeguro(ctx, ant, 1);
            return ant + " (el anterior en la lista) bebe 1 shot.";
          }
          return "¡Descansas! Nadie bebe en esta ronda.";
        }

        function anadirFinales(mensaje) {
          zona.innerHTML = "";
          zona.appendChild(crearElemento("p", "resultado", mensaje));
          var caja = document.createElement("div");
          caja.appendChild(crearBoton("Girar de nuevo", "btn btn-secundario", function () {
            pintar();
          }));
          zona.appendChild(caja);
        }

        function elegirParaRepartir() {
          var instruccion = repartidos.length === 0
            ? "Reparte 2 shots: toca al primer jugador."
            : "Shot repartido a " + repartidos[0] + ". Toca al segundo jugador:";
          anadirSelectorJugadores(zona, ctx, instruccion, function (nombre) {
            beberSeguro(ctx, nombre, 1);
            repartidos.push(nombre);
            if (repartidos.length < 2) {
              zona.innerHTML = "";
              elegirParaRepartir();
            } else {
              anadirFinales("Repartiste shots a " + repartidos.join(" y ") + ".");
            }
          });
        }

        function resolver(resultado) {
          girando = false;
          if (resultado.tipo === "reparte") {
            repartidos = [];
            zona.innerHTML = "";
            elegirParaRepartir();
            return;
          }
          if (resultado.tipo === "elige") {
            zona.innerHTML = "";
            var siguiente = vecino(ctx, 1);
            anadirSelectorJugadores(zona, ctx,
              "El siguiente (" + siguiente + ") elige quién bebe:",
              function (nombre) {
                beberSeguro(ctx, nombre, 1);
                anadirFinales(nombre + " bebe 1 shot.");
              });
            return;
          }
          anadirFinales(aplicarResultado(resultado));
        }

        function girar() {
          if (girando) return;
          girando = true;
          if (botonGirar) botonGirar.disabled = true;
          zona.innerHTML = "";
          var pasos = 0;
          intervalo = crearIntervalo(function () {
            var provisional = azarSeguro(ctx, resultados);
            if (provisional) textoGrande.textContent = provisional.texto;
            pasos++;
            if (pasos >= 12) {
              detenerIntervalo(intervalo);
              intervalo = null;
              var final = azarSeguro(ctx, resultados);
              if (final) textoGrande.textContent = final.texto;
              resolver(final);
            }
          }, 70);
        }

        function pintar() {
          if (intervalo) { detenerIntervalo(intervalo); intervalo = null; }
          girando = false;
          contenedor.innerHTML = "";
          tituloYTurno(contenedor, "Ruleta de Shots", ctx);
          textoGrande = crearElemento("p", "texto-grande ruleta", "¿Listo para girar? 🍸");
          contenedor.appendChild(textoGrande);
          zona = document.createElement("div");
          contenedor.appendChild(zona);
          botonGirar = crearBoton("Girar la ruleta", "btn btn-primario btn-grande", girar);
          zona.appendChild(botonGirar);
          anadirNavegacion(contenedor, ctx, [
            botonPasarTurno("ruleta-shots", contenedor, ctx)
          ]);
        }

        pintar();
      }
    },

    "yo-nunca": {
      titulo: "Yo Nunca Nunca",
      descripcion: "Di «yo nunca» y bebe quien sí lo haya hecho.",
      icono: "🤫",
      nivel: "fuerte",
      render: function (contenedor, ctx) {
        contenedor.innerHTML = "";
        detenerTodosIntervalos();

        var cartaActual = null;
        var zonaRespuesta = null;
        var botonSiguienteYo = null;
        var avisoSeleccion = null;
        var seleccionados = {};
        var ordenSeleccion = [];

        function nuevaCarta() {
          var todas = obtenerLista("yoNunca", DEF_YO_NUNCA).map(normalizarYoNunca);
          var filtradas = todas;
          var nivelCtx = (ctx && ctx.nivel) ? String(ctx.nivel).toLowerCase() : "";
          if (nivelCtx === "suave") {
            var suaves = todas.filter(function (c) {
              return String(c.nivel || "suave").toLowerCase() === "suave";
            });
            if (suaves.length) filtradas = suaves;
          } else if (nivelCtx === "fuerte") {
            var fuertes = todas.filter(function (c) {
              return String(c.nivel || "suave").toLowerCase() === "fuerte";
            });
            if (fuertes.length) filtradas = todas.concat(fuertes, fuertes);
          }
          cartaActual = elegirDistinta(ctx, filtradas, claveAnteriorDe("yo-nunca"), function (c) { return c.texto; });
          if (cartaActual) guardarClave("yo-nunca", cartaActual.texto);
          seleccionados = {};
          ordenSeleccion = [];
        }

        function mostrarNadie() {
          if (botonSiguienteYo) botonSiguienteYo.textContent = "Siguiente carta";
          zonaRespuesta.innerHTML = "";
          zonaRespuesta.appendChild(crearElemento("p", "resultado",
            "Nunca: nadie bebe. ¡A por la siguiente carta!"));
        }

        function mostrarSeleccion() {
          seleccionados = {};
          ordenSeleccion = [];
          zonaRespuesta.innerHTML = "";
          zonaRespuesta.appendChild(crearElemento("p", "resultado",
            "¿Quiénes lo han hecho? Tócalos para marcarlos y pulsa «Esos beben»."));
          var caja = document.createElement("div");
          jugadoresDe(ctx).forEach(function (nombre) {
            var b = crearBoton(nombre, "btn opcion-btn", function () {
              if (seleccionados[nombre]) {
                delete seleccionados[nombre];
                ordenSeleccion = ordenSeleccion.filter(function (n) { return n !== nombre; });
                b.className = "btn opcion-btn";
              } else {
                seleccionados[nombre] = true;
                ordenSeleccion.push(nombre);
                b.className = "btn opcion-btn btn-primario elegida";
              }
            });
            caja.appendChild(b);
          });
          zonaRespuesta.appendChild(caja);
          avisoSeleccion = crearElemento("p", "resultado", "");
          zonaRespuesta.appendChild(crearBoton("Esos beben", "btn btn-primario", function () {
            var elegidos = ordenSeleccion.slice();
            if (!elegidos.length) {
              if (avisoSeleccion) {
                avisoSeleccion.textContent = "No marcaste a nadie: nadie bebe. Marca al menos a un jugador.";
              }
              return;
            }
            if (botonSiguienteYo) botonSiguienteYo.textContent = "Siguiente carta";
            zonaRespuesta.innerHTML = "";
            elegidos.forEach(function (nombre) { beberSeguro(ctx, nombre, 1); });
            zonaRespuesta.appendChild(crearElemento("p", "resultado",
              elegidos.join(", ") + " beben 1 shot cada uno."));
          }));
          zonaRespuesta.appendChild(avisoSeleccion);
        }

        function pintar() {
          contenedor.innerHTML = "";
          if (!cartaActual) nuevaCarta();
          tituloYTurno(contenedor, "Yo Nunca Nunca", ctx);
          var nivelCarta = String(cartaActual.nivel || "suave").toLowerCase();
          var esFuerte = nivelCarta === "fuerte";
          contenedor.appendChild(crearElemento("span",
            esFuerte ? "tag-nivel fuerte" : "tag-nivel suave",
            esFuerte ? "Fuerte" : "Suave"));
          contenedor.appendChild(crearElemento("p", "resultado", "Yo nunca nunca..."));
          contenedor.appendChild(crearElemento("p", "texto-grande", cartaActual.texto));
          var caja = document.createElement("div");
          caja.appendChild(crearBoton("Yo sí lo he hecho", "btn btn-primario btn-grande", mostrarSeleccion));
          caja.appendChild(crearBoton("Nunca", "btn btn-secundario btn-grande", mostrarNadie));
          contenedor.appendChild(caja);
          zonaRespuesta = document.createElement("div");
          contenedor.appendChild(zonaRespuesta);
          botonSiguienteYo = crearBoton("Saltar sin beber", "btn btn-secundario", function () {
            nuevaCarta();
            pintar();
          });
          anadirNavegacion(contenedor, ctx, [
            botonSiguienteYo,
            botonPasarTurno("yo-nunca", contenedor, ctx)
          ]);
        }

        nuevaCarta();
        pintar();
      }
    },

    "que-prefieres": {
      titulo: "¿Qué prefieres?",
      descripcion: "Votad entre dos opciones: bebe la minoría.",
      icono: "🤔",
      nivel: "suave",
      render: function (contenedor, ctx) {
        contenedor.innerHTML = "";
        detenerTodosIntervalos();

        tokenRenders++;
        var miToken = tokenRenders;
        var cartaActual = null;
        var votosA = [];
        var votosB = [];
        var indiceVotador = 0;
        var terminada = false;
        var zonaRespuesta = null;
        var botonesOpcionQP = [];
        var infoVotacion = null;
        var infoA = null;
        var infoB = null;
        var btnTerminarQP = null;
        var votando = false;
        var ultimoVotoEn = 0;

        function ordenVotacion() {
          var jugadores = jugadoresDe(ctx);
          var indice = jugadores.indexOf(turnoActual(ctx));
          if (indice <= 0) return jugadores.slice();
          return jugadores.slice(indice).concat(jugadores.slice(0, indice));
        }

        function nuevaPregunta() {
          var lista = obtenerLista("quePrefieres", DEF_QUE_PREFIERES).map(normalizarQuePrefieres);
          cartaActual = elegirDistinta(ctx, lista, claveAnteriorDe("que-prefieres"), function (c) {
            return c.a + "|" + c.b;
          });
          if (cartaActual) guardarClave("que-prefieres", cartaActual.a + "|" + cartaActual.b);
          votosA = [];
          votosB = [];
          indiceVotador = 0;
          terminada = false;
          votando = false;
        }

        function textoInfo() {
          var orden = ordenVotacion();
          if (terminada) {
            return "Votación terminada. A: " + votosA.length + " votos · B: " + votosB.length + " votos.";
          }
          if (indiceVotador >= orden.length) {
            return "Todos han votado: pulsa «Terminar votación». A: " + votosA.length + " votos · B: " + votosB.length + " votos.";
          }
          return "Vota " + orden[indiceVotador] + ". A: " + votosA.length + " votos · B: " + votosB.length + " votos.";
        }

        function actualizarInfo() {
          if (infoVotacion) infoVotacion.textContent = textoInfo();
          if (infoA) infoA.textContent = "A (" + votosA.length + "): " + (votosA.join(", ") || "sin votos");
          if (infoB) infoB.textContent = "B (" + votosB.length + "): " + (votosB.join(", ") || "sin votos");
        }

        function votar(lado) {
          if (terminada) return;
          var orden = ordenVotacion();
          if (indiceVotador >= orden.length) return;
          var ahora = Date.now();
          if (votando || ahora - ultimoVotoEn < 400) return;
          votando = true;
          ultimoVotoEn = ahora;
          botonesOpcionQP.forEach(function (b) { b.disabled = true; });
          var votante = orden[indiceVotador];
          indiceVotador++;
          if (lado === "A") votosA.push(votante);
          else votosB.push(votante);
          actualizarInfo();
          setTimeout(function () {
            votando = false;
            if (miToken !== tokenRenders) return;
            if (terminada) return;
            pintar();
          }, 450);
        }

        function terminar() {
          if (terminada) return;
          terminada = true;
          var mensaje;
          if (votosA.length === votosB.length) {
            mensaje = "Empate: nadie bebe.";
          } else if (votosA.length < votosB.length) {
            var minoriaA = sinDuplicados(votosA);
            if (!minoriaA.length) {
              mensaje = "La minoría es la opción A (0 votos): nadie bebe.";
            } else {
              minoriaA.forEach(function (nombre) { beberSeguro(ctx, nombre, 1); });
              mensaje = "Bebe la minoría (A): " + minoriaA.join(", ") + " bebe 1 shot cada uno.";
            }
          } else {
            var minoriaB = sinDuplicados(votosB);
            if (!minoriaB.length) {
              mensaje = "La minoría es la opción B (0 votos): nadie bebe.";
            } else {
              minoriaB.forEach(function (nombre) { beberSeguro(ctx, nombre, 1); });
              mensaje = "Bebe la minoría (B): " + minoriaB.join(", ") + " bebe 1 shot cada uno.";
            }
          }
          pintar();
          zonaRespuesta.appendChild(crearElemento("p", "resultado", mensaje));
        }

        function pintar() {
          contenedor.innerHTML = "";
          if (!cartaActual) nuevaPregunta();
          tituloYTurno(contenedor, "¿Qué prefieres?", ctx);
          contenedor.appendChild(crearElemento("p", "texto-grande", "¿Qué prefieres?"));
          var orden = ordenVotacion();
          var bloqueadas = terminada || indiceVotador >= orden.length || votando;
          var caja = document.createElement("div");
          var btnA = crearBoton(cartaActual.a, "btn btn-primario btn-grande", function () { votar("A"); });
          var btnB = crearBoton(cartaActual.b, "btn btn-secundario btn-grande", function () { votar("B"); });
          btnA.disabled = bloqueadas;
          btnB.disabled = bloqueadas;
          botonesOpcionQP = [btnA, btnB];
          caja.appendChild(btnA);
          caja.appendChild(btnB);
          contenedor.appendChild(caja);

          infoVotacion = crearElemento("p", "resultado", textoInfo());
          contenedor.appendChild(infoVotacion);
          infoA = crearElemento("p", "resultado",
            "A (" + votosA.length + "): " + (votosA.join(", ") || "sin votos"));
          contenedor.appendChild(infoA);
          infoB = crearElemento("p", "resultado",
            "B (" + votosB.length + "): " + (votosB.join(", ") || "sin votos"));
          contenedor.appendChild(infoB);

          zonaRespuesta = document.createElement("div");
          contenedor.appendChild(zonaRespuesta);

          btnTerminarQP = crearBoton("Terminar votación", "btn btn-primario", terminar);
          btnTerminarQP.disabled = terminada;
          anadirNavegacion(contenedor, ctx, [
            btnTerminarQP,
            crearBoton("Siguiente pregunta", "btn btn-secundario", function () {
              nuevaPregunta();
              pintar();
            }),
            botonPasarTurno("que-prefieres", contenedor, ctx)
          ]);
        }

        nuevaPregunta();
        pintar();
      }
    },

    "verdad-o-shot": {
      titulo: "Verdad o Shot",
      descripcion: "Elige verdad o bebe un shot.",
      icono: "😳",
      nivel: "fuerte",
      render: function (contenedor, ctx) {
        contenedor.innerHTML = "";
        detenerTodosIntervalos();

        var zonaRespuesta = null;
        var eleccionHecha = false;

        function pintarResultadoShot() {
          contenedor.innerHTML = "";
          tituloYTurno(contenedor, "Verdad o Shot", ctx);
          contenedor.appendChild(crearElemento("p", "texto-grande",
            "¡Shot para " + turnoActual(ctx) + "! 🍸"));
          contenedor.appendChild(crearElemento("p", "resultado",
            turnoActual(ctx) + " bebe 1 shot. ¡Salud!"));
          anadirNavegacion(contenedor, ctx, [
            botonPasarTurno("verdad-o-shot", contenedor, ctx)
          ]);
        }

        function pintarVerdad() {
          var lista = obtenerLista("verdad", DEF_VERDAD).map(normalizarVerdad);
          var pregunta = elegirDistinta(ctx, lista, claveAnteriorDe("verdad-o-shot"), function (q) { return q; });
          if (pregunta) guardarClave("verdad-o-shot", pregunta);
          contenedor.innerHTML = "";
          tituloYTurno(contenedor, "Verdad o Shot", ctx);
          contenedor.appendChild(crearElemento("p", "resultado",
            "Verdad para " + turnoActual(ctx) + ":"));
          contenedor.appendChild(crearElemento("p", "texto-grande", pregunta));
          var yaEligio = false;
          var btnCumplida = null;
          var btnNoQuiero = null;
          var btnReto = null;
          var btnBeberShot = null;
          var caja = document.createElement("div");
          btnCumplida = crearBoton("Cumplida", "btn btn-primario btn-grande", function () {
            if (yaEligio) return;
            yaEligio = true;
            btnCumplida.disabled = true;
            if (btnNoQuiero) btnNoQuiero.disabled = true;
            pasarYReiniciar("verdad-o-shot", contenedor, ctx);
          });
          btnNoQuiero = crearBoton("No quiero responder", "btn btn-secundario", function () {
            if (yaEligio) return;
            yaEligio = true;
            btnNoQuiero.disabled = true;
            if (btnCumplida) btnCumplida.disabled = true;
            zonaRespuesta.innerHTML = "";
            zonaRespuesta.appendChild(crearElemento("p", "resultado",
              "Elige una vía: haz un reto o bebe un shot."));
            var cajaVias = document.createElement("div");
            btnReto = crearBoton("Hacer un reto", "btn btn-primario btn-grande", function () {
              if (btnReto.disabled) return;
              btnReto.disabled = true;
              if (btnBeberShot) btnBeberShot.disabled = true;
              var retos = obtenerLista("reto", DEF_RETO).map(normalizarReto);
              var reto = elegirDistinta(ctx, retos, claveAnteriorDe("verdad-o-shot-reto"), function (r) { return r; });
              if (reto) guardarClave("verdad-o-shot-reto", reto);
              zonaRespuesta.innerHTML = "";
              zonaRespuesta.appendChild(crearElemento("p", "resultado",
                "Reto para " + turnoActual(ctx) + ":"));
              zonaRespuesta.appendChild(crearElemento("p", "texto-grande", reto));
              zonaRespuesta.appendChild(crearBoton("Reto cumplido", "btn btn-primario btn-grande", function () {
                pasarYReiniciar("verdad-o-shot", contenedor, ctx);
              }));
            });
            btnBeberShot = crearBoton("Beber un shot", "btn btn-secundario btn-grande", function () {
              if (btnBeberShot.disabled) return;
              btnBeberShot.disabled = true;
              btnBeberShot.textContent = "Ya bebiste";
              if (btnReto) btnReto.disabled = true;
              beberSeguro(ctx, turnoActual(ctx), 1);
              zonaRespuesta.appendChild(crearElemento("p", "resultado",
                turnoActual(ctx) + " bebe 1 shot por no responder."));
            });
            cajaVias.appendChild(btnReto);
            cajaVias.appendChild(btnBeberShot);
            zonaRespuesta.appendChild(cajaVias);
          });
          caja.appendChild(btnCumplida);
          caja.appendChild(btnNoQuiero);
          contenedor.appendChild(caja);
          zonaRespuesta = document.createElement("div");
          contenedor.appendChild(zonaRespuesta);
          anadirNavegacion(contenedor, ctx, [
            botonPasarTurno("verdad-o-shot", contenedor, ctx)
          ]);
        }

        function pintarEleccion() {
          eleccionHecha = false;
          contenedor.innerHTML = "";
          tituloYTurno(contenedor, "Verdad o Shot", ctx);
          contenedor.appendChild(crearElemento("p", "texto-grande",
            "¿Verdad o shot, " + turnoActual(ctx) + "?"));
          var caja = document.createElement("div");
          var btnVerdad = null;
          var btnShot = null;
          btnVerdad = crearBoton("Verdad", "btn btn-primario btn-grande", function () {
            if (eleccionHecha) return;
            eleccionHecha = true;
            btnVerdad.disabled = true;
            if (btnShot) btnShot.disabled = true;
            pintarVerdad();
          });
          btnShot = crearBoton("Shot", "btn btn-secundario btn-grande", function () {
            if (eleccionHecha) return;
            eleccionHecha = true;
            btnShot.disabled = true;
            if (btnVerdad) btnVerdad.disabled = true;
            beberSeguro(ctx, turnoActual(ctx), 1);
            pintarResultadoShot();
          });
          caja.appendChild(btnVerdad);
          caja.appendChild(btnShot);
          contenedor.appendChild(caja);
          anadirNavegacion(contenedor, ctx, [
            botonPasarTurno("verdad-o-shot", contenedor, ctx)
          ]);
        }

        pintarEleccion();
      }
    },

    "dado-fiesta": {
      titulo: "Dado de Fiesta",
      descripcion: "Tira el dado y cumple lo que salga.",
      icono: "🎲",
      nivel: "suave",
      render: function (contenedor, ctx) {
        contenedor.innerHTML = "";
        detenerTodosIntervalos();

        var intervalo = null;
        var tirando = false;
        var textoDado = null;
        var zonaResultado = null;

        function resolver(cara) {
          zonaResultado.innerHTML = "";
          var turno = turnoActual(ctx);

          function finales(mensaje) {
            zonaResultado.appendChild(crearElemento("p", "resultado", mensaje));
            var caja = document.createElement("div");
            caja.appendChild(crearBoton("Tirar otra vez", "btn btn-secundario", function () {
              pintar();
            }));
            zonaResultado.appendChild(caja);
          }

          if (cara === 1) {
            finales("1: Descansas. Nadie bebe.");
          } else if (cara === 2) {
            var siguienteDado = vecino(ctx, 1);
            beberSeguro(ctx, siguienteDado, 1);
            finales("2: " + siguienteDado + ", el siguiente en la lista, bebe 1 shot.");
          } else if (cara === 3) {
            var resto = jugadoresDe(ctx).filter(function (n) { return n !== turno; });
            resto.forEach(function (nombre) { beberSeguro(ctx, nombre, 1); });
            finales(resto.length
              ? "3: Todos menos tú beben: " + resto.join(", ") + "."
              : "3: No hay nadie más en la lista: nadie bebe.");
          } else if (cara === 4) {
            beberSeguro(ctx, turno, 1);
            finales("4: ¡Shot para ti, " + turno + "!");
          } else if (cara === 5) {
            anadirSelectorJugadores(zonaResultado, ctx,
              "5: Elige a alguien que beba un shot:",
              function (nombre) {
                beberSeguro(ctx, nombre, 1);
                zonaResultado.innerHTML = "";
                finales(nombre + " bebe 1 shot.");
              });
          } else {
            var todos = jugadoresDe(ctx);
            todos.forEach(function (nombre) { beberSeguro(ctx, nombre, 1); });
            finales("6: ¡TODOS beben! " + todos.join(", ") + " bebe 1 shot.");
          }
        }

        function tirar() {
          if (tirando) return;
          tirando = true;
          zonaResultado.innerHTML = "";
          var caras = [1, 2, 3, 4, 5, 6];
          var pasos = 0;
          intervalo = crearIntervalo(function () {
            textoDado.textContent = "🎲 " + azarSeguro(ctx, caras);
            pasos++;
            if (pasos >= 10) {
              detenerIntervalo(intervalo);
              intervalo = null;
              var caraFinal = azarSeguro(ctx, caras);
              textoDado.textContent = "🎲 " + caraFinal;
              tirando = false;
              resolver(caraFinal);
            }
          }, 70);
        }

        function pintar() {
          if (intervalo) { detenerIntervalo(intervalo); intervalo = null; }
          tirando = false;
          contenedor.innerHTML = "";
          tituloYTurno(contenedor, "Dado de Fiesta", ctx);
          textoDado = crearElemento("p", "texto-grande dado", "Pulsa «Tirar el dado» 🎲");
          contenedor.appendChild(textoDado);
          zonaResultado = document.createElement("div");
          contenedor.appendChild(zonaResultado);
          zonaResultado.appendChild(crearBoton("Tirar el dado", "btn btn-primario btn-grande", tirar));
          anadirNavegacion(contenedor, ctx, [
            botonPasarTurno("dado-fiesta", contenedor, ctx)
          ]);
        }

        pintar();
      }
    },

    "trivia-borracho": {
      titulo: "Trivia Relámpago",
      descripcion: "Responde bien o bebe un shot.",
      icono: "🧠",
      nivel: "suave",
      render: function (contenedor, ctx) {
        contenedor.innerHTML = "";
        detenerTodosIntervalos();

        var preguntaActual = null;
        var respondida = false;
        var zonaResultado = null;
        var botonesActuales = [];
        var botonSiguienteTrivia = null;

        function nuevaPregunta() {
          var lista = obtenerLista("trivia", DEF_TRIVIA).map(normalizarTrivia);
          preguntaActual = elegirDistinta(ctx, lista, claveAnteriorDe("trivia-borracho"), function (p) { return p.pregunta; });
          if (preguntaActual) guardarClave("trivia-borracho", preguntaActual.pregunta);
          respondida = false;
          botonesActuales = [];
        }

        function responder(indiceElegido) {
          if (respondida || !preguntaActual) return;
          respondida = true;
          var correcta = preguntaActual.correctaIndice;
          botonesActuales.forEach(function (b, i) {
            b.disabled = true;
            if (i === correcta) b.className += " correcta";
          });
          var mensaje;
          if (indiceElegido === correcta) {
            mensaje = "¡Correcta! " + turnoActual(ctx) + " no bebe.";
          } else {
            if (botonesActuales[indiceElegido]) {
              botonesActuales[indiceElegido].className += " fallada";
            }
            beberSeguro(ctx, turnoActual(ctx), 1);
            mensaje = "Fallaste: " + turnoActual(ctx) + " bebe 1 shot.";
          }
          zonaResultado.innerHTML = "";
          zonaResultado.appendChild(crearElemento("p", "resultado", mensaje));
          if (preguntaActual.explicacion) {
            zonaResultado.appendChild(crearElemento("p", "resultado", preguntaActual.explicacion));
          }
          if (botonSiguienteTrivia) botonSiguienteTrivia.textContent = "Siguiente pregunta";
        }

        function pintar() {
          contenedor.innerHTML = "";
          if (!preguntaActual) nuevaPregunta();
          tituloYTurno(contenedor, "Trivia Relámpago", ctx);
          contenedor.appendChild(crearElemento("p", "texto-grande", preguntaActual.pregunta));
          var caja = document.createElement("div");
          botonesActuales = [];
          preguntaActual.opciones.forEach(function (opcion, indice) {
            var b = crearBoton(opcion, "btn opcion-btn", function () {
              responder(indice);
            });
            botonesActuales.push(b);
            caja.appendChild(b);
          });
          contenedor.appendChild(caja);
          zonaResultado = document.createElement("div");
          contenedor.appendChild(zonaResultado);
          botonSiguienteTrivia = crearBoton("Saltar sin beber", "btn btn-secundario", function () {
            nuevaPregunta();
            pintar();
          });
          anadirNavegacion(contenedor, ctx, [
            botonSiguienteTrivia,
            botonPasarTurno("trivia-borracho", contenedor, ctx)
          ]);
        }

        nuevaPregunta();
        pintar();
      }
    }
  };

  window.__detenerJuego = detenerTodosIntervalos;
  window.JUEGOS = JUEGOS;
})();
