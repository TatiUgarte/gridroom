// Arma el modelo de temporada (competidores, lo que falta correr, resultados por fecha) a partir de /api/f1.
import { standingsStatus } from './championship.js';
import { teamInfo, driverKey, familyOf } from './util.js';
import { SEED_DRIVERS } from './seed.js';

/** Números 2027 conocidos, por si la API todavía no los trae. @type {Record<string, number>} */
export const SEED_NUMBERS = Object.fromEntries(SEED_DRIVERS.map((d) => [driverKey(familyOf(d.name)), d.number]));

/** @typedef {import('./types.js').F1Data} F1Data */
/** @typedef {import('./types.js').Competitor} Competitor */
/** @typedef {import('./types.js').Remaining} Remaining */

/** @param {F1Data} data */
export function buildModel(data) {
  const cal = data.schedule;
  const byRound = (/** @type {import('./types.js').SessionResult[]} */ arr) => new Map(arr.filter((r) => r.rows.length).map((r) => [r.round, r]));
  const races = byRound(data.races), sprints = byRound(data.sprints), quali = byRound(data.qualifying);

  /** @type {Remaining} */
  const rem = { racesLeft: 0, sprintsLeft: 0, events: [] };
  for (const ev of cal) {
    const race = !races.has(ev.round), sprint = ev.sprint && !sprints.has(ev.round);
    if (race || sprint) rem.events.push({ round: ev.round, race, sprint });
    if (race) rem.racesLeft++;
    if (sprint) rem.sprintsLeft++;
  }

  // Pilotos: inscriptos + cualquiera que aparezca en resultados (reemplazos).
  /** @type {Map<string, Competitor & {team:string, code:string, number:number|null}>} */
  const drivers = new Map();
  for (const e of data.entrants) drivers.set(e.key, { key: e.key, name: e.name, code: e.code, team: e.team, number: e.number ?? SEED_NUMBERS[e.key] ?? null, pts: 0, wins: 0, countback: [] });
  /** @type {Map<string, Competitor>} */
  const teams = new Map();
  for (const t of data.teams) teams.set(t.key, { key: t.key, name: t.name, pts: 0, wins: 0, countback: [] });

  for (const r of races.values()) {
    for (const row of r.rows) {
      if (!drivers.has(row.key)) drivers.set(row.key, { key: row.key, name: row.name, code: row.code, team: row.team, number: row.number ?? SEED_NUMBERS[row.key] ?? null, pts: 0, wins: 0, countback: [] });
      if (!teams.has(row.team)) teams.set(row.team, { key: row.team, name: teamInfo(row.team).name, pts: 0, wins: 0, countback: [] });
      if (row.pos >= 1) {
        const d = /** @type {Competitor} */ (drivers.get(row.key));
        d.countback[row.pos - 1] = (d.countback[row.pos - 1] ?? 0) + 1;
        const t = /** @type {Competitor} */ (teams.get(row.team));
        t.countback[row.pos - 1] = (t.countback[row.pos - 1] ?? 0) + 1;
      }
    }
  }
  const fill = (/** @type {number[]} */ a) => Array.from({ length: Math.max(a.length, 1) }, (_, i) => a[i] ?? 0);
  for (const d of drivers.values()) d.countback = fill(d.countback);
  for (const t of teams.values()) t.countback = fill(t.countback);

  // Puntos oficiales: de las tablas de la API (incluyen sanciones). Si faltan, se suman desde resultados.
  if (data.driverStandings.length) {
    for (const s of data.driverStandings) { const d = drivers.get(s.key); if (d) { d.pts = s.pts; d.wins = s.wins; } }
  } else {
    for (const r of [...races.values(), ...sprints.values()]) for (const row of r.rows) { const d = drivers.get(row.key); if (d) d.pts += row.pts; }
    for (const d of drivers.values()) d.wins = d.countback[0] ?? 0;
  }
  if (data.teamStandings.length) {
    for (const s of data.teamStandings) { const t = teams.get(s.key); if (t) { t.pts = s.pts; t.wins = s.wins; } }
  } else {
    for (const r of [...races.values(), ...sprints.values()]) for (const row of r.rows) { const t = teams.get(row.team); if (t) t.pts += row.pts; }
    for (const t of teams.values()) t.wins = t.countback[0] ?? 0;
  }

  const driverList = [...drivers.values()];
  const teamList = [...teams.values()];
  const started = races.size + sprints.size > 0;
  return {
    calendar: cal, rem, started,
    over: rem.events.length === 0,
    driverList, teamList,
    drivers: standingsStatus(driverList, rem, 'driver').map((d) => ({ ...d, team: drivers.get(d.key)?.team ?? '', code: drivers.get(d.key)?.code ?? '', number: drivers.get(d.key)?.number ?? null })),
    teams: standingsStatus(teamList, rem, 'team'),
    races, sprints, quali,
    driver: (/** @type {string} */ k) => drivers.get(k),
  };
}

/** Orden actual de pilotos y equipos (para puntuar el pronóstico de temporada). @param {ReturnType<typeof buildModel>} m */
export function currentOrder(m) {
  return { drivers: m.drivers.map((d) => d.key), teams: m.teams.map((t) => t.key) };
}
