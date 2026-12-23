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
let state = (()=>{ try{ return { ...base, ...(JSON.parse(localStorage.getItem(STORE)||'{}')) }; }catch(e){ return { ...base }; } })();
const save = () => { try{ localStorage.setItem(STORE, JSON.stringify(state)); }catch(e){} };
const todayKey = () => new Date().toLocaleDateString('en-CA');
const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate()-1); return d.toLocaleDateString('en-CA'); };

const rankName = (l) => l>=14 ? 'Polymath' : l>=10 ? 'Savant' : l>=7 ? 'Scholar' : l>=5 ? 'Sharp' : l>=3 ? 'Quick' : 'Curious';
function levelInfo(xp){ let level=1, span=80, acc=0; while(xp >= acc+span){ acc+=span; level++; span+=40; } return { level, into:xp-acc, span, name:rankName(level) }; }
function ensureDay(){ const t = todayKey(); if(state.dayKey !== t){ state.dayKey = t; state.dayXp = 0; save(); } }
function renderRing(host, frac, accent, done){
  frac = Math.max(0, Math.min(1, frac));
  const r = 22, c = 2*Math.PI*r, off = c*(1-frac);
  host.innerHTML =
    `<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">` +
    `<circle cx="28" cy="28" r="${r}" fill="none" stroke="#DCE9C8" stroke-width="6"/>` +
    `<circle cx="28" cy="28" r="${r}" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 28 28)"/>` +
    (done
      ? `<path d="M20 28l5 5 10-11" fill="none" stroke="${accent}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<text x="28" y="33" text-anchor="middle" font-size="14" fill="#3B1730" font-weight="800">${Math.round(frac*100)}</text>`) +
    `</svg>`;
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
function flash(color){ if(prefersReduced()) return; const f=$('#flashLayer'); f.style.background=`radial-gradient(circle at 50% 42%, ${color}, transparent 70%)`; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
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
function show(id){ $$('.view').forEach(v=>v.classList.remove('active')); $(id).classList.add('active'); window.scrollTo(0,0); }
function setAccent(target, color){ const n = typeof target==='string'?$(target):target; if(n) n.style.setProperty('--accent', color); }
function showOverlay(msg){ $('#overlayMsg').textContent = msg || 'Loading'; $('#overlay').classList.add('show'); }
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
  $('#streakCount').textContent = (state.lastDay === todayKey() || state.lastDay === yesterdayKey()) ? state.streak : 0;
  $('#streakSub').textContent = 'best ' + state.bestStreak;
  $('#levelNum').textContent = li.level;
  $('#levelName').textContent = li.name;
  $('#levelBar').style.width = Math.round(li.into / li.span * 100) + '%';
  const goalDone = state.dayXp >= GOAL;
  renderRing($('#goalRing'), state.dayXp / GOAL, '#C5361F', goalDone);
  $('#goalSub').textContent = goalDone ? 'Complete' : state.dayXp + ' / ' + GOAL + ' XP';
  $$('#difficultyPicker button').forEach(b => b.classList.toggle('selected', b.dataset.d === state.difficulty));
  const due = dueNow(), all = Object.keys(state.due || {}).length; $('#review').hidden = !all;
  $('#reviewText').textContent = due.length ? due.length + (due.length === 1 ? ' question you missed is' : ' questions you missed are') + ' ready to try again.' : all + ' waiting. The next one comes back ' + nextDue() + '.';
  $('#reviewGo').hidden = !due.length;
  const grid = $('#topicGrid'); grid.innerHTML = '';
  API.TOPICS.forEach(topic=>{
    const ts = state.topicStats[topic.id];
    const card = el('button',{class:'topic-card'});
    card.style.setProperty('--c', topic.accent);
    let html = `<div class="ico">${topic.icon}</div><h3>${topic.name}</h3><p>${topic.blurb}</p>`;
    if(ts && ts.lessons){
      html += `<div class="tprog"><span>${ts.lessons} done \u00b7 ${ts.bestAcc}% best</span><i style="width:${ts.bestAcc}%"></i></div>`;
    }
    card.innerHTML = html;
    card.addEventListener('click', ()=> startLesson(topic));
    grid.appendChild(card);
  });
  renderSavedSection();
}

/* ============================================================
   LESSON
   ============================================================ */
const SIZE = 8;
let L = null; // active lesson

async function startLesson(topic){
  showOverlay('Getting your ' + topic.name + ' questions');
  setAccent('#lessonView', topic.accent); setAccent('#resultView', topic.accent);
  const diff = state.difficulty === 'any' ? '' : state.difficulty;
  const seen = new Set(state.seen);
  try{
    const qs = await API.fetchQuestions(topic, SIZE, diff, seen);
    if(!qs.length) throw new Error('No questions could be loaded. Check your connection and try again.');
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
    hideOverlay();
    show('#lessonView');
    renderLessonError(topic, err.message || 'Something went wrong.');
  }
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

function renderSeg(){
  const seg = $('#seg'); seg.innerHTML = '';
  for(let i=0;i<L.items.length;i++){
    const cls = i < L.index ? 'on' : (i === L.index ? 'half' : '');
    seg.appendChild(el('i',{class:cls}));
  }
}
const diffBonus = (d) => d === 'hard' ? 10 : d === 'medium' ? 5 : 0;
const KEYS = ['A','B','C','D','E','F'];

function renderQuestion(i){
  L.index = i;
  const item = L.items[i], q = item.q;
  $('#lessonKicker').textContent = L.topic.name.toUpperCase();
  $('#lessonSub').textContent = 'Question ' + (i+1);
  $('#lessonCount').textContent = (i+1) + '/' + L.items.length;
  renderSeg();

  const deck = $('#deck'); deck.innerHTML = '';
  const card = el('div',{class:'card qcard'});
  card.append(el('div',{class:'qmeta'}, [ el('span',{}, q.category || L.topic.name), el('span',{}, (q.difficulty||'').toUpperCase()) ]));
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
      if(ok){
        b.classList.add('correct'); L.correct++; const gain = 10 + diffBonus(q.difficulty); L.xp += gain;
        foot.textContent = 'Correct. +' + gain + ' XP'; foot.className = 'qfeedback good';
        flash(L.topic.accent); tone('correct');
      } else {
        b.classList.add('wrong');
        [...opts.children].forEach(x=>{ if(x.lastChild.textContent === q.correct) x.classList.add('correct'); else x.classList.add('dim'); });
        foot.textContent = 'Answer: ' + q.correct; foot.className = 'qfeedback bad'; tone('wrong');
      }
      schedule(q, ok);
      const cont = el('button',{class:'primary-button'}, [ el('span',{}, 'Continue'), el('b',{html:'&rarr;'}) ]);
      cont.addEventListener('click', ()=> renderFact(i));
      card.append(cont); cont.focus({ preventScroll:true }); cont.scrollIntoView({ block:'nearest' });
    });
    opts.appendChild(b);
  });
  card.append(opts, foot);
  deck.appendChild(card);
}

async function renderFact(i){
  const item = L.items[i], q = item.q;
  $('#lessonSub').textContent = 'A morsel to keep';
  let fact = item.fact;
  if(fact === undefined){ showOverlay('Finding a fact'); fact = await item.factPromise.catch(()=>null); hideOverlay(); }

  const deck = $('#deck'); deck.innerHTML = '';
  const card = el('div',{class:'card fcard'});
  if(q.why || q.isPuzzle){
    card.append(el('h2',{class:'ftitle'}, q.isPuzzle ? 'Why' : q.correct));
    card.append(el('p',{class:'fext'}, q.why || q.explain));
    if(q.why){ const f = { title: q.correct, extract: q.why + ' (' + q.text + ')' }; card.append(el('div',{class:'fact-actions'}, [makeSavePill(f)])); }
  } else if(fact && (fact.image || fact.extract)){
    if(fact.image) card.append(buildHero(fact.image, fact.title));
    card.append(el('h2',{class:'ftitle'}, fact.title));
    if(fact.extract) card.append(el('p',{class:'fext'}, fact.extract));
    const actions = el('div',{class:'fact-actions'});
    if(fact.page) actions.append(sourceLink(fact.page));
    actions.append(makeSavePill(fact)); card.append(actions);
  } else card.append(el('h2',{class:'ftitle'}, q.correct));
  const last = i >= L.items.length - 1;
  const next = el('button',{class:'primary-button next'}, [ el('span',{}, last ? 'Finish lesson' : 'Next question'), el('b',{html:'&rarr;'}) ]);
  next.addEventListener('click', ()=> last ? finishLesson() : renderQuestion(i+1));
  card.append(next);
  deck.appendChild(card);
  $('#lessonCount').textContent = (i+1) + '/' + L.items.length;
  renderSeg2(i);
}
function renderSeg2(i){ const seg=$('#seg'); seg.innerHTML=''; for(let k=0;k<L.items.length;k++) seg.appendChild(el('i',{class: k<=i ? 'on' : ''})); }

function renderLessonError(topic, msg){
  const deck = $('#deck'); deck.innerHTML = '';
  $('#lessonKicker').textContent = topic.name.toUpperCase(); $('#lessonSub').textContent = 'Try again'; $('#lessonCount').textContent='';
  $('#seg').innerHTML = '';
  const box = el('div',{class:'errbox'}, [ el('h2',{}, 'No connection to the sources'), el('p',{}, msg) ]);
  const retry = el('button',{class:'primary-button'}, [ el('span',{}, 'Retry'), el('b',{html:'&rarr;'}) ]);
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
function finishLesson(){
  ensureDay();
  const acc = L.correct / Math.max(1, L.items.length);
  const beforeGoal = state.dayXp >= GOAL;
  const beforeLevel = levelInfo(state.xp).level;

  state.xp += L.xp; state.dayXp += L.xp;
  state.lessons++; state.correct += L.correct; state.answered += L.answered;

  const ts = state.topicStats[L.topic.id] || { lessons:0, bestAcc:0, correct:0, answered:0 };
  ts.lessons++; ts.correct += L.correct; ts.answered += L.answered; ts.bestAcc = Math.max(ts.bestAcc, Math.round(acc*100));
  state.topicStats[L.topic.id] = ts;

  const goalJustMet = !beforeGoal && state.dayXp >= GOAL;
  if(goalJustMet) completeDay();

  const afterLevel = levelInfo(state.xp).level;
  const leveledUp = afterLevel > beforeLevel;
  state.lastLevel = afterLevel;
  save();

  let milestone = null;
  if(leveledUp) milestone = 'Level ' + afterLevel + ' \u00b7 ' + rankName(afterLevel);
  else if(goalJustMet && [3,7,14,30,50,100,200].includes(state.streak)) milestone = state.streak + '-day streak';
  else if(goalJustMet) milestone = 'Daily goal complete';

  setAccent('#resultView', L.topic.accent);
  const mEl = $('#resultMilestone');
  if(milestone){ mEl.textContent = milestone; mEl.hidden = false; } else mEl.hidden = true;
  $('#resultEyebrow').textContent = L.topic.name + ' complete';
  $('#resultTitle').textContent = acc >= .8 ? 'Well learned.' : acc >= .5 ? 'Good progress.' : 'Worth a revisit.';
  $('#resultCopy').textContent = acc >= .8 ? 'You knew most of these.' : 'The ones you missed come back tomorrow, then after 3, 7 and 21 days.';
  const grid = $('#resultGrid'); grid.innerHTML = '';
  [ {label:'CORRECT', value:`${L.correct}/${L.items.length}`}, {label:'XP EARNED', value:'+' + L.xp}, {label:'STREAK', value:state.streak + 'd'} ]
    .forEach(it => grid.appendChild(el('div',{}, [ el('span',{}, it.label), el('strong',{}, it.value) ])));
  show('#resultView');
  animateNumber($('#resultXp'), L.xp, 650);
  $('#xpChip').textContent = afterLevel;
  if(leveledUp || acc >= .8){ tone('win'); confettiBurst(); } else tone('correct');
}

function goHome(){ hideOverlay(); L = null; show('#homeView'); renderHome(); }

/* ============================================================
   SAVED MORSELS
   ============================================================ */
function sourceLink(page){
  return el('a',{class:'fsource', href:page, target:'_blank', rel:'noopener'}, [ document.createTextNode('Source: '), el('u',{}, 'Wikipedia'), document.createTextNode(' \u2197') ]);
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
    flash(L ? L.topic.accent : '#A34A00'); tone('correct');
  }
  save(); renderSavedSection();
}
function makeSavePill(fact){
  const key = savedKey(fact);
  const pill = el('button',{class:'save-pill'});
  const sync = ()=>{ const on = isSaved(key); pill.classList.toggle('on', on);
    pill.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="${on?'currentColor':'none'}" stroke="currentColor" stroke-width="1.7"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/></svg><span>${on?'Saved':'Save morsel'}</span>`; };
  pill.addEventListener('click', ()=>{ toggleSave(fact); sync(); });
  sync(); return pill;
}
function renderSavedSection(){
  const sec = $('#savedSection');
  if(!state.saved.length){ sec.hidden = true; return; }
  sec.hidden = false;
  $('#seeAllSaved').textContent = 'See all (' + state.saved.length + ')';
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
    list.append(el('div',{class:'errbox'}, [ el('h2',{}, 'Nothing saved yet'), el('p',{}, 'Tap Save morsel on any fact card and it will wait for you here.') ]));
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
    `<div><span>Level</span><b>${li.level} \u00b7 ${li.name}</b></div>` +
    `<div><span>Total XP</span><b>${state.xp}</b></div>` +
    `<div><span>Best streak</span><b>${state.bestStreak === 1 ? '1 day' : state.bestStreak + ' days'}</b></div>` +
    `<div><span>Lessons</span><b>${state.lessons}</b></div>` +
    `<div><span>Accuracy</span><b>${accPct}</b></div>`;
  $('#aboutDialog').showModal();
}
$('#aboutButton').addEventListener('click', openAbout);
$('#goalStat').addEventListener('click', openAbout);
$('#closeAbout').addEventListener('click', ()=> $('#aboutDialog').close());
$('#aboutDialog').addEventListener('click', (e)=>{ if(e.target === $('#aboutDialog')) $('#aboutDialog').close(); });
$('#resetProgress').addEventListener('click', ()=>{ state = { ...base }; save(); $('#aboutDialog').close(); renderHome(); });
$('#difficultyPicker').addEventListener('click', (e)=>{ const d = e.target.dataset.d; if(d){ state.difficulty = d; save(); renderHome(); } });
$('#seeAllSaved').addEventListener('click', openSaved);
$('#exitSaved').addEventListener('click', goHome);

renderHome();

})();
