// Fuentes de datos: Jolpica-F1 (resultados, calendario, tablas) y OpenF1 (Safety Car).
import { SEASON } from '../../lib/config.js';
import { mergeSchedule } from '../../lib/calendar.js';
import { SEED_DRIVERS, TEAMS } from '../../lib/seed.js';
import { driverKey, familyOf, teamKey, teamInfo } from '../../lib/util.js';

const JOLPICA = `https://api.jolpi.ca/ergast/f1/${SEASON}`;
const OPENF1 = 'https://api.openf1.org/v1';

/** fetch con timeout, reintentos con backoff y respeto de Retry-After. @param {string} url */
export async function getJson(url, { retries = 2, timeout = 8000 } = {}) {
  /** @type {unknown} */
  let last;
  for (let i = 0; i <= retries; i++) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': 'gridroom (amigos F1)' } });
      if (r.status === 429 || r.status >= 500) {
        const wait = Math.min(Number(r.headers.get('retry-after')) * 1000 || 600 * 2 ** i, 5000);
        last = new Error(`${url} -> ${r.status}`);
        if (i < retries) { await new Promise((res) => setTimeout(res, wait)); continue; }
        throw last;
      }
      if (!r.ok) throw new Error(`${url} -> ${r.status}`);
      return await r.json();
    } catch (e) {
      last = e;
      if (i < retries) await new Promise((res) => setTimeout(res, 600 * 2 ** i));
    } finally { clearTimeout(t); }
  }
  throw last;
}

/** @param {string} path */
const jol = async (path) => (/** @type {any} */ (await getJson(`${JOLPICA}/${path}`))).MRData;

/** Resultados paginados por fila: une carreras partidas entre páginas. @param {string} kind @param {string} field */
async function paged(kind, field) {
  /** @type {Map<number, {round:number, date:string, rows:any[]}>} */
  const by = new Map();
  for (let offset = 0, total = 1; offset < total && offset < 1500; offset += 100) {
    const d = await jol(`${kind}.json?limit=100&offset=${offset}`);
    total = Number(d.total);
    for (const race of d.RaceTable.Races) {
      const r = by.get(+race.round) ?? { round: +race.round, date: String(race.date), rows: /** @type {any[]} */ ([]) };
      r.rows.push(...(race[field] ?? []));
      by.set(r.round, r);
    }
  }
  return [...by.values()];
}

/** @param {{date?:string, time?:string}|undefined} x */
const iso = (x) => (x?.date && x.time ? `${x.date}T${x.time.replace(/Z?$/, 'Z').replace(/(\d\d:\d\d:\d\d)\.?\d*Z/, '$1Z')}` : null);

/** @param {any} race @returns {import('../../lib/types.js').CalendarEvent} */
function scheduleEvent(race) {
  const sq = race.SprintQualifying ?? race.SprintShootout;
  const sprint = Boolean(race.Sprint);
  /** @type {import('../../lib/types.js').Session[]} */
  const sessions = sprint
    ? [{ type: 'fp1', start: iso(race.FirstPractice) }, { type: 'sq', start: iso(sq) }, { type: 'sprint', start: iso(race.Sprint) }, { type: 'quali', start: iso(race.Qualifying) }]
    : [{ type: 'fp1', start: iso(race.FirstPractice) }, { type: 'fp2', start: iso(race.SecondPractice) }, { type: 'fp3', start: iso(race.ThirdPractice) }, { type: 'quali', start: iso(race.Qualifying) }];
  sessions.push({ type: 'race', start: iso({ date: race.date, time: race.time }) });
  return { round: +race.round, name: race.raceName, short: race.raceName.replace(/ Grand Prix$/, ''), country: race.Circuit?.Location?.country ?? '', circuit: race.Circuit?.circuitName ?? '', sprint, sessions };
}

/** @param {any} x */
const rowOf = (x) => {
  const fam = x.Driver.familyName;
  return {
    key: driverKey(fam), name: `${x.Driver.givenName} ${fam}`, code: x.Driver.code ?? fam.slice(0, 3).toUpperCase(),
    team: teamKey(x.Constructor?.constructorId ?? x.Constructors?.[0]?.constructorId ?? '', x.Constructor?.name ?? x.Constructors?.[0]?.name ?? ''),
    number: Number(x.number) || null, pos: Number(x.position) || 0, pts: Number(x.points) || 0, status: x.status,
  };
};

/** Descarga todo lo de la temporada y lo normaliza. @returns {Promise<import('../../lib/types.js').F1Data>} */
export async function fetchSeason() {
  // Secuencial en grupos chicos para respetar ~4 req/s de Jolpica.
  const sched = await jol('races.json?limit=100');
  const [drivers, constructors] = [await jol('drivers.json?limit=100'), await jol('constructors.json?limit=100')];
  const races = await paged('results', 'Results');
  const sprints = await paged('sprint', 'SprintResults');
  const qualifying = await paged('qualifying', 'QualifyingResults');
  const ds = await jol('driverstandings.json');
  const cs = await jol('constructorstandings.json');

  const { calendar, diffs } = mergeSchedule((sched.RaceTable.Races ?? []).map(scheduleEvent));
  if (diffs.length) console.warn('[gridroom] diferencias de calendario', diffs);

  const norm = (/** @type {{round:number,date:string,rows:any[]}[]} */ arr) => arr.map((r) => ({ round: r.round, date: r.date, rows: r.rows.map(rowOf).sort((a, b) => (a.pos || 99) - (b.pos || 99)) }));
  const nRaces = norm(races), nSprints = norm(sprints), nQuali = norm(qualifying);

  const dl = ds.StandingsTable.StandingsLists[0]?.DriverStandings ?? [];
  const cl = cs.StandingsTable.StandingsLists[0]?.ConstructorStandings ?? [];

  // Equipo actual de cada piloto: el último que aparece en resultados o tablas.
  /** @type {Map<string,string>} */
  const teamOf = new Map(SEED_DRIVERS.map((d) => [driverKey(familyOf(d.name)), d.team]));
  for (const x of dl) teamOf.set(driverKey(x.Driver.familyName), teamKey(x.Constructors?.at(-1)?.constructorId ?? '', x.Constructors?.at(-1)?.name ?? ''));
  for (const r of [...nRaces, ...nSprints]) for (const row of r.rows) teamOf.set(row.key, row.team);

  // Número de auto: el último usado en carrera; si no corrió, el de la grilla 2027 y después el permanente.
  /** @type {Map<string,number>} */
  const numOf = new Map();
  for (const d of SEED_DRIVERS) numOf.set(driverKey(familyOf(d.name)), d.number);
  for (const r of [...nRaces, ...nSprints, ...nQuali]) for (const row of r.rows) if (row.number) numOf.set(row.key, row.number);

  const apiDrivers = drivers.DriverTable.Drivers ?? [];
  const provisionalGrid = apiDrivers.length === 0;
  const entrants = provisionalGrid
    ? SEED_DRIVERS.map((d) => ({ key: driverKey(familyOf(d.name)), name: d.name, family: familyOf(d.name), code: d.code, team: d.team, number: d.number, provisional: true }))
    : apiDrivers.map((/** @type {any} */ d) => ({ key: driverKey(d.familyName), name: `${d.givenName} ${d.familyName}`, family: d.familyName, code: d.code ?? d.familyName.slice(0, 3).toUpperCase(), team: teamOf.get(driverKey(d.familyName)) ?? '', number: numOf.get(driverKey(d.familyName)) ?? (Number(d.permanentNumber) || null) }));
  const apiTeams = constructors.ConstructorTable.Constructors ?? [];
  const teams = apiTeams.length
    ? apiTeams.map((/** @type {any} */ c) => { const k = teamKey(c.constructorId, c.name); return { key: k, name: teamInfo(k).name === k ? c.name : teamInfo(k).name }; })
    : TEAMS.map((t) => ({ key: t.key, name: t.name }));

  return {
    updated: new Date().toISOString(), stale: false, source: 'jolpica',
    schedule: calendar, entrants, teams, provisionalGrid,
    races: nRaces, sprints: nSprints, qualifying: nQuali,
    driverStandings: dl.map((/** @type {any} */ x) => ({ key: driverKey(x.Driver.familyName), pts: Number(x.points), wins: Number(x.wins), pos: Number(x.position) || 0 })),
    teamStandings: cl.map((/** @type {any} */ x) => ({ key: teamKey(x.Constructor.constructorId, x.Constructor.name), pts: Number(x.points), wins: Number(x.wins), pos: Number(x.position) || 0 })),
  };
}

/**
 * ¿Hubo Safety Car (no virtual) en la carrera? Consulta OpenF1. null = sin dato.
 * @param {number} raceStartMs
 */
export async function fetchSafetyCar(raceStartMs) {
  const sessions = /** @type {any[]} */ (await getJson(`${OPENF1}/sessions?year=${SEASON}&session_name=Race`, { retries: 1 }));
  const s = sessions.find((x) => Math.abs(Date.parse(x.date_start) - raceStartMs) < 3 * 3600_000);
  if (!s) return null;
  const msgs = /** @type {any[]} */ (await getJson(`${OPENF1}/race_control?session_key=${s.session_key}&category=SafetyCar`, { retries: 1 }));
  return msgs.some((m) => /SAFETY CAR DEPLOYED/i.test(String(m.message)) && !/VIRTUAL|VSC/i.test(String(m.message)));
}
