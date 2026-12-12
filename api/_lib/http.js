// Utilidades HTTP para las funciones de Vercel (req/res estilo Node).

export class HttpError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) { super(message); this.status = status; }
}

/** @typedef {import('node:http').IncomingMessage & {body?: unknown, query?: Record<string, string|string[]>}} Req */
/** @typedef {import('node:http').ServerResponse} Res */

/** @param {Res} res @param {number} status @param {unknown} body @param {string} [cache] */
export function send(res, status, body, cache = 'no-store') {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

/** Cuerpo JSON del request como objeto (nunca confía en el tipo). @param {Req} req */
export function body(req) {
  const b = req.body;
  if (b && typeof b === 'object') return /** @type {Record<string, unknown>} */ (b);
  if (typeof b === 'string') {
    try { const j = JSON.parse(b); if (j && typeof j === 'object') return j; } catch { /* abajo */ }
    throw new HttpError(400, 'JSON inválido.');
  }
  return {};
}

/** @param {Req} req @param {string} name */
export function query(req, name) {
  const v = req.query?.[name] ?? new URL(req.url ?? '/', 'http://x').searchParams.get(name);
  return Array.isArray(v) ? v[0] : v ?? null;
}

/** Envuelve un handler: errores controlados y registro de errores inesperados. @param {(req:Req, res:Res) => Promise<void>} fn */
export function handle(fn) {
  return async (/** @type {Req} */ req, /** @type {Res} */ res) => {
    try {
      await fn(req, res);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      console.error('[gridroom]', req.method, req.url, e);
      send(res, 500, { error: 'Error interno. Probá de nuevo en un rato.' });
    }
  };
}

/** @param {Req} req @param {string[]} methods */
export function allow(req, methods) {
  if (!methods.includes(req.method ?? 'GET')) throw new HttpError(405, 'Método no permitido.');
}

/** @param {Req} req */
export function clientIp(req) {
  const f = req.headers['x-forwarded-for'];
  return (Array.isArray(f) ? f[0] : f ?? '').split(',')[0].trim() || req.socket?.remoteAddress || 'local';
}

/** @type {Map<string, {n:number, reset:number}>} */
const buckets = new Map();
/**
 * Límite simple en memoria por instancia (Fluid Compute reutiliza instancias).
 * Los intentos de PIN además se bloquean de forma persistente en la base.
 * @param {string} key @param {number} max @param {number} windowMs
 */
export function rateLimit(key, max, windowMs) {
  const t = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < t) { buckets.set(key, { n: 1, reset: t + windowMs }); return; }
  if (++b.n > max) throw new HttpError(429, 'Demasiados intentos. Esperá un minuto.');
}

/** Hora del servidor. Solo en desarrollo local (STORE=fs) se puede simular otra fecha para los tests. */
export function now() {
  const fake = /** @type {any} */ (globalThis).__GRIDROOM_NOW;
  return process.env.STORE === 'fs' && typeof fake === 'number' ? fake : Date.now();
}

/** Origen propio, para pedirle datos cacheados al CDN. @param {Req} req */
export function origin(req) {
  const proto = req.headers['x-forwarded-proto'] ?? (process.env.STORE === 'fs' ? 'http' : 'https');
  return `${Array.isArray(proto) ? proto[0] : proto}://${req.headers.host}`;
}
