// POST /api/predict
//   {type:'season', drivers:[22 claves], teams:[11 claves]}
//   {type:'gp', round, pole?, winner?, podium?:[3], sc?:boolean}
// Los cierres se validan con el reloj del servidor y el calendario oficial.
import { handle, send, allow, body, HttpError, rateLimit, now } from './_lib/http.js';
import { update, read } from './_lib/store.js';
import { requireUser } from './_lib/session.js';
import { getSeason } from './_lib/season.js';
import { seasonLock, gpDeadlines, isClosed } from '../lib/calendar.js';
import { checkOrder, checkGpPrediction } from '../lib/validate.js';

export default handle(async (req, res) => {
  allow(req, ['POST']);
  const me = requireUser(req, await read());
  rateLimit(`predict:${me.username}`, 30, 60_000);
  const b = body(req);
  const data = await getSeason(req);
  const t = now();
  const drivers = data.entrants.map((e) => e.key), teams = data.teams.map((x) => x.key);

  if (b.type === 'season') {
    if (isClosed(seasonLock(data.schedule), t)) throw new HttpError(403, 'El pronóstico de temporada ya cerró.');
    const err = checkOrder(b.drivers, drivers) ?? checkOrder(b.teams, teams);
    if (err) throw new HttpError(400, err);
    const saved = new Date(t).toISOString();
    await update((db) => {
      requireUser(req, db);
      db.season[me.username] = { drivers: /** @type {string[]} */ (b.drivers), teams: /** @type {string[]} */ (b.teams), saved };
    });
    return send(res, 200, { ok: true, saved });
  }

  if (b.type === 'gp') {
    const round = Number(b.round);
    const ev = data.schedule.find((e) => e.round === round);
    if (!ev) throw new HttpError(404, 'Esa fecha no existe.');
    /** @type {{pole?:string, winner?:string, podium?:string[], sc?:boolean}} */
    const p = { pole: /** @type {any} */ (b.pole) ?? undefined, winner: /** @type {any} */ (b.winner) ?? undefined, podium: /** @type {any} */ (b.podium) ?? undefined, sc: typeof b.sc === 'boolean' ? b.sc : undefined };
    const err = checkGpPrediction(p, drivers);
    if (err) throw new HttpError(400, err);
    const dl = gpDeadlines(ev);
    const saved = new Date(t).toISOString();
    const result = await update((db) => {
      requireUser(req, db);
      const prev = db.gp[String(round)]?.[me.username] ?? { saved };
      const same = (/** @type {unknown} */ a, /** @type {unknown} */ c) => JSON.stringify(a ?? null) === JSON.stringify(c ?? null);
      // Solo se controla lo que vino en el request: lo cerrado no puede cambiar.
      const changed = (/** @type {'pole'|'winner'|'podium'|'sc'} */ k) => p[k] !== undefined && !same(p[k], prev[k]);
      if (isClosed(dl.race, t) && (['winner', 'podium', 'sc'].some((k) => changed(/** @type {any} */ (k))))) throw new HttpError(403, 'Este Gran Premio ya cerró: empezó la carrera.');
      if (isClosed(dl.pole, t) && changed('pole')) throw new HttpError(403, 'La pole ya cerró: empezó la clasificación.');
      const next = { ...prev, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)), saved };
      (db.gp[String(round)] ??= {})[me.username] = next;
      return next;
    });
    return send(res, 200, { ok: true, prediction: result });
  }

  throw new HttpError(400, 'Tipo de pronóstico inválido.');
});
