// /api/league
//   GET  ?id=        detalle de una liga (solo integrantes): rankings, pronósticos revelados, historial.
//   POST {action}    create | join | leave | kick | transfer | regen | rename | sc
import { randomInt, randomBytes } from 'node:crypto';
import { handle, send, allow, body, query, HttpError, rateLimit, clientIp, now } from './_lib/http.js';
import { read, update, NO_CHANGE } from './_lib/store.js';
import { requireUser } from './_lib/session.js';
import { getSeason, outcomes, pendingSafetyCar } from './_lib/season.js';
import { seasonLock, gpDeadlines, isClosed, raceStart } from '../lib/calendar.js';
import { scoreSeason, scoreGp, rankRows, longestStreak } from '../lib/scoring.js';
import { checkLeagueName, cleanUsername } from '../lib/validate.js';

const MAX_LEAGUES = 10, MAX_MEMBERS = 50;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export default handle(async (req, res) => {
  allow(req, ['GET', 'POST']);
  if (req.method === 'GET') return detail(req, res);
  const b = body(req);
  const me = requireUser(req, await read()).username;
  rateLimit(`league:${me}`, 30, 60_000);

  const out = await update((db) => {
    const u = requireUser(req, db);
    const action = String(b.action ?? '');
    if (action === 'create') {
      const err = checkLeagueName(b.name); if (err) throw new HttpError(400, err);
      if (u.leagues.length >= MAX_LEAGUES) throw new HttpError(400, `Podés estar en ${MAX_LEAGUES} ligas como máximo.`);
      const id = randomBytes(6).toString('base64url');
      let code = newCode(); while (db.codes[code]) code = newCode();
      db.leagues[id] = { id, name: String(b.name).trim(), code, admin: me, members: [me], created: new Date().toISOString(), scOverride: {} };
      db.codes[code] = id; u.leagues.push(id);
      return { id };
    }
    if (action === 'join') {
      rateLimit(`join:${clientIp(req)}`, 10, 60_000);
      const id = db.codes[String(b.code ?? '').trim().toUpperCase()];
      const l = id ? db.leagues[id] : null;
      if (!l) throw new HttpError(404, 'Ese código no existe.');
      if (l.members.includes(me)) return { id };
      if (l.members.length >= MAX_MEMBERS) throw new HttpError(400, 'La liga está llena.');
      if (u.leagues.length >= MAX_LEAGUES) throw new HttpError(400, `Podés estar en ${MAX_LEAGUES} ligas como máximo.`);
      l.members.push(me); u.leagues.push(l.id);
      return { id: l.id };
    }
    const l = db.leagues[String(b.id ?? '')];
    if (!l || !l.members.includes(me)) throw new HttpError(404, 'No encontramos esa liga.');
    const isAdmin = l.admin === me;
    const needAdmin = () => { if (!isAdmin) throw new HttpError(403, 'Solo quien administra la liga puede hacer esto.'); };

    switch (action) {
      case 'leave': {
        l.members = l.members.filter((m) => m !== me);
        u.leagues = u.leagues.filter((x) => x !== l.id);
        if (!l.members.length) { delete db.codes[l.code]; delete db.leagues[l.id]; }
        else if (isAdmin) l.admin = l.members[0];
        return { left: true };
      }
      case 'kick': {
        needAdmin();
        const who = cleanUsername(b.member);
        if (who === me) throw new HttpError(400, 'Para irte usá «Salir de la liga».');
        if (!l.members.includes(who)) throw new HttpError(404, 'No es integrante.');
        l.members = l.members.filter((m) => m !== who);
        const w = db.users[who]; if (w) w.leagues = w.leagues.filter((x) => x !== l.id);
        return { ok: true };
      }
      case 'transfer': {
        needAdmin();
        const who = cleanUsername(b.member);
        if (!l.members.includes(who)) throw new HttpError(404, 'No es integrante.');
        l.admin = who;
        return { ok: true };
      }
      case 'regen': {
        needAdmin();
        delete db.codes[l.code];
        let code = newCode(); while (db.codes[code]) code = newCode();
        l.code = code; db.codes[code] = l.id;
        return { code };
      }
      case 'rename': {
        needAdmin();
        const err = checkLeagueName(b.name); if (err) throw new HttpError(400, err);
        l.name = String(b.name).trim();
        return { ok: true };
      }
      case 'sc': {
        // Corrección manual del Safety Car cuando OpenF1 no tiene el dato (o se equivoca).
        needAdmin();
        const round = String(Number(b.round));
        if (b.value === null) delete l.scOverride[round];
        else if (typeof b.value === 'boolean') l.scOverride[round] = b.value;
        else throw new HttpError(400, 'Valor inválido.');
        return { ok: true };
      }
      default: throw new HttpError(400, 'Acción inválida.');
    }
  });
  send(res, 200, out ?? { ok: true });
});

/** @param {import('./_lib/http.js').Req} req @param {import('./_lib/http.js').Res} res */
async function detail(req, res) {
  let db = await read({ fresh: true });
  const me = requireUser(req, db).username;
  const l = db.leagues[query(req, 'id') ?? ''];
  if (!l || !l.members.includes(me)) throw new HttpError(404, 'No encontramos esa liga o no sos integrante.');

  const data = await getSeason(req);
  const found = await pendingSafetyCar(db, data);
  if (Object.keys(found).length) {
    await update((d) => { let n = 0; for (const [k, v] of Object.entries(found)) if (!(k in d.sc)) { d.sc[k] = v; n++; } return n ? true : NO_CHANGE; });
    db = await read({ fresh: true });
  }
  const { model, byRound, order } = outcomes(data);
  const t = now();
  const lock = seasonLock(data.schedule);
  const seasonOpen = !isClosed(lock, t);

  // Pronóstico de temporada
  const season = l.members.map((m) => {
    const p = db.season[m];
    const visible = !seasonOpen || m === me;
    const sc = p && !seasonOpen && model.started ? scoreSeason(p, order) : null;
    return {
      name: m, hasPrediction: Boolean(p), saved: p?.saved ?? null,
      prediction: visible && p ? { drivers: p.drivers, teams: p.teams } : null,
      drivers: sc?.drivers.points ?? 0, teams: sc?.teams.points ?? 0, total: sc?.total ?? 0, exact: sc?.exact ?? 0, best: 0,
      detail: sc ? { drivers: sc.drivers.detail, teams: sc.teams.detail } : null,
    };
  });

  // Pronósticos por GP
  /** @type {Record<string, {total:number, exact:number, best:number, perGp:number[], played:number}>} */
  const acc = Object.fromEntries(l.members.map((m) => [m, { total: 0, exact: 0, best: 0, perGp: [], played: 0 }]));
  /** @type {Record<string, number>[]} */
  const history = [];
  /** @type {{round:number, name:string, raceStart:number|null, done:boolean, result:object, picks:object[]}[]} */
  const rounds = [];
  for (const ev of model.calendar) {
    const dl = gpDeadlines(ev);
    if (!isClosed(dl.pole, t) && !isClosed(dl.race, t)) continue;
    const o = byRound[ev.round];
    const scOverride = l.scOverride[String(ev.round)];
    const safetyCar = scOverride ?? db.sc[String(ev.round)]?.value ?? null;
    const raceDone = Boolean(o.podium?.length);
    const picks = l.members.map((m) => {
      const p = db.gp[String(ev.round)]?.[m];
      const showPole = m === me || isClosed(dl.pole, t);
      const showRace = m === me || isClosed(dl.race, t);
      const s = p ? scoreGp(p, { pole: o.pole, podium: o.podium, safetyCar }) : null;
      if (s && raceDone) {
        const a = acc[m];
        a.total += s.total; a.exact += s.exact; a.best = Math.max(a.best, s.total); a.perGp.push(s.total); a.played++;
      } else if (raceDone) acc[m].perGp.push(0);
      return {
        name: m,
        pole: showPole ? p?.pole ?? null : null,
        winner: showRace ? p?.winner ?? null : null,
        podium: showRace ? p?.podium ?? null : null,
        sc: showRace ? p?.sc ?? null : null,
        points: s?.total ?? 0, items: s?.items ?? null,
      };
    });
    if (raceDone) history.push(Object.fromEntries(l.members.map((m) => [m, acc[m].total])));
    rounds.push({
      round: ev.round, name: ev.short, raceStart: raceStart(ev), done: raceDone,
      result: { pole: o.pole, podium: o.podium, safetyCar, scSource: scOverride != null ? 'admin' : db.sc[String(ev.round)]?.source ?? null },
      picks,
    });
  }

  const gpRanking = rankRows(l.members.map((m) => ({ name: m, total: acc[m].total, exact: acc[m].exact, best: acc[m].best, streak: longestStreak(acc[m].perGp), played: acc[m].played })));
  const seasonRanking = rankRows(season);
  const top = (/** @type {(m:string)=>number} */ f) => {
    let best = -1, who = /** @type {string[]} */ ([]);
    for (const m of l.members) { const v = f(m); if (v > best) { best = v; who = [m]; } else if (v === best) who.push(m); }
    return best > 0 ? { names: who, value: best } : null;
  };
  const seasonPts = Object.fromEntries(season.map((s) => [s.name, s.total]));

  send(res, 200, {
    league: { id: l.id, name: l.name, code: l.code, admin: l.admin, members: l.members, isAdmin: l.admin === me },
    me, serverNow: t, seasonLock: lock, seasonOpen, started: model.started,
    season: seasonRanking, gp: gpRanking, rounds, history: history.map((h, i) => ({ round: rounds.filter((r) => r.done)[i]?.round, ...h })),
    stats: {
      bestPredictor: top((m) => acc[m].played ? Math.round((acc[m].total / acc[m].played) * 10) / 10 : 0),
      mostPoints: top((m) => acc[m].total + (seasonPts[m] ?? 0)),
      bestStreak: top((m) => longestStreak(acc[m].perGp)),
      mostExact: top((m) => acc[m].exact + (season.find((s) => s.name === m)?.exact ?? 0)),
    },
  });
}
