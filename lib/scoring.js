// Puntajes de pronósticos. Puro y determinista: mismo input, mismo resultado (idempotente).
import { SEASON_SCORING, GP_SCORING } from './config.js';

/** @typedef {import('./types.js').SeasonPrediction} SeasonPrediction */
/** @typedef {import('./types.js').GpPrediction} GpPrediction */

/**
 * Puntos por ordenar una lista: 5 exacto, 3 si erra por uno, 1 si erra por dos.
 * Un elegido que no figura en el orden real suma 0.
 * @param {string[]} predicted @param {string[]} actual
 */
export function scoreOrder(predicted, actual) {
  let points = 0, exact = 0;
  const detail = predicted.map((key, i) => {
    const j = actual.indexOf(key);
    const diff = j < 0 ? null : Math.abs(i - j);
    const p = diff === null ? 0 : (SEASON_SCORING[diff] ?? 0);
    points += p;
    if (diff === 0) exact++;
    return { key, predicted: i + 1, actual: j < 0 ? null : j + 1, points: p };
  });
  return { points, exact, detail };
}

/** @param {SeasonPrediction} pred @param {{drivers:string[], teams:string[]}} actual */
export function scoreSeason(pred, actual) {
  const d = scoreOrder(pred.drivers, actual.drivers);
  const t = scoreOrder(pred.teams, actual.teams);
  return { drivers: d, teams: t, total: d.points + t.points, exact: d.exact + t.exact };
}

/**
 * Resultado oficial de un GP para puntuar.
 * @typedef {{pole?:string|null, podium?:string[]|null, safetyCar?:boolean|null}} GpOutcome
 * null/undefined = todavía no disponible: ese ítem queda pendiente (no suma ni resta).
 */

/** @param {GpPrediction} pred @param {GpOutcome} out */
export function scoreGp(pred, out) {
  const items = { pole: 0, winner: 0, podium: 0, safetyCar: 0 };
  let exact = 0;
  const pending = { pole: out.pole == null, race: !out.podium?.length, safetyCar: out.safetyCar == null };
  if (out.pole && pred.pole && pred.pole === out.pole) { items.pole = GP_SCORING.pole; exact++; }
  if (out.podium?.length) {
    if (pred.winner && pred.winner === out.podium[0]) { items.winner = GP_SCORING.winner; exact++; }
    (pred.podium ?? []).forEach((k, i) => {
      if (!k) return;
      if (out.podium?.[i] === k) { items.podium += GP_SCORING.podiumExact; exact++; }
      else if (out.podium?.includes(k)) items.podium += GP_SCORING.podiumAny;
    });
  }
  if (out.safetyCar != null && pred.sc != null && pred.sc === out.safetyCar) { items.safetyCar = GP_SCORING.safetyCar; exact++; }
  const total = items.pole + items.winner + items.podium + items.safetyCar;
  return { items, total, exact, pending };
}

/**
 * Ranking de liga con desempate: total, después más aciertos exactos, después mejor GP individual.
 * @template {{total:number, exact:number, best:number, name:string}} T
 * @param {T[]} rows
 */
export function rankRows(rows) {
  return [...rows].sort((a, b) => b.total - a.total || b.exact - a.exact || b.best - a.best || a.name.localeCompare(b.name));
}

/** Racha más larga de GPs consecutivos sumando puntos. @param {number[]} perGp puntos por GP corrido, en orden */
export function longestStreak(perGp) {
  let best = 0, cur = 0;
  for (const p of perGp) { cur = p > 0 ? cur + 1 : 0; best = Math.max(best, cur); }
  return best;
}
