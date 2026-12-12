import { S, now, api } from '../store.js';
import { seasonLock, isClosed, gpDeadlines, raceStart } from '../../lib/calendar.js';
import { scoreSeason } from '../../lib/scoring.js';
import { currentOrder } from '../../lib/model.js';
import { teamInfo } from '../../lib/util.js';
import { esc, dayTime, avatar, toast, empty, track, flake } from '../ui.js';
import { sortable } from '../sortable.js';
import { loginForm } from './account.js';

/** @param {HTMLElement} main */
export function predictions(main) {
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  const data = /** @type {NonNullable<typeof S.data>} */ (S.data);
  main.innerHTML = `<h1>Pronósticos</h1><p class="lead">Dos competencias: el orden final del campeonato (una vez, antes de que arranque) y cada Gran Premio (pole, podio y Safety Car).</p><div id="pbody"></div>`;
  const body = /** @type {HTMLElement} */ (document.getElementById('pbody'));
  if (!S.me) { body.innerHTML = `<section class="panel" style="max-width:460px">${loginForm()}</section>`; return; }

  const t = now();
  const lock = seasonLock(m.calendar);
  const locked = isClosed(lock, t);
  const allD = data.entrants.map((e) => e.key), allT = data.teams.map((x) => x.key);
  /** Ajusta un orden guardado a la lista vigente (por si cambió la grilla). @param {string[]|undefined} saved @param {string[]} all */
  const fit = (saved, all) => saved ? [...saved.filter((k) => all.includes(k)), ...all.filter((k) => !saved.includes(k))] : null;
  const mine = S.me.season;
  const order = currentOrder(m);
  let dOrder = fit(mine?.drivers, allD) ?? order.drivers.filter((k) => allD.includes(k));
  let tOrder = fit(mine?.teams, allT) ?? order.teams.filter((k) => allT.includes(k));
  const changedGrid = mine && (mine.drivers.length !== dOrder.length || mine.drivers.some((/** @type {string} */ k, /** @type {number} */ i) => k !== dOrder[i]));

  const dRender = (/** @type {string} */ k) => { const d = m.driver(k); return d ? `<span class="drv">${avatar(d)}<span><span class="nm">${esc(d.name)}${flake(k)}</span><br><span class="tm">${esc(teamInfo(d.team ?? '').name)}</span></span></span>` : esc(k); };
  const tRender = (/** @type {string} */ k) => `<span class="tc" style="--tc:${esc(teamInfo(k).color)}"></span>${esc(teamInfo(k).name)}`;

  const score = locked && mine && m.started ? scoreSeason(mine, order) : null;
  const gpList = m.calendar.filter((ev) => { const r = raceStart(ev); return r === null || r > t; }).slice(0, 6);

  body.innerHTML = `
    <section aria-labelledby="h-season">
      <div class="row" style="justify-content:space-between;align-items:flex-end">
        <div><h2 id="h-season" style="margin-top:8px">Campeonato 2027</h2>
        <p class="small muted" style="margin:0">${locked ? 'Cerrado desde la primera práctica.' : `Cierra ${dayTime(lock)} h (primera práctica de la temporada).`} Puntos por posición: 5 exacta, 3 si errás por uno, 1 si errás por dos.</p></div>
        ${score ? `<div class="pill lime" style="font-size:14px">Hoy: ${score.total} pts (${score.drivers.points} pilotos + ${score.teams.points} equipos)</div>` : ''}
      </div>
      ${data.provisionalGrid ? '<p class="small dim">La grilla es la confirmada por los equipos; la lista oficial se actualiza sola cuando la publique la FIA.</p>' : ''}
      ${changedGrid && !locked ? '<p class="msg err">La grilla cambió desde que guardaste: revisá el orden y volvé a guardar.</p>' : ''}
      ${locked && !mine ? empty('No cargaste pronóstico de temporada', ' Ya cerró. Todavía podés jugar los pronósticos por GP.') : `
      <div class="grid2 even" style="margin-top:14px">
        <div><h3>Pilotos <span class="faith" id="faith" ${dOrder[0] === 'alonso' ? '' : 'hidden'}>Fe ciega 🙏</span></h3>${locked ? '' : '<p class="small dim" style="margin:0 0 8px">Arrastrá desde la manija o usá las flechas.</p>'}<ol class="sort" id="sd"></ol></div>
        <div><h3>Constructores</h3>${locked ? '' : '<p class="small dim" style="margin:0 0 8px">&nbsp;</p>'}<ol class="sort" id="st"></ol></div>
      </div>
      ${locked ? '' : `<div class="sticky-save"><button class="btn" id="psave">${mine ? 'Guardar cambios' : 'Guardar pronóstico'}</button><span class="msg" id="pmsg" role="status" style="margin:0">${mine ? `Último guardado: ${dayTime(mine.saved)}` : 'Todavía no guardaste.'}</span></div>`}`}
    </section>
    <section aria-labelledby="h-gps">
      <h2 id="h-gps">Próximos Grandes Premios</h2>
      <div class="cal">${gpList.map((ev) => {
        const p = S.me?.gp[String(ev.round)];
        const dl = gpDeadlines(ev);
        return `<a class="ev" href="#/gp/${ev.round}#pronostico"><div class="row">${track(ev.round)}<span class="rd">Fecha ${ev.round}</span><span class="sp"></span><span class="pill ${p?.podium ? 'lime' : ''}">${p?.podium ? 'Cargado' : 'Falta'}</span></div><h3>${esc(ev.short)}</h3><div class="small muted">Pole cierra ${dayTime(dl.pole)}<br>Podio y Safety Car cierran ${dayTime(dl.race)}</div></a>`;
      }).join('') || empty('No quedan Grandes Premios')}</div>
    </section>`;

  if (locked && !mine) return;
  const pointsOf = (/** @type {'drivers'|'teams'} */ k) => Object.fromEntries((score?.[k].detail ?? []).map((x) => [x.key, x]));
  const dp = pointsOf('drivers'), tp = pointsOf('teams');
  const withPts = (/** @type {(k:string)=>string} */ f, /** @type {Record<string, {actual:number|null, points:number}>} */ p) => (/** @type {string} */ k) =>
    `${f(k)}${p[k] ? `<span class="small ${p[k].points === 5 ? 'hit' : 'muted'}" style="float:right">hoy ${p[k].actual ?? '–'}.º · ${p[k].points}</span>` : ''}`;
  // Alonso 1.º en el pronóstico: queda el cartelito fijo mientras siga ahí.
  const faith = () => { const f = document.getElementById('faith'); if (f) f.hidden = dOrder[0] !== 'alonso'; };
  const sd = sortable(/** @type {HTMLOListElement} */ (document.getElementById('sd')), dOrder, locked ? withPts(dRender, dp) : dRender, { locked, onChange: (l) => { dOrder = l; faith(); dirty(); } });
  const sT = sortable(/** @type {HTMLOListElement} */ (document.getElementById('st')), tOrder, locked ? withPts(tRender, tp) : tRender, { locked, onChange: (l) => { tOrder = l; dirty(); } });
  if (locked) return;
  const msg = /** @type {HTMLElement} */ (document.getElementById('pmsg'));
  const dirty = () => { msg.className = 'msg'; msg.textContent = 'Tenés cambios sin guardar.'; };
  /** @type {HTMLButtonElement} */ (document.getElementById('psave')).addEventListener('click', async (e) => {
    const b = /** @type {HTMLButtonElement} */ (e.currentTarget);
    b.disabled = true; msg.className = 'msg'; msg.textContent = 'Guardando…';
    try {
      const r = await api('/api/predict', { method: 'POST', body: { type: 'season', drivers: sd.get(), teams: sT.get() } });
      if (S.me) S.me.season = { drivers: sd.get(), teams: sT.get(), saved: r.saved };
      msg.className = 'msg ok'; msg.textContent = `Guardado ${dayTime(r.saved)}. Podés cambiarlo hasta el cierre.`;
      toast('Pronóstico de temporada guardado');
      b.textContent = 'Guardar cambios';
    } catch (err) { msg.className = 'msg err'; msg.textContent = /** @type {Error} */ (err).message; }
    b.disabled = false;
  });
}
