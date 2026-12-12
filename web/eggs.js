// Easter eggs: guiños discretos (un cartelito que aparece y se va, nunca tapa nada importante).
import { toast } from './ui.js';

/** Frase por piloto, al tocarlo o elegirlo en una lista. @type {Record<string, string>} */
const DRIVER = {
  alonso: '¿Se viene la 33? 🏆',
  norris: '❄️ (está freezado)',
  leclerc: '📻 Estamos chequeando…',
  verstappen: 'Simply lovely',
  hamilton: 'Bono, my tyres are gone',
  piastri: '😐',
  sainz: '🎵 Smooth operator',
  russell: 'Mr. Saturday',
};

let last = 0;
/** Muestra un guiño, como mucho uno cada 3 segundos. @param {string} text */
export function egg(text) {
  if (Date.now() - last < 3000) return;
  last = Date.now();
  toast(text);
}

/** Copito de nieve al lado del apellido de Norris, unos segundos. @param {Element} el */
function freeze(el) {
  const name = el.querySelector('.nm, .ln') ?? el;
  if (name.querySelector('.flake')) return;
  const f = document.createElement('span');
  f.className = 'flake'; f.textContent = '❄️'; f.setAttribute('aria-hidden', 'true');
  name.append(f);
  setTimeout(() => f.remove(), 3000);
}

/** Luces de largada: cinco rojas que se encienden y se apagan juntas. */
function lightsOut() {
  if (document.querySelector('.lights')) return;
  const box = document.createElement('div');
  box.className = 'lights'; box.setAttribute('role', 'status');
  box.innerHTML = `<div class="row5">${'<i></i>'.repeat(5)}</div><b></b>`;
  document.body.append(box);
  const dots = box.querySelectorAll('i');
  dots.forEach((d, i) => setTimeout(() => d.classList.add('on'), 450 * (i + 1)));
  setTimeout(() => { dots.forEach((d) => d.classList.remove('on')); /** @type {HTMLElement} */ (box.querySelector('b')).textContent = 'Lights out and away we go!'; }, 450 * 5 + 900);
  setTimeout(() => box.classList.add('bye'), 450 * 5 + 3200);
  setTimeout(() => box.remove(), 450 * 5 + 3700);
}

export function installEggs() {
  // pointerdown y no click: en el iPhone, tocar una lista desplegable no dispara click.
  document.addEventListener('pointerdown', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    // Mientras se ordena el pronóstico no salta nada: serían 22 carteles seguidos.
    if (!t.closest || t.closest('.sort')) return;
    const el = t.closest('[data-drv]');
    const key = el instanceof HTMLElement ? String(el.dataset.drv) : '';
    if (!DRIVER[key]) return;
    if (key === 'norris' && el) freeze(el);
    egg(DRIVER[key]);
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLSelectElement)) return;
    if (t.id === 'g-sc' && t.value === '1') return egg('Bernd ya se está poniendo el casco');
    if (DRIVER[t.value]) egg(DRIVER[t.value]);
  });

  // Cinco toques seguidos en el logo encienden las luces de largada.
  let taps = 0, timer = 0;
  document.querySelector('.wordmark')?.addEventListener('click', () => {
    taps++;
    clearTimeout(timer);
    timer = window.setTimeout(() => { taps = 0; }, 1500);
    if (taps >= 5) { taps = 0; lightsOut(); }
  });
}
