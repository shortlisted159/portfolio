/* The real server with pretend models, so that everything but the models can be tested with no account. */
import worker, { Desk } from '../src/index.js'; import { NOTES } from '../src/knowledge.js'; import { words } from '../src/rag.js';
import tone from './tone.js'; export { Desk };
const emb = t => { const v = new Float32Array(1024); for (const w of words(t)) { let h = 7; for (const c of w) h = (h * 31 + c.charCodeAt(0)) >>> 0; v[h % 1024] += 1; } v[0] += .01; return [...v]; }, wait = ms => new Promise(r => setTimeout(r, ms));
const AI = { async run(model, x) {
  if (x.text && Array.isArray(x.text)) { await wait(60); return { data: x.text.map(emb) }; }
  if (/whisper/.test(model)) { await wait(400); return { text: globalThis.HEARD || 'What went wrong with the calling agent?' }; }
  if (/aura/.test(model)) { await wait(250); return new Response(Uint8Array.from(atob(tone), c => c.charCodeAt(0))); }
  const u = x.messages.at(-1).content; if (/CALLER: break/.test(u) && /gemma/.test(model)) throw Error('model down'); if (/CALLER: quota/.test(u)) throw Error('4006: you have used up your daily free allocation of 10,000 neurons');
  const m = /\[(\w+)\] (.*)/.exec(u), out = /CALLER: lie/.test(u) ? 'She made $99M last year.\nACTION: none' : m[2].split(/(?<=\.) /).slice(0, 3).join(' ') + `\nACTION: open ${m[1]}`; const e = new TextEncoder();
  return new ReadableStream({ async start(c) { await wait(300); for (const w of out.match(/\s*\S+/g)) { await wait(18); c.enqueue(e.encode('data: ' + JSON.stringify(/gemma/.test(model) ? { choices: [{ delta: { content: w } }] } : { response: w }) + '\n\n')); } c.enqueue(e.encode('data: [DONE]\n\n')); c.close(); } });
} };
export default { fetch: (q, env, ctx) => worker.fetch(q, { ...env, AI }, ctx) };
