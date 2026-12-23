/* node barb/test.js : drafts with the notes they should and should not get. Add one here before you change a rule. */
const B = require('./extension/engine.js');
const ids = t => [...new Set(B.read(t).marks.flatMap(m => m.why.map(w => w.id)))];
const SHOULD = [
  ["not X, it is Y", "It's not just a form, it's a game-changing experience.", "flip"],
  ["a drum roll", "We spent a year on this. Here's the thing: nobody asked for it.", "reveal"],
];
const CLEAN = [
  "UPI settles 650 million transactions a day. Miss one file at 11 pm and the books break.",
  "I asked the person who fixes it what he does first. He makes tea.",
  "We cut the steps from nine to four. Sign-ups went up by a fifth in two weeks.",
  "My flight was late, so I read the whole menu twice.",
];
let bad = 0; const say = (ok, t) => { console.log((ok ? 'ok   ' : 'FAIL ') + t); if (!ok) bad++; };
SHOULD.forEach(([n, t, id]) => say(ids(t).includes(id), `${n} is caught (${ids(t).join(', ') || 'nothing'})`));
CLEAN.forEach(t => say(!ids(t).length, `left alone: ${t.slice(0, 50)} ${ids(t).join(', ')}`));
["", "   ", "a", "नमस्ते, यह एक छोटा वाक्य है।", "x".repeat(20000)].forEach((t, i) => { let ok = true; try { B.read(t); } catch (e) { ok = false; } say(ok, `odd input ${i + 1} does not crash`); });
{ const t = "I'm thrilled to share that we shipped.\n\nIt's not a tool, it's a movement."; say(B.read(t).marks.every(m => t.slice(m.s, m.e) === m.x), 'each note points at the right words'); }
process.exit(bad ? 1 : 0);
