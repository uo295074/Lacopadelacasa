export const GAMES = {
  memory: ['Memoria', '🧠', 'Memoriza las casillas iluminadas. Cuando se oculten, toca el mismo número de casillas y confirma.', 'Si fallas, quedas fuera de este reto. Si todos los que quedan fallan, gana quien acertó más casillas. Si hay empate, los empatados juegan otra cuadrícula.'],
  clock: ['A ojo', '⏱️', 'Se sortea un tiempo objetivo para todos. Cuando arranque el reloj, sus cifras desaparecerán. Pulsa «Parar» cuando creas que has llegado al objetivo.', 'Gana quien se quede más cerca, por arriba o por abajo. Solo tienes un intento.'],
  more: ['¿Qué hay más?', '🌍', 'Elige cuál de las dos cantidades es mayor. Solo puedes enviar una opción.', 'Todos los aciertos dan puntos. Al final verás las cifras y las fuentes.'],
  mole: ['El topo', '🕵️', 'Todos reciben una pregunta salvo el topo, que solo ve una pista de la temática. Escribe una respuesta corta sin leer en voz alta lo que te ha tocado.', 'Leed las respuestas y votad a quien creáis que se está inventando el contexto. El topo gana puntos si pasa desapercibido.'],
  price: ['El precio justo', '💸', 'Adivina el precio de referencia en euros de un producto real, sin contar el envío. Puedes usar decimales.', 'Gana la estimación más cercana. El precio y la tienda se muestran al terminar.'],
  pixel: ['Píxel a píxel', '👁️', 'La foto empieza muy pixelada y se aclara por pasos. Elige qué aparece en ella.', 'Solo hay un intento. Entre quienes acierten, una respuesta más temprana vale más.'],
  draw: ['Dibujo a ciegas', '✍️', 'Dibuja lo que se pide con el dedo. Verás el trazo cuando envíes el dibujo. Puedes borrar y empezar de nuevo.', 'Votad en el móvil el dibujo más reconocible. Los dibujos son anónimos durante la votación y no puedes votarte a ti.'],
  button: ['El botón codicioso', '🔴', 'Tenéis unos segundos para decidir si pulsáis el botón. Tu decisión se mantiene en secreto hasta que acabe el tiempo.', 'Un clic en todo el grupo da 10 puntos a quien pulsó. Con varios clics nadie cobra. Con cero clics, todos ganan 3.'],
  auction: ['La subasta absurda', '🎤', 'Apuesta cuántas respuestas distintas puedes escribir sobre el tema que salga. Después tendrás 35 segundos. Separa las respuestas con comas o saltos de línea.', 'Gana la apuesta más alta que alguien haya cumplido. Si hay empate, cuentan las respuestas válidas. Las palabras repetidas cuentan una vez.'],
  order: ['El montaje', '🎞️', 'Ordena cuatro tarjetas de la más antigua a la más reciente. Toca una tarjeta y luego otra para intercambiarlas.', 'Puntúa el orden relativo entre cada par de tarjetas. La solución muestra los años.'],
  lava: ['El suelo es lava', '🔥', 'Arrastra la bola desde la salida hasta la meta. Si atraviesas la lava, vuelves al último punto de control.', 'Gana quien llegue antes. Si no llegas, puedes guardar hasta dónde avanzaste.'],
  cut: ['Corta por la mitad', '✂️', 'Arrastra el dedo de un lado al otro de la pieza para trazar una recta. Puedes repetir el gesto antes de confirmar.', 'Gana quien deje las dos superficies más iguales.'],
  odd: ['Encuentra al intruso', '🔎', 'Entre todas las figuras hay una distinta. Tócala antes de que se acabe el tiempo.', 'Solo tienes un intento. Entre quienes acierten, gana quien tarde menos.'],
  letters: ['La bolsa de letras', '🔤', 'Envía la palabra española más larga que puedas formar con las letras disponibles. Cada ficha se puede usar una vez.', 'Cuenta el vocabulario integrado. Se ignoran las tildes, la ñ tiene su propia ficha y los empates comparten posición. Puedes enviar varias palabras para mejorar tu marca.'],
  pact: ['El pacto', '🤝', 'Te toca una pareja. Elegís en secreto si compartir o robar. Si sois impares, a alguien le tocará una pareja virtual.', 'Dos «Compartir» dan 7 puntos a cada uno. Si solo uno roba, se lleva 10 y el otro 0. Dos «Robar» dan 0.']
};

// Cada juego aparece una vez en cada mitad. Las cinco últimas rondas valen el doble.
export const SCHEDULE = [
  'odd', 'more', 'clock', 'mole', 'cut',
  'memory', 'price', 'button', 'order', 'draw',
  'lava', 'pixel', 'auction', 'letters', 'pact',
  'more', 'odd', 'price', 'mole', 'clock',
  'order', 'memory', 'button', 'draw', 'letters',
  'auction', 'cut', 'lava', 'pixel', 'pact',
];

const elephant = 'https://www.fws.gov/cites/species/african-elephant';
const mcd = 'https://corporate.mcdonalds.com/content/dam/sites/corp/nfl/pdf/McD%20-%202024%20Annual%20Report%20to%20Shareholders.pdf#page=26';

export const CONTENT = {
  more: [
    { choices: ['Elefantes africanos en libertad', 'Restaurantes McDonald’s en el mundo'], correct: 'Elefantes africanos en libertad', reveal: 'Unos 415.000 elefantes africanos frente a 43.477 restaurantes McDonald’s al cierre de 2024.', sources: [['U.S. Fish & Wildlife Service', elephant], ['Informe anual de McDonald’s 2024', mcd]] },
    { choices: ['Constelaciones oficiales', 'Elementos de la tabla periódica'], correct: 'Elementos de la tabla periódica', reveal: 'La IAU reconoce 88 constelaciones. La tabla periódica de IUPAC tiene 118 elementos.', sources: [['IAU', 'https://www.iau.org/IAU/Astronomy-FAQs/Constellations.aspx'], ['IUPAC', 'https://iupac.org/what-we-do/periodic-table-of-elements/']] },
  ],
  mole: [
    { question: '¿Qué llevarías tú para salvar una fiesta aburrida?', hint: 'Una fiesta en casa. La respuesta suele ser un objeto o algo que llevas.', limit: 90 },
    { question: '¿Qué excusa darías para librarte de recoger la casa al día siguiente?', hint: 'El día después de una noche de fiesta. Escribe una frase corta en primera persona.', limit: 90 },
  ],
  price: [
    { product: 'Un rollo de papel higiénico de peluche', detail: 'Amuseables Toilet Roll de Jellycat', icon: '🧻', price: 30, source: ['Jellycat · precio europeo de referencia', 'https://eu.jellycat.com/amuseables-toilet-roll/'] },
    { product: 'Una máquina expendedora de minifiguras LEGO', detail: 'LEGO Ideas 21358 · 1.343 piezas', icon: '🧱', price: 169.99, source: ['LEGO España · precio de referencia', 'https://www.lego.com/es-es/product/minifigure-vending-machine-21358'] },
  ],
  pixel: [
    { images: 'p01', choices: ['Un gato', 'Un búho', 'Una ardilla', 'Un zorro'], correct: 'Un gato' },
    { images: 'p02', choices: ['Una taza de café', 'Una sopa', 'Un cuenco de cereales', 'Un helado'], correct: 'Una taza de café' },
  ],
  draw: ['Un dinosaurio en patinete', 'Un pingüino pinchando música'],
  auction: [
    {
      topic: 'Pokémon de la primera generación', example: 'Escribe los nombres de Pokémon de la Pokédex original de Kanto (números 1–151).',
      entries: ('Bulbasaur Ivysaur Venusaur Charmander Charmeleon Charizard Squirtle Wartortle Blastoise Caterpie Metapod Butterfree Weedle Kakuna Beedrill Pidgey Pidgeotto Pidgeot Rattata Raticate Spearow Fearow Ekans Arbok Pikachu Raichu Sandshrew Sandslash Nidoran♀ Nidorina Nidoqueen Nidoran♂ Nidorino Nidoking Clefairy Clefable Vulpix Ninetales Jigglypuff Wigglytuff Zubat Golbat Oddish Gloom Vileplume Paras Parasect Venonat Venomoth Diglett Dugtrio Meowth Persian Psyduck Golduck Mankey Primeape Growlithe Arcanine Poliwag Poliwhirl Poliwrath Abra Kadabra Alakazam Machop Machoke Machamp Bellsprout Weepinbell Victreebel Tentacool Tentacruel Geodude Graveler Golem Ponyta Rapidash Slowpoke Slowbro Magnemite Magneton Farfetch’d Doduo Dodrio Seel Dewgong Grimer Muk Shellder Cloyster Gastly Haunter Gengar Onix Drowzee Hypno Krabby Kingler Voltorb Electrode Exeggcute Exeggutor Cubone Marowak Hitmonlee Hitmonchan Lickitung Koffing Weezing Rhyhorn Rhydon Chansey Tangela Kangaskhan Horsea Seadra Goldeen Seaking Staryu Starmie Mr-Mime Scyther Jynx Electabuzz Magmar Pinsir Tauros Magikarp Gyarados Lapras Ditto Eevee Vaporeon Jolteon Flareon Porygon Omanyte Omastar Kabuto Kabutops Aerodactyl Snorlax Articuno Zapdos Moltres Dratini Dragonair Dragonite Mewtwo Mew').split(' '),
      aliases: { 'mr mime': 'Mr-Mime', 'nidoran': 'Nidoran♀', 'nidoran hembra': 'Nidoran♀', 'nidoran macho': 'Nidoran♂' },
    },
    {
      topic: 'Selecciones del Mundial de Catar 2022', example: 'Escribe los nombres en español de las selecciones que jugaron el Mundial masculino de 2022.',
      entries: 'Alemania|Arabia Saudí|Argentina|Australia|Bélgica|Brasil|Camerún|Canadá|Catar|Corea del Sur|Costa Rica|Croacia|Dinamarca|Ecuador|España|Estados Unidos|Francia|Gales|Ghana|Inglaterra|Irán|Japón|Marruecos|México|Países Bajos|Polonia|Portugal|Senegal|Serbia|Suiza|Túnez|Uruguay'.split('|'),
      aliases: { qatar: 'Catar', usa: 'Estados Unidos', eeuu: 'Estados Unidos', 'ee uu': 'Estados Unidos', holanda: 'Países Bajos', 'arabia saudita': 'Arabia Saudí', 'república de corea': 'Corea del Sur', 'corea sur': 'Corea del Sur', mejico: 'México' },
    },
  ],
  order: [
    [['Sputnik 1 entra en órbita', 1957], ['Primera llegada humana a la Luna', 1969], ['Cae el Muro de Berlín', 1989], ['Se presenta el primer iPhone', 2007]],
    [['Vuelo de los hermanos Wright', 1903], ['Nace la World Wide Web en el CERN', 1989], ['Se lanza Wikipedia', 2001], ['Se lanza Pokémon GO', 2016]],
  ],
  odd: [['🧊', '💎'], ['⏰', '🕰️']],
  letters: ['ACIMNOPRT', 'AEGILMOST'],
};

