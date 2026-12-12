// Matemática del campeonato: eliminación, título asegurado y calculadora.
// Módulo puro: sin DOM ni red. Cubierto por tests/unit/championship.test.js.
import { POINTS } from './config.js';

/** @typedef {import('./types.js').Competitor} Competitor */
/** @typedef {import('./types.js').Remaining} Remaining */
/** @typedef {'driver'|'team'} Kind */

/** Máximo por sesión: un piloto puede ganar; un equipo puede hacer 1-2. @param {Kind} kind */
export function maxPer(kind) {
  const r = POINTS.race, s = POINTS.sprint;
  return kind === 'driver'
    ? { race: r[0], sprint: s[0] }
    : { race: r[0] + r[1], sprint: s[0] + s[1] };
}

/** Máximo de un evento pendiente. @param {{race:boolean, sprint:boolean}} ev @param {Kind} kind */
export function eventMax(ev, kind) {
  const m = maxPer(kind);
  return (ev.race ? m.race : 0) + (ev.sprint ? m.sprint : 0);
}

/** Puntos que todavía quedan en juego para un competidor. @param {Remaining} rem @param {Kind} kind */
export function remainingMax(rem, kind) {
  const m = maxPer(kind);
  return rem.racesLeft * m.race + rem.sprintsLeft * m.sprint;
}

/** Compara desempates (victorias, luego 2.º puestos...). >0 si a gana. @param {number[]} a @param {number[]} b */
export function cmpCountback(a, b) {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** Mejor desempate posible: gana todas las carreras que quedan. @param {Competitor} c @param {Remaining} rem */
function bestCountback(c, rem) {
  const cb = [...c.countback];
  cb[0] = (cb[0] ?? 0) + rem.racesLeft;
  return cb;
}

/** Orden oficial: puntos, después desempate. @param {Competitor[]} list */
export function sortStandings(list) {
  return [...list].sort((a, b) => b.pts - a.pts || cmpCountback(b.countback, a.countback));
}

/**
 * ¿Puede `x` terminar por delante de `y`? Escenario: x gana todo lo que queda, y no suma más.
 * Con empate en puntos decide el desempate (x con todas las victorias restantes vs. y actual).
 * @param {Competitor} x @param {Competitor} y @param {Remaining} rem @param {Kind} kind
 */
export function canFinishAhead(x, y, rem, kind) {
  const xMax = x.pts + remainingMax(rem, kind);
  if (xMax !== y.pts) return xMax > y.pts;
  return cmpCountback(bestCountback(x, rem), y.countback) > 0;
}

/**
 * Estado de cada competidor.
 * - alive: puede terminar por delante de cada rival (condición necesaria, evaluada rival por rival).
 * - clinched: ningún rival puede alcanzarlo ni ganarle el desempate.
 * @param {Competitor[]} list @param {Remaining} rem @param {Kind} kind
 * @returns {(Competitor & {pos:number, max:number, alive:boolean, clinched:boolean})[]}
 */
export function standingsStatus(list, rem, kind) {
  const sorted = sortStandings(list);
  const rm = remainingMax(rem, kind);
  return sorted.map((c, i) => {
    const others = sorted.filter((o) => o !== c);
    const alive = others.every((o) => canFinishAhead(c, o, rem, kind));
    const clinched = i === 0 && others.every((o) => !canFinishAhead(o, c, rem, kind));
    return { ...c, pos: i + 1, max: c.pts + rm, alive: alive || clinched, clinched };
  });
}

/**
 * Primer evento en el que `x` podría asegurarse el título: x suma el máximo en cada evento
 * y nadie más suma. Devuelve la fecha o null si no alcanza.
 * @param {Competitor} x @param {Competitor[]} list @param {Remaining} rem @param {Kind} kind
 */
export function earliestClinch(x, list, rem, kind) {
  const others = list.filter((o) => o.key !== x.key);
  if (!others.length) return null;
  let gained = 0;
  const cb = [...x.countback];
  for (const ev of rem.events) {
    const m = eventMax(ev, kind);
    gained += m;
    if (ev.race) cb[0] = (cb[0] ?? 0) + 1;
    const me = { ...x, pts: x.pts + gained, countback: cb };
    const after = remAfter(rem, ev.round);
    if (others.every((o) => !canFinishAhead(o, me, after, kind))) return ev.round;
  }
  return null;
}

/**
 * Primer evento en el que `x` podría quedar eliminado: x no suma y su rival más fuerte suma el máximo.
 * @param {Competitor} x @param {Competitor[]} list @param {Remaining} rem @param {Kind} kind
 */
export function earliestElimination(x, list, rem, kind) {
  const rivals = sortStandings(list.filter((o) => o.key !== x.key));
  const r = rivals[0];
  if (!r) return null;
  let gained = 0;
  const cb = [...r.countback];
  for (const ev of rem.events) {
    gained += eventMax(ev, kind);
    if (ev.race) cb[0] = (cb[0] ?? 0) + 1;
    const rival = { ...r, pts: r.pts + gained, countback: cb };
    if (!canFinishAhead(x, rival, remAfter(rem, ev.round), kind)) return ev.round;
  }
  return null;
}

/** Lo que queda después de un evento (incluido). @param {Remaining} rem @param {number} round */
export function remAfter(rem, round) {
  const events = rem.events.filter((e) => e.round > round);
  return {
    events,
    racesLeft: events.filter((e) => e.race).length,
    sprintsLeft: events.filter((e) => e.sprint).length,
  };
}

/**
 * Calculadora para un competidor.
 * @param {string} key @param {Competitor[]} list @param {Remaining} rem @param {Kind} kind
 */
export function calculate(key, list, rem, kind) {
  const st = standingsStatus(list, rem, kind);
  const me = st.find((c) => c.key === key);
  if (!me) throw new Error(`No existe ${key}`);
  const rm = remainingMax(rem, kind);
  const leader = st[0];
  const next = rem.events[0] ?? null;
  const nextMax = next ? eventMax(next, kind) : 0;
  const afterNext = next ? remainingMax(remAfter(rem, next.round), kind) : 0;

  const rivals = st.filter((c) => c.key !== key).map((c) => {
    const gap = c.pts - me.pts; // >0: el rival está adelante
    return {
      key: c.key, name: c.name, pts: c.pts, pos: c.pos, gap,
      rivalMax: c.max,
      /** puntos que tiene que sumar de más que el rival, de acá al final, para quedar adelante */
      toRecover: gap >= 0 ? gap + 1 : 0,
      /** si me gana todo, el rival puede sumar como máximo esto y seguir atrás */
      rivalCap: me.max - c.pts - 1,
      /** para el líder: ventaja que tiene que tener sobre este rival para asegurar */
      leadNeeded: rm - (me.pts - c.pts) + 1,
    };
  });

  const second = st.find((c) => c.key !== key);
  const isLeader = leader.key === key;
  /** El líder puede asegurarse en el próximo evento si le saca esto o más al segundo. */
  const clinchNextNeed = isLeader && second ? afterNext - (me.pts - second.pts) + 1 : null;

  return {
    me, leader, isLeader, remaining: rm, eventsLeft: rem.events.length,
    next, nextMax,
    /** Para seguir con chances después del próximo evento, no puede quedar más de esto detrás del líder. */
    maxDeficitAfterNext: next ? afterNext : null,
    clinchNextNeed: clinchNextNeed !== null && clinchNextNeed <= nextMax ? Math.max(clinchNextNeed, 1) : null,
    earliestClinch: me.alive && !me.clinched ? earliestClinch(me, list, rem, kind) : null,
    earliestElimination: me.alive && !me.clinched ? earliestElimination(me, list, rem, kind) : null,
    rivals,
  };
}
