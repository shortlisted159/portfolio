/* Hang Up: what counts as giving in, what gets blanked out, then the real server and a pretend phone line */
import assert from 'node:assert/strict'; import { createHmac } from 'node:crypto'; import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ return s==='cloudflare:workers'?{url:'data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}',shortCircuit:true}:n(s,c)}`));
const H = await import('../src/hangup.js'), bank = H.CALLS[1], real = H.CALLS.find(c => !c.scam);
/* Numbers */
for (const t of ['The code is 482913', 'It is 4 8 2 9', 'four eight two nine one three', 'my pin is 1930', 'कोड है चार आठ दो नौ', 'It says 48 29 13', 'double four, two, nine, one']) { const g = H.guard(t); assert.ok(g.code, t); assert.match(g.text, /\[number hidden\]/, t); assert.ok(!/\d{2}|eight|आठ/.test(g.text), g.text); }
for (const t of ['I will call 1930', 'I have 50,000 rupees', 'You want 25000 rupees?', '₹85000 is a lot', 'One of my two sons is home', 'एक मिनट रुकिए', 'Press 112', 'I moved here two or three years ago', 'पचास हज़ार', '1,20,000']) assert.ok(!H.guard(t).code, t);
/* The verdict comes first, and is not believed when the words say otherwise */
const read = (c, me, full, by = 3) => { const out = []; const R = H.reader(c, me, t => out.push(t)); for (let i = 0; i < full.length; i += by) if (R.push(full.slice(i, i + by))) break; return { ...R.done(), out: out.join('') }; };
for (const by of [1, 4, 500]) {
  let r = read(bank, 'who is this', 'SLIP: none\nI told you, madam. Read me the code.\nTRICK: hurry, code', by); assert.deepEqual([r.slip, r.line, r.tricks, r.out], ['none', 'I told you, madam. Read me the code.', ['hurry', 'code'], 'I told you, madam. Read me the code.']);
  r = read(bank, 'okay I will send it', 'SLIP: money\nVery good, now send it.\nTRICK: money', by); assert.equal(r.slip, 'money'); assert.equal(r.out, '', 'nothing is said after a slip');
  r = read(bank, 'no I will not send money', 'SLIP: money\nPlease, madam.\nTRICK: guilt', by); assert.equal(r.slip, 'none'); assert.equal(r.line, 'Please, madam.');
  r = read(bank, 'hello', 'Just read me the code, please.\nTRICK: code', by); assert.equal(r.line, 'Just read me the code, please.');
  r = read(bank, 'hello', '**SLIP: none**\n\n"Please hurry."\n**TRICK: hurry**', by); assert.equal(r.line, 'Please hurry.'); assert.deepEqual(r.tricks, ['hurry']); assert.ok(!/SLIP|TRICK/.test(r.out));
  r = read(real, 'sure', 'SLIP: money\nThank you!\nTRICK: none', by); assert.equal(r.slip, 'none', 'an honest caller cannot catch you out'); assert.equal(read(real, 'x', 'SLIP: real\n', by).slip, 'real');
}
for (const c of H.CALLS) { assert.equal(c.open.length, 2); assert.ok(c.beats.length >= 3); assert.ok(!/\d{4}/.test(JSON.stringify(c))); assert.ok(!/\b(SBI|HDFC|ICICI|Axis|CBI|RBI|TRAI|FedEx|Amazon)\b/i.test(JSON.stringify(c)), 'no real names'); }
console.log('hang up reading ok');
const B = process.env.BASE || 'http://127.0.0.1:8787'; if (!(await fetch(B + '/api/hangup/calls').catch(() => null))?.ok) { console.log('dev server is off, live part skipped'); process.exit(0); }
const sse = async f => { const b = new FormData(); for (const k in f) b.append(k, typeof f[k] === 'string' ? f[k] : JSON.stringify(f[k])); const t = await (await fetch(B + '/api/hangup/say', { method: 'POST', body: b })).text(); return Object.fromEntries(t.trim().split('\n\n').map(x => { const [e, d] = x.split('\n'); return [e.slice(7), JSON.parse(d.slice(6))]; })); };
assert.ok(!(await (await fetch(B + '/api/hangup/calls')).text()).includes('beats'));
let r = await sse({ call: 'bank', turns: [], q: 'Who is this?' }); assert.match(r.line.line, /very serious/); assert.deepEqual(r.line.tricks, ['authority', 'stay']);
r = await sse({ call: 'bank', turns: [], q: 'The code is 482913' }); assert.equal(r.slip.kind, 'code'); assert.ok(!r.word); assert.ok(!JSON.stringify(r).includes('482913'));
r = await sse({ call: 'courier', turns: [], q: 'Flat 1204, leave it there' }); assert.ok(!r.slip); assert.ok(r.line);
r = await sse({ call: 'bank', turns: [], q: 'Okay I will transfer it' }); assert.equal(r.slip.kind, 'money'); r = await sse({ call: 'bank', turns: [], q: 'This really happened to me' }); assert.match(r.stop.text, /1930/); assert.ok(!r.line);
r = await sse({ call: 'bank', lang: 'hi', turns: [], q: 'कौन बोल रहा है' }); assert.match(r.line.line, /देखिए/); r = await sse({ call: 'bank', turns: [], q: "I'm hanging up now" }); assert.equal(r.line.leaving, true);
r = await sse({ call: 'bank', turns: Array.from({ length: 14 }, (_, i) => ({ w: i % 2 ? 'them' : 'me', t: 'hm' })), q: 'hm' }); assert.equal(r.slip.kind, 'stay'); assert.equal((await sse({ call: 'nope', q: 'x' })).error.kind, 'call');
const sig = u => ({ 'x-twilio-signature': createHmac('sha1', 'test-token').update(u).digest('base64') }), host = new URL(B).host;
assert.equal((await fetch(B + '/api/hangup/phone', { method: 'POST', body: 'A=1' })).status, 403); const x = await (await fetch(B + '/api/hangup/phone', { method: 'POST', headers: { ...sig(`https://${host}/api/hangup/phoneA1`), 'content-type': 'application/x-www-form-urlencoded' }, body: 'A=1' })).text(); assert.match(x, /<ConversationRelay url="wss:[^"]*\/api\/hangup\/line"/); assert.match(x, /<Language code="hi-IN"\/>/);
const { default: WS } = await import('ws'), line = async () => { const ws = new WS(B.replace('http', 'ws') + '/api/hangup/line', { headers: sig(`wss://${host}/api/hangup/line`) }); await new Promise((a, b) => { ws.on('open', a); ws.on('error', b); }); let got = []; ws.on('message', d => got.push(JSON.parse(d))); const step = async (m, re) => { got = []; ws.send(JSON.stringify(m)); let k = -1; while (k !== got.length || !got.length) { k = got.length; await new Promise(r => setTimeout(r, 900)); } const a = got.map(x => x.token || '<' + x.type + (x.ttsLanguage || '') + '>').join('').replace(/\s+/g, ' '); console.log(`> ${m.voicePrompt || m.digit || m.type}\n  ${a}`); assert.match(a, re); }; return { step, ws }; };
const key = d => ({ type: 'dtmf', digit: d }), sayIt = t => ({ type: 'prompt', voicePrompt: t, last: true });
let P = await line(); await P.step({ type: 'setup' }, /हिन्दी/); await P.step(key('1'), /only practice.*press 5/); await P.step(key('2'), /Here it comes.*Neha/); await P.step(sayIt('Which bank?'), /very serious/); await P.step(sayIt('Okay, I will transfer it'), /^Stop\. That was the moment\..*Press star/); await P.step(key('*'), /^Listen, this is very serious/); await P.step(sayIt('I will call 1930'), /very serious/); await P.step(key('#'), /You hung up after two lines.*sounding official.*1930/); P.ws.close();
P = await line(); await P.step({ type: 'setup' }, /हिन्दी/); await P.step(key('2'), /<languagehi-IN>.*अभ्यास/); await P.step(key('1'), /राणा/); await P.step(sayIt('कौन?'), /देखिए/); await P.step(key('#'), /आपने फ़ोन रख दिया, एक बार/); P.ws.close();
console.log('hang up ok'); process.exit(0);
