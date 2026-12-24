/* Talking to the language models. Used by questions (index.js) and by the job match (match.js). */
export const THINK = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-4-scout-17b-16e-instruct'];

/* Reads a model's stream, whichever of the two shapes it uses, and yields plain text */
export async function* text(stream) {
  const rd = stream.getReader(), dec = new TextDecoder(); let buf = '';
  for (;;) { const { value, done } = await rd.read(); if (done) return; buf += typeof value === 'string' ? value : dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith('data:')) continue; const d = line.slice(5).trim(); if (d === '[DONE]') return; try { const j = JSON.parse(d), t = j.choices ? j.choices[0]?.delta?.content : j.response; if (t) yield t; } catch (e) {} } }
}
/* Asks the first model. If it fails, or has said nothing after 3.5 seconds, the second one is asked as well, and whichever speaks first answers the call. */
const PATIENCE = 3500;
export async function think(env, messages, { wait = PATIENCE, max = 260, warmth = 0.3 } = {}) {
  const start = async model => { const it = text(await env.AI.run(model, { messages, stream: true, max_completion_tokens: max, max_tokens: max, temperature: warmth, chat_template_kwargs: { enable_thinking: false } })), one = await it.next(); if (one.done) throw new Error('empty answer from ' + model); return { model, it, one }; };
  let failed; const a = start(THINK[0]), late = new Promise(r => { failed = r; setTimeout(r, wait); }); a.catch(e => { console.log('first model failed', e.message); failed(); });
  const first = await Promise.race([a.catch(() => null), late]), win = first || await Promise.any([a, start(THINK[1])]).catch(e => { throw e.errors[0]; });
  return { model: win.model, words: (async function* () { yield win.one.value; yield* win.it; })() };
}
