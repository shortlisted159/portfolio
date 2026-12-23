/* Expiry Day: the page. engine.js has the market, data.js the words. */
(function () {
'use strict';
const E = window.ED, D = window.DATA, $ = s => document.querySelector(s), NAMES = { C: 'Call', P: 'Put', F: 'Index' };
const DAYN = ['Wed', 'Thu', 'Fri', 'Mon', 'Tue'], KEY = 'expiryday.v1';
const h = (t, a, ...k) => { const n = document.createElement(t); for (const i in a || {}) { const v = a[i]; if (v == null || v === false) continue; if (i === 'class') n.className = v; else if (i === 'html') n.innerHTML = v; else if (i.startsWith('on')) n[i] = v; else n.setAttribute(i, v === true ? '' : v); } for (const c of k.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : String(c)); return n; };
const rs = (x, sign) => { if (x === Infinity || x === -Infinity) return 'No limit'; const v = Math.round(Math.abs(x)); return (x < 0 && v ? '−' : sign && v ? '+' : '') + '₹' + v.toLocaleString('en-IN'); };
const n0 = x => Math.round(x).toLocaleString('en-IN'), tone = x => x > .5 ? 'up' : x < -.5 ? 'dn' : '';
const when = i => { if (i < 1) return 'Wed 9:15'; const d = Math.floor((i - 1) / E.DAY), m = 555 + 15 * (i - d * E.DAY); return DAYN[d] + ' ' + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
let store = { past: [], done: {}, less: {} }; try { store = Object.assign(store, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };
let view = 'home', W = null, lesson = null, timer = null, build = null, last = null;

/* ---------- the week being played ---------- */
function start(sc, seed) {
  clearInterval(timer); timer = null; const s = seed || Math.random().toString(36).slice(2, 8), wk = E.week(sc, sc.id + s), i = wk.from;
  W = { sc, seed: s, wk, i, cash: E.CASH, legs: [], opens: [], attr: { move: 0, fear: 0, time: 0, cost: 0 }, low: 0, peak: 0, closedAt: null, through: false, stop: null, goal: null, hit: null, done: false, curve: [] };
  if (sc.own) W.legs.push({ k: 'F', K: 0, side: 1, lots: 1, entry: wk.S[i], own: true });
  build = { view: null, legs: [], stop: '', goal: '', name: '', mult: 1 }; go('desk');
}
const S = () => W.wk.S[W.i], IV = () => W.wk.iv[W.i], mid = l => E.price(l.k, l.K, S(), IV(), E.T(W.i));
const optVal = legs => legs.reduce((a, l) => a + (l.k === 'F' ? E.units(l) * (S() - l.entry) : E.units(l) * mid(l)), 0);
const equity = () => W.cash + optVal(W.legs), pnl = () => equity() - E.CASH;
const quote = (l, side) => side > 0 ? E.ask(l.k, mid(l)) : E.bid(l.k, mid(l));
function trade(legs, side) { // side 1 opens, -1 closes
  for (const l of legs) { const s = l.side * side, px = quote(l, s), c = E.cost(l, px, s); W.cash -= c; W.attr.cost -= c + Math.abs(px - mid(l)) * l.lots * E.LOT; if (side > 0) l.entry = px; if (l.k === 'F') { if (side < 0) W.cash += E.units(l) * (px - l.entry); } else W.cash -= s * px * l.lots * E.LOT; }
}
const priced = legs => legs.map(l => ({ ...l, lots: l.lots * build.mult, entry: quote(l, l.side) }));
const need = legs => E.margin(legs, S(), IV(), W.i), free = () => W.cash - need(W.legs) + W.legs.reduce((a, l) => a + (l.k === 'F' ? E.units(l) * (S() - l.entry) : 0), 0);
function place() {
  const legs = priced(build.legs), all = [...W.legs, ...legs], sh = E.shape(all), g = E.greekSum(all, S(), IV(), W.i);
  W.stop = +build.stop > 0 ? +build.stop : null; W.goal = +build.goal > 0 ? +build.goal : null; W.hit = null;
  W.opens.push({ i: W.i, name: build.name || 'Your own trade', capped: !sh.open, worst: -sh.min, delta: g.delta, theta: g.theta, vega: g.vega, stop: !!W.stop, iv: IV() });
  trade(legs, 1); W.legs = all; W.closedAt = null; build = { view: null, legs: [], stop: '', goal: '', name: '', mult: 1 }; mark(); draw(); scrollTo({ top: 0, behavior: 'smooth' });
}
function closeAll(why) { const mine = W.legs.filter(l => !l.own); if (!mine.length) return; trade(mine, -1); W.legs = W.legs.filter(l => l.own); W.closedAt = W.i; W.hit = why || null; mark(); }
function mark() { const p = pnl(); W.low = Math.min(W.low, p); W.peak = Math.max(W.peak, p); W.curve.push([W.i, p]); }
function step() {
  if (W.i >= E.STEPS) return false; const a = { S: S(), iv: IV(), i: W.i }, q = W.legs.length ? E.split(W.legs, a, { S: W.wk.S[W.i + 1], iv: W.wk.iv[W.i + 1], i: W.i + 1 }) : null;
  if (q) for (const k in q) W.attr[k] += q[k];
  const ev = W.sc.event; if (ev && W.i + 1 === ev.day * E.DAY + 12 && W.legs.some(l => l.k !== 'F')) W.through = true;
  W.i++; mark(); const p = pnl(), open = W.legs.some(l => !l.own);
  if (open && W.i < E.STEPS) { if (W.stop && p <= -W.stop) { closeAll('stop'); return false; } if (W.goal && p >= W.goal) { closeAll('goal'); return false; } }
  if (W.i === E.STEPS) { finish(); return false; } return true;
}
function play(n) { if (timer) return; let k = 0; const fast = matchMedia('(prefers-reduced-motion: reduce)').matches; timer = setInterval(() => { const more = step(); if (!more || ++k >= n) { clearInterval(timer); timer = null; } draw(); }, fast ? 0 : n > 30 ? 45 : 80); draw(); }
function finish() {
  for (const l of W.legs) { const v = E.price(l.k, l.K, S(), IV(), 0); if (l.k === 'F') { W.cash += E.units(l) * (S() - l.entry); continue; } W.cash += E.units(l) * v; if (l.side > 0 && v > 0) { const t = v * l.lots * E.LOT * .0015; W.cash -= t; W.attr.cost -= t; } }
  W.held = W.legs.some(l => !l.own); W.legs = []; done();
}
function done() {
  if (W.done) return; W.done = true; const p = W.cash - E.CASH; W.final = p; W.ok = !!(W.sc.ok && W.sc.ok(W));
  if (W.opens.length) { store.past.unshift({ id: W.sc.id, n: W.sc.n, p: Math.round(p), ok: W.ok, at: new Date().toLocaleDateString('en-CA'), m: notes().filter(x => x.bad).map(x => x.k) }); store.past = store.past.slice(0, 200); if (W.ok) store.done[W.sc.id] = true; save(); }
}

/* ---------- what went right and wrong ---------- */
function notes() {
  const o = [], A = W.attr, add = (k, b, t, bad) => o.push({ k, b, t, bad }), O = W.opens; if (!O.length) return o; const worst = Math.max(...O.map(x => x.worst)), gross = Math.abs(A.move) + Math.abs(A.fear) + Math.abs(A.time);
  if (O.some(x => !x.capped)) add('open', 'Your loss had no limit', 'A single bad night could have cost far more than this trade could ever earn. Buying one further option on the open side fixes that.', true);
  else if (worst > E.CASH * .03) add('size', 'The position was large', `You could have lost ${rs(worst)}, which is ${Math.round(worst / E.CASH * 100)}% of your money, on one idea.`, true);
  if (W.hit === 'stop' && W.final < -W.stop * 1.15) add('slip', 'Your loss limit slipped', `You set ${rs(W.stop)} and lost ${rs(-W.final)}. When the market jumps, a limit closes you at the next price, not at your price.`, false);
  if (O[0].vega > 0 && A.fear < 0 && -A.fear > gross * .25) add('fear', 'You paid for fear', `Fear was ${(O[0].iv * 100).toFixed(1)} when you bought. As it fell, your options lost ${rs(-A.fear)}, whatever the index did.`, true);
  if (A.time < 0 && A.move > 0 && -A.time > A.move) add('time', 'Right, but too slow', `The move earned you ${rs(A.move)}. Waiting for it cost ${rs(-A.time)}.`, true);
  if (W.peak > 3000 && W.peak - W.final > W.peak * .6) add('gave', 'You gave a gain back', `At one point you were up ${rs(W.peak)}. A profit target would have closed it for you.`, true);
  if (O.length > 3) add('many', 'A lot of trades', `${O.length} trades in one week. Fees and price gaps took ${rs(-A.cost)}.`, true);
  else if (-A.cost > 400 && -A.cost > Math.abs(W.final) * .5) add('cost', 'Costs mattered', `Fees and the gap between buying and selling prices took ${rs(-A.cost)}. On small trades that decides the result.`, true);
  if (O.every(x => !x.stop) && (O.some(x => !x.capped) || worst > 10000)) add('stop', 'No loss limit', 'Decide the exit before you enter. It is much harder once the money is moving.', true);
  if (O.every(x => x.capped)) add('good1', 'You always knew your worst case', `Every trade had a capped loss, and the largest was ${rs(worst)}.`, false);
  if (W.hit === 'stop') add('good2', 'You kept to your exit', 'The loss limit closed the trade, and you did not have to argue with yourself.', false);
  return [...o.filter(x => x.bad).slice(0, 3), ...o.filter(x => !x.bad).slice(0, 2)];
}

/* ---------- drawings ---------- */
const sg = v => h('b', { class: tone(v), style: 'white-space:nowrap' }, rs(v, 1));
const NS = 'http://www.w3.org/2000/svg', sv = (t, a, x) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (x != null) n.textContent = x; return n; };
function weekChart() {
  const w = innerWidth < 600 ? 350 : 640, H = w < 600 ? 210 : 250, L = 4, R = 66, T = 12, B = 26, from = W.wk.from, pts = W.wk.S.slice(from, W.i + 1), s0 = pts[0], sd = s0 * Math.max(.0125, W.sc.iv / 100 * Math.sqrt(E.T(from)) * 1.15), lo = Math.min(...pts, s0 - sd), hi = Math.max(...pts, s0 + sd), span = E.STEPS - from;
  const X = i => L + (i - from) / span * (w - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B), g = sv('svg', { viewBox: `0 0 ${w} ${H}`, role: 'img', 'aria-label': `The index over the week. Now ${n0(S())}.` });
  for (let d = Math.floor((from) / E.DAY); d < 5; d++) { const x = X(Math.max(from, d * E.DAY)); if (d % 2) g.append(sv('rect', { x, y: T, width: X((d + 1) * E.DAY) - x, height: H - T - B, fill: '#EDF3F8' })); g.append(sv('text', { x: x + 6, y: H - 7 }, DAYN[d])); }
  const ev = W.sc.event; if (ev) { const x = X(ev.day * E.DAY + 12); g.append(sv('line', { x1: x, x2: x, y1: T, y2: H - B, stroke: '#435770', 'stroke-dasharray': '3 4' }), sv('text', { x: x + 5, y: T + 14 }, ev.name)); }
  const legs = W.legs.length || build.legs.length ? [...W.legs, ...priced(build.legs)] : [], sh = !W.done && E.shape(legs); if (sh) for (const b of sh.be) if (b > lo && b < hi) g.append(sv('line', { x1: L, x2: w - R, y1: Y(b), y2: Y(b), stroke: '#0B7A4B', 'stroke-width': 1.5, 'stroke-dasharray': '6 5' }), sv('text', { x: L + 4, y: Y(b) - 5, style: 'fill:#0B7A4B' }, 'break-even ' + n0(b)));
  g.append(sv('path', { d: pts.map((v, k) => (k ? 'L' : 'M') + X(from + k).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''), fill: 'none', stroke: '#0C2340', 'stroke-width': 2.6, 'stroke-linejoin': 'round' }), sv('circle', { cx: X(W.i), cy: Y(S()), r: 5, fill: '#0C2340' }), sv('text', { x: Math.min(X(W.i) + 9, w - R + 4), y: Y(S()) + 5, style: 'fill:#0C2340;font-weight:700;font-size:15px' }, n0(S())));
  return g;
}
function payoff(legs) {
  const w = innerWidth < 600 ? 340 : 640, H = w < 600 ? 230 : 280, L = 6, R = 6, T = 26, B = 28, s = S(), ks = legs.filter(l => l.k !== 'F').map(l => l.K), sd = s * Math.max(.02, IV() * Math.sqrt(E.T(W.i)) * 2.1), lo = Math.min(s - sd, ...ks.map(k => k - 100)), hi = Math.max(s + sd, ...ks.map(k => k + 100)), N = 160, xs = [...new Set([...Array(N + 1).keys()].map(i => lo + (hi - lo) * i / N).concat(ks, (E.shape(legs) || { be: [] }).be.filter(b => b > lo && b < hi)))].sort((a, b) => a - b);
  const cost = legs.reduce((a, l) => a + E.units(l) * l.entry, 0), end = xs.map(x => E.atEnd(legs, x)), now = xs.map(x => E.valueAt(legs, x, IV(), W.i) - cost); let mx = Math.max(...end, ...now, 1), mn = Math.min(...end, ...now, -1); mx *= 1.08; mn *= 1.08;
  const X = v => L + (v - lo) / (hi - lo) * (w - L - R), Y = v => T + (mx - v) / (mx - mn) * (H - T - B), z = Y(0), g = sv('svg', { viewBox: `0 0 ${w} ${H}`, role: 'img', 'aria-label': 'Profit or loss at each index level', style: 'touch-action:none;cursor:ew-resize' });
  const area = (sign, col) => { let d = `M${X(xs[0])} ${z}`; xs.forEach((x, i) => d += `L${X(x).toFixed(1)} ${Y(sign * Math.max(0, sign * end[i])).toFixed(1)}`); g.append(sv('path', { d: d + `L${X(xs[xs.length - 1])} ${z}Z`, fill: col })); };
  area(1, '#BFE3D0'); area(-1, '#F8CDB6'); g.append(sv('line', { x1: L, x2: w - R, y1: z, y2: z, stroke: '#0C2340', 'stroke-width': 1.2 }));
  const ln = (a, o) => g.append(sv('path', { d: xs.map((x, i) => (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(a[i]).toFixed(1)).join(''), fill: 'none', ...o })); ln(now, { stroke: '#1553B7', 'stroke-width': 2, 'stroke-dasharray': '6 5' }); ln(end, { stroke: '#0C2340', 'stroke-width': 3, 'stroke-linejoin': 'round' });
  const cur = sv('line', { y1: T, y2: H - B, stroke: '#0C2340', 'stroke-width': 1.5 }), lab = sv('text', { y: 16, style: 'fill:#0C2340;font-weight:700;font-size:15px' }), bot = sv('text', { y: H - 8, style: 'fill:#0C2340;font-weight:600' }); g.append(cur, lab, bot);
  const out = h('p', { class: 'num', 'aria-live': 'off', style: 'margin:8px 0 0;font-size:16px' });
  const at = v => { v = Math.max(lo, Math.min(hi, v)); const x = X(v), a = E.atEnd(legs, v), b = E.valueAt(legs, v, IV(), W.i) - cost, anc = x < 90 ? 'start' : x > w - 90 ? 'end' : 'middle'; cur.setAttribute('x1', x); cur.setAttribute('x2', x); for (const t of [lab, bot]) { t.setAttribute('x', x); t.setAttribute('text-anchor', anc); } lab.textContent = rs(a, 1); bot.textContent = n0(v); out.replaceChildren('If the index is at ' + n0(v) + ': ', h('b', { class: tone(a) }, rs(a, 1)), ' on the last day, ', h('b', { class: tone(b) }, rs(b, 1)), ' right now.'); };
  const mv = e => { const r = g.getBoundingClientRect(); at(lo + ((e.clientX - r.left) / r.width * w - L) / (w - L - R) * (hi - lo)); }; g.onpointerdown = e => { g.setPointerCapture(e.pointerId); mv(e); }; g.onpointermove = e => { if (e.pointerType === 'mouse' || e.buttons) mv(e); }; at(s);
  return h('div', {}, g, out, h('p', { class: 'soft', style: 'font-size:15px;margin:2px 0 0' }, 'Drag across the picture. Solid line: the last day. Dashed line: today.'));
}
const bars = A => { const R = [['Index moved', A.move], ['Fear changed', A.fear], ['Time passed', A.time], ['Fees and gaps', A.cost]], m = Math.max(1, ...R.map(r => Math.abs(r[1]))); return h('div', { class: 'why num' }, R.map(([n, v]) => h('div', {}, h('span', {}, n), h('i', {}, h('u', { style: `background:var(--${v < 0 ? 'dn' : 'up'});width:${Math.abs(v) / m * 50}%;${v < 0 ? 'right' : 'left'}:50%` })), h('b', { class: tone(v) }, rs(v, 1))))); };

/* ---------- the desk ---------- */
const label = l => l.k === 'F' ? 'Index' : n0(l.K) + ' ' + NAMES[l.k].toLowerCase();
function choose(t) { const a = Math.round(S() / E.GAP) * E.GAP; build.legs = t[4].map(([k, o, s]) => ({ k, K: k === 'F' ? 0 : a + o * E.GAP, side: s, lots: 1 })); build.name = t[2]; build.view = t[1]; }
function builder() {
  const c = h('section', { class: 'card' }), open = W.legs.length > 0, legs = priced(build.legs);
  if (!build.legs.length) {
    c.append(h('h2', {}, open ? 'Add to your trade' : 'What do you think happens?'), h('div', { class: 'views' }, D.views.map(([k, n]) => h('button', { 'aria-pressed': String(build.view === k), onclick: () => { build.view = k; draw(); } }, n))));
    if (build.view) D.trades.filter(t => t[1] === build.view && !(W.sc.own && t[0] === 'protect')).forEach(t => c.append(h('button', { class: 'opt', onclick: () => { choose(t); draw(); } }, h('b', {}, t[2]), h('span', {}, t[3]))));
    c.append(chain()); return c;
  }
  const all = [...W.legs, ...legs], sh = E.shape(all), g = E.greekSum(all, S(), IV(), W.i), paid = legs.reduce((a, l) => a + (l.k === 'F' ? 0 : E.units(l) * l.entry), 0), blocked = need(all), after = free() + need(W.legs) - blocked - paid - legs.reduce((a, l) => a + E.cost(l, l.entry, l.side), 0), p = E.chance(all, S(), IV(), W.i);
  c.append(h('div', { style: 'display:flex;justify-content:space-between;gap:12px;align-items:center;margin-bottom:10px' }, h('h2', {}, build.name || 'Your own trade'), h('button', { class: 'link', onclick: () => { build.legs = []; build.name = ''; build.mult = 1; draw(); } }, 'Start over')));
  build.legs.forEach((l, i) => c.append(h('div', { class: 'leg num' }, h('button', { class: 'side ' + (l.side > 0 ? 'b1' : 's1'), 'aria-label': (l.side > 0 ? 'Buying' : 'Selling') + '. Press to switch', onclick: () => { l.side *= -1; build.name = ''; draw(); } }, l.side > 0 ? 'Buy' : 'Sell'),
    h('div', { class: 'mid' }, l.k === 'F' ? h('b', {}, 'The index at ' + n0(legs[i].entry)) : h('span', { class: 'st' }, h('button', { 'aria-label': 'Lower strike', onclick: () => { l.K -= E.GAP; draw(); } }, '−'), h('b', {}, n0(l.K)), h('button', { 'aria-label': 'Higher strike', onclick: () => { l.K += E.GAP; draw(); } }, '+')), l.k !== 'F' && h('span', { class: 'px' }, h('b', {}, NAMES[l.k]), h('br'), legs[i].entry.toFixed(legs[i].entry < 10 ? 2 : 1)),
      l.lots > 1 && h('span', {}, '× ' + l.lots)),
    h('button', { class: 'x', 'aria-label': 'Remove ' + label(l), onclick: () => { build.legs.splice(i, 1); build.name = ''; draw(); } }, '×'))));
  c.append(h('div', { class: 'leg num', style: 'grid-template-columns:1fr auto' }, h('span', {}, h('b', {}, 'Size'), ` (one lot is ${E.LOT} units)`), h('span', { class: 'st' }, h('button', { 'aria-label': 'Fewer lots', onclick: () => { build.mult = Math.max(1, build.mult - 1); draw(); } }, '−'), h('b', {}, build.mult + (build.mult > 1 ? ' lots' : ' lot')), h('button', { 'aria-label': 'More lots', onclick: () => { build.mult = Math.min(50, build.mult + 1); draw(); } }, '+'))));
  c.append(h('div', { style: 'margin-top:14px' }, payoff(all)), h('div', { class: 'facts num' }, [['Most you can make', rs(sh.max), 'up'], ['Most you can lose', sh.openUp ? 'No limit' : rs(sh.min), 'dn'], ['Break-even', sh.be.length ? sh.be.map(n0).join(' and ') : 'None', ''], ['Chance of profit', Math.round(p * 100) + '%', ''], [paid >= 0 ? 'You pay now' : 'You are paid now', rs(Math.abs(paid)), ''], ['Broker blocks', rs(blocked), '']].map(([a, b, t]) => h('div', {}, h('span', {}, a), h('b', { class: t }, b)))));
  if (sh.open) c.append(h('p', { class: 'warn' }, sh.openUp && sh.openDown ? 'A big move either way has no safety net.' : sh.openUp ? 'A big rise has no safety net.' : 'A big fall has almost no safety net.', ' Buying a further option on that side would cap it.'));
  c.append(h('div', { class: 'say num' }, h('p', {}, 'If the index rises 100 points today: ', sg(g.delta * 100 + g.gamma * 5000)), h('p', {}, 'If it falls 100 points today: ', sg(-g.delta * 100 + g.gamma * 5000)), h('p', {}, 'If a day passes and nothing happens: ', sg(g.theta)), h('p', {}, 'If fear goes up by 1: ', sg(g.vega))));
  const inp = (k, t) => h('label', {}, t, h('input', { type: 'number', inputmode: 'numeric', min: 0, step: 500, placeholder: 'none', value: build[k], oninput: e => { build[k] = e.target.value; } }));
  c.append(...[h('div', { class: 'plan' }, inp('stop', 'Close if I am down ₹'), inp('goal', 'Close if I am up ₹')), after < 0 && h('p', { class: 'warn' }, `You are ${rs(-after)} short. Use fewer lots, or cap the loss so the broker blocks less.`), h('button', { class: 'b', style: 'width:100%', disabled: after < 0, onclick: place }, 'Place this trade'), chain()].filter(Boolean)); return c;
}
function chain() {
  const s = S(), t = E.T(W.i), a = Math.round(s / E.GAP) * E.GAP, d = h('details', { ontoggle: e => { build.open = e.target.open; } }, h('summary', {}, 'Pick from the option chain')); if (build.open) d.open = true;
  const g = h('div', { class: 'chain num' }, ['Calls', '', '', '', 'Puts', 'Sell', 'Buy', 'Strike', 'Buy', 'Sell'].map(x => h('span', { class: 'h' }, x)));
  const cell = (k, K, side) => { const l = { k, K, side, lots: 1 }, px = quote(l, side), itm = k === 'C' ? K < s : K > s; return h('button', { class: (side > 0 ? 'by' : 'sl') + (itm ? ' itm' : ''), 'aria-label': `${side > 0 ? 'Buy' : 'Sell'} ${n0(K)} ${NAMES[k]} at ${px}`, onclick: () => { const q = build.legs.find(x => x.k === k && x.K === K); if (q && q.side === side) q.lots++; else if (q) build.legs = build.legs.filter(x => x !== q); else if (build.legs.length < 6) build.legs.push(l); build.name = ''; draw(); } }, px < 10 ? px.toFixed(2) : px.toFixed(1)); };
  for (const K of E.strikes(s, 8)) g.append(cell('C', K, -1), cell('C', K, 1), h('span', { class: 'k' + (K === a ? ' atm' : '') }, n0(K)), cell('P', K, 1), cell('P', K, -1));
  d.append(h('p', { class: 'soft', style: 'font-size:15px' }, `Calls on the left, puts on the right. Darker cells already have value. One lot is ${E.LOT} units. Tap to add, up to 6.`), g); return d;
}
function book() {
  const p = pnl(), c = h('section', { class: 'card num' }), mine = W.legs.filter(l => !l.own);
  c.append(h('div', { class: 'soft' }, W.legs.length ? 'Your money this week' : 'Trade closed'), h('div', { class: 'big ' + tone(p) }, rs(p, 1)));
  if (W.hit) c.append(h('p', { style: 'margin:8px 0 0' }, W.hit === 'stop' ? 'Your loss limit closed the trade.' : 'Your profit target closed the trade.'));
  c.append(bars(W.attr)); W.legs.forEach(l => c.append(h('div', { style: 'display:flex;justify-content:space-between;border-top:1px solid var(--ln);padding:10px 0' }, h('span', {}, (l.side > 0 ? 'Bought ' : 'Sold ') + l.lots + ' × ' + label(l) + (l.own ? ' (yours to keep)' : '')), h('b', { class: tone(E.units(l) * (mid(l) - l.entry)) }, rs(E.units(l) * (mid(l) - l.entry), 1)))));
  if (mine.length) { const plan = [W.stop && 'down ' + rs(W.stop), W.goal && 'up ' + rs(W.goal)].filter(Boolean).join(' or '); c.append(h('p', { class: 'soft', style: 'font-size:16px;margin:10px 0 0' }, plan ? `Closes by itself when you are ${plan}.` : 'No automatic exit is set.'), h('div', { class: 'row' }, h('button', { class: 'b q', disabled: !!timer, onclick: () => { closeAll(); draw(); } }, 'Close it now')), h('details', {}, h('summary', {}, 'Show the payoff'), payoff(W.legs))); }
  return c;
}
function desk() {
  const s0 = W.wk.S[W.wk.from], ch = S() - s0, L = h('div'), R = h('div'), lastDay = W.i > 100, k = W.i < 1 ? 0 : W.i - Math.floor((W.i - 1) / E.DAY) * E.DAY, fear = IV() * 100;
  L.append(h('section', { class: 'card' }, h('div', { class: 'tape num' }, h('strong', {}, n0(S())), h('span', { class: tone(ch) }, (ch < 0 ? '−' : '+') + n0(Math.abs(ch)) + ' this week'), h('span', {}, 'Fear ', h('b', {}, fear.toFixed(1)), fear < 11 ? ' (very low)' : fear < 15 ? ' (normal)' : fear < 20 ? ' (raised)' : ' (high)'), h('span', { class: 'soft' }, W.done ? 'Week over' : when(W.i))), h('div', { style: 'margin-top:12px' }, weekChart()),
    !W.done && h('div', { class: 'play' }, h('button', { class: 'b q', disabled: !!timer, onclick: () => play(4) }, 'Play 1 hour'), lastDay ? h('button', { class: 'b q', disabled: !!timer, onclick: () => play(1) }, '15 minutes') : h('button', { class: 'b q', disabled: !!timer, onclick: () => play(E.DAY - k + 1) }, 'Next morning'), h('button', { class: 'b', disabled: !!timer, onclick: () => play(999) }, 'To the end'))));
  if (W.done) return h('div', { class: 'desk' }, L, h('div', {}, review()));
  L.append(h('section', { class: 'card' }, h('h3', {}, W.sc.n), h('p', { style: 'margin:6px 0 0' }, W.sc.b), h('p', { style: 'margin:10px 0 0' }, h('b', {}, 'Your aim: '), W.sc.goal)));
  if (W.opens.length || W.legs.length) { const b = book(); innerWidth < 900 ? L.insertBefore(b, L.children[1]) : R.append(b); if (W.opens.length && !W.legs.some(l => !l.own)) b.append(h('div', { class: 'row' }, h('button', { class: 'b', disabled: !!timer, onclick: () => { while (step()); if (!W.done) finish(); draw(); } }, 'See how the week ended'))); }
  if (!timer) R.append(builder()); return h('div', { class: 'desk' }, L, R);
}
function review() {
  const c = h('section', { class: 'card num' }); if (!W.opens.length) { c.append(h('h2', {}, 'You sat this one out'), h('p', { style: 'margin-top:8px' }, 'Not trading is a decision too. The index went from ' + n0(W.wk.S[W.wk.from]) + ' to ' + n0(S()) + '.')); }
  else { c.append(h('h2', {}, 'How it went'), h('div', { class: 'big ' + tone(W.final), style: 'margin-top:10px' }, rs(W.final, 1)), h('p', { style: 'margin:6px 0 0' }, h('b', { class: W.ok ? 'up' : 'dn' }, W.ok ? 'Aim met. ' : 'Aim missed. '), W.sc.goal), h('h3', { style: 'margin-top:20px' }, 'Where the money came from'), bars(W.attr), h('ul', { class: 'notes' }, notes().map(n => h('li', {}, h('b', { class: n.k === 'slip' ? '' : n.bad ? 'dn' : 'up' }, n.b), n.t)))); }
  c.append(h('div', { class: 'row' }, h('button', { class: 'b', onclick: () => start(W.sc, W.seed) }, 'Same week again'), h('button', { class: 'b q', onclick: () => start(W.sc) }, 'New prices'), h('button', { class: 'b q', onclick: () => go('home') }, 'Another situation')), h('p', { class: 'soft', style: 'font-size:15px;margin:14px 0 0' }, 'Playing the same prices again shows what a different choice would have done. One week proves little: a good trade can lose and a bad one can win.')); return c;
}

/* ---------- other pages ---------- */
function home() {
  const n = Object.keys(store.done).length, first = D.situations.find(s => !store.done[s.id]) || D.situations[0];
  return h('div', {}, h('div', { class: 'hero' }, h('div', {}, h('h1', {}, 'Lose pretend money first.'), h('p', { style: 'margin-top:18px' }, 'Trade one option week in about five minutes. Then see exactly what made or lost the money: the move, the fear, or the time.'), h('button', { class: 'b', onclick: () => start(first) }, n ? 'Next: ' + first.n : 'Start with a quiet week')), h('p', { class: 'fact', html: 'About 91% of individual traders in Indian equity derivatives lost money in the year to March 2025, by the regulator\'s own count. <a href="https://www.sebi.gov.in/sebi_data/attachdocs/jul-2025/1751900271726.pdf" target="_blank" rel="noopener">SEBI, July 2025</a>' })),
    h('h2', {}, 'Ten situations'), h('p', { class: 'soft', style: 'margin:6px 0 0' }, n ? n + ' of 10 aims met. ' : '', 'The prices are new each time you start one.'), h('div', { class: 'sit' }, D.situations.map(s => h('button', { onclick: () => start(s) }, h('h3', {}, s.n), store.done[s.id] ? h('em', {}, 'Aim met') : null, h('span', {}, s.b)))));
}
function learn() {
  if (!lesson) return h('div', { class: 'les' }, h('h2', {}, 'Eight short lessons'), h('p', { style: 'margin:8px 0 16px' }, 'One idea each, with a question. Then try it on the desk.'), h('div', { class: 'card', style: 'padding:4px 20px' }, D.lessons.map((l, i) => h('button', { class: 'opt', style: i ? null : 'border:0', onclick: () => { lesson = l; last = null; draw(); scrollTo(0, 0); } }, h('b', {}, l.n), store.less[l.id] && h('span', {}, 'Done')))));
  const l = lesson, c = h('div', { class: 'les' }, h('button', { class: 'link', onclick: () => { lesson = null; draw(); } }, 'All lessons'), h('h2', { style: 'font-size:36px;margin:6px 0 14px' }, l.n), l.t.map(x => h('p', { style: 'font-size:19px' }, x))), q = h('div', { class: 'card', style: 'margin-top:20px' }, h('h3', {}, l.q)), order = last ? last.order : l.a.map((_, i) => i).sort(() => Math.random() - .5); last = last || { order };
  q.append(h('div', { class: 'ans' }, order.map(i => h('button', { class: last.pick == null ? '' : i === 0 ? 'r' : i === last.pick ? 'n' : '', disabled: last.pick != null, onclick: () => { last.pick = i; if (i === 0) { store.less[l.id] = true; save(); } draw(); } }, l.a[i]))));
  if (last.pick != null) q.append(h('p', {}, h('b', {}, last.pick === 0 ? 'Yes. ' : 'Not quite. '), l.why), h('div', { class: 'row' }, h('button', { class: 'b', onclick: () => { start({ id: 'free', n: 'Try it', b: 'An ordinary week. The trade from the lesson is ready. Change the strikes and watch the picture.', goal: 'Place it, press play, and read where the money came from.', rv: 13, iv: 14, ok: w => w.opens.length > 0 }); choose(D.trades.find(t => t[0] === l.go)); draw(); } }, 'Try it on the desk'), h('button', { class: 'b q', onclick: () => { lesson = D.lessons[(D.lessons.indexOf(l) + 1) % D.lessons.length]; last = null; draw(); scrollTo(0, 0); } }, 'Next lesson')));
  c.append(q); return c;
}
const MIS = { open: 'Left the loss uncapped', size: 'Traded too large', fear: 'Bought when fear was high', time: 'Lost to time', gave: 'Gave a gain back', many: 'Traded too often', cost: 'Lost to costs', stop: 'Set no loss limit' };
function record() {
  const P = store.past, c = h('div', { class: 'les num', style: 'max-width:760px' }); if (!P.length) { c.append(h('h2', {}, 'Nothing here yet'), h('p', { style: 'margin-top:8px' }, 'Finish a week and it shows up here, with the mistakes you make most.'), h('button', { class: 'b', onclick: () => go('home') }, 'Pick a situation')); return c; }
  const sum = P.reduce((a, x) => a + x.p, 0), win = P.filter(x => x.p > 0), los = P.filter(x => x.p <= 0), av = a => a.length ? a.reduce((s, x) => s + x.p, 0) / a.length : 0, ct = {}; P.forEach(x => (x.m || []).forEach(m => ct[m] = (ct[m] || 0) + 1)); const top = Object.entries(ct).sort((a, b) => b[1] - a[1]).slice(0, 3);
  c.append(h('h2', {}, 'Your record'), h('div', { class: 'card', style: 'margin-top:14px' }, h('div', { class: 'big ' + tone(sum) }, rs(sum, 1)), h('div', { class: 'facts' }, [['Weeks played', P.length], ['Weeks up', win.length], ['Average gain', rs(av(win), 1)], ['Average loss', rs(av(los), 1)]].map(([a, b]) => h('div', {}, h('span', {}, a), h('b', {}, b)))), top.length && h('div', {}, h('h3', {}, 'What costs you most often'), h('table', { style: 'margin-top:8px' }, top.map(([k, n]) => h('tr', {}, h('td', {}, MIS[k] || k), h('td', {}, n + (n > 1 ? ' weeks' : ' week'))))))), h('div', { class: 'card' }, h('table', {}, h('tr', {}, h('th', {}, 'Week'), h('th', {}, 'Aim'), h('th', {}, 'Result')), P.slice(0, 30).map(x => h('tr', {}, h('td', {}, x.n), h('td', {}, x.ok ? 'Met' : 'Missed'), h('td', { class: tone(x.p) }, rs(x.p, 1)))))), h('button', { class: 'link', onclick: e => { if (e.target.dataset.sure) { store = { past: [], done: {}, less: {} }; save(); draw(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Press again to erase everything'; } } }, 'Erase my record')); return c;
}
function go(v) { if (v === 'desk' && !W) v = 'home'; clearInterval(timer); timer = null; view = v; draw(); scrollTo(0, 0); }
function draw() {
  const m = $('#main'), y = scrollY, f = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('aria-label'); m.replaceChildren({ home, desk, learn, record }[view]());
  if (f) { const t = [...m.querySelectorAll('[aria-label]')].find(x => x.getAttribute('aria-label') === f); if (t) t.focus({ preventScroll: true }); }
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', String(b.dataset.v === view))); if (Math.abs(scrollY - y) > 2) scrollTo(0, y);
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { if (b.dataset.v === 'learn') lesson = null; go(b.dataset.v); });
window.EDAPP = { get W() { return W; }, start, step, pnl, D }; draw();
})();
