// run: node floor.test.js   The books must balance on every tick, whatever is traded.
const E = require('./engine.js'), Floor = require('./floor.js'); global.window = {}; require('./data.js'); const D = window.DATA; let bad = 0, runs = 0, fills = 0, rej = 0, calls = 0;
for (const sc of D.situations) for (let s = 0; s < 40; s++) {
  const w = new Floor(sc, 'x' + s), r = E.rng(sc.id + s); runs++; let guard = 0;
  while (!w.done && guard++ < 5000) {
    if (r() < .02) { const a = Math.round(w.px / 50) * 50, l = { k: r() < .06 ? 'F' : r() < .5 ? 'C' : 'P', K: a + Math.round((r() - .5) * 14) * 50, side: r() < .5 ? 1 : -1, lots: 1 + Math.floor(r() * 3) }; if (l.k === 'F') l.K = 0; const u = r();
      if (u < .6) (w.market([l]) ? rej++ : fills++); else w.rest(l, u < .8 ? 'Limit' : 'Stop', Math.max(.05, w.mid(l) * (.9 + r() * .2))); if (r() < .2) w.plan(r() * 30000, r() * 30000); if (r() < .1) w.closeAll(); if (r() < .1 && w.orders[0]) w.cancel(w.orders[0].id); }
    w.tick(); const A = w.attr, sum = A.move + A.fear + A.time + A.cost; if (Math.abs(sum - (w.done ? w.final : w.pnl())) > 1) { bad++; if (bad < 4) console.log('off', sc.id, s, w.t, sum, w.pnl()); break; }
    if (s === 0 && w.n === 0 && !w.done) { const z = new Floor(sc, 'x0', JSON.parse(JSON.stringify(w.pack()))); if (Math.abs(z.pnl() - w.pnl()) > .01) { bad++; console.log('restore', sc.id, w.i); } }
  }
  if (w.hit === 'call') calls++; if (!w.done) { bad++; console.log('never ended', sc.id); }
  w.C.forEach((c, i) => { if (c.l > Math.min(c.o, c.c) || c.h < Math.max(c.o, c.c) || c.c !== w.wk.S[i + 1]) bad++; });
}
console.log({ runs, fills, rej, calls, bad }); process.exitCode = bad ? 1 : 0;
