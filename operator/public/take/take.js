/* The page. A take is a list of lines. Going back to a line starts a new take that shares everything before it. */
(() => {
  'use strict';
  const $ = i => document.getElementById(i), E = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k.includes('-') ? e.setAttribute(k, a[k]) : e[k] = a[k]; e.append(...c.filter(x => x != null)); return e; };
  const PAPER = [['White', '#ffffff'], ['Blue', '#cbe2f6'], ['Pink', '#f9ccd8'], ['Yellow', '#fbeb9b'], ['Green', '#c9e8c3'], ['Goldenrod', '#efc458'], ['Buff', '#ecd9b9'], ['Salmon', '#f9b9a2']];
  let SC = [], sc = null, own = null, takes = [], cur = 0, busy = false, ear = null, ctx = null, voice = true, run = 0;
  const dot = t => t && t.replace(/[.\s]*$/, '.'), T = () => takes[cur], split = t => { const m = /^\s*\(([^)]{1,60})\)\s*(.*)$/s.exec(t); return m ? [m[1], m[2]] : ['', t]; };
  const mouth = new PHONE.Mouth({ idle() { if (ear) ear.guarded = false; }, talk() { if (ear) ear.guarded = true; } });
  const speak = t => { if (voice) mouth.add({ text: t.replace(/\([^)]*\)/g, ' ').replace(/₹\s?/g, 'rupees ') }); };

  async function ask(job, extra, on) {
    const b = new FormData(); b.append('scene', sc.id); b.append('own', JSON.stringify(own || {})); b.append('turns', JSON.stringify(T().turns.map(({ w, t }) => ({ w, t })))); for (const k in extra) b.append(k, extra[k]);
    let r; try { r = await fetch('/api/take/' + job, { method: 'POST', body: b }); } catch (e) { return on('error', { text: 'No connection. Check the internet and say it again.' }); }
    if (!r.ok) return on('error', { text: (await r.json().catch(() => ({}))).error || 'Something broke on the way. Try again.' });
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', any = false; for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = /^event: (\w+)\ndata: (.*)$/s.exec(buf.slice(0, i)); buf = buf.slice(i + 2); if (m) { any = true; on(m[1], JSON.parse(m[2])); } } } if (!any) on('error', { text: 'The line went quiet. Say that again?' });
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
  function again(i) { if (busy) return; mouth.stop(); const base = T().turns.slice(0, i).map(x => ({ ...x })); takes.push({ turns: base, from: base.length }); cur = takes.length - 1; draw(true); const l = base.at(-1); if (l) speak(l.t); bottom(); if (!ear && matchMedia('(pointer:fine)').matches) $('q').focus({ preventScroll: true }); }
  function start(s, o) { sc = s; own = o || null; takes = [{ turns: [{ w: 'them', t: s.open }], from: 0 }]; cur = 0; run++; $('pick').hidden = true; $('call').hidden = false; $('bar').hidden = false; draw(true); scrollTo(0, 0); speak(s.open); history.pushState({ on: 1 }, ''); if (matchMedia('(pointer:fine)').matches) $('q').focus({ preventScroll: true }); }
  function home() { run++; busy = false; mouth.stop(); hush(); $('pick').hidden = false; $('call').hidden = true; $('bar').hidden = true; scrollTo(0, 0); }
  const leave = () => history.back(); addEventListener('popstate', home);

  async function say(q, audio) {
    if (busy || T().over || !(q || audio)) return; busy = true; mouth.stop(); const id = ++run, t = T(), mine = { w: 'me', t: q || 'Listening back to that', wait: true }, them = { w: 'them', t: '', wait: true }; t.turns.push(mine); const ex = audio ? { audio } : { q }; draw(); bottom(); let bad = null, got = null; const sent = t.turns.pop(); /* the server is sent the script before this line */
    const p = ask('say', ex, (e, d) => { if (id !== run) return; if (e === 'heard') { sent.t = d.text; sent.wait = false; paint(); } if (e === 'word') { sent.wait = false; them.t += d.t; paint(true); } if (e === 'line') got = d; if (e === 'error') bad = d; }); t.turns.push(sent); draw();
    function paint(two) { const s = $('script'); const i = t.turns.length - 1; s.replaceChildren(...t.turns.map((x, k) => line(x, k, k < t.from))); if (two) s.append(line(them, i + 1)); bottom(); }
    await p; if (id !== run) return; busy = false; if (bad || !got) { t.turns.pop(); if (q) $('q').value = q; draw(); return tell(bad?.text || 'The line went quiet. Say that again?'); }
    sent.wait = false; t.turns.push({ w: 'them', t: got.line, mood: got.mood, off: got.state === 'stop' }); if (got.state !== 'open') t.over = got.state; draw(); bottom(); speak(got.line); if (got.state === 'stop') { $('bar').hidden = true; hush(); } else if (got.state !== 'open') { hush(); cut(); }
  }
  async function cut() { if (busy || !T().turns.some(x => x.w === 'me')) return; busy = true; hush(); const id = ++run, t = T(); draw(); const w = E('p', { style: 'margin-top:26px', textContent: 'Reading the script back.' }); $('notes').replaceChildren(w); bottom(); let bad = null; await ask('notes', {}, (e, d) => { if (e === 'notes') t.notes = d; if (e === 'error') bad = d; }); if (id !== run) return; busy = false; if (t.notes) t.over ||= 'cut'; draw(); if (bad) return tell(bad.text); $('notes').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  let tm; function tell(t) { document.querySelector('.toast')?.remove(); const e = E('p', { className: 'toast', role: 'status', textContent: t, style: 'position:fixed;left:50%;translate:-50% 0;bottom:96px;background:#ffd54a;color:#191b1c;padding:12px 18px;border-radius:4px;font:600 16px/1.35 Archivo,sans-serif;width:max-content;max-width:90vw;z-index:9' }); document.body.append(e); clearTimeout(tm); tm = setTimeout(() => e.remove(), 5000); }
  function hush() { if (ear) { ear.close(); ear = null; } $('mic').ariaPressed = 'false'; $('mic').querySelector('span').textContent = 'Speak'; }
  $('mic').onclick = async () => { if (ear) return hush(); try { ctx ||= new AudioContext({ latencyHint: 'interactive' }); await ctx.resume(); const x = new PHONE.Ear({ level: v => $('mic').style.setProperty('--l', Math.min(1, v * 9).toFixed(2)), start: () => mouth.stop(), end: wav => say('', wav), cough() {} }); await x.open(ctx); ear = x; ear.guarded = mouth.busy; $('mic').ariaPressed = 'true'; $('mic').querySelector('span').textContent = 'Listening'; } catch (e) { tell('The microphone is blocked. You can type your lines instead.'); $('q').focus(); } };
  $('bar').onsubmit = e => { e.preventDefault(); const q = $('q').value.trim(); if (!q || busy) return; $('q').value = ''; say(q); }; $('cut').onclick = cut; $('sound').onclick = () => { voice = !voice; $('sound').ariaPressed = voice; $('sound').textContent = voice ? 'Voice on' : 'Voice off'; if (!voice) mouth.stop(); };
  $('home').onclick = e => { e.preventDefault(); if (!$('call').hidden) leave(); };
  $('ownf').onsubmit = e => { e.preventDefault(); const o = { who: $('who').value.trim(), want: $('want').value.trim(), fear: $('fear').value.trim() }; if (o.who.length < 2 || o.want.length < 5) return tell('Say who you are calling and what you want first.'); const n = o.who.split(/[,(]/)[0].slice(0, 24); start({ id: 'own', slug: 'YOUR CALL', name: n, role: 'played from your description', want: 'You want: ' + o.want, open: 'Hello? Yes, tell me.' }, o); };
  fetch('/api/take/scenes').then(r => r.json()).then(a => { SC = a; $('scenes').replaceChildren(...SC.map(s => E('button', { type: 'button', onclick: () => start(s) }, E('b', { textContent: s.t }), `${s.name}, ${s.role}. ${s.want}`))); }).catch(() => { $('scenes').textContent = 'The scenes did not load. Reload the page.'; });
})();
