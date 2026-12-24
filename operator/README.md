# The Operator

Live: https://the-operator.sanjuktas40.workers.dev/

A live agent for the portfolio. Call it or type to it, and it answers from what the portfolio says. The page is a telephone switchboard: every fact it knows is a socket, and cords plug into the ones an answer came from.

## What happens on a call
| Step | What it does | Where |
| --- | --- | --- |
| Hear | The page listens, decides when you have stopped talking, and sends that clip to Whisper | `public/voice.js`, `src/index.js` |
| Find | The question is turned into a vector and compared with 68 passages. A keyword search runs beside it. The two rankings are merged | `src/rag.js` |
| Answer | The best passages go to Gemma 4 with rules: only these facts, say so if they do not hold the answer | `RULES` in `src/index.js` |
| Speak | Each sentence goes to Deepgram Aura as soon as it is complete, so the voice starts early | `say()` in `src/index.js` |
| Check | Every figure in the answer must be in a passage. If not, the page says so | `strayNumbers()` in `src/rag.js` |

```mermaid
flowchart LR
  A[Listen<br/>browser] --> B[Gate<br/>rate limit, budget] --> C[Hear<br/>Whisper] --> D[Find by words<br/>BM25]
  C --> E[Find by meaning<br/>bge-m3]
  D --> F[Merge and pack] 
  E --> F --> G[Write<br/>Gemma 4] --> H[Split into sentences] --> I[Speak<br/>Deepgram Aura] --> K[Connect<br/>the page]
  G --> J[Check figures] --> K
  B -. typed question .-> D
  B -. typed question .-> E
```

That is RAG: retrieval (find), then augmented generation (answer, with the passages added to the prompt). The model is not trained on anything here.

## Why it is built this way
- **Passages are written by hand, one idea each.** Cutting pages every 500 characters is quicker and finds worse. Each passage names its subject, because it will be read alone.
- **Two searches.** Keywords are exact and miss paraphrase. Meaning catches paraphrase and is vague about names. On the test questions keywords alone find 29 of 34.
- **No vector database.** With 68 passages, comparing against all of them takes well under a millisecond. A database such as Vectorize earns its place at tens of thousands.
- **Sentences, not answers.** Waiting for the full answer before speaking would add a second or more of silence.
- **Talking over it works.** While it speaks, the page asks for louder and longer sound before it counts as you, so that its own voice does not interrupt it.
- **A budget.** The free plan gives 10,000 units a day. `DAY` in `src/index.js` caps calls and spoken characters. After the voice cap, the visitor's own device reads the answers. Past the free amount Cloudflare refuses the request and does not bill.

## Change what it knows
Edit `src/knowledge.js` and push. The vectors are worked out again on the next call.

## Try it
```
npm install
npm test                                  # search and listening, no account needed
npm run dev                               # the whole page with pretend models, on localhost:8787
npm run evals -- https://YOUR-ADDRESS     # marks the live agent: right passage, honesty, speed
```

## Put it online
In the Cloudflare dashboard: Workers & Pages, Create, import this repository, root directory `operator`. The defaults do the rest. No keys are needed.

## What it keeps
A count of today's calls. No questions, no audio, no names.
