// Acceso a los datos de temporada desde otras funciones (vía el CDN propio) y resultados para puntuar.
import { origin, HttpError } from './http.js';
import { buildModel, currentOrder } from '../../lib/model.js';
import { raceStart } from '../../lib/calendar.js';
import { fetchSafetyCar } from './f1source.js';

/** @param {import('./http.js').Req} req @returns {Promise<import('../../lib/types.js').F1Data>} */
export async function getSeason(req) {
  const r = await fetch(`${origin(req)}/api/f1`);
  if (!r.ok) throw new HttpError(503, 'No pudimos leer los datos de la temporada. Probá en un rato.');
  return /** @type {any} */ (await r.json());
}

/**
 * Resultado oficial de cada GP (pole, podio) y orden actual del campeonato.
 * @param {import('../../lib/types.js').F1Data} data
 */
export function outcomes(data) {
  const m = buildModel(data);
  /** @type {Record<number, {pole:string|null, podium:string[]|null}>} */
  const byRound = {};
  for (const ev of m.calendar) {
    const q = m.quali.get(ev.round), r = m.races.get(ev.round);
    byRound[ev.round] = {
      pole: q?.rows.find((x) => x.pos === 1)?.key ?? null,
      podium: r ? r.rows.filter((x) => x.pos >= 1 && x.pos <= 3).map((x) => x.key) : null,
    };
  }
  return { model: m, byRound, order: currentOrder(m) };
}

/**
 * Busca Safety Car en OpenF1 para carreras terminadas sin dato guardado (máximo 2 por llamada).
 * Devuelve lo nuevo para persistir; nunca tira error (si falla, queda pendiente).
 * @param {import('./store.js').Db} db @param {import('../../lib/types.js').F1Data} data
 */
export async function pendingSafetyCar(db, data) {
  if (process.env.OPENF1_OFF) return {};
  /** @type {Record<string, {value:boolean, source:string, at:string}>} */
  const found = {};
  const done = new Set(data.races.filter((r) => r.rows.length).map((r) => r.round));
  const todo = data.schedule.filter((ev) => done.has(ev.round) && !(String(ev.round) in db.sc)).slice(0, 2);
  for (const ev of todo) {
    const start = raceStart(ev);
    if (start === null) continue;
    try {
      const v = await fetchSafetyCar(start);
      if (v !== null) found[String(ev.round)] = { value: v, source: 'openf1', at: new Date().toISOString() };
    } catch (e) { console.warn('[gridroom] OpenF1', ev.round, e); }
  }
  return found;
}
