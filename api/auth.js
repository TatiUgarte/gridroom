// POST /api/auth — {action: 'register'|'login', username, pin}
import { handle, send, allow, body, HttpError, rateLimit, clientIp } from './_lib/http.js';
import { update, legacyPinHash, NO_CHANGE } from './_lib/store.js';
import { hashPin, verifyPin, issueToken, safeEqual } from './_lib/session.js';
import { checkUsername, checkPin, cleanUsername } from '../lib/validate.js';

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;

export default handle(async (req, res) => {
  allow(req, ['POST']);
  rateLimit(`auth:${clientIp(req)}`, 10, 60_000);
  const b = body(req);
  const username = cleanUsername(b.username), pin = String(b.pin ?? '');
  const err = checkUsername(username) ?? checkPin(pin);
  if (err) throw new HttpError(400, err);

  let ok = false;
  await update((db) => {
    ok = false;
    const u = db.users[username];
    const t = Date.now();
    if (b.action === 'register') {
      if (u) throw new HttpError(409, 'Ese usuario ya existe. Si es tuyo, entrá con tu PIN.');
      db.users[username] = { username, ...hashPin(pin), created: new Date(t).toISOString(), failed: 0, lockedUntil: 0, leagues: [] };
      ok = true;
      return true;
    }
    if (b.action !== 'login') throw new HttpError(400, 'Acción inválida.');
    if (!u) throw new HttpError(404, 'No existe ese usuario. Creá una cuenta.');
    if (u.lockedUntil > t) throw new HttpError(429, `Demasiados intentos. Probá de nuevo en ${Math.ceil((u.lockedUntil - t) / 60_000)} min.`);
    let changed = false;
    if (u.salt && u.hash) ok = verifyPin(pin, u.salt, u.hash);
    else if (u.legacyHash && safeEqual(legacyPinHash(username, pin), u.legacyHash)) {
      // Cuenta del sistema anterior: se pasa a scrypt.
      Object.assign(u, hashPin(pin));
      delete u.legacyHash;
      ok = true; changed = true;
    }
    if (!ok) {
      u.failed += 1;
      if (u.failed >= MAX_FAILS) { u.lockedUntil = t + LOCK_MS; u.failed = 0; }
      return true;
    }
    if (u.failed || u.lockedUntil) { u.failed = 0; u.lockedUntil = 0; changed = true; }
    return changed ? true : NO_CHANGE;
  });
  if (!ok) throw new HttpError(401, 'PIN incorrecto.');
  send(res, 200, { token: issueToken(username), username });
});
