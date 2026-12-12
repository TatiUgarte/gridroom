// PIN con scrypt + sal por usuario, y sesiones firmadas con HMAC (sin estado en el servidor).
import { scryptSync, randomBytes, timingSafeEqual, createHmac } from 'node:crypto';
import { HttpError } from './http.js';

const DAYS = 180;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.STORE === 'fs') return 'dev-secret-dev-secret-dev-secret!';
  throw new Error('Falta SESSION_SECRET (mínimo 32 caracteres).');
}

/** @param {string} pin */
export function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: scryptSync(pin, salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex') };
}

/** @param {string} pin @param {string} salt @param {string} hash */
export function verifyPin(pin, salt, hash) {
  const a = scryptSync(pin, salt, 32, { N: 16384, r: 8, p: 1 });
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** @param {string} a @param {string} b */
export function safeEqual(a, b) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** @param {string} data */
const sign = (data) => createHmac('sha256', secret()).update(data).digest('base64url');

/** @param {string} username */
export function issueToken(username) {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Date.now() + DAYS * 864e5 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

/** Usuario del token Bearer, o null. @param {import('./http.js').Req} req */
export function tokenUser(req) {
  const h = req.headers.authorization ?? '';
  const m = /^Bearer\s+([\w-]+)\.([\w-]+)$/.exec(h);
  if (!m) return null;
  if (!safeEqual(sign(m[1]), m[2])) return null;
  try {
    const p = JSON.parse(Buffer.from(m[1], 'base64url').toString());
    return typeof p.u === 'string' && p.exp > Date.now() ? p.u : null;
  } catch { return null; }
}

/** @param {import('./http.js').Req} req @param {import('./store.js').Db} db */
export function requireUser(req, db) {
  const u = tokenUser(req);
  if (!u || !db.users[u]) throw new HttpError(401, 'Tenés que entrar con tu usuario y PIN.');
  return db.users[u];
}
