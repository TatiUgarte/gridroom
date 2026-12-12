// Tipos compartidos (JSDoc). Se verifican con `tsc --checkJs --strict`.
export {};

/** @typedef {'fp1'|'fp2'|'fp3'|'sq'|'sprint'|'quali'|'race'} SessionType */
/** @typedef {{type: SessionType, start: string|null}} Session  start en ISO UTC o null = a confirmar */
/** @typedef {{round:number, name:string, short:string, country:string, circuit:string, sprint:boolean, sessions:Session[]}} CalendarEvent */

/** @typedef {{key:string, name:string, family:string, code:string, team:string, number?:number|null, provisional?:boolean}} Entrant */
/** @typedef {{key:string, name:string}} Team */

/** @typedef {{key:string, name:string, code:string, team:string, number?:number|null, pos:number, pts:number, status?:string}} ResultRow */
/** @typedef {{round:number, date:string, rows:ResultRow[]}} SessionResult */

/**
 * Lo que devuelve /api/f1, normalizado.
 * @typedef {{
 *   updated:string, stale:boolean, source:string,
 *   schedule: CalendarEvent[],
 *   entrants: Entrant[], teams: Team[], provisionalGrid:boolean,
 *   races: SessionResult[], sprints: SessionResult[], qualifying: SessionResult[],
 *   driverStandings: {key:string, pts:number, wins:number, pos:number}[],
 *   teamStandings: {key:string, pts:number, wins:number, pos:number}[]
 * }} F1Data
 */

/** @typedef {{key:string, name:string, pts:number, wins:number, countback:number[], team?:string, code?:string, number?:number|null}} Competitor */

/**
 * Estado de lo que queda por correr.
 * @typedef {{racesLeft:number, sprintsLeft:number, events:{round:number, race:boolean, sprint:boolean}[]}} Remaining
 */

/** @typedef {{drivers:string[], teams:string[], saved:string}} SeasonPrediction */
/** @typedef {{pole?:string, winner?:string, podium?:string[], sc?:boolean, saved:string}} GpPrediction */
