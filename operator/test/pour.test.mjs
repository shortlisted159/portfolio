/* The voice arrives in pieces of any size. Joined up, it must be the same wave, with no gap and no click. */
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
for (const rate of [24000, 44100, 48000]) {
  globalThis.window = {}; globalThis.speechSynthesis = { cancel() {} }; window.speechSynthesis = speechSynthesis; new Function('window', readFileSync(new URL('../public/voice.js', import.meta.url), 'utf8'))(window);
  const got = [], ctx = { sampleRate: rate, currentTime: 0, destination: {}, createBuffer: (c, n) => { const a = new Float32Array(n); return { duration: n / rate, getChannelData: () => a }; }, createBufferSource: () => ({ connect() {}, start(t) { got.push([t, this.buffer]); }, stop() {} }) };
  const N = 24000, wave = i => Math.sin(i / 24000 * 2 * Math.PI * 440) * .5, b = Buffer.alloc(N * 2); for (let i = 0; i < N; i++) b.writeInt16LE(Math.round(wave(i) * 32767), i * 2);
  const x = { pcm: [], done: false }, m = new window.PHONE.Mouth({ idle() {}, talk() {} }); m.ctx = ctx; m.add(x); for (let o = 0, k = 0; o < b.length;) { const n = [7200, 2, 3000, 9998, 46][k++ % 5]; x.pcm.push(b.subarray(o, o + n).toString('base64')); o += n; x.more(); }
  let worst = 0, i = 0; for (let k = 0; k < got.length; k++) { const a = got[k][1].getChannelData(); if (k) assert.ok(Math.abs(got[k][0] - got[k - 1][0] - got[k - 1][1].duration) < 1e-6, 'pieces touch'); for (const v of a) { if (i * 24000 / rate >= 1) worst = Math.max(worst, Math.abs(v - wave(i * 24000 / rate - 1))); i++; } }
  assert.ok(Math.abs(i / rate - 1) < .002, 'nothing lost'); assert.ok(worst < .01, rate + ' is off by ' + worst); m.stop();
}
console.log('joined voice ok');
