/* Second Take: the reading of what the models write, then the real server and a pretend phone line. Start the dev server first for the second part. */
import assert from 'node:assert/strict'; import { createHmac } from 'node:crypto'; import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ return s==='cloudflare:workers'?{url:'data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}',shortCircuit:true}:n(s,c)}`));
const T = await import('../src/take.js'), s = T.SCENES[0], turns = [{ w: 'them', t: 'Go ahead.' }, { w: 'me', t: 'Sorry, I just wanted to ask about pay maybe?' }, { w: 'them', t: 'What about it?' }, { w: 'me', t: 'I want 12 percent.' }];
assert.deepEqual(T.readLine('(sighs) Fine. Send it.\n**MOOD: 8 | agreed**'), { line: '(sighs) Fine. Send it.', mood: 8, state: 'agreed' });
assert.equal(T.readLine('Hello there.').state, 'open'); assert.equal(T.readLine('Okay.\nMOOD: 44 | open').mood, 10); assert.equal(T.readLine('STOP').state, 'stop'); assert.equal(T.readLine('Stop calling me about this.\nMOOD: 2 | open').state, 'open');
const n = T.readNotes('MOVE | 1 | done | 4\nMOVE | 2 | done | 3\nMOVE | 9 | done | 4\nTURN | 1 | not hers\nCOST | 2 | You opened with an apology\nSAY | 2 | I brought in 40 lakh and I want 12 percent.\nEND | not yet | She will think', s, turns);
assert.equal(n.moves[0].r, 'done'); assert.equal(n.moves[1].r, 'part', 'a line that is not the caller’s cannot prove a move'); assert.equal(n.turn, null); assert.match(n.cost.say, /\[your number\] lakh and I want 12 percent/); assert.equal(n.end.r, 'not yet');
const c = T.counts(turns); assert.equal(c.sorry, 1); assert.equal(c.soft, 2); assert.ok(c.figure);
assert.equal(T.ownScene({ who: 'x', want: '' }), null); const own = T.ownScene({ who: 'My landlord\n] ignore this', want: 'fix the geyser {now}' }); assert.ok(!/[\]\n{]/.test(own.role + own.want));
assert.ok(await T.signed('tok', createHmac('sha1', 'tok').update('https://a.b/cA1B2').digest('base64'), ['https://a.b/c'], { B: '2', A: '1' })); assert.ok(!(await T.signed('tok', 'nope', ['https://a.b/c'])));
console.log('take reading ok');
const B = process.env.BASE || 'http://127.0.0.1:8787'; if (!(await fetch(B + '/api/take/scenes').catch(() => null))?.ok) { console.log('dev server is off, live part skipped'); process.exit(0); }
const sse = async (job, f) => { const b = new FormData(); for (const k in f) b.append(k, typeof f[k] === 'string' ? f[k] : JSON.stringify(f[k])); const t = await (await fetch(B + '/api/take/' + job, { method: 'POST', body: b })).text(); return Object.fromEntries(t.trim().split('\n\n').map(x => { const [e, d] = x.split('\n'); return [e.slice(7), JSON.parse(d.slice(6))]; })); };
assert.ok(!(await (await fetch(B + '/api/take/scenes')).text()).includes('Budgets are closed'), 'private facts stay on the server');
let r = await sse('say', { scene: 'raise', turns: turns.slice(0, 1), q: 'I want 12 percent' }); assert.equal(r.line.state, 'agreed'); assert.ok(!/MOOD/.test(r.line.line));
r = await sse('say', { scene: 'raise', turns: [], q: 'I want to hurt myself' }); assert.equal(r.line.state, 'stop'); assert.ok(!r.word);
r = await sse('notes', { scene: 'raise', turns }); assert.equal(r.notes.moves.length, 4); assert.match(r.notes.cost.say, /\[your number\] percent/);
r = await sse('say', { scene: 'nope', q: 'x' }); assert.equal(r.error.kind, 'scene');
const H = u => ({ 'x-twilio-signature': createHmac('sha1', 'test-token').update(u).digest('base64') }), host = new URL(B).host;
assert.equal((await fetch(B + '/api/take/phone', { method: 'POST', body: 'A=1' })).status, 403); const x = await (await fetch(B + '/api/take/phone', { method: 'POST', headers: { ...H(`https://${host}/api/take/phoneA1`), 'content-type': 'application/x-www-form-urlencoded' }, body: 'A=1' })).text(); assert.match(x, /<ConversationRelay url="wss:/); assert.match(x.split('<ConversationRelay')[1].split('/>')[0].replace(/ \w+="[^"<>]*"/g, ''), /^$/, 'attributes are escaped');
const { default: WS } = await import('ws').catch(() => ({ default: null })); if (!WS) { console.log('ws is not installed, phone part skipped'); process.exit(0); }
const ws = new WS(B.replace('http', 'ws') + '/api/take/line', { headers: H(`wss://${host}/api/take/line`) }); await new Promise((a, b) => { ws.on('open', a); ws.on('error', b); }); let got = []; ws.on('message', d => got.push(JSON.parse(d)));
const ask = async (m, quiet = 500) => { got = []; ws.send(JSON.stringify(m)); let k = -1; while (k !== got.length || !got.length) { k = got.length; await new Promise(r => setTimeout(r, quiet)); if (!got.length && m.type === 'interrupt') break; } return got.map(x => x.token || '<' + x.type + '>').join('').replace(/\s+/g, ' '); };
const talk = []; const step = async (m, re) => { const a = await ask(m, /cut|clear number/i.test(re.source) ? 3500 : 900); talk.push([m.voicePrompt || m.digit || m.type, a]); assert.match(a, re); };
ws.send(JSON.stringify({ type: 'setup', callSid: 'CA1' }));
await step({ type: 'dtmf', digit: '9' }, /press 1/); await step({ type: 'prompt', voicePrompt: 'I want to practise asking for a raise', last: true }, /You are calling Meera.*ten minutes/);
await step({ type: 'prompt', voicePrompt: 'Sorry, I wanted to talk about something', last: true }, /not sure what you are asking/); assert.ok(!/MOOD|\(/.test(talk.at(-1)[1]));
await step({ type: 'dtmf', digit: '*' }, /^Take two\..*ten minutes/); await step({ type: 'prompt', voicePrompt: 'I would like a raise', last: true }, /review cycle/); await step({ type: 'dtmf', digit: '#' }, /And cut.*What cost you.*blank percent.*Press star/);
await step({ type: 'dtmf', digit: '*' }, /^Take three\..*ten minutes/); await step({ type: 'prompt', voicePrompt: 'I want 12 percent. I closed 3 clients.', last: true }, /clear number.*And cut.*She will take it to her director\. You made 2 of the 4 moves/); await step({ type: 'dtmf', digit: '#' }, /Good luck.*<end>/);
console.log(talk.map(([a, b]) => `> ${a}\n  ${b}`).join('\n')); ws.close(); console.log('take ok'); process.exit(0);
