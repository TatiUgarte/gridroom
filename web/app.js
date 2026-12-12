// GRIDROOM — arranque y router por hash.
import { S, loadSeason, loadMe } from './store.js';
import { errorBox, esc, toast } from './ui.js';
import { home } from './views/home.js';
import { calendar, gp } from './views/calendar.js';
import { standings, calculator } from './views/standings.js';
import { stats } from './views/stats.js';
import { driver } from './views/driver.js';
import { predictions } from './views/predict.js';
import { leagues, league } from './views/leagues.js';
import { account, rules } from './views/account.js';

/** @typedef {(main:HTMLElement, params:string[]) => (void|(() => void)|Promise<void|(() => void)>)} View */

/** @type {[RegExp, View, string][]} */
const routes = [
  [/^\/?$/, home, 'GRIDROOM'],
  [/^\/calendario$/, calendar, 'Calendario'],
  [/^\/gp\/(\d+)$/, gp, 'Gran Premio'],
  [/^\/campeonato$/, standings, 'Campeonato'],
  [/^\/calculadora(?:\/([\w-]+))?$/, calculator, 'Calculadora'],
  [/^\/piloto\/([\w-]+)$/, driver, 'Piloto'],
  [/^\/estadisticas(?:\/([\w-]+)\/([\w-]+))?$/, stats, 'Estadísticas'],
  [/^\/pronosticos$/, predictions, 'Pronósticos'],
  [/^\/ligas$/, leagues, 'Ligas'],
  [/^\/liga\/([\w-]+)$/, league, 'Liga'],
  [/^\/cuenta$/, account, 'Cuenta'],
  [/^\/reglas$/, rules, 'Reglas'],
];

const main = /** @type {HTMLElement} */ (document.getElementById('app'));
/** @type {(() => void)|void} */
let cleanup;

async function render() {
  const path = location.hash.replace(/^#/, '').split('#')[0] || '/';
  const hit = routes.map(([re, v, t]) => ({ m: re.exec(path), v, t })).find((x) => x.m);
  if (typeof cleanup === 'function') cleanup();
  cleanup = undefined;
  const section = '/' + (path.split('/')[1] ?? '');
  document.querySelectorAll('.nav a, .bottom a').forEach((a) => {
    const href = (a.getAttribute('href') ?? '').slice(1);
    const on = href === '/' ? path === '/' : section.startsWith(href) || (href === '/ligas' && section === '/liga') || (href === '/calendario' && section === '/gp') || (href === '/campeonato' && ((section === '/estadisticas' && Boolean(a.closest('.bottom'))) || section === '/piloto'));
    on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
  if (!hit) { main.innerHTML = errorBox('Esa página no existe.'); return; }
  document.title = hit.t === 'GRIDROOM' ? 'GRIDROOM · F1 2027' : `${hit.t} · GRIDROOM`;
  if (!S.model) { main.innerHTML = S.dataError ? errorBox(S.dataError) : main.innerHTML; if (!S.model) return; }
  try {
    cleanup = await hit.v(main, /** @type {RegExpExecArray} */ (hit.m).slice(1));
  } catch (e) {
    console.error(e);
    main.innerHTML = errorBox(`Algo falló al mostrar esta sección: ${/** @type {Error} */ (e).message}`);
  }
}

function paintWho() {
  const w = /** @type {HTMLElement} */ (document.getElementById('who'));
  w.innerHTML = S.me ? `<span class="av" style="width:28px;height:28px;font-size:11px">${esc(S.me.username.slice(0, 2).toUpperCase())}</span><b>${esc(S.me.username)}</b>` : 'Entrar';
}

// Easter egg: cualquier toque en algo de Alonso, o elegirlo en una lista (Duelo, calculadora, pronósticos).
let lastNano = 0;
const nano = () => { if (Date.now() - lastNano < 3000) return; lastNano = Date.now(); toast('¿Se viene la 33? 🏆'); };
// pointerdown y no click: en el iPhone, tocar una lista desplegable no dispara click.
document.addEventListener('pointerdown', (e) => { if (/** @type {HTMLElement} */ (e.target).closest?.('[data-drv="alonso"]')) nano(); });
document.addEventListener('change', (e) => { const t = e.target; if (t instanceof HTMLSelectElement && t.value === 'alonso') nano(); });

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
document.addEventListener('gr:auth', async () => { await loadMe(); paintWho(); render(); });

(async () => {
  await Promise.all([loadSeason(), loadMe()]);
  paintWho();
  render();
  // Refresca los datos cada 5 minutos mientras la pestaña está abierta.
  setInterval(async () => { if (document.visibilityState === 'visible') { await loadSeason(); } }, 5 * 60_000);
})();
