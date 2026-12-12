import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  remainingMax, canFinishAhead, standingsStatus, calculate, earliestClinch, earliestElimination, cmpCountback, maxPer,
} from '../../lib/championship.js';

/** @param {string} key @param {number} pts @param {number[]} [cb] */
const c = (key, pts, cb = [0]) => ({ key, name: key, pts, wins: cb[0] ?? 0, countback: cb });
/** @param {{round:number, race:boolean, sprint:boolean}[]} events */
const remOf = (events) => ({ events, racesLeft: events.filter((e) => e.race).length, sprintsLeft: events.filter((e) => e.sprint).length });

test('máximos por sesión: piloto 25/8, equipo 43/15', () => {
  assert.deepEqual(maxPer('driver'), { race: 25, sprint: 8 });
  assert.deepEqual(maxPer('team'), { race: 43, sprint: 15 });
});

test('temporada completa: 24 carreras y 10 sprints = 680 pts para un piloto', () => {
  const events = Array.from({ length: 24 }, (_, i) => ({ round: i + 1, race: true, sprint: i < 10 }));
  assert.equal(remainingMax(remOf(events), 'driver'), 680);
  assert.equal(remainingMax(remOf(events), 'team'), 24 * 43 + 10 * 15);
});

test('eliminado cuando su máximo no llega al líder', () => {
  const rem = remOf([{ round: 24, race: true, sprint: false }]);
  const st = standingsStatus([c('a', 300), c('b', 274), c('c', 276)], rem, 'driver');
  assert.equal(st.find((x) => x.key === 'b')?.alive, false); // 274+25 = 299 < 300
  assert.equal(st.find((x) => x.key === 'c')?.alive, true); // 276+25 = 301 > 300
});

test('empate exacto en puntos: decide el desempate por victorias', () => {
  const rem = remOf([{ round: 24, race: true, sprint: false }]);
  // b llega a 300 ganando la última; tendría 3+1 = 4 victorias vs. 5 de a -> eliminado
  assert.equal(canFinishAhead(c('b', 275, [3]), c('a', 300, [5]), rem, 'driver'), false);
  // con 5 victorias, ganando llega a 6 > 5 -> sigue con chances
  assert.equal(canFinishAhead(c('b', 275, [5]), c('a', 300, [5]), rem, 'driver'), true);
  // igual victorias después de ganar: decide 2.º puestos
  assert.equal(canFinishAhead(c('b', 275, [4, 2]), c('a', 300, [5, 3]), rem, 'driver'), false);
  assert.equal(canFinishAhead(c('b', 275, [4, 4]), c('a', 300, [5, 3]), rem, 'driver'), true);
});

test('título asegurado: nadie lo alcanza ni le gana el desempate', () => {
  const rem = remOf([{ round: 24, race: true, sprint: true }]); // 33 en juego
  const st = standingsStatus([c('a', 400, [10]), c('b', 367, [3])], rem, 'driver');
  assert.equal(st[0].clinched, true); // 367+33 = 400 empata pero 3+1 victorias < 10
  const st2 = standingsStatus([c('a', 400, [3]), c('b', 367, [3])], rem, 'driver');
  assert.equal(st2[0].clinched, false); // b llegaría a 400 con 4 victorias > 3
});

test('última fecha con sprint: el sprint suma al máximo', () => {
  const rem = remOf([{ round: 24, race: true, sprint: true }]);
  const st = standingsStatus([c('a', 300), c('b', 270)], rem, 'driver');
  assert.equal(st[1].alive, true); // 270+33 = 303
  assert.equal(st[1].max, 303);
});

test('fin de semana a medias: sprint corrido, carrera pendiente', () => {
  const rem = remOf([{ round: 24, race: true, sprint: false }]);
  const st = standingsStatus([c('a', 300), c('b', 270)], rem, 'driver');
  assert.equal(st[1].alive, false); // solo quedan 25
});

test('calculadora: líder, umbral del próximo evento y definición más temprana', () => {
  const rem = remOf([
    { round: 22, race: true, sprint: false },
    { round: 23, race: true, sprint: true },
    { round: 24, race: true, sprint: true },
  ]); // 25 + 33 + 33 = 91
  const list = [c('a', 350, [6]), c('b', 300, [4]), c('x', 200, [1])];
  const r = calculate('a', list, rem, 'driver');
  assert.equal(r.remaining, 91);
  assert.equal(r.isLeader, true);
  // después de la fecha 22 quedan 66: para asegurar necesita ventaja > 66, hoy tiene 50 -> le tiene que sacar 17
  assert.equal(r.clinchNextNeed, 17);
  assert.equal(earliestClinch(r.me, list, rem, 'driver'), 22);
  const b = calculate('b', list, rem, 'driver');
  assert.equal(b.me.alive, true);
  assert.equal(b.maxDeficitAfterNext, 66);
  assert.equal(b.rivals.find((x) => x.key === 'a')?.toRecover, 51);
  assert.equal(b.rivals.find((x) => x.key === 'a')?.rivalCap, 300 + 91 - 350 - 1);
  assert.equal(earliestElimination(b.me, list, rem, 'driver'), 22); // a gana 25 -> 375 vs 300+66 = 366
  const x = calculate('x', list, rem, 'driver');
  assert.equal(x.me.alive, false);
});

test('constructores usan 1-2 como máximo', () => {
  const rem = remOf([{ round: 24, race: true, sprint: true }]); // 58
  const st = standingsStatus([c('t1', 600), c('t2', 545), c('t3', 541)], rem, 'team');
  assert.equal(st.find((x) => x.key === 't2')?.alive, true); // 545+58 = 603
  assert.equal(st.find((x) => x.key === 't3')?.alive, false); // 541+58 = 599
});

test('cmpCountback compara posición por posición', () => {
  assert.ok(cmpCountback([2, 1], [2, 0]) > 0);
  assert.equal(cmpCountback([1, 0, 0], [1]), 0);
});

test('antes de arrancar: todos con chances y nadie campeón', () => {
  const events = Array.from({ length: 24 }, (_, i) => ({ round: i + 1, race: true, sprint: i < 10 }));
  const st = standingsStatus([c('a', 0), c('b', 0), c('c', 0)], remOf(events), 'driver');
  assert.ok(st.every((x) => x.alive && !x.clinched));
});

test('temporada terminada: el primero es campeón aunque empaten en puntos si gana el desempate', () => {
  const st = standingsStatus([c('a', 400, [8]), c('b', 400, [7])], remOf([]), 'driver');
  assert.equal(st[0].key, 'a');
  assert.equal(st[0].clinched, true);
  assert.equal(st[1].alive, false);
});
