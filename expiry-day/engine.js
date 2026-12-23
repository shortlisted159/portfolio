/* Expiry Day: the market and the maths. No page code here, so it can be tested on its own.
   One option week: 5 trading days, 25 quarter-hours each. A night counts as 8 quarter-hours of risk. */
(function (root) {
'use strict';
const DAY = 25, NIGHT = 8, DAYS = 5, STEPS = DAY * DAYS, YEAR = 252 * (DAY + NIGHT), LOT = 65, GAP = 50, CASH = 500000;
function rng(seed) { let a = 2166136261; for (const c of String(seed)) { a ^= c.charCodeAt(0); a = Math.imul(a, 16777619); } a >>>= 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
function cdf(x) { const t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989422804 * Math.exp(-x * x / 2), p = d * t * (.31938153 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; }
const pdf = x => .3989422804 * Math.exp(-x * x / 2);
// units of risk time left from step i to the close of the last day
const left = i => { i = Math.min(i, STEPS); const d = i < 1 ? 0 : Math.floor((Math.ceil(i) - 1) / DAY); return (STEPS - i) + (DAYS - 1 - d) * NIGHT; };
const T = i => left(i) / YEAR;
// one fear level for the week, bent a little so far strikes cost more, as they do in real chains
const volAt = (iv, K, S) => { const x = Math.max(-.09, Math.min(.09, Math.log(K / S))); return Math.max(.03, iv * (1 - 1.3 * x + 9 * x * x)); };
function price(kind, K, S, iv, t) {
  if (kind === 'F') return S; const c = kind === 'C';
  if (t <= 0) return Math.max(0, c ? S - K : K - S);
  const v = volAt(iv, K, S) * Math.sqrt(t), d1 = Math.log(S / K) / v + v / 2, d2 = d1 - v;
  return c ? S * cdf(d1) - K * cdf(d2) : K * cdf(-d2) - S * cdf(-d1);
}
// Greeks by nudging the price, so they always agree with it. theta is per trading day (one session and one night).
function greeks(kind, K, S, iv, t) {
  if (kind === 'F') return { delta: 1, gamma: 0, theta: 0, vega: 0 };
  const h = S * .0005, p = price(kind, K, S, iv, t), u = price(kind, K, S + h, iv, t), d = price(kind, K, S - h, iv, t), day = Math.min(t, (DAY + NIGHT) / YEAR);
  return { delta: (u - d) / (2 * h), gamma: (u - 2 * p + d) / (h * h), theta: price(kind, K, S, iv, t - day) - p, vega: t > 0 ? price(kind, K, S, iv + .01, t) - p : 0 };
}
const tick = x => Math.max(.05, Math.round(x * 20) / 20);
const spread = (kind, mid) => kind === 'F' ? 1 : Math.max(.1, mid * .006);
const ask = (k, m) => tick(m + spread(k, m) / 2), bid = (k, m) => tick(Math.max(.05, m - spread(k, m) / 2));

/* a week. sc: rv and iv in percent a year, drift in percent for the week, optional event {day, jump, after} and gap {day, size} */
function week(sc, seed) {
  const r = rng(seed), S0 = sc.start || 24800 + Math.round(r() * 20) * 50 + Math.round(r() * 40), S = [S0], iv = [sc.iv / 100];
  const sg = sc.rv / 100 / Math.sqrt(YEAR), dr = (sc.drift || 0) / 100 / STEPS; let anchor = sc.iv / 100, x = Math.log(S0), v = anchor; const ev = sc.event, gp = sc.gap && { size: sc.gap.size, day: 1 + Math.floor(r() * (DAYS - 1)) }, marks = [];
  for (let i = 1; i <= STEPS; i++) {
    const open = i % DAY === 1 && i > 1, day = Math.floor((i - 1) / DAY); let z = gauss(r) * sg * (open ? Math.sqrt(1 + NIGHT) : 1) + dr;
    if (sc.pull) z -= sc.pull * (x - Math.log(S0));
    if (gp && open && day === gp.day) { z += (r() < .5 ? -1 : 1) * gp.size / 100 * (.7 + r() * .6); marks.push({ i, t: 'Opened far from last night' }); }
    if (ev && i === ev.day * DAY + 12) { z += gauss(r) * ev.jump / 100; anchor = ev.after / 100; v = anchor * 1.05; marks.push({ i, t: ev.name }); }
    x += z;
    // fear rises when the market drops, and drifts back to its usual level
    v += (anchor - v) * .02 - z * 1.3 + gauss(r) * v * .004; v = Math.max(.06, Math.min(.75, v));
    if (sc.ramp && !(ev && i > ev.day * DAY)) anchor += sc.ramp / 100 / STEPS;
    S.push(Math.exp(x)); iv.push(v);
  }
  return { S: S.map(s => Math.round(s * 20) / 20), iv, marks, seed, from: (sc.from || 0) };
}
const strikes = (S, n) => { const a = Math.round(S / GAP) * GAP, o = []; for (let k = -n; k <= n; k++) o.push(a + k * GAP); return o; };

/* legs: {k:'C'|'P'|'F', K, side:1|-1, lots, entry} */
const units = l => l.side * l.lots * LOT;
const valueAt = (legs, S, iv, i) => legs.reduce((a, l) => a + units(l) * price(l.k, l.K, S, iv, T(i)), 0);
const atEnd = (legs, S) => legs.reduce((a, l) => a + units(l) * (price(l.k, l.K, S, .1, 0) - l.entry), 0);
function shape(legs) {
  if (!legs.length) return null;
  const ks = [...new Set(legs.filter(l => l.k !== 'F').map(l => l.K))].sort((a, b) => a - b), up = legs.reduce((a, l) => a + (l.k === 'P' ? 0 : units(l)), 0), pts = [0, ...ks], ys = pts.map(p => atEnd(legs, p));
  const top = (ks[ks.length - 1] || legs[0].entry) , max = up > 0 ? Infinity : Math.max(...ys), min = up < 0 ? -Infinity : Math.min(...ys), be = [];
  const P = [...pts, top * 3], Y = P.map(p => atEnd(legs, p));
  for (let i = 1; i < P.length; i++) if ((Y[i - 1] < 0) !== (Y[i] < 0)) be.push(P[i - 1] + (P[i] - P[i - 1]) * (-Y[i - 1]) / (Y[i] - Y[i - 1]));
  // a loss that needs the index to reach zero is as good as open ended for a one week trade
  const hugeDown = legs.reduce((a, l) => a + (l.k === 'C' ? 0 : l.k === 'P' ? -units(l) : units(l)), 0) > 0;
  return { max, min, be, openUp: up < 0, openDown: hugeDown, open: up < 0 || hugeDown };
}
// how likely it is to end in profit, if the fear level is right about the size of moves
function chance(legs, S, iv, i) { const s = iv * Math.sqrt(T(i)); if (s <= 0) return atEnd(legs, S) > 0 ? 1 : 0; let p = 0, w = 0; for (let z = -4.5; z <= 4.5; z += .015) { const q = pdf(z); w += q; if (atEnd(legs, S * Math.exp(z * s - s * s / 2)) > 0) p += q; } return p / w; }
// money the broker would block: the worst loss in a 6% move either way with a fear jump, plus a buffer on short legs. Never more than the true worst case.
function margin(legs, S, iv, i) {
  if (!legs.length) return 0; const now = valueAt(legs, S, iv, i); let worst = 0;
  for (let m = -.06; m <= .0601; m += .01) for (const q of [.85, 1.25]) worst = Math.max(worst, now - valueAt(legs, S * (1 + m), iv * q, i));
  const sh = shape(legs), short = legs.reduce((a, l) => a + (l.side < 0 || l.k === 'F' ? l.lots : 0), 0); if (!short) return 0;
  const need = worst + short * LOT * S * .02; return sh.open ? need : Math.min(need, Math.max(0, -sh.min) + Math.max(0, -legs.reduce((a, l) => a + units(l) * l.entry, 0)));
}
// 20 rupees an order, transaction tax on the selling side (options 0.15% of premium, futures 0.05%), and about 0.05% of premium for the rest
const cost = (l, px, side) => { const v = px * l.lots * LOT; return 20 * 1.18 + (l.k === 'F' ? (side < 0 ? v * .0005 : 0) + v * .00003 : (side < 0 ? v * .0015 : 0) + v * .0005); };
const greekSum = (legs, S, iv, i) => { const o = { delta: 0, gamma: 0, theta: 0, vega: 0 }; for (const l of legs) { const g = greeks(l.k, l.K, S, iv, T(i)); for (const k in o) o[k] += g[k] * units(l); } return o; };
// split one step's change into the move, the change in fear and the time that passed. The three always add up to the whole.
function split(legs, a, b) { const v0 = valueAt(legs, a.S, a.iv, a.i), v1 = valueAt(legs, b.S, a.iv, a.i), v2 = valueAt(legs, b.S, b.iv, a.i), v3 = valueAt(legs, b.S, b.iv, b.i); return { move: v1 - v0, fear: v2 - v1, time: v3 - v2 }; }

const api = { DAY, NIGHT, DAYS, STEPS, LOT, GAP, CASH, rng, T, left, volAt, price, greeks, tick, ask, bid, week, strikes, units, valueAt, atEnd, shape, chance, margin, cost, greekSum, split };
if (typeof module !== 'undefined') module.exports = api; else root.ED = api;
})(typeof window !== 'undefined' ? window : globalThis);
