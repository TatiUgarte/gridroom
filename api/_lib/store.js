// Persistencia. Un único documento JSON versionado en Vercel Blob (adaptador "blob")
// o en disco para desarrollo y tests (adaptador "fs", STORE=fs).
//
// Por qué así: el proyecto no tiene base relacional y el volumen es el de un grupo de amigos.
// Cada escritura crea una versión nueva e inmutable (sin sobrescribir), así el CDN nunca sirve
// datos viejos. Si dos escrituras chocan en la misma versión, gana la primera y la otra se reintenta.
// Ver README > Limitaciones para el camino a Postgres.
import { createHash } from 'node:crypto';
import { HttpError } from './http.js';

/**
 * @typedef {{username:string, salt?:string, hash?:string, legacyHash?:string, created:string, failed:number, lockedUntil:number, leagues:string[]}} User
 * @typedef {{id:string, name:string, code:string, admin:string, members:string[], created:string, scOverride:Record<string, boolean>}} League
 * @typedef {{
 *   schema:1,
 *   users: Record<string, User>,
 *   season: Record<string, import('../../lib/types.js').SeasonPrediction>,
 *   gp: Record<string, Record<string, import('../../lib/types.js').GpPrediction>>,
 *   leagues: Record<string, League>,
 *   codes: Record<string, string>,
 *   sc: Record<string, {value:boolean, source:string, at:string}>
 * }} Db
 */

/** @returns {Db} */
export const emptyDb = () => ({ schema: 1, users: {}, season: {}, gp: {}, leagues: {}, codes: {}, sc: {} });

/** Marca para no escribir cuando nada cambió. */
export const NO_CHANGE = Symbol('no-change');

const PREFIX = 'gridroom/db/';
const KEEP = 10; // versiones viejas que se conservan como respaldo

/** @type {{db:Db, version:number, at:number}|null} */
let cache = null;
const CACHE_MS = 10_000;

/** ---------- adaptador en disco ---------- */
async function fsAdapter() {
  const { readFile, writeFile, mkdir } = await import('node:fs/promises');
  const dir = process.env.STORE_DIR ?? '.data';
  await mkdir(dir, { recursive: true });
  const file = `${dir}/db.json`;
  return {
    async load() {
      try { const j = JSON.parse(await readFile(file, 'utf8')); return { db: /** @type {Db} */ (j.db), version: Number(j.version) }; }
      catch { return null; }
    },
    /** @param {Db} db @param {number} version */
    async save(db, version) { await writeFile(file, JSON.stringify({ version, db })); return true; },
    async legacy() { return []; },
  };
}

/** ---------- adaptador Vercel Blob ---------- */
async function blobAdapter() {
  const { put, list, del } = await import('@vercel/blob');
  const versions = async () => {
    /** @type {{v:number, url:string, at:number, path:string}[]} */
    const out = [];
    /** @type {string|undefined} */
    let cursor;
    do {
      const r = await list({ prefix: PREFIX, cursor, limit: 1000 });
      for (const b of r.blobs) {
        const v = Number(b.pathname.slice(PREFIX.length, PREFIX.length + 9));
        if (Number.isFinite(v)) out.push({ v, url: b.url, at: new Date(b.uploadedAt).getTime(), path: b.pathname });
      }
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
    // Mayor versión primero; dentro de la misma versión gana la que se subió antes.
    return out.sort((a, b) => b.v - a.v || a.at - b.at || a.path.localeCompare(b.path));
  };
  /** @param {string} url */
  const fetchJson = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`blob ${r.status}`);
    return r.json();
  };
  return {
    async load() {
      const vs = await versions();
      if (!vs.length) return null;
      return { db: /** @type {Db} */ (await fetchJson(vs[0].url)), version: vs[0].v };
    },
    /** @param {Db} db @param {number} version @returns {Promise<boolean>} true si esta escritura ganó */
    async save(db, version) {
      const mine = await put(`${PREFIX}${String(version).padStart(9, '0')}.json`, JSON.stringify(db), {
        access: 'public', addRandomSuffix: true, contentType: 'application/json', cacheControlMaxAge: 31536000,
      });
      const vs = await versions();
      const winner = vs.find((x) => x.v === version);
      if (!winner || winner.url !== mine.url) { await del(mine.url).catch(() => {}); return false; }
      const old = vs.filter((x) => x.v <= version - KEEP).map((x) => x.url);
      if (old.length) await del(old).catch(() => {});
      return true;
    },
    /** Pronósticos del sistema anterior (preds/<slug>--*.json) para migrarlos una vez. */
    async legacy() {
      const r = await list({ prefix: 'preds/', limit: 1000 });
      /** @type {Record<string, {at:number, url:string}>} */
      const latest = {};
      for (const b of r.blobs) {
        const slug = b.pathname.slice(6).split('--')[0];
        const at = new Date(b.uploadedAt).getTime();
        if (!latest[slug] || latest[slug].at < at) latest[slug] = { at, url: b.url };
      }
      return Promise.all(Object.entries(latest).map(async ([slug, x]) => ({ slug, doc: await fetchJson(x.url).catch(() => null) })));
    },
  };
}

/** @type {Promise<Awaited<ReturnType<typeof fsAdapter>> | Awaited<ReturnType<typeof blobAdapter>>>|null} */
let adapterP = null;
const adapter = () => (adapterP ??= process.env.STORE === 'fs' ? fsAdapter() : blobAdapter());

/** Crea la base la primera vez, importando los pronósticos del sistema anterior. */
async function init() {
  const a = await adapter();
  const db = emptyDb();
  for (const { slug, doc } of await a.legacy()) {
    if (!doc || !Array.isArray(doc.drivers) || !Array.isArray(doc.teams)) continue;
    const username = slug.slice(0, 20);
    db.users[username] = { username, legacyHash: String(doc.pin), created: String(doc.saved ?? new Date().toISOString()), failed: 0, lockedUntil: 0, leagues: [] };
    db.season[username] = { drivers: doc.drivers, teams: doc.teams, saved: String(doc.saved ?? '') };
  }
  await a.save(db, 1);
  return { db, version: 1 };
}

/** Lectura (con caché de 10 s por instancia). @param {{fresh?:boolean}} [opt] */
export async function read(opt = {}) {
  if (!opt.fresh && cache && Date.now() - cache.at < CACHE_MS) return cache.db;
  const a = await adapter();
  const got = (await a.load()) ?? (await init());
  cache = { ...got, at: Date.now() };
  return got.db;
}

/**
 * Lee, aplica `fn` sobre una copia y guarda una versión nueva. Reintenta si otra escritura ganó.
 * `fn` puede tirar HttpError (no se escribe nada) o devolver NO_CHANGE.
 * @template T
 * @param {(db: Db) => T | Promise<T>} fn
 * @returns {Promise<Exclude<T, typeof NO_CHANGE> | undefined>}
 */
export async function update(fn) {
  const a = await adapter();
  for (let attempt = 0; attempt < 5; attempt++) {
    const got = (await a.load()) ?? (await init());
    const draft = structuredClone(got.db);
    const result = await fn(draft);
    if (result === NO_CHANGE) return undefined;
    if (await a.save(draft, got.version + 1)) {
      cache = { db: draft, version: got.version + 1, at: Date.now() };
      return /** @type {any} */ (result);
    }
    await new Promise((r) => setTimeout(r, 100 + Math.random() * 300));
  }
  throw new HttpError(503, 'Hay mucha actividad en este momento. Probá de nuevo.');
}

/** Hash del sistema anterior (sha256 sin sal), solo para migrar cuentas viejas. @param {string} slug @param {string} pin */
export const legacyPinHash = (slug, pin) => createHash('sha256').update(`${slug}:${pin}:f1-2027`).digest('hex');
