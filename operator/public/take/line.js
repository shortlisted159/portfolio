/* What makes it sound like a call. A voice made by a computer is too clean, so it goes through the same things a real one does:
   a phone line cuts the lows and the highs, and squashes loud and soft together. A room adds a short echo. Neither is ever perfectly silent. */
(() => {
  'use strict';
  const node = (c, type, o = {}) => { const n = c['create' + type](); for (const k in o) n[k]?.setValueAtTime ? n[k].value = o[k] : n[k] = o[k]; return n; };
  class Line {
    constructor(ctx, kind) {
      const c = this.ctx = ctx, phone = kind === 'phone', out = this.end = node(c, 'Gain', { gain: 1 }); out.connect(c.destination); this.in = node(c, 'Gain', { gain: phone ? 1.5 : 1.05 });
      const low = node(c, 'BiquadFilter', { type: 'highpass', frequency: phone ? 300 : 110, Q: .7 }), high = node(c, 'BiquadFilter', { type: 'lowpass', frequency: phone ? 3500 : 7600, Q: .6 }), body = node(c, 'BiquadFilter', { type: 'peaking', frequency: phone ? 1700 : 260, Q: .9, gain: phone ? 4 : 2 }), sq = node(c, 'DynamicsCompressor', { threshold: phone ? -30 : -22, ratio: phone ? 6 : 2.5, attack: .004, release: .16 });
      this.in.connect(low).connect(high).connect(body).connect(sq).connect(out);
      if (!phone) for (const [t, g] of [[.013, .16], [.029, .1], [.047, .06]]) { const d = node(c, 'Delay'), v = node(c, 'Gain', { gain: g }); d.delayTime.value = t; sq.connect(d).connect(v).connect(out); }
      const n = c.sampleRate * 3, b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * .97 + (Math.random() * 2 - 1) * .03; x[i] = v; } for (let i = 0; i < 2000; i++) x[i] = x[i] * i / 2000 + x[n - 2000 + i] * (1 - i / 2000);
      this.bed = node(c, 'BufferSource', { loop: true }); this.bed.buffer = b; this.bed.loopEnd = 3 - 2000 / c.sampleRate; this.air = node(c, 'Gain', { gain: 0 }); this.bed.connect(node(c, 'BiquadFilter', { type: phone ? 'bandpass' : 'lowpass', frequency: phone ? 900 : 420, Q: .4 })).connect(this.air).connect(out); this.bed.start(); this.level = phone ? .05 : .09;
    }
    open() { this.air.gain.setTargetAtTime(this.level, this.ctx.currentTime, .08); }
    /* The Indian ringing tone: 400 Hz that trembles 25 times a second, twice, then a click as they pick up */
    ring() { const c = this.ctx, t = c.currentTime + .05, g = node(c, 'Gain', { gain: 0 }), o = node(c, 'Oscillator', { frequency: 400 }), m = node(c, 'Oscillator', { frequency: 25 }), d = node(c, 'Gain', { gain: .035 }); m.connect(d).connect(g.gain); o.connect(g).connect(this.end); for (const s of [0, .6]) { g.gain.setValueAtTime(0, t + s); g.gain.linearRampToValueAtTime(.06, t + s + .02); g.gain.setValueAtTime(.06, t + s + .38); g.gain.linearRampToValueAtTime(0, t + s + .4); d.gain.setValueAtTime(.035, t + s); d.gain.setValueAtTime(0, t + s + .4); }
      o.start(t); m.start(t); o.stop(t + 1.05); m.stop(t + 1.05); return new Promise(r => setTimeout(() => { this.open(); this.click(); setTimeout(r, 260); }, 1450)); }
    click() { const c = this.ctx, b = c.createBuffer(1, 500, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < 500; i++) x[i] = (Math.random() * 2 - 1) * Math.exp(-i / 60) * .25; const s = node(c, 'BufferSource'); s.buffer = b; s.connect(this.in); s.start(); }
    close() { this.air.gain.setTargetAtTime(0, this.ctx.currentTime, .05); setTimeout(() => { try { this.bed.stop(); this.end.disconnect(); } catch (e) {} }, 500); }
  }
  window.LINE = Line;
})();
