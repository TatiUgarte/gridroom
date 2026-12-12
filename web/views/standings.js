import { S } from '../store.js';
import { calculate, remainingMax } from '../../lib/championship.js';
import { teamInfo } from '../../lib/util.js';
import { esc, driverCell, teamCell, tabs, champTabs } from '../ui.js';

/** @param {{alive:boolean, clinched:boolean, pos:number}} c @param {boolean} started */
const badge = (c, started) => !started ? '' : c.clinched ? '<span class="pill lime">Campeón</span>' : !c.alive ? '<span class="pill">Eliminado</span>' : '<span class="pill">Con chances</span>';

/** @param {HTMLElement} main */
export function standings(main) {
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  let kind = 'driver';
  const draw = () => {
    const isD = kind === 'driver';
    const list = isD ? m.drivers : m.teams;
    const rm = remainingMax(m.rem, isD ? 'driver' : 'team');
    const L = list[0], P2 = list[1];
    const alive = list.filter((c) => c.alive).length;
    const lead = L.pts - P2.pts;
    let summary;
    if (!m.started) summary = `Todavía no arrancó. Quedan ${rm} puntos en juego para cada ${isD ? 'piloto' : 'equipo'}.`;
    else if (L.clinched) summary = `<strong>${esc(L.name)}</strong> ya es campeón: nadie lo puede alcanzar ni ganarle el desempate.`;
    else summary = `${alive} ${isD ? 'pilotos' : 'equipos'} siguen con chances. ${esc(L.name)} lidera por <strong>${lead}</strong> y quedan <strong>${rm}</strong> en juego. Asegura el título cuando su ventaja sobre cada rival supere lo que ese rival todavía puede sumar.`;
    /** @type {HTMLElement} */ (document.getElementById('sum')).innerHTML = summary;
    const max = Math.max(1, ...list.map((c) => c.max));
    /** @type {HTMLElement} */ (document.getElementById('tbl')).innerHTML = `<div class="tw"><table class="t"><thead><tr><th>Pos</th><th>${isD ? 'Piloto' : 'Equipo'}</th>${isD ? '<th class="hide-sm">Cód.</th>' : ''}<th class="n hide-sm">Vict.</th><th class="n">Pts</th><th class="n hide-sm">Máx.</th><th class="hide-sm" style="width:22%">Margen</th><th>Estado</th></tr></thead><tbody>${list.map((c) => {
      const color = teamInfo(isD ? /** @type {any} */ (c).team : c.key).color;
      return `<tr class="${m.started && !c.alive ? 'out' : ''}"><td class="p">${c.pos}</td><td>${isD ? `<a class="rowlink" href="#/piloto/${esc(c.key)}">${driverCell(/** @type {any} */ (c))}</a>` : teamCell(c.key)}</td>${isD ? `<td class="hide-sm code">${esc(/** @type {any} */ (c).code)}</td>` : ''}<td class="n hide-sm">${c.wins}</td><td class="n"><b>${c.pts}</b></td><td class="n hide-sm muted">${c.max}</td><td class="hide-sm"><div class="bar" title="Actual y máximo posible"><u style="width:${(c.max / max) * 100}%"></u><i style="width:${(c.pts / max) * 100}%;background:${esc(color)}"></i></div></td><td>${badge(c, m.started)}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  };
  main.innerHTML = `
    ${champTabs('tabla')}
    <h1>Campeonato</h1>
    <p class="lead" id="sum"></p>
    ${tabs('ktabs', [['driver', 'Pilotos'], ['team', 'Constructores']], kind)}
    <div id="tbl"></div>
    <p class="small dim" style="margin-top:12px">Tocá un piloto para ver su ficha. «Máx.» es lo máximo que puede llegar a tener ganando todo lo que queda (un equipo, haciendo 1-2). «Con chances» significa que puede terminar adelante de cada rival por separado: es una condición necesaria, no una garantía. Con empate en puntos desempatan las victorias, después los 2.º puestos, y así.</p>`;
  /** @type {HTMLElement} */ (document.getElementById('ktabs')).addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button'); if (!b) return;
    kind = String(b.dataset.tab);
    document.querySelectorAll('#ktabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    draw();
  });
  draw();
}

/** @param {HTMLElement} main @param {string[]} [params] */
export function calculator(main, params = []) {
  const m = /** @type {NonNullable<typeof S.model>} */ (S.model);
  let kind = /** @type {'driver'|'team'} */ ('driver');
  // Sin piloto en la dirección arranca por el primero de la tabla.
  let key = m.drivers.find((d) => d.key === params[0])?.key ?? m.drivers[0].key;
  const roundName = (/** @type {number|null} */ r) => r == null ? '' : esc(m.calendar.find((e) => e.round === r)?.short ?? `fecha ${r}`);

  const draw = () => {
    const isD = kind === 'driver';
    const list = isD ? m.driverList : m.teamList;
    const st = isD ? m.drivers : m.teams;
    if (!st.some((c) => c.key === key)) key = st[0].key;
    const sel = /** @type {HTMLSelectElement} */ (document.getElementById('csel'));
    sel.innerHTML = st.map((c) => `<option value="${esc(c.key)}" ${c.key === key ? 'selected' : ''}>${c.pos}. ${esc(c.name)}${c.key === 'norris' ? ' ❄️' : ''} (${c.pts})</option>`).join('');
    const r = calculate(key, list, m.rem, kind);
    const meName = esc(r.me.name), L = r.leader;
    const nextName = roundName(r.next?.round ?? null);
    let v;
    if (m.over) v = r.me.clinched ? `<strong>${meName} es campeón.</strong>` : `Temporada terminada: ${meName} terminó ${r.me.pos}.º.`;
    else if (r.me.clinched) v = `<strong>${meName} ya es campeón.</strong> Nadie puede alcanzarlo.`;
    else if (!r.me.alive) v = `<em>Matemáticamente eliminado.</em> Aunque gane todo llega a ${r.me.max} y ${esc(L.name)} ya tiene ${L.pts}${r.me.max === L.pts ? ' y le gana el desempate' : ''}.`;
    else if (!m.started) v = `La temporada no arrancó: todos empiezan en 0 y quedan <strong>${r.remaining}</strong> puntos en juego.`;
    else if (r.isLeader) {
      const P2 = r.rivals.find((x) => x.pos === 2);
      v = `<strong>Lidera.</strong> Para asegurar el título necesita sacarle <strong>${P2?.leadNeeded ?? 0} puntos</strong> más a ${esc(P2?.name ?? '')}`;
      v += r.clinchNextNeed ? `. <strong>Puede ser campeón en ${nextName}</strong> si termina ese fin de semana con ${r.clinchNextNeed} puntos o más sobre ${esc(P2?.name ?? '')}.` : '.';
    } else {
      v = `<strong>Sigue con chances.</strong> Le faltan ${L.pts - r.me.pts + 1} puntos para pasar a ${esc(L.name)}, con ${r.remaining} en juego.`;
      if (r.maxDeficitAfterNext !== null && r.next) v += ` Para seguir con chances después de ${nextName}, no puede quedar más de <strong>${r.maxDeficitAfterNext} puntos</strong> detrás del líder.`;
    }
    const when = [];
    if (r.earliestClinch) when.push(`Lo antes que podría asegurarse el título: <b>${roundName(r.earliestClinch)}</b> (ganando todo y sin que sus rivales sumen).`);
    if (r.earliestElimination && !r.isLeader) when.push(`Lo antes que podría quedar eliminado: <b>${roundName(r.earliestElimination)}</b> (si no suma y ${esc(L.name)} gana todo).`);
    if (r.earliestElimination && r.isLeader) when.push(`Lo antes que podría perder la chance de título: <b>${roundName(r.earliestElimination)}</b>.`);

    const rivals = r.isLeader ? r.rivals.filter((x) => x.rivalMax >= r.me.pts) : r.rivals.filter((x) => x.gap >= 0 && r.me.max >= x.pts);
    const maxBar = Math.max(1, r.me.max, ...rivals.map((x) => x.rivalMax));
    const color = (/** @type {string} */ k) => teamInfo(isD ? (/** @type {any} */ (m.driver(k))?.team ?? '') : k).color;
    const rows = rivals.map((x) => `<tr><td>${isD ? driverCell({ key: x.key, name: x.name, team: /** @type {any} */ (m.driver(x.key))?.team }) : teamCell(x.key)}</td>
      <td class="n">${x.pts}</td><td class="n">${r.isLeader ? `+${-x.gap}` : x.gap}</td>
      <td class="n"><b>${r.isLeader ? x.leadNeeded : x.toRecover}</b></td>
      <td class="n hide-sm">${r.isLeader ? x.rivalMax : Math.max(0, x.rivalCap)}</td>
      <td class="hide-sm" style="width:24%"><div class="bar"><u style="width:${(x.rivalMax / maxBar) * 100}%"></u><i style="width:${(x.pts / maxBar) * 100}%;background:${esc(color(x.key))}"></i></div></td></tr>`).join('');

    /** @type {HTMLElement} */ (document.getElementById('cout')).dataset.drv = isD ? key : '';
    /** @type {HTMLElement} */ (document.getElementById('cout')).innerHTML = `
      <div class="kpis">
        <div><b>${r.me.pts}</b><span>puntos · ${r.me.pos}.º</span></div>
        <div><b>${r.remaining}</b><span>puntos en juego</span></div>
        <div><b>${r.me.max}</b><span>máximo posible</span></div>
        <div><b>${r.eventsLeft}</b><span>fechas por correr</span></div>
      </div>
      <p class="verdict">${v}</p>
      ${when.length ? `<p class="small muted">${when.join('<br>')}</p>` : ''}
      ${rows ? `<h2>${r.isLeader ? 'Ventaja que tiene que estirar' : 'Lo que tiene que descontarle a cada uno'}</h2>
      <div class="tw"><table class="t"><thead><tr><th>Rival</th><th class="n">Pts</th><th class="n">${r.isLeader ? 'Le saca' : 'Diferencia'}</th><th class="n">${r.isLeader ? 'Necesita sacarle' : 'Descontar'}</th><th class="n hide-sm">${r.isLeader ? 'Máx. del rival' : 'Tope del rival*'}</th><th class="hide-sm">Actual / máximo</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="small dim" style="margin-top:10px">${r.isLeader ? '«Necesita sacarle»: ventaja adicional sobre ese rival, de acá al final, para que ya no lo pueda alcanzar.' : `«Descontar»: puntos que ${meName} tiene que sumar de más que ese rival hasta el final. *Tope: si ${meName} gana todo lo que queda, ese rival puede sumar como máximo esto y seguir atrás.`} Con empate en puntos deciden las victorias.</p>` : ''}`;
  };

  main.innerHTML = `
    ${champTabs('calc')}
    <h1>Calculadora de campeonato</h1>
    <p class="lead">Elegí un piloto o un equipo: te digo si todavía puede ser campeón, cuánto le tiene que descontar a cada rival y cuándo se podría definir. Contempla sprints y desempates.</p>
    ${tabs('ctabs', [['driver', 'Pilotos'], ['team', 'Constructores']], kind)}
    <label class="f" for="csel" style="margin-top:0">${'Elegí'}</label>
    <select class="f" id="csel" style="max-width:420px"></select>
    <div id="cout"></div>`;
  /** @type {HTMLElement} */ (document.getElementById('ctabs')).addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button'); if (!b) return;
    kind = /** @type {any} */ (b.dataset.tab);
    document.querySelectorAll('#ctabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    key = (kind === 'driver' ? m.drivers : m.teams)[0].key;
    draw();
  });
  /** @type {HTMLElement} */ (document.getElementById('csel')).addEventListener('change', (e) => { key = /** @type {HTMLSelectElement} */ (e.target).value; draw(); });
  draw();
}
