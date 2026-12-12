// Grilla 2027 confirmada por F1 (formula1.com, noviembre 2026).
// Es PROVISIONAL: se usa solo hasta que Jolpica publique los inscriptos 2027; después manda la API.
// Los códigos de tres letras son provisionales hasta la publicación oficial.

// Números de auto 2027: Antonelli (campeón 2026) se queda con el 12, así que nadie usa el 1.
// Norris (4) y Verstappen (3) son los esperados; los manda la API cuando se corra.
/** @type {{name:string, code:string, team:string, number:number}[]} */
export const SEED_DRIVERS = [
  { name: 'Kimi Antonelli', code: 'ANT', team: 'mercedes', number: 12 },
  { name: 'George Russell', code: 'RUS', team: 'mercedes', number: 63 },
  { name: 'Charles Leclerc', code: 'LEC', team: 'ferrari', number: 16 },
  { name: 'Lewis Hamilton', code: 'HAM', team: 'ferrari', number: 44 },
  { name: 'Max Verstappen', code: 'VER', team: 'red_bull', number: 3 },
  { name: 'Isack Hadjar', code: 'HAD', team: 'red_bull', number: 6 },
  { name: 'Lando Norris', code: 'NOR', team: 'mclaren', number: 4 },
  { name: 'Oscar Piastri', code: 'PIA', team: 'mclaren', number: 81 },
  { name: 'Liam Lawson', code: 'LAW', team: 'rb', number: 30 },
  { name: 'Arvid Lindblad', code: 'LIN', team: 'rb', number: 41 },
  { name: 'Pierre Gasly', code: 'GAS', team: 'alpine', number: 10 },
  { name: 'Franco Colapinto', code: 'COL', team: 'alpine', number: 43 },
  { name: 'Oliver Bearman', code: 'BEA', team: 'haas', number: 87 },
  { name: 'Rafael Câmara', code: 'CAM', team: 'haas', number: 50 },
  { name: 'Nico Hülkenberg', code: 'HUL', team: 'audi', number: 27 },
  { name: 'Gabriel Bortoleto', code: 'BOR', team: 'audi', number: 5 },
  { name: 'Carlos Sainz', code: 'SAI', team: 'williams', number: 55 },
  { name: 'Alexander Albon', code: 'ALB', team: 'williams', number: 23 },
  { name: 'Fernando Alonso', code: 'ALO', team: 'aston_martin', number: 14 },
  { name: 'Lance Stroll', code: 'STR', team: 'aston_martin', number: 18 },
  { name: 'Sergio Pérez', code: 'PER', team: 'cadillac', number: 11 },
  { name: 'Valtteri Bottas', code: 'BOT', team: 'cadillac', number: 77 },
];

/** Equipos: clave estable, nombre y color de identificación (no son logos). */
export const TEAMS = [
  { key: 'mercedes', name: 'Mercedes', color: '#27F4D2' },
  { key: 'ferrari', name: 'Ferrari', color: '#E8002D' },
  { key: 'red_bull', name: 'Red Bull', color: '#3671C6' },
  { key: 'mclaren', name: 'McLaren', color: '#FF8000' },
  { key: 'rb', name: 'Racing Bulls', color: '#6692FF' },
  { key: 'alpine', name: 'Alpine', color: '#FF87BC' },
  { key: 'haas', name: 'Haas', color: '#B6BABD' },
  { key: 'audi', name: 'Audi', color: '#C4002B' },
  { key: 'williams', name: 'Williams', color: '#1868DB' },
  { key: 'aston_martin', name: 'Aston Martin', color: '#229971' },
  { key: 'cadillac', name: 'Cadillac', color: '#909090' },
];
