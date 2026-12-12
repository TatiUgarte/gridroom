// Helpers de interfaz: formatos de fecha, avatares, estados vacíos y errores.
import { TIMEZONE, SESSION_LABEL } from '../lib/config.js';
import { esc, initials, teamInfo } from '../lib/util.js';
import { PHOTOS } from '../lib/photos.js';
import { TRACKS } from '../lib/circuits.js';
import { SEED_NUMBERS } from '../lib/model.js';

export { esc };
const F = (/** @type {Intl.DateTimeFormatOptions} */ o) => new Intl.DateTimeFormat('es-UY', { timeZone: TIMEZONE, ...o });
const fDay = F({ weekday: 'short', day: 'numeric', month: 'short' });
const fTime = F({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fDate = F({ day: 'numeric', month: 'short' });
const fFull = F({ weekday: 'long', day: 'numeric', month: 'long' });

/** @param {string|number|null} t */
export const day = (t) => (t == null ? 'A confirmar' : fDay.format(new Date(t)));
/** @param {string|number|null} t */
export const time = (t) => (t == null ? 'A confirmar' : fTime.format(new Date(t)));
/** @param {string|number|null} t */
export const date = (t) => (t == null ? 'A confirmar' : fDate.format(new Date(t)));
/** @param {string|number|null} t */
export const full = (t) => (t == null ? 'A confirmar' : fFull.format(new Date(t)));
/** @param {string|number|null} t */
export const dayTime = (t) => (t == null ? 'A confirmar' : `${fDay.format(new Date(t))} · ${fTime.format(new Date(t))}`);
/** @param {import('../lib/types.js').SessionType} k */
export const sessionLabel = (k) => SESSION_LABEL[k];

/** ¿Color claro? (texto oscuro encima, como McLaren, Mercedes o Alpine) @param {string} hex */
export function light(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150;
}

/** Copito fijo al lado de Norris (está freezado). @param {string} key */
export const flake = (key) => (key === 'norris' ? '<span class="flake-s" aria-hidden="true">❄️</span>' : '');

/** Etiqueta «Fe ciega» (Alonso puesto primero). */
export const FAITH = '<span class="faith">Fe ciega 🙏</span>';

/** Número de auto del piloto (o null si no se conoce). @param {{key:string, number?:number|null}} d */
export const carNumber = (d) => d.number ?? SEED_NUMBERS[d.key] ?? null;

/** Placa de piloto: color del equipo con su número (o foto con licencia libre si existe). @param {{key:string, name:string, team?:string, number?:number|null}} d @param {string} [cls] */
export function avatar(d, cls = '') {
  const c = teamInfo(d.team ?? '').color;
  const ph = PHOTOS[d.key];
  const n = carNumber(d);
  return `<span class="badge ${light(c) ? 'dark-text' : ''} ${cls}" style="--team:${esc(c)}" data-drv="${esc(d.key)}" aria-hidden="true">${ph ? `<img src="${esc(ph.src)}" alt="" loading="lazy">` : esc(n ?? initials(d.name))}</span>`;
}

/** Pestañas de la sección Campeonato (tabla, duelo y calculadora). @param {'tabla'|'duelo'|'calc'} on */
export const champTabs = (on) => `<nav class="seg" aria-label="Campeonato">${[['tabla', '#/campeonato', 'Tabla'], ['duelo', '#/estadisticas', 'Duelo'], ['calc', '#/calculadora', 'Calculadora']]
  .map(([k, h, l]) => `<a href="${h}" ${k === on ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;

/** Silueta del circuito de una fecha. @param {number} round @param {string} [cls] */
export function track(round, cls = '') {
  const p = TRACKS[round];
  return p ? `<svg class="track ${cls}" viewBox="0 0 200 120" aria-hidden="true"><path d="${p}"/></svg>` : '';
}

/** @param {{key:string, name:string, team?:string, code?:string, number?:number|null}} d @param {boolean} [showTeam] */
export function driverCell(d, showTeam = true) {
  return `<span class="drv" data-drv="${esc(d.key)}">${avatar(d)}<span><span class="nm">${esc(d.name)}${flake(d.key)}</span>${showTeam ? `<br><span class="tm">${esc(teamInfo(d.team ?? '').name)}</span>` : ''}</span></span>`;
}

/** @param {string} key */
export const teamCell = (key) => `<span class="tc" style="--tc:${esc(teamInfo(key).color)}"></span>${esc(teamInfo(key).name)}`;

/** @param {string} title @param {string} [text] @param {string} [action] */
export const empty = (title, text = '', action = '') => `<div class="empty"><b>${esc(title)}</b>${esc(text)}${action ? `<div style="margin-top:14px">${action}</div>` : ''}</div>`;
/** @param {string} text */
export const errorBox = (text) => `<div class="err-box" role="alert">${esc(text)}</div>`;
export const skeleton = (h = 260) => `<div class="sk" style="height:${h}px"></div>`;

/** @param {string} text */
export function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

/** Pestañas accesibles. @param {string} id @param {[string,string][]} items @param {string} active */
export const tabs = (id, items, active) =>
  `<div class="tabs" role="tablist" id="${id}">${items.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${k === active}">${esc(l)}</button>`).join('')}</div>`;

/**
 * Achica el texto hasta que entre en su caja, midiendo lo que realmente se dibuja (sirve con cualquier letra).
 * Con group=true todos quedan del mismo tamaño (el del que más tuvo que achicarse).
 * @param {HTMLElement[]} els @param {number} max Tamaño máximo en px @param {boolean} [group]
 */
export function fitText(els, max, group = false) {
  const run = () => {
    const sizes = els.map((el) => {
      el.style.fontSize = `${max}px`;
      const w = el.clientWidth, sw = el.scrollWidth;
      return sw > w ? Math.floor(max * (w / sw) * 0.97) : max;
    });
    const min = Math.min(...sizes);
    els.forEach((el, i) => { el.style.fontSize = `${group ? min : sizes[i]}px`; });
  };
  run();
  // Cuando termina de cargar la tipografía cambia el ancho: se vuelve a medir.
  document.fonts?.ready.then(run);
  addEventListener('resize', run);
  return () => removeEventListener('resize', run);
}
