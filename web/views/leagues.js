import { S, api, loadMe } from '../store.js';
import { teamInfo } from '../../lib/util.js';
import { esc, dayTime, empty, errorBox, skeleton, tabs, toast } from '../ui.js';
import { loginForm } from './account.js';

/** @param {HTMLElement} main */
export function leagues(main) {
  if (!S.me) { main.innerHTML = `<h1>Ligas</h1><p class="lead">Competí con tus amigos en ligas privadas.</p><section class="panel" style="max-width:460px">${loginForm()}</section>`; return; }
  const ls = S.me.leagues;
  main.innerHTML = `
    <h1>Ligas</h1>
    <p class="lead">Ligas privadas: solo entran quienes tienen el código. Tus pronósticos cuentan en todas tus ligas.</p>
    <div class="grid2">
      <section aria-labelledby="h-mine"><h2 id="h-mine" style="margin-top:0">Mis ligas</h2>
        <div style="display:grid;gap:10px">${ls.length ? ls.map((l) => `<a class="lg" href="#/liga/${esc(l.id)}"><span class="ic">${esc(l.name.slice(0, 1).toUpperCase())}</span><span class="sp"><b>${esc(l.name)}</b><br><span class="small muted">${l.members} ${l.members === 1 ? 'integrante' : 'integrantes'}${l.admin ? ' · administrás' : ''}</span></span><span class="muted">›</span></a>`).join('') : empty('Todavía no estás en ninguna liga', ' Creá una y pasales el código a tus amigos, o unite con un código.')}</div>
      </section>
      <div style="display:grid;gap:20px;align-content:start">
        <form class="panel" id="lnew"><h3>Crear liga</h3><label class="f" for="l-name">Nombre</label><input class="f" id="l-name" maxlength="40" placeholder="Ej.: Amigos de la F1" required><button class="btn" style="margin-top:14px">Crear</button><p class="msg" role="status"></p></form>
        <form class="panel" id="ljoin"><h3>Unirme con código</h3><label class="f" for="l-code">Código de invitación</label><input class="f" id="l-code" maxlength="8" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.15em" required><button class="btn ghost" style="margin-top:14px">Unirme</button><p class="msg" role="status"></p></form>
      </div>
    </div>`;
  /** @param {string} id @param {(f:HTMLFormElement)=>object} body */
  const bind = (id, body) => /** @type {HTMLFormElement} */ (document.getElementById(id)).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = /** @type {HTMLFormElement} */ (e.target), msg = /** @type {HTMLElement} */ (f.querySelector('.msg'));
    msg.className = 'msg'; msg.textContent = '…';
    try {
      const r = await api('/api/league', { method: 'POST', body: body(f) });
      await loadMe();
      location.hash = `#/liga/${r.id}`;
    } catch (x) { msg.className = 'msg err'; msg.textContent = /** @type {Error} */ (x).message; }
  });
  bind('lnew', () => ({ action: 'create', name: /** @type {HTMLInputElement} */ (document.getElementById('l-name')).value }));
  bind('ljoin', () => ({ action: 'join', code: /** @type {HTMLInputElement} */ (document.getElementById('l-code')).value }));
}

/** @param {HTMLElement} main @param {string[]} params */
export async function league(main, params) {
  if (!S.me) { location.hash = '#/ligas'; return; }
  const id = params[0];
  main.innerHTML = `${skeleton(90)}<div style="height:16px"></div>${skeleton(320)}`;
  /** @type {any} */
  let L;
  try { L = await api(`/api/league?id=${encodeURIComponent(id)}`); }
  catch (e) { main.innerHTML = errorBox(/** @type {Error} */ (e).message) + '<p><a href="#/ligas">← Ligas</a></p>'; return; }
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  const dn = (/** @type {string|null} */ k) => (k ? m.driver(k)?.name ?? k : '—');
  const code = (/** @type {string|null} */ k) => (k ? m.driver(k)?.code || dn(k) : '—');
  let tab = L.seasonOpen ? 'gp' : 'season';

  const stat = (/** @type {string} */ label, /** @type {{names:string[], value:number}|null} */ s, /** @type {string} */ unit) =>
    `<div><span>${label}</span><b class="v">${s ? s.value : '—'}<span class="small muted"> ${s ? unit : ''}</span></b><b>${s ? esc(s.names.join(', ')) : 'Todavía nadie'}</b></div>`;

  const seasonView = () => {
    if (L.seasonOpen) return `<p class="small muted">Los pronósticos de temporada se revelan cuando cierra: ${dayTime(L.seasonLock)} h.</p><div class="tw"><table class="t"><thead><tr><th>Integrante</th><th>Estado</th></tr></thead><tbody>${L.season.map((/** @type {any} */ r) => `<tr class="${r.name === L.me ? 'me' : ''}"><td>${esc(r.name)}</td><td>${r.hasPrediction ? `<span class="pill lime">Cargado</span> <span class="small dim">${dayTime(r.saved)}</span>` : '<span class="pill red">Falta</span>'}</td></tr>`).join('')}</tbody></table></div>`;
    if (!L.started) return `<p class="small muted">Los puntos se empiezan a contar con la primera carrera. Tocá un nombre para ver su pronóstico.</p>${seasonList()}`;
    return seasonList();
  };
  const seasonList = () => L.season.map((/** @type {any} */ r, /** @type {number} */ i) => `
    <details class="cmp"><summary><span class="muted">${i + 1}</span><span><b>${esc(r.name)}</b>${r.name === L.me ? ' <span class="pill">vos</span>' : ''}<br><span class="small muted">${r.drivers} pilotos + ${r.teams} equipos · ${r.exact} exactos</span></span><b>${r.total} pts</b></summary>
    ${r.prediction ? `<div class="grid2 even" style="padding:0 4px 14px">${cmpTable('Pilotos', r.prediction.drivers, r.detail?.drivers, dn)}${cmpTable('Equipos', r.prediction.teams, r.detail?.teams, (/** @type {string} */ k) => teamInfo(k).name)}</div>` : '<p class="small muted">No cargó pronóstico.</p>'}</details>`).join('');

  const gpView = () => {
    const rank = `<div class="tw"><table class="t"><thead><tr><th>#</th><th>Integrante</th><th class="n">GPs</th><th class="n hide-sm">Exactos</th><th class="n hide-sm">Mejor GP</th><th class="n">Pts</th></tr></thead><tbody>${L.gp.map((/** @type {any} */ r, /** @type {number} */ i) => `<tr class="${r.name === L.me ? 'me' : ''}"><td class="p">${i + 1}</td><td>${esc(r.name)}</td><td class="n">${r.played}</td><td class="n hide-sm">${r.exact}</td><td class="n hide-sm">${r.best}</td><td class="n"><b>${r.total}</b></td></tr>`).join('')}</tbody></table></div>`;
    return rank + (L.history.length > 1 ? `<h2>Evolución</h2><div class="panel">${chart()}</div>` : '');
  };

  const roundsView = () => {
    if (!L.rounds.length) return empty('Todavía no cerró ningún Gran Premio', ' Acá vas a ver lo que eligió cada uno cuando cierre cada GP.');
    return [...L.rounds].reverse().map((/** @type {any} */ r) => {
      const res = r.result;
      const scTxt = res.safetyCar == null ? 'pendiente' : res.safetyCar ? 'sí' : 'no';
      return `<section class="panel" style="margin-bottom:12px">
        <div class="row" style="justify-content:space-between"><h3><a href="#/gp/${r.round}">${esc(r.name)}</a></h3><span class="pill ${r.done ? 'lime' : 'red'}">${r.done ? 'Puntuado' : 'Cerrado, esperando resultado'}</span></div>
        <p class="small muted" style="margin:2px 0 10px">Pole: ${esc(code(res.pole))} · Podio: ${res.podium ? res.podium.map(code).map(esc).join(' – ') : 'pendiente'} · Safety Car: ${scTxt}${res.scSource === 'admin' ? ' (cargado por admin)' : ''}</p>
        <div class="tw"><table class="t"><thead><tr><th>Integrante</th><th>Pole</th><th>Podio</th><th class="hide-sm">SC</th><th class="n">Pts</th></tr></thead><tbody>${r.picks.map((/** @type {any} */ p) => {
          const ok = (/** @type {boolean} */ c) => (c ? 'hit' : '');
          return `<tr class="${p.name === L.me ? 'me' : ''}"><td>${esc(p.name)}</td><td class="${ok(p.items?.pole > 0)}">${esc(code(p.pole))}</td><td class="${ok(p.items?.winner > 0)}">${p.podium ? p.podium.map(code).map(esc).join(' – ') : '—'}</td><td class="hide-sm ${ok(p.items?.safetyCar > 0)}">${p.sc == null ? '—' : p.sc ? 'Sí' : 'No'}</td><td class="n"><b>${p.points}</b></td></tr>`;
        }).join('')}</tbody></table></div>
        ${L.league.isAdmin && r.done ? `<div class="row small" style="margin-top:10px"><span class="muted">Corregir Safety Car:</span><button class="btn small ghost" data-sc="${r.round}" data-v="true">Hubo</button><button class="btn small ghost" data-sc="${r.round}" data-v="false">No hubo</button><button class="btn small ghost" data-sc="${r.round}" data-v="null">Automático</button></div>` : ''}
      </section>`;
    }).join('');
  };

  const membersView = () => `
    <div class="grid2">
      <div class="tw"><table class="t"><thead><tr><th>Integrante</th><th></th></tr></thead><tbody>${L.league.members.map((/** @type {string} */ u) => `<tr><td>${esc(u)} ${u === L.league.admin ? '<span class="pill">admin</span>' : ''}${u === L.me ? ' <span class="pill">vos</span>' : ''}</td><td class="n">${L.league.isAdmin && u !== L.me ? `<button class="btn small ghost" data-act="transfer" data-u="${esc(u)}">Hacer admin</button> <button class="btn small ghost" data-act="kick" data-u="${esc(u)}">Sacar</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
      <section class="panel"><h3>Invitar</h3><p class="small muted" style="margin:0 0 8px">Pasá este código. Se unen desde Ligas → Unirme con código.</p>
        <div class="row"><span class="codebox" id="code">${esc(L.league.code)}</span><button class="btn small ghost" id="copy">Copiar</button></div>
        ${L.league.isAdmin ? '<button class="link small" data-act="regen">Generar un código nuevo (el anterior deja de funcionar)</button>' : ''}
        <hr style="border:0;border-top:1px solid var(--line);margin:16px 0">
        <button class="btn small ghost" data-act="leave">Salir de la liga</button>
        <p class="msg" id="lmsg" role="status"></p>
      </section>
    </div>`;

  const draw = () => {
    const views = /** @type {Record<string, () => string>} */ ({ season: seasonView, gp: gpView, rounds: roundsView, members: membersView });
    main.innerHTML = `
      <div class="row small"><a class="muted" href="#/ligas">← Ligas</a></div>
      <h1 style="margin-top:14px">${esc(L.league.name)}</h1>
      <p class="lead">${L.league.members.length} ${L.league.members.length === 1 ? 'integrante' : 'integrantes'} · código <b>${esc(L.league.code)}</b></p>
      <div class="stats">${stat('Mejor pronosticador', L.stats.bestPredictor, 'pts/GP')}${stat('Más puntos', L.stats.mostPoints, 'pts')}${stat('Mejor racha', L.stats.bestStreak, 'GPs')}${stat('Más aciertos exactos', L.stats.mostExact, '')}</div>
      ${tabs('ltabs', [['season', 'Temporada'], ['gp', 'Grandes Premios'], ['rounds', 'Por fecha'], ['members', 'Integrantes']], tab)}
      <div id="lv">${views[tab]()}</div>`;
    /** @type {HTMLElement} */ (document.getElementById('ltabs')).addEventListener('click', (e) => {
      const b = /** @type {HTMLElement} */ (e.target).closest('button'); if (!b) return;
      tab = String(b.dataset.tab); draw();
    });
  };

  const run = async (/** @type {object} */ body, /** @type {string} */ ok) => {
    try {
      const r = await api('/api/league', { method: 'POST', body: { id, ...body } });
      toast(ok);
      if (/** @type {any} */ (body).action === 'leave') { await loadMe(); location.hash = '#/ligas'; return; }
      if (r.code) L.league.code = r.code;
      L = await api(`/api/league?id=${encodeURIComponent(id)}`);
      draw();
    } catch (x) { toast(/** @type {Error} */ (x).message); }
  };
  const onClick = async (/** @type {MouseEvent} */ e) => {
    const el = /** @type {HTMLElement} */ (e.target);
    const sc = el.closest('[data-sc]');
    if (sc instanceof HTMLElement) return run({ action: 'sc', round: Number(sc.dataset.sc), value: JSON.parse(String(sc.dataset.v)) }, 'Safety Car actualizado');
    const a = el.closest('[data-act]');
    if (a instanceof HTMLElement) {
      const act = a.dataset.act, u = a.dataset.u;
      if ((act === 'kick' || act === 'leave' || act === 'regen') && a.dataset.confirm !== '1') { a.dataset.confirm = '1'; a.textContent = 'Tocá de nuevo para confirmar'; return; }
      return run({ action: act, member: u }, act === 'leave' ? 'Saliste de la liga' : act === 'regen' ? 'Código nuevo generado' : 'Listo');
    }
    if (el.id === 'copy') { try { await navigator.clipboard.writeText(L.league.code); toast('Código copiado'); } catch { toast(`Código: ${L.league.code}`); } }
  };
  main.addEventListener('click', onClick);

  /** Gráfico simple de puntos acumulados por GP. */
  function chart() {
    const H = L.history, members = L.league.members, w = 640, h = 220, pad = 28;
    const max = Math.max(1, ...H.flatMap((/** @type {any} */ r) => members.map((/** @type {string} */ u) => r[u] ?? 0)));
    const x = (/** @type {number} */ i) => pad + (i * (w - pad * 2)) / Math.max(1, H.length - 1);
    const y = (/** @type {number} */ v) => h - pad - (v * (h - pad * 2)) / max;
    const colors = ['#C7F36B', '#E53945', '#6692FF', '#FF8000', '#27F4D2', '#FF87BC', '#F4F6F8', '#B6BABD'];
    const lines = members.map((/** @type {string} */ u, /** @type {number} */ k) => {
      const pts = H.map((/** @type {any} */ r, /** @type {number} */ i) => `${x(i)},${y(r[u] ?? 0)}`).join(' ');
      const last = H.at(-1)?.[u] ?? 0;
      return `<polyline fill="none" stroke="${colors[k % colors.length]}" stroke-width="${u === L.me ? 3 : 1.6}" points="${pts}"/><text x="${x(H.length - 1) + 4}" y="${y(last) + 4}" fill="${colors[k % colors.length]}" font-size="11">${esc(u)}</text>`;
    }).join('');
    return `<svg class="chart" viewBox="0 0 ${w + 60} ${h}" role="img" aria-label="Puntos acumulados por Gran Premio"><line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#2A3342"/>${H.map((/** @type {any} */ r, /** @type {number} */ i) => `<text x="${x(i)}" y="${h - 8}" fill="#6F7A8B" font-size="10" text-anchor="middle">${r.round}</text>`).join('')}${lines}</svg>`;
  }

  draw();
  return () => main.removeEventListener('click', onClick);
}

/** @param {string} title @param {string[]} pred @param {{key:string, actual:number|null, points:number}[]|undefined} detail @param {(k:string)=>string} name */
function cmpTable(title, pred, detail, name) {
  const d = Object.fromEntries((detail ?? []).map((x) => [x.key, x]));
  return `<div class="tw"><table class="t"><thead><tr><th>#</th><th>${title}</th><th class="n">Hoy</th><th class="n">Pts</th></tr></thead><tbody>${pred.map((k, i) => `<tr><td class="p">${i + 1}</td><td>${esc(name(k))}</td><td class="n">${d[k]?.actual ?? '–'}</td><td class="n ${d[k]?.points === 5 ? 'hit' : ''}">${d[k]?.points ?? 0}</td></tr>`).join('')}</tbody></table></div>`;
}
