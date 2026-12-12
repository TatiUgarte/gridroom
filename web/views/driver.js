// Ficha de piloto: su temporada, qué le falta para ser campeón y su evolución de puntos.
import { S } from '../store.js';
import { teamInfo } from '../../lib/util.js';
import { calculate } from '../../lib/championship.js';
import { driverStats } from '../../lib/stats.js';
import { esc, carNumber, empty, fitText, flake } from '../ui.js';
import { chart } from './stats.js';

/** @param {HTMLElement} main @param {string[]} params */
export function driver(main, params) {
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  const D = m.drivers.find((d) => d.key === params[0]);
  if (!D) { main.innerHTML = empty('Ese piloto no está en la grilla.', '', '<a class="btn small" href="#/campeonato">Ver campeonato</a>'); return; }
  const c = teamInfo(D.team).color;
  const n = carNumber(D);
  const [first, ...rest] = D.name.split(' ');
  const last = rest.join(' ') || first;
  const s = driverStats(m, D.key);
  const pad = (/** @type {number|null} */ v) => (v == null ? '–' : String(v).padStart(2, '0'));
  const rival = m.drivers.find((d) => d.key !== D.key) ?? D;

  main.innerHTML = `
    <section class="dhero" style="--team:${esc(c)}" data-drv="${esc(D.key)}">
      <span class="bignum" aria-hidden="true">${esc(n ?? D.code)}</span><span class="stripe" aria-hidden="true"></span>
      <div class="dhero-top">
        <a class="round-btn" href="#/campeonato" aria-label="Volver al campeonato"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>
        <a class="pill-btn" href="#/estadisticas/${esc(D.key)}/${esc(rival.key)}">Comparar</a>
      </div>
      <div class="dhero-name">
        <span class="fn">${esc(first)}</span>
        <h1 class="ln" style="--len:${last.length}">${esc(last)}${flake(D.key)}</h1>
        <div class="chips"><span><i></i>${esc(teamInfo(D.team).name)}</span><span>${n == null ? '' : `#${n} · `}${esc(D.code)}</span></div>
      </div>
    </section>

    <section class="panel lift" aria-labelledby="h-temp">
      <h3 id="h-temp">Temporada 2027</h3>
      <div class="tiles6">
        <div><span>Posición</span><b>${m.started ? pad(D.pos) : '–'}</b></div>
        <div><span>Puntos</span><b>${D.pts}</b></div>
        <div><span>Victorias</span><b>${pad(s.wins)}</b></div>
        <div><span>Podios</span><b>${pad(s.podiums)}</b></div>
        <div><span>Poles</span><b>${pad(s.poles)}</b></div>
        <div><span>Promedio</span><b>${s.avg == null ? '–' : s.avg.toFixed(1)}</b></div>
      </div>
    </section>

    <section class="panel" style="margin-top:14px" aria-labelledby="h-falta">
      <h3 id="h-falta">¿Qué le falta para ser campeón?</h3>
      ${need(m, D.key)}
    </section>

    <section class="panel" style="margin-top:14px" aria-labelledby="h-evo1">
      <h3 id="h-evo1">Evolución de puntos</h3>
      ${chart(m, [[D.key, c]], Math.min(900, Math.max(300, main.clientWidth - 38)))}
    </section>`;
  return fitText([/** @type {HTMLElement} */ (main.querySelector('.dhero-name .ln'))], 64);
}

/** Frase corta + barras contra el rival que importa. @param {NonNullable<typeof S.model>} m @param {string} key */
function need(m, key) {
  const r = calculate(key, m.driverList, m.rem, 'driver');
  const me = r.me, L = r.leader;
  const P2 = r.rivals.find((x) => x.pos === (r.isLeader ? 2 : 1));
  const other = m.drivers.find((d) => d.key === (r.isLeader ? P2?.key : L.key));
  const hi = (/** @type {string|number} */ t) => `<em>${t}</em>`;
  const name = esc(me.name.split(' ').slice(1).join(' ') || me.name);
  const oName = esc(other?.name.split(' ').slice(1).join(' ') ?? '');
  const ev = r.eventsLeft === 1 ? 'la fecha que queda' : `las ${r.eventsLeft} fechas que quedan`;
  let t;
  if (m.over) t = me.clinched ? `${name} es el campeón 2027.` : `Temporada terminada: ${name} terminó ${me.pos}.º.`;
  else if (me.clinched) t = `Nada: ${name} ya es campeón y nadie lo puede alcanzar.`;
  else if (!me.alive) t = `Ya no puede: aunque gane todo llega a ${me.max} y ${esc(L.name)} tiene ${L.pts}.`;
  else if (!m.started) t = `Todos arrancan en 0 y hay ${hi(`${r.remaining} pts`)} en juego en 24 fechas. Se define en la pista.`;
  else if (r.isLeader) t = `Va primero. Para asegurarlo tiene que sacarle ${hi(`${P2?.leadNeeded ?? 0} pts`)} más a ${oName} en ${ev}.${r.clinchNextNeed ? ' Puede definirlo en la próxima fecha.' : ''}`;
  else t = `Descontarle ${hi(`${L.pts - me.pts + 1} pts`)} a ${oName} en ${ev}, con ${r.remaining} en juego.`;

  const rows = other ? [other, m.drivers.find((d) => d.key === key)].filter(Boolean) : [];
  const top = Math.max(1, ...rows.map((d) => d?.pts ?? 0));
  const bars = m.started && rows.length === 2 ? `<div class="vbars">${rows.map((d) => `<div><b>${esc(d?.code ?? '')}</b><span class="vb"><i style="width:${((d?.pts ?? 0) / top) * 100}%;background:${esc(teamInfo(d?.team ?? '').color)}"></i></span><b class="n">${d?.pts}</b></div>`).join('')}</div>` : '';
  return `<p class="need">${t}</p>${bars}<a class="small muted" href="#/calculadora/${esc(key)}">Ver el detalle en la calculadora →</a>`;
}
