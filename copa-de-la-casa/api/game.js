import { setTimeout as pause } from 'node:timers/promises';
import {
  addPlayer, advanceTimed, authenticate, command, GameError, newRoom, randomToken, roomCode, snapshot,
} from '../server/engine.js';
import { gameStore } from '../server/store.js';

const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const VALID_CODE = /^[A-HJ-NP-Z2-9]{6}$/;
const METHODS = new Set(['state', 'submit', 'advance', 'kick']);
const reply = (data, status = 200) => Response.json(data, { headers: HEADERS, status });

async function readAction(request) {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new GameError('Usa un cuerpo JSON.', 415);
  if (Number(request.headers.get('content-length')) > 64000) throw new GameError('El envío es demasiado grande.', 413);
  const buffer = await request.text();
  if (buffer.length > 64000) throw new GameError('El envío es demasiado grande.', 413);
  let action;
  try {
    action = JSON.parse(buffer);
  } catch {
    throw new GameError('El envío no es válido.');
  }
  if (!action || typeof action !== 'object' || Array.isArray(action)) throw new GameError('El envío no es válido.');
  return action;
}

export async function POST(request) {
  const enteredAt = Date.now();
  try {
    const action = await readAction(request);
    const store = gameStore();
    if (action.method === 'create') {
      const token = randomToken();
      const state = newRoom();
      const player = addPlayer(state, action.name, action.skin, token);
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = roomCode();
        if (await store.create(code, state)) return reply({ code, token, revision: 0, state: snapshot(state, player, Date.now()) });
      }
      throw new GameError('No se pudo reservar un código. Inténtalo otra vez.', 503);
    }
    const code = typeof action.code === 'string' ? action.code.trim().toUpperCase() : '';
    if (!VALID_CODE.test(code)) throw new GameError('Introduce un código de sala válido.');
    const joining = action.method === 'join';
    if (!joining && !METHODS.has(action.method)) throw new GameError('Acción desconocida.');
    const token = joining ? randomToken() : action.token;
    for (let attempt = 0; attempt < 20; attempt++) {
      const row = await store.read(code);
      if (!row) throw new GameError('No existe una sala activa con ese código.', 404);
      const state = row.state;
      const player = joining ? addPlayer(state, action.name, action.skin, token) : authenticate(state, token);
      // Conserva la hora de recepción de una jugada aunque otra escritura gane la carrera.
      const now = action.method === 'submit' ? enteredAt : Date.now();
      let changed = joining || advanceTimed(state, now);
      if (!joining && action.method !== 'state') {
        changed = command(state, player, action, now) || changed;
        changed = advanceTimed(state, now) || changed;
      }
      if (!changed) return reply({ code, revision: row.revision, state: snapshot(state, player, Date.now()) });
      const committed = await store.update(code, row.revision, state);
      if (committed) return reply({
        code, ...(joining ? { token } : {}), revision: committed.revision, state: snapshot(state, player, Date.now()),
      });
      await pause(12 + Math.random() * Math.min(20 * (attempt + 1), 140));
    }
    throw new GameError('La sala está ocupada. Inténtalo otra vez.', 503);
  } catch (error) {
    if (error instanceof GameError) return reply({ error: error.message }, error.status);
    console.error('Copa de la Casa:', error.message);
    return reply({ error: 'El servidor no pudo conectar con la partida. Inténtalo de nuevo.' }, 503);
  }
}
