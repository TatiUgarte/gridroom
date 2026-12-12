// Validaciones compartidas (el servidor las aplica siempre; el navegador solo para avisar antes).

export const USERNAME_RE = /^[a-z0-9._-]{2,20}$/;

/** @param {unknown} v */
export function cleanUsername(v) {
  return String(v ?? '').trim().toLowerCase();
}

/** @param {unknown} v @returns {string|null} error */
export function checkUsername(v) {
  return USERNAME_RE.test(cleanUsername(v)) ? null : 'El usuario tiene que tener entre 2 y 20 caracteres: letras, números, punto, guion o guion bajo.';
}

/** @param {unknown} v */
export function checkPin(v) {
  return /^\d{4}$/.test(String(v ?? '')) ? null : 'El PIN tiene que ser de 4 números.';
}

/**
 * Lista ordenada completa: mismos elementos que `allowed`, sin repetidos ni faltantes.
 * @param {unknown} list @param {string[]} allowed
 */
export function checkOrder(list, allowed) {
  if (!Array.isArray(list)) return 'Formato inválido.';
  if (list.length !== allowed.length) return `Tienen que ser ${allowed.length}.`;
  if (new Set(list).size !== list.length) return 'Hay elementos repetidos.';
  const set = new Set(allowed);
  if (!list.every((x) => typeof x === 'string' && set.has(x))) return 'Hay elementos que no corresponden.';
  return null;
}

/**
 * Pronóstico de GP: todo opcional, pero lo que venga tiene que ser válido.
 * @param {any} p @param {string[]} drivers
 */
export function checkGpPrediction(p, drivers) {
  if (!p || typeof p !== 'object') return 'Formato inválido.';
  const ok = (/** @type {unknown} */ k) => typeof k === 'string' && drivers.includes(k);
  if (p.pole != null && !ok(p.pole)) return 'Pole inválida.';
  if (p.winner != null && !ok(p.winner)) return 'Ganador inválido.';
  if (p.podium != null) {
    if (!Array.isArray(p.podium) || p.podium.length !== 3 || !p.podium.every(ok)) return 'El podio tiene que tener 3 pilotos.';
    if (new Set(p.podium).size !== 3) return 'El podio tiene pilotos repetidos.';
    if (p.winner != null && p.podium[0] !== p.winner) return 'El ganador tiene que ser el 1.º del podio.';
  }
  if (p.sc != null && typeof p.sc !== 'boolean') return 'Safety Car inválido.';
  return null;
}

/** @param {unknown} v */
export function checkLeagueName(v) {
  const s = String(v ?? '').trim();
  return s.length >= 2 && s.length <= 40 ? null : 'El nombre de la liga tiene que tener entre 2 y 40 caracteres.';
}
