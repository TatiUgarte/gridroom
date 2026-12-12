// GET /api/f1 — datos de la temporada normalizados, cacheados en el CDN.
// 15 min en general; 5 min alrededor de las sesiones (Jolpica publica después de cada sesión y limita ~500 req/h).
import { handle, send, allow } from './_lib/http.js';
import { fetchSeason } from './_lib/f1source.js';
import { isLiveWindow, LOCAL_CALENDAR } from '../lib/calendar.js';

/** @type {import('../lib/types.js').F1Data|null} */
let lastGood = null;

export default handle(async (req, res) => {
  allow(req, ['GET']);
  if (process.env.F1_FIXTURE) {
    const { readFile } = await import('node:fs/promises');
    return send(res, 200, JSON.parse(await readFile(process.env.F1_FIXTURE, 'utf8')));
  }
  try {
    const data = await fetchSeason();
    lastGood = data;
    const live = isLiveWindow(data.schedule, Date.now());
    send(res, 200, data, `public, s-maxage=${live ? 300 : 900}, stale-while-revalidate=3600, stale-if-error=86400`);
  } catch (e) {
    console.error('[gridroom] Jolpica falló', e);
    if (lastGood) return send(res, 200, { ...lastGood, stale: true }, 'public, s-maxage=60');
    // Sin datos previos en esta instancia: devolvemos el calendario local sin resultados y lo marcamos.
    const { SEED_DRIVERS, TEAMS } = await import('../lib/seed.js');
    const { driverKey, familyOf } = await import('../lib/util.js');
    send(res, 200, {
      updated: new Date().toISOString(), stale: true, source: 'local',
      schedule: LOCAL_CALENDAR, provisionalGrid: true,
      entrants: SEED_DRIVERS.map((d) => ({ key: driverKey(familyOf(d.name)), name: d.name, family: familyOf(d.name), code: d.code, team: d.team, provisional: true })),
      teams: TEAMS.map((t) => ({ key: t.key, name: t.name })),
      races: [], sprints: [], qualifying: [], driverStandings: [], teamStandings: [],
    }, 'public, s-maxage=60');
  }
});
