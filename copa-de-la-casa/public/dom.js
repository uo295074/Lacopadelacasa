import { SKINS } from './skins.js';

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, value);
  }
  for (const child of children.flat(Infinity)) {
    if (child != null && child !== false) node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

export const panel = (...children) => h('section', { class: 'panel' }, children);
export const kicker = text => h('p', { class: 'kicker' }, text);
export const heading = (title, context) => h('div', { class: 'section-head' }, context && kicker(context), h('h1', {}, title));
export const button = (text, fn, className = 'primary', props = {}) =>
  h('button', { type: 'button', class: 'button ' + className, onclick: fn, ...props }, text);
export const note = text => h('p', { class: 'note' }, text);

export function avatar(player, size = '') {
  const skin = SKINS.find(item => item[0] === player.skin) ?? SKINS[0];
  return h('span', { class: `avatar skin-${skin[0]} ${size}`, 'aria-hidden': 'true' }, skin[2]);
}

export const number = (v, digits = 0) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v);
