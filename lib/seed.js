// Grilla 2027 confirmada por F1 (formula1.com, noviembre 2026).
// Es PROVISIONAL: se usa solo hasta que Jolpica publique los inscriptos 2027; después manda la API.
// Los códigos de tres letras son provisionales hasta la publicación oficial.

/** @type {{name:string, code:string, team:string}[]} */
export const SEED_DRIVERS = [
  { name: 'Kimi Antonelli', code: 'ANT', team: 'mercedes' },
  { name: 'George Russell', code: 'RUS', team: 'mercedes' },
  { name: 'Charles Leclerc', code: 'LEC', team: 'ferrari' },
  { name: 'Lewis Hamilton', code: 'HAM', team: 'ferrari' },
  { name: 'Max Verstappen', code: 'VER', team: 'red_bull' },
  { name: 'Isack Hadjar', code: 'HAD', team: 'red_bull' },
  { name: 'Lando Norris', code: 'NOR', team: 'mclaren' },
  { name: 'Oscar Piastri', code: 'PIA', team: 'mclaren' },
  { name: 'Liam Lawson', code: 'LAW', team: 'rb' },
  { name: 'Arvid Lindblad', code: 'LIN', team: 'rb' },
  { name: 'Pierre Gasly', code: 'GAS', team: 'alpine' },
  { name: 'Franco Colapinto', code: 'COL', team: 'alpine' },
  { name: 'Oliver Bearman', code: 'BEA', team: 'haas' },
  { name: 'Rafael Câmara', code: 'CAM', team: 'haas' },
  { name: 'Nico Hülkenberg', code: 'HUL', team: 'audi' },
  { name: 'Gabriel Bortoleto', code: 'BOR', team: 'audi' },
  { name: 'Carlos Sainz', code: 'SAI', team: 'williams' },
  { name: 'Alexander Albon', code: 'ALB', team: 'williams' },
  { name: 'Fernando Alonso', code: 'ALO', team: 'aston_martin' },
  { name: 'Lance Stroll', code: 'STR', team: 'aston_martin' },
  { name: 'Sergio Pérez', code: 'PER', team: 'cadillac' },
  { name: 'Valtteri Bottas', code: 'BOT', team: 'cadillac' },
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
