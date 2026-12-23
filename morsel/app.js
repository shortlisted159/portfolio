/* ============================================================
   MORSEL - controller
   Orchestrates topics, the lesson deck, results, and light
   on-device progress. All content comes from MorselAPI.
   ============================================================ */
(function(){
'use strict';

const API = window.MorselAPI;
const $  = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

function el(tag, attrs, kids){
  const n = document.createElement(tag);
  if(attrs) for(const k in attrs){ if(k === 'class') n.className = attrs[k]; else if(k === 'html') n.innerHTML = attrs[k]; else n.setAttribute(k, attrs[k]); }
  if(kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(c=>{ if(c == null) return; n.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return n;
}

/* ---------- state ---------- */
const STORE = 'morsel-state-v1';
const base = { xp:0, streak:0, bestStreak:0, lastDay:null, lessons:0, correct:0, answered:0, sound:true, difficulty:'any', seen:[], saved:[], due:{}, dayKey:null, dayXp:0, lastLevel:1, topicStats:{} };
const GOAL = 50, GAPS = [1, 3, 7, 21];   // days until a missed question comes back, each time you get it right
let state = (()=>{ try{ const fresh = JSON.parse(JSON.stringify(base)), old = JSON.parse(localStorage.getItem(STORE)||'{}') || {}; for(const k in fresh) if(old[k] != null && typeof old[k] === typeof fresh[k] && Array.isArray(old[k]) === Array.isArray(fresh[k]) || k === 'lastDay' || k === 'dayKey') fresh[k] = old[k] ?? fresh[k]; return fresh; }catch(e){ return JSON.parse(JSON.stringify(base)); } })();
const save = () => { try{ localStorage.setItem(STORE, JSON.stringify(state)); }catch(e){} };
const todayKey = () => new Date().toLocaleDateString('en-CA');
const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate()-1); return d.toLocaleDateString('en-CA'); };

const rankName = (l) => l>=14 ? 'Polymath' : l>=10 ? 'Savant' : l>=7 ? 'Scholar' : l>=5 ? 'Sharp' : l>=3 ? 'Quick' : 'Curious';
function levelInfo(xp){ let level=1, span=80, acc=0; while(xp >= acc+span){ acc+=span; level++; span+=40; } return { level, into:xp-acc, span, name:rankName(level) }; }
function ensureDay(){ const t = todayKey(); if(state.dayKey !== t){ state.dayKey = t; state.dayXp = 0; save(); } }
function renderGlass(host, frac){
  const h = 44 * Math.max(0, Math.min(1, frac)), y = 53 - h;
  host.innerHTML = `<clipPath id="gl"><path d="M5 4h36l-4 48a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3Z"/></clipPath><g clip-path="url(#gl)"><rect width="46" height="58" fill="#DCE8F8"/><rect y="${y}" width="46" height="60" fill="#FF9A1F"/><rect y="${y}" width="46" height="3" fill="#FFC46B"/></g><path d="M5 4h36l-4 48a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3Z" fill="none" stroke="#14213D" stroke-width="2.4"/><path d="M30 2 24 40" stroke="#D92B1A" stroke-width="3.4" stroke-linecap="round"/>`;
}

/* ---------- effects ---------- */
const prefersReduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let audio = null;
function tone(type){
  const hap = { correct:12, wrong:[18,40,18], win:[12,30,12,30] };
  navigator.vibrate && navigator.vibrate(hap[type] || 8);
  if(!state.sound) return;
  try{ audio = audio || new (window.AudioContext||window.webkitAudioContext)(); if(audio.state==='suspended') audio.resume(); }catch(e){ return; }
  const b = (f,d,w=0,g=.045,wave='sine')=>{ const o=audio.createOscillator(),gn=audio.createGain(); o.type=wave; o.frequency.value=f; const t=audio.currentTime+w; gn.gain.setValueAtTime(g,t); gn.gain.exponentialRampToValueAtTime(.0008,t+d); o.connect(gn).connect(audio.destination); o.start(t); o.stop(t+d+.02); };
  if(type==='correct'){ b(523,.1); b(784,.12,.05); }
  else if(type==='wrong') b(170,.16,0,.05,'square');
  else if(type==='win') [523,659,784,1046].forEach((f,i)=>b(f,.14,i*.09));
}
function confettiBurst(colors){
  if(prefersReduced()) return; const c=$('#confetti'); if(!c) return; const ctx=c.getContext('2d');
  const dpr=Math.min(2,window.devicePixelRatio||1); c.width=innerWidth*dpr; c.height=innerHeight*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
  colors = colors || ['#C5361F','#F2A900','#2F7D3A','#2453B8','#B8265A'];
  const cx=innerWidth/2, cy=innerHeight*0.4, parts=[];
  for(let i=0;i<88;i++){ const a=Math.random()*Math.PI*2, sp=4+Math.random()*7; parts.push({x:cx,y:cy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-3,g:.18+Math.random()*.1,s:4+Math.random()*5,rot:Math.random()*6,vr:(Math.random()-.5)*.3,col:colors[i%colors.length],life:60+Math.random()*30}); }
  let frame=0; const id=setInterval(()=>{ frame++; ctx.clearRect(0,0,innerWidth,innerHeight); let alive=false;
    for(const p of parts){ if(p.life<=0) continue; alive=true; p.vy+=p.g; p.x+=p.vx; p.y+=p.vy; p.rot+=p.vr; p.life--; ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot); ctx.globalAlpha=Math.max(0,p.life/40); ctx.fillStyle=p.col; ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s*0.6); ctx.restore(); }
    if(!alive||frame>150){ clearInterval(id); ctx.clearRect(0,0,innerWidth,innerHeight); } },1000/60);
}
function animateNumber(node,to,ms=650){ to=Math.round(to); if(prefersReduced()){node.textContent=to;return;} const s=performance.now(); (function step(t){ const p=Math.min(1,(t-s)/ms); node.textContent=Math.round(to*(1-Math.pow(1-p,3))); if(p<1) requestAnimationFrame(step); })(s); }

/* ---------- routing / overlay ---------- */
function show(id){
  $$('.view').forEach(v=>v.classList.remove('active')); $(id).classList.add('active'); window.scrollTo(0,0);
  // the phone's back button goes back to the table, not off the site
  if(id !== '#homeView' && !(history.state && history.state.in)) history.pushState({ in:1 }, '');
}
addEventListener('popstate', ()=>{ if(!$('#homeView').classList.contains('active')) goHome(); });
function setAccent(target, color){ const n = typeof target==='string'?$(target):target; if(n) n.style.setProperty('--accent', color); }
function showOverlay(msg, id){ $('#overlayPlate').innerHTML = Snack.plate(id || (L && L.topic.id) || 'physics'); $('#overlayMsg').textContent = msg || 'Loading'; $('#overlay').classList.add('show'); }
function hideOverlay(){ $('#overlay').classList.remove('show'); }

/* ---------- picture: a real one from Wikipedia, or none ---------- */
function buildHero(url, caption){
  const h = el('div',{class:'cardhero'}), img = new Image(); img.alt = caption || '';
  img.addEventListener('load', ()=> img.classList.add('loaded')); img.addEventListener('error', ()=> h.remove());
  h.append(img); if(caption) h.append(el('div',{class:'cap'}, caption)); img.src = url; return h;
}

/* ============================================================
   HOME
   ============================================================ */
function renderHome(){
  ensureDay();
  const li = levelInfo(state.xp);
  $('#xpChip').textContent = li.level;
  const run = (state.lastDay === todayKey() || state.lastDay === yesterdayKey()) ? state.streak : 0, done = state.dayXp >= GOAL;
  renderGlass($('#glass'), state.dayXp / GOAL);
  $('#goalText').textContent = done ? 'Glass full for today' : `${state.dayXp} of ${GOAL} points today`;
  $('#goalSub').textContent = run ? `${run} day${run === 1 ? '' : 's'} in a row${done ? '' : '. Fill it to keep going'}` : 'Fill the glass to start a streak';
  $$('#difficultyPicker button').forEach(b => b.classList.toggle('selected', b.dataset.d === state.difficulty));
  const due = dueNow(), all = Object.keys(state.due || {}).length; $('#review').hidden = !all;
  $('#reviewText').textContent = due.length ? due.length + (due.length === 1 ? ' question you missed is' : ' questions you missed are') + ' ready to try again.' : all + ' waiting. The next one comes back ' + nextDue() + '.';
  $('#reviewGo').hidden = !due.length; $('#reviewPlate').innerHTML = Snack.plate('review');
  const grid = $('#topicGrid'); grid.innerHTML = '';
  API.TOPICS.forEach(topic=>{
    const ts = state.topicStats[topic.id], card = el('button',{class:'topic-card'});
    card.innerHTML = Snack.plate(topic.id) + `<span class="tag"><h3>${topic.name}</h3><p>${ts && ts.lessons ? 'best ' + Math.round(ts.bestAcc/100*SIZE) + ' of ' + SIZE : topic.blurb}</p></span>`;
    card.addEventListener('click', ()=> startLesson(topic));
    grid.appendChild(card);
  });
  renderSavedSection();
}

/* ============================================================
   LESSON
   ============================================================ */
const SIZE = 8;
let L = null, visit = 0; // active lesson, and a counter so a slow load cannot open after you left

let busy = false;
async function startLesson(topic){
  if(busy) return; busy = true; const mine = ++visit;
  showOverlay('Making your ' + topic.name.toLowerCase().replace('ai &','AI &'), topic.id);
  setAccent('#lessonView', topic.accent); setAccent('#resultView', topic.accent);
  const diff = state.difficulty === 'any' ? '' : state.difficulty;
  const seen = new Set(state.seen);
  try{
    const qs = await API.fetchQuestions(topic, SIZE, diff, seen);
    if(!qs.length) throw new Error('No questions could be loaded. Check your connection and try again.');
    if(mine !== visit) return;
    const items = qs.map((q, idx)=>{
      const it = { q, idx, fact: undefined };
      if(q.isPuzzle || q.why){ it.fact = null; it.factPromise = Promise.resolve(null); }
      else it.factPromise = API.factFor(q).then(f=>{ it.fact = f; return f; }).catch(()=>{ it.fact = null; return null; });
      return it;
    });
    // remember these questions so they do not resurface soon
    const fresh = items.filter(it => !it.q.isPuzzle).map(it => API.hashQ(it.q.text));
    if(fresh.length){ state.seen = [...state.seen, ...fresh].slice(-800); save(); }
    L = { topic, items, index:0, correct:0, xp:0, answered:0, t0:Date.now() };
    hideOverlay();
    show('#lessonView');
    renderQuestion(0);
  }catch(err){
    if(mine !== visit) return;
    hideOverlay();
    show('#lessonView');
    renderLessonError(topic, err.message || 'Something went wrong.');
  }finally{ busy = false; }
}

/* ---------- missed questions come back ---------- */
const dayPlus = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
const dueNow = () => Object.entries(state.due || {}).filter(([, v]) => v.on <= todayKey()).map(([h]) => h);
function nextDue(){ const on = Object.values(state.due).map(v => v.on).sort()[0]; return on === dayPlus(1) ? 'tomorrow' : 'on ' + new Date(on + 'T12:00').toLocaleDateString('en-GB', { day:'numeric', month:'long' }); }
function schedule(q, ok){
  if(!q.why) return; const h = API.hashQ(q.text), D = state.due = state.due || {}, cur = D[h];
  if(!ok) D[h] = { step:0, on: dayPlus(GAPS[0]) };
  else if(cur){ const s = cur.step + 1; if(s >= GAPS.length) delete D[h]; else D[h] = { step:s, on: dayPlus(GAPS[s]) }; }
  save();
}
function startReview(){
  const qs = dueNow().slice(0, SIZE).map(API.bankByHash).filter(Boolean); if(!qs.length) return;
  const topic = { id:'review', name:'Second helping', accent:'#B8265A' };
  setAccent('#lessonView', topic.accent); setAccent('#resultView', topic.accent);
  L = { topic, items: qs.map((q, idx) => ({ q, idx, fact:null })), index:0, correct:0, xp:0, answered:0, t0:Date.now() };
  show('#lessonView'); renderQuestion(0);
}

const dish = (host, eaten, move)=>{ host.innerHTML = Snack.plate(L.topic.id, eaten, L.items.length); host.className = 'dish'; if(move){ void host.offsetWidth; host.classList.add(move); } };
const diffBonus = (d) => d === 'hard' ? 10 : d === 'medium' ? 5 : 0;
const KEYS = ['A','B','C','D','E','F'];

function renderQuestion(i){
  L.index = i;
  const item = L.items[i], q = item.q;
  $('#lessonKicker').textContent = L.topic.name;
  $('#lessonCount').textContent = (i+1) + ' of ' + L.items.length;
  dish($('#dish'), i);

  const deck = $('#deck'); deck.innerHTML = '';
  const card = el('div',{class:'card qcard'});
  card.append(el('h2',{class:'qtext'}, q.text));
  const opts = el('div',{class:'options'});
  const foot = el('div',{class:'qfeedback'});
  let answered = false;
  q.options.forEach((opt, idx)=>{
    const b = el('button',{}, [ el('span',{class:'key'}, KEYS[idx]), el('span',{}, opt) ]);
    b.addEventListener('click', ()=>{
      if(answered) return; answered = true;
      const ok = opt === q.correct;
      L.answered++;
      [...opts.children].forEach(x=> x.disabled = true);
      if(ok){ b.classList.add('correct'); L.correct++; L.xp += 10 + diffBonus(q.difficulty); }
      else { b.classList.add('wrong'); [...opts.children].forEach(x=>{ if(x.lastChild.textContent === q.correct) x.classList.add('correct'); else if(x !== b) x.classList.add('dim'); }); }
      tone(ok ? 'correct' : 'wrong'); dish($('#dish'), i+1, ok ? 'chomp' : 'sad');
      schedule(q, ok); settle(i);
      explain(i, ok, foot);
    });
    opts.appendChild(b);
  });
  card.append(opts, foot);
  deck.appendChild(card);
}

/* the reason comes right under the answer, on the same napkin */
async function explain(i, ok, foot){
  const item = L.items[i], q = item.q, here = L, last = i >= L.items.length - 1;
  foot.className = 'qfeedback ' + (ok ? 'good' : 'bad');
  foot.append(el('h2',{}, ok ? 'Yes.' : 'Not that one.'));
  const body = el('div'), next = el('button',{class:'primary-button next'}, last ? 'See how you did' : 'Next bite');
  next.addEventListener('click', ()=>{ if(L !== here) return; last ? finishLesson() : renderQuestion(i+1); });
  foot.append(body, next); next.focus({ preventScroll:true }); setTimeout(()=> next.scrollIntoView({ block:'nearest', behavior: prefersReduced() ? 'auto' : 'smooth' }), 60);
  if(q.why || q.isPuzzle){
    body.append(el('p',{class:'fext'}, q.why || q.explain));
    if(q.why) body.append(el('div',{class:'fact-actions'}, [makeSavePill({ title:q.correct, extract:q.why + ' (' + q.text + ')' })]));
    return;
  }
  const fact = item.fact === undefined ? await item.factPromise.catch(()=>null) : item.fact;
  if(L !== here || L.index !== i || !fact || !(fact.image || fact.extract)) return;
  if(fact.image) body.append(buildHero(fact.image, fact.title));
  if(fact.extract) body.append(el('p',{class:'fext'}, fact.extract));
  const row = el('div',{class:'fact-actions'}, [makeSavePill(fact)]); if(fact.page) row.append(sourceLink(fact.page)); body.append(row);
}

function renderLessonError(topic, msg){
  const deck = $('#deck'); deck.innerHTML = '';
  $('#lessonKicker').textContent = topic.name; $('#lessonCount').textContent = ''; $('#dish').innerHTML = Snack.plate(topic.id, 8, 8);
  const box = el('div',{class:'errbox'}, [ el('h2',{}, 'The kitchen is closed'), el('p',{}, msg) ]);
  const retry = el('button',{class:'primary-button'}, 'Try again');
  retry.addEventListener('click', ()=> startLesson(topic));
  box.append(retry);
  deck.append(box, el('button',{class:'text-button'}, 'Back to topics'));
  deck.querySelector('.text-button').addEventListener('click', goHome);
}

/* ---------- finish ---------- */
function completeDay(){
  const t = todayKey();
  if(state.lastDay === t) return;
  state.streak = state.lastDay === yesterdayKey() ? state.streak + 1 : 1;
  state.lastDay = t; state.bestStreak = Math.max(state.bestStreak, state.streak);
}
/* points count as you earn them, so leaving halfway loses nothing */
function settle(){
  ensureDay(); const was = state.dayXp, gain = L.xp - (L.paid||0), right = L.correct - (L.paidRight||0);
  L.from = L.from || levelInfo(state.xp).level;
  state.xp += gain; state.dayXp += gain; state.correct += right; state.answered++; L.paid = L.xp; L.paidRight = L.correct;
  if(was < GOAL && state.dayXp >= GOAL){ completeDay(); L.goal = true; }
  save();
}
function finishLesson(){
  const n = L.items.length, acc = L.correct / Math.max(1, n), level = levelInfo(state.xp).level, up = level > (L.from || level), t = L.topic;
  state.lessons++;
  if(t.id !== 'review'){ const ts = state.topicStats[t.id] || { lessons:0, bestAcc:0, correct:0, answered:0 }; ts.lessons++; ts.correct += L.correct; ts.answered += L.answered; ts.bestAcc = Math.max(ts.bestAcc, Math.round(acc*100)); state.topicStats[t.id] = ts; }
  state.lastLevel = level; save();
  const m = up ? `Level ${level}, ${rankName(level)}` : L.goal ? (state.streak > 1 ? `Glass full, ${state.streak} days in a row` : 'Glass full for today') : '';
  $('#resultMilestone').textContent = m; $('#resultMilestone').hidden = !m;
  $('#resultTitle').textContent = L.correct === n ? 'Clean plate.' : acc >= .6 ? `${L.correct} of ${n}. Tasty.` : `${L.correct} of ${n}. Tough one.`;
  const missed = n - L.correct, back = L.items.some(x => x.q.why);
  $('#resultCopy').textContent = !missed ? 'Every bite was right.' : back ? `The ${missed === 1 ? 'one' : missed} you missed ${missed === 1 ? 'comes' : 'come'} back tomorrow, then after 3, 7 and 21 days.` : 'Have another go whenever you like.';
  const bill = $('#resultGrid'); bill.innerHTML = '';
  [['Right', `${L.correct} of ${n}`], ['Points', L.xp], ['Time', (s => Math.floor(s/60) + ':' + String(s%60).padStart(2,'0'))(Math.round((Date.now()-L.t0)/1000))]].forEach(([a,b]) => bill.append(el('div',{}, [el('span',{}, a), el('strong',{}, String(b))])));
  $('#resultPrimary').textContent = t.id === 'review' ? 'Back to the table' : 'Another plate';
  show('#resultView'); dish($('#resultDish'), n); $('#xpChip').textContent = level;
  if(up || acc >= .8){ tone('win'); confettiBurst(['#D92B1A','#FFC928','#1F7A3F','#2C6BD1','#F48FB4']); } else tone('correct');
}

function goHome(){ visit++; busy = false; hideOverlay(); L = null; if(history.state && history.state.in) history.back(); show('#homeView'); renderHome(); }

/* ============================================================
   SAVED MORSELS
   ============================================================ */
function sourceLink(page){
  return el('a',{class:'fsource', href:page, target:'_blank', rel:'noopener'}, [ 'Wikipedia' ]);
}
const savedKey = (fact) => fact.page || fact.title;
const isSaved = (key) => state.saved.some(s => s.key === key);
function toggleSave(fact){
  const key = savedKey(fact);
  if(isSaved(key)){ state.saved = state.saved.filter(s => s.key !== key); }
  else {
    state.saved.unshift({ key, title:fact.title, extract:fact.extract||'', image:fact.image||null, page:fact.page||null,
      topic: L ? L.topic.id : null, accent: L ? L.topic.accent : '#A34A00', ts: Date.now() });
    state.saved = state.saved.slice(0, 200);
    tone('correct');
  }
  save(); renderSavedSection();
}
function makeSavePill(fact){
  const key = savedKey(fact);
  const pill = el('button',{class:'save-pill'});
  const sync = ()=>{ const on = isSaved(key); pill.classList.toggle('on', on);
    pill.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="${on?'currentColor':'none'}" stroke="currentColor" stroke-width="1.7"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/></svg><span>${on?'Kept':'Keep this'}</span>`; };
  pill.addEventListener('click', ()=>{ toggleSave(fact); sync(); });
  sync(); return pill;
}
function renderSavedSection(){
  const sec = $('#savedSection');
  if(!state.saved.length){ sec.hidden = true; return; }
  sec.hidden = false;
  $('#seeAllSaved').textContent = 'See all ' + state.saved.length;
  const sc = $('#savedScroller'); sc.innerHTML = '';
  state.saved.slice(0, 10).forEach(s=>{
    const c = el('button',{class:'saved-mini'});
    c.style.setProperty('--c', s.accent || '#A34A00');
    if(s.image) c.append(buildHero(s.image));
    c.append(el('span',{}, s.title));
    c.addEventListener('click', openSaved);
    sc.appendChild(c);
  });
}
function openSaved(){
  const list = $('#savedList'); list.innerHTML = '';
  $('#savedCount').textContent = state.saved.length ? state.saved.length : '';
  if(!state.saved.length){
    list.append(el('div',{class:'errbox'}, [ el('h2',{}, 'Nothing saved yet'), el('p',{}, 'Tap Keep this under any answer and it will wait for you here.') ]));
  } else {
    state.saved.forEach(s=>{
      const card = el('div',{class:'card saved-card'});
      card.style.setProperty('--accent', s.accent || '#A34A00');
      if(s.image) card.append(buildHero(s.image, s.title));
      card.append(el('h3',{class:'ftitle'}, s.title));
      if(s.extract) card.append(el('p',{class:'fext'}, s.extract));
      const row = el('div',{class:'fact-actions'});
      if(s.page) row.append(sourceLink(s.page));
      const rm = el('button',{class:'save-pill on'}, [ el('span',{}, 'Remove') ]);
      rm.addEventListener('click', ()=>{ state.saved = state.saved.filter(x => x.key !== s.key); save(); openSaved(); renderSavedSection(); });
      row.append(rm); card.append(row);
      list.append(card);
    });
  }
  show('#savedView');
}

/* ============================================================
   BOOT
   ============================================================ */
$('#homeButton').addEventListener('click', goHome);
$('#exitLesson').addEventListener('click', goHome);
$('#resultHomeButton').addEventListener('click', goHome);
$('#resultPrimary').addEventListener('click', ()=> L && L.topic.id !== 'review' ? startLesson(L.topic) : goHome());
$('#reviewGo').addEventListener('click', startReview);
document.addEventListener('keydown', e => { if(e.metaKey || e.ctrlKey || e.altKey || !$('#lessonView').classList.contains('active')) return; const n = '1234'.indexOf(e.key) >= 0 ? +e.key - 1 : 'abcd'.indexOf(e.key.toLowerCase()); const b = n >= 0 && e.key.length === 1 && document.querySelectorAll('.options button')[n]; if(b && !b.disabled) b.click(); });
function openAbout(){
  const li = levelInfo(state.xp);
  const accPct = state.answered ? Math.round(state.correct/state.answered*100) + '%' : '\u2013';
  $('#aboutRecord').innerHTML =
    `<div><span>Level</span><b>${li.level}, ${li.name}</b></div>` +
    `<div><span>Points</span><b>${state.xp}</b></div>` +
    `<div><span>Best streak</span><b>${state.bestStreak === 1 ? '1 day' : state.bestStreak + ' days'}</b></div>` +
    `<div><span>Lessons</span><b>${state.lessons}</b></div>` +
    `<div><span>Accuracy</span><b>${accPct}</b></div>`;
  $('#aboutDialog').showModal();
}
$('#aboutButton').addEventListener('click', openAbout);
$('#goalStat').addEventListener('click', openAbout);
$('#closeAbout').addEventListener('click', ()=> $('#aboutDialog').close());
$('#aboutDialog').addEventListener('click', (e)=>{ if(e.target === $('#aboutDialog')) $('#aboutDialog').close(); });
$('#resetProgress').addEventListener('click', (e)=>{ const b = e.currentTarget; if(!b.dataset.sure){ b.dataset.sure = 1; b.textContent = 'Tap again to erase everything'; setTimeout(()=>{ delete b.dataset.sure; b.textContent = 'Reset my progress'; }, 4000); return; } state = JSON.parse(JSON.stringify(base)); save(); $('#aboutDialog').close(); renderHome(); });
$('#difficultyPicker').addEventListener('click', (e)=>{ const d = e.target.dataset.d; if(d){ state.difficulty = d; save(); renderHome(); } });
$('#seeAllSaved').addEventListener('click', openSaved);
$('#exitSaved').addEventListener('click', goHome);

renderHome();

})();
