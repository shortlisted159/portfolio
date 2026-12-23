/* ============================================================
   MORSEL - data layer
   Our own questions come first (bank.js). When a topic runs out, more are
   fetched live from open sources. Puzzles are generated in the app.
   ============================================================ */
(function(){
'use strict';

/* ---------- icons ---------- */
const I = {
  biology:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 3c0 4 8 6 8 9s-8 5-8 9M16 3c0 4-8 6-8 9s8 5 8 9"/><path d="M8.5 7h7M8.5 17h7M7 12h10"/></svg>',
  maths:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 7h6M7 4v6"/><path d="M14 6.5h6"/><path d="M5 16l4 4M9 16l-4 4"/><path d="M14 16h6M14 19.5h6"/></svg>',
  physics:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(120 12 12)"/></svg>',
  chemistry:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6.5L5.5 18a2 2 0 0 0 1.8 3h9.4a2 2 0 0 0 1.8-3L14 9.5V3"/><path d="M8 15h8"/></svg>',
  psychology:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 20v-3a5 5 0 0 0 2-9.5A6 6 0 0 0 5 8c0 1.6.7 2.7 1.5 3.5C7.5 12.5 8 13 8 15v5"/><path d="M8 16h3"/></svg>',
  puzzles:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M10 4h4a1 1 0 0 1 1 1c0 1.5 2 1.5 2 0a1 1 0 0 1 1-1h0v4a1 1 0 0 0 1 1c1.5 0 1.5 2 0 2a1 1 0 0 0-1 1v4h-4a1 1 0 0 1-1-1c0-1.5-2-1.5-2 0a1 1 0 0 1-1 1H5v-4a1 1 0 0 0-1-1c-1.5 0-1.5-2 0-2a1 1 0 0 0 1-1V4Z"/></svg>',
  photography:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L19 6h0a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><circle cx="12" cy="13" r="3.4"/></svg>',
  sports:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v3a5 5 0 0 1-10 0Z"/><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3"/><path d="M12 12v4M9 20h6M10 20l.5-2h3l.5 2"/></svg>',
  ai:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 10h4v4h-4zM12 3v4M12 17v4M3 12h4M17 12h4M4.5 4.5l2.5 2.5M17 17l2.5 2.5M19.5 4.5L17 7M7 17l-2.5 2.5"/></svg>'
};

/* ---------- topic catalogue + per-topic strategy ----------
   kind:'otdb'  -> OpenTDB category, optional keyword bias, Trivia API fallback
   kind:'gen'   -> generated in-app (Puzzles)
*/
const SCI = ['cell','organism','dna','species','blood','plant','animal','bone','gene','bacteria','virus','muscle','heart','protein','enzyme','tissue','organ','leaf','reproduc','evolution'];
const PHY = ['force','energy','light','atom','gravity','speed','wave','heat','electric','magnet','quantum','mass','velocity','radiation','nuclear','particle','temperature','voltage','motion','pressure'];
const CHE = ['element','acid','gas','metal','reaction','compound','periodic','molecule','oxygen','hydrogen','carbon','chemical','bond','ion','salt','liquid','solut','alkali','nitrogen','helium'];
const PSY = ['brain','mind','behaviour','behavior','memory','emotion','freud','cognitive','mental','perception','personality','psych','phobia','dream','stress','conscious'];
const PHO = ['camera','lens','photo','exposure','aperture','shutter','film','image','focal','portrait','darkroom'];
const AIK = ['computer','software','algorithm','data','machine','internet','program','digital','code','network','robot','processor','binary','bit','byte','intelligence','web'];

const TOPICS = [
  { id:'biology',    name:'Biology',     blurb:'Life and living things',   accent:'#2F7D3A', icon:I.biology,    wiki:'Biology',                 strategy:{kind:'otdb', otdb:17, trivia:'science',              bias:SCI} },
  { id:'maths',      name:'Maths',       blurb:'Numbers and logic',        accent:'#2453B8', icon:I.maths,      wiki:'Mathematics',             strategy:{kind:'otdb', otdb:19, trivia:'science'} },
  { id:'physics',    name:'Physics',     blurb:'Matter and energy',        accent:'#5B3FA8', icon:I.physics,    wiki:'Physics',                 strategy:{kind:'otdb', otdb:17, trivia:'science',              bias:PHY} },
  { id:'chemistry',  name:'Chemistry',   blurb:'Elements and reactions',   accent:'#0E6F6B', icon:I.chemistry,  wiki:'Chemistry',               strategy:{kind:'otdb', otdb:17, trivia:'science',              bias:CHE} },
  { id:'psychology', name:'Psychology',  blurb:'Mind and behaviour',       accent:'#B8265A', icon:I.psychology, wiki:'Psychology',              strategy:{kind:'otdb', otdb:9,  trivia:'society_and_culture',  bias:PSY} },
  { id:'puzzles',    name:'Puzzles',     blurb:'Quick brain teasers',      accent:'#A34A00', icon:I.puzzles,    wiki:'Puzzle',                  strategy:{kind:'gen'} },
  { id:'photography',name:'Photography', blurb:'Light and the lens',       accent:'#3A3F4B', icon:I.photography, wiki:'Photography',            strategy:{kind:'otdb', otdb:25, trivia:'arts_and_literature', bias:PHO} },
  { id:'sports',     name:'Sports',      blurb:'Games and athletes',       accent:'#C5361F', icon:I.sports,     wiki:'Sport',                   strategy:{kind:'otdb', otdb:21, trivia:'sport_and_leisure'} },
  { id:'ai',         name:'AI & Computing', blurb:'Machines that think',   accent:'#7A2582', icon:I.ai,         wiki:'Artificial intelligence', strategy:{kind:'otdb', otdb:18, trivia:'science',              bias:AIK} }
];

/* ---------- helpers ---------- */
const _ta = document.createElement('textarea');
function decodeHTML(s){ if(s == null) return s; _ta.innerHTML = s; return _ta.value; }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const rand = (a,b) => a + Math.floor(Math.random()*(b-a+1));
function shuffle(a){ a = [...a]; for(let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; }

async function fetchJSON(url, timeout=9000){
  const ctrl = new AbortController(); const id = setTimeout(()=> ctrl.abort(), timeout);
  try{ const res = await fetch(url, { signal: ctrl.signal, headers:{ 'Accept':'application/json' } }); if(!res.ok) throw new Error('HTTP '+res.status); return await res.json(); }
  finally { clearTimeout(id); }
}
const wikiCache = new Map();

/* ---------- question sources ---------- */
function normalizeOTDB(r){
  const correct = decodeHTML(r.correct_answer);
  return { category: decodeHTML(r.category), text: decodeHTML(r.question), correct, difficulty: r.difficulty,
    options: shuffle([correct, ...(r.incorrect_answers||[]).map(decodeHTML)]) };
}
function hashQ(s){ s = String(s); let h = 2166136261; for(let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function rankQuestions(qs, bias, seen){
  const score = (q)=>{
    const hay = (q.text + ' ' + q.options.join(' ')).toLowerCase();
    const themed = bias ? (bias.some(k => hay.includes(k)) ? 0 : 1) : 0;   // on-topic first
    const fresh  = (seen && seen.has(hashQ(q.text))) ? 4 : 0;              // unseen first (dominant)
    return fresh + themed;
  };
  return [...qs].map((q,i)=>[q,i]).sort((a,b)=> (score(a[0]) - score(b[0])) || (a[1] - b[1])).map(x => x[0]);
}
async function fromOpenTDB(topic, amount, difficulty, seen){
  const { otdb, bias } = topic.strategy;
  const want = Math.min(50, amount * (bias ? 5 : 3));
  const attempts = [ {n:want, d:difficulty}, {n:amount, d:difficulty}, {n:amount, d:''} ];
  let results = null;
  for(const at of attempts){
    const url = `https://opentdb.com/api.php?amount=${at.n}&category=${otdb}&type=multiple` + (at.d ? `&difficulty=${at.d}` : '');
    let data; try{ data = await fetchJSON(url, 9000); }catch(e){ continue; }
    if(data.response_code === 0 && data.results && data.results.length){ results = data.results; break; }
    if(data.response_code === 5){ await sleep(1700); try{ data = await fetchJSON(url, 9000); }catch(e){} if(data && data.response_code === 0 && data.results && data.results.length){ results = data.results; break; } }
  }
  if(!results) throw new Error('opentdb-empty');
  const qs = results.map(normalizeOTDB);
  return rankQuestions(qs, bias, seen).slice(0, amount);
}
async function fromTriviaAPI(topic, amount, difficulty, seen){
  const slug = topic.strategy.trivia; if(!slug) throw new Error('no-fallback');
  const limit = Math.min(50, amount * 3);
  const url = `https://the-trivia-api.com/v2/questions?limit=${limit}&categories=${slug}` + (difficulty ? `&difficulties=${difficulty}` : '');
  const arr = await fetchJSON(url, 9000);
  if(!Array.isArray(arr) || !arr.length) throw new Error('trivia-empty');
  const qs = arr.map(q=>{ const correct = q.correctAnswer; return { category: topic.name, text: q.question && q.question.text ? q.question.text : String(q.question||''), correct, difficulty: q.difficulty, options: shuffle([correct, ...(q.incorrectAnswers||[])]) }; });
  return rankQuestions(qs, null, seen).slice(0, amount);
}

/* ---------- generated puzzles ---------- */
function numOptions(ans){
  const span = Math.max(3, Math.round(Math.abs(ans)*0.2));
  const s = new Set([ans]); let g=0;
  while(s.size < 4 && g++ < 80){ const n = ans + rand(-span, span); if(n >= 0 && n !== ans) s.add(n); }
  while(s.size < 4) s.add(ans + s.size);
  return shuffle([...s].map(String));
}
function puzzleArithmetic(d){
  const ops = d==='hard' ? ['+','−','×','÷'] : d==='medium' ? ['+','−','×'] : ['+','−'];
  const op = ops[rand(0, ops.length-1)]; let a,b,ans;
  if(op === '÷'){ b = rand(2,12); ans = rand(2,12); a = b*ans; }
  else if(op === '×'){ a = rand(2, d==='hard'?15:9); b = rand(2, d==='hard'?15:9); ans = a*b; }
  else { a = rand(d==='hard'?25:9, d==='hard'?99:45); b = rand(2, a-1); ans = op==='+' ? a+b : a-b; if(op==='+'){ ans=a+b; } }
  return { text:`What is ${a} ${op} ${b}?`, correct:String(ans), options:numOptions(ans), explain:`${a} ${op} ${b} equals ${ans}.` };
}
function puzzleSequence(d){
  let seq=[], ans, explain;
  if(d !== 'easy' && Math.random() < .5){ const s=rand(2,5), r=rand(2, d==='hard'?4:3); for(let i=0;i<5;i++) seq.push(s*Math.pow(r,i)); ans=seq.pop(); explain=`Each term multiplies by ${r}.`; }
  else { const s=rand(2,12), st=rand(2, d==='hard'?13:7); for(let i=0;i<5;i++) seq.push(s+st*i); ans=seq.pop(); explain=`Each term adds ${st}.`; }
  return { text:`What comes next?\n${seq.join(',  ')},  ?`, correct:String(ans), options:numOptions(ans), explain };
}
function puzzleOdd(d){
  const base = rand(3, d==='hard'?9:6); const vals = [base*2, base*3, base*4, base*5];
  const odd = base*rand(2,5) + 1; vals[rand(0,3)] = odd;
  return { text:'Which number does not belong?', correct:String(odd), options:shuffle(vals.map(String)), explain:`The others are all multiples of ${base}.` };
}
function generatePuzzles(amount, difficulty){
  const d = difficulty || 'medium', out = [];
  for(let i=0;i<amount;i++){
    const base = (i%3===0) ? puzzleArithmetic(d) : (i%3===1) ? puzzleSequence(d) : puzzleOdd(d);
    out.push({ category:'Puzzles', text:base.text, correct:base.correct, options:base.options, difficulty:d, isPuzzle:true, explain:base.explain });
  }
  return out;
}

/* ---------- Wikipedia summary ---------- */
async function wikiSummary(title){
  if(!title) return null;
  const key = String(title).toLowerCase();
  if(wikiCache.has(key)) return wikiCache.get(key);
  let result = null;
  try{
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}?redirect=true`;
    const d = await fetchJSON(url, 8000);
    if(d && d.type !== 'disambiguation' && (d.thumbnail || d.extract))
      result = { title:d.title||title, extract:d.extract||'', image:d.thumbnail?d.thumbnail.source:null, page:d.content_urls&&d.content_urls.desktop?d.content_urls.desktop.page:null };
  }catch(e){}
  wikiCache.set(key, result); return result;
}
/* ---------- smarter answer -> fact matching ---------- */
function cleanTitle(s){ return String(s||'').trim().replace(/^["'\u201c\u201d]+|["'\u201c\u201d]+$/g,'').replace(/\.+$/,'').replace(/\s+/g,' '); }
function isWeakAnswer(s){
  const t = cleanTitle(s).toLowerCase(); if(!t) return true;
  if(/^(true|false|yes|no|both|neither|all|none|other)$/.test(t)) return true;
  if(/(of the above|of these|the above|none of)/.test(t)) return true;
  if(/^[\d\s.,:%+\-\u2013\u00b0$£€]+$/.test(t)) return true;   // pure numbers / symbols
  if(t.length < 3) return true;
  return false;
}
function bestKeyword(question){
  const q = String(question||'').replace(/<[^>]+>/g,'');
  const caps = q.match(/(?:[A-Z][a-z]+)(?:\s+(?:of|the|de|von|van)?\s*[A-Z][a-z]+)*/g) || [];
  const cap = caps.map(c=>c.trim()).filter(c=>c.length>2).sort((a,b)=>b.length-a.length)[0];
  if(cap) return cap;
  const words = (q.toLowerCase().match(/[a-z]{5,}/g) || []).sort((a,b)=>b.length-a.length);
  return words[0] || null;
}
async function factFor(q){
  if(!isWeakAnswer(q.correct)){
    const f = await wikiSummary(cleanTitle(q.correct));
    if(f && (f.image || f.extract)) return f;
  }
  const kw = bestKeyword(q.text);
  if(kw){ const f2 = await wikiSummary(kw); if(f2 && (f2.image || f2.extract)) return f2; }
  return null;
}

/* ---------- public ---------- */
async function fetchQuestions(topic, amount=8, difficulty='', seen=null){
  if(topic.strategy.kind === 'gen') return generatePuzzles(amount, difficulty);
  try{ return await fromOpenTDB(topic, amount, difficulty, seen); }
  catch(e1){ try{ return await fromTriviaAPI(topic, amount, difficulty, seen); }
    catch(e2){ throw new Error('Could not reach the question sources. Check your connection and try again.'); } }
}

/* our own questions first (instant, on topic, work offline), then the open sources once those run out */
const mk = (topic, r) => ({ category: topic.name, difficulty: r[0], text: r[1], correct: r[2], options: shuffle(r.slice(2,6)), why: r[6], topicId: topic.id });
function fromBank(topic, amount, difficulty, seen){
  const all = (window.MORSEL_BANK[topic.id] || []).filter(r => !difficulty || r[0] === difficulty);
  return shuffle(all.filter(r => !seen || !seen.has(hashQ(r[1])))).slice(0, amount).map(r => mk(topic, r));
}
function bankByHash(h){ for(const t of TOPICS) for(const r of (window.MORSEL_BANK[t.id] || [])) if(hashQ(r[1]) === h) return mk(t, r); return null; }
async function lessonFor(topic, amount, difficulty, seen){
  if(topic.strategy.kind === 'gen') return generatePuzzles(amount, difficulty);
  const own = fromBank(topic, amount, difficulty, seen);
  if(own.length >= amount) return own;
  let live = []; try{ live = await fetchQuestions(topic, amount, difficulty, seen); }catch(e){}
  // for topics that borrow a wider category, keep only what is really on topic
  const bias = topic.strategy.bias, on = q => !bias || bias.some(k => new RegExp('\\b' + k, 'i').test(q.text + ' ' + q.correct));
  const out = own.concat(live.filter(q => on(q) && !own.some(o => o.text === q.text))).slice(0, amount);
  if(out.length < 5) out.push(...fromBank(topic, amount, '', null).filter(q => !out.some(o => o.text === q.text)).slice(0, amount - out.length));
  return out;
}
window.MorselAPI = { TOPICS, fetchQuestions: lessonFor, bankByHash, wikiSummary, factFor, decodeHTML, hashQ };

})();
