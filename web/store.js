// Estado de la app y cliente de la API.
import { buildModel } from '../lib/model.js';

export const S = {
  /** @type {import('../lib/types.js').F1Data|null} */ data: null,
  /** @type {ReturnType<typeof buildModel>|null} */ model: null,
  /** @type {null|{username:string, leagues:{id:string,name:string,members:number,admin:boolean}[], season:any, gp:Record<string,any>}} */ me: null,
  /** @type {string|null} */ token: null,
  offset: 0,
  /** @type {string|null} */ dataError: null,
};

try { S.token = localStorage.getItem('gr.token'); } catch { /* sin storage */ }

/** Hora "oficial": la del servidor (corrige relojes desajustados del celular). */
export const now = () => Date.now() + S.offset;

/**
 * @param {string} path
 * @param {{method?:string, body?:unknown}} [opt]
 * @returns {Promise<any>}
 */
export async function api(path, opt = {}) {
  /** @type {Record<string,string>} */
  const headers = { 'content-type': 'application/json' };
  if (S.token) headers.authorization = `Bearer ${S.token}`;
  let r;
  try {
    r = await fetch(path, { method: opt.method ?? 'GET', headers, body: opt.body === undefined ? undefined : JSON.stringify(opt.body) });
  } catch {
    throw new Error('Sin conexión. Revisá internet y probá de nuevo.');
  }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && S.token) setToken(null);
  if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
  return j;
}

/** @param {string|null} t */
export function setToken(t) {
  S.token = t;
  if (!t) S.me = null;
  try { t ? localStorage.setItem('gr.token', t) : localStorage.removeItem('gr.token'); } catch { /* nada */ }
  document.dispatchEvent(new Event('gr:auth'));
}

/** Datos de temporada: muestra al instante la última copia y la actualiza. */
export async function loadSeason() {
  try {
    const cached = localStorage.getItem('gr.f1');
    if (cached && !S.data) setData(JSON.parse(cached));
  } catch { /* nada */ }
  try {
    const d = await api('/api/f1');
    setData(d);
    S.dataError = d.stale ? 'La fuente de resultados no responde: mostramos los últimos datos guardados.' : null;
    try { localStorage.setItem('gr.f1', JSON.stringify(d)); } catch { /* lleno */ }
  } catch (e) {
    S.dataError = S.data ? 'No pudimos actualizar los resultados. Mostramos los últimos guardados.' : /** @type {Error} */ (e).message;
  }
}

/** @param {any} d */
function setData(d) { S.data = d; S.model = buildModel(d); }

export async function loadMe() {
  if (!S.token) { S.me = null; return; }
  try {
    const m = await api('/api/me');
    S.me = m;
    S.offset = m.serverNow - Date.now();
  } catch { S.me = null; }
}
