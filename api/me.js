// GET /api/me — datos del usuario: ligas y pronósticos propios.
import { handle, send, allow, now } from './_lib/http.js';
import { read } from './_lib/store.js';
import { requireUser } from './_lib/session.js';

export default handle(async (req, res) => {
  allow(req, ['GET']);
  const db = await read({ fresh: true }); // siempre fresco: es lo que ve el usuario después de guardar
  const u = requireUser(req, db);
  send(res, 200, {
    username: u.username,
    serverNow: now(),
    leagues: u.leagues.map((id) => db.leagues[id]).filter(Boolean).map((l) => ({ id: l.id, name: l.name, members: l.members.length, admin: l.admin === u.username })),
    season: db.season[u.username] ?? null,
    gp: Object.fromEntries(Object.entries(db.gp).filter(([, m]) => m[u.username]).map(([r, m]) => [r, m[u.username]])),
  });
});
