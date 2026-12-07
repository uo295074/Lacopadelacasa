import { h, panel, kicker, button, note, number } from './dom.js';
import { CHECKPOINTS, CORRIDOR, COURSES, CUTS, cutRatio, distance, startTrace, traceStep } from './geometry.js';

function brief(text) {
  return h('h2', { class: 'game-question' }, text);
}

const formatSeconds = ms => number(ms / 1000, 2) + ' s';
const pad = (text, className = '') => h('p', { class: 'readout ' + className }, text);
const say = text => h('p', { class: 'game-note' }, text);
const BOARD = 420;

function optionList(options, callback) {
  return h('div', { class: 'options' }, options.map((label, index) =>
    button([h('span', { class: 'option-key', 'aria-hidden': 'true' }, String.fromCharCode(65 + index)), label], () => callback(label), 'choice')));
}

function entry(label, input, onsubmit, labelButton = 'Confirmar') {
  return h('form', { class: 'game-form', onsubmit: event => { event.preventDefault(); onsubmit(input); } },
    h('label', {}, label, input), h('button', { type: 'submit', class: 'button primary wide' }, labelButton));
}

function clock(ctx) {
  const d = ctx.initial.data;
  const readout = pad('0,00 s');
  const stop = button('Parar', () => ctx.submit(Math.max(0, ctx.now - ctx.initial.startsAt)), 'primary wide');
  ctx.onTick = elapsed => { readout.textContent = elapsed < d.hideTime ? formatSeconds(Math.max(0, elapsed)) : '— , —'; };
  return [brief('Para en ' + formatSeconds(d.target)), readout, stop];
}

function memory(ctx) {
  const d = ctx.initial.data;
  if (!d.alive) return [brief('Has quedado fuera de Memoria.'), note('Volverás a jugar en la siguiente ronda de la Copa.')];
  const looking = ctx.initial.phase === 'look';
  const chosen = new Set();
  const status = say(looking ? `Quedan ${d.remaining} jugadores.` : `0 de ${d.count} casillas`);
  const confirm = button('Confirmar cuadrícula', () => ctx.submit([...chosen]), 'primary wide', { disabled: true });
  const sequence = Array.from({ length: d.size ** 2 }, (_, index) => {
    if (looking) return h('div', { class: `cell ${d.pattern.includes(index) ? 'lit' : ''}`, 'aria-hidden': 'true' });
    return h('button', {
      type: 'button', class: 'cell', 'aria-label': `Fila ${Math.floor(index / d.size) + 1}, columna ${index % d.size + 1}`, 'aria-pressed': 'false',
      onclick: event => {
        if (chosen.has(index)) chosen.delete(index);
        else if (chosen.size < d.count) chosen.add(index);
        event.currentTarget.setAttribute('aria-pressed', String(chosen.has(index)));
        status.textContent = `${chosen.size} de ${d.count} casillas`;
        confirm.disabled = chosen.size !== d.count;
      },
    });
  });
  return [brief(looking ? `Nivel ${d.level} · Memoriza estas casillas` : `Nivel ${d.level} · Marca ${d.count} casillas`),
    h('div', { class: 'grid-board', style: `--columns:${d.size}` }, sequence), status, !looking && confirm];
}

function mole(ctx) {
  const d = ctx.initial.data;
  const prompt = d.hint ? h('div', { class: 'role-card' }, kicker('ERES EL TOPO'), brief(d.hint)) : brief(d.question);
  return [prompt, entry('Tu respuesta', h('input', { type: 'text', maxlength: 90, required: true, autocomplete: 'off' }),
    input => ctx.submit(input.value))];
}

function price(ctx) {
  const d = ctx.initial.data;
  const input = h('input', { type: 'text', inputmode: 'decimal', pattern: '[0-9]+([.,][0-9]{1,2})?', placeholder: '0,00', maxlength: 10, required: true });
  return [h('div', { class: 'product' }, h('span', { 'aria-hidden': 'true' }, d.icon), brief(d.product), say(d.detail)),
    entry('Tu precio en euros', input, field => ctx.submit(Number(field.value.replace(',', '.'))))];
}

function pixel(ctx) {
  const d = ctx.initial.data;
  const path = index => `/assets/${d.images}-${index}.webp`;
  const image = h('img', { class: 'pixel-photo', src: path(0), alt: 'Fotografía pixelada del reto' });
  let shown = 0;
  let nextImage;
  ctx.onTick = elapsed => {
    const next = Math.min(4, Math.max(0, Math.floor(elapsed / 4700)));
    if (shown !== next) {
      image.src = path(next);
      shown = next;
    }
    const ahead = Math.min(4, next + 1);
    if (nextImage !== ahead) {
      nextImage = ahead;
      const preload = new Image();
      preload.src = path(ahead);
    }
  };
  return [brief('¿Qué aparece en la foto?'), image, optionList(d.options, ctx.submit)];
}

function drawingCanvas(canvas, strokes) {
  const ink = canvas.getContext('2d');
  ink.clearRect(0, 0, BOARD, BOARD);
  ink.strokeStyle = '#211c35';
  ink.fillStyle = '#211c35';
  ink.lineCap = 'round';
  ink.lineJoin = 'round';
  ink.lineWidth = 6;
  for (const stroke of strokes) {
    if (stroke.length === 1) {
      ink.beginPath();
      ink.arc(stroke[0][0] * BOARD, stroke[0][1] * BOARD, 3, 0, Math.PI * 2);
      ink.fill();
      continue;
    }
    ink.beginPath();
    for (const [i, [x, y]] of stroke.entries()) {
      if (i === 0) ink.moveTo(x * BOARD, y * BOARD);
      else ink.lineTo(x * BOARD, y * BOARD);
    }
    ink.stroke();
  }
}

export function drawingPreview(strokes) {
  const canvas = h('canvas', { width: BOARD, height: BOARD, class: 'drawing-preview', 'aria-label': 'Dibujo de esta ronda' });
  drawingCanvas(canvas, strokes);
  return canvas;
}

function position(event, board) {
  const r = board.getBoundingClientRect();
  const coordinate = value => Math.round(Math.max(0, Math.min(1, value)) * 10000) / 10000;
  return [coordinate((event.clientX - r.left) / r.width), coordinate((event.clientY - r.top) / r.height)];
}

function onlyPointer(canvas, callbacks) {
  let pointer = null;
  canvas.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button > 0) return;
    if (callbacks.start(position(event, canvas)) === false) return;
    canvas.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) callbacks.move?.(position(event, canvas));
  });
  canvas.addEventListener('pointerup', event => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    callbacks.end?.(position(event, canvas));
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    callbacks.cancel?.();
  });
}

function draw(ctx) {
  const canvas = h('canvas', { width: BOARD, height: BOARD, class: 'drawing-board', 'aria-label': 'Zona táctil de dibujo a ciegas' });
  const strokes = [];
  let active, length = 0;
  const ink = canvas.getContext('2d');
  const cursor = p => {
    ink.clearRect(0, 0, BOARD, BOARD);
    if (!p) return;
    ink.beginPath();
    ink.fillStyle = '#a890ca';
    ink.arc(p[0] * BOARD, p[1] * BOARD, 5, 0, Math.PI * 2);
    ink.fill();
  };
  const submit = button('Enviar dibujo', async () => {
    if (await ctx.submit(strokes)) drawingCanvas(canvas, strokes);
  }, 'primary', { disabled: true });
  onlyPointer(canvas, {
    start(p) {
      if (!ctx.canPlay() || strokes.length >= 36 || length >= 460) return false;
      active = [p];
      strokes.push(active);
      length++;
      submit.disabled = false;
      cursor(p);
    },
    move(p) {
      if (!active || active.length >= 110 || length >= 460) return;
      if (distance(p, active.at(-1)) < .007) return;
      active.push(p);
      length++;
      cursor(p);
    },
    end() { active = null; cursor(); },
    cancel() { active = null; cursor(); },
  });
  const erase = button('Borrar', () => {
    strokes.length = 0;
    length = 0;
    active = null;
    submit.disabled = true;
    cursor();
  }, 'secondary');
  return [brief(ctx.initial.data.prompt), canvas, say('El punto te guía. El trazo se verá al enviar.'), h('div', { class: 'split-actions' }, erase, submit)];
}

function vote(ctx) {
  const { choices, eligible } = ctx.initial.data;
  const isDrawing = ctx.initial.game.type === 'draw';
  return [brief(isDrawing ? '¿Cuál es el dibujo más reconocible?' : '¿Quién crees que es el topo?'),
    !eligible && note(isDrawing ? 'Puedes ver los dibujos. Para votar tenías que enviar uno.' : 'En esta fase solo votan los jugadores que respondieron y no son el topo.'),
    h('div', { class: 'gallery voting' }, choices.map(choice =>
      button([isDrawing ? drawingPreview(choice.value) : h('span', { class: 'vote-quote' }, choice.value),
        h('strong', {}, choice.self ? 'Tu respuesta' : choice.name ?? 'Votar dibujo')],
      () => ctx.submit(choice.id), 'vote-card', { disabled: !eligible || choice.self })))];
}

function auction(ctx) {
  const d = ctx.initial.data;
  if (ctx.initial.phase === 'bid') {
    return [brief(d.topic), say(d.example),
      entry('¿Cuántas puedes nombrar?', h('input', { type: 'number', inputmode: 'numeric', min: 1, max: d.topic.includes('Pokémon') ? 45 : 32, required: true }),
        field => ctx.submit(Number(field.value)), 'Apostar')];
  }
  if (!d.bid) return [brief(d.topic), note('Para participar en esta fase había que hacer una apuesta.')];
  return [brief(d.topic), say(`Tu apuesta · ${d.bid}`),
    entry('Tus respuestas', h('textarea', { rows: 5, placeholder: 'Separadas por comas o saltos de línea', maxlength: 1600, required: true }),
      text => ctx.submit(text.value), 'Enviar lista')];
}

function order(ctx) {
  const items = [...ctx.initial.data.order];
  const list = h('div', { class: 'options' });
  let selected = -1;
  function refresh(restoreFocus = -1) {
    list.replaceChildren(...items.map((label, index) =>
      button([h('span', { class: 'option-key' }, String(index + 1)), label], () => {
        if (selected === -1) selected = index;
        else {
          [items[selected], items[index]] = [items[index], items[selected]];
          selected = -1;
        }
        refresh(index);
      }, 'choice order-item', { 'aria-pressed': String(selected === index) })));
    if (restoreFocus >= 0) list.children[restoreFocus].focus();
  }
  refresh();
  return [brief('Del más antiguo al más reciente'), say('Toca dos tarjetas para intercambiarlas.'), list,
    button('Confirmar orden', () => ctx.submit(items), 'primary wide')];
}

function drawPoint(ink, p, color, size) {
  ink.beginPath();
  ink.fillStyle = color;
  ink.arc(p[0] * BOARD, p[1] * BOARD, size, 0, Math.PI * 2);
  ink.fill();
}

function pathOn(ink, points, close = false) {
  ink.beginPath();
  ink.moveTo(points[0][0] * BOARD, points[0][1] * BOARD);
  for (const [x, y] of points.slice(1)) ink.lineTo(x * BOARD, y * BOARD);
  if (close) ink.closePath();
}

function lava(ctx) {
  const course = COURSES[ctx.initial.game.variant];
  const checkpoints = CHECKPOINTS[ctx.initial.game.variant];
  const canvas = h('canvas', { width: BOARD, height: BOARD, class: 'surface lava-surface', 'aria-label': 'Recorrido de El suelo es lava' });
  const ink = canvas.getContext('2d');
  const message = say('Toca la bola y arrástrala.');
  const goal = course.length - 1;
  let trace = startTrace(course), anchor = trace, trail = [], best = [], bestProgress = 0, anchorLength = 0;
  let blocked = false, autoSave = false;
  const save = button('Guardar avance', () => ctx.submit(best), 'primary wide', { disabled: true });

  function paint() {
    ink.clearRect(0, 0, BOARD, BOARD);
    ink.fillStyle = '#31162f';
    ink.fillRect(0, 0, BOARD, BOARD);
    ink.strokeStyle = '#492046';
    ink.lineWidth = 2;
    for (let x = -BOARD; x < BOARD; x += 24) {
      ink.beginPath(); ink.moveTo(x, 0); ink.lineTo(x + BOARD, BOARD); ink.stroke();
    }
    ink.lineCap = 'round';
    ink.lineJoin = 'round';
    pathOn(ink, course);
    ink.strokeStyle = '#ff8b67';
    ink.lineWidth = CORRIDOR * BOARD * 2 + 5;
    ink.stroke();
    ink.strokeStyle = '#e9cbee';
    ink.lineWidth = CORRIDOR * BOARD * 2;
    ink.stroke();
    for (const index of checkpoints) drawPoint(ink, course[index], index <= anchor.progress + .05 ? '#6d49db' : '#9d77b1', 9);
    drawPoint(ink, course.at(-1), '#24473d', 16);
    drawPoint(ink, course.at(-1), '#a3f07a', 10);
    drawPoint(ink, trace.point, '#2b2144', 15);
    drawPoint(ink, trace.point, '#e1ff66', 11);
  }

  function move(p) {
    if (blocked || !ctx.canPlay() || distance(p, trace.point) < .004) return;
    const updated = traceStep(course, trace, p);
    if (!updated) {
      trace = anchor;
      trail.length = anchorLength;
      blocked = true;
      message.textContent = '¡Lava! Vuelve a tocar la bola en el punto de control.';
      paint();
      return;
    }
    trace = updated;
    trail.push(p);
    if (trace.progress > bestProgress) {
      bestProgress = trace.progress;
      best = [...trail];
      save.disabled = false;
      message.textContent = `Mejor avance · ${Math.floor(trace.progress / goal * 100)} %`;
    }
    const passed = checkpoints.findLast(i => i > anchor.progress + .02 && trace.progress >= i && distance(course[i], p) < .035);
    if (passed !== undefined) {
      anchor = trace;
      anchorLength = trail.length;
    }
    paint();
    if (trace.progress === goal || trail.length >= 690) {
      blocked = true;
      ctx.submit(best);
    }
  }
  onlyPointer(canvas, {
    start(p) {
      if (!ctx.canPlay() || distance(p, trace.point) > .09) return false;
      blocked = false;
    },
    move,
    end: move,
  });
  ctx.onTick = (_elapsed, left) => {
    if (!autoSave && ctx.canPlay() && left < 1600 && best.length) {
      autoSave = true;
      ctx.submit(best);
    }
  };
  paint();
  return [brief('Arrastra la bola hasta la meta verde'), canvas, message, save];
}

function cut(ctx) {
  const polygon = CUTS[ctx.initial.game.variant];
  const canvas = h('canvas', { width: BOARD, height: BOARD, class: 'surface cut-surface', 'aria-label': 'Pieza para cortar por la mitad' });
  const ink = canvas.getContext('2d');
  let line;
  const confirm = button('Confirmar corte', () => ctx.submit(line), 'primary wide', { disabled: true });

  function paint() {
    ink.clearRect(0, 0, BOARD, BOARD);
    pathOn(ink, polygon, true);
    ink.fillStyle = '#e1ff66';
    ink.shadowColor = '#a18cff';
    ink.shadowOffsetX = 7;
    ink.shadowOffsetY = 7;
    ink.fill();
    ink.shadowOffsetX = ink.shadowOffsetY = 0;
    if (!line || distance(...line) < .01) return;
    const [a, b] = line;
    const delta = [b[0] - a[0], b[1] - a[1]];
    const length = distance(a, b);
    pathOn(ink, [a.map((value, i) => value - delta[i] * 2 / length), b.map((value, i) => value + delta[i] * 2 / length)]);
    ink.strokeStyle = '#ff8966';
    ink.lineWidth = 4;
    ink.setLineDash([9, 7]);
    ink.stroke();
    ink.setLineDash([]);
    drawPoint(ink, a, '#2d2149', 7);
    drawPoint(ink, b, '#2d2149', 7);
  }
  function finish(p) {
    line[1] = p;
    const ratio = cutRatio(polygon, line);
    confirm.disabled = distance(...line) < .15 || ratio <= .005 || ratio >= .995;
    paint();
  }
  onlyPointer(canvas, {
    start(p) {
      if (!ctx.canPlay()) return false;
      line = [p, p];
      confirm.disabled = true;
      paint();
    },
    move(p) { line[1] = p; paint(); },
    end: finish,
    cancel() { confirm.disabled = true; },
  });
  paint();
  return [brief('Deja dos mitades iguales'), canvas, say('Arrastra el dedo para dibujar la línea de corte.'), confirm];
}

function odd(ctx) {
  const d = ctx.initial.data;
  const cells = Array.from({ length: d.size ** 2 }, (_, index) =>
    h('button', { type: 'button', class: 'cell odd-tile', onclick: () => ctx.submit(index),
      'aria-label': `${index === d.place ? d.special : d.regular} · fila ${Math.floor(index / d.size) + 1}, columna ${index % d.size + 1}` },
    index === d.place ? d.special : d.regular));
  return [brief('Toca el símbolo diferente'), h('div', { class: 'grid-board odd-grid', style: `--columns:${d.size}` }, cells)];
}

function letters(ctx) {
  const d = ctx.initial.data;
  const best = say(d.best ? 'Tu mejor palabra · ' + d.best : 'Aún no has enviado ninguna palabra.');
  const input = h('input', { type: 'text', maxlength: 12, required: true, autocomplete: 'off', spellcheck: 'false' });
  ctx.onSync = state => {
    if (state.data.best) best.textContent = 'Tu mejor palabra · ' + state.data.best;
  };
  return [brief('Forma la palabra más larga'),
    h('div', { class: 'letters' }, [...d.letters].map(char => h('span', {}, char))),
    entry('Tu palabra', input, async field => { if (await ctx.submit(field.value)) field.value = ''; }, 'Validar palabra'), best];
}

function pact(ctx) {
  return [brief('Tu pareja es ' + ctx.initial.data.partner),
    h('div', { class: 'pact-choices' },
      button(['🤝', h('span', {}, 'Compartir')], () => ctx.submit('share'), 'pact-option share'),
      button(['🦹', h('span', {}, 'Robar')], () => ctx.submit('steal'), 'pact-option steal'))];
}

const BUILD = {
  memory, clock,
  more: ctx => [brief('¿Qué hay más?'), optionList(ctx.initial.data.options, ctx.submit)],
  mole, price, pixel, draw,
  button: ctx => [brief('¿Te atreves a pulsar?'), button(['PULSAR', h('span', {}, '✹')], () => ctx.submit('press'), 'red-button'), say('Para pasar, deja que corra el tiempo.')],
  auction, order, lava, cut, odd, letters, pact,
};

export function gameView(initial, send) {
  let state = initial;
  let pending = false;
  const countdown = h('div', { class: 'countdown', 'aria-hidden': 'true' }, '4');
  const timer = h('div', { class: 'timer', 'aria-label': 'Tiempo restante' });
  const bar = h('div', { class: 'timer-track' }, h('span', {}));
  const progress = h('p', { class: 'game-note' });
  const confirmation = h('p', { class: 'confirmation', hidden: true, role: 'status' }, '✓ Enviado. Esperando al resto.');
  const controls = h('div', { class: 'game-controls' });
  const repeat = state.game.type === 'letters';
  const ctx = {
    initial, now: state.serverNow,
    canPlay: () => ctx.now >= state.startsAt && ctx.now < state.deadline && !pending && (!state.sent || repeat),
    async submit(value) {
      if (!ctx.canPlay()) return false;
      pending = true;
      try { return await send(value); }
      finally { pending = false; }
    },
  };
  const phaseLabel = { look: 'MEMORIZA', bid: 'APUESTA', vote: 'VOTACIÓN' }[state.phase];
  controls.append(...(state.phase === 'vote' ? vote(ctx) : BUILD[state.game.type](ctx)).flat().filter(Boolean));
  const element = panel(
    h('div', { class: 'play-head' }, h('div', {}, kicker(`RONDA ${state.round} DE ${state.total}`),
      h('h1', {}, state.game.title)), timer),
    bar, phaseLabel && h('p', { class: 'kicker phase-label' }, phaseLabel),
    countdown, controls, confirmation, progress,
  );

  function sync(update) {
    state = update;
    ctx.onSync?.(state);
    confirmation.hidden = !state.sent || repeat;
    if (state.game.type !== 'button' && state.phase !== 'look' && state.data.alive !== false) {
      progress.textContent = `${state.progress[0]} de ${state.progress[1]} han respondido`;
    }
  }

  let previousSecond = null;
  function tick(now) {
    ctx.now = now;
    const elapsed = now - state.startsAt;
    const left = state.deadline - now;
    const ready = elapsed >= 0;
    countdown.hidden = ready;
    controls.hidden = !ready || (state.phase === 'look' && left <= 0);
    controls.inert = !ready || left <= 0 || pending || (state.sent && !repeat);
    if (ready) ctx.onTick?.(elapsed, left);
    const second = Math.ceil(Math.max(0, ready ? left : -elapsed) / 1000);
    if (previousSecond !== second) {
      previousSecond = second;
      timer.textContent = (ready ? second : Math.ceil((state.deadline - state.startsAt) / 1000)) + ' s';
      if (!ready) countdown.textContent = String(second);
    }
    bar.style.setProperty('--remaining', Math.max(0, Math.min(1, 1 - elapsed / (state.deadline - state.startsAt))));
    bar.classList.toggle('urgent', ready && left < 5000);
  }
  sync(initial);
  tick(state.serverNow);
  return { element, sync, tick };
}
