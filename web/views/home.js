import { S, now } from '../store.js';
import { currentEvent, nextSession, sessionStatus, seasonLock, isClosed } from '../../lib/calendar.js';
import { esc, dayTime, date, sessionLabel, driverCell, empty, errorBox, track } from '../ui.js';
import { sessionsList } from './calendar.js';

/** @param {HTMLElement} main */
export function home(main) {
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  const t = now();
  const ev = currentEvent(m.calendar, t);
  const ns = nextSession(m.calendar, t);
  const lock = seasonLock(m.calendar);
  const me = S.me;

  const hero = ev ? `
    <section class="hero" aria-labelledby="h-next">
      <div>
      <div class="kicker"><span>Fecha ${ev.round} de ${m.calendar.length}</span>${ev.sprint ? '<span class="pill red">Sprint</span>' : ''}${ns?.status === 'live' ? '<span class="pill live">En curso</span>' : ''}</div>
      <h1 id="h-next">${esc(ev.short)}</h1>
      <div class="muted">${esc(ev.circuit)} · ${esc(ev.country)} · ${date(ev.sessions[0].start)} al ${date(ev.sessions.at(-1)?.start ?? null)}</div>
      ${ns ? `<div class="cd" id="cd" aria-live="polite"></div><div class="small muted" id="cdl"></div>` : ''}
      <div class="row" style="margin-top:18px"><a class="btn" href="#/gp/${ev.round}">Ver fin de semana</a>${me ? `<a class="btn ghost" href="#/gp/${ev.round}#pronostico">Pronosticar este GP</a>` : ''}</div>
      </div>
      <div class="trk">${track(ev.round, 'big')}</div>
    </section>` : `<section class="hero"><h1>Temporada terminada</h1><p class="muted">Gracias por jugar. Mirá cómo terminó el campeonato.</p></section>`;

  const top = m.drivers.slice(0, 6).map((d) => `<tr><td class="p">${d.pos}</td><td>${driverCell(d)}</td><td class="n"><b>${d.pts}</b></td></tr>`).join('');
  const lockTxt = isClosed(lock, t) ? 'Cerrado' : `Cierra ${dayTime(lock)}`;
  const status = me ? `
      <div class="row" style="justify-content:space-between"><h3>Tu temporada</h3><span class="pill ${me.season ? 'lime' : 'red'}">${me.season ? 'Pronóstico cargado' : 'Falta tu pronóstico'}</span></div>
      <p class="small muted" style="margin:4px 0 14px">Pronóstico de campeonato · ${lockTxt}</p>
      <div class="row"><a class="btn small" href="#/pronosticos">${me.season ? 'Revisar' : 'Hacerlo ahora'}</a><a class="btn small ghost" href="#/ligas">${me.leagues.length ? `Mis ligas (${me.leagues.length})` : 'Crear o unirme a una liga'}</a></div>`
    : `<h3>Jugá con tus amigos</h3><p class="small muted" style="margin:4px 0 14px">Ordená cómo termina el campeonato, pronosticá cada GP y competí en ligas privadas.</p><a class="btn small" href="#/cuenta">Entrar o crear usuario</a>`;

  main.innerHTML = `
    ${S.dataError ? errorBox(S.dataError) + '<div style="height:14px"></div>' : ''}
    ${hero}
    <div class="grid2" style="margin-top:20px">
      <section class="panel" aria-labelledby="h-ses">
        <h3 id="h-ses">Sesiones · hora de Uruguay</h3>
        ${ev ? sessionsList(ev, t) : empty('Sin sesiones pendientes')}
      </section>
      <div style="display:grid;gap:20px;align-content:start">
        <section class="panel">${status}</section>
        <section class="panel" aria-labelledby="h-top">
          <div class="row" style="justify-content:space-between"><h3 id="h-top">Campeonato</h3><span class="small"><a class="muted" href="#/estadisticas">Duelo</a> · <a class="muted" href="#/calculadora">Calculadora</a> · <a class="muted" href="#/campeonato">Ver todo</a></span></div>
          ${m.started ? `<table class="t"><tbody>${top}</tbody></table>` : `<p class="small muted" style="margin:6px 0 0">Arranca con ${esc(m.calendar[0].short)}. Hasta entonces, los 22 pilotos están en 0.</p>`}
        </section>
      </div>
    </div>
    ${matchMedia('(display-mode: standalone)').matches ? '' : '<p class="small" style="margin-top:18px"><a class="muted" href="#/instalar">Instalar GRIDROOM y el widget del calendario en el celular →</a></p>'}`;

  if (!ns) return;
  const tick = () => {
    const cd = document.getElementById('cd'), cdl = document.getElementById('cdl');
    if (!cd || !cdl || !ns.session.start) return;
    const ms = Math.max(0, Date.parse(ns.session.start) - now());
    const live = sessionStatus(ns.session, now()) === 'live';
    const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, mi = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
    cd.innerHTML = live ? (ns.session.type === 'race' ? '<div class="go"><b>It\'s lights out!</b><small>la carrera está en curso</small></div>' : '<div><b>Ahora</b><small>en curso</small></div>') : [[d, 'días'], [h, 'horas'], [mi, 'min'], [s, 'seg']].map(([v, l]) => `<div><b>${String(v).padStart(2, '0')}</b><small>${l}</small></div>`).join('');
    cdl.textContent = `${live ? 'En curso' : 'Hasta'}: ${sessionLabel(ns.session.type)} · ${dayTime(ns.session.start)} h`;
  };
  tick();
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}
