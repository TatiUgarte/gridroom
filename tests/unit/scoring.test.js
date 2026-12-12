import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreOrder, scoreSeason, scoreGp, rankRows, longestStreak } from '../../lib/scoring.js';

test('orden: 5 exacto, 3 por uno, 1 por dos, 0 por más', () => {
  const r = scoreOrder(['a', 'b', 'c', 'd'], ['a', 'c', 'd', 'b']);
  assert.deepEqual(r.detail.map((d) => d.points), [5, 1, 3, 3]);
  assert.equal(r.points, 12);
  assert.equal(r.exact, 1);
});

test('orden: elegido que no está en el resultado suma 0', () => {
  assert.equal(scoreOrder(['z', 'a'], ['a', 'b']).points, 3);
});

test('temporada perfecta: 22 pilotos + 11 equipos = 165', () => {
  const d = Array.from({ length: 22 }, (_, i) => `d${i}`), t = Array.from({ length: 11 }, (_, i) => `t${i}`);
  const r = scoreSeason({ drivers: d, teams: t, saved: '' }, { drivers: d, teams: t });
  assert.equal(r.total, 165);
  assert.equal(r.exact, 33);
});

test('GP: pole, ganador, podio y safety car', () => {
  const r = scoreGp({ pole: 'a', winner: 'a', podium: ['a', 'c', 'b'], sc: true, saved: '' }, { pole: 'a', podium: ['a', 'b', 'c'], safetyCar: true });
  assert.deepEqual(r.items, { pole: 3, winner: 5, podium: 3 + 1 + 1, safetyCar: 2 });
  assert.equal(r.total, 15);
  assert.equal(r.exact, 4);
});

test('GP: ítems sin resultado quedan pendientes y no suman', () => {
  const r = scoreGp({ pole: 'a', winner: 'a', podium: ['a', 'b', 'c'], sc: false, saved: '' }, { pole: 'a', podium: null, safetyCar: null });
  assert.equal(r.total, 3);
  assert.equal(r.pending.race, true);
  assert.equal(r.pending.safetyCar, true);
});

test('GP: idempotente (mismo input, mismo puntaje)', () => {
  const p = { winner: 'a', podium: ['a', 'b', 'c'], saved: '' }, o = { podium: ['a', 'b', 'c'] };
  assert.deepEqual(scoreGp(p, o), scoreGp(p, o));
});

test('ranking: desempata por exactos y después por mejor GP', () => {
  const r = rankRows([
    { name: 'ana', total: 10, exact: 2, best: 5 },
    { name: 'beto', total: 10, exact: 3, best: 4 },
    { name: 'caro', total: 10, exact: 3, best: 6 },
    { name: 'dani', total: 12, exact: 0, best: 1 },
  ]);
  assert.deepEqual(r.map((x) => x.name), ['dani', 'caro', 'beto', 'ana']);
});

test('racha más larga', () => {
  assert.equal(longestStreak([3, 0, 5, 2, 1, 0, 4]), 3);
  assert.equal(longestStreak([]), 0);
});
