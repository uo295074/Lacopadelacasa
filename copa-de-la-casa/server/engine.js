import { randomBytes, randomInt, createHash } from 'node:crypto';
import { CONTENT, GAMES, SCHEDULE } from './content.js';
import { SKINS } from '../public/skins.js';
import { WORDS } from './words.js';
import { CUTS, COURSES, cutRatio, distance, startTrace, traceStep } from '../public/geometry.js';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 16;
export const ROUND_COUNT = SCHEDULE.length;
const DURATIONS = { clock: 21000, more: 16000, mole: 25000, price: 22000, pixel: 24000, draw: 31000, button: 8500, auction: 15500, order: 23000, lava: 34000, cut: 22000, odd: 17000, letters: 25000, pact: 17000 };
const RANK_POINTS = [10, 7, 5];
const seconds = ms => (ms / 1000).toFixed(2).replace('.', ',') + ' s';
const euros = n => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);

export class GameError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function ensure(condition, message = 'Esa jugada no es válida.', status = 400) {
  if (!condition) throw new GameError(message, status);
}

export const randomToken = () => randomBytes(32).toString('base64url');
export const tokenHash = token => createHash('sha256').update(token).digest('hex');
export const roomCode = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');
export const newRoom = () => ({ phase: 'lobby', index: -1, host: null, players: [], round: null });

export function addPlayer(room, name, skin, token) {
  ensure(room.phase === 'lobby', 'Esta partida ya ha empezado.', 409);
  ensure(room.players.length < MAX_PLAYERS, 'La sala está llena.', 409);
  name = typeof name === 'string' ? name.trim().replace(/\s+/gu, ' ') : '';
  ensure(name.length >= 2 && name.length <= 20 && !/[\p{Cc}\p{Cf}]/u.test(name), 'El apodo tiene que tener entre 2 y 20 caracteres.');
  ensure(SKINS.some(option => option[0] === skin), 'Elige una skin.');
  ensure(!room.players.some(player => player.name.normalize('NFKC').toLocaleLowerCase('es') === name.normalize('NFKC').toLocaleLowerCase('es')), 'Ya hay alguien con ese apodo.', 409);
  const player = { id: randomBytes(8).toString('hex'), key: tokenHash(token), name, skin, score: 0, wins: 0, lastFive: 0 };
  room.players.push(player);
  room.host ??= player.id;
  return player;
}

export function authenticate(room, token) {
  ensure(typeof token === 'string' && /^[\w-]{43}$/.test(token), 'Tu sesión ya no está disponible.', 401);
  const key = tokenHash(token);
  const player = room.players.find(candidate => candidate.key === key);
  ensure(player, 'Tu sesión ya no está disponible.', 401);
  return player;
}

function shuffled(items) {
  const values = [...items];
  for (let i = values.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

function normalize(value) {
  return value.toLocaleLowerCase('es').replace(/ñ/g, '~').normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/[^a-z0-9~♀♂]/g, '').replace(/~/g, 'ñ');
}

function multiplier(index) {
  return index >= 25 ? 2 : index >= 20 ? 1.5 : 1;
}

function openIntro(room, now) {
  const index = ++room.index;
  const type = SCHEDULE[index];
  const variant = SCHEDULE.slice(0, index).includes(type) ? 1 : 0;
  room.phase = 'intro';
  room.round = { type, variant, seq: 0, introReadyAt: now + 5200, input: {}, results: {}, detail: {} };
}

function stage(room, phase, now, duration, countIn = 0) {
  const r = room.round;
  room.phase = phase;
  r.seq++;
  r.startsAt = now + countIn;
  r.deadline = r.startsAt + duration;
  r.input = {};
}

function nextGrid(room, alive, now) {
  const r = room.round;
  const level = (r.memory?.level ?? 0) + 1;
  const size = Math.min(7, 3 + Math.floor((level - 1) / 2));
  const quantity = Math.min(size * size - 2, 3 + level - 1 + r.variant);
  const pattern = shuffled(Array.from({ length: size * size }, (_, i) => i)).slice(0, quantity);
  r.memory = { level, size, pattern, alive };
  stage(room, 'look', now, Math.max(1750, 3900 - level * 170), 2600);
}

function begin(room, now) {
  const r = room.round;
  const data = CONTENT[r.type]?.[r.variant];
  const ids = room.players.map(p => p.id);
  if (r.type === 'memory') {
    nextGrid(room, ids, now);
    return;
  }
  if (r.type === 'clock') {
    const candidate = randomInt(28, 111) * 100;
    r.target = candidate === room.lastTarget ? (candidate === 11000 ? 2800 : candidate + 100) : candidate;
    room.lastTarget = r.target;
    r.hideTime = 650;
  }
  if (r.type === 'more' || r.type === 'pixel') r.options = shuffled(data.choices);
  if (r.type === 'mole') {
    const candidates = ids.filter(id => id !== room.lastMole);
    r.mole = shuffled(candidates)[0];
    room.lastMole = r.mole;
  }
  if (r.type === 'order') r.order = shuffled(data.map(([label]) => label));
  if (r.type === 'odd') {
    r.size = r.variant === 0 ? 6 : 7;
    r.odd = randomInt(r.size ** 2);
  }
  if (r.type === 'pact') {
    const available = shuffled(ids);
    if (available.length % 2 && available.at(-1) === room.lastVirtual) available.push(available.shift());
    r.partners = {};
    while (available.length >= 2) {
      const [a, b] = available.splice(0, 2);
      r.partners[a] = b;
      r.partners[b] = a;
    }
    if (available.length) {
      r.partners[available[0]] = null;
      r.virtual = randomInt(10) < 6 ? 'share' : 'steal';
      room.lastVirtual = available[0];
    }
  }
  const duration = r.type === 'button' && r.variant ? 6500 : DURATIONS[r.type];
  stage(room, r.type === 'auction' ? 'bid' : 'play', now, duration, 3900);
}

function participants(room) {
  const { phase, round: r } = room;
  if (r.type === 'memory') return r.memory.alive;
  if (r.type === 'auction' && phase === 'play') return Object.keys(r.bids);
  if (r.type === 'mole' && phase === 'vote') return room.players.map(p => p.id).filter(id => id !== r.mole && r.responses[id]);
  if (r.type === 'draw' && phase === 'vote') return Object.keys(r.responses);
  return room.players.map(p => p.id);
}

const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const point = p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && v >= 0 && v <= 1);
const sameMembers = (given, allowed) => Array.isArray(given) && given.length === allowed.length
  && new Set(given).size === allowed.length && given.every(value => allowed.includes(value));

function clean(value, max) {
  ensure(typeof value === 'string', 'Escribe una respuesta.');
  const result = value.trim();
  ensure(result.length > 0 && result.length <= max, 'Revisa la longitud de tu respuesta.');
  return result;
}

function acceptedAuction(text, data) {
  const map = new Map(data.entries.map(entry => [normalize(entry), entry]));
  for (const [alias, entry] of Object.entries(data.aliases)) map.set(normalize(alias), entry);
  return [...new Set(text.split(/[,;\n]+/).map(answer => map.get(normalize(answer))).filter(Boolean))];
}

function validWord(word, letters) {
  if (!/^[\p{L}]+$/u.test(word)) return false;
  const normalized = normalize(word);
  if (normalized.length < 3 || !WORDS.has(normalized)) return false;
  let left = letters.toLowerCase();
  for (const letter of normalized) {
    if (!left.includes(letter)) return false;
    left = left.replace(letter, '');
  }
  return true;
}

function submit(room, player, action, now) {
  const r = room.round;
  ensure(['play', 'bid', 'vote'].includes(room.phase) && action.key === `${room.index}:${r.seq}`, 'Esta fase ya terminó.', 409);
  ensure(now >= r.startsAt, 'Espera a que termine la cuenta atrás.', 409);
  ensure(now < r.deadline, 'Se acabó el tiempo.', 409);
  ensure(participants(room).includes(player.id), 'Ya no participas en esta fase.', 409);
  const prior = r.input[player.id];
  if (prior && r.type !== 'letters') return false;
  const data = CONTENT[r.type]?.[r.variant];
  const v = action.value;
  let value = v;
  if (room.phase === 'vote') {
    ensure(typeof v === 'string' && v !== player.id && Object.hasOwn(r.responses, v), 'Elige una respuesta de otra persona.');
  } else if (room.phase === 'bid') {
    ensure(whole(v, 1, Math.min(data.entries.length, 45)), 'Introduce una apuesta válida.');
  } else {
    switch (r.type) {
      case 'memory':
        ensure(Array.isArray(v) && v.length === r.memory.pattern.length && new Set(v).size === v.length
          && v.every(i => whole(i, 0, r.memory.size ** 2 - 1)), 'Marca el número exacto de casillas.');
        break;
      case 'clock':
        ensure(Number.isFinite(v) && v >= 0 && v <= 20500 && Math.abs(v - (now - r.startsAt)) <= 2500);
        value = Math.round(v);
        break;
      case 'more':
      case 'pixel':
        ensure(r.options.includes(v), 'Elige una de las opciones.');
        break;
      case 'mole':
        value = clean(v, data.limit);
        break;
      case 'price':
        ensure(Number.isFinite(v) && v >= 0 && v <= 100000, 'Escribe un precio válido.');
        value = Math.round(v * 100) / 100;
        break;
      case 'draw':
        ensure(Array.isArray(v) && v.length <= 36 && v.length > 0 && v.every(stroke => Array.isArray(stroke)
          && stroke.length > 0 && stroke.length <= 110 && stroke.every(point))
          && v.reduce((sum, stroke) => sum + stroke.length, 0) <= 460, 'El dibujo está vacío o es demasiado largo.');
        break;
      case 'button':
        ensure(v === 'press');
        break;
      case 'auction':
        value = acceptedAuction(clean(v, 1600), data);
        break;
      case 'order':
        ensure(sameMembers(v, r.order), 'Ordena las cuatro tarjetas.');
        break;
      case 'lava': {
        const course = COURSES[r.variant];
        ensure(Array.isArray(v) && v.length <= 700 && v.length > 0 && v.every(point), 'Guarda un recorrido válido.');
        let trace = startTrace(course);
        for (const next of v) {
          trace = traceStep(course, trace, next);
          ensure(trace, 'Un tramo del recorrido ha salido del camino.');
        }
        value = Math.floor(trace.progress * 1000);
        break;
      }
      case 'cut':
        ensure(Array.isArray(v) && v.length === 2 && v.every(point) && distance(...v) >= .15, 'Traza una línea larga sobre la pieza.');
        value = cutRatio(CUTS[r.variant], v);
        ensure(value > .005 && value < .995, 'La línea tiene que cortar la pieza en dos.');
        break;
      case 'odd':
        ensure(whole(v, 0, r.size ** 2 - 1));
        break;
      case 'letters':
        value = clean(v, 16).toLocaleLowerCase('es');
        ensure(validWord(value, data), 'Esa palabra no figura en el vocabulario o usa letras que no tienes.');
        ensure(!prior || normalize(value).length > normalize(prior.value).length, 'Tu nueva palabra debe mejorar la anterior.');
        break;
      case 'pact':
        ensure(v === 'share' || v === 'steal');
        break;
    }
  }
  r.input[player.id] = { value, at: now - r.startsAt };
  return true;
}

function rankingRows(room) {
  const compare = (a, b) => b.score - a.score
    || (room.phase === 'finished' ? b.lastFive - a.lastFive || b.wins - a.wins : 0);
  const players = [...room.players].sort((a, b) => compare(a, b) || a.name.localeCompare(b.name, 'es'));
  let rank = 1;
  return players.map((player, index) => {
    if (index && compare(players[index - 1], player) !== 0) rank = index + 1;
    return { ...publicPlayer(player), score: player.score, rank };
  });
}

function awardRanks(metrics, results) {
  let index = 0, position = 0, previous;
  for (const [id, metric] of Object.entries(metrics).sort((a, b) => b[1] - a[1])) {
    if (previous !== metric) position = index;
    results[id] = RANK_POINTS[position] ?? 2;
    previous = metric;
    index++;
  }
}

function endRound(room, base, reveal, sources = []) {
  const r = room.round;
  const factor = multiplier(room.index);
  r.reveal = reveal;
  r.sources = sources;
  for (const p of room.players) {
    const points = Math.round((base[p.id] ?? 0) * factor);
    r.results[p.id] = points;
    p.score += points;
    if (base[p.id] === 10) p.wins++;
    if (room.index >= 25) p.lastFive += points;
  }
  room.phase = room.index === ROUND_COUNT - 1 ? 'finished' : (room.index + 1) % 5 === 0 ? 'podium' : 'result';
}

function resolveMemory(room, now) {
  const r = room.round;
  const { alive, pattern, level } = r.memory;
  r.memoryMetrics ??= {};
  const perfect = [];
  let bestMiss = -1;
  let contenders = [];
  for (const id of alive) {
    const answer = r.input[id]?.value;
    if (!answer) {
      r.detail[id] = 'Sin respuesta en esta cuadrícula.';
      continue;
    }
    const hits = answer.filter(i => pattern.includes(i)).length;
    r.memoryMetrics[id] = level * 100 + hits;
    r.detail[id] = `${hits}/${pattern.length} casillas · nivel ${level}`;
    if (hits === pattern.length) perfect.push(id);
    if (hits > bestMiss) {
      contenders = [id];
      bestMiss = hits;
    } else if (hits === bestMiss) {
      contenders.push(id);
    }
  }
  const survivors = perfect.length ? perfect : contenders;
  // El tope evita que un empate repetido bloquee una partida.
  if (survivors.length > 1 && level < 12) {
    nextGrid(room, survivors, now);
    return;
  }
  const results = {};
  awardRanks(r.memoryMetrics, results);
  endRound(room, results, `Memoria terminada en el nivel ${level}.`);
}

function finishVoting(room) {
  const r = room.round;
  const metrics = {}, base = {};
  const counts = {};
  for (const { value } of Object.values(r.input)) counts[value] = (counts[value] ?? 0) + 1;
  if (r.type === 'draw') {
    for (const [id, count] of Object.entries(counts)) metrics[id] = count;
    awardRanks(metrics, base);
    r.gallery = room.players.filter(p => r.responses[p.id]).map(p => ({
      name: p.name, value: r.responses[p.id].value, votes: counts[p.id] ?? 0,
    })).sort((a, b) => b.votes - a.votes);
    endRound(room, base, Object.keys(counts).length ? 'Así ha quedado la votación de los dibujos.' : 'No hubo votos en esta ronda.');
    return;
  }
  const mole = room.players.find(p => p.id === r.mole);
  const votes = Object.values(r.input);
  for (const [id, answer] of Object.entries(r.input)) {
    if (answer.value === r.mole) base[id] = 8;
  }
  if (votes.length && r.responses[r.mole]) {
    const moleVotes = counts[r.mole] ?? 0;
    base[r.mole] = moleVotes === 0 ? 10 : moleVotes < Math.max(...Object.values(counts)) ? 7 : 0;
  }
  r.gallery = room.players.filter(p => r.responses[p.id]).map(p => ({
    name: p.name, value: r.responses[p.id].value, votes: counts[p.id] ?? 0, mole: p.id === r.mole,
  }));
  endRound(room, base, `El topo era ${mole.name}. La pregunta era «${CONTENT.mole[r.variant].question}»`);
}

function finishPlay(room, now) {
  const r = room.round;
  const data = CONTENT[r.type]?.[r.variant];
  if (r.type === 'memory') return resolveMemory(room, now);
  if (r.type === 'mole' || r.type === 'draw') {
    r.responses = r.input;
    r.voteOrder = shuffled(Object.keys(r.responses));
    stage(room, 'vote', now, 23000, 2500);
    if (r.voteOrder.length < 2) finishVoting(room);
    return;
  }
  const base = {}, metrics = {};
  let reveal = '', sources = [];
  switch (r.type) {
    case 'clock':
      reveal = `El objetivo era ${seconds(r.target)}.`;
      break;
    case 'more':
      reveal = data.reveal;
      sources = data.sources;
      break;
    case 'price':
      reveal = `El precio de referencia era ${euros(data.price)}.`;
      sources = [data.source];
      break;
    case 'pixel':
      reveal = `La foto escondía esto · ${data.correct.toLowerCase()}.`;
      r.revealImage = `/assets/${data.images}-4.webp`;
      break;
    case 'button': {
      const ids = Object.keys(r.input);
      if (!ids.length) for (const p of room.players) base[p.id] = 3;
      if (ids.length === 1) base[ids[0]] = 10;
      endRound(room, base, ids.length === 1
        ? `${room.players.find(p => p.id === ids[0]).name} fue la única persona que pulsó.`
        : ids.length ? `Pulsaron ${ids.length} personas. El botón se quedó con los puntos.` : 'Nadie pulsó. Todos ganan puntos.');
      return;
    }
    case 'auction':
      reveal = 'Solo puntúan las apuestas que se han cumplido.';
      break;
    case 'order':
      reveal = data.map(([label, year]) => `${year} · ${label}`).join('\n');
      break;
    case 'lava':
      reveal = 'La meta manda. Si nadie llega, se premia el tramo más largo.';
      break;
    case 'cut':
      reveal = 'Cuanto más cerca de 50/50, mejor.';
      break;
    case 'odd':
      reveal = `El intruso era ${data[1]}, en la fila ${Math.floor(r.odd / r.size) + 1}, columna ${r.odd % r.size + 1}.`;
      break;
    case 'letters':
      reveal = 'Puntúa tu palabra válida más larga.';
      break;
    case 'pact':
      reveal = 'Las decisiones secretas ya están sobre la mesa.';
      r.gallery = room.players.map(p => ({
        name: p.name, value: r.input[p.id]?.value === 'share' ? 'Compartir' : r.input[p.id]?.value === 'steal' ? 'Robar' : 'Sin elección',
      }));
      break;
  }
  for (const [id, { value, at }] of Object.entries(r.input)) {
    switch (r.type) {
      case 'clock': {
        const error = Math.abs(value - r.target);
        metrics[id] = -error;
        r.detail[id] = `${seconds(value)} · diferencia ${seconds(error)}`;
        break;
      }
      case 'more':
        if (value === data.correct) base[id] = 8;
        r.detail[id] = value === data.correct ? 'Correcto' : 'Fallaste';
        break;
      case 'price':
        metrics[id] = -Math.abs(Math.round(value * 100) - Math.round(data.price * 100));
        r.detail[id] = euros(value);
        break;
      case 'pixel':
        if (value === data.correct) metrics[id] = -Math.floor(at / 100);
        r.detail[id] = value === data.correct ? seconds(at) : 'Fallaste';
        break;
      case 'auction':
        if (value.length >= r.bids[id].value) metrics[id] = r.bids[id].value * 1000 + value.length;
        r.detail[id] = `${value.length}/${r.bids[id].value} válidas${value.length ? ' · ' + value.join(', ') : ''}`;
        break;
      case 'order': {
        const correct = data.map(([label]) => label);
        let pairs = 0;
        for (let a = 0; a < value.length; a++) for (let b = a + 1; b < value.length; b++) {
          if (correct.indexOf(value[a]) < correct.indexOf(value[b])) pairs++;
        }
        if (pairs > 0) metrics[id] = pairs;
        r.detail[id] = `${pairs}/6 relaciones correctas`;
        break;
      }
      case 'lava': {
        const end = (COURSES[r.variant].length - 1) * 1000;
        const finished = value === end;
        if (value > 0) metrics[id] = finished ? 100000 - Math.floor(at / 100) : value;
        r.detail[id] = finished ? seconds(at) : `${Math.floor(value / end * 100)} % del recorrido`;
        break;
      }
      case 'cut': {
        const first = Math.round(value * 1000) / 10;
        metrics[id] = -Math.round(Math.abs(.5 - value) * 1000);
        r.detail[id] = `${first.toFixed(1)} % / ${(100 - first).toFixed(1)} %`.replaceAll('.', ',');
        break;
      }
      case 'odd':
        if (value === r.odd) metrics[id] = -Math.floor(at / 100);
        r.detail[id] = value === r.odd ? seconds(at) : 'Fallaste';
        break;
      case 'letters':
        metrics[id] = normalize(value).length;
        r.detail[id] = `${value} · ${metrics[id]} letras`;
        break;
      case 'pact': {
        const other = r.partners[id] ? r.input[r.partners[id]]?.value : r.virtual;
        base[id] = !other ? 3 : other === 'share' ? (value === 'steal' ? 10 : 7) : 0;
        r.detail[id] = other === 'share' ? 'Tu pareja compartió.' : other === 'steal' ? 'Tu pareja eligió robar.' : 'Tu pareja no respondió.';
        break;
      }
    }
  }
  awardRanks(metrics, base);
  endRound(room, base, reveal, sources);
}

export function advanceTimed(room, now) {
  const r = room.round;
  if (!r || !['look', 'play', 'bid', 'vote'].includes(room.phase) || now < r.startsAt) return false;
  const fullTime = room.phase === 'play' && ['button', 'letters'].includes(r.type);
  if (now < r.deadline && (room.phase === 'look' || fullTime || !participants(room).every(id => Object.hasOwn(r.input, id)))) return false;
  switch (room.phase) {
    case 'look':
      stage(room, 'play', now, 13000);
      break;
    case 'bid':
      r.bids = r.input;
      stage(room, 'play', now, 35000, 2800);
      if (!Object.keys(r.bids).length) finishPlay(room, now);
      break;
    case 'vote':
      finishVoting(room);
      break;
    case 'play':
      finishPlay(room, now);
      break;
  }
  return true;
}

export function command(room, player, action, now) {
  if (action.method === 'submit') return submit(room, player, action, now);
  ensure(player.id === room.host, 'Solo el anfitrión puede hacer esto.', 403);
  if (action.method === 'kick') {
    ensure(room.phase === 'lobby' && action.id !== room.host, 'Solo puedes quitar jugadores en la sala de espera.');
    const length = room.players.length;
    room.players = room.players.filter(p => p.id !== action.id);
    return length !== room.players.length;
  }
  ensure(action.method === 'advance', 'Acción desconocida.');
  ensure(action.key === viewKey(room), 'La pantalla ya ha cambiado.', 409);
  if (room.phase === 'lobby') {
    ensure(room.players.length >= MIN_PLAYERS, `Necesitáis al menos ${MIN_PLAYERS} jugadores.`);
    openIntro(room, now);
  } else if (room.phase === 'intro') {
    ensure(now >= room.round.introReadyAt, 'Deja unos segundos para leer las instrucciones.', 409);
    begin(room, now);
  } else if (room.phase === 'result' || room.phase === 'podium') {
    openIntro(room, now);
  } else {
    throw new GameError('La ronda sigue en curso.', 409);
  }
  return true;
}

function viewKey(room) {
  return `${room.index}:${room.round?.seq ?? 0}`;
}

function publicPlayer({ id, name, skin }) {
  return { id, name, skin };
}

function playView(room, id) {
  const r = room.round;
  const data = CONTENT[r.type]?.[r.variant];
  if (room.phase === 'vote') {
    return {
      eligible: participants(room).includes(id),
      choices: r.voteOrder.map(candidate => ({
        id: candidate, value: r.responses[candidate].value,
        self: candidate === id,
        name: r.type === 'mole' ? room.players.find(p => p.id === candidate).name : undefined,
      })),
    };
  }
  if (r.type === 'memory') return {
    size: r.memory.size, count: r.memory.pattern.length, level: r.memory.level,
    alive: r.memory.alive.includes(id), remaining: r.memory.alive.length,
    pattern: room.phase === 'look' && r.memory.alive.includes(id) ? r.memory.pattern : undefined,
  };
  switch (r.type) {
    case 'clock': return { target: r.target, hideTime: r.hideTime };
    case 'more': return { options: r.options };
    case 'mole': return id === r.mole ? { hint: data.hint } : { question: data.question };
    case 'price': return { product: data.product, detail: data.detail, icon: data.icon };
    case 'pixel': return { images: data.images, options: r.options };
    case 'draw': return { prompt: data };
    case 'auction': return { topic: data.topic, example: data.example, bid: r.bids?.[id]?.value };
    case 'order': return { order: r.order };
    case 'odd': return { size: r.size, regular: data[0], special: data[1], place: r.odd };
    case 'letters': return { letters: data, best: r.input[id]?.value };
    case 'pact': return { partner: room.players.find(p => p.id === r.partners[id])?.name ?? 'Pareja virtual' };
    default: return {};
  }
}

export function snapshot(room, player, now) {
  const r = room.round;
  const phase = room.phase;
  const result = ['result', 'podium', 'finished'].includes(phase);
  return {
    phase, key: viewKey(room), serverNow: now, you: publicPlayer(player),
    host: room.host, players: room.players.map(publicPlayer), round: room.index + 1,
    total: ROUND_COUNT, min: MIN_PLAYERS, max: MAX_PLAYERS, score: player.score,
    ...(r ? {
      game: { type: r.type, variant: r.variant, title: GAMES[r.type][0], icon: GAMES[r.type][1], instructions: GAMES[r.type].slice(2), multiplier: multiplier(room.index) },
      ...(phase === 'intro' ? { introReadyAt: r.introReadyAt } : {}),
      ...(!result && phase !== 'intro' ? {
        startsAt: r.startsAt, deadline: r.deadline, sent: Object.hasOwn(r.input, player.id),
        progress: r.type === 'button' ? undefined : [Object.keys(r.input).length, participants(room).length],
        data: playView(room, player.id),
      } : {}),
    } : {}),
    ...(result ? {
      reveal: r.reveal, sources: r.sources, image: r.revealImage, gallery: r.gallery,
      earned: r.results[player.id], detail: r.detail[player.id],
      roundScores: room.players.map(p => ({ ...publicPlayer(p), earned: r.results[p.id], detail: r.detail[p.id] }))
        .sort((a, b) => b.earned - a.earned),
    } : {}),
    ...(['podium', 'finished'].includes(phase) ? { standings: rankingRows(room) } : {}),
  };
}
