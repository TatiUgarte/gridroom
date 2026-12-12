// Servidor local que imita a Vercel: archivos estáticos + funciones de /api.
// Uso: STORE=fs F1_FIXTURE=tests/fixtures/midseason.json node dev/server.mjs
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

process.env.STORE ??= 'fs';
process.env.OPENF1_OFF ??= '1';
const root = new URL('..', import.meta.url).pathname;
const port = Number(process.env.PORT ?? 3000);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon' };

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${port}`);
  try {
    if (url.pathname === '/__dev/now' && req.method === 'POST') {
      const chunks = []; for await (const c of req) chunks.push(c);
      const { now } = JSON.parse(Buffer.concat(chunks).toString() || '{}');
      /** @type {any} */ (globalThis).__GRIDROOM_NOW = now ? Date.parse(now) : undefined;
      res.end('ok'); return;
    }
    if (url.pathname.startsWith('/api/')) {
      const name = url.pathname.slice(5).replace(/[^a-z0-9-]/g, '');
      const mod = await import(join(root, 'api', `${name}.js`));
      const chunks = []; for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString();
      const r = /** @type {any} */ (req);
      r.query = Object.fromEntries(url.searchParams);
      try { r.body = raw ? JSON.parse(raw) : undefined; } catch { r.body = raw; }
      await mod.default(req, res);
      return;
    }
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    if (p === '/' || p === '') p = '/index.html';
    if (/^\/(api|dev|tests|node_modules|\.data)\b/.test(p)) { res.statusCode = 404; res.end(); return; }
    const file = join(root, p);
    await stat(file);
    res.setHeader('Content-Type', types[/** @type {keyof typeof types} */ (extname(file))] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch (e) {
    if (!res.headersSent) res.statusCode = /** @type {any} */ (e).code === 'ENOENT' ? 404 : 500;
    if (res.statusCode === 500) console.error(e);
    res.end();
  }
}).listen(port, () => console.log(`GRIDROOM local en http://localhost:${port}`));
