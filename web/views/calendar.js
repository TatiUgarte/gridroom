import { S, now, api } from '../store.js';
import { currentEvent, sessionStatus, raceStart, gpDeadlines, isClosed } from '../../lib/calendar.js';
import { esc, day, time, date, dayTime, sessionLabel, driverCell, empty, tabs, toast, track, FAITH } from '../ui.js';

/** ¿Cae de madrugada en Uruguay (0 a 6 h)? @param {string|null} t */
const early = (t) => t != null && Number(time(t).slice(0, 2)) < 6;

/** @param {import('../../lib/types.js').CalendarEvent} ev @param {number} t */
export function sessionsList(ev, t) {
  return `<ul class="sess">${ev.sessions.map((s) => {
    const st = sessionStatus(s, t);
    const badge = st === 'live' ? '<span class="pill live">En curso</span>' : st === 'done' ? '<span class="pill">Terminada</span>' : st === 'tbc' ? '<span class="pill">A confirmar</span>' : '';
    return `<li class="${st}${s.type === 'race' ? ' race' : ''}"><span class="d">${day(s.start)}</span><span class="nm">${sessionLabel(s.type)} ${badge}</span><span class="h">${time(s.start)}${early(s.start) ? '<span class="cafe" title="Madrugada en Uruguay"> ☕</span>' : ''}</span></li>`;
  }).join('')}</ul>`;
}

/** @param {HTMLElement} main */
export function calendar(main) {
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  const t = now();
  const cur = currentEvent(m.calendar, t);
  main.innerHTML = `
    <h1>Calendario 2027</h1>
    <p class="lead">${m.calendar.length} Grandes Premios, ${m.calendar.filter((e) => e.sprint).length} con sprint. Todos los horarios en hora de Uruguay.</p>
    <div class="cal">${m.calendar.map((ev) => {
      const race = raceStart(ev);
      const done = m.races.has(ev.round);
      const pod = m.races.get(ev.round)?.rows.slice(0, 3) ?? [];
      return `<a class="ev ${ev === cur ? 'next' : done ? 'done' : ''}" href="#/gp/${ev.round}">
        <div class="row">${track(ev.round, ev === cur ? 'next' : '')}<span class="rd">Fecha ${ev.round}</span><span class="sp"></span>${ev.sprint ? '<span class="pill red">Sprint</span>' : ''}${ev === cur ? '<span class="pill lime">Próxima</span>' : ''}</div>
        <h3>${esc(ev.short)}</h3>
        <div class="small muted">${esc(ev.circuit)} · ${esc(ev.country)}</div>
        ${pod.length ? `<div class="pod">${pod.map((r) => `<span>${r.pos}. ${esc(r.code || r.name)}</span>`).join('')}</div>` : ''}
        <div class="when"><span>${date(ev.sessions[0].start)} – ${date(race)}</span><span>Carrera ${dayTime(race)}</span></div>
      </a>`;
    }).join('')}</div>`;
  if (cur) setTimeout(() => document.querySelector('.ev.next')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
}

/** @param {HTMLElement} main @param {string[]} params */
export function gp(main, params) {
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  const round = Number(params[0]);
  const ev = m.calendar.find((e) => e.round === round);
  if (!ev) { main.innerHTML = empty('Esa fecha no existe.'); return; }
  const t = now();
  const prev = m.calendar.find((e) => e.round === round - 1), next = m.calendar.find((e) => e.round === round + 1);
  /** @type {[string,string][]} */
  const tabItems = [['race', 'Carrera'], ...(ev.sprint ? /** @type {[string,string][]} */ ([['sprint', 'Sprint']]) : []), ['quali', 'Clasificación']];
  let active = m.races.has(round) ? 'race' : m.sprints.has(round) ? 'sprint' : m.quali.has(round) ? 'quali' : 'race';

  const results = () => {
    const src = active === 'race' ? m.races : active === 'sprint' ? m.sprints : m.quali;
    const r = src.get(round);
    if (!r) return empty('Todavía no hay resultados', ' Aparecen solos unos minutos después de que termine la sesión.');
    const pts = active !== 'quali';
    return `<div class="tw"><table class="t"><thead><tr><th>Pos</th><th>Piloto</th><th class="hide-sm">Estado</th>${pts ? '<th class="n">Pts</th>' : ''}</tr></thead><tbody>${r.rows.map((x) =>
      `<tr><td class="p">${x.pos || '–'}</td><td>${driverCell(x)}</td><td class="hide-sm small muted">${esc(x.status ?? '')}</td>${pts ? `<td class="n">${x.pts || ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  };

  main.innerHTML = `
    <div class="row small"><a class="muted" href="#/calendario">← Calendario</a><span class="sp"></span>${prev ? `<a class="muted" href="#/gp/${prev.round}">‹ ${esc(prev.short)}</a>` : ''}${next ? `<a class="muted" href="#/gp/${next.round}">${esc(next.short)} ›</a>` : ''}</div>
    <div class="gphead" style="margin-top:16px"><div>
    <div class="kicker"><span>Fecha ${ev.round}</span>${ev.sprint ? '<span class="pill red">Sprint</span>' : ''}</div>
    <h1>${esc(ev.name)}</h1>
    <p class="lead">${esc(ev.circuit)} · ${esc(ev.country)}</p></div>${track(ev.round, 'md')}</div>
    <div class="grid2">
      <div>
        ${tabs('rtabs', tabItems, active)}
        <div id="res">${results()}</div>
      </div>
      <div style="display:grid;gap:20px;align-content:start">
        <section class="panel"><h3>Sesiones · hora de Uruguay</h3>${sessionsList(ev, t)}</section>
        <section class="panel" id="pronostico"></section>
      </div>
    </div>`;
  /** @type {HTMLElement} */ (document.getElementById('rtabs')).addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!b) return;
    active = String(b.dataset.tab);
    document.querySelectorAll('#rtabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    /** @type {HTMLElement} */ (document.getElementById('res')).innerHTML = results();
  });
  gpForm(/** @type {HTMLElement} */ (document.getElementById('pronostico')), ev);
  if (location.hash.endsWith('#pronostico')) document.getElementById('pronostico')?.scrollIntoView();
}

/** Formulario de pronóstico del GP. @param {HTMLElement} box @param {import('../../lib/types.js').CalendarEvent} ev */
function gpForm(box, ev) {
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  if (!S.me) { box.innerHTML = `<h3>Pronóstico del GP</h3><p class="small muted">Pole, podio y Safety Car. <a href="#/cuenta">Entrá</a> para jugar.</p>`; return; }
  const t = now();
  const dl = gpDeadlines(ev);
  const poleClosed = isClosed(dl.pole, t), raceClosed = isClosed(dl.race, t);
  const mine = S.me.gp[String(ev.round)] ?? {};
  const opts = (/** @type {string|undefined} */ sel) => `<option value="">Elegí un piloto</option>` + m.drivers.slice().sort((a, b) => a.name.localeCompare(b.name)).map((d) => `<option value="${esc(d.key)}" ${d.key === sel ? 'selected' : ''}>${esc(d.name)}${d.key === 'norris' ? ' ❄️' : ''}</option>`).join('');
  const pod = mine.podium ?? [];
  box.innerHTML = `
    <h3>Tu pronóstico del GP</h3>
    <p class="small muted" style="margin:0 0 6px">Pole cierra ${dayTime(dl.pole)} · Carrera cierra ${dayTime(dl.race)}</p>
    <form id="gpf">
      <label class="f" for="g-pole">Pole position <span class="dim">· 3 pts</span></label>
      <select class="f" id="g-pole" ${poleClosed ? 'disabled' : ''}>${opts(mine.pole)}</select>
      ${[0, 1, 2].map((i) => `<label class="f" for="g-p${i}">${['Ganador · 5 pts + 3 si acertás el puesto', '2.º puesto · 3 pts exacto, 1 si sube al podio', '3.º puesto · 3 pts exacto, 1 si sube al podio'][i]}${i === 0 ? `<span id="gfaith" ${pod[0] === 'alonso' ? '' : 'hidden'}>${FAITH}</span>` : ''}</label><select class="f" id="g-p${i}" ${raceClosed ? 'disabled' : ''}>${opts(pod[i])}</select>`).join('')}
      <label class="f" for="g-sc">¿Sale el Safety Car? <span class="dim">· 2 pts (el virtual no cuenta)</span></label>
      <select class="f" id="g-sc" ${raceClosed ? 'disabled' : ''}><option value="">Elegí</option><option value="1" ${mine.sc === true ? 'selected' : ''}>Sí</option><option value="0" ${mine.sc === false ? 'selected' : ''}>No</option></select>
      ${raceClosed ? '<p class="msg">Este GP ya cerró. Los puntos aparecen en tu liga.</p>' : `<button class="btn" style="margin-top:16px;width:100%">Guardar pronóstico</button><p class="msg" id="gmsg" role="status">${mine.saved ? `Guardado ${dayTime(mine.saved)}` : ''}</p>`}
    </form>`;
  const f = /** @type {HTMLFormElement} */ (document.getElementById('gpf'));
  // Alonso como ganador: queda la etiqueta «Fe ciega» al lado.
  document.getElementById('g-p0')?.addEventListener('change', (e) => {
    const g = document.getElementById('gfaith');
    if (g) g.hidden = /** @type {HTMLSelectElement} */ (e.target).value !== 'alonso';
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = /** @type {HTMLElement} */ (document.getElementById('gmsg'));
    const v = (/** @type {string} */ id) => /** @type {HTMLSelectElement} */ (document.getElementById(id)).value || undefined;
    const podium = [v('g-p0'), v('g-p1'), v('g-p2')];
    /** @type {any} */
    const body = { type: 'gp', round: ev.round };
    if (!poleClosed && v('g-pole')) body.pole = v('g-pole');
    if (!raceClosed) {
      if (podium.some(Boolean)) {
        if (!podium.every(Boolean)) { msg.className = 'msg err'; msg.textContent = 'Completá los tres puestos del podio.'; return; }
        if (new Set(podium).size < 3) { msg.className = 'msg err'; msg.textContent = 'El podio tiene pilotos repetidos.'; return; }
        body.podium = podium; body.winner = podium[0];
      }
      if (v('g-sc')) body.sc = v('g-sc') === '1';
    }
    msg.className = 'msg'; msg.textContent = 'Guardando…';
    try {
      const r = await api('/api/predict', { method: 'POST', body });
      if (S.me) S.me.gp[String(ev.round)] = r.prediction;
      msg.className = 'msg ok'; msg.textContent = `Guardado ${dayTime(r.prediction.saved)}`;
      toast('Pronóstico guardado');
    } catch (err) { msg.className = 'msg err'; msg.textContent = /** @type {Error} */ (err).message; }
  });
}
