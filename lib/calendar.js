// Calendario: unión de la API con el calendario local, estados de sesión y cierres de pronósticos.
import { CALENDAR_2027 } from './calendar-data.js';
import { SESSION_MINUTES } from './config.js';

/** @typedef {import('./types.js').CalendarEvent} CalendarEvent */
/** @typedef {import('./types.js').Session} Session */
/** @typedef {import('./types.js').SessionType} SessionType */

export const LOCAL_CALENDAR = CALENDAR_2027;

/**
 * Une el calendario de la API (si existe) con el local. Gana la API cuando trae el dato;
 * el local completa nombres en español y país. Devuelve también las diferencias detectadas.
 * @param {CalendarEvent[]} apiSchedule
 * @returns {{calendar: CalendarEvent[], diffs: string[]}}
 */
export function mergeSchedule(apiSchedule) {
  /** @type {string[]} */
  const diffs = [];
  if (!apiSchedule.length) return { calendar: LOCAL_CALENDAR, diffs };
  const calendar = apiSchedule.map((a) => {
    const local = LOCAL_CALENDAR.find((l) => l.round === a.round);
    if (!local) {
      diffs.push(`Fecha ${a.round} (${a.name}) no está en el calendario local`);
      return a;
    }
    /** @type {Session[]} */
    const sessions = a.sessions.map((s) => {
      const ls = local.sessions.find((x) => x.type === s.type);
      if (ls && s.start && ls.start && ls.start !== s.start) diffs.push(`Fecha ${a.round} ${s.type}: API ${s.start} / local ${ls.start}`);
      return { type: s.type, start: s.start ?? ls?.start ?? null };
    });
    if (a.sprint !== local.sprint) diffs.push(`Fecha ${a.round}: formato sprint distinto`);
    const sameVenue = a.circuit === local.circuit || a.country === local.country;
    return {
      ...a,
      name: sameVenue ? local.name : a.name,
      short: sameVenue ? local.short : a.short,
      country: sameVenue ? local.country : a.country,
      circuit: sameVenue ? local.circuit : a.circuit,
      sessions,
    };
  });
  return { calendar, diffs };
}

/** @param {CalendarEvent} ev @param {SessionType} type */
export function sessionStart(ev, type) {
  const s = ev.sessions.find((x) => x.type === type);
  return s?.start ? Date.parse(s.start) : null;
}

/** Inicio de la carrera (o null si a confirmar). @param {CalendarEvent} ev */
export const raceStart = (ev) => sessionStart(ev, 'race');

/** @param {CalendarEvent} ev */
export function firstSessionStart(ev) {
  const t = ev.sessions.map((s) => (s.start ? Date.parse(s.start) : Infinity));
  const m = Math.min(...t);
  return Number.isFinite(m) ? m : null;
}

/**
 * @param {Session} s @param {number} now
 * @returns {'tbc'|'upcoming'|'live'|'done'}
 */
export function sessionStatus(s, now) {
  if (!s.start) return 'tbc';
  const start = Date.parse(s.start);
  const end = start + SESSION_MINUTES[s.type] * 60_000;
  if (now < start) return 'upcoming';
  if (now < end) return 'live';
  return 'done';
}

/** Próximo evento: el primero cuya carrera no terminó hace más de 3 h. @param {CalendarEvent[]} cal @param {number} now */
export function currentEvent(cal, now) {
  return cal.find((ev) => {
    const r = raceStart(ev);
    return r === null || now < r + 3 * 3600_000;
  }) ?? null;
}

/** Próxima sesión (o la que está en curso) en todo el calendario. @param {CalendarEvent[]} cal @param {number} now */
export function nextSession(cal, now) {
  for (const ev of cal) {
    for (const s of ev.sessions) {
      const st = sessionStatus(s, now);
      if (st === 'upcoming' || st === 'live') return { event: ev, session: s, status: st };
    }
  }
  return null;
}

/** ¿Hay una sesión en curso o terminada hace menos de 3 h? (para refrescar más seguido) @param {CalendarEvent[]} cal @param {number} now */
export function isLiveWindow(cal, now) {
  return cal.some((ev) => ev.sessions.some((s) => {
    if (!s.start) return false;
    const st = Date.parse(s.start);
    return now >= st - 10 * 60_000 && now <= st + (SESSION_MINUTES[s.type] + 180) * 60_000;
  }));
}

/** Cierre del pronóstico de temporada: la primera sesión de la temporada (Libres 1 de la fecha 1). @param {CalendarEvent[]} cal */
export function seasonLock(cal) {
  const starts = cal.map(firstSessionStart).filter((t) => t !== null);
  return starts.length ? Math.min(...starts) : Date.parse('2027-03-12T11:30:00Z');
}

/**
 * Cierres de los pronósticos de un GP: la pole cierra al empezar la clasificación;
 * ganador, podio y safety car al empezar la carrera. null = horario a confirmar (abierto).
 * @param {CalendarEvent} ev
 */
export function gpDeadlines(ev) {
  return { pole: sessionStart(ev, 'quali'), race: raceStart(ev) };
}

/** @param {number|null} deadline @param {number} now */
export const isClosed = (deadline, now) => deadline !== null && now >= deadline;
