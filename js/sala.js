/*
 * sala.js — Agente 6 (Sala multijugador) · 4 juegos simultáneos sin backend.
 *
 * Transporte: Trystero (P2P internet) + BroadcastChannel (reserva mismo navegador).
 * Persistencia POR PESTAÑA con sessionStorage: F5 recupera rol/sala/identidad
 * sin contaminar otras pestañas (miId único por pestaña).
 * idMsg ÚNICO por mensaje: si se repitiera, la deduplicación cegaría la sala.
 *
 * Protocolo: hola/presente {id,nombre,host,emoji} · empieza {juego,ronda,…}
 *            resp {ronda,juego,valor,id,nombre} · revela {juego,ronda,…}
 *
 * Juegos: has-sido-tu · trivia (CONTENIDO.trivia) · yo-nunca (CONTENIDO.yoNunca)
 *         impostor (palabra secreta derivada de una semilla en cada móvil).
 */

const TRYSTERO_URL = 'https://cdn.jsdelivr.net/npm/trystero@0.27.0/+esm';
const APP_ID = 'nochevieja-party-sala';
const ACCIONES = ['hola', 'presente', 'empieza', 'resp', 'revela', 'lobo', 'privado', 'estado'];
const JUEGOS_SALA = ['has-sido-tu', 'trivia', 'yo-nunca', 'impostor', 'lobo', 'vr', 'reflejos', 'charadas', 'emojis'];
const EMOJIS = ['🦊', '🐼', '🐸', '🦉', '🐙', '🐱', '🐶', '🦄', '🦁', '🐨'];

const PREGUNTAS_HAS = [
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
  '¿Quién es más probable que sea el primero/a en brindar?',
  '¿Quién es más probable que sobreviva a una película de terror?',
  '¿Quién es más probable que le toque la lotería y no se lo cuente a nadie?',
  '¿Quién es más probable que salga en las noticias por algo absurdo?',
  '¿Quién es más probable que se coma la última porción sin preguntar?',
  '¿Quién es más probable que acabe siendo profesor/a?',
  '¿Quién es más probable que monte su propio negocio?',
  '¿Quién es más probable que se vaya a vivir a otro país?',
  '¿Quién es más probable que se sepa de memoria una película entera?',
  '¿Quién es más probable que se gaste el sueldo en viajes?',
  '¿Quién es más probable que tenga el móvil sin batería a medianoche?',
  '¿Quién es más probable que gane un concurso de trivia?',
  '¿Quién es más probable que se quede hablando con desconocidos en una fiesta?',
  '¿Quién es más probable que se coma el turrón antes de Nochevieja?',
  '¿Quién es más probable que se convierta en el DJ oficial del grupo?',
  '¿Quién es más probable que se anime al karaoke sin que nadie lo pida?',
  '¿Quién es más probable que llore con un anuncio de Navidad?',
  '¿Quién es más probable que se pase la noche contando chistes malos?',
  '¿Quién es más probable que se eche la siesta después de comer?',
  '¿Quién es más probable que empiece la dieta el lunes y la deje el martes?',
  '¿Quién es más probable que se sepa todos los chismes del grupo?',
  '¿Quién es más probable que sea el último en enterarse de los planes?',
  '¿Quién es más probable que organice el próximo viaje del grupo?',
  '¿Quién es más probable que pierda el billete del tren?',
  '¿Quién es más probable que le hable a un desconocido en el ascensor?',
  '¿Quién es más probable que se haga crítico/a de cine?',
  '¿Quién es más probable que estrene serie nueva cada mes?',
  '¿Quién es más probable que se gaste una fortuna en palomitas de cine?',
  '¿Quién es más probable que escriba propósitos de Año Nuevo de verdad?',
  '¿Quién es más probable que empiece a felicitar el año 10 minutos antes?',
  '¿Quién es más probable que mande un audio de 5 minutos por WhatsApp?',
  '¿Quién es más probable que tenga mil fotos sin copia de seguridad?',
  '¿Quién es más probable que se quede dormido/a viendo las campanadas en la tele?',
  '¿Quién es más probable que se estrene la ropa del regalo ese mismo día?',
  '¿Quién es más probable que se apunte a todo y luego cancele?',
  '¿Quién es más probable que ponga música de los 2000 y se lo sepa todo?',
  '¿Quién es más probable que sobreviva una semana sin móvil?',
  '¿Quién es más probable que baile sobre una mesa?',
  '¿Quién es más probable que se sepa la coreografía de un villancico?',
  '¿Quién es más probable que abra los regalos antes de tiempo?',
  '¿Quién es más probable que le hable a la mascota como a una persona?',
  '¿Quién es más probable que pida comida a domicilio tres veces por semana?',
  '¿Quién es más probable que se sepa el menú de su restaurante favorito?',
  '¿Quién es más probable que se eche una siesta en la playa?',
  '¿Quién es más probable que se apunte a un maratón de películas de miedo?',
  '¿Quién es más probable que cante en el coche a pleno pulmón?',
  '¿Quién es más probable que tenga 2000 fotos sin mirar?',
  '¿Quién es más probable que se compre ropa y no la estrene nunca?',
  '¿Quién es más probable que se sepa todos los chismes del trabajo o de clase?',
  '¿Quién es más probable que se convierta en crítico gastronómico?',
  '¿Quién es más probable que pida extra de picante y se arrepienta?',
  '¿Quién es más probable que se caiga en la pista de hielo?',
  '¿Quién es más probable que se sepa inglés viendo series?',
  '¿Quién es más probable que tenga el armario a punto de explotar?',
  '¿Quién es más probable que pierda el paraguas el mismo día que lo compra?',
  '¿Quién es más probable que haga cola por unas zapatillas de edición limitada?',
  '¿Quién es más probable que se apunte a un concurso de televisión?',
  '¿Quién es más probable que se sepa el número de teléfono de su casa de la infancia?',
  '¿Quién es más probable que sea el fotógrafo oficial de cada salida?',
  '¿Quién es más probable que pida el plato del día sin mirar la carta?',
  '¿Quién es más probable que se duerma con la luz encendida?',
  '¿Quién es más probable que cocine solo tres platos pero perfectos?',
  '¿Quién es más probable que se tape los ojos en las películas de miedo?',
  '¿Quién es más probable que llegue el primero a todos lados?',
  '¿Quién es más probable que se apunte a clases de baile de forma repentina?',
  '¿Quién es más probable que gane un concurso de karaoke?',
  '¿Quién es más probable que se sepa canciones en tres idiomas?',
  '¿Quién es más probable que hiciera colecciones de pequeño/a?',
  '¿Quién es más probable que se sepa el reparto completo de su serie favorita?',
  '¿Quién es más probable que triunfe con una cuenta de cocina?',
  '¿Quién es más probable que se duerma en el sofá a las diez?',
  '¿Quién es más probable que vaya de compras y vuelva solo/a con comida?',
  '¿Quién es más probable que se sepa todos los atajos del teclado?',
  '¿Quién es más probable que arregle tu ordenador en cinco minutos?',
  '¿Quién es más probable que se apunte a un viaje improvisado mañana mismo?',
  '¿Quién es más probable que tenga un plan B para todo?',
  '¿Quién es más probable que se sepa las estadísticas de su equipo?',
  '¿Quién es más probable que abra la ventana en pleno invierno?'
];

const PAREJAS_IMPOSTOR = [
  ['Uvas', 'Aceitunas'],
  ['Campanadas', 'Despertador'],
  ['Roscón de Reyes', 'Tarta de cumpleaños'],
  ['Champán', 'Zumo de uva'],
  ['Propósito de Año Nuevo', 'Lista de la compra'],
  ['Fuegos artificiales', 'Petardos'],
  ['Cuenta atrás', 'Ascensor'],
  ['Sobremesa', 'Cola del cine'],
  ['Villancico', 'Canción del anuncio'],
  ['Confeti', 'Serrín'],
  ['Copa de cava', 'Vaso de agua'],
  ['Brindis', 'Choque de cinco'],
  ['Medianoche', 'Amanecer'],
  ['Calendario nuevo', 'Agenda del instituto'],
  ['Playa', 'Piscina'],
  ['Nieve', 'Arena'],
  ['Pizza', 'Empanada'],
  ['Netflix', 'Cine'],
  ['Gato', 'Conejo'],
  ['Tren', 'Tranvía'],
  ['Sombrero', 'Bufanda'],
  ['Cumpleaños', 'Boda'],
  ['Globo', 'Dron'],
  ['Café', 'Té'],
  ['Escalera', 'Ascensor'],
  ['Reloj', 'Cronómetro'],
  ['Flan', 'Natilla'],
  ['Micrófono', 'Cepillo de dientes'],
  ['Bicicleta', 'Patinete'],
  ['Teatro', 'Concierto'],
  ['Bolígrafo', 'Lápiz'],
  ['Gafas de sol', 'Gafas graduadas'],
  ['Tostada', 'Bizcocho'],
  ['Aurora', 'Atardecer'],
  ['Karaoke', 'Concierto'],
  ['Ducha', 'Bañera'],
  ['Vacaciones', 'Puente festivo'],
  ['Escoba', 'Aspirador'],
  ['Termómetro', 'Mando a distancia'],
  ['Puzzle', 'Sopa de letras'],
  ['Cabaña', 'Tienda de campaña'],
  ['Nieve', 'Hielo'],
  ['Boda', 'Bautizo'],
  ['Zapatillas de casa', 'Calcetines'],
  ['Cercanías', 'Metro'],
  ['Almuerzo', 'Cena'],
  ['Sombrilla', 'Paraguas'],
  ['Vela', 'Linterna'],
  ['Foto Polaroid', 'Selfie']
];

// 🎉 Party Cacahuetes retirado por decisión del grupo; lo sustituye 🔥 Verdad o Reto.

// Trivia de la sala: temas variados (ciencia, cine, música, deporte, mundo…).
// Formato {pregunta, opciones[4], correcta (índice), explicacion}.
const TRIVIA_SALA = [
  { pregunta: '¿Cuántos jugadores de un equipo de baloncesto están en pista?', opciones: ['5', '6', '7', '4'], correcta: 0, explicacion: 'Cinco por equipo en pista.' },
  { pregunta: '¿Cuál es el río más caudaloso del mundo?', opciones: ['Nilo', 'Amazonas', 'Yangtsé', 'Misisipi'], correcta: 1, explicacion: 'El Amazonas mueve más agua que ningún otro.' },
  { pregunta: '¿Cuánto dura un partido de fútbol en tiempo reglamentario?', opciones: ['80 min', '90 min', '100 min', '120 min'], correcta: 1, explicacion: 'Dos partes de 45 minutos.' },
  { pregunta: '¿Qué planeta es conocido como el planeta rojo?', opciones: ['Venus', 'Marte', 'Júpiter', 'Mercurio'], correcta: 1, explicacion: 'Por el óxido de hierro de su superficie.' },
  { pregunta: '¿Cuántos corazones tiene un pulpo?', opciones: ['1', '2', '3', '4'], correcta: 2, explicacion: 'Dos branquiales y uno sistémico.' },
  { pregunta: '¿Cuál es el océano más grande?', opciones: ['Atlántico', 'Índico', 'Pacífico', 'Ártico'], correcta: 2, explicacion: 'Cubre un tercio del planeta.' },
  { pregunta: '¿Quién pintó la Mona Lisa?', opciones: ['Miguel Ángel', 'Rafael', 'Leonardo da Vinci', 'Dalí'], correcta: 2, explicacion: 'Está en el Louvre.' },
  { pregunta: '¿Cuántos colores tiene el arcoíris?', opciones: ['5', '6', '7', '8'], correcta: 2, explicacion: 'Rojo, naranja, amarillo, verde, azul, añil y violeta.' },
  { pregunta: '¿Cuál es el país más grande del mundo?', opciones: ['Canadá', 'China', 'Rusia', 'EE. UU.'], correcta: 2, explicacion: 'Rusia, con 17 millones de km².' },
  { pregunta: '¿Cuál es el mamífero más rápido en tierra?', opciones: ['León', 'Guepardo', 'Caballo', 'Antílope'], correcta: 1, explicacion: 'Hasta 110 km/h en carreras cortas.' },
  { pregunta: '¿Cuántos huesos tiene aproximadamente un adulto?', opciones: ['150', '186', '206', '256'], correcta: 2, explicacion: 'Los bebés tienen más: se van fusionando.' },
  { pregunta: '¿Cuál es la capital de Australia?', opciones: ['Sídney', 'Melbourne', 'Canberra', 'Perth'], correcta: 2, explicacion: 'Canberra, solución de compromiso entre Sídney y Melbourne.' },
  { pregunta: '¿Qué instrumento tiene 88 teclas?', opciones: ['Órgano', 'Piano', 'Acordeón', 'Clavicémbalo'], correcta: 1, explicacion: '52 blancas y 36 negras.' },
  { pregunta: '¿Cuántos jugadores de voleibol hay por equipo en pista?', opciones: ['5', '6', '7', '8'], correcta: 1, explicacion: 'Seis, con rotaciones.' },
  { pregunta: '¿Qué metal es líquido a temperatura ambiente?', opciones: ['Plomo', 'Mercurio', 'Estaño', 'Zinc'], correcta: 1, explicacion: 'Por eso se usaba en los termómetros.' },
  { pregunta: '¿Quién escribió «Don Quijote»?', opciones: ['Lope de Vega', 'Cervantes', 'Quevedo', 'Góngora'], correcta: 1, explicacion: 'Miguel de Cervantes, 1605.' },
  { pregunta: '¿Cuántos días tiene febrero en un año bisiesto?', opciones: ['28', '29', '30', '31'], correcta: 1, explicacion: 'Cada 4 años, casi siempre.' },
  { pregunta: '¿Qué ave no vuela pero nada a gran velocidad?', opciones: ['Avestruz', 'Pingüino', 'Emú', 'Kiwi'], correcta: 1, explicacion: 'Sus alas le sirven de aletas.' },
  { pregunta: '¿Qué gas absorben las plantas para hacer la fotosíntesis?', opciones: ['Oxígeno', 'Nitrógeno', 'Dióxido de carbono', 'Hidrógeno'], correcta: 2, explicacion: 'Y liberan oxígeno.' },
  { pregunta: '¿Cuántos kilómetros tiene una maratón oficial?', opciones: ['21', '35', '42,195', '50'], correcta: 2, explicacion: '42,195 km desde 1921.' },
  { pregunta: '¿Cuál es el idioma con más hablantes nativos?', opciones: ['Inglés', 'Español', 'Mandarín', 'Hindi'], correcta: 2, explicacion: 'El mandarín, por población.' },
  { pregunta: '¿Qué banda británica cantó «Hey Jude»?', opciones: ['The Rolling Stones', 'The Beatles', 'Queen', 'Pink Floyd'], correcta: 1, explicacion: 'The Beatles, en 1968.' },
  { pregunta: '¿Cuántas cuerdas tiene una guitarra española estándar?', opciones: ['4', '5', '6', '7'], correcta: 2, explicacion: 'Seis: E-A-D-G-B-E.' },
  { pregunta: '¿En qué continente está Egipto?', opciones: ['Asia', 'África', 'Oceanía', 'Europa'], correcta: 1, explicacion: 'El Sinaí es el puente hacia Asia.' },
  { pregunta: '¿Cuál es el desierto cálido más grande del mundo?', opciones: ['Gobi', 'Atacama', 'Sáhara', 'Kalahari'], correcta: 2, explicacion: 'El Sáhara, casi del tamaño de EE. UU.' },
  { pregunta: '¿Cuántos satélites naturales tiene la Tierra?', opciones: ['0', '1', '2', '3'], correcta: 1, explicacion: 'La Luna.' },
  { pregunta: '¿Qué vitamina fabrica nuestro cuerpo con el sol?', opciones: ['Vitamina A', 'Vitamina B12', 'Vitamina C', 'Vitamina D'], correcta: 3, explicacion: 'Por eso «tomar el sol» es importante.' },
  { pregunta: '¿En qué deporte brilló Roger Federer?', opciones: ['Golf', 'Tenis', 'Criquet', 'Pádel'], correcta: 1, explicacion: '20 Grand Slams.' },
  { pregunta: '¿Cómo se llama nuestra galaxia?', opciones: ['Andrómeda', 'Vía Láctea', 'Triángulo', 'Sombrero'], correcta: 1, explicacion: 'Andrómeda es la vecina grande.' },
  { pregunta: 'Según la tradición, ¿cuántos reyes magos había?', opciones: ['2', '3', '4', '7'], correcta: 1, explicacion: 'Melchor, Gaspar y Baltasar.' },
  { pregunta: '¿Qué fruta se come 12 veces en Nochevieja en España?', opciones: ['Manzanas', 'Uvas', 'Mandarinas', 'Cerezas'], correcta: 1, explicacion: 'Una por campanada desde 1909.' },
  { pregunta: '¿En qué año cayó el Muro de Berlín?', opciones: ['1985', '1989', '1991', '1993'], correcta: 1, explicacion: 'El 9 de noviembre de 1989.' },
  { pregunta: '¿Cuál es el animal nacional de China?', opciones: ['Tigre', 'Panda gigante', 'Oso pardo', 'Koala'], correcta: 1, explicacion: 'El panda, tesoro nacional.' },
  { pregunta: '¿Cuántos minutos tiene un cuarto de hora?', opciones: ['10', '15', '20', '25'], correcta: 1, explicacion: '60 dividido entre 4.' },
  { pregunta: '¿Qué toca un baterista?', opciones: ['Batería', 'Trompeta', 'Violín', 'Flauta'], correcta: 0, explicacion: 'Con baquetas y mucho ritmo.' },
  { pregunta: '¿Cuál es la montaña más alta del mundo?', opciones: ['K2', 'Everest', 'Mont Blanc', 'Kilimanjaro'], correcta: 1, explicacion: '8.849 metros.' },
  { pregunta: '¿En qué fecha es Nochevieja?', opciones: ['24 de diciembre', '31 de diciembre', '5 de enero', '1 de enero'], correcta: 1, explicacion: 'La última noche del año.' },
  { pregunta: '¿Cuántos lados tiene un hexágono?', opciones: ['5', '6', '7', '8'], correcta: 1, explicacion: 'Hexa = seis.' },
  { pregunta: '¿Qué ave es símbolo de la paz?', opciones: ['Águila', 'Paloma', 'Gaviota', 'Búho'], correcta: 1, explicacion: 'Gracias a Picasso y su paloma de la paz.' },
  { pregunta: '¿Qué planeta está más cerca del Sol?', opciones: ['Venus', 'Mercurio', 'Tierra', 'Marte'], correcta: 1, explicacion: 'Mercurio, a 58 millones de km.' },
  { pregunta: '¿Quién escribió «Harry Potter»?', opciones: ['Stephen King', 'J.K. Rowling', 'J.R.R. Tolkien', 'George R.R. Martin'], correcta: 1, explicacion: 'Publicada en 1997.' },
  { pregunta: '¿Cuál es el país con más habitantes?', opciones: ['China', 'India', 'EE. UU.', 'Indonesia'], correcta: 1, explicacion: 'India superó a China en 2023.' },
  { pregunta: '¿Cuántas patas tiene una araña?', opciones: ['6', '8', '10', '12'], correcta: 1, explicacion: 'Ocho, por eso son arácnidos.' },
  { pregunta: '¿Qué gas domina la atmósfera terrestre?', opciones: ['Oxígeno', 'Nitrógeno', 'CO₂', 'Argón'], correcta: 1, explicacion: 'Nitrógeno, un 78%.' },
  { pregunta: '¿Cuál es el océano más pequeño?', opciones: ['Atlántico', 'Índico', 'Ártico', 'Pacífico'], correcta: 2, explicacion: 'El Ártico, rodeando el polo norte.' },
  { pregunta: '¿Quién pintó el techo de la Capilla Sixtina?', opciones: ['Leonardo', 'Miguel Ángel', 'Rafael', 'Botticelli'], correcta: 1, explicacion: 'Entre 1508 y 1512.' },
  { pregunta: '¿Cuántos jugadores por equipo en un saque inicial de fútbol?', opciones: ['10', '11', '12', '9'], correcta: 1, explicacion: 'Once, incluido el portero.' },
  { pregunta: '¿Cuál es la moneda de Japón?', opciones: ['Yuan', 'Won', 'Yen', 'Rupia'], correcta: 2, explicacion: 'El yen (¥).' },
  { pregunta: '¿Qué animal es famoso por su memoria?', opciones: ['Delfín', 'Elefante', 'Loro', 'Perro'], correcta: 1, explicacion: '«Memoria de elefante».' },
  { pregunta: '¿Cuántas notas musicales hay?', opciones: ['5', '6', '7', '8'], correcta: 2, explicacion: 'Do, re, mi, fa, sol, la, si.' },
  { pregunta: '¿Qué río pasa por París?', opciones: ['Támesis', 'Sena', 'Rin', 'Loira'], correcta: 1, explicacion: 'El Sena, con sus bouquinistes.' },
  { pregunta: '¿Cuánto tarda la Luna en dar la vuelta a la Tierra (aprox.)?', opciones: ['7 días', '14 días', '28 días', '365 días'], correcta: 2, explicacion: 'Un mes lunar, 27,3 días.' },
  { pregunta: '¿Quién propuso la teoría de la relatividad?', opciones: ['Newton', 'Einstein', 'Bohr', 'Galileo'], correcta: 1, explicacion: 'Albert Einstein, 1905 y 1915.' },
  { pregunta: '¿En qué deporte brilló Michael Jordan?', opciones: ['Béisbol', 'Baloncesto', 'Fútbol americano', 'Golf'], correcta: 1, explicacion: 'Seis anillos con los Bulls.' },
  { pregunta: '¿Cuántos anillos tiene el símbolo olímpico?', opciones: ['4', '5', '6', '7'], correcta: 1, explicacion: 'Cinco, uno por continente.' },
  { pregunta: '¿Cuál es la capital de Canadá?', opciones: ['Toronto', 'Vancouver', 'Ottawa', 'Montreal'], correcta: 2, explicacion: 'Ottawa, elegida por paz entre ingleses y franceses.' },
  { pregunta: '¿Cuántas cuerdas tiene un violín?', opciones: ['3', '4', '5', '6'], correcta: 1, explicacion: 'Sol, re, la, mi.' },
  { pregunta: '¿Cuánto es 9 × 8?', opciones: ['63', '72', '81', '64'], correcta: 1, explicacion: '72, sin calculadora 😉' },
  { pregunta: '¿Qué órgano bombea la sangre?', opciones: ['Pulmón', 'Hígado', 'Corazón', 'Riñón'], correcta: 2, explicacion: 'Unos 100.000 latidos al día.' },
  { pregunta: '¿Cuál es la estrella más cercana a la Tierra?', opciones: ['La Luna', 'Sirio', 'El Sol', 'Vega'], correcta: 2, explicacion: 'El Sol: 150 millones de km.' },
  { pregunta: '¿Cuánto vale un tiro libre anotado en baloncesto?', opciones: ['1', '2', '3', '4'], correcta: 0, explicacion: 'Un punto.' },
  { pregunta: '¿Cuál es el mamífero más grande del mundo?', opciones: ['Elefante africano', 'Ballena azul', 'Orca', 'Tiburón blanco'], correcta: 1, explicacion: 'Hasta 30 metros y 180 toneladas.' },
  { pregunta: '¿Cuántos elementos tiene la tabla periódica (aprox.)?', opciones: ['98', '108', '118', '128'], correcta: 2, explicacion: '118 confirmados.' },
  { pregunta: '¿Quién escribió «El señor de los anillos»?', opciones: ['J.K. Rowling', 'J.R.R. Tolkien', 'G.R.R. Martin', 'C.S. Lewis'], correcta: 1, explicacion: 'Tolkien, publicada en 1954.' },
  { pregunta: '¿Cuál es el hueso más largo del cuerpo humano?', opciones: ['Fémur', 'Húmero', 'Tibia', 'Radio'], correcta: 0, explicacion: 'Un cuarto de tu altura.' },
  { pregunta: '¿En qué país nació el flamenco?', opciones: ['Portugal', 'España', 'México', 'Argentina'], correcta: 1, explicacion: 'Andalucía, patrimonio de la humanidad.' },
  { pregunta: '¿Qué día se celebra Nochebuena?', opciones: ['24 de diciembre', '25 de diciembre', '31 de diciembre', '28 de diciembre'], correcta: 0, explicacion: 'La víspera de Navidad.' },
  { pregunta: '¿De qué país es originaria la tradición del árbol de Navidad?', opciones: ['Italia', 'Alemania', 'Francia', 'Noruega'], correcta: 1, explicacion: 'Del siglo XVI en Alemania.' },
  { pregunta: '¿Qué animales tiran del trineo de Santa Claus?', opciones: ['Renos', 'Caballos', 'Ponis', 'Alces'], correcta: 0, explicacion: 'Nueve renos, con Rudolph a la cabeza.' },
  { pregunta: '¿Cuál es el postre típico del día de Reyes en España?', opciones: ['Turrón', 'Polvorones', 'Roscón', 'Mazapán'], correcta: 2, explicacion: 'Con sorpresa y corona incluidas.' }
];

// Yo Nunca extra para la sala (seguro y divertido).
const YN_SALA = [
  'Yo nunca me he dormido en el cine.',
  'Yo nunca he cantado en la ducha.',
  'Yo nunca he mentido sobre haber hecho los deberes.',
  'Yo nunca me he caído delante de mucha gente.',
  'Yo nunca he hablado dormido/a.',
  'Yo nunca me he reído sin poder parar en un silencio total.',
  'Yo nunca he intentado aprender un baile de TikTok.',
  'Yo nunca me he perdido con el GPS puesto.',
  'Yo nunca he comido pizza fría al día siguiente.',
  'Yo nunca he enviado un mensaje a la persona equivocada.',
  'Yo nunca he fingido saber de qué hablaban en una conversación.',
  'Yo nunca he practicado un discurso delante del espejo.',
  'Yo nunca me he quedado hasta ver amanecer.',
  'Yo nunca he probado un alimento raro por una apuesta.',
  'Yo nunca he cantado karaoke en público.',
  'Yo nunca me he disfrazado de algo ridículo.',
  'Yo nunca he llorado con una película animada.',
  'Yo nunca me he apuntado al gimnasio en enero para dejarlo en febrero.',
  'Yo nunca he dicho «última» y me quedé tres más.',
  'Yo nunca he perdido el tren o el autobús por llegar tarde.',
  'Yo nunca me he reído de mi propio chiste sin que se riera nadie más.',
  'Yo nunca he visto una serie entera en un solo día.',
  'Yo nunca me he presentado un día tarde por mirar mal la fecha.',
  'Yo nunca he comprado un regalo delante de quien lo recibía.',
  'Yo nunca he ido a trabajar o a clase en pijama.',
  'Yo nunca me he quedado sin batería en plena fiesta.',
  'Yo nunca he hecho la compra a las 3 de la madrugada.',
  'Yo nunca he exagerado un poco mi currículum.',
  'Yo nunca me he perdido en mi propia ciudad.',
  'Yo nunca he hablado con acento de otro país sin darme cuenta.',
  'Yo nunca he intentado cocinar algo complicado y he acabado pidiendo comida a domicilio.',
  'Yo nunca he visto la misma película más de cinco veces.',
  'Yo nunca he cantado en el coche hasta quedarme ronco/a.',
  'Yo nunca me he comprado ropa para una ocasión y la he estrenado meses después.',
  'Yo nunca he puesto una alarma y la he apagado sin darme cuenta.',
  'Yo nunca me he ido de excursión y me he olvidado la comida.',
  'Yo nunca he dormido una siesta de más de tres horas.',
  'Yo nunca he escrito un diario.',
  'Yo nunca he hecho un pícnic en el salón.',
  'Yo nunca he bailado con el secador como micrófono.',
  'Yo nunca he pedido un plato solo por cómo sonaba su nombre.',
  'Yo nunca me he cortado el pelo y me he arrepentido a la semana.',
  'Yo nunca he empezado una serie nueva en plena época de exámenes.',
  'Yo nunca he dicho «ya salgo» estando en la ducha.',
  'Yo nunca he probado una receta de internet que me saliera a la primera.',
  'Yo nunca he ido a la playa en invierno.',
  'Yo nunca me he montado en los tiovivos siendo adulto/a.',
  'Yo nunca he hecho cola una hora por probar un sitio de moda.',
  'Yo nunca he grabado un vídeo bailando sin publicarlo.',
  'Yo nunca me he aprendido un truco de magia de pequeño/a.',
  'Yo nunca he escrito una carta a los Reyes Magos siendo adulto/a.',
  'Yo nunca he celebrado mi cumpleaños dos veces.'
];

const FALLBACK_TRIVIA = [
  { pregunta: '¿Cuántas uvas se comen tradicionalmente en Nochevieja?', opciones: ['10', '12', '9', '13'], correcta: 1, explicacion: 'Una por campanada.' },
  { pregunta: '¿Qué país empezó la tradición de las 12 uvas?', opciones: ['México', 'Italia', 'España', 'Portugal'], correcta: 2, explicacion: 'España, hace más de un siglo.' },
  { pregunta: '¿En qué ciudad suenan las campanadas más famosas de España?', opciones: ['Barcelona', 'Madrid', 'Sevilla', 'Valencia'], correcta: 1, explicacion: 'Puerta del Sol, Madrid.' }
];

const FALLBACK_YN = [
  'Yo nunca me he quedado dormido/a en una fiesta.',
  'Yo nunca he dicho que iba a dormir pronto y me quedé hasta las 6.',
  'Yo nunca he cantado en karaoke.',
  'Yo nunca he probado las uvas de la sorte.'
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
  selectorJuegos: $('selector-juegos'),
  esperandoAnfitrion: $('esperando-anfitrion'),
  btnAsumirHost: $('btn-asumir-host'),
  btnSalir: $('btn-salir'),
  // has-sido-tu
  zonaJuego: $('zona-juego'),
  numRonda: $('num-ronda'),
  pregunta: $('pregunta'),
  listaVotacion: $('lista-votacion'),
  miVoto: $('mi-voto'),
  votosRecibidos: $('votos-recibidos'),
  panelRevela: $('panel-revela'),
  resultadoRevela: $('resultado-revela'),
  listaRecuento: $('lista-recuento'),
  listaVotosDetalle: $('lista-votos-detalle'),
  // trivia
  zonaTrivia: $('zona-trivia'),
  triviaRonda: $('trivia-ronda'),
  triviaPregunta: $('trivia-pregunta'),
  triviaOpciones: $('trivia-opciones'),
  triviaMi: $('trivia-mi'),
  triviaEstado: $('trivia-estado'),
  triviaPanel: $('trivia-panel'),
  triviaCorrecta: $('trivia-correcta'),
  triviaExplicacion: $('trivia-explicacion'),
  triviaMarcador: $('trivia-marcador'),
  // yo-nunca
  zonaYonunca: $('zona-yonunca'),
  ynRonda: $('yn-ronda'),
  ynFrase: $('yn-frase'),
  ynBotones: $('yn-botones'),
  ynMi: $('yn-mi'),
  ynEstado: $('yn-estado'),
  ynPanel: $('yn-panel'),
  ynHecho: $('yn-hecho'),
  ynNunca: $('yn-nunca'),
  // impostor
  zonaImpostor: $('zona-impostor'),
  impRonda: $('imp-ronda'),
  impFase1: $('imp-fase1'),
  impRol: $('imp-rol'),
  impPalabra: $('imp-palabra'),
  impListo: $('imp-listo'),
  impVoto: $('imp-voto'),
  impBotones: $('imp-botones'),
  impMi: $('imp-mi'),
  impEstado: $('imp-estado'),
  impPanel: $('imp-panel'),
  impResultado: $('imp-resultado'),
  impPalabras: $('imp-palabras'),
  impRecuento: $('imp-recuento'),
  // el lobo
  zonaLobo: $('zona-lobo'),
  loboRol: $('lobo-rol'),
  loboRolTexto: $('lobo-rol-texto'),
  loboRolInfo: $('lobo-rol-info'),
  loboFaseTexto: $('lobo-fase-texto'),
  loboNarracion: $('lobo-narracion'),
  loboPrivado: $('lobo-privado'),
  loboAcciones: $('lobo-acciones'),
  loboEstado: $('lobo-estado'),
  loboHost: $('lobo-host'),
  loboBtnFase: $('lobo-btn-fase'),
  loboFin: $('lobo-fin'),
  loboFinTexto: $('lobo-fin-texto'),
  // verdad o reto
  zonaVr: $('zona-vr'),
  vrTurno: $('vr-turno'),
  vrInstruccion: $('vr-instruccion'),
  vrElegir: $('vr-elegir'),
  vrVerdad: $('vr-verdad'),
  vrReto: $('vr-reto'),
  vrCarta: $('vr-carta'),
  vrJugadorBotones: $('vr-jugador-botones'),
  vrHecho: $('vr-hecho'),
  vrSaltar: $('vr-saltar'),
  vrEstado: $('vr-estado'),
  // duelos de reflejos
  zonaReflejos: $('zona-reflejos'),
  reflejosPanel: $('reflejos-panel'),
  reflejosInstruccion: $('reflejos-instruccion'),
  reflejosBotones: $('reflejos-botones'),
  reflejosBtn: $('reflejos-btn'),
  reflejosResultado: $('reflejos-resultado'),
  reflejosHost: $('reflejos-host'),
  reflejosNuevo: $('reflejos-nuevo'),
  reflejosMarcador: $('reflejos-marcador'),
  // charadas 2.0
  zonaCharadas: $('zona-charadas'),
  charadasActor: $('charadas-actor'),
  charadasCarta: $('charadas-carta'),
  charadasInstruccion: $('charadas-instruccion'),
  charadasOpciones: $('charadas-opciones'),
  charadasInput: $('charadas-input'),
  charadasEnviar: $('charadas-enviar'),
  charadasEstado: $('charadas-estado'),
  charadasPanelRevela: $('charadas-panel-revela'),
  charadasRevela: $('charadas-revela'),
  charadasDetalle: $('charadas-detalle'),
  charadasHost: $('charadas-host'),
  charadasSiguiente: $('charadas-siguiente'),
  // películas en emojis
  zonaEmojis: $('zona-emojis'),
  emojisRonda: $('emojis-ronda'),
  emojisPuzzle: $('emojis-puzzle'),
  emojisInput: $('emojis-input'),
  emojisEnviar: $('emojis-enviar'),
  emojisMi: $('emojis-mi'),
  emojisEstado: $('emojis-estado'),
  emojisPanel: $('emojis-panel'),
  emojisCorrecta: $('emojis-correcta'),
  emojisRespuestas: $('emojis-respuestas'),
  emojisHost: $('emojis-host'),
  emojisRevelar: $('emojis-revelar'),
  emojisSiguiente: $('emojis-siguiente'),
  // controles
  btnRevelarYa: $('btn-revelar-ya'),
  btnSiguiente: $('btn-siguiente'),
  btnTerminar: $('btn-terminar'),
  esperandoSiguiente: $('esperando-siguiente'),
  toast: $('toast')
};

function nuevoIdPestana() {
  // sessionStorage: sobrevive a F5 pero es ÚNICO por pestaña.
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

function hashStr(s) {
  let h = 0;
  const texto = String(s || '');
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) >>> 0;
  return h;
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

/* ---------------- Estado ---------------- */

const miId = nuevoIdPestana();
let miNombre = '';
let miEmoji = emojiPara(miId);
let codigo = '';
let soyHost = false;
let enSala = false;
let entradaEn = 0;

let fase = 'lobby';            // 'lobby' | 'votar' | 'revelado'
let juegoActual = null;        // null | 'has-sido-tu' | 'trivia' | 'yo-nunca' | 'impostor'
let ronda = 0;
let ultimoEmpieza = null;      // último payload empieza recibido/creado (reenvío a rezagados)
let miRespuesta = null;        // respuesta propia de la ronda (valor genérico)
let impPalabraVista = false;   // impostor: fase 1 → 2
let revelaActual = null;
let marcador = {};             // trivia: id -> puntos (host autoridad, difundido en revela)
let correctaHost = null;       // host/trivia: {idx, explicacion}
let usados = {};               // índices usados por banco para no repetir
let rondasTotales = 10;        // rondas de «Has sido tú» (elige el anfitrión: 5/10/15)
// Estado de El Lobo (común a host e invitados)
let miRolLobo = null;          // 'lobo' | 'vidente' | 'aldeano'
let vivoLobo = true;
let faseLobo = 'noche';        // 'noche' | 'dia' | 'votar' | 'ajusticiado' | 'fin'
let loboMuertos = [];
let loboUltimo = null;         // {id, rol} del último caído
let privadoLobo = '';          // visión del vidente
let loboHecha = false;         // acción de la fase ya enviada
let loboNarracion = '';        // guion que el anfitrión lee en voz alta
let loboRolesFin = null;       // roles revelados al terminar la partida (público)
// Estado host de El Lobo
let loboH = null;              // {fase, muertos, roles, matado, rondaL, finTexto}
// Estados host de reflejos / charadas / emojis
let hostReflejosH = null;      // {taps: Map, timer}
let hostCharadasH = null;      // {votos: Map, revelado}
let hostEmojisH = null;        // {correcta, respuestas: Map}
// Noche de El Lobo (host): control de acciones silenciosas
let loboNocheH = null;         // {lunaVotos:Set, seerAsked, senalEnviada, senalTimer}
// Estado de Verdad o Reto
let vrTurnoId = null;          // id del jugador en turno
let vrCarta = null;            // {tipo: 'verdad'|'reto', texto} | null
let vrNota = null;             // nota del turno anterior (saltos, etc.)
// Duelos de reflejos
let refFase = 'espera';        // 'rojo' | 'verde' | 'resultado'
let refGreenAt = 0;
let refTimer = null;
let refHecho = false;
let refUltimo = null;          // {ganadorId, mejor, resultados:[{nombre,ms,broma}]}
// Charadas 2.0
let chActorId = null;
let chVoto = null;
let chRevela = null;           // {correcta, aciertos:[], votos:[]}
// Películas en emojis
let emEnviado = null;
let emRevela = null;           // {respuestas:[], correcta}

const respuestasHost = new Map(); // votanteId -> {valor, nombre}
let esperadosHost = new Set();

const jugadores = new Map(); // id -> {id, nombre, host, emoji, peerId, userId, lastSeen}
const mensajesVistos = new Set();

let bc = null;
let bcActivo = false;
let roomTrystero = null;
const accionesTrystero = {};
let estadoTrystero = 'cargando';

/* ---------------- Bancos de contenido ---------------- */

function bancoTrivia() {
  const compacto = (window.TRIVIA_BANCO || []).concat(window.TRIVIA_BANCO2 || []).map((t) => ({
    pregunta: t[0], opciones: t[1], correcta: t[2], explicacion: ''
  }));
  const c = (window.CONTENIDO && window.CONTENIDO.trivia) || [];
  return TRIVIA_SALA.concat(compacto, c.length ? c : FALLBACK_TRIVIA);
}

function bancoYonunca() {
  const c = (window.CONTENIDO && window.CONTENIDO.yoNunca) || [];
  const textos = c.map((item) => (typeof item === 'string' ? item : item.texto)).filter(Boolean);
  return YN_SALA.concat(window.YN_BANCO || [], window.YN_BANCO2 || [], textos.length ? textos : FALLBACK_YN);
}

function bancoHas() {
  return PREGUNTAS_HAS.concat(window.HAS_BANCO || [], window.HAS_BANCO2 || []);
}

function bancoParejas() {
  return PAREJAS_IMPOSTOR.concat(window.PAREJAS_BANCO || [], window.PAREJAS_BANCO2 || [], window.PAREJAS_BANCO3 || []);
}

function bancoVrVerdad() {
  const c = (window.CONTENIDO && window.CONTENIDO.verdad) || [];
  return (window.VERDAD_EXTRA || []).concat(window.VERDAD_BANCO2 || [], c);
}

function bancoVrReto() {
  const c = (window.CONTENIDO && window.CONTENIDO.reto) || [];
  return (window.RETO_EXTRA || []).concat(window.RETO_BANCO2 || [], c);
}

function elegirSinRepetir(banco, clave) {
  if (!Array.isArray(banco) || banco.length === 0) return null;
  if (!usados[clave] || usados[clave].length >= banco.length) usados[clave] = [];
  const libres = banco.map((_, i) => i).filter((i) => !usados[clave].includes(i));
  const idx = libres[Math.floor(Math.random() * libres.length)];
  usados[clave].push(idx);
  return { idx, item: banco[idx] };
}

/* ---------------- Transporte común ---------------- */

function nuevoIdMensaje() {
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
        roomTrystero.onPeerJoin(() => enviar('hola', datosPropios()));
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
  const textoTry = estadoTrystero === 'ok' ? 'Conectado por internet' : estadoTrystero === 'fallo' ? 'Modo local (pestañas)' : 'Conectando…';
  els.estadoConexion.textContent = '📡 ' + textoTry + ' · 👥 Jugadores visibles: ' + jugadores.size;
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
  // Avatar único: si el emoji ya lo lleva otro, asigna el primero libre
  const usados = new Set([...jugadores.values()].map((j) => j.emoji));
  let emoji = EMOJIS.includes(datos.emoji) ? datos.emoji : emojiPara(id);
  if (usados.has(emoji)) {
    emoji = EMOJIS.find((e) => !usados.has(e)) || emojiPara(id);
  }
  jugadores.set(id, {
    id,
    nombre: escaparNombre(datos.nombre || (anterior && anterior.nombre)),
    host: Boolean(datos.host),
    emoji,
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

/* ---------------- Motor genérico de rondas ---------------- */

function idsOrdenados() {
  return [...jugadores.keys()].sort();
}

function empezarJuego(juego) {
  if (!soyHost) return;
  const nuevaRonda = fase === 'lobby' ? 1 : ronda + 1;
  if (nuevaRonda === 1) marcador = {}; // partida nueva: marcador a cero
  const base = { juego, ronda: nuevaRonda };
  // Identificador de partida: permite al host que recarga descartar rondas obsoletas.
  base.partida = (nuevaRonda === 1 || !ultimoEmpieza || !ultimoEmpieza.partida)
    ? nuevoIdMensaje()
    : ultimoEmpieza.partida;

  if (juego === 'has-sido-tu') {
    base.pregunta = elegirSinRepetir(bancoHas(), 'has').item;
    base.rondasTotales = rondasTotales;
  } else if (juego === 'trivia') {
    const t = elegirSinRepetir(bancoTrivia(), 'trivia').item;
    base.pregunta = t.pregunta;
    base.opciones = (t.opciones || []).slice(0, 4);
    base.correctaIdx = Number(t.correcta);
    base.explicacion = t.explicacion || '';
  } else if (juego === 'yo-nunca') {
    base.frase = elegirSinRepetir(bancoYonunca(), 'yonunca').item;
  } else if (juego === 'impostor') {
    const pareja = elegirSinRepetir(bancoParejas(), 'imp').item;
    base.seed = nuevoIdMensaje();
    base.ids = idsOrdenados();
    base.pareja = pareja;
  } else if (juego === 'lobo') {
    const idsLobo = idsOrdenados();
    if (idsLobo.length < 4) {
      mostrarToast('El Lobo necesita al menos 4 jugadores 🐺');
      return;
    }
    base.seed = nuevoIdMensaje();
    base.ids = idsLobo;
    base.config = configLobo(idsLobo.length);
    base.narracion = '🌙 Todos cerrad los ojos… Es de noche en el pueblo. 🐺 Lobos: abridlos y elegid EN SILENCIO a vuestra víctima en vuestro móvil. Cuando todos hayáis elegido, el anfitrión recibirá una señal. 🔮 Vidente: esta noche también puedes usar tu visión.';
  } else if (juego === 'vr') {
    base.orden = idsOrdenados();
    base.idx = 0;
  } else if (juego === 'reflejos') {
    base.delayMs = 2000 + Math.floor(Math.random() * 4000);
    hostReflejosH = { taps: new Map(), timer: null };
    // Failsafe: si nadie toca en 25 s, cierra el duelo solo (R-07)
    hostReflejosH.timer = setTimeout(() => {
      if (hostReflejosH && hostReflejosH.taps.size === 0) cerrarDuelo(true);
    }, 25000);
  } else if (juego === 'charadas') {
    base.orden = idsOrdenados();
    base.idx = 0;
    base.seed = nuevoIdMensaje();
    hostCharadasH = { votos: new Map(), revelado: false };
  } else if (juego === 'emojis') {
    const item = elegirSinRepetir(bancoEmojis(), 'emojis');
    base.emojis = item.item.e;
    hostEmojisH = { correcta: item.item.a, respuestas: new Map() };
  }

  ultimoEmpieza = base;
  enviar('empieza', base);
  aplicarEmpieza(base);
}

function reenviarEstado() {
  // Sincronización para quien entra tarde o recarga (F5): cualquiera que
  // tenga la ronda en curso la reenvía tal cual (payloads son idempotentes).
  if (fase !== 'lobby' && ultimoEmpieza) {
    enviar('empieza', ultimoEmpieza);
  }
}

function refrescarOrden() {
  // En juegos por turnos (vr, charadas): si entra alguien nuevo, se actualiza
  // el orden manteniendo al actor actual si sigue presente, y se re-difunde.
  if (!ultimoEmpieza || !Array.isArray(ultimoEmpieza.orden)) return;
  if (juegoActual !== 'vr' && juegoActual !== 'charadas') { reenviarEstado(); return; }
  const nueva = idsOrdenados();
  const vieja = ultimoEmpieza.orden;
  const igual = nueva.length === vieja.length && nueva.every((id, i) => id === vieja[i]);
  if (igual) { reenviarEstado(); return; }
  const idxViejo = typeof ultimoEmpieza.idx === 'number' ? ultimoEmpieza.idx : 0;
  const actorViejo = vieja[idxViejo % vieja.length];
  let idx = nueva.indexOf(actorViejo);
  if (idx < 0) idx = 0;
  ultimoEmpieza.orden = nueva;
  ultimoEmpieza.idx = idx;
  reenviarEstado();
}

function configLobo(n) {
  return { nLobos: n >= 7 ? 2 : 1, conVidente: n >= 5 };
}

function rolesLobo(ids, seed, config) {
  const ranking = ids
    .map((id) => ({ id, h: hashStr(seed + '|' + id) }))
    .sort((a, b) => a.h - b.h || a.id.localeCompare(b.id));
  const roles = new Map();
  ranking.forEach((r, i) => {
    if (i < config.nLobos) roles.set(r.id, 'lobo');
    else if (config.conVidente && i === config.nLobos) roles.set(r.id, 'vidente');
    else roles.set(r.id, 'aldeano');
  });
  return roles;
}

function nombreRolLobo(rol) {
  return rol === 'lobo' ? '🐺 LOBO' : rol === 'vidente' ? '🔮 VIDENTE' : '👨‍🌾 ALDEANO';
}

function aplicarEmpieza(datos) {
  juegoActual = datos.juego;
  ronda = datos.ronda;
  ultimoEmpieza = datos;
  try {
    sessionStorage.setItem('nv-sala-partida', datos.partida || '');
    sessionStorage.setItem('nv-sala-ronda', String(datos.ronda || 0));
    sessionStorage.setItem('nv-sala-juego', datos.juego || '');
  } catch (e) {}
  if (datos.ronda === 1) marcador = {};
  if (typeof datos.rondasTotales === 'number') rondasTotales = datos.rondasTotales;
  correctaHost = juegoActual === 'trivia' && typeof datos.correctaIdx === 'number'
    ? { idx: datos.correctaIdx, explicacion: datos.explicacion || '' }
    : null;
  if (juegoActual === 'vr') {
    vrTurnoId = (datos.orden && datos.orden[datos.idx]) || null;
    vrCarta = null;
  }
  if (juegoActual === 'reflejos') {
    programarVerdeReflejos(datos.delayMs);
    refUltimo = null;
  }
  if (juegoActual === 'charadas') {
    chVoto = null;
    chRevela = null;
  }
  if (juegoActual === 'emojis') {
    emEnviado = null;
    emRevela = null;
    if (els.emojisInput) els.emojisInput.value = '';
  }
  if (juegoActual === 'lobo') {
    miRolLobo = rolesLobo(datos.ids, datos.seed, datos.config).get(miId) || 'aldeano';
    vivoLobo = true;
    faseLobo = 'noche';
    loboMuertos = [];
    loboUltimo = null;
    privadoLobo = '';
    loboHecha = false;
    loboNarracion = datos.narracion || '';
    if (soyHost) {
      loboH = {
        fase: 'noche',
        muertos: [],
        roles: rolesLobo(datos.ids, datos.seed, datos.config),
        matado: null,
        rondaL: 1,
        finTexto: null,
        senalRecibida: false
      };
      prepararNocheHost();
    }
  } else {
    miRolLobo = null;
    loboH = null;
  }
  fase = 'votar';
  miRespuesta = null;
  impPalabraVista = false;
  revelaActual = null;
  if (soyHost) {
    respuestasHost.clear();
    esperadosHost = new Set(jugadores.keys());
    esperadosHost.add(miId);
  }
  renderTodo();
}

function aplicarLobby() {
  fase = 'lobby';
  juegoActual = null;
  ultimoEmpieza = null;
  revelaActual = null;
  miRespuesta = null;
  ronda = 0;
  try { sessionStorage.setItem('nv-sala-partida', ''); sessionStorage.setItem('nv-sala-ronda', '0'); sessionStorage.setItem('nv-sala-juego', ''); } catch (e) {}
  if (soyHost) { respuestasHost.clear(); marcador = {}; }
  renderTodo();
}

function enviarRespuesta(valor) {
  if (fase !== 'votar' || miRespuesta !== null || valor === null || valor === undefined) return;
  miRespuesta = valor;
  enviar('resp', { ronda, juego: juegoActual, valor, id: miId, nombre: miNombre });
  if (soyHost) {
    respuestasHost.set(miId, { valor, nombre: miNombre });
    renderTodo();
    comprobarTodasLasRespuestas();
  } else {
    renderTodo();
  }
}

function comprobarTodasLasRespuestas() {
  if (!soyHost || fase !== 'votar') return;
  if (esperadosHost.size === 0) esperadosHost = new Set(jugadores.keys());
  esperadosHost.add(miId);
  const todos = [...esperadosHost].every((id) => respuestasHost.has(id));
  // No revelar si el anfitrión está solo en la ronda: mejor esperar al resto
  // (para pruebas en solitario está el botón «Revelar ya»).
  if (todos && respuestasHost.size > 0 && esperadosHost.size >= 2) revelarJuego();
}

function revelarJuego() {
  if (!soyHost || fase !== 'votar') return;
  const respuestas = [...respuestasHost.entries()].map(([id, r]) => ({
    id, nombre: r.nombre || nombreDe(id), valor: r.valor
  }));

  let payload = { juego: juegoActual, ronda };

  if (juegoActual === 'has-sido-tu') {
    payload.votos = respuestas.map((r) => ({
      votanteId: r.id, votanteNombre: r.nombre,
      objetivoId: r.valor, objetivoNombre: nombreDe(r.valor)
    }));
    // Puntuación estilo «¡Ese eres tú!» (PlayStation): el más votado +2
    // y +1 a cada quien votó a la mayoría. Empates: todos los empatados +2.
    const recuentoRonda = new Map();
    for (const r of respuestas) {
      recuentoRonda.set(r.valor, (recuentoRonda.get(r.valor) || 0) + 1);
    }
    let maxVotos = 0;
    for (const n of recuentoRonda.values()) maxVotos = Math.max(maxVotos, n);
    const ganadores = [...recuentoRonda.entries()].filter(([, n]) => n === maxVotos).map(([id]) => id);
    const puntosRonda = {};
    for (const idG of ganadores) puntosRonda[idG] = (puntosRonda[idG] || 0) + 2;
    for (const r of respuestas) {
      if (ganadores.includes(r.valor)) puntosRonda[r.id] = (puntosRonda[r.id] || 0) + 1;
    }
    for (const [id, p] of Object.entries(puntosRonda)) marcador[id] = (marcador[id] || 0) + p;
    payload.ganadores = ganadores;
    payload.puntosRonda = puntosRonda;
    payload.marcador = { ...marcador };
  } else if (juegoActual === 'trivia') {
    const correctaIdx = correctaHost ? correctaHost.idx : -1;
    const aciertos = respuestas.filter((r) => Number(r.valor) === correctaIdx);
    for (const a of aciertos) marcador[a.id] = (marcador[a.id] || 0) + 1;
    payload.correctaIdx = correctaIdx;
    payload.explicacion = correctaHost ? correctaHost.explicacion : '';
    payload.aciertos = aciertos.map((a) => a.id);
    payload.marcador = { ...marcador };
  } else if (juegoActual === 'yo-nunca') {
    payload.hecho = respuestas.filter((r) => r.valor === 'hecho').map((r) => ({ id: r.id, nombre: r.nombre }));
    payload.nunca = respuestas.filter((r) => r.valor !== 'hecho').map((r) => ({ id: r.id, nombre: r.nombre }));
  } else if (juegoActual === 'impostor') {
    payload.votos = respuestas.map((r) => ({
      votanteId: r.id, votanteNombre: r.nombre,
      objetivoId: r.valor, objetivoNombre: nombreDe(r.valor)
    }));
    const ids = (ultimoEmpieza && ultimoEmpieza.ids) || idsOrdenados();
    payload.impostorId = ids[hashStr(ultimoEmpieza.seed) % ids.length];
    payload.pareja = ultimoEmpieza.pareja;
  }

  aplicarRevela(payload);
  enviar('revela', payload);
}

function aplicarRevela(datos) {
  if (typeof datos.ronda !== 'number') return;
  if (datos.juego === 'lobby') { aplicarLobby(); return; }
  juegoActual = datos.juego;
  ronda = datos.ronda;
  fase = 'revelado';
  revelaActual = datos;
  if (datos.juego === 'trivia' && datos.marcador) marcador = datos.marcador;
  renderTodo();
}

/* ---------------- 🐺 El Lobo ---------------- */

function enviarLoboResp(valor) {
  if (loboHecha || !vivoLobo) return;
  loboHecha = true;
  enviar('resp', { ronda, juego: 'lobo', valor, id: miId, nombre: miNombre });
  if (soyHost) hostLoboResp(miId, valor, miNombre);
  if (valor && valor.tipo === 'matar') mostrarToast('🌙 Víctima registrada. Cierra los ojos…');
  if (valor && valor.tipo === 'ver') mostrarToast('🔮 Visión enviada al anfitrión…');
  renderTodo();
}

function hostLoboResp(id, valor, nombre) {
  if (!loboH) return;
  if (loboH.fase === 'noche' && valor && valor.tipo === 'matar') {
    if (!loboH.muertos.includes(valor.objetivo)) loboH.matado = valor.objetivo;
    if (loboNocheH) loboNocheH.lunaVotos.add(id);
  } else if (loboH.fase === 'noche' && valor && valor.tipo === 'ver') {
    if (loboNocheH) loboNocheH.seerAsked = true;
    const rol = loboH.roles.get(valor.objetivo) || 'aldeano';
    enviar('privado', {
      para: id,
      texto: '🔮 ' + nombreDe(valor.objetivo) + ' es ' + nombreRolLobo(rol)
    });
  } else if (loboH.fase === 'votar' && valor && valor.tipo === 'votar') {
    // El voto del propio anfitrión también cuenta (no pasa por la red).
    respuestasHost.set(id, { valor, nombre: nombre || nombreDe(id) });
  }
  if (loboH.fase === 'noche') comprobarNocheCompleta();
  renderTodo();
}

function nocheCompleta() {
  if (!loboH || !loboNocheH) return false;
  const config = (ultimoEmpieza && ultimoEmpieza.config) || { conVidente: false };
  const vivos = (ultimoEmpieza.ids || []).filter((id) => !loboH.muertos.includes(id));
  const lobosVivos = vivos.filter((id) => loboH.roles.get(id) === 'lobo');
  const lobosHanVotado = lobosVivos.length > 0 && lobosVivos.every((id) => loboNocheH.lunaVotos.has(id));
  const videnteVivo = config.conVidente && vivos.some((id) => loboH.roles.get(id) === 'vidente');
  const videnteListo = !videnteVivo || loboNocheH.seerAsked;
  return lobosHanVotado && videnteListo;
}

function comprobarNocheCompleta() {
  if (!soyHost || !loboH || loboH.fase !== 'noche' || !nocheCompleta()) return;
  if (loboNocheH.senalEnviada) return;
  loboNocheH.senalEnviada = true;
  // Margen de 5 segundos y señal: sonido + vibración en el móvil del anfitrión.
  loboNocheH.senalTimer = setTimeout(() => {
    sonarSenalLobo();
    loboH.senalRecibida = true;
    mostrarToast('🐺 Los lobos ya han decidido: ¡pulsa Amanecer!');
    renderTodo();
  }, 5000);
}

function sonarSenalLobo() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      if (!sonarSenalLobo._ctx) sonarSenalLobo._ctx = new AC();
      const ctx = sonarSenalLobo._ctx;
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime;
      [[392, 0], [523.25, 0.2]].forEach(([freq, offset]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.3, t + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 1);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t + offset);
        osc.stop(t + offset + 1.1);
      });
    }
  } catch (e) {}
  try { if (navigator.vibrate) navigator.vibrate([400, 150, 400]); } catch (e) {}
}

function prepararNocheHost() {
  loboNocheH = { lunaVotos: new Set(), seerAsked: false, senalEnviada: false, senalTimer: null };
  loboH.senalRecibida = false;
}

function hostLoboFase() {
  if (!soyHost || !loboH) return;
  const vivos = (ultimoEmpieza.ids || []).filter((id) => !loboH.muertos.includes(id));

  if (loboH.fase === 'noche') {
    let ultimo = null;
    if (loboH.matado && !loboH.muertos.includes(loboH.matado)) {
      loboH.muertos.push(loboH.matado);
      ultimo = { id: loboH.matado, rol: loboH.roles.get(loboH.matado) || 'aldeano' };
    }
    loboH.matado = null;
    loboH.fase = 'dia';
    const narracion = ultimo
      ? '☀️ ¡Amanece! Todos abrid los ojos… 😢 Anoche, ' + nombreDe(ultimo.id) + ' no ha despertado. Era ' + nombreRolLobo(ultimo.rol) + '. Debatid: ¿quién parece el lobo?'
      : '☀️ ¡Amanece! Todos abrid los ojos… ✨ Milagro: anoche no ha muerto nadie. Debatid: ¿quién parece el lobo?';
    enviar('lobo', { fase: 'dia', muertos: loboH.muertos, ultimo, narracion });
    aplicarLoboFase({ fase: 'dia', muertos: loboH.muertos, ultimo, narracion });
  } else if (loboH.fase === 'dia') {
    loboH.fase = 'votar';
    const narracion = '🗳️ Basta de discusión… ¡A votar! Tocad en vuestro móvil al sospechoso. Cuando todos hayáis votado, avisadme y ajusticiamos.';
    enviar('lobo', { fase: 'votar', muertos: loboH.muertos, narracion });
    aplicarLoboFase({ fase: 'votar', muertos: loboH.muertos, narracion });
  } else if (loboH.fase === 'votar') {
    const recuento = new Map();
    for (const [id, valor] of respuestasHost) {
      if (valor.valor && valor.valor.tipo === 'votar' && !loboH.muertos.includes(id)) {
        recuento.set(valor.valor.objetivo, (recuento.get(valor.valor.objetivo) || 0) + 1);
      }
    }
    let maxV = 0;
    for (const [, n] of recuento) maxV = Math.max(maxV, n);
    const ganadoresVoto = [...recuento.entries()].filter(([id, n]) => n === maxV && !loboH.muertos.includes(id));
    let elegido = null;
    let ultimo = null;
    let narracion = null;
    if (ganadoresVoto.length === 1 && maxV > 0) {
      elegido = ganadoresVoto[0][0];
      loboH.muertos.push(elegido);
      ultimo = { id: elegido, rol: loboH.roles.get(elegido) || 'aldeano' };
      narracion = '⚖️ El pueblo ha hablado (' + maxV + ' voto' + (maxV === 1 ? '' : 's') + '): ' + nombreDe(elegido) + ', muéstranos quién eras… ¡Era ' + nombreRolLobo(ultimo.rol) + '!';
    } else {
      narracion = '⚖️ Empate: la sangre no se toca hoy. Nadie muere… pero el lobo sigue suelto.';
    }
    // ¿Fin de partida?
    const vivosAhora = (ultimoEmpieza.ids || []).filter((id) => !loboH.muertos.includes(id));
    const lobos = vivosAhora.filter((id) => loboH.roles.get(id) === 'lobo').length;
    const aldeanos = vivosAhora.length - lobos;
    if (lobos === 0) loboH.finTexto = '🎉 ¡Los aldeanos ganan! Los lobos han sido cazados.';
    else if (lobos >= aldeanos) loboH.finTexto = '🐺 ¡Los lobos ganan! Ya son mayoría en el pueblo.';
    loboH.fase = 'ajusticiado';
    enviar('lobo', { fase: 'ajusticiado', muertos: loboH.muertos, ultimo, finTexto: loboH.finTexto, narracion });
    aplicarLoboFase({ fase: 'ajusticiado', muertos: loboH.muertos, ultimo, finTexto: loboH.finTexto, narracion });
  } else if (loboH.fase === 'ajusticiado') {
    if (loboH.finTexto) {
      loboH.fase = 'fin';
      const rolesFinales = {};
      loboH.roles.forEach((rol, id) => { rolesFinales[id] = rol; });
      const narracion = '🏁 ' + loboH.finTexto + ' Leed el reparto final de roles… y ¡a por la siguiente partida!';
      enviar('lobo', { fase: 'fin', finTexto: loboH.finTexto, muertos: loboH.muertos, roles: rolesFinales, narracion });
      aplicarLoboFase({ fase: 'fin', finTexto: loboH.finTexto, muertos: loboH.muertos, roles: rolesFinales, narracion });
    } else {
      loboH.rondaL += 1;
      loboH.fase = 'noche';
      const narracion = '🌙 Nueva noche en el pueblo… Todos cerrad los ojos. 🐺 Lobos: elegid EN SILENCIO a vuestra nueva víctima en vuestro móvil.';
      prepararNocheHost();
      enviar('lobo', { fase: 'noche', muertos: loboH.muertos, narracion });
      aplicarLoboFase({ fase: 'noche', muertos: loboH.muertos, narracion });
    }
  }
}

function aplicarLoboFase(datos) {
  faseLobo = datos.fase;
  loboMuertos = datos.muertos || loboMuertos;
  loboUltimo = datos.ultimo !== undefined ? datos.ultimo : loboUltimo;
  loboHecha = false;
  if (datos.narracion !== undefined) loboNarracion = datos.narracion;
  if (datos.roles) loboRolesFin = datos.roles;
  if (datos.fase === 'noche') privadoLobo = '';
  if (datos.finTexto) loboUltimo = datos.ultimo || loboUltimo;
  if (datos.fase === 'noche' && !datos.ultimo) loboUltimo = null;
  if (datos.fase === 'dia' || datos.fase === 'ajusticiado') loboUltimo = datos.ultimo || null;
  if (datos.fase === 'fin') loboUltimo = null;
  if (loboMuertos.includes(miId)) vivoLobo = false;
  renderTodo();
}

function renderLobo() {
  const datos = ultimoEmpieza || {};
  const ids = Array.isArray(datos.ids) ? datos.ids : idsOrdenados();
  const vivos = ids.filter((id) => !loboMuertos.includes(id));

  // Mi rol
  els.loboRol.classList.remove('oculto');
  if (vivoLobo) {
    els.loboRolTexto.textContent = nombreRolLobo(miRolLobo);
    if (faseLobo === 'noche' && miRolLobo === 'lobo' && loboHecha) {
      els.loboRolInfo.textContent = '🌙 Víctima registrada. Cierra los ojos hasta el amanecer…';
    } else if (faseLobo === 'noche' && miRolLobo === 'vidente' && loboHecha) {
      els.loboRolInfo.textContent = '🔮 Visión usada esta noche. Cierra los ojos…';
    } else {
      els.loboRolInfo.textContent = miRolLobo === 'lobo'
        ? 'De noche elegís la víctima en silencio desde vuestro móvil. No dejes que descubran quién eres.'
        : miRolLobo === 'vidente'
          ? 'De noche podrás descubrir el rol de un jugador.'
          : 'Descubre a los lobos antes de que os eliminen.';
    }
  } else {
    els.loboRolTexto.textContent = '💀 Has muerto';
    els.loboRolInfo.textContent = 'Eras ' + nombreRolLobo(miRolLobo) + '. Modo espectador: ¡que gane el mejor!';
  }

  // Guion de narración (el anfitrión lo lee en voz alta; todos lo ven)
  els.loboNarracion.classList.toggle('oculto', !loboNarracion);
  els.loboNarracion.textContent = loboNarracion ? '📖 ' + loboNarracion : '';

  // Fase
  if (faseLobo === 'noche') els.loboFaseTexto.textContent = '🌙 Es de noche… el pueblo duerme.';
  else if (faseLobo === 'dia') els.loboFaseTexto.textContent = '☀️ ¡Amanece!' + (loboUltimo ? ' Anoche murió ' + nombreDe(loboUltimo.id) + ' (' + nombreRolLobo(loboUltimo.rol) + ').' : ' Anoche no murió nadie.');
  else if (faseLobo === 'votar') els.loboFaseTexto.textContent = '🗳️ Votación: ¿a quién ajusticiamos?';
  else if (faseLobo === 'ajusticiado') els.loboFaseTexto.textContent = '⚖️ El grupo ha decidido.' + (loboUltimo ? ' ' + nombreDe(loboUltimo.id) + ' era ' + nombreRolLobo(loboUltimo.rol) + '.' : ' Empate: nadie ha muerto.');
  else if (faseLobo === 'fin') els.loboFaseTexto.textContent = '🏁 Fin de la partida.';

  // Visión del vidente
  els.loboPrivado.classList.toggle('oculto', !privadoLobo);
  els.loboPrivado.textContent = privadoLobo;

  // Acciones
  els.loboAcciones.textContent = '';
  const puede = vivoLobo && !loboHecha && faseLobo !== 'fin';
  if (faseLobo === 'noche' && puede && miRolLobo === 'lobo') {
    els.loboAcciones.appendChild(renderListaLobo('🍖 Elige a tu víctima:', vivos.filter((id) => id !== miId && (miRolLobo !== 'lobo' || loboH === null || !hostEsLobo(id))), (id) => enviarLoboResp({ tipo: 'matar', objetivo: id })));
  } else if (faseLobo === 'noche' && puede && miRolLobo === 'vidente') {
    els.loboAcciones.appendChild(renderListaLobo('🔮 ¿A quién quieres ver?', vivos.filter((id) => id !== miId), (id) => enviarLoboResp({ tipo: 'ver', objetivo: id })));
  } else if (faseLobo === 'votar' && puede) {
    els.loboAcciones.appendChild(renderListaLobo('🗳️ Vota al sospechoso:', vivos.filter((id) => id !== miId), (id) => enviarLoboResp({ tipo: 'votar', objetivo: id })));
  }

  // Panel del anfitrión (narrador)
  els.loboHost.classList.toggle('oculto', !soyHost || faseLobo === 'fin');
  if (soyHost && loboH) {
    const vivosAhora = ids.filter((id) => !loboH.muertos.includes(id));
    const lobosVivos = vivosAhora.filter((id) => loboH.roles.get(id) === 'lobo').length;
    const votos = [...respuestasHost.values()].filter((r) => r.valor && r.valor.tipo === 'votar').length;
    // R-11: el narrador NO ve los roles de los vivos (solo lo público: muertos y sus roles)
    const muertosTxt = loboH.muertos.length
      ? ' · 💀 ' + loboH.muertos.map((id) => nombreDe(id) + ' (' + nombreRolLobo(loboH.roles.get(id) || 'aldeano') + ')').join(', ')
      : '';
    els.loboEstado.textContent = 'Vivos: ' + vivosAhora.length + ' · Lobos vivos: ' + lobosVivos + muertosTxt + (faseLobo === 'noche' ? (loboH.senalRecibida ? ' · 🌙 ¡Los lobos ya han decidido!' : ' · 🌙 Esperando a los lobos…') : faseLobo === 'votar' ? ' · Votos: ' + votos + '/' + vivosAhora.length : '');
    els.loboEstado.classList.remove('oculto');
    els.loboBtnFase.textContent = loboH.fase === 'noche' ? (loboH.senalRecibida ? '☀️ ¡Amanecer! (señal recibida)' : '☀️ Amanecer') : loboH.fase === 'dia' ? '🗳️ Ir a votación' : loboH.fase === 'votar' ? '⚖️ Ajusticiar' : loboH.finTexto ? '🏆 Ver resultado' : '🌙 Noche siguiente';
    els.loboBtnFase.classList.toggle('pulsa', Boolean(loboH.senalRecibida && loboH.fase === 'noche'));
  } else {
    els.loboEstado.classList.add('oculto');
  }

  els.loboFin.classList.toggle('oculto', faseLobo !== 'fin');
  if (faseLobo === 'fin') {
    const roles = loboRolesFin || (loboH && loboH.roles);
    const fin = loboH && loboH.finTexto ? loboH.finTexto : '';
    els.loboFinTexto.textContent = fin + ' Roles: ' + ids.map((id) => nombreDe(id) + ' (' + nombreRolLobo(roles ? roles.get(id) || 'aldeano' : 'aldeano') + ')' + (loboMuertos.includes(id) ? ' 💀' : '')).join(' · ');
  }
}

function hostEsLobo(id) {
  return !!(loboH && loboH.roles.get(id) === 'lobo');
}

function renderListaLobo(titulo, ids, alPulsar) {
  const cont = document.createElement('div');
  const p = document.createElement('p');
  p.className = 'resultado';
  p.textContent = titulo;
  cont.appendChild(p);
  ids.sort((a, b) => nombreDe(a).localeCompare(nombreDe(b), 'es')).forEach((id) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opcion-btn';
    btn.textContent = emojiDe(id) + ' ' + nombreDe(id);
    btn.addEventListener('click', () => alPulsar(id));
    cont.appendChild(btn);
  });
  return cont;
}

/* ---------------- 🔥 Verdad o Reto ---------------- */

function enviarVrResp(valor) {
  enviar('resp', { ronda, juego: 'vr', valor, id: miId, nombre: miNombre });
  if (soyHost) hostVrResp(miId, valor, miNombre);
  renderTodo();
}

function hostVrResp(id, valor, nombre) {
  if (!valor || valor.tipo !== 'vr') return;
  if (valor.paso === 'elegir') {
    if (vrTurnoId !== id || vrCarta) return;
    const esVerdad = valor.eleccion === 'verdad';
    const banco = esVerdad ? bancoVrVerdad() : bancoVrReto();
    const elegida = elegirSinRepetir(banco, 'vr-' + (esVerdad ? 'verdad' : 'reto'));
    vrCarta = { tipo: esVerdad ? 'verdad' : 'reto', texto: elegida ? elegida.item : (esVerdad ? 'Cuenta algo curioso de ti.' : 'Imita a otro jugador.') };
    const payload = { juego: 'vr', turnoId: vrTurnoId, carta: vrCarta };
    enviar('estado', payload);
    aplicarEstadoVr(payload);
  } else if (valor.paso === 'cerrar') {
    if (vrTurnoId !== id) return;
    avanzarTurnoVr(valor.salto ? '😅 Se ha saltado la carta (bebe).' : null);
  }
}

function avanzarTurnoVr(nota) {
  if (!soyHost) return;
  const datos = ultimoEmpieza || {};
  const orden = Array.isArray(datos.orden) ? datos.orden : [];
  if (!orden.length) return;
  let idx = (typeof datos.idx === 'number' ? datos.idx : 0) + 1;
  if (idx >= orden.length) idx = 0;
  ultimoEmpieza.idx = idx;
  const payload = { juego: 'vr', orden, idx, turnoId: orden[idx], carta: null, nota: nota || null };
  enviar('estado', payload);
  aplicarEstadoVr(payload);
}

function aplicarEstadoVr(datos) {
  if (datos.carta !== undefined) vrCarta = datos.carta;
  if (datos.turnoId) vrTurnoId = datos.turnoId;
  if (datos.orden && typeof datos.idx === 'number' && ultimoEmpieza) {
    ultimoEmpieza.orden = datos.orden;
    ultimoEmpieza.idx = datos.idx;
  }
  vrNota = datos.nota || null;
  renderTodo();
}

function renderVr() {
  const esMiTurno = vrTurnoId === miId;
  els.vrTurno.textContent = esMiTurno ? '🎤 ¡Es tu turno!' : '🎤 Turno de: ' + nombreDe(vrTurnoId);

  if (!vrCarta) {
    els.vrInstruccion.textContent = esMiTurno
      ? 'Elige: ¿prefieres una pregunta incómoda o un reto delante de todos?'
      : 'Esperando a que ' + nombreDe(vrTurnoId) + ' elija Verdad o Reto…';
    els.vrElegir.classList.toggle('oculto', !esMiTurno);
    els.vrCarta.classList.add('oculto');
    els.vrCarta.textContent = '';
    els.vrJugadorBotones.classList.add('oculto');
    els.vrEstado.classList.add('oculto');
    return;
  }

  els.vrInstruccion.textContent = vrCarta.tipo === 'verdad'
    ? '❓ VERDAD para ' + nombreDe(vrTurnoId) + ' (responde hablando, aquí no se escribe):'
    : '🎭 RETO para ' + nombreDe(vrTurnoId) + ' (hazlo delante de todos):';
  els.vrCarta.textContent = vrCarta.texto;
  els.vrCarta.classList.remove('oculto');
  els.vrElegir.classList.add('oculto');
  els.vrJugadorBotones.classList.toggle('oculto', !esMiTurno);
  els.vrEstado.classList.toggle('oculto', !vrNota);
  els.vrEstado.textContent = vrNota || '';
}

/* ---------------- ⚡ Duelo de reflejos · 🎭 Charadas · 🎬 Emojis ---------------- */

function normTxt(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

function distanciaTxt(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function parecido(a, b) {
  const x = normTxt(a), y = normTxt(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x))) return true;
  // Prefijo cercano: «la flaka» ≈ «La Flaca (Jarabe de Palo)»
  const minLen = Math.min(x.length, y.length);
  if (minLen >= 4 && distanciaTxt(x, y.slice(0, minLen)) <= (minLen <= 8 ? 2 : 3)) return true;
  const mayor = Math.max(x.length, y.length);
  const tolera = mayor <= 4 ? 1 : mayor <= 8 ? 2 : mayor <= 14 ? 3 : 4;
  return distanciaTxt(x, y) <= tolera;
}

/* --- reflejos --- */

function programarVerdeReflejos(delayMs) {
  clearTimeout(refTimer);
  refFase = 'rojo';
  refHecho = false;
  refTimer = setTimeout(() => {
    refFase = 'verde';
    refGreenAt = performance.now();
    renderTodo();
  }, Math.max(800, Number(delayMs) || 2500));
}

function tocarReflejos() {
  if (refHecho) return;
  refHecho = true;
  const broma = refFase !== 'verde';
  const ms = broma ? -1 : Math.round(performance.now() - refGreenAt);
  enviar('resp', { ronda, juego: 'reflejos', valor: { tipo: 'reflejos', ms, broma }, id: miId, nombre: miNombre });
  if (soyHost) hostReflejosResp(miId, ms, broma, miNombre);
  renderTodo();
}

function hostReflejosResp(id, ms, broma, nombre) {
  if (!hostReflejosH) return;
  if (hostReflejosH.taps.has(id)) return;
  hostReflejosH.taps.set(id, { ms, broma, nombre: nombre || nombreDe(id) });
  // El cierre automático solo salta con un toque VÁLIDO (tras el verde);
  // las bromas en rojo descalifican, pero el duelo sigue para el resto.
  if (!broma) {
    clearTimeout(hostReflejosH.timer);
    hostReflejosH.timer = setTimeout(() => cerrarDuelo(), 2200);
  }
  renderTodo();
}

function cerrarDuelo(sinToques) {
  if (!soyHost || !hostReflejosH) return;
  clearTimeout(hostReflejosH.timer);
  hostReflejosH.timer = null;
  const resultados = [...hostReflejosH.taps.entries()]
    .map(([id, t]) => ({ id, ...t }))
    .sort((a, b) => (a.broma - b.broma) || (a.ms - b.ms));
  const valido = resultados.find((r) => !r.broma);
  const ganadorId = valido ? valido.id : null;
  if (ganadorId) marcador[ganadorId] = (marcador[ganadorId] || 0) + 1;
  const payload = { juego: 'reflejos', fase: 'resultado', ganadorId, resultados, sinToques: Boolean(sinToques), marcador: { ...marcador } };
  enviar('estado', payload);
  aplicarEstadoReflejos(payload);
}

function aplicarEstadoReflejos(datos) {
  if (datos.fase === 'rojo') {
    programarVerdeReflejos(datos.delayMs);
  } else if (datos.fase === 'resultado') {
    clearTimeout(refTimer);
    refFase = 'resultado';
    refUltimo = { ganadorId: datos.ganadorId, resultados: datos.resultados || [], sinToques: datos.sinToques };
    if (datos.marcador) marcador = datos.marcador;
  }
  renderTodo();
}

function renderReflejos() {
  const colores = { espera: '🟣 Esperando…', rojo: '🔴 ¡ESPERA…!', verde: '🟢 ¡YA!' };
  els.reflejosPanel.textContent = colores[refFase] || colores.espera;
  const esResultado = refFase === 'resultado';
  els.reflejosInstruccion.classList.toggle('oculto', esResultado);
  // En rojo el botón también está activo: tocar antes de tiempo = descalificado (R-07)
  els.reflejosBotones.classList.toggle('oculto', esResultado || refHecho);
  if (refFase === 'verde' && refHecho) els.reflejosPanel.textContent = '⏳ Registrando…';
  if (refFase === 'rojo' && refHecho) els.reflejosPanel.textContent = '🚫 ¡Broma! Descalificado/a…';

  const lista = (refUltimo && refUltimo.resultados) || [];
  const texto = !esResultado ? '' : (refUltimo.sinToques || lista.length === 0)
    ? '⌛ Nadie tocó a tiempo. ¡Otra vez!'
    : (refUltimo.ganadorId ? '⚡ ¡Gana ' + nombreDe(refUltimo.ganadorId) + '! (' + lista.find((r) => r.id === refUltimo.ganadorId).ms + ' ms)' : '🚫 Todos los toques fueron en falso. ¡Otra vez!')
      + ' ' + lista.map((r) => r.nombre + (r.broma ? ' 🚫' : ' ' + r.ms + 'ms')).join(' · ');
  els.reflejosResultado.classList.toggle('oculto', !texto);
  els.reflejosResultado.textContent = texto;

  els.reflejosHost.classList.toggle('oculto', !soyHost || fase !== 'votar');
  els.reflejosMarcador.textContent = '';
  const entradas = Object.entries(marcador).sort((a, b) => b[1] - a[1]);
  for (const [id, puntos] of entradas) {
    const li = document.createElement('li');
    li.className = 'jugador-item';
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = emojiDe(id);
    const nombre = document.createElement('span');
    nombre.className = 'nombre-jugador';
    nombre.textContent = nombreDe(id);
    const badge = document.createElement('span');
    badge.className = 'insignia-host';
    badge.textContent = puntos + ' punto' + (puntos === 1 ? '' : 's');
    li.append(avatar, nombre, badge);
    els.reflejosMarcador.appendChild(li);
  }
}

/* --- charadas --- */

function charadasBanco() {
  return (window.CHARADAS_BANCO || []).concat(window.CHARADAS_BANCO2 || [], window.CHARADAS_BANCO3 || []);
}

function charadasCartaPara(seed, idx) {
  const banco = charadasBanco().length ? charadasBanco() : ['El Rey León'];
  return banco[hashStr(seed + '#' + idx) % banco.length];
}

function charadasOpcionesPara(seed, idx) {
  const banco = charadasBanco().length ? charadasBanco() : ['El Rey León'];
  const total = banco.length;
  const correctaIdx = hashStr(seed + '#' + idx) % total;
  const set = new Set([correctaIdx]);
  let k = 1;
  while (set.size < Math.min(6, total)) {
    set.add(hashStr(seed + 'op' + idx + 'k' + k) % total);
    k++;
  }
  const opciones = [...set].map((i) => banco[i]);
  return opciones.sort((a, b) => hashStr(seed + 'sh' + a) - hashStr(seed + 'sh' + b));
}

function renderCharadas() {
  const datos = ultimoEmpieza || {};
  const orden = Array.isArray(datos.orden) ? datos.orden : idsOrdenados();
  const idx = typeof datos.idx === 'number' ? datos.idx : 0;
  chActorId = orden[idx % orden.length];
  const soyActor = chActorId === miId;
  const carta = charadasCartaPara(datos.seed, idx);
  const opciones = charadasOpcionesPara(datos.seed, idx);

  els.charadasActor.textContent = '🎭 ¡Actúa ' + nombreDe(chActorId) + '!';
  // La carta SOLO la ve el actor (R-08): los adivinadores no la tienen en su DOM
  els.charadasCarta.classList.toggle('oculto', !soyActor);
  els.charadasCarta.textContent = soyActor ? '👉 Tu tarjeta: «' + carta + '» (¡no la digas, actúa!)' : '';
  els.charadasInstruccion.textContent = soyActor
    ? 'Representa tu tarjeta sin hablar ni hacer sonidos. Los demás adivinan escribiendo en su móvil.'
    : (chRevela ? 'Ronda resuelta.' : 'Mira cómo actúa ' + nombreDe(chActorId) + ' y escribe qué crees que representa (se aceptan faltas de ortografía).');

  els.charadasOpciones.classList.toggle('oculto', soyActor || Boolean(chRevela));
  if (!soyActor && !chRevela) {
    els.charadasInput.disabled = Boolean(chVoto);
    els.charadasEnviar.disabled = Boolean(chVoto);
    els.charadasInput.placeholder = chVoto ? 'Ya enviaste: ' + chVoto : '¿Qué está representando?';
  } else {
    els.charadasInput.disabled = true;
    els.charadasEnviar.disabled = true;
  }

  const votosHostCuenta = soyHost ? [...respuestasHost.values()].filter((r) => r.valor && r.valor.tipo === 'charada').length : 0;
  const votantes = orden.filter((id) => id !== chActorId && !loboMuertosHack()).length;
  els.charadasEstado.classList.toggle('oculto', !soyHost || Boolean(chRevela));
  if (soyHost) els.charadasEstado.textContent = 'Adivinanzas recibidas: ' + votosHostCuenta + ' / ' + votantes;

  els.charadasPanelRevela.classList.toggle('oculto', !chRevela);
  if (chRevela) {
    const aciertos = chRevela.aciertos || [];
    els.charadasRevela.textContent = aciertos.length
      ? '🎉 ¡Adivinado! ' + aciertos.map((a) => nombreDe(a)).join(', ') + ' +1 · ' + nombreDe(chActorId) + ' +2'
      : '😅 Nadie acertó. Era «' + chRevela.correcta + '»';
    els.charadasDetalle.textContent = 'Votos: ' + (chRevela.votos || []).map((v) => v.nombre + ' → ' + (v.acierta ? '✅' : '❌ ' + v.texto)).join(' · ');
  }

  els.charadasHost.classList.toggle('oculto', !soyHost);
  els.charadasSiguiente.textContent = chRevela ? '🎭 Siguiente actor' : '📢 Revelar';
}

function loboMuertosHack() { return false; }

function hostCharadasResp(id, eleccion, nombre) {
  if (!hostCharadasH) return;
  hostCharadasH.votos.set(id, { texto: eleccion, nombre: nombre || nombreDe(id) });
  const orden = (ultimoEmpieza && ultimoEmpieza.orden) || idsOrdenados();
  const idx = typeof ultimoEmpieza.idx === 'number' ? ultimoEmpieza.idx : 0;
  const actor = orden[idx % orden.length];
  const esperados = orden.filter((pid) => pid !== actor);
  const todos = esperados.length > 0 && esperados.every((pid) => hostCharadasH.votos.has(pid));
  if (todos) revelarCharadas();
}

function revelarCharadas() {
  if (!soyHost || !hostCharadasH) return;
  const datos = ultimoEmpieza || {};
  const orden = Array.isArray(datos.orden) ? datos.orden : idsOrdenados();
  const idx = typeof datos.idx === 'number' ? datos.idx : 0;
  const actor = orden[idx % orden.length];
  const correcta = charadasCartaPara(datos.seed, idx);
  const votos = [...hostCharadasH.votos.entries()].map(([id, v]) => ({
    id, nombre: v.nombre || nombreDe(id), texto: v.texto,
    acierta: parecido(v.texto, correcta)
  }));
  const aciertos = votos.filter((v) => v.acierta).map((v) => v.id);
  if (aciertos.length) {
    marcador[actor] = (marcador[actor] || 0) + 2;
    for (const a of aciertos) marcador[a] = (marcador[a] || 0) + 1;
  }
  hostCharadasH.revelado = true;
  const payload = { juego: 'charadas', fase: 'revela', correcta, aciertos, votos, marcador: { ...marcador } };
  enviar('estado', payload);
  aplicarEstadoCharadas(payload);
}

function aplicarEstadoCharadas(datos) {
  if (datos.fase === 'revela') {
    chRevela = { correcta: datos.correcta, aciertos: datos.aciertos || [], votos: datos.votos || [] };
    if (datos.marcador) marcador = datos.marcador;
  }
  renderTodo();
}

function siguienteCharadas() {
  if (!soyHost || !hostCharadasH) return;
  if (!hostCharadasH.revelado) { revelarCharadas(); return; }
  const datos = ultimoEmpieza || {};
  const orden = Array.isArray(datos.orden) ? datos.orden : idsOrdenados();
  const idx = ((typeof datos.idx === 'number' ? datos.idx : 0) + 1) % orden.length;
  const base = { juego: 'charadas', ronda: ronda + 1, partida: datos.partida, orden, idx, seed: datos.seed };
  hostCharadasH = { votos: new Map(), revelado: false };
  enviar('empieza', base);
  aplicarEmpieza(base);
}

/* --- películas en emojis --- */

function renderEmojis() {
  const datos = ultimoEmpieza || {};
  els.emojisRonda.textContent = String(ronda);
  els.emojisPuzzle.textContent = datos.emojis || '';
  const esRevela = Boolean(emRevela);
  els.emojisMi.classList.toggle('oculto', !emEnviado || esRevela);
  els.emojisMi.textContent = emEnviado ? '📨 Enviaste: ' + emEnviado : '';
  els.emojisInput.disabled = Boolean(emEnviado) || esRevela;
  els.emojisEnviar.disabled = Boolean(emEnviado) || esRevela;
  els.emojisPanel.classList.toggle('oculto', !esRevela);
  if (esRevela) {
    els.emojisCorrecta.textContent = '✅ La respuesta era: ' + emRevela.correcta + (emRevela.acierta ? ' · ¡Acertaste! +1' : '');
    els.emojisRespuestas.textContent = '';
    for (const r of emRevela.respuestas || []) {
      const li = document.createElement('li');
      li.className = 'jugador-item' + (r.acierta ? ' recuento-item ganador' : '');
      const avatar = document.createElement('span');
      avatar.className = 'avatar';
      avatar.textContent = emojiDe(r.id);
      const nombre = document.createElement('span');
      nombre.className = 'nombre-jugador';
      nombre.textContent = r.nombre;
      const badge = document.createElement('span');
      badge.className = 'insignia-host';
      badge.textContent = (r.acierta ? '✅ ' : '❌ ') + r.texto;
      li.append(avatar, nombre, badge);
      els.emojisRespuestas.appendChild(li);
    }
  }
  els.emojisHost.classList.toggle('oculto', !soyHost);
  els.emojisRevelar.classList.toggle('oculto', esRevela);
  els.emojisSiguiente.classList.toggle('oculto', !esRevela);
  if (soyHost) {
    const contestadas = [...respuestasHost.values()].filter((r) => r.valor && r.valor.tipo === 'emoji-respuesta').length;
    els.emojisEstado.classList.toggle('oculto', esRevela);
    if (!esRevela) els.emojisEstado.textContent = 'Respuestas recibidas: ' + contestadas + ' / ' + jugadores.size;
  }
}

function enviarEmojis() {
  if (emEnviado || emRevela) return;
  const texto = String(els.emojisInput.value || '').trim().slice(0, 60);
  if (!texto) { mostrarToast('Escribe tu respuesta ✍️'); return; }
  emEnviado = texto;
  els.emojisInput.value = '';
  enviar('resp', { ronda, juego: 'emojis', valor: { tipo: 'emoji-respuesta', texto }, id: miId, nombre: miNombre });
  if (soyHost) hostEmojisResp(miId, texto, miNombre);
  renderTodo();
}

function hostEmojisResp(id, texto, nombre) {
  if (!hostEmojisH) return;
  hostEmojisH.respuestas.set(id, { texto, nombre: nombre || nombreDe(id) });
  if (hostEmojisH.respuestas.size >= jugadores.size) revelarEmojis();
}

function revelarEmojis() {
  if (!soyHost || !hostEmojisH) return;
  const correcta = hostEmojisH.correcta;
  const respuestas = [...hostEmojisH.respuestas.entries()].map(([id, r]) => {
    const acierta = parecido(r.texto, correcta);
    if (acierta) marcador[id] = (marcador[id] || 0) + 1;
    return { id, nombre: r.nombre || nombreDe(id), texto: r.texto, acierta };
  });
  const payload = { juego: 'emojis', fase: 'revela', correcta, respuestas, marcador: { ...marcador } };
  enviar('estado', payload);
  aplicarEstadoEmojis(payload);
}

function aplicarEstadoEmojis(datos) {
  if (datos.fase === 'revela') {
    emRevela = { respuestas: datos.respuestas || [], correcta: datos.correcta };
    if (datos.marcador) marcador = datos.marcador;
  }
  renderTodo();
}

function siguienteEmojis() {
  if (!soyHost) return;
  const nuevaRonda = ronda + 1;
  const item = elegirSinRepetir(bancoEmojis(), 'emojis');
  const base = { juego: 'emojis', ronda: nuevaRonda, partida: (ultimoEmpieza && ultimoEmpieza.partida), emojis: item.item.e };
  hostEmojisH = { correcta: item.item.a, respuestas: new Map() };
  ultimoEmpieza = base;
  enviar('empieza', base);
  aplicarEmpieza(base);
}

function bancoEmojis() {
  const todo = (window.EMOJIS_BANCO || []).concat(window.EMOJIS_BANCO2 || []);
  return todo.length ? todo : [{ e: '🚢🧊💔', a: 'Titanic' }];
}

/* ---------------- Render ---------------- */

function crearItemJugador(jugador, extra) {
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
  if (extra) {
    const etiqueta = document.createElement('span');
    etiqueta.className = 'insignia-host';
    etiqueta.textContent = extra;
    insignias.appendChild(etiqueta);
  }

  li.append(avatar, nombre, insignias);
  return li;
}

function renderLobby() {
  // R-01: al volver al lobby, ocultar TODAS las zonas de juego y controles residuales
  ['zonaJuego', 'zonaTrivia', 'zonaYonunca', 'zonaImpostor', 'zonaLobo', 'zonaVr', 'zonaReflejos', 'zonaCharadas', 'zonaEmojis'].forEach((k) => {
    if (els[k]) els[k].classList.add('oculto');
  });
  ['btnRevelarYa', 'btnSiguiente', 'btnTerminar', 'esperandoSiguiente'].forEach((k) => {
    if (els[k]) els[k].classList.add('oculto');
  });
  els.listaJugadores.textContent = '';
  const lista = [...jugadores.values()].sort((a, b) => {
    if (a.host !== b.host) return a.host ? -1 : 1;
    if (a.id === miId) return -1;
    return a.nombre.localeCompare(b.nombre, 'es');
  });
  for (const jugador of lista) els.listaJugadores.appendChild(crearItemJugador(jugador));

  const sinConexion = enSala && !hayOtros() && Date.now() - entradaEn > 5000;
  els.avisoSinConexion.classList.toggle('oculto', !sinConexion);

  const esHostLobby = soyHost && fase === 'lobby';
  els.selectorJuegos.classList.toggle('oculto', !esHostLobby);
  const esInvitadoLobby = !soyHost && fase === 'lobby';
  els.esperandoAnfitrion.classList.toggle('oculto', !esInvitadoLobby);
  if (els.btnAsumirHost) {
    const hayHostActivo = [...jugadores.values()].some((j) => j.host);
    els.btnAsumirHost.classList.toggle('oculto', !(esInvitadoLobby && !hayHostActivo));
  }

  if (esInvitadoLobby && hayOtros()) {
    const hostObj = [...jugadores.values()].find((j) => j.host);
    els.esperandoAnfitrion.textContent = hostObj
      ? '👑 Esperando a que ' + hostObj.nombre + ' elija juego y pulse «Empezar» en su pantalla…'
      : 'No hay anfitrión en la sala todavía.';
  } else if (esInvitadoLobby) {
    els.esperandoAnfitrion.textContent = 'No hay anfitrión en la sala todavía.';
  }
}

/* --- has-sido-tu --- */

function renderHasVotar() {
  els.numRonda.textContent = ronda + ' / ' + rondasTotales;
  els.pregunta.textContent = (ultimoEmpieza && ultimoEmpieza.pregunta) || '';
  els.listaVotacion.textContent = '';
  const lista = [...jugadores.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  for (const jugador of lista) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opcion-btn' + (miRespuesta === jugador.id ? ' elegida' : '');
    btn.textContent = jugador.emoji + ' ' + jugador.nombre;
    btn.disabled = Boolean(miRespuesta);
    btn.addEventListener('click', () => enviarRespuesta(jugador.id));
    els.listaVotacion.appendChild(btn);
  }
  els.miVoto.classList.toggle('oculto', !miRespuesta);
  els.miVoto.textContent = miRespuesta ? '✅ Has votado a ' + nombreDe(miRespuesta) + '. Esperando a los demás…' : '';

  if (soyHost) {
    const total = jugadores.size;
    els.votosRecibidos.textContent = 'Votos recibidos: ' + respuestasHost.size + ' / ' + total;
    els.votosRecibidos.classList.remove('oculto');
    els.btnRevelarYa.classList.toggle('oculto', respuestasHost.size === 0);
  } else {
    els.votosRecibidos.classList.add('oculto');
    els.btnRevelarYa.classList.add('oculto');
  }
  els.panelRevela.classList.add('oculto');
}

function renderHasRevela() {
  const votos = (revelaActual && revelaActual.votos) || [];
  els.panelRevela.classList.remove('oculto');
  els.listaRecuento.textContent = '';
  els.listaVotosDetalle.textContent = '';

  if (votos.length === 0) {
    els.resultadoRevela.textContent = 'Sin votos esta vez. 🤷';
    return;
  }

  const recuento = new Map();
  for (const voto of votos) {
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
  const idsGanadores = (revelaActual && revelaActual.ganadores) || ganadores.map((g) => g.id);

  const esFinal = ronda >= rondasTotales;
  const textoRonda = ganadores.length === 1
    ? '👉 ¡Has sido tú, ' + ganadores[0].nombre + '! 🎉'
    : '👉 ¡Empate! Han sido ' + ganadores.map((g) => g.nombre).join(', ') + ' 🎉';

  const puntosRonda = (revelaActual && revelaActual.puntosRonda) || {};
  const marcadorActual = (revelaActual && revelaActual.marcador) || {};
  const misPuntos = puntosRonda[miId] || 0;
  els.resultadoRevela.textContent = esFinal
    ? '🏁 Última ronda jugada. ' + textoRonda + (misPuntos ? ' (+' + misPuntos + ' para ti)' : '')
    : textoRonda + (misPuntos ? ' +' + misPuntos + ' para ti' : '');

  for (const item of ordenado) {
    const li = document.createElement('li');
    li.className = 'jugador-item' + (item.votos === maximo ? ' recuento-item ganador' : '');
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = item.emoji;
    const nombre = document.createElement('span');
    nombre.className = 'nombre-jugador';
    nombre.textContent = item.nombre;
    const badge = document.createElement('span');
    badge.className = 'insignia-host';
    badge.textContent = item.votos + ' voto' + (item.votos === 1 ? '' : 's') + (idsGanadores.includes(item.id) ? ' · +2' : '');
    li.append(avatar, nombre, badge);
    els.listaRecuento.appendChild(li);
  }

  // Marcador acumulado (podio si es la última ronda)
  const entradas = Object.entries(marcadorActual).sort((a, b) => b[1] - a[1]);
  const medallas = ['🥇', '🥈', '🥉'];
  const separador = document.createElement('li');
  separador.className = 'jugador-item';
  separador.textContent = esFinal ? '🏁 PODIO FINAL' : '📊 Marcador';
  els.listaRecuento.appendChild(separador);

  if (entradas.length === 0) {
    const li = document.createElement('li');
    li.className = 'jugador-item';
    li.textContent = 'Aún sin puntos: ¡a por la siguiente!';
    els.listaRecuento.appendChild(li);
  }
  entradas.forEach(([id, puntos], i) => {
    const li = document.createElement('li');
    li.className = 'jugador-item' + (esFinal && i === 0 ? ' recuento-item ganador' : '');
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = esFinal ? (medallas[i] || '🎖️') : emojiDe(id);
    const nombre = document.createElement('span');
    nombre.className = 'nombre-jugador';
    nombre.textContent = nombreDe(id);
    const badge = document.createElement('span');
    badge.className = 'insignia-host';
    const ganados = puntosRonda[id] || 0;
    badge.textContent = puntos + ' punto' + (puntos === 1 ? '' : 's') + (ganados ? ' (+' + ganados + ')' : '');
    li.append(avatar, nombre, badge);
    els.listaRecuento.appendChild(li);
  });

  els.listaVotosDetalle.textContent = 'Quien votó: ' + votos.map((v) => v.votanteNombre + ' → ' + v.objetivoNombre).join(' · ');
}

/* --- trivia --- */

function renderTriviaVotar() {
  els.triviaRonda.textContent = String(ronda);
  els.triviaPregunta.textContent = (ultimoEmpieza && ultimoEmpieza.pregunta) || '';
  const opciones = (ultimoEmpieza && ultimoEmpieza.opciones) || [];
  els.triviaOpciones.textContent = '';
  opciones.forEach((opcion, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opcion-btn' + (miRespuesta === i ? ' elegida' : '');
    btn.textContent = String.fromCharCode(65 + i) + ') ' + opcion;
    btn.disabled = miRespuesta !== null;
    btn.addEventListener('click', () => enviarRespuesta(i));
    els.triviaOpciones.appendChild(btn);
  });
  els.triviaMi.classList.toggle('oculto', miRespuesta === null);
  els.triviaMi.textContent = miRespuesta !== null ? '✅ Respondiste ' + String.fromCharCode(65 + miRespuesta) + '. Esperando…' : '';

  if (soyHost) {
    els.triviaEstado.textContent = 'Respuestas: ' + respuestasHost.size + ' / ' + jugadores.size;
    els.triviaEstado.classList.remove('oculto');
    els.btnRevelarYa.classList.toggle('oculto', respuestasHost.size === 0);
  } else {
    els.triviaEstado.classList.add('oculto');
    els.btnRevelarYa.classList.add('oculto');
  }
  els.triviaPanel.classList.add('oculto');
}

function renderTriviaRevela() {
  els.triviaPanel.classList.remove('oculto');
  els.triviaMi.classList.add('oculto'); // el panel inferior ya muestra el resultado (R-04)
  const opciones = (ultimoEmpieza && ultimoEmpieza.opciones) || [];
  const correctaIdx = (revelaActual && revelaActual.correctaIdx);
  els.triviaOpciones.textContent = '';
  opciones.forEach((opcion, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    let clase = 'opcion-btn';
    if (i === correctaIdx) clase += ' correcta';
    else if (miRespuesta === i) clase += ' fallada';
    btn.className = clase;
    btn.textContent = String.fromCharCode(65 + i) + ') ' + opcion;
    btn.disabled = true;
    els.triviaOpciones.appendChild(btn);
  });

  const acierte = revelaActual && Array.isArray(revelaActual.aciertos) && revelaActual.aciertos.includes(miId);
  els.triviaCorrecta.textContent = acierte
    ? '🎉 ¡Correcto! +1 punto'
    : (miRespuesta !== null ? '❌ Fallaste. La correcta era ' + String.fromCharCode(65 + correctaIdx) + '.' : '⏭️ No respondiste. La correcta era ' + String.fromCharCode(65 + correctaIdx) + '.');
  const explicacion = (revelaActual && revelaActual.explicacion) || '';
  els.triviaExplicacion.textContent = explicacion;
  els.triviaExplicacion.classList.toggle('oculto', !explicacion);

  els.triviaMarcador.textContent = '';
  const entradas = Object.entries(revelaActual && revelaActual.marcador || {}).sort((a, b) => b[1] - a[1]);
  for (const [id, puntos] of entradas) {
    const li = document.createElement('li');
    li.className = 'jugador-item';
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = emojiDe(id);
    const nombre = document.createElement('span');
    nombre.className = 'nombre-jugador';
    nombre.textContent = nombreDe(id);
    const badge = document.createElement('span');
    badge.className = 'insignia-host';
    badge.textContent = puntos + ' punto' + (puntos === 1 ? '' : 's');
    li.append(avatar, nombre, badge);
    els.triviaMarcador.appendChild(li);
  }
}

/* --- yo-nunca --- */

function renderYonuncaVotar() {
  els.ynRonda.textContent = String(ronda);
  const texto = ((ultimoEmpieza && ultimoEmpieza.frase) || '').replace(/^yo nunca (nunca )?…?\s*/i, '');
  els.ynFrase.textContent = 'Yo nunca nunca… ' + texto;
  els.ynBotones.textContent = '';
  const opciones = [['hecho', '🙋 Yo lo he hecho'], ['nunca', '🙅 Nunca']];
  for (const [valor, texto] of opciones) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opcion-btn' + (miRespuesta === valor ? ' elegida' : '');
    btn.textContent = texto;
    btn.disabled = miRespuesta !== null;
    btn.addEventListener('click', () => enviarRespuesta(valor));
    els.ynBotones.appendChild(btn);
  }
  els.ynMi.classList.toggle('oculto', !miRespuesta);
  els.ynMi.textContent = miRespuesta ? '✅ Respuesta guardada en secreto. Esperando…' : '';

  if (soyHost) {
    els.ynEstado.textContent = 'Respuestas: ' + respuestasHost.size + ' / ' + jugadores.size;
    els.ynEstado.classList.remove('oculto');
    els.btnRevelarYa.classList.toggle('oculto', respuestasHost.size === 0);
  } else {
    els.ynEstado.classList.add('oculto');
    els.btnRevelarYa.classList.add('oculto');
  }
  els.ynPanel.classList.add('oculto');
}

function renderYonuncaRevela() {
  els.ynPanel.classList.remove('oculto');
  // C-02: ocultar el estado residual de la fase de votación
  els.ynMi.classList.add('oculto');
  els.ynEstado.classList.add('oculto');
  const hecho = (revelaActual && revelaActual.hecho) || [];
  const nunca = (revelaActual && revelaActual.nunca) || [];
  els.ynHecho.textContent = hecho.length
    ? '🥃 Lo han hecho (les toca beber): ' + hecho.map((h) => h.nombre).join(', ')
    : '😅 Nadie lo ha hecho. ¡Esta vez nadie bebe!';
  els.ynNunca.textContent = nunca.length
    ? '🍹 A salvo: ' + nunca.map((h) => h.nombre).join(', ')
    : '';
}

/* --- impostor --- */

function renderImpostorVotar() {
  els.impRonda.textContent = String(ronda);
  const datos = ultimoEmpieza || {};
  const ids = Array.isArray(datos.ids) ? datos.ids : idsOrdenados();
  const pareja = (datos.pareja) || ['?', '?'];
  const esImpostor = ids[hashStr(datos.seed) % ids.length] === miId;
  const palabra = esImpostor ? pareja[1] : pareja[0];

  els.impRol.textContent = esImpostor ? '🕵️ Podrías ser el impostor…' : '✅ Palabra normal';
  els.impPalabra.textContent = palabra;

  els.impVoto.classList.toggle('oculto', !impPalabraVista);
  if (impPalabraVista) {
    els.impBotones.textContent = '';
    const lista = [...jugadores.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    for (const jugador of lista) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opcion-btn' + (miRespuesta === jugador.id ? ' elegida' : '');
      btn.textContent = jugador.emoji + ' ' + jugador.nombre;
      btn.disabled = miRespuesta !== null;
      btn.addEventListener('click', () => enviarRespuesta(jugador.id));
      els.impBotones.appendChild(btn);
    }
    els.impMi.classList.toggle('oculto', !miRespuesta);
    els.impMi.textContent = miRespuesta ? '✅ Acusaste a ' + nombreDe(miRespuesta) + '. Esperando…' : '';
  }

  if (soyHost) {
    els.impEstado.textContent = 'Acusaciones: ' + respuestasHost.size + ' / ' + jugadores.size;
    els.impEstado.classList.remove('oculto');
    els.btnRevelarYa.classList.toggle('oculto', respuestasHost.size === 0);
  } else {
    els.impEstado.classList.add('oculto');
    els.btnRevelarYa.classList.add('oculto');
  }
  els.impPanel.classList.add('oculto');
}

function renderImpostorRevela() {
  els.impPanel.classList.remove('oculto');
  const impId = revelaActual && revelaActual.impostorId;
  const pareja = (revelaActual && revelaActual.pareja) || ['?', '?'];
  const votos = (revelaActual && revelaActual.votos) || [];

  const recuento = new Map();
  for (const v of votos) {
    recuento.set(v.objetivoId, (recuento.get(v.objetivoId) || 0) + 1);
  }
  let maxVotos = 0;
  for (const n of recuento.values()) maxVotos = Math.max(maxVotos, n);
  const masVotados = [...recuento.entries()].filter(([, n]) => n === maxVotos).map(([id]) => id);
  const cazado = masVotados.length === 1 && masVotados[0] === impId;

  els.impResultado.textContent = cazado
    ? '🎯 ¡Cazado! El impostor era ' + nombreDe(impId) + '. 🥃 ¡Le toca beber!'
    : '🕵️ Se escapó: era ' + nombreDe(impId) + '. 🥃 ¡Bebéis los que acusasteis mal!';

  els.impPalabras.textContent = 'Palabras: «' + pareja[0] + '» (todos) y «' + pareja[1] + '» (impostor).';

  els.impRecuento.textContent = '';
  const nombresAcusados = [...recuento.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => nombreDe(id) + ' (' + n + ')');
  const li = document.createElement('li');
  li.className = 'jugador-item';
  li.textContent = 'Acusaciones: ' + (nombresAcusados.join(', ') || 'ninguna');
  els.impRecuento.appendChild(li);
}

/* --- render global --- */

function renderJuego() {
  const enJuego = fase !== 'lobby';
  els.zonaJuego.classList.toggle('oculto', !enJuego || juegoActual !== 'has-sido-tu');
  els.zonaTrivia.classList.toggle('oculto', !enJuego || juegoActual !== 'trivia');
  els.zonaYonunca.classList.toggle('oculto', !enJuego || juegoActual !== 'yo-nunca');
  els.zonaImpostor.classList.toggle('oculto', !enJuego || juegoActual !== 'impostor');
  els.zonaLobo.classList.toggle('oculto', !enJuego || juegoActual !== 'lobo');
  els.zonaVr.classList.toggle('oculto', !enJuego || juegoActual !== 'vr');
  els.zonaReflejos.classList.toggle('oculto', !enJuego || juegoActual !== 'reflejos');
  els.zonaCharadas.classList.toggle('oculto', !enJuego || juegoActual !== 'charadas');
  els.zonaEmojis.classList.toggle('oculto', !enJuego || juegoActual !== 'emojis');

  // Controles comunes
  const esHostJuego = soyHost && enJuego;
  const esFinalHas = juegoActual === 'has-sido-tu' && ronda >= rondasTotales;
  const haySiguiente = esHostJuego && fase === 'revelado' && !esFinalHas;
  els.btnSiguiente.classList.toggle('oculto', !haySiguiente);
  if (haySiguiente && juegoActual === 'has-sido-tu') {
    els.btnSiguiente.textContent = 'Siguiente ronda (' + Math.min(ronda + 1, rondasTotales) + '/' + rondasTotales + ') ▶️';
  }
  els.btnTerminar.classList.toggle('oculto', !esHostJuego);
  if (esHostJuego && esFinalHas && fase === 'revelado') els.btnTerminar.textContent = '🏁 Ver podio y volver a juegos';
  else els.btnTerminar.textContent = '🏁 Terminar juego';
  els.esperandoSiguiente.classList.toggle('oculto', !(enJuego && !soyHost && fase === 'revelado' && !esFinalHas));
  if (!esHostJuego || ['lobo', 'vr', 'reflejos', 'charadas', 'emojis'].includes(juegoActual)) els.btnRevelarYa.classList.add('oculto');

  if (!enJuego) return;

  if (juegoActual === 'lobo') { renderLobo(); return; }
  if (juegoActual === 'vr') { renderVr(); return; }
  if (juegoActual === 'reflejos') { renderReflejos(); return; }
  if (juegoActual === 'charadas') { renderCharadas(); return; }
  if (juegoActual === 'emojis') { renderEmojis(); return; }

  if (juegoActual === 'has-sido-tu') {
    fase === 'votar' ? renderHasVotar() : renderHasRevela();
  } else if (juegoActual === 'trivia') {
    fase === 'votar' ? renderTriviaVotar() : renderTriviaRevela();
  } else if (juegoActual === 'yo-nunca') {
    fase === 'votar' ? renderYonuncaVotar() : renderYonuncaRevela();
  } else if (juegoActual === 'impostor') {
    fase === 'votar' ? renderImpostorVotar() : renderImpostorRevela();
  }
}

function renderTodo() {
  actualizarEstadoConexion();
  document.querySelector('.zona-sala').classList.toggle('oculto', fase !== 'lobby');
  if (fase === 'lobby') renderLobby();
  else renderJuego();
}

/* ---------------- Entrar a la sala ---------------- */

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
  aplicarLobby();

  // Persistencia POR PESTAÑA (sessionStorage): F5 recupera rol y sala.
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

  // R-03: los invitados re-piden estado durante los primeros 15 s para que la
  // recuperación tras recarga sea determinista (el host responde con la ronda).
  if (!soyHost) {
    let intentos = 0;
    const holaTimer = setInterval(() => {
      intentos++;
      if (!enSala || intentos > 5) { clearInterval(holaTimer); return; }
      if (fase === 'lobby') enviar('hola', datosPropios());
      else clearInterval(holaTimer);
    }, 3000);
  }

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

document.querySelectorAll('#selector-juegos [data-juego]').forEach((btn) => {
  btn.addEventListener('click', () => empezarJuego(btn.dataset.juego));
});

document.querySelectorAll('#fila-rondas [data-rondas]').forEach((btn) => {
  btn.addEventListener('click', () => {
    rondasTotales = Number(btn.dataset.rondas) || 10;
    document.querySelectorAll('#fila-rondas [data-rondas]').forEach((b) => {
      b.className = 'btn ' + (Number(b.dataset.rondas) === rondasTotales ? 'btn-primario' : 'btn-secundario');
    });
  });
});

els.btnSiguiente.addEventListener('click', () => {
  if (soyHost && juegoActual) empezarJuego(juegoActual); // siguiente ronda del MISMO juego
});
els.loboBtnFase.addEventListener('click', hostLoboFase);
els.vrVerdad.addEventListener('click', () => enviarVrResp({ tipo: 'vr', paso: 'elegir', eleccion: 'verdad' }));
els.vrReto.addEventListener('click', () => enviarVrResp({ tipo: 'vr', paso: 'elegir', eleccion: 'reto' }));
els.vrHecho.addEventListener('click', () => enviarVrResp({ tipo: 'vr', paso: 'cerrar', salto: false }));
els.vrSaltar.addEventListener('click', () => enviarVrResp({ tipo: 'vr', paso: 'cerrar', salto: true }));
els.reflejosBtn.addEventListener('click', tocarReflejos);
els.reflejosNuevo.addEventListener('click', () => {
  if (!soyHost) return;
  const base = { juego: 'reflejos', ronda: ronda + 1, partida: (ultimoEmpieza && ultimoEmpieza.partida), delayMs: 2000 + Math.floor(Math.random() * 4000) };
  hostReflejosH = { taps: new Map(), timer: null };
  hostReflejosH.timer = setTimeout(() => {
    if (hostReflejosH && hostReflejosH.taps.size === 0) cerrarDuelo(true);
  }, 25000);
  ultimoEmpieza = base;
  enviar('empieza', base);
  aplicarEmpieza(base);
});
// R-06: tocar en cualquier parte del panel también cuenta
els.reflejosPanel.addEventListener('click', tocarReflejos);
els.charadasSiguiente.addEventListener('click', siguienteCharadas);
els.charadasEnviar.addEventListener('click', () => {
  if (chVoto || chRevela) return;
  const texto = String(els.charadasInput.value || '').trim().slice(0, 60);
  if (!texto) { mostrarToast('Escribe tu respuesta ✍️'); return; }
  chVoto = texto;
  enviar('resp', { ronda, juego: 'charadas', valor: { tipo: 'charada', eleccion: texto }, id: miId, nombre: miNombre });
  if (soyHost) hostCharadasResp(miId, texto, miNombre);
  renderTodo();
});
els.charadasInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); els.charadasEnviar.click(); } });
els.emojisEnviar.addEventListener('click', enviarEmojis);
els.emojisInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); enviarEmojis(); } });
els.emojisRevelar.addEventListener('click', revelarEmojis);
els.emojisSiguiente.addEventListener('click', siguienteEmojis);
els.btnTerminar.addEventListener('click', () => {
  if (!soyHost) return;
  const payload = { juego: 'lobby', ronda: ronda + 1 };
  aplicarLobby();
  enviar('empieza', payload);
});
els.btnRevelarYa.addEventListener('click', revelarJuego);
els.impListo.addEventListener('click', () => {
  impPalabraVista = true;
  renderTodo();
});
els.btnAsumirHost.addEventListener('click', () => {
  soyHost = true;
  // C-01: actualizar también la propia entrada para que la corona 👑
  // aparezca en SU pantalla, no solo en las de los demás.
  const yo = jugadores.get(miId);
  if (yo) yo.host = true;
  try { sessionStorage.setItem('nv-sala-host', '1'); } catch (e) {}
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

/* ---------------- Protocolo: recepción ---------------- */

function manejarAccion(accion, payload, meta) {
  switch (accion) {
    case 'hola': {
      registrarJugador(payload, meta);
      enviar('presente', datosPropios());
      // Re-sincronización universal: si tengo una ronda en curso, la comparto
      // (el host lo hace siempre; los invitados ayudan a un host que recargó).
      refrescarOrden();
      break;
    }
    case 'presente': {
      const eraNuevo = !(payload.id && jugadores.has(payload.id));
      registrarJugador(payload, meta);
      // Si acabamos de descubrir a alguien y hay ronda en curso, sincronizamos
      // (su 'hola' pudo perderse mientras cargábamos).
      if (eraNuevo && fase !== 'lobby') refrescarOrden();
      break;
    }
    case 'empieza': {
      // Host que recarga: retoma la partida en curso (misma partida) y las
      // nuevas; ignora solo repeticiones de partidas antiguas.
      if (soyHost && fase === 'lobby' && payload.partida) {
        try {
          const partidaGuardada = sessionStorage.getItem('nv-sala-partida') || '';
          const rondaGuardada = Number(sessionStorage.getItem('nv-sala-ronda') || 0);
          if (payload.partida !== partidaGuardada && payload.ronda <= rondaGuardada) return;
        } catch (e) {}
      }
      if (payload.juego === 'lobby') { aplicarLobby(); return; }
      if (!JUEGOS_SALA.includes(payload.juego)) return;
      if (typeof payload.ronda !== 'number' || payload.ronda < 1) return;
      if (payload.ronda === ronda && fase !== 'lobby' && juegoActual === payload.juego) return;
      if (payload.ronda < ronda) return;
      aplicarEmpieza(payload);
      break;
    }
    case 'resp': {
      if (!soyHost || fase !== 'votar') return;
      if (payload.ronda !== ronda) return;
      const votanteId = payload.id || (meta && (meta.userId || meta.peerId)) || '';
      if (!votanteId || payload.valor === undefined || payload.valor === null) return;
      respuestasHost.set(votanteId, {
        valor: payload.valor,
        nombre: payload.nombre || nombreDe(votanteId)
      });
      renderTodo();
      if (juegoActual === 'lobo') hostLoboResp(votanteId, payload.valor, payload.nombre);
      else if (juegoActual === 'vr') hostVrResp(votanteId, payload.valor, payload.nombre);
      else if (juegoActual === 'reflejos') hostReflejosResp(votanteId, payload.valor.ms, payload.valor.broma, payload.nombre);
      else if (juegoActual === 'charadas') hostCharadasResp(votanteId, payload.valor.eleccion, payload.nombre);
      else if (juegoActual === 'emojis') hostEmojisResp(votanteId, payload.valor.texto, payload.nombre);
      else comprobarTodasLasRespuestas();
      break;
    }
    case 'estado': {
      if (soyHost) return;
      if (payload.juego === 'vr') aplicarEstadoVr(payload);
      else if (payload.juego === 'reflejos') aplicarEstadoReflejos(payload);
      else if (payload.juego === 'charadas') aplicarEstadoCharadas(payload);
      else if (payload.juego === 'emojis') aplicarEstadoEmojis(payload);
      break;
    }
    case 'lobo': {
      if (soyHost) return; // el host ya aplicó el cambio de fase localmente
      aplicarLoboFase(payload);
      break;
    }
    case 'privado': {
      if (payload.para === miId) {
        privadoLobo = payload.texto || '';
        renderTodo();
      }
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

/* ---------------- Arranque ---------------- */

(function init() {
  const params = new URLSearchParams(window.location.search);
  const codigoUrl = normalizarCodigo(params.get('sala') || '');
  if (codigoUrl) els.codigoUnirse.value = codigoUrl;

  try {
    const nombreSesion = sessionStorage.getItem('nv-sala-nombre');
    const nombreGuardado = nombreSesion || localStorage.getItem('nv-sala-nombre');
    const codigoGuardado = sessionStorage.getItem('nv-sala-codigo');
    const hostGuardado = sessionStorage.getItem('nv-sala-host') === '1';
    if (nombreGuardado) els.nombre.value = nombreGuardado;

    if (codigoGuardado && nombreGuardado && (codigoUrl === '' || codigoUrl === codigoGuardado)) {
      els.codigoUnirse.value = codigoGuardado;
      setTimeout(() => {
        entrar({ esHost: hostGuardado, codigoDestino: codigoGuardado });
        // El anfitrión que recarga retoma el último juego (partida nueva, ronda 1)
        // con reintentos: así nadie se queda colgado en el lobby (R-03).
        if (hostGuardado) {
          const storedJuego = sessionStorage.getItem('nv-sala-juego') || '';
          [1200, 4500, 9000].forEach((delay) => {
            setTimeout(() => {
              try {
                if (window.NVSala && window.NVSala.fase === 'lobby' && storedJuego && JUEGOS_SALA.includes(storedJuego)) {
                  empezarJuego(storedJuego);
                }
              } catch (e) {}
            }, delay);
          });
        }
      }, 200);
      return;
    }
  } catch (e) {}

  els.nombre.focus();
})();

// Ayuda para pruebas (sin efectos en el juego).
window.NVSala = {
  get jugadores() { return [...jugadores.values()]; },
  get fase() { return fase; },
  get juego() { return juegoActual; },
  get ronda() { return ronda; },
  get soyHost() { return soyHost; },
  get miId() { return miId; },
  get vr() { return { turnoId: vrTurnoId, carta: vrCarta, orden: ultimoEmpieza && ultimoEmpieza.orden, idx: ultimoEmpieza && ultimoEmpieza.idx }; },
  enviar
};
