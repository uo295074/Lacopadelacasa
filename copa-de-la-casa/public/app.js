import { h, panel, kicker, heading, button, note, avatar, number } from './dom.js';
import { SKINS } from './skins.js';
import { gameView, drawingPreview } from './games.js';

const root = document.querySelector('#app');
const toast = document.querySelector('#errors');
const mark = document.querySelector('#room-mark');
const storageKey = 'copa-de-la-casa-session';
let inviteCode = (new URL(location.href).searchParams.get('s') ?? '').toUpperCase();
let session = readSession();
let current = null, revision = -1, stateId = '', ui = null;
let offset = 0, fastestRtt = Infinity, lastPoll = 0, polling = false, busy = false;
let toastTimer;
let entryMode = 'join';

function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved?.token && (!inviteCode || saved.code === inviteCode) ? saved : null;
  } catch {
    return null;
  }
}

function showError(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4700);
}

function writeSession(value) {
  session = value;
  try {
    if (value) localStorage.setItem(storageKey, JSON.stringify(value));
    else {
      localStorage.removeItem(storageKey);
      sessionStorage.removeItem('copa-mobile');
    }
  } catch {
    // Si el navegador bloquea el almacenamiento, la sesión sigue viva en esta pestaña.
  }
}

function resetSession() {
  writeSession(null);
  current = null;
  revision = -1;
  fastestRtt = Infinity;
  stateId = '';
  ui = null;
  showEntry();
}

async function request(method, values = {}, isPolling = false) {
  const original = session;
  const before = Date.now();
  const response = await fetch('/api/game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...(original ?? {}), ...values, method }),
    signal: AbortSignal.timeout(10500),
  });
  const result = await response.json().catch(() => ({}));
  if (session !== original) return false;
  if (!response.ok) {
    if ([401, 404].includes(response.status) && isPolling) resetSession();
    throw new Error(result.error ?? 'La sala no responde. Vuelve a intentarlo.');
  }
  if (result.token) {
    revision = -1;
    fastestRtt = Infinity;
    writeSession({ code: result.code, token: result.token });
  }
  const after = Date.now();
  const rtt = after - before;
  if (rtt <= fastestRtt * 1.25) {
    const candidate = result.state.serverNow - after + Math.min(rtt * .25, 100);
    offset = Number.isFinite(fastestRtt) ? offset * .65 + candidate * .35 : candidate;
    fastestRtt = Math.min(fastestRtt, rtt);
  }
  if (result.revision >= revision) {
    revision = result.revision;
    current = result.state;
    showState();
  }
  return true;
}

async function action(method, values = {}) {
  if (busy) return false;
  busy = true;
  toast.hidden = true;
  try {
    return await request(method, values);
  } catch (error) {
    showError(error.name === 'TypeError' ? 'No hay conexión con la sala. Vuelve a intentarlo.' : error.message);
    return false;
  } finally {
    busy = false;
  }
}

async function poll() {
  if (!session || polling) return;
  const now = Date.now();
  const active = ['play', 'look', 'bid', 'vote'].includes(current?.phase);
  const interval = active ? 1200 : document.hidden ? 5000 : 2100;
  if (now - lastPoll < interval) return;
  lastPoll = now;
  polling = true;
  try {
    await request('state', {}, true);
  } catch (error) {
    if (Date.now() - lastPoll > 2500 || !current) showError(error.name === 'TypeError' ? 'No se pudo conectar con la sala.' : error.message);
  } finally {
    polling = false;
  }
}

function featureIcon() {
  return h('div', { class: 'hero-art', 'aria-hidden': 'true' },
    h('span', { class: 'orbit one' }), h('span', { class: 'orbit two' }),
    h('span', { class: 'art-spark a' }, '✦'), h('span', { class: 'art-spark b' }, '✧'),
    h('span', { class: 'art-token token-a' }, '⚡'), h('span', { class: 'art-token token-b' }, '🎯'),
    h('span', { class: 'art-trophy' }, '🏆'));
}

function showEntry(prefill = {}) {
  mark.hidden = true;
  const name = h('input', { name: 'name', autocomplete: 'nickname', placeholder: 'Tu apodo', maxlength: 20, minlength: 2, required: true, value: prefill.name });
  const mobile = h('input', { name: 'mobile', type: 'tel', autocomplete: 'tel', placeholder: 'Opcional · solo en este dispositivo', maxlength: 28, value: prefill.mobile });
  const code = h('input', { name: 'code', class: 'code-input', placeholder: 'ABC234', maxlength: 6, minlength: 6, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', required: true, value: prefill.code ?? inviteCode });
  let chosen = prefill.skin ?? 'frog';
  const skins = h('div', { class: 'skin-grid', role: 'group', 'aria-label': 'Skins' });
  for (const [id, label, emoji] of SKINS) {
    skins.append(h('button', {
      type: 'button', class: `skin-button skin-${id}`, 'aria-label': label, 'aria-pressed': String(chosen === id),
      onclick: event => {
        chosen = id;
        for (const child of skins.children) child.setAttribute('aria-pressed', String(child === event.currentTarget));
      },
    }, emoji));
  }
  const switchMode = mode => {
    entryMode = mode;
    showEntry({ name: name.value, mobile: mobile.value, code: code.value, skin: chosen });
  };
  const submit = h('button', { class: 'button primary wide', type: 'submit' }, entryMode === 'create' ? 'Crear mi sala' : 'Entrar a jugar');
  const form = h('form', {
    class: 'entry-form', onsubmit: async event => {
      event.preventDefault();
      submit.disabled = true;
      const ok = await action(entryMode, { name: name.value, skin: chosen, ...(entryMode === 'join' ? { code: code.value.toUpperCase() } : {}) });
      if (ok) {
        try {
          if (mobile.value.trim()) sessionStorage.setItem('copa-mobile', mobile.value.trim());
          else sessionStorage.removeItem('copa-mobile');
        } catch { /* En modo privado el teléfono sigue siendo opcional. */ }
      }
      submit.disabled = false;
    },
  },
  entryMode === 'join' && h('label', {}, 'Código de sala', code),
  h('label', {}, 'Apodo', name),
  h('label', {}, 'Móvil', mobile),
  h('fieldset', {}, h('legend', {}, 'Elige tu skin'), skins), submit);
  root.replaceChildren(h('div', { class: 'entry-layout' },
    h('section', { class: 'entry-hero' },
      kicker('30 RONDAS · 15 MINIJUEGOS'),
      h('h1', {}, 'LA COPA', h('br'), 'DE LA ', h('em', {}, 'CASA')),
      featureIcon(),
      h('p', {}, 'Cada uno con su móvil. El podio está en juego.')),
    h('section', { class: 'panel entry-panel' },
      h('div', { class: 'tabs', role: 'group', 'aria-label': 'Modo de entrada' },
        button('Unirme', () => switchMode('join'), 'tab', { 'aria-pressed': String(entryMode === 'join') }),
        button('Crear sala', () => switchMode('create'), 'tab', { 'aria-pressed': String(entryMode === 'create') })),
      h('h2', {}, entryMode === 'create' ? 'Monta la partida' : 'Entra en la partida'), form)));
}

async function copyInvite() {
  const url = new URL('/', location.origin);
  url.searchParams.set('s', session.code);
  try {
    if (!navigator.clipboard) throw new Error('clipboard');
    await navigator.clipboard.writeText(url.href);
  } catch {
    const input = h('input', { value: url.href, readonly: true, 'aria-label': 'Enlace de invitación' });
    input.style.position = 'fixed';
    input.style.top = '0';
    input.style.opacity = '0';
    document.body.append(input);
    input.select();
    const copied = document.execCommand('copy');
    input.remove();
    if (!copied) {
      window.prompt('Copia este enlace para invitar', url.href);
      return;
    }
  }
  showError('Enlace copiado.');
}

function lobby(state) {
  const host = state.you.id === state.host;
  const people = h('div', { class: 'people' }, state.players.map(player =>
    h('div', { class: 'person' }, avatar(player), h('span', { class: 'person-name' }, player.name),
      player.id === state.host && h('span', { class: 'small-badge' }, 'Anfitrión'),
      player.id === state.you.id && h('span', { class: 'dim' }, 'Tú'),
      host && player.id !== state.host && button('×', () => action('kick', { id: player.id }), 'icon-button', { 'aria-label': `Quitar a ${player.name}` }))));
  return h('div', { class: 'stack' },
    h('section', { class: 'invite-card' }, kicker('SALA ABIERTA'), h('h1', {}, session.code),
      button('Copiar enlace de invitación', copyInvite, 'primary')),
    panel(h('div', { class: 'section-line' }, h('h2', {}, 'Jugadores'), h('span', { class: 'small-badge' }, `${state.players.length}/${state.max}`)),
      people, host
        ? button('Empezar partida', () => action('advance', { key: state.key }), 'primary wide', { disabled: state.players.length < state.min })
        : note('El anfitrión empezará la partida.'),
      state.players.length < state.min && note(`Hace falta un mínimo de ${state.min} jugadores.`)),
    button('Volver a la entrada', resetSession, 'link-button'));
}

function intro(state) {
  const readingTime = Math.max(0, state.introReadyAt - state.serverNow);
  const start = button('Empezar reto', () => action('advance', { key: state.key }), 'primary wide', { disabled: readingTime > 0 });
  if (readingTime > 0) setTimeout(() => { start.disabled = false; }, readingTime);
  return panel(h('div', { class: 'intro-header' }, h('span', { class: 'big-icon', 'aria-hidden': 'true' }, state.game.icon),
    heading(state.game.title, `RONDA ${state.round} DE ${state.total}`)),
    h('div', { class: 'instruction' }, h('h2', {}, 'Cómo se juega'), ...state.game.instructions.map(text => h('p', {}, text)),
      ['more', 'mole'].includes(state.game.type)
        ? note('Cada acierto vale 8 puntos de base.')
        : !['pact', 'button'].includes(state.game.type) && note('Base por puesto · 10, 7 y 5 puntos. Otras marcas válidas ganan 2.')),
    state.game.multiplier > 1 && h('div', { class: 'mult-banner' }, `Puntos ×${number(state.game.multiplier, state.game.multiplier % 1 ? 1 : 0)}`),
    state.you.id === state.host
      ? start
      : note('El anfitrión dará paso al reto.'));
}

function scoreboard(rows, state, isPodium) {
  if (!rows.length) return null;
  if (!isPodium) return h('div', { class: 'rank-list' }, rows.map(row =>
    h('div', { class: `rank-row ${row.id === state.you.id ? 'is-you' : ''}` },
      avatar(row, 'small'), h('div', { class: 'rank-name' }, row.name, row.detail && h('small', {}, row.detail)), h('strong', {}, '+' + row.earned))));
  const leaders = rows.filter(row => row.rank <= 3).slice(0, 3);
  const order = leaders.length === 3 ? [leaders[1], leaders[0], leaders[2]] : leaders;
  return h('div', { class: 'stack' },
    h('div', { class: 'podium' }, order.map(row =>
      h('div', { class: `podium-place place-${row.rank}` },
        avatar(row, 'podium-avatar'), h('strong', {}, row.name),
        h('span', { class: 'podium-score' }, row.score + ' pts'),
        h('div', { class: 'podium-step', 'aria-label': `Puesto ${row.rank}` }, row.rank)))),
    h('div', { class: 'rank-list' }, rows.map(row =>
      h('div', { class: `rank-row ${row.id === state.you.id ? 'is-you' : ''}` },
        h('span', { class: 'rank-num' }, row.rank), avatar(row, 'small'), h('div', { class: 'rank-name' }, row.name), h('strong', {}, row.score + ' pts')))));
}

function result(state) {
  const final = state.phase === 'finished';
  const podium = state.phase === 'podium' || final;
  const winner = final && state.standings.filter(row => row.rank === 1);
  const title = final ? 'Podio final' : podium ? 'Podio provisional' : 'Resultado';
  const next = final
    ? button('Volver a la entrada', resetSession, 'secondary wide')
    : state.you.id === state.host
      ? button('Siguiente ronda', () => action('advance', { key: state.key }), 'primary wide')
      : note('El anfitrión abrirá la siguiente ronda.');
  const details = h('div', { class: 'stack' },
    h('div', { class: 'round-result' }, h('strong', {}, `+${state.earned} pts`),
      h('div', {}, h('h3', {}, state.game.title), state.detail && h('p', {}, state.detail))),
    state.reveal && h('p', { class: 'result-reveal' }, state.reveal),
    state.image && h('img', { class: 'pixel-photo', src: state.image, alt: 'Imagen sin pixelar' }),
    state.sources?.map(([label, url]) => h('a', { class: 'source', href: url, target: '_blank', rel: 'noopener noreferrer' }, label)),
    state.gallery?.length ? h('div', { class: 'gallery' }, state.gallery.map(item =>
      h('article', { class: 'gallery-item' },
        state.game.type === 'draw' ? drawingPreview(item.value) : h('p', {}, item.value),
        h('strong', {}, item.name + (item.mole ? ' · Topo' : '')),
        item.votes != null && h('small', {}, item.votes + (item.votes === 1 ? ' voto' : ' votos'))))) : null);
  return panel(heading(title, final ? '30 DE 30 RONDAS' : `RONDA ${state.round} DE ${state.total}`),
    winner && h('p', { class: 'mult-banner' }, `🏆 ${winner.map(row => row.name).join(' y ')}`),
    podium && scoreboard(state.standings, state, true),
    podium ? h('details', { class: 'last-result' }, h('summary', {}, 'Ver resultado de esta ronda'), details) : details,
    !podium && scoreboard(state.roundScores, state, false), next);
}

function showState() {
  const state = current;
  mark.hidden = false;
  mark.textContent = state.phase === 'lobby' ? session.code : `${session.code} · ${state.score} pts`;
  const id = state.phase + ':' + state.key;
  if (state.phase === 'lobby') {
    root.replaceChildren(lobby(state));
    return;
  }
  if (id !== stateId) {
    stateId = id;
    ui = null;
    if (state.phase === 'intro') root.replaceChildren(intro(state));
    else if (['result', 'podium', 'finished'].includes(state.phase)) root.replaceChildren(result(state));
    else {
      ui = gameView(state, value => action('submit', { key: state.key, value }));
      root.replaceChildren(ui.element);
    }
    window.scrollTo({ top: 0 });
  }
  ui?.sync(state);
}

if (!session) showEntry();
else root.replaceChildren(panel(heading('Conectando…', 'LA COPA DE LA CASA'), button('Volver a la entrada', resetSession, 'link-button')));
setInterval(poll, 350);
poll();

function animate() {
  ui?.tick(Date.now() + offset);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
