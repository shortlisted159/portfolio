/* Expiry Day: the trading floor. Turns a week from engine.js into live ticks, fills orders, keeps the books. No page code here. */
(function (root) {
'use strict';
const E = typeof module !== 'undefined' ? require('./engine.js') : root.ED, TICKS = 12, DAYN = ['Wed', 'Thu', 'Fri', 'Mon', 'Tue'], r5 = x => Math.round(x * 20) / 20;
const pad = n => String(n).padStart(2, '0'), key = l => l.k + l.K;

/* one 15-minute candle and the ticks inside it, for the step from i to i+1 */
function candle(open, close, sd, r, slot) {
  const p = [], w = [0]; for (let j = 1; j <= TICKS; j++) w.push(w[j - 1] + (r() + r() + r() - 1.5) * sd * .72);
  for (let j = 1; j <= TICKS; j++) p.push(r5(open + (close - open) * j / TICKS + w[j] - w[TICKS] * j / TICKS)); p[TICKS - 1] = close;
  return { o: open, c: close, h: Math.max(open, ...p), l: Math.min(open, ...p), p, v: Math.round((1.7 - Math.sin(Math.PI * (slot + .5) / 25) * 1.1) * (.6 + r() * .8) * (1 + Math.min(2.5, Math.abs(close - open) / sd * .4)) * 100) };
}
function build(wk, sc) {
  const r = E.rng(wk.seed + 'ticks'), S = wk.S, sd = S[0] * sc.rv / 100 / Math.sqrt(252 * 33), C = [];
  for (let i = 0; i < E.STEPS; i++) { const night = i > 0 && i % E.DAY === 0, o = night ? r5(S[i] + (S[i + 1] - S[i]) * (.55 + r() * .5)) : S[i]; C.push(candle(o, S[i + 1], sd, r, i % E.DAY)); }
  const past = []; let c = S[0]; for (let j = 0; j < 75; j++) { const slot = 24 - j % 25, o = r5(c * (1 - (r() + r() + r() - 1.5) * sd / S[0] * 1.25)); past.unshift(candle(o, c, sd, r, slot)); c = slot === 0 ? r5(o * (1 - (r() - .5) * .004)) : o; }
  return { C, past };
}

class Floor {
  constructor(sc, seed, saved) {
    this.sc = sc; this.seed = seed; this.wk = E.week(sc, sc.id + seed); Object.assign(this, build(this.wk, sc)); const i = this.wk.from;
    this.i = i; this.n = 0; this.t = i; this.px = this.wk.S[i]; this.vx = this.wk.iv[i];
    Object.assign(this, { cash: E.CASH, legs: [], opens: [], attr: { move: 0, fear: 0, time: 0, cost: 0 }, low: 0, peak: 0, closedAt: null, through: false, stop: null, goal: null, hit: null, done: false, orders: [], shut: {}, marks: [], news: [], oid: 1 });
    if (sc.own) this.legs.push({ k: 'F', K: 0, side: 1, lots: 1, entry: this.px, own: true });
    if (saved) { for (const k of Floor.KEEP) if (saved[k] !== undefined) this[k] = saved[k]; this.t = this.i; this.px = this.wk.S[this.i]; this.vx = this.wk.iv[this.i]; }
    this.dayOpen = this.openOf(Math.floor(Math.max(0, this.i - (this.i % E.DAY === 0 && this.i ? 1 : 0)) / E.DAY));
    this.on = () => {};
  }
  pack() { const o = { id: this.sc.id, seed: this.seed }; for (const k of Floor.KEEP) o[k] = this[k]; return o; }
  openOf(d) { return d ? this.wk.S[d * E.DAY] : this.wk.S[0]; } // last night's close
  get atClose() { return this.n === 0 && this.i > 0 && this.i % E.DAY === 0; }
  day() { return Math.floor((this.atClose ? this.i - 1 : this.i) / E.DAY); }
  clock(t = this.t) { const end = t > 0 && t % E.DAY === 0, d = Math.min(4, Math.floor((end ? t - 1 : t) / E.DAY)), m = 555 + 15 * (t - d * E.DAY); return [DAYN[d], pad(Math.floor(m / 60)) + ':' + pad(Math.floor(m % 60))]; }
  mid(l) { return E.price(l.k, l.K, this.px, this.vx, E.T(this.t)); }
  quote(l, side) { return side > 0 ? E.ask(l.k, this.mid(l)) : E.bid(l.k, this.mid(l)); }
  value(legs = this.legs) { return legs.reduce((a, l) => a + E.units(l) * (l.k === 'F' ? this.px - l.entry : this.mid(l)), 0); }
  pnl() { return this.cash + this.value() - E.CASH; }
  need(legs = this.legs) { return E.margin(legs, this.px, this.vx, this.t); }
  free() { return this.cash - this.need() + this.legs.reduce((a, l) => a + (l.k === 'F' ? E.units(l) * (this.px - l.entry) : 0), 0); }
  greeks(legs = this.legs) { return E.greekSum(legs, this.px, this.vx, this.t); }
  mine() { return this.legs.filter(l => !l.own); }
  /* what the book would look like after these orders */
  after(add) { const b = this.legs.map(l => ({ ...l })); for (const a of add) Floor.net(b, { ...a, entry: a.entry ?? this.quote(a, a.side) }); return b; }
  static net(book, l) { // returns the profit taken on any part that closes
    const p = book.find(x => !x.own && x.k === l.k && x.K === l.K); if (!p) { book.push({ k: l.k, K: l.K, side: l.side, lots: l.lots, entry: l.entry }); return { lots: 0, got: 0 }; }
    if (p.side === l.side) { p.entry = (p.entry * p.lots + l.entry * l.lots) / (p.lots + l.lots); p.lots += l.lots; return { lots: 0, got: 0 }; }
    const q = Math.min(p.lots, l.lots), got = p.side * q * E.LOT * (l.entry - p.entry); p.lots -= q; const rest = l.lots - q; if (!p.lots) book.splice(book.indexOf(p), 1); if (rest) book.push({ k: l.k, K: l.K, side: l.side, lots: rest, entry: l.entry }); return { lots: q, got };
  }
  closes(l) { const p = this.legs.find(x => !x.own && x.k === l.k && x.K === l.K); return !!p && p.side !== l.side && p.lots >= l.lots; }
  /* null if the broker would accept it, otherwise the reason */
  refuse(add) {
    if (this.done) return 'The week is over.'; if (add.every(l => this.closes(l))) return null;
    const book = this.after(add), q = add.map(l => [l, this.quote(l, l.side)]), paid = q.reduce((a, [l, p]) => a + (l.k === 'F' ? 0 : l.side * p * l.lots * E.LOT) + E.cost(l, p, l.side), 0), left = this.cash - paid - this.need(book) + book.reduce((a, l) => a + (l.k === 'F' ? E.units(l) * (this.px - l.entry) : 0), 0);
    return left < 0 ? { short: -left } : null;
  }
  fill(l, px) {
    const c = E.cost(l, px, l.side); this.cash -= c; this.attr.cost -= c + l.side * (px - this.mid(l)) * l.lots * E.LOT; if (l.k !== 'F') this.cash -= l.side * px * l.lots * E.LOT;
    const z = Floor.net(this.legs, { ...l, entry: px }); if (z.lots) { if (l.k === 'F') this.cash += z.got; const s = this.shut[key(l)] = this.shut[key(l)] || { k: l.k, K: l.K, got: 0 }; s.got += z.got; }
    this.marks.push({ t: this.t, side: l.side, px: this.px }); return c;
  }
  /* market orders for one or more legs at once */
  market(add, name) {
    const no = this.refuse(add), rows = add.map(l => ({ id: this.oid++, at: this.clock().join(' '), k: l.k, K: l.K, side: l.side, lots: l.lots, type: 'Market', st: no ? 'Rejected' : 'Done' })); this.orders.unshift(...rows); if (no) { rows.forEach(r => r.why = 'Not enough margin'); return no; }
    const closing = add.every(l => this.closes(l)); [...add].map((l, i) => [l, rows[i]]).sort((a, b) => b[0].side - a[0].side).forEach(([l, r]) => { r.px = this.quote(l, l.side); r.c = this.fill(l, r.px); });
    this.settled(closing, name); return null;
  }
  /* waits for its price. kind: Limit (this price or better) or Stop (goes to market once touched) */
  rest(l, kind, at) { const o = { id: this.oid++, at: this.clock().join(' '), k: l.k, K: l.K, side: l.side, lots: l.lots, type: kind, want: at, st: 'Waiting' }; this.orders.unshift(o); this.match(); return o; }
  cancel(id) { const o = this.orders.find(x => x.id === id); if (o && o.st === 'Waiting') o.st = 'Cancelled'; }
  match() {
    for (const o of this.orders) { if (o.st !== 'Waiting') continue; const l = { k: o.k, K: o.K, side: o.side, lots: o.lots }, q = this.quote(l, l.side), ok = o.type === 'Limit' ? (o.side > 0 ? q <= o.want : q >= o.want) : (o.side > 0 ? q >= o.want : q <= o.want); if (!ok) continue;
      if (this.refuse([l])) { o.st = 'Rejected'; o.why = 'Not enough margin'; this.on('order', o); continue; } const closing = this.closes(l); o.px = q; o.c = this.fill(l, q); o.st = 'Done'; this.settled(closing); this.on('order', o); }
  }
  settled(closing, name) {
    if (closing) { if (!this.mine().length) { this.closedAt = this.i; this.stop = this.goal = null; } return; }
    const sh = E.shape(this.legs), g = this.greeks(), o = { i: this.i, name: name || 'Your own trade', capped: !sh.open, worst: -sh.min, delta: g.delta, theta: g.theta, vega: g.vega, stop: !!this.stop, iv: this.vx }, p = this.opens[this.opens.length - 1];
    // legs added within half an hour of each other are one trade, not several
    if (p && this.closedAt == null && this.i - p.i <= 2 && !name) this.opens[this.opens.length - 1] = { ...o, i: p.i, iv: p.iv }; else this.opens.push(o); this.closedAt = null; this.hit = null;
  }
  plan(stop, goal) { this.stop = stop > 0 ? stop : null; this.goal = goal > 0 ? goal : null; const o = this.opens[this.opens.length - 1]; if (o) o.stop = !!this.stop; }
  closeAll(why) { const m = this.mine(); if (!m.length) return; this.market(m.map(l => ({ k: l.k, K: l.K, side: -l.side, lots: l.lots }))); this.hit = why || null; }
  tick() {
    if (this.done) return false; if (this.i >= E.STEPS) { this.finish(); return false; }
    const c = this.C[this.i], first = this.n === 0, night = first && this.i > 0 && this.i % E.DAY === 0, a = { S: this.px, iv: this.vx, i: this.t }, live = this.legs.length > 0;
    if (night) this.dayOpen = this.wk.S[this.i];
    this.n++; const f = this.n / TICKS, b = { S: c.p[this.n - 1], iv: this.wk.iv[this.i] + (this.wk.iv[this.i + 1] - this.wk.iv[this.i]) * f, i: this.i + f };
    if (night) b.S = c.o; if (this.n === TICKS) { b.S = this.wk.S[this.i + 1]; b.i = this.i + 1; }
    if (live) { const q = E.split(this.legs, a, b); for (const k in q) this.attr[k] += q[k]; }
    const ev = this.sc.event; if (ev && first && this.i + 1 === ev.day * E.DAY + 12) { if (this.mine().length) this.through = true; this.on('news', ev.name + ' is on now'); }
    if (night) { const mv = (b.S / a.S - 1) * 100; if (Math.abs(mv) > .7) this.on('news', `Opened ${Math.abs(mv).toFixed(1)}% ${mv < 0 ? 'below' : 'above'} last night`); }
    this.px = b.S; this.vx = b.iv; this.t = b.i; if (this.n === TICKS) { this.i++; this.n = 0; }
    this.mark(); this.match(); const p = this.pnl();
    if (this.mine().length && this.t < E.STEPS) { if (this.stop && p <= -this.stop) { this.closeAll('stop'); this.on('exit', 'stop'); } else if (this.goal && p >= this.goal) { this.closeAll('goal'); this.on('exit', 'goal'); }
      else if (this.free() < -E.CASH * .12) { this.closeAll('call'); this.on('exit', 'call'); } }
    if (this.i >= E.STEPS) { this.finish(); return false; } return true;
  }
  mark() { const p = this.pnl(); this.low = Math.min(this.low, p); this.peak = Math.max(this.peak, p); }
  finish() {
    if (this.done) return; this.held = this.mine().length > 0;
    for (const o of this.orders) if (o.st === 'Waiting') o.st = 'Cancelled';
    for (const l of this.legs) { const v = E.price(l.k, l.K, this.px, this.vx, 0); if (l.k === 'F') { this.cash += E.units(l) * (this.px - l.entry); continue; } this.cash += E.units(l) * v; if (l.side > 0 && v > 0) { const t = v * l.lots * E.LOT * .0015; this.cash -= t; this.attr.cost -= t; } }
    this.legs = []; this.done = true; this.final = this.cash - E.CASH; this.ok = !!(this.sc.ok && this.sc.ok(this)); this.on('done');
  }
}
Floor.KEEP = ['i', 'cash', 'legs', 'opens', 'attr', 'low', 'peak', 'closedAt', 'through', 'stop', 'goal', 'hit', 'orders', 'shut', 'marks', 'oid'];
Floor.TICKS = TICKS;
if (typeof module !== 'undefined') module.exports = Floor; else root.Floor = Floor;
})(typeof window !== 'undefined' ? window : globalThis);
