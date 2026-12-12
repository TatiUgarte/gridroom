// Genera datos de prueba con el mismo formato que /api/f1:
//  - tests/fixtures/preseason.json: sin resultados (como hoy).
//  - tests/fixtures/midseason.json: 14 fechas corridas con resultados inventados (SOLO PARA TESTS).
import { writeFile, mkdir } from 'node:fs/promises';
import { LOCAL_CALENDAR } from '../lib/calendar.js';
import { SEED_DRIVERS, TEAMS } from '../lib/seed.js';
import { POINTS } from '../lib/config.js';
import { driverKey, familyOf } from '../lib/util.js';

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const entrants = SEED_DRIVERS.map((d) => ({ key: driverKey(familyOf(d.name)), name: d.name, family: familyOf(d.name), code: d.code, team: d.team, provisional: true }));
const teams = TEAMS.map((t) => ({ key: t.key, name: t.name }));
const strength = [9, 8, 7, 6, 9, 4, 9, 8, 3, 3, 3, 3, 2, 2, 2, 2, 3, 3, 3, 2, 1, 1];
const order = () => entrants.map((e, i) => ({ e, s: strength[i] * rnd() })).sort((a, b) => b.s - a.s).map((x) => x.e);
/** @param {typeof entrants} o @param {number[]} pts */
const rows = (o, pts) => o.map((e, i) => ({ key: e.key, name: e.name, code: e.code, team: e.team, pos: i + 1, pts: pts[i] ?? 0, status: 'Finished' }));

const base = { updated: '2026-12-12T00:00:00.000Z', stale: false, source: 'fixture', schedule: LOCAL_CALENDAR, entrants, teams, provisionalGrid: true };
await mkdir('tests/fixtures', { recursive: true });
await writeFile('tests/fixtures/preseason.json', JSON.stringify({ ...base, races: [], sprints: [], qualifying: [], driverStandings: [], teamStandings: [] }));

const races = [], sprints = [], qualifying = [];
/** @type {Record<string, number>} */ const dp = {}; /** @type {Record<string, number>} */ const dw = {}; /** @type {Record<string, number>} */ const tp = {};
for (const ev of LOCAL_CALENDAR.slice(0, 14)) {
  const date = String(ev.sessions.at(-1)?.start).slice(0, 10);
  qualifying.push({ round: ev.round, date, rows: rows(order(), []) });
  if (ev.sprint) sprints.push({ round: ev.round, date, rows: rows(order(), POINTS.sprint) });
  races.push({ round: ev.round, date, rows: rows(order(), POINTS.race) });
}
for (const r of [...races, ...sprints]) for (const x of r.rows) { dp[x.key] = (dp[x.key] ?? 0) + x.pts; tp[x.team] = (tp[x.team] ?? 0) + x.pts; }
for (const r of races) dw[r.rows[0].key] = (dw[r.rows[0].key] ?? 0) + 1;
const ds = entrants.map((e) => ({ key: e.key, pts: dp[e.key] ?? 0, wins: dw[e.key] ?? 0 })).sort((a, b) => b.pts - a.pts).map((x, i) => ({ ...x, pos: i + 1 }));
const ts = teams.map((t) => ({ key: t.key, pts: tp[t.key] ?? 0, wins: races.filter((r) => r.rows[0].team === t.key).length })).sort((a, b) => b.pts - a.pts).map((x, i) => ({ ...x, pos: i + 1 }));
await writeFile('tests/fixtures/midseason.json', JSON.stringify({ ...base, races, sprints, qualifying, driverStandings: ds, teamStandings: ts }));
console.log('fixtures ok', ds.slice(0, 3));
