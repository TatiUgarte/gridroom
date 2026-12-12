// Estadísticas: duelo entre dos pilotos (evolución de puntos y números de la temporada).
import { S } from '../store.js';
import { teamInfo } from '../../lib/util.js';
import { pointsSeries, driverStats, headToHead, niceScale } from '../../lib/stats.js';
import { esc, carNumber, champTabs, light, fitText, flake } from '../ui.js';

/** Otro tono del mismo color, para distinguir a dos compañeros. @param {string} hex */
function shade(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const to = light(hex) ? 0 : 255, k = light(hex) ? 0.45 : 0.42;
  const ch = (/** @type {number} */ v) => Math.round(v + (to - v) * k).toString(16).padStart(2, '0');
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}

/** @param {HTMLElement} main @param {string[]} params */
export function stats(main, params) {
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  const list = m.drivers;
  const has = (/** @type {string|undefined} */ k) => Boolean(k && list.some((d) => d.key === k));
  let a = has(params[0]) ? params[0] : list[0].key;
  // Por defecto, el mejor rival de otro equipo (un duelo entre compañeros es el menos interesante).
  const teamOfA = list.find((d) => d.key === a)?.team;
  let b = has(params[1]) && params[1] !== a ? params[1] : (list.find((d) => d.key !== a && d.team !== teamOfA)?.key ?? list.find((d) => d.key !== a)?.key ?? a);

  main.innerHTML = `${champTabs('duelo')}<h1 class="sr">Duelo de pilotos</h1><div id="duel"></div>`;
  const box = /** @type {HTMLElement} */ (document.getElementById('duel'));

  /** @type {(() => void)|undefined} */
  let unfit;
  const draw = () => {
    const A = /** @type {(typeof list)[number]} */ (list.find((d) => d.key === a));
    const B = /** @type {(typeof list)[number]} */ (list.find((d) => d.key === b));
    const ca = teamInfo(A.team).color;
    // Compañeros de equipo: el segundo va en blanco para poder distinguirlos.
    // Compañeros de equipo: el segundo va en otro tono del mismo color (más oscuro si es claro, más claro si es oscuro).
    const cb = teamInfo(B.team).color.toLowerCase() === ca.toLowerCase() ? shade(ca) : teamInfo(B.team).color;
    const len = Math.max(...[A, B].map((D) => (D.name.split(' ').slice(1).join(' ') || D.name).length));
    const sa = driverStats(m, a), sb = driverStats(m, b), h2h = headToHead(m, a, b);

    const opts = (/** @type {string} */ sel, /** @type {string} */ other) => list.map((d) =>
      `<option value="${esc(d.key)}" ${d.key === sel ? 'selected' : ''} ${d.key === other ? 'disabled' : ''}>${d.pos}. ${esc(d.name)}${d.key === 'norris' ? ' ❄️' : ''}</option>`).join('');
    const side = (/** @type {typeof A} */ D, /** @type {string} */ c, /** @type {'l'|'r'} */ s, /** @type {string} */ other) => {
      const [first, ...rest] = D.name.split(' ');
      const last = rest.join(' ') || first;
      const n = carNumber(D);
      const meta = [esc(teamInfo(D.team).name), n == null ? '' : String(n)];
      return `<label class="pick ${s}" style="--c:${esc(c)}" data-drv="${esc(D.key)}">
        <span class="fn">${esc(first)}</span><span class="ln" style="--len:${len}">${esc(last)}${flake(D.key)}</span>
        <span class="meta">${(s === 'r' ? meta.reverse() : meta).filter(Boolean).join(' <i>|</i> ')}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3"/></svg></span>
        <select aria-label="Cambiar piloto ${s === 'l' ? 'de la izquierda' : 'de la derecha'}" data-side="${s}">${opts(D.key, other)}</select>
      </label>`;
    };
    const ghost = (/** @type {typeof A} */ D, /** @type {'l'|'r'} */ s) => `<span class="half ${s}" aria-hidden="true" data-drv="${esc(D.key)}"><span class="bignum" style="--n:${String(carNumber(D) ?? D.code).length}">${esc(carNumber(D) ?? D.code)}</span></span>`;

    box.innerHTML = `
      <section class="duel" style="--a:${esc(ca)};--b:${esc(cb)}" aria-label="Elegí los dos pilotos">
        <div class="duel-hero">${ghost(A, 'l')}${ghost(B, 'r')}<span class="stripe" aria-hidden="true"></span>
          <a class="chip-btn l" href="#/piloto/${esc(a)}">Ver ficha</a><a class="chip-btn r" href="#/piloto/${esc(b)}">Ver ficha</a></div>
        <div class="duel-names">${side(A, ca, 'l', b)}<span class="vs">VS</span>${side(B, cb, 'r', a)}</div>
      </section>
      <p class="small dim" style="margin:8px 4px 0">Tocá un nombre para cambiar de piloto.</p>

      <section class="panel" style="margin-top:14px" aria-labelledby="h-evo">
        <h3 id="h-evo">Evolución de puntos</h3>
        <div class="pts2">
          <div><b>${sa.pts}<small> pts</small></b><span><i style="background:${esc(ca)}"></i>${esc(A.name)}${flake(a)}</span></div>
          <div><b>${sb.pts}<small> pts</small></b><span><i style="background:${esc(cb)}"></i>${esc(B.name)}${flake(b)}</span></div>
        </div>
        ${chart(m, [[a, ca], [b, cb]], Math.min(900, Math.max(300, box.clientWidth - 38)))}
      </section>

      <section class="panel" style="margin-top:14px" aria-labelledby="h-st">
        <h3 id="h-st">Estadísticas 2027</h3>
        ${m.started ? '' : `<p class="small muted" style="margin:0 0 6px">Se completan solas desde ${esc(m.calendar[0].short)}. Por ahora están todos en cero.</p>`}
        ${[
          ['Posición en el campeonato', m.started ? sa.pos : null, m.started ? sb.pos : null, 'low', (/** @type {number|null} */ v) => (v == null ? '–' : `${v}.º`)],
          ['Victorias', sa.wins, sb.wins],
          ['Podios', sa.podiums, sb.podiums],
          ['Poles', sa.poles, sb.poles],
          ['Llegadas en el top 10', sa.top10, sb.top10],
          ['Victorias en sprint', sa.sprintWins, sb.sprintWins],
          ['Mejor resultado', sa.best, sb.best, 'low', (/** @type {number|null} */ v) => (v == null ? '–' : `${v}.º`)],
          ['Abandonos', sa.dnf, sb.dnf, 'low'],
          ['Adelante en carrera', h2h.race[0], h2h.race[1]],
          ['Adelante en clasificación', h2h.quali[0], h2h.quali[1]],
        ].map(([label, x, y, dir, fmt]) => statRow(/** @type {string} */ (label), /** @type {number|null} */ (x), /** @type {number|null} */ (y), ca, cb, dir === 'low', /** @type {any} */ (fmt))).join('')}
      </section>`;

    unfit?.();
    unfit = fitText([...box.querySelectorAll('.pick .ln')].map((e) => /** @type {HTMLElement} */ (e)), 26, true);
    box.querySelectorAll('select').forEach((sel) => sel.addEventListener('change', () => {
      if (sel.dataset.side === 'l') a = sel.value; else b = sel.value;
      history.replaceState(null, '', `#/estadisticas/${a}/${b}`);
      draw();
    }));
  };
  draw();
  return () => unfit?.();
}

/**
 * Fila comparativa: números a los costados y barra partida en proporción.
 * @param {string} label @param {number|null} x @param {number|null} y @param {string} ca @param {string} cb @param {boolean} low Menos es mejor
 * @param {(v:number|null)=>string} [fmt]
 */
function statRow(label, x, y, ca, cb, low, fmt = (v) => String(v ?? 0)) {
  // Peso de cada lado en la barra; si "menos es mejor", se invierte.
  let wx = x ?? 0, wy = y ?? 0;
  if (low) {
    if (x == null && y == null) { wx = wy = 0; } else {
      const worst = Math.max(x ?? 0, y ?? 0) + 1;
      wx = x == null ? 0 : worst - x; wy = y == null ? 0 : worst - y;
    }
  }
  const none = wx + wy === 0;
  const win = none ? 0 : wx > wy ? 1 : wy > wx ? 2 : 0;
  return `<div class="srow">
    <div class="srow-top"><b class="${win === 2 ? 'lose' : ''}">${esc(fmt(x))}</b><span>${esc(label)}</span><b class="${win === 1 ? 'lose' : ''}">${esc(fmt(y))}</b></div>
    <div class="split ${none ? 'none' : ''}"><i style="flex-grow:${none ? 1 : wx};background:${esc(ca)}"></i><i style="flex-grow:${none ? 1 : wy};background:${esc(cb)}"></i></div>
  </div>`;
}

/** Gráfico de líneas acumulado. @param {NonNullable<typeof S.model>} m @param {[string,string][]} series [clave, color] @param {number} W ancho real en px */
export function chart(m, series, W) {
  const data = series.map(([k, c]) => ({ c, pts: pointsSeries(m, k) }));
  const rounds = data[0].pts.map((p) => p.round);
  if (!rounds.length) return `<div class="chart-empty">El gráfico arranca con la primera carrera (${esc(m.calendar[0].short)}).</div>`;
  const H = Math.round(Math.min(300, Math.max(220, W * 0.55))), L = 32, R = 8, T = 10, Bt = 40;
  const { step, top } = niceScale(Math.max(...data.flatMap((d) => d.pts.map((p) => p.total))));
  const n = rounds.length;
  const X = (/** @type {number} */ i) => (n === 1 ? (L + W - R) / 2 : L + (i * (W - R - L)) / (n - 1));
  const Y = (/** @type {number} */ v) => T + (H - T - Bt) * (1 - v / top);
  const every = n > 12 && W < 520 ? 2 : 1;
  const grid = Array.from({ length: top / step + 1 }, (_, i) => i * step).map((v) =>
    `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${L - 8}" y="${Y(v) + 3.5}" text-anchor="end">${v}</text>`).join('');
  const xl = rounds.map((r, i) => (i % every === 0 || i === n - 1) ? `<text x="${X(i)}" y="${H - Bt + 16}" text-anchor="middle">${r}</text>` : '').join('');
  // Primero el que va abajo, para que la línea del líder quede encima.
  const order = [...data.keys()].sort((i, j) => (data[i].pts.at(-1)?.total ?? 0) - (data[j].pts.at(-1)?.total ?? 0));
  const lines = order.map((i) => {
    const d = data[i];
    const pts = d.pts.map((p, k) => [X(k), Y(p.total)]);
    const line = pts.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const area = `${line} L${pts.at(-1)?.[0].toFixed(1)} ${Y(0)} L${pts[0][0].toFixed(1)} ${Y(0)} Z`;
    return `<defs><linearGradient id="gr${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${esc(d.c)}" stop-opacity=".3"/><stop offset="1" stop-color="${esc(d.c)}" stop-opacity="0"/></linearGradient></defs>
      <path d="${area}" fill="url(#gr${i})"/><path d="${line}" fill="none" stroke="${esc(d.c)}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map(([x, y], k) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="${esc(d.c)}"><title>Fecha ${rounds[k]}: ${d.pts[k].total} pts</title></circle>`).join('')}`;
  }).join('');
  return `<svg class="evo" viewBox="0 0 ${W} ${H}" role="img" aria-label="Puntos acumulados por fecha">${grid}${xl}<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">Fecha</text>${lines}</svg>`;
}
