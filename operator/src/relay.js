/* Relay: the small backend behind the apps. No accounts, no names on file, nothing that says who you are.
   One Durable Object class does four jobs, each object by its own name:
   race:CODE   a live room for two, over a WebSocket
   board:GAME:DAY  the day's best scores
   keep:ID     a sealed copy of someone's progress. It is locked in their browser, so it cannot be read here
   pulse       how many times each app was opened, started and finished, by day */
import { DurableObject } from 'cloudflare:workers';
const HOME = /^https:\/\/(play-axiom|play-morsel|expiry-day|ask-barb|play-rally|tally-biscuit|dry-run-agent|second-listen-calls|polymath-cards|sanjukta-shop|two-lane-gym|play-knock-on|birth-star-iota|keyprint-six|horizon-bice-iota|qr-designer-omega|grain-mocha-nu|sanjuktasingha)\.vercel\.app$|^https:\/\/shortlisted159[a-z0-9-]*\.vercel\.app$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
export const APPS = ['axiom', 'morsel', 'expiry-day', 'barb', 'rally', 'tally', 'dry-run', 'second-listen', 'polymath', 'shop', 'gym-buddy', 'grain', 'birth-star', 'keyprint', 'horizon', 'qr-designer', 'portfolio'];
const EVENTS = ['open', 'start', 'finish', 'share'], GAMES = { 'axiom-daily': 900, 'axiom-lightning': 6000, 'morsel-daily': 900, 'expiry-week': 2000000 };
const BAD = /f+u+c+k|sh[i1]t|c[u]nt|n[i1]gg|f[a4]gg|b[i1]tch|r[a4]pe|wh[o0]re|chut|madar|bhen|gandu|randi|harami|nazi|hitler/i;
export const today = (t = Date.now()) => new Date(t + 198e5).toISOString().slice(0, 10);
/* Expiry Day has one market a week, so its board runs from Monday */
export const period = (g, t = Date.now()) => g === 'expiry-week' ? today(t - ((new Date(t + 198e5).getUTCDay() + 6) % 7) * 864e5) : today(t);
export const cleanName = s => { const n = String(s ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} .'_-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14); return !n || BAD.test(n.replace(/[ .'_-]/g, '')) ? 'Someone' : n; };
const num = x => typeof x === 'number' && Number.isFinite(x);

export class Room extends DurableObject {
  /* ---- counts ---- */
  async hit(app, ev) { const k = 'd:' + today(), d = (await this.ctx.storage.get(k)) || {}, c = (d[app] = d[app] || {}); c[ev] = (c[ev] || 0) + 1; await this.ctx.storage.put(k, d); }
  async pulse(n) { const m = await this.ctx.storage.list({ prefix: 'd:', reverse: true, limit: n }); return [...m].map(([k, v]) => [k.slice(2), v]); }
  /* ---- the day's scores: one row for each device, best score kept ---- */
  async score(id, name, s, first) {
    const b = (await this.ctx.storage.get('b')) || []; const old = b.find(x => x.id === id);
    if (old) { old.n = name; if (!first && s > old.s) { old.s = s; old.t = Date.now(); } } else b.push({ id, n: name, s, t: Date.now() });
    b.sort((x, y) => y.s - x.s || x.t - y.t); const at = b.findIndex(x => x.id === id), all = b.length; b.length = Math.min(all, 200);
    await this.ctx.storage.put('b', b); if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 40 * 864e5);
    return { ...this.view(b, id), at: at + 1 };
  }
  view(b, id) { return { players: b.length, top: b.slice(0, 10).map(x => ({ n: x.n, s: x.s, me: x.id === id || undefined })), at: b.findIndex(x => x.id === id) + 1 }; }
  async scores(id) { return this.view((await this.ctx.storage.get('b')) || [], id); }
  /* ---- a sealed copy, forgotten after 180 quiet days ---- */
  async seal(v, box) { const old = await this.ctx.storage.get('k'); if (old && v !== old.v) return { ok: false, v: old.v, box: old.box }; const next = { v: (old?.v || 0) + 1, box }; await this.ctx.storage.put('k', next); await this.ctx.storage.setAlarm(Date.now() + 180 * 864e5); return { ok: true, v: next.v }; }
  async open() { return (await this.ctx.storage.get('k')) || null; }
  async forget() { await this.ctx.storage.deleteAll(); }
  async alarm() { await this.ctx.storage.deleteAll(); }
  /* ---- a live race for two ---- */
  async fetch(req) {
    const live = this.ctx.getWebSockets().filter(w => w.readyState === 1); if (live.length >= 2) return new Response('full', { status: 409 });
    const { 0: mine, 1: here } = new WebSocketPair(), name = cleanName(new URL(req.url).searchParams.get('name')), seat = live.some(w => w.deserializeAttachment().seat === 0) ? 1 : 0;
    this.ctx.acceptWebSocket(here); here.serializeAttachment({ seat, name, s: 0, done: false, again: false }); await this.ctx.storage.setAlarm(Date.now() + 36e5);
    here.send(JSON.stringify({ t: 'you', seat })); this.tell(); if (live.length === 1) this.go(); return new Response(null, { status: 101, webSocket: mine });
  }
  all() { return this.ctx.getWebSockets().filter(w => w.readyState === 1); }
  tell(x) { const m = JSON.stringify(x || { t: 'who', who: this.all().map(w => { const { seat, name } = w.deserializeAttachment(); return { seat, name }; }) }); this.all().forEach(w => { try { w.send(m); } catch (e) {} }); }
  go() { this.all().forEach(w => w.serializeAttachment({ ...w.deserializeAttachment(), s: 0, done: false, again: false })); const seed = [...crypto.getRandomValues(new Uint8Array(5))].map(x => (x % 36).toString(36)).join(''); this.tell({ t: 'go', seed, in: 3500 }); }
  async webSocketMessage(w, raw) {
    if (typeof raw !== 'string' || raw.length > 300) return; let m; try { m = JSON.parse(raw); } catch (e) { return; } const a = w.deserializeAttachment();
    if (m.t === 'score' && num(m.s) && !a.done) { a.s = Math.max(0, Math.min(6000, Math.round(m.s))); a.done = !!m.done; w.serializeAttachment(a); const all = this.all(); all.forEach(o => { if (o !== w) try { o.send(JSON.stringify({ t: 'them', s: a.s, done: a.done })); } catch (e) {} }); if (all.length === 2 && all.every(o => o.deserializeAttachment().done)) this.tell({ t: 'end', s: all.map(o => { const { seat, name, s } = o.deserializeAttachment(); return { seat, name, s }; }).sort((x, y) => x.seat - y.seat) }); }
    if (m.t === 'again') { a.again = true; w.serializeAttachment(a); const all = this.all(); if (all.length === 2 && all.every(o => o.deserializeAttachment().again)) this.go(); else this.tell({ t: 'again', seat: a.seat }); }
  }
  async webSocketClose(w) { try { w.close(); } catch (e) {} const left = this.all().filter(x => x !== w); left.forEach(o => { try { o.send(JSON.stringify({ t: 'gone' })); } catch (e) {} }); }
  async webSocketError(w) { return this.webSocketClose(w); }
}

export async function relay(req, env, url) {
  const from = req.headers.get('origin') || '', ok = HOME.test(from), cors = { 'access-control-allow-origin': ok ? from : 'null', vary: 'origin', 'cache-control': 'no-store' }, out = (x, status = 200) => Response.json(x, { status, headers: cors });
  const [, , , job, a, b] = url.pathname.split('/'), room = n => env.ROOM.get(env.ROOM.idFromName(n));
  if (job === 'pulse' && req.method === 'GET') return Response.json(await room('pulse').pulse(30), { headers: { 'cache-control': 'max-age=60' } });
  if (!ok) return out({ error: 'Not from here' }, 403);
  if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
  if (env.TAP) { const { success } = await env.TAP.limit({ key: req.headers.get('cf-connecting-ip') || 'local' }); if (!success) return out({ error: 'Slow down a little.' }, 429); }
  if (job === 'race') { const code = String(a || '').toUpperCase(); if (!/^[A-HJ-NP-Z2-9]{5}$/.test(code) || req.headers.get('upgrade') !== 'websocket') return out({ error: 'No such room' }, 400); return room('race:' + code).fetch(req); }
  let m = {}; if (req.method === 'POST') { const raw = await req.text(); if (raw.length > 260000) return out({ error: 'Too big' }, 413); try { m = JSON.parse(raw) || {}; } catch (e) { return out({ error: 'Not readable' }, 400); } }
  if (job === 'hit' && req.method === 'POST') { if (!APPS.includes(m.a) || !EVENTS.includes(m.e)) return out({ error: 'Unknown' }, 400); await room('pulse').hit(m.a, m.e); return out({ ok: true }); }
  if (job === 'scores') {
    if (!Object.hasOwn(GAMES, a)) return out({ error: 'Unknown' }, 400); const key = 'board:' + a + ':' + period(a);
    if (req.method === 'GET') return out({ day: period(a), ...(await room(key).scores(String(url.searchParams.get('id') || '').slice(0, 24))) });
    if (!num(m.s) || m.s < (a === 'expiry-week' ? -GAMES[a] : 0) || m.s > GAMES[a] || !/^[a-z0-9]{8,24}$/.test(m.id || '')) return out({ error: 'That score does not look right' }, 400);
    return out({ day: period(a), ...(await room(key).score(m.id, cleanName(m.n), Math.round(m.s), a === 'expiry-week')) });
  }
  if (job === 'keep' && /^[a-f0-9]{64}$/.test(a || '')) {
    const k = room('keep:' + a); if (req.method === 'GET') { const x = await k.open(); return x ? out(x) : out({ error: 'Nothing is saved under that code' }, 404); }
    if (m.forget) { await k.forget(); return out({ ok: true }); }
    if (typeof m.box !== 'string' || !/^[A-Za-z0-9+/=.]{20,250000}$/.test(m.box) || !Number.isInteger(m.v)) return out({ error: 'Not readable' }, 400); return out(await k.seal(m.v, m.box));
  }
  return out({ error: 'No such line' }, 404);
}
