/* The phone part. Ear listens and decides when you have finished talking. Mouth plays the sentences in order. */
(() => {
  'use strict';
  const RATE = 16000;
  /* 16-bit mono WAV, which every speech model reads */
  const wav = (parts, from) => { const n = parts.reduce((a, p) => a + p.length, 0), all = new Float32Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } const step = from / RATE, m = Math.floor(n / step), b = new DataView(new ArrayBuffer(44 + m * 2)), s = (p, t) => { for (let i = 0; i < t.length; i++) b.setUint8(p + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); b.setUint32(4, 36 + m * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, m * 2, true);
    for (let i = 0; i < m; i++) { const a = Math.floor(i * step), z = Math.max(a + 1, Math.floor((i + 1) * step)); let v = 0; for (let k = a; k < z; k++) v += all[k] || 0; v = Math.max(-1, Math.min(1, v / (z - a))); b.setInt16(44 + i * 2, v * 32767, true); } return new Blob([b], { type: 'audio/wav' }); };
  /* When is someone talking? Loudness against the room's own noise, which is measured all the time.
     Talking has to last a moment to count, and silence has to last longer to end it, so that a pause for thought is not the end. */
  class Turn {
    /* end: how long a silence ends the turn. maybe: a shorter one, where a page may start work on a guess */
    constructor({ end = 0.75, maybe = 0 } = {}) { this.end = end; this.maybe = maybe; this.floor = 0.006; this.on = false; this.loud = 0; this.quiet = 0; this.talk = 0; }
    push(rms, sec, guarded) { const need = Math.max(guarded ? 0.045 : 0.014, this.floor * (guarded ? 6 : 3.2)), hot = rms > (this.on ? need * 0.6 : need); if (!hot && !this.on) this.floor = this.floor * 0.96 + Math.min(rms, 0.05) * 0.04;
      if (!this.on) { this.loud = hot ? this.loud + sec : Math.max(0, this.loud - sec * 2); if (this.loud > (guarded ? 0.26 : 0.12)) { this.on = true; this.least = guarded ? .55 : .3; this.quiet = 0; this.talk = this.loud; this.loud = 0; return 'start'; } return ''; }
      this.talk += sec; const was = this.quiet; this.quiet = hot ? 0 : this.quiet + sec; if (this.maybe && hot && was > this.maybe) return 'more'; if (this.maybe && was <= this.maybe && this.quiet > this.maybe && this.quiet <= this.end && this.talk - this.quiet > this.least) return 'maybe'; if (this.quiet > this.end || this.talk > 24) { const long = this.talk - this.quiet; this.on = false; this.loud = 0; return long > this.least ? 'end' : 'cough'; } return ''; }
  }
  class Ear {
    /* quiet: how long a silence ends your turn. pause: a shorter one, where the page may start on a guess. They must not share names with the callbacks, or the callbacks win and nothing is ever heard */
    constructor(h) { this.h = h; this.turn = new Turn({ end: h.quiet, maybe: h.pause }); this.pre = []; this.take = []; this.guarded = false; }
    async open(ctx) { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.ctx = ctx; await ctx.audioWorklet.addModule('/worklet.js'); this.src = ctx.createMediaStreamSource(this.stream); this.node = new AudioWorkletNode(ctx, 'tap'); this.node.port.onmessage = e => this.feed(e.data); const hush = ctx.createGain(); hush.gain.value = 0; this.src.connect(this.node).connect(hush).connect(ctx.destination); }
    feed(p) { if (this.deaf) { this.turn.on = false; this.turn.loud = this.turn.quiet = 0; this.take = []; this.pre = []; return; } let s = 0; for (let i = 0; i < p.length; i++) s += p[i] * p[i]; const rms = Math.sqrt(s / p.length), sec = p.length / this.ctx.sampleRate, e = this.turn.push(rms, sec, this.guarded); this.h.level(rms); if (this.turn.on) this.take.push(p); else { this.pre.push(p); while (this.pre.length * sec > 0.45) this.pre.shift(); } if (e === 'start') { this.take = [...this.pre, p]; this.pre = []; this.h.start(); } else if (e === 'maybe') this.h.maybe?.(wav(this.take, this.ctx.sampleRate)); else if (e === 'more') this.h.more?.(); else if (e === 'end') { const t = this.take; this.take = []; this.h.end(wav(t, this.ctx.sampleRate)); } else if (e === 'cough') { this.take = []; this.h.cough(); } }
    close() { try { this.stream.getTracks().forEach(t => t.stop()); this.node.port.onmessage = null; this.src.disconnect(); this.node.disconnect(); } catch (e) {} }
  }
  class Mouth {
    constructor(h) { this.h = h; this.q = []; this.busy = false; this.id = 0; }
    add(x) { this.q.push(x); if (!this.busy) this.next(); }
    async next() { const x = this.q.shift(), id = this.id; if (!x) { this.busy = false; this.h.idle(); return; } this.now = x; this.busy = true; this.h.talk(); const go = () => { if (id === this.id) this.next(); };
      if ((x.mp3 || x.bytes) && this.ctx) { try { const b = x.bytes ? x.bytes.slice(0) : Uint8Array.from(atob(x.mp3), c => c.charCodeAt(0)).buffer, a = await this.ctx.decodeAudioData(b); if (id !== this.id) return; const s = this.src = this.ctx.createBufferSource(); s.buffer = a; s.connect(this.out || this.ctx.destination); s.onended = go; s.start(); this.h.sound?.(x); return; } catch (e) { if (id !== this.id) return; } }
      if (x.pcm && this.ctx) return this.pour(x, id, go);
      if (x.only) return go(); /* a line that is only worth hearing in its own voice */
      if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(x.text); u.lang = x.lang || 'en-IN'; if (x.voice) u.voice = x.voice; let done = false; const end = () => { if (!done) { done = true; clearTimeout(t); go(); } }, t = setTimeout(end, 2500 + x.text.length * 95); u.onend = u.onerror = end; speechSynthesis.speak(u); } else setTimeout(go, 400); }
    /* Raw sound that is still arriving: 16 bit, 24,000 a second. It starts with the first piece and each piece is joined on to the last */
    pour(x, id, go) { const c = this.ctx, step = 24000 / c.sampleRate; let k = 0, at = 0, pos = 0, tail = 0, begun = false; this.parts = [];
      const more = () => { if (id !== this.id) return; while (k < x.pcm.length) { const s = atob(x.pcm[k++]), n = s.length >> 1, y = new Float32Array(n + 1); y[0] = tail; for (let i = 0; i < n; i++) { const v = s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8; y[i + 1] = (v > 32767 ? v - 65536 : v) / 32768; } tail = y[n];
          const m = Math.max(0, Math.floor((n - pos) / step) + 1); if (!m) { pos -= n; continue; } const b = c.createBuffer(1, m, c.sampleRate), o = b.getChannelData(0); for (let i = 0; i < m; i++) { const p = pos + i * step, a = Math.floor(p); o[i] = y[a] + ((y[a + 1] ?? y[a]) - y[a]) * (p - a); } pos = pos + m * step - n;
          const src = c.createBufferSource(); src.buffer = b; src.connect(this.out || c.destination); at = Math.max(at, c.currentTime + (begun ? .01 : .04)); src.start(at); at += b.duration; this.parts.push(src); if (!begun) { begun = true; this.h.sound?.(x); } }
        if (x.done) setTimeout(() => { if (id === this.id) { this.parts = null; go(); } }, Math.max(0, (at - c.currentTime) * 1000)); };
      x.more = more; more(); }
    /* Turns down while you may be talking, and comes back if it was only a cough or a door */
    duck(on) { const g = this.out?.gain; if (!g) return; this.full ??= new WeakMap(); if (!this.full.has(this.out)) this.full.set(this.out, g.value); g.setTargetAtTime(this.full.get(this.out) * (on ? .12 : 1), this.ctx.currentTime, .03); }
    /* Moves on from a sound that is only filling the silence */
    skip() { if (this.now?.um && this.src) try { this.src.stop(); } catch (e) {} }
    stop() { this.id++; this.q = []; this.busy = false; for (const p of this.parts || []) try { p.stop(); } catch (e) {} this.parts = null; try { if (this.src) { this.src.onended = null; this.src.stop(); } } catch (e) {} this.src = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); }
  }
  window.PHONE = { Ear, Mouth, Turn, wav };
})();
