// Utilidades sin dependencias, compartidas por navegador y servidor.
import { TEAMS } from './seed.js';

/** Normaliza un texto a minúsculas ASCII sin espacios: "Hülkenberg" -> "hulkenberg". */
export function norm(/** @type {unknown} */ s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Clave estable de piloto = apellido normalizado (compatible con los pronósticos ya guardados). */
export function driverKey(/** @type {string} */ family) {
  return norm(family);
}

/** Apellido a partir del nombre completo. */
export function familyOf(/** @type {string} */ name) {
  return name.split(' ').slice(1).join(' ') || name;
}

/**
 * Lleva el id/nombre de constructor de la API a nuestra clave de equipo.
 * @param {string} id @param {string} [name]
 */
export function teamKey(id, name = '') {
  const s = norm(`${id} ${name}`);
  if (s.includes('sauber') || s.includes('audi')) return 'audi';
  if (s.includes('racingbull') || s.includes('vcarb') || s.includes('alphatauri') || norm(id) === 'rb') return 'rb';
  if (s.includes('redbull')) return 'red_bull';
  if (s.includes('astonmartin')) return 'aston_martin';
  for (const t of TEAMS) if (s.includes(norm(t.key))) return t.key;
  return norm(id) || norm(name);
}

/** @param {string} key */
export function teamInfo(key) {
  return TEAMS.find((t) => t.key === key) ?? { key, name: key, color: '#7A8494' };
}

/** Escapa texto para insertarlo en HTML. */
export function esc(/** @type {unknown} */ s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

/** Iniciales para avatar. */
export function initials(/** @type {string} */ name) {
  const p = name.split(' ').filter(Boolean);
  return ((p[0]?.[0] ?? '') + (p[p.length - 1]?.[0] ?? '')).toUpperCase();
}
