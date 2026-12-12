import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOCAL_CALENDAR, mergeSchedule, sessionStatus, seasonLock, gpDeadlines, currentEvent, isClosed } from '../../lib/calendar.js';
import { checkOrder, checkGpPrediction, checkUsername, checkPin } from '../../lib/validate.js';
import { teamKey, driverKey } from '../../lib/util.js';

test('calendario: 24 fechas, 10 sprints, sesiones en orden cronológico', () => {
  assert.equal(LOCAL_CALENDAR.length, 24);
  assert.equal(LOCAL_CALENDAR.filter((e) => e.sprint).length, 10);
  for (const ev of LOCAL_CALENDAR) {
    const t = ev.sessions.map((s) => Date.parse(String(s.start)));
    assert.deepEqual(t, [...t].sort((a, b) => a - b), `fecha ${ev.round}`);
    assert.equal(ev.sessions.some((s) => s.type === 'sq'), ev.sprint);
  }
});

test('horarios clave en Uruguay (UTC-3)', () => {
  const f = new Intl.DateTimeFormat('es-UY', { timeZone: 'America/Montevideo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const race = (/** @type {number} */ r) => f.format(new Date(String(LOCAL_CALENDAR[r - 1].sessions.at(-1)?.start)));
  assert.match(race(1), /dom.*12:00/); // Bahréin 18:00 local
  assert.match(race(3), /dom.*02:00/); // Australia, termina el horario de verano esa madrugada
  assert.match(race(22), /dom.*01:00/); // Las Vegas, sábado 20:00 local
});

test('cierre de temporada = Libres 1 de la fecha 1', () => {
  assert.equal(new Date(seasonLock(LOCAL_CALENDAR)).toISOString(), '2027-03-12T11:30:00.000Z');
  const moved = LOCAL_CALENDAR.map((e) => e.round === 1 ? { ...e, sessions: e.sessions.map((s) => ({ ...s, start: '2027-03-26T10:00:00Z' })) } : e);
  assert.equal(new Date(seasonLock(moved)).toISOString(), '2027-03-19T13:30:00.000Z'); // gana Arabia
});

test('cierres de GP y horario a confirmar', () => {
  const d = gpDeadlines(LOCAL_CALENDAR[0]);
  assert.equal(new Date(Number(d.pole)).toISOString(), '2027-03-13T16:00:00.000Z');
  assert.equal(isClosed(null, Date.now()), false);
  assert.equal(sessionStatus({ type: 'race', start: null }, 0), 'tbc');
});

test('estados de sesión', () => {
  const s = { type: /** @type {const} */ ('race'), start: '2027-03-14T15:00:00Z' };
  const t = Date.parse(s.start);
  assert.equal(sessionStatus(s, t - 1), 'upcoming');
  assert.equal(sessionStatus(s, t + 60_000), 'live');
  assert.equal(sessionStatus(s, t + 3 * 3600_000), 'done');
  assert.equal(currentEvent(LOCAL_CALENDAR, Date.parse('2027-03-15T00:00:00Z'))?.round, 2);
});

test('merge: la API gana y se informan diferencias', () => {
  const api = [{ ...LOCAL_CALENDAR[0], name: 'Bahrain Grand Prix', sessions: LOCAL_CALENDAR[0].sessions.map((s) => s.type === 'race' ? { ...s, start: '2027-03-14T16:00:00Z' } : s) }];
  const { calendar, diffs } = mergeSchedule(api);
  assert.equal(calendar[0].name, 'Gran Premio de Bahréin');
  assert.equal(calendar[0].sessions.at(-1)?.start, '2027-03-14T16:00:00Z');
  assert.equal(diffs.length, 1);
});

test('validaciones', () => {
  assert.equal(checkOrder(['a', 'b'], ['b', 'a']), null);
  assert.ok(checkOrder(['a', 'a'], ['a', 'b']));
  assert.ok(checkOrder(['a'], ['a', 'b']));
  assert.ok(checkOrder(['a', 'z'], ['a', 'b']));
  assert.equal(checkGpPrediction({ winner: 'a', podium: ['a', 'b', 'c'], sc: true }, ['a', 'b', 'c']), null);
  assert.ok(checkGpPrediction({ winner: 'b', podium: ['a', 'b', 'c'] }, ['a', 'b', 'c']));
  assert.ok(checkGpPrediction({ podium: ['a', 'a', 'c'] }, ['a', 'b', 'c']));
  assert.equal(checkUsername('Tati_99'), null);
  assert.ok(checkUsername('a'));
  assert.equal(checkUsername('lu'), null);
  assert.ok(checkPin('12a4'));
});

test('claves de equipo y piloto desde nombres de la API', () => {
  assert.equal(teamKey('rb', 'RB F1 Team'), 'rb');
  assert.equal(teamKey('sauber', 'Kick Sauber'), 'audi');
  assert.equal(teamKey('red_bull', 'Red Bull'), 'red_bull');
  assert.equal(teamKey('aston_martin', 'Aston Martin'), 'aston_martin');
  assert.equal(driverKey('Hülkenberg'), 'hulkenberg');
});
