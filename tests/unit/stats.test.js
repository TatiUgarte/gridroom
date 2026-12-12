import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildModel, SEED_NUMBERS } from '../../lib/model.js';
import { pointsSeries, driverStats, headToHead, niceScale, finished } from '../../lib/stats.js';

const mid = buildModel(JSON.parse(readFileSync(new URL('../fixtures/midseason.json', import.meta.url), 'utf8')));
const pre = buildModel(JSON.parse(readFileSync(new URL('../fixtures/preseason.json', import.meta.url), 'utf8')));

test('números 2027: Antonelli sigue con el 12 y nadie lleva el 1', () => {
  assert.equal(SEED_NUMBERS.antonelli, 12);
  assert.equal(Object.keys(SEED_NUMBERS).length, 22);
  assert.ok(!Object.values(SEED_NUMBERS).includes(1));
  assert.equal(new Set(Object.values(SEED_NUMBERS)).size, 22);
  assert.equal(pre.drivers.find((d) => d.key === 'leclerc')?.number, 16);
});

test('la evolución termina en los puntos sumados de carreras y sprints', () => {
  for (const d of mid.drivers.slice(0, 5)) {
    const s = pointsSeries(mid, d.key);
    let sum = 0;
    for (const src of [mid.races, mid.sprints]) for (const r of src.values()) sum += r.rows.find((x) => x.key === d.key)?.pts ?? 0;
    assert.equal(s.at(-1)?.total, sum);
    assert.ok(s.every((p, i) => i === 0 || p.total >= s[i - 1].total));
  }
});

test('estadísticas y duelo son coherentes', () => {
  const [a, b] = mid.drivers;
  const sa = driverStats(mid, a.key);
  assert.ok(sa.avg !== null && sa.avg >= 1 && sa.avg <= 22);
  assert.ok(sa.wins <= sa.podiums && sa.podiums <= sa.top10 && sa.top10 <= sa.starts);
  const h = headToHead(mid, a.key, b.key);
  const both = [...mid.races.values()].filter((r) => r.rows.some((x) => x.key === a.key) && r.rows.some((x) => x.key === b.key)).length;
  assert.equal(h.race[0] + h.race[1], both);
  assert.deepEqual(driverStats(pre, pre.drivers[0].key), { pos: 1, pts: 0, wins: 0, podiums: 0, poles: 0, top10: 0, sprintWins: 0, dnf: 0, best: null, starts: 0, avg: null });
  assert.deepEqual(pointsSeries(pre, a.key), []);
});

test('abandonos y escala del eje', () => {
  assert.ok(finished('Finished') && finished('+1 Lap') && finished('+3 Laps') && !finished('Retired') && !finished('Disqualified'));
  assert.deepEqual(niceScale(250), { step: 50, top: 250 });
  assert.deepEqual(niceScale(0), { step: 5, top: 5 });
  assert.equal(niceScale(437).top % niceScale(437).step, 0);
});
