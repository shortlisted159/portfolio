/* The listener, fed with loudness by hand: a quiet room, a sentence with a pause in it, a cough, and the Operator's own voice leaking in. */
import assert from 'assert'; import fs from 'fs'; const window = {}; new Function('window', 'AudioWorkletNode', fs.readFileSync(new URL('../public/voice.js', import.meta.url), 'utf8'))(window); const { Turn, wav } = window.PHONE, S = 1024 / 48000;
const run = (t, plan, g) => { const out = []; let at = 0; for (const [v, sec] of plan) for (let k = 0; k < sec / S; k++) { const e = t.push(v * (0.8 + (k % 5) * 0.1), S, g); at += S; if (e) out.push([e, +at.toFixed(1)]); } return out; };
let o = run(new Turn(), [[.004, 1], [.08, 1.2], [.005, .45], [.07, 1], [.004, 1.5]]); assert.deepEqual(o.map(x => x[0]), ['start', 'end'], JSON.stringify(o)); assert(o[1][1] < 4.7);
assert.deepEqual(run(new Turn(), [[.004, 1], [.09, .15], [.004, 1.5]]).map(x => x[0]), ['start', 'cough']); assert.deepEqual(run(new Turn(), [[.004, 6]]), []);
assert.deepEqual(run(new Turn(), [[.02, 3]], true), [], 'echo must not interrupt'); assert.equal(run(new Turn(), [[.01, 1], [.12, .6]], true)[0][0], 'start'); assert.equal(run(new Turn(), [[.004, .5], [.08, 40]]).filter(x => x[0] === 'end').length > 0, true);
const w = wav([new Float32Array(48000).fill(.5)], 48000); assert.equal(w.size, 44 + 32000); console.log('listener ok');
