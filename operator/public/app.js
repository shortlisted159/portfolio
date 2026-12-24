/* The page: three ways to ask, and an answer that always sits next to what it was read from. */
(() => {
  'use strict';
  const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, btn = (c, x, f) => { const b = el('button', c, x); b.type = 'button'; if (f) b.onclick = f; return b; }, link = (c, x, u) => { const a = el('a', c, x); a.href = u; if (!u.startsWith('mailto')) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
  const sec = ms => (ms / 1000).toFixed(1) + ' seconds', small = () => innerWidth < 861; let notes = {}, talk = [], now = null, ctx = null, ear = null, mouth = null, live = false, idle = 0, way = 'ask';
  const say = t => { $('say').textContent = t; };
  const STARTS = ['What went wrong with the phone agent?', 'How does she test an AI agent?', 'Where has she worked?', 'What happened to her startup?'];
  const SAMPLE = `Senior Product Manager, Voice AI (a made-up job)

Northline builds phone agents for clinics. You will own the agent that patients talk to.

What you need
- 5+ years of product management experience
- You have shipped a voice or chat AI agent that real customers use
- Experience setting up evals for LLM products
- Comfortable deciding between building in-house and buying a vendor platform
- Features you shipped have grown revenue
- Experience in healthcare and with HIPAA
- Strong SQL

Nice to have
- You have founded a company
- Experience with enterprise customers
- You have managed other product managers`;

  /* ---- which way in ---- */
  const HASH = { ask: '#ask', talk: '#call', job: '#match' }; /* addresses that open straight on one tab */
  const go = (w, focus) => { way = w; document.querySelectorAll('#ways button').forEach(b => { const on = b.dataset.w === w; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('p-' + b.dataset.w).hidden = !on; }); if (w !== 'talk' && live) hang(); const ex = document.querySelector('.turn.ex'); if (ex && $('log').children.length === 1) { ex.remove(); $('log').append(w === 'job' ? exJob() : exAsk()); } if (focus) { const f = { ask: 'q', talk: 'talk', job: 'job' }[w]; $(f).focus({ preventScroll: true }); } };
  $('ways').onclick = e => { const b = e.target.closest('button'); if (b) { go(b.dataset.w, true); history.replaceState(null, '', HASH[b.dataset.w]); } };
  $('ways').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const B = [...$('ways').children], n = B[(B.findIndex(b => b.dataset.w === way) + d + 3) % 3]; go(n.dataset.w); n.focus(); };

  /* ---- matching each sentence of an answer to the line it came from ---- */
  const DULL = new Set('that this with from have been were they them their there which what when where into also than then only very more most some such each about would could sanjukta said says does'.split(' '));
  const toks = t => (t.toLowerCase().match(/[$]?[a-z0-9][a-z0-9.,%+-]*/g) || []).map(w => w.replace(/[.,-]+$/, '')).filter(w => /\d/.test(w) || w.length > 3 && !DULL.has(w)).map(w => /\d/.test(w) ? w : w.slice(0, 6)), split = t => t.match(/.+?[.!?](?=\s|$)|.+$/gs) || [];
  const trace = (answer, ids) => { const L = ids.flatMap(id => split(notes[id] ? notes[id].x : '').map((s, i) => ({ id, i, w: new Set(toks(s)) }))); return split(answer).map(s => { const w = [...new Set(toks(s))]; let best = null, top = 0; for (const l of L) { let v = 0; for (const x of w) if (l.w.has(x)) v += /\d/.test(x) ? 2 : 1; const score = v / (w.length + 1.5) + (v >= 2 ? .05 : 0); if (score > top) { top = score; best = l; } } return { s, from: top > .3 ? best : null }; }); };

  /* ---- one turn on the page ---- */
  const turn = (head, cls = '') => { $('log').querySelectorAll('.ex').forEach(x => x.remove()); $('log').querySelectorAll('.turn').forEach(x => x.classList.add('old')); const t = el('article', 'turn ' + cls); t.head = el('h2', 'qq', head); t.append(t.head); $('log').prepend(t); while ($('log').children.length > 6) $('log').lastChild.remove(); return t; };
  const pair = t => { const p = el('div', 'pair'), a = el('div', 'ans'), e = el('div', 'ev'); t.a = el('p', 'aa wait'); t.e = el('div', 'cards'); t.eh = el('h3', '', 'Where it read that'); a.append(el('h3', '', 'Answer'), t.a); e.append(t.eh, t.e); p.append(a, e); t.append(p); t.left = a; t.right = e; };
  const card = (id, n, lines) => { const c = el('section', 'card'), h = el('h4'), x = notes[id], b = el('p'); c.dataset.id = id; if (n) h.append(el('i', 'num', n)); h.append(x.l); split(x.x).forEach((s, i) => { if (lines && lines.has(i)) { const m = el('mark', '', s.trim()); m.dataset.k = id + i; b.append(m, ' '); } else b.append(s.trim() + ' '); }); c.append(h, b, link('open', 'Open on her portfolio', x.u)); return c; };
  const prove = (t, answer, ids) => { const T = trace(answer, ids), used = [], lines = {}; T.forEach(({ from }) => { if (!from) return; if (!used.includes(from.id)) used.push(from.id); (lines[from.id] = lines[from.id] || new Set()).add(from.i); });
    t.a.innerHTML = ''; T.forEach(({ s, from }) => { const w = el('span', 'sen', s.trim()); if (from) { const k = from.id + from.i, n = used.indexOf(from.id) + 1, b = btn('num', n, () => { const m = t.e.querySelector(`[data-k="${k}"]`); if (m) { m.scrollIntoView({ block: 'center', behavior: 'smooth' }); lit(k, true); setTimeout(() => lit(k, false), 1800); } }); b.setAttribute('aria-label', `Show the line this came from, in ${notes[from.id].l}`); const lit = (key, on) => t.e.querySelectorAll(`[data-k="${key}"]`).forEach(m => m.classList.toggle('lit', on)); w.append(b); w.onmouseenter = () => { w.classList.add('lit'); lit(k, true); }; w.onmouseleave = () => { w.classList.remove('lit'); lit(k, false); }; } t.a.append(w, ' '); });
    const rest = ids.filter(id => !used.includes(id) && notes[id]); t.e.innerHTML = ''; t.e.classList.remove('busy'); t.e.append(...used.map((id, i) => card(id, i + 1, lines[id]))); if (!used.length) { t.eh.textContent = 'Nothing in her portfolio answers this'; t.right.classList.add('none'); } if (rest.length) { const p = el('p', 'also', used.length ? 'It also looked at ' : 'It looked at '); rest.forEach((id, i) => { p.append(btn('', notes[id].l, () => open(id)), i < rest.length - 1 ? ', ' : ''); }); t.e.append(p); } return used.length; };
  const fail = (t, x) => { t.classList.add('bad'); const p = t.a || t.appendChild(el('p', 'aa')); p.classList.remove('wait'); p.textContent = x; if (t.right) t.right.remove(); };

  /* ---- examples, so that the page explains itself before anyone asks ---- */
  const exAsk = () => { const t = el('article', 'turn ex'); t.append(el('p', 'tag', 'An example'), t.head = el('h2', 'qq', 'What went wrong with the phone agent?')); pair(t); t.a.classList.remove('wait'); const A = 'The calling agent misheard fitness terms, which was fixed with a custom dictionary. Every studio used a different CRM, so she used middleware connectors. Some callers did not want to talk to an AI, so it says what it is and offers a path to a human.'; if (notes.wrong) prove(t, A, ['wrong']); else t.a.textContent = A; return t; };
  const exJob = () => { const t = el('article', 'turn job ex'); t.append(el('p', 'tag', 'An example'), el('h2', 'qq', 'What you get back')); const R = el('div', 'rows'); rowHead(R); [['Shipped a voice AI agent that customers use', 'shown', 'calls', 'She built a phone agent that handles 400 to 500 calls a day for fitness studios.'], ['7+ years of product management', 'partly', 'who', 'The job asks for 7 years. Her portfolio shows four years of building products.'], ['Experience in healthcare', 'missing', null, 'Her portfolio does not mention healthcare work.']].forEach(([a, v, id, x], i) => { const r = askRow({ n: i + 1, need: 'must', text: a }); R.append(r); fill(r, { verdict: v, id, text: x, label: id && notes[id] ? notes[id].l : '' }); }); t.append(R); return t; };

  /* ---- reading the server's stream ---- */
  const stream = async (url, body, on, signal) => { const r = await fetch(url, { method: 'POST', body, signal }); if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(Error(j.error || 'Something broke on the way. Try again in a moment.'), { mine: 1 }); } const rd = r.body.getReader(), dec = new TextDecoder(); let buf = ''; for (;;) { const { value, done } = await rd.read(); if (done) return; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = /^event: (\w+)\ndata: (.*)$/s.exec(buf.slice(0, i)); buf = buf.slice(i + 2); if (m && !signal.aborted && on[m[1]]) on[m[1]](JSON.parse(m[2])); } } };
  const show = t => { const top = t.getBoundingClientRect().top; if (top > innerHeight * .72 || top < 0) scrollTo({ top: scrollY + top - (small() ? 14 : innerHeight * .4), behavior: 'smooth' }); };

  /* ---- a question ---- */
  const ask = async (q, clip) => {
    if (now) now.abort(); const me = now = new AbortController(), t0 = performance.now(), t = turn(q || 'Listening back to that'), voice = !!clip; pair(t); t.eh.textContent = 'Searching her portfolio'; let answer = '', heard = q || '', ids = [], fin = false; if (mouth) mouth.stop(); say('Finding it.'); show(t);
    const f = new FormData(); f.append('history', JSON.stringify(talk.slice(-6))); if (clip) { f.append('audio', clip, 'q.wav'); f.append('voice', '1'); } else f.append('q', q);
    const on = { heard(d) { heard = d.text; t.head.textContent = d.text || 'Nothing it could make out'; }, found(d) { t.found = d; t.size = d.size; ids = d.hits.map(h => h.id); t.eh.textContent = `Reading ${ids.length} notes`; t.e.classList.add('busy'); t.e.append(...ids.filter(id => notes[id]).map(id => el('p', 'reading', notes[id].l))); }, word(d) { answer += d.t; t.a.textContent = answer; }, say(d) { if (d.i === 0) t.sound = performance.now() - t0; (t.said = t.said || []).push(d.text); if (!d.mp3) t.device = 1; if (voice && live && mouth) mouth.add(d); },
      check(d) { t.stray = d.stray; t.a.classList.remove('wait'); t.eh.textContent = 'Where it read that'; const known = prove(t, answer, ids); if (d.stray.length) t.left.append(el('p', 'warn', `${d.stray.join(', ')} ${d.stray.length > 1 ? 'are' : 'is'} not in her portfolio, so do not trust ${d.stray.length > 1 ? 'them' : 'it'}.`)); if (d.action && (d.action.kind === 'email' || known)) t.left.append(link('do', d.action.label, d.action.url)); talk.push({ role: 'user', text: heard }, { role: 'assistant', text: answer }); talk = talk.slice(-6); fin = true; },
      done(d) { const n = t.e.querySelectorAll('.card').length; t.left.append(el('p', 'took', `${sec(d.t.all)}${n ? `, from ${n} of ${Object.keys(notes).length} notes` : ''}`)); WIRING.done({ mode: voice ? 'voice' : 'typed', q: heard, hits: t.found.hits, search: t.found.search, size: t.size, answer, said: t.said, device: t.device, sound: t.sound, stray: t.stray, t: d.t, model: d.model, left: d.left, clip: clip ? (clip.size - 44) / 32000 : 0 }); bar([...(d.t.hear ? [['Hearing you', d.t.hear]] : []), ['Finding the notes', d.t.find], ['Waiting for the first word', d.t.first || 0]], d.t.all, voice ? 'Writing and speaking' : 'Writing the answer'); }, error(d) { fail(t, d.text); if (d.kind === 'quiet' || d.kind === 'long') t.head.textContent = 'That did not come through'; fin = true; } };
    try { await stream('/api/ask', f, on, me.signal); if (!fin && !me.signal.aborted) throw Error('cut'); }
    catch (e) { if (me.signal.aborted) { if (!fin) { if (answer) { t.a.classList.remove('wait'); t.right.remove(); } else t.remove(); } return; } fail(t, e.mine ? e.message : 'The connection dropped. Check it and ask again.'); }
    if (now === me) { now = null; if (!mouth || !mouth.busy) rest(); }
  };
  $('type').onsubmit = e => { e.preventDefault(); const q = $('q').value.trim(); if (!q) return $('q').focus(); $('q').value = ''; if (small()) $('q').blur(); ask(q); };

  /* ---- a job ---- */
  const WORD = { shown: 'Shown', partly: 'Partly', missing: 'Not on her portfolio' };
  const rowHead = R => { const h = el('div', 'rh'); h.setAttribute('aria-hidden', 'true'); h.append(el('b', '', 'The job asks for'), el('b', '', 'Her portfolio')); R.append(h); };
  const askRow = d => { const r = el('div', 'row'), a = el('p', 'askd', d.text), v = el('div', 'ver'); if (d.need === 'nice') a.append(el('small', '', 'Nice to have')); v.append(el('p', 'think', 'Looking')); r.append(a, v); r.ask = d; r.v = v; return r; };
  const fill = (r, d) => { r.dataset.v = d.verdict; r.d = d; r.v.innerHTML = ''; r.v.append(el('b', 'vw', WORD[d.verdict]), el('p', '', d.text)); if (d.id && notes[d.id]) r.v.append(btn('src', 'Read it: ' + (d.label || notes[d.id].l), () => open(d.id))); };
  const match = async posting => {
    if (now) now.abort(); const me = now = new AbortController(), t = turn('Reading the job', 'job'), R = el('div', 'rows'), S = el('div', 'sum'), st = el('p', 'aa wait', 'Finding out what it asks for'); t.a = st; t.append(st, S, R); rowHead(R); R.hidden = true; const rows = []; let fin = false, role = ''; $('jobgo').disabled = true; show(t);
    const f = new FormData(); f.append('job', posting);
    const on = { role(d) { role = d.role; t.head.textContent = d.role; }, ask(d) { R.hidden = false; const r = askRow(d); rows.push(r); R.append(r); st.textContent = `It asks for ${rows.length} thing${rows.length > 1 ? 's' : ''} so far`; }, looked() { st.textContent = `Checking ${rows.length} things against her portfolio`; }, row(d) { const r = rows[d.n - 1]; if (r) fill(r, d); },
      done(d) { fin = true; st.remove(); if (!role) t.head.textContent = 'This job'; total(t, S, R, rows, role); t.append(el('p', 'took', `${sec(d.t.all)}. An AI made this from what her portfolio says. She may well have done things it does not mention.`)); WIRING.done({ mode: 'job', role, rows: rows.map(r => ({ ...r.ask, ...r.d })), t: d.t, model: d.model, left: d.left }); bar([['Reading the job', d.t.read], ['Finding the notes', d.t.find]], d.t.all, 'Judging each line'); }, error(d) { fin = true; fail(t, d.text); R.remove(); S.remove(); t.head.textContent = 'No match made'; } };
    try { await stream('/api/match', f, on, me.signal); if (!fin && !me.signal.aborted) throw Error('cut'); } catch (e) { if (me.signal.aborted) { if (!fin) t.remove(); } else { fail(t, e.mine ? e.message : 'The connection dropped. Check it and try again.'); R.remove(); t.head.textContent = 'No match made'; } }
    if (now === me) now = null; $('jobgo').disabled = false;
  };
  const total = (t, S, R, rows, role) => { const n = v => rows.filter(r => r.dataset.v === v).length, open_ = rows.filter(r => r.dataset.v !== 'shown'); let f = '';
    ['shown', 'partly', 'missing'].forEach(v => { if (!n(v)) return; const b = btn('', '', () => { f = f === v ? '' : v; S.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === f)); rows.forEach(r => { r.hidden = !!f && r.dataset.v !== f; }); }); b.dataset.v = v; b.setAttribute('aria-pressed', false); b.append(el('b', '', n(v)), WORD[v]); S.append(b); });
    const D = el('div', 'acts'); if (open_.length) D.append(link('do', `Ask her about the ${open_.length === 1 ? 'open point' : open_.length + ' open points'}`, 'mailto:sanjuktas40@gmail.com?subject=' + encodeURIComponent(role || 'A role') + '&body=' + encodeURIComponent('Hi Sanjukta,\n\nYour portfolio covers a good part of this role. Could you tell me about these?\n\n' + open_.map(r => '- ' + r.ask.text).join('\n') + '\n')));
    const c = btn('plain', 'Copy the result', async () => { const text = (role ? role + '\n\n' : '') + rows.map(r => `${WORD[r.dataset.v]}: ${r.ask.text}\n  ${r.d.text}`).join('\n') + '\n\nMade by the AI on Sanjukta Singha\'s portfolio: ' + location.origin + '/#match'; try { await navigator.clipboard.writeText(text); c.textContent = 'Copied'; } catch (e) { c.textContent = 'Copying is blocked here'; } setTimeout(() => { c.textContent = 'Copy the result'; }, 2000); }); D.append(c); R.after(D); };
  $('jobf').onsubmit = e => { e.preventDefault(); const j = $('job').value.trim(); if (!j) return $('job').focus(); if (small()) $('job').blur(); match(j); }; $('sample').onclick = () => { $('job').value = SAMPLE; $('job').scrollTop = 0; long(); match(SAMPLE); };
  const long = () => { $('jobnote').textContent = $('job').value.length > 7000 ? 'That is long. Only the first 7,000 characters are read.' : 'The posting is read once and not kept.'; }; $('job').oninput = long;

  /* ---- the phone ---- */
  const rest = () => { if (live) { say('Listening.'); ear.guarded = false; idle = Date.now(); } else say('Press Call and ask. You can talk over it.'); }, LAMPS = 12; $('meter').innerHTML = '<i></i>'.repeat(LAMPS);
  const level = v => { const n = Math.min(LAMPS, Math.round(Math.sqrt(v) * 34)); [...$('meter').children].forEach((x, i) => x.classList.toggle('on', i < n)); if (live && !now && !mouth.busy && !ear.turn.on && Date.now() - idle > 50000) hang('No one was talking, so it hung up.'); };
  const lift = async () => { const b = $('talk'); b.disabled = true; say('Connecting.'); try { if (!navigator.mediaDevices || !window.AudioWorkletNode) throw Error('old'); ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume(); mouth = new PHONE.Mouth({ talk() { say('Speaking. Talk over it any time.'); if (ear) ear.guarded = true; }, idle() { if (!now) rest(); } }); mouth.ctx = ctx; if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(''));
      ear = new PHONE.Ear({ level, start() { idle = Date.now(); if (mouth.busy) mouth.stop(); ear.guarded = false; say('It hears you.'); }, end(clip) { ask('', clip); }, cough() { if (!now && !mouth.busy) rest(); } }); await ear.open(ctx); live = true; b.classList.add('live'); b.lastChild.textContent = 'Hang up'; idle = Date.now(); say('Listening. Ask away.'); }
    catch (e) { if (ear) ear.close(); ear = null; live = false; say(e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this page, or type.' : e.name === 'NotFoundError' ? 'There is no microphone here. You can type.' : 'Calls do not work in this browser. You can type.'); } b.disabled = false; };
  const hang = t => { live = false; if (ear) ear.close(); ear = null; if (mouth) mouth.stop(); if (now) now.abort(); now = null; [...$('meter').children].forEach(x => x.classList.remove('on')); $('talk').classList.remove('live'); $('talk').lastChild.textContent = 'Call'; say(t || 'Hung up. Call again any time.'); };
  $('talk').onclick = () => live ? hang() : lift(); addEventListener('pagehide', () => { if (live) hang(); });

  /* ---- where the time went ---- */
  const bar = (P, all, last) => { P = P.filter(p => p[1] > 0); P.push([last, Math.max(0, all - P.reduce((a, p) => a + p[1], 0))]); const L = $('line'), b = el('div', 'tb'), d = el('dl'); L.innerHTML = ''; P.forEach(([n, ms], k) => { const i = el('i'); i.style.cssText = `width:${ms / all * 100}%;--k:var(--s${k})`; b.append(i); const v = el('div'); v.style.setProperty('--k', `var(--s${k})`); v.append(el('dt', '', n), el('dd', '', (ms / 1000).toFixed(ms < 950 ? 2 : 1) + ' s')); d.append(v); }); L.append(el('h3', '', 'Where the time went in your last one'), b, d); };

  /* ---- the notes ---- */
  const open = id => { const n = notes[id], d = $('note'); d.querySelector('h2').textContent = n.l; d.querySelector('p').textContent = n.x; d.querySelector('a').href = n.u; $('askit').onclick = () => { d.close(); go('ask'); ask('Tell me about ' + n.l); }; d.showModal(); }; $('shut').onclick = () => $('note').close(); $('note').onclick = e => { if (e.target === $('note')) $('note').close(); };
  $('starts').append(el('span', '', 'Try'), ...STARTS.map(s => btn('', s, () => ask(s))));
  const first = Object.keys(HASH).find(w => HASH[w] === location.hash) || 'ask'; $('log').append(exAsk()); go(first);
  fetch('/api/board').then(r => r.json()).then(d => { d.notes.forEach(n => { notes[n.id] = n; }); WIRING.names(id => notes[id] ? notes[id].l : id); $('board').append(...d.groups.map(([id, name]) => { const g = el('div', 'grp'); g.append(el('h3', '', name), ...d.notes.filter(n => n.g === id).map(n => btn('', n.l, () => open(n.id)))); return g; })); const ex = document.querySelector('.turn.ex'); if (ex) ex.replaceWith(way === 'job' ? exJob() : exAsk()); }).catch(() => $('board').append(el('p', '', 'The notes did not load. Refresh the page.')));
  addEventListener('hashchange', () => { const w = Object.keys(HASH).find(w => HASH[w] === location.hash); if (w && w !== way) go(w); });
  window.OP = { ask, match, go, trace, get live() { return live; }, get ear() { return ear; }, get mouth() { return mouth; } };
})();
