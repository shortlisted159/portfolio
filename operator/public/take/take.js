/* The page. A take is a list of lines. Going back to a line starts a new take that shares everything before it. */
(() => {
  'use strict';
  const $ = i => document.getElementById(i), E = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k.includes('-') ? e.setAttribute(k, a[k]) : e[k] = a[k]; e.append(...c.filter(x => x != null)); return e; };
  const PAPER = [['White', '#ffffff'], ['Blue', '#cbe2f6'], ['Pink', '#f9ccd8'], ['Yellow', '#fbeb9b'], ['Green', '#c9e8c3'], ['Goldenrod', '#efc458'], ['Buff', '#ecd9b9'], ['Salmon', '#f9b9a2']];
  let SC = [], sc = null, own = null, takes = [], cur = 0, busy = false, ear = null, ctx = null, voice = true, run = 0;
  const dot = t => t && t.replace(/[.\s]*$/, '.'), T = () => takes[cur], split = t => { const m = /^\s*\(([^)]{1,60})\)\s*(.*)$/s.exec(t); return m ? [m[1], m[2]] : ['', t]; };
  const PHONES = ['invoice', 'offer', 'own'], store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  let hand = store('take-hand') === 'type' ? 'type' : 'talk', wire = null, clips = {}, tier = 0, told = false;
  const mouth = new PHONE.Mouth({ idle() { if (ear) ear.guarded = false; status(); }, talk() { if (ear) ear.guarded = true; status(); }, sound(x) { beat(x.um ? 'um' : 'sound'); if (!x.um) report(); } });
  /* Every sound of a line is kept with the line, so going back plays the very same voice again */
  const play = list => { if (voice && list?.length) for (const x of list) mouth.add({ pcm: x.pcm, done: x.done, only: true }); };
  const load = async (s, i) => { const k = s.id + i; if (clips[k] === undefined) { clips[k] = null; try { const r = await fetch(`/api/take/clip?s=${s.id}&i=${i}`); clips[k] = r.ok ? await r.arrayBuffer() : null; } catch (e) {} } return clips[k]; };
  const wake = async () => { ctx ||= new AudioContext({ latencyHint: 'interactive' }); await ctx.resume(); mouth.ctx = ctx; };
  const hangup = () => { wire?.close(); wire = null; mouth.out = null; };
  function dial() { hangup(); wire = new LINE(ctx, PHONES.includes(sc.id) ? 'phone' : 'room'); mouth.out = wire.in; return wire; }
  /* How long people wait. Shown at the foot of the page with ?time */
  const clock = {}, beat = k => { clock[k] ??= Math.round(performance.now() - clock.t0); }, report = () => { const e = $('time'); if (e && clock.sound) { e.hidden = false; e.firstChild.textContent = `After you stop talking: first sound ${Math.min(clock.um ?? 1e9, clock.sound)} ms, first real word ${clock.sound} ms. Heard ${clock.heard ?? '-'}, writing ${clock.word ?? '-'}, voice made ${clock.said}. Server ${JSON.stringify(clock.server || {})} voice ${tier + 1}`; } };

  async function ask(job, extra, on, signal) {
    const b = new FormData(); b.append('scene', sc.id); b.append('own', JSON.stringify(own || {})); b.append('turns', JSON.stringify(T().turns.map(({ w, t }) => ({ w, t })))); for (const k in extra) b.append(k, extra[k]);
    let r; try { r = await fetch('/api/take/' + job, { method: 'POST', body: b, signal }); } catch (e) { if (signal?.aborted) return; return on('error', { text: 'No connection. Check the internet and say it again.' }); }
    if (!r.ok) return on('error', { text: (await r.json().catch(() => ({}))).error || 'Something broke on the way. Try again.' });
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', any = false; try { for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = /^event: (\w+)\ndata: (.*)$/s.exec(buf.slice(0, i)); buf = buf.slice(i + 2); if (m) { any = true; on(m[1], JSON.parse(m[2])); } } } } catch (e) { if (signal?.aborted) return; } if (!any) on('error', { text: 'The line went quiet. Say that again?' });
  }

  const moodWord = m => m <= 2 ? 'not moving' : m <= 4 ? 'guarded' : m <= 6 ? 'listening' : m <= 8 ? 'coming round' : 'won over';
  function line(x, i, old) {
    const me = x.w === 'me', [par, say] = split(x.t), d = E('div', { className: 'sp' + (old ? ' old' : '') + (x.wait ? ' wait' : '') }, x.off ? null : E('h3', { textContent: me ? 'YOU' : sc.name.toUpperCase() }), par ? E('p', { className: 'par', textContent: `(${par})` }) : null, E('p', { className: 'say', textContent: say || '...' }));
    if (!me && x.mood != null) { const m = E('div', { className: 'mood', role: 'img', 'aria-label': `${sc.name} is ${moodWord(x.mood)}, ${x.mood} out of 10` }); for (let k = 1; k <= 10; k++) m.append(E('i', { className: k <= x.mood ? 'f' : '' })); m.append(E('span', { textContent: moodWord(x.mood) })); d.append(m); }
    const n = T().notes; if (me && n && n.turn?.n === i + 1) d.append(E('mark', { textContent: 'This helped. ' + dot(n.turn.why) })); if (me && n && n.cost?.n === i + 1) d.append(E('mark', { textContent: 'This cost you. ' + dot(n.cost.why) }));
    if (me && !x.wait) d.append(E('button', { type: 'button', className: 'again', textContent: 'Take it again from here', disabled: busy, onclick: () => again(i) })); return d;
  }
  function draw(fresh) {
    const t = T(), [pn, pc] = PAPER[cur % PAPER.length], pg = $('page'); pg.style.setProperty('--p', pc); $('rev').textContent = cur ? `Take ${cur + 1}, ${pn.toLowerCase()} page` : 'Take 1'; $('slug').textContent = sc.slug; $('act').textContent = `${sc.name}, ${sc.role}. ${sc.want}`;
    $('script').replaceChildren(...t.turns.map((x, i) => line(x, i, i < t.from))); if (t.over) $('script').append(E('p', { className: 'cutto', textContent: 'CUT.' }));
    $('takes').replaceChildren(...takes.map((k, i) => { const b = E('button', { type: 'button', textContent: 'Take ' + (i + 1) + (k.notes?.end ? ': ' + k.notes.end.r : ''), disabled: busy, onclick: () => { cur = i; draw(); } }); b.style.setProperty('--p', PAPER[i % PAPER.length][1]); if (i === cur) b.setAttribute('aria-current', 'true'); return b; }));
    notes(); bar(); if (fresh) { pg.classList.remove('fresh'); void pg.offsetWidth; pg.classList.add('fresh'); }
  }
  function bar() { const over = !!T().over; $('bar').hidden = !!T().notes || over && !busy && !T().turns.some(x => x.w === 'me'); $('send').disabled = $('q').disabled = busy || over; $('mic').disabled = over; $('cut').disabled = busy || !T().turns.some(x => x.w === 'me'); }
  const foot = () => $('bar').hidden ? 0 : $('bar').offsetHeight, bottom = () => { const l = $('script').lastElementChild; if (l) { const y = l.getBoundingClientRect().bottom - (innerHeight - foot() - 24); if (y > 0) scrollBy({ top: y, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } };
  function notes() {
    const n = T().notes, box = $('notes'); box.replaceChildren(); if (!n) return; const c = n.counts, done = n.moves.filter(m => m.r === 'done').length, other = takes.map((t, i) => [t, i]).filter(([t, i]) => t.notes && i !== cur).pop();
    const say = { done: 'did it', part: 'partly', no: 'not yet' }, facts = [`You did ${c.share}% of the talking.`, c.sorry ? `You said sorry ${c.sorry === 1 ? 'once' : c.sorry + ' times'}.` : null, c.soft > 1 ? `You softened it ${c.soft} times, with words like just and maybe.` : null, c.figure ? null : 'You never said a number.'].filter(Boolean).join(' ');
    box.append(E('h2', { textContent: ({ agreed: 'You got there. ', no: 'Not this time. ', 'not yet': 'Not there yet. ' }[n.end?.r] || 'Cut. ') + dot(n.end?.why || '') }), E('p', { style: 'margin-top:10px', textContent: facts }));
    if (n.cost?.say) box.append(E('h3', { textContent: 'Try this instead' }), E('p', { className: 'better', textContent: n.cost.say }));
    box.append(E('h3', { textContent: `What a good call does: ${done} of ${n.moves.length}` + (other ? `. Take ${other[1] + 1} had ${other[0].notes.moves.filter(m => m.r === 'done').length}` : '') }), E('div', { className: 'mv' }, ...n.moves.map(m => E('div', {}, E('p', { textContent: m.m }), E('em', { className: m.r, textContent: say[m.r] })))));
    const first = T().turns.findIndex(x => x.w === 'me'), at = n.cost ? n.cost.n - 1 : first; box.append(E('div', { className: 'row' }, E('button', { type: 'button', className: 'go', textContent: n.cost ? 'Go back to the line that cost you' : 'Take it again from the top', onclick: () => again(at) }), E('button', { type: 'button', className: 'alt', textContent: 'Another scene', onclick: leave })));
  }
  function again(i) { if (busy) return; mouth.stop(); const base = T().turns.slice(0, i).map(x => ({ ...x })); takes.push({ turns: base, from: base.length }); cur = takes.length - 1; draw(true); const l = base.at(-1); if (l) l.open ? load(sc, 0).then(b => b && voice && mouth.add({ bytes: b, only: true })) : play(l.snd); if (hand === 'talk' && !ear) listen(); bottom(); if (!ear && matchMedia('(pointer:fine)').matches) $('q').focus({ preventScroll: true }); }
  async function start(s, o) {
    sc = s; own = o || null; takes = [{ turns: [], from: 0 }]; cur = 0; const id = ++run; $('pick').hidden = true; $('call').hidden = false; $('bar').hidden = false; draw(true); scrollTo(0, 0); history.pushState({ on: 1 }, ''); busy = true; ringing = true; status();
    const first = load(s, 0); try { await wake(); const w = dial(); if (hand === 'talk') await listen(true); if (id !== run) return; if (PHONES.includes(s.id)) await w.ring(); else w.open(); } catch (e) {}
    const b = await Promise.race([first, new Promise(r => setTimeout(r, 4000))]); if (id !== run) return; busy = ringing = false; takes[0].turns.push({ w: 'them', t: s.open, open: true }); takes[0].from = 0; draw(); if (b && voice) mouth.add({ bytes: b, only: true }); else status(); for (let i = 1; i < 5; i++) load(s, i);
    if (hand === 'type' && matchMedia('(pointer:fine)').matches) $('q').focus({ preventScroll: true });
  }
  /* What is going on, in the button itself */
  let ringing = false;
  function status() { const t = (!sc || T()?.over ? '' : ringing ? 'Ringing' : mouth.busy ? `${sc.name} is talking` : busy ? 'Thinking' : ear ? 'Your turn, go on' : ''); $('now').textContent = t; $('now').hidden = !t; }
  function home() { run++; busy = ringing = false; guess?.stop.abort(); guess = null; mouth.stop(); hush(); hangup(); $('pick').hidden = false; $('call').hidden = true; $('bar').hidden = true; scrollTo(0, 0); }
  const leave = () => history.back(); addEventListener('popstate', home);

  /* A line of yours goes out, and the answer comes back in pieces.
     When you pause for a moment the page guesses you have finished and asks at once. If you carry on, it hangs up on the guess. If you were done, the answer is already on its way. */
  let guess = null, held = null, last = 0;
  const open = ex => { const g = { ev: [], sink: null, stop: new AbortController() }; g.done = ask('say', { ...ex, voice: voice ? '1' : '0', tier }, (e, d) => { if (g.sink) g.sink(e, d); else g.ev.push([e, d]); if (e === 'heard' && ear && guess === g) ear.turn.end = /\b(and|but|so|because|cause|um|uh|like|the|to|a|my|your|i|if|or|of|for|with|is|was)[,.\s…]*$/i.test(d.text) ? 1.5 : .6; }, g.stop.signal); return g; };
  async function say(q, audio, g) {
    if (T().over || !(q || audio)) return; if (busy) { if (audio) held = audio; return; } busy = true; mouth.stop(); const id = ++run, t = T(), mine = { w: 'me', t: q || 'Listening back to that', wait: true }, them = { w: 'them', t: '', snd: [], wait: true }; Object.keys(clock).forEach(k => delete clock[k]); Object.assign(clock, { t0: performance.now() - (audio && ear ? ear.turn.end * 1000 : 0) });
    g ||= open(audio ? { audio } : { q }); t.turns.push(mine); draw(); bottom(); status(); let bad = null, got = null, dead = false;
    const paint = two => { $('script').replaceChildren(...t.turns.filter(x => x !== them).map((x, k) => line(x, k, k < t.from))); if (two) $('script').append(line(them, t.turns.length)); bottom(); };
    /* People make a small sound while they think. So does this, but only when the answer is late */
    const um = setTimeout(() => { if (id !== run || them.snd[0]?.pcm.length || !voice || tier < 0) return; let i; do i = 1 + Math.floor(Math.random() * 4); while (i === last); const b = clips[sc.id + i]; if (b) { last = i; mouth.add({ bytes: b, only: true, um: true }); } }, audio ? 350 : 900);
    talked = () => { dead = true; };
    const on = (e, d) => { if (id !== run) return; if (e === 'heard') { beat('heard'); mine.t = d.text; mine.wait = false; paint(); } if (e === 'word') { beat('word'); mine.wait = false; them.t += d.t; paint(true); } if (e === 'say') { tier = d.tier; const x = { i: d.i, pcm: [], done: false, only: true }; them.snd.push(x); if (!dead && voice) mouth.add(x); } if (e === 'pcm') { clock.said ??= Math.round(performance.now() - clock.t0); const x = them.snd.find(v => v.i === d.i); if (x) { x.pcm.push(d.d); x.more?.(); if (d.i === 0) mouth.skip(); } } if (e === 'said') { const x = them.snd.find(v => v.i === d.i); if (x) { x.done = true; x.more?.(); } } if (e === 'hush') { tier = -1; if (!told) { told = true; tell(`${sc.name}'s voice has used up today's free time. You can still read the lines.`); } } if (e === 'line') { got = d; clock.server = d.t; } if (e === 'done') { clock.server = d.t; report(); } if (e === 'error') bad = d; if (e === 'line' || e === 'error') finish(); };
    let over = false; const finish = () => { if (over || id !== run) return; over = true; clearTimeout(um); busy = false; talked = null; if (bad || !got) { t.turns.pop(); if (q) $('q').value = q; draw(); status(); return tell(bad?.text || 'The line went quiet. Say that again?'); }
      mine.wait = false; Object.assign(them, { wait: false, t: got.line, mood: got.mood, off: got.state === 'stop' }); t.turns.push(them); if (got.state !== 'open') t.over = got.state; draw(); bottom(); status(); if (got.state === 'stop') { $('bar').hidden = true; mouth.stop(); hush(); } else if (got.state !== 'open') { hush(); g.done.then(() => id === run && cut()); } else if (held) { const h = held; held = null; say('', h); } };
    g.sink = on; for (const [e, d] of g.ev) on(e, d); g.ev = []; await g.done; finish();
  }
  let talked = null;
  async function listen(quiet) {
    try { await wake(); const x = new PHONE.Ear({ quiet: .85, pause: .3, level: v => $('mic').style.setProperty('--l', Math.min(1, v * 9).toFixed(2)),
        start: () => { ear.turn.end = .85; mouth.duck(true); }, maybe: w => { mouth.stop(); mouth.duck(false); talked?.(); if (busy || T().over || !T().turns.length) return; guess = open({ audio: w }); }, more: () => { guess?.stop.abort(); guess = null; if (ear) ear.turn.end = .85; }, end: w => { mouth.stop(); mouth.duck(false); talked?.(); const g = guess; guess = null; if (T().turns.length) say('', w, g); }, cough: () => { mouth.duck(false); guess?.stop.abort(); guess = null; } });
      await x.open(ctx); ear = x; ear.guarded = mouth.busy; hand = 'talk'; store('take-hand', 'talk'); $('mic').ariaPressed = 'true'; $('mic').querySelector('span').textContent = 'Mic on'; status(); }
    catch (e) { hand = 'type'; tell(quiet ? 'No microphone, so type your lines. You can turn it on with Speak.' : 'The microphone is blocked. You can type your lines instead.'); $('q').focus({ preventScroll: true }); }
  }
  async function cut() { if (busy || !T().turns.some(x => x.w === 'me')) return; busy = true; hush(); const id = ++run, t = T(); draw(); const w = E('p', { style: 'margin-top:26px', textContent: 'Reading the script back.' }); $('notes').replaceChildren(w); bottom(); let bad = null; await ask('notes', { over: t.over || '' }, (e, d) => { if (e === 'notes') t.notes = d; if (e === 'error') bad = d; }); if (id !== run) return; busy = false; if (t.notes) t.over ||= 'cut'; draw(); if (bad) return tell(bad.text); $('notes').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  let tm; function tell(t) { document.querySelector('.toast')?.remove(); const e = E('p', { className: 'toast', role: 'status', textContent: t, style: 'position:fixed;left:50%;translate:-50% 0;bottom:96px;background:#ffd54a;color:#191b1c;padding:12px 18px;border-radius:4px;font:600 16px/1.35 Archivo,sans-serif;width:max-content;max-width:90vw;z-index:9' }); document.body.append(e); clearTimeout(tm); tm = setTimeout(() => e.remove(), 5000); }
  function hush() { guess?.stop.abort(); guess = null; if (ear) { ear.close(); ear = null; } $('mic').ariaPressed = 'false'; $('mic').querySelector('span').textContent = 'Speak'; }
  $('mic').onclick = () => { if (ear) { hush(); hand = 'type'; store('take-hand', 'type'); status(); } else listen(); };
  $('bar').onsubmit = e => { e.preventDefault(); const q = $('q').value.trim(); if (!q || busy) return; $('q').value = ''; wake().catch(() => {}); say(q); }; $('cut').onclick = cut; $('sound').onclick = () => { voice = !voice; $('sound').ariaPressed = voice; $('sound').textContent = voice ? 'Voice on' : 'Voice off'; if (!voice) mouth.stop(); };
  $('home').onclick = e => { e.preventDefault(); if (!$('call').hidden) leave(); };
  $('ownf').onsubmit = e => { e.preventDefault(); const o = { who: $('who').value.trim(), want: $('want').value.trim(), fear: $('fear').value.trim() }; if (o.who.length < 2 || o.want.length < 5) return tell('Say who you are calling and what you want first.'); const n = o.who.split(/[,(]/)[0].slice(0, 24); start({ id: 'own', slug: 'YOUR CALL', name: n, role: 'played from your description', want: 'You want: ' + o.want, open: 'Hello? Yeah, tell me.' }, o); };
  fetch('/api/take/scenes').then(r => r.json()).then(a => { SC = a; $('scenes').replaceChildren(...SC.map(s => E('button', { type: 'button', id: 's-' + s.id, onclick: () => start(s) }, E('b', { textContent: s.t }), `${s.name}, ${s.role}. ${s.want}`))); aim(); }).catch(() => { $('scenes').textContent = 'The scenes did not load. Reload the page.'; });
  /* A link such as /take/#invoice points at one scene, so it can be sent to someone */
  function aim() { const s = SC.find(x => '#' + x.id === location.hash), b = s && $('s-' + s.id); if (!b) return; b.classList.add('aim'); $('scenes').prepend(b); b.focus(); }
  if (/[?&]time/.test(location.search)) document.body.append(E('div', { id: 'time', style: 'position:fixed;left:8px;top:64px;z-index:9;background:#ffd54a;color:#191b1c;padding:8px 12px;font:500 14px/1.4 Archivo,sans-serif;max-width:min(460px,92vw)' }, E('p', { textContent: 'Timing is on.' }), E('button', { type: 'button', textContent: 'Send a recorded line', onclick: async () => say('', await (await fetch('check.wav')).blob()) })));
})();
