// Estadísticas de temporada de un piloto y duelo entre dos, a partir de los resultados.

/** @typedef {ReturnType<typeof import('./model.js').buildModel>} Model */

/** ¿Vio la bandera a cuadros? (terminó, aunque sea con vueltas de diferencia) @param {string|undefined} s */
export const finished = (s) => !s || s === 'Finished' || s === 'Lapped' || /^\+\d+ Laps?$/.test(s);

/** Puntos acumulados después de cada fecha con resultados (carrera + sprint). @param {Model} m @param {string} key */
export function pointsSeries(m, key) {
  const rounds = [...new Set([...m.races.keys(), ...m.sprints.keys()])].sort((a, b) => a - b);
  let total = 0;
  return rounds.map((round) => {
    for (const src of [m.sprints, m.races]) total += src.get(round)?.rows.find((r) => r.key === key)?.pts ?? 0;
    return { round, total };
  });
}

/** @param {Model} m @param {string} key */
export function driverStats(m, key) {
  const st = m.drivers.find((d) => d.key === key);
  const s = { pos: st?.pos ?? null, pts: st?.pts ?? 0, wins: 0, podiums: 0, poles: 0, top10: 0, sprintWins: 0, dnf: 0, best: /** @type {number|null} */ (null), starts: 0, avg: /** @type {number|null} */ (null) };
  let sum = 0, fin = 0;
  for (const r of m.races.values()) {
    const row = r.rows.find((x) => x.key === key);
    if (!row) continue;
    s.starts++;
    if (row.pos === 1) s.wins++;
    if (row.pos >= 1 && row.pos <= 3) s.podiums++;
    if (row.pos >= 1 && row.pos <= 10) s.top10++;
    if (!finished(row.status)) s.dnf++;
    else if (row.pos >= 1) { if (s.best === null || row.pos < s.best) s.best = row.pos; sum += row.pos; fin++; }
  }
  // Promedio de llegada: solo carreras que terminó.
  if (fin) s.avg = Math.round((sum / fin) * 10) / 10;
  for (const r of m.sprints.values()) if (r.rows.find((x) => x.key === key)?.pos === 1) s.sprintWins++;
  for (const r of m.quali.values()) if (r.rows.find((x) => x.key === key)?.pos === 1) s.poles++;
  return s;
}

/** Cuántas veces terminó cada uno adelante del otro, en carrera y en clasificación. @param {Model} m @param {string} a @param {string} b */
export function headToHead(m, a, b) {
  /** @param {Map<number, import('./types.js').SessionResult>} src */
  const duel = (src) => {
    const out = [0, 0];
    for (const r of src.values()) {
      const x = r.rows.find((y) => y.key === a), y = r.rows.find((z) => z.key === b);
      if (!x?.pos || !y?.pos) continue;
      out[x.pos < y.pos ? 0 : 1]++;
    }
    return out;
  };
  return { race: duel(m.races), quali: duel(m.quali) };
}

/** Escala del eje: tope y paso "redondos". @param {number} max */
export function niceScale(max) {
  const raw = Math.max(max, 10) / 5;
  const step = [5, 10, 20, 25, 50, 100, 150, 200].find((s) => s >= raw) ?? Math.ceil(raw / 100) * 100;
  return { step, top: Math.ceil(Math.max(max, 1) / step) * step };
}
