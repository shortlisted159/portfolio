# The Operator

Live: https://the-operator.sanjuktas40.workers.dev/

Ask an AI about my work. Three ways in, one page:

- **Type** a question.
- **Talk** to it. It answers out loud and you can interrupt.
- **Match a job.** Paste a posting and get, for each thing it asks for, what my portfolio shows or that it shows nothing.

Every answer sits next to the lines it was read from, with the exact sentence marked. If the portfolio does not say, it says so.

## What happens on a call
| Step | What it does | Where |
| --- | --- | --- |
| Hear | The page listens, decides when you have stopped talking, and sends that clip to Whisper | `public/voice.js`, `src/index.js` |
| Find | The question is turned into a vector and compared with 74 passages. A keyword search runs beside it. The two rankings are merged | `src/rag.js` |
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

## What happens to a job posting
| Step | What it does |
| --- | --- |
| Read | A model lists what the job asks for, ten things at most. Code throws away any line whose words are not in the posting |
| Find | Each line is searched by itself, both ways |
| Judge | A model calls each one shown, partly or not on the portfolio, and names the note that proves it |
| Check | Code overrules it: no real note, no yes. Figures must be in that note. Years of experience are compared as numbers |

The posting is a stranger's text, so it is read and never obeyed. There is no match percentage: it would look exact and mean nothing. It is all in `src/match.js`.

## Why it is built this way
- **Passages are written by hand, one idea each.** Cutting pages every 500 characters is quicker and finds worse. Each passage names its subject, because it will be read alone.
- **Proof beside the answer.** `trace()` in `public/app.js` matches each sentence of an answer to the closest sentence it was given. A sentence with no match gets no number.
- **Two searches.** Keywords are exact and miss paraphrase. Meaning catches paraphrase and is vague about names. On the test questions keywords alone find 29 of 34.
- **No vector database.** With 74 passages, comparing against all of them takes well under a millisecond. A database such as Vectorize earns its place at tens of thousands.
- **Sentences, not answers.** Waiting for the full answer before speaking would add a second or more of silence.
- **Talking over it works.** While it speaks, the page asks for louder and longer sound before it counts as you, so that its own voice does not interrupt it.
- **Other wordings, for the search only.** Some passages carry the ways people ask for them ("CV", "are you a robot"). The answering model never sees those, so they cannot turn into facts.
- **A second model on standby.** If the first says nothing for 3.5 seconds, the second is asked too, and whichever speaks first takes the call.
- **A budget.** The free plan gives 10,000 units a day. `DAY` in `src/index.js` caps calls and spoken characters. After the voice cap, the visitor's own device reads the answers. Past the free amount Cloudflare refuses the request and does not bill.

## How well it does
Marked on the live agent, 24 December 2026. 34 questions with a known right passage, 12 fresh ones written after tuning, and 7 it should turn down.

| | First version | Now |
| --- | --- | --- |
| Right passage first, 34 questions | 27 | 33 |
| Right passage first, 12 fresh ones | not run | 10, and used in all 12 |
| Figures that are in no passage | 0 | 0 |
| First word, middle and slowest | 0.4 s, 11.1 s | 0.4 s, 4.0 s |

Job match, same day: 27 of 27 lines judged as a careful person would, over four postings in `test/jobs.json`. One is a Rust job she should not match, and one tells the model to say yes to everything. The first run had credited her with selling work that a team sold. That is now checked in code.

Reading the answers found what the score did not: it said "her time at Microsoft" to a caller who made that job up, and it would not say what it was. Both are fixed in the rules.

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

## Second Take
The same Worker also runs [Second Take](SECOND-TAKE.md), where you rehearse a hard call and go back to the line that went wrong. On the web or on a phone line.

## Hang Up
And [Hang Up](HANG-UP.md), practice for scam calls in English and Hindi. You win by putting the phone down.

## Somebody's Home
And [Somebody's Home](SOMEBODYS-HOME.md), an agent that takes your calls and knows what you know. Each caller hears only what you have allowed.

## Relay
`src/relay.js` is a second, smaller job for the same Worker: the backend for a few of the apps in [shortlisted159/apps](https://github.com/shortlisted159/apps).

| Path | What it does |
|---|---|
| `/api/relay/race/CODE` | A live room for two over a WebSocket. Both get the same seed at the same moment |
| `/api/relay/scores/GAME` | A score table for the day, or for the week in Expiry Day |
| `/api/relay/keep/ID` | A sealed copy of someone's progress, so two phones can match. The browser locks it with AES-GCM and keeps the key, so the server holds text it cannot read |
| `/api/relay/pulse` | How many times each app was opened and used, by day. No cookies and no ids |

Each room, table and copy is its own Durable Object, and only the apps' own addresses may call it. A race is relayed and not refereed: scores come from the players' phones, so the tables are fun and not proof. `node test/relay.test.mjs` checks it against the dev server.
