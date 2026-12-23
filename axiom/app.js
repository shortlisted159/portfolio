/* ============================================================
   AXIOM - core engine
   State, RNG, sound, effects, challenge system, target engine,
   game framework, daily ritual, streaks, stats.
   ============================================================ */
(function(){
'use strict';

const AX = (window.AX = window.AX || {});
const $  = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

/* ---------- tiny DOM builder ---------- */
function el(tag, attrs, kids){
  const n = document.createElement(tag);
  if(attrs) for(const k in attrs){
    if(k === 'class') n.className = attrs[k];
    else if(k === 'html') n.innerHTML = attrs[k];
    else n.setAttribute(k, attrs[k]);
  }
  if(kids != null){
    (Array.isArray(kids) ? kids : [kids]).forEach(c=>{
      if(c == null) return;
      n.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
  }
  return n;
}

/* ---------- dates ---------- */
const today = () => new Date().toLocaleDateString('en-CA');
const dayBefore = (iso) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate()-1); return d.toLocaleDateString('en-CA'); };

/* ---------- RNG ---------- */
function hash(str){ let h = 2166136261; for(let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a){ return ()=>{ a|=0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a>>>15, 1|a); t = t + Math.imul(t ^ t>>>7, 61|t) ^ t; return ((t ^ t>>>14) >>> 0) / 4294967296; }; }
const ri = (r,a,b) => Math.floor(r()*(b-a+1)) + a;
const rf = (r,a,b) => r()*(b-a) + a;
const shuffle = (r,a) => { a = [...a]; for(let i=a.length-1;i>0;i--){ const j = ri(r,0,i); [a[i],a[j]] = [a[j],a[i]]; } return a; };
const sample = (r,a) => a[ri(r,0,a.length-1)];
function choices(r, correct, spread=8){
  const s = new Set([correct]);
  let guard = 0;
  while(s.size < 4 && guard++ < 80){ const n = correct + ri(r,-spread,spread); if(n !== correct && n >= 0) s.add(n); }
  while(s.size < 4){ s.add(correct + s.size); }
  return shuffle(r, [...s]);
}

/* ---------- state ---------- */
const STORE = 'axiom-state-v2';
const baseState = {
  v:2, streak:0, bestStreak:0, lastComplete:null,
  daily:{}, totals:{solved:0, answers:0, correct:0},
  best:{}, plays:{}, difficulty:'adaptive', sound:true, skill:1
};
function load(){
  let s = null;
  try{ s = JSON.parse(localStorage.getItem(STORE) || 'null'); }catch(e){}
  if(!s){
    try{
      const old = JSON.parse(localStorage.getItem('axiom-state-v1') || 'null');
      if(old){
        s = { ...baseState,
          streak: old.streak||0, bestStreak: old.bestStreak||0, lastComplete: old.lastComplete||null,
          daily: old.daily||{},
          totals: { solved: old.totalSolved||0, answers: old.totalAnswers||0, correct: old.totalCorrect||0 },
          best: { teasers: old.bestScore||0 },
          difficulty: old.difficulty||'adaptive', sound: old.sound !== false, skill: old.skill||1
        };
      }
    }catch(e){}
  }
  s = { ...baseState, ...(s||{}) };
  s.daily  = s.daily  || {};
  s.totals = s.totals || { ...baseState.totals };
  s.best   = s.best   || {};
  s.plays  = s.plays  || {};
  return s;
}
let state = load();
const save = () => { try{ localStorage.setItem(STORE, JSON.stringify(state)); }catch(e){} };

/* ---------- difficulty ---------- */
const DAILY_COUNT = 6;
const diffLabelOf = (d) => ({easy:'EASY', medium:'MEDIUM', hard:'HARD'})[d] || String(d).toUpperCase();
function effDiff(index, mode){
  if(state.difficulty !== 'adaptive') return state.difficulty;
  const n = Math.max(0, Math.round(state.skill) + (mode === 'daily' ? Math.floor(index/2) : Math.floor(index/4)));
  return n < 2 ? 'easy' : n < 4 ? 'medium' : 'hard';
}
// the daily set is the same six for everyone, whatever the setting
function effDiffDaily(i){ return i < 2 ? 'easy' : i < 4 ? 'medium' : 'hard'; }

/* ---------- sound + haptics ---------- */
let audio = null;
function beep(f, dur, when=0, gain=.05, wave='sine'){
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = wave; o.frequency.value = f;
  const t = audio.currentTime + when;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur + .02);
}
/* a clock that stops while the tab is hidden, so a phone call does not eat your minute */
let hiddenAt = 0, hiddenFor = 0;
document.addEventListener('visibilitychange', ()=>{ if(document.hidden) hiddenAt = performance.now(); else if(hiddenAt){ hiddenFor += performance.now() - hiddenAt; hiddenAt = 0; } });
const now = () => (hiddenAt || performance.now()) - hiddenFor;

function tone(type='correct', step=0){
  const hap = { correct:12, combo:[10,20,10], wrong:[18,40,18], win:[12,30,12,30], lose:[30,60,30], tick:4 };
  navigator.vibrate && navigator.vibrate(hap[type] || 10);
  if(!state.sound) return;
  try{ audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if(audio.state === 'suspended') audio.resume(); }catch(e){ return; }
  if(type === 'correct') beep(520,.12);
  else if(type === 'combo'){ const f = 494 * Math.pow(2, Math.min(14, step) / 12); beep(f,.09); beep(f*1.335,.1,.06); }
  else if(type === 'wrong') beep(175,.16,0,.05,'square');
  else if(type === 'tick') beep(320,.04,0,.03);
  else if(type === 'win') [523,659,784,1046].forEach((f,i)=>beep(f,.14,i*.09,.05));
  else if(type === 'lose'){ beep(200,.18,0,.05,'square'); beep(140,.28,.12,.05,'square'); }
}
const vibe = (p) => navigator.vibrate && navigator.vibrate(p);

/* ---------- effects ---------- */
const prefersReduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function flash(color){
  if(prefersReduced()) return;
  const f = $('#flashLayer');
  f.style.background = `radial-gradient(circle at 50% 45%, ${color}, transparent 70%)`;
  f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
function confettiBurst(colors){
  if(prefersReduced()) return;
  const c = $('#confetti'); if(!c) return; const ctx = c.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  colors = colors || ['#141414','#1557D6','#C2185B','#6A35C9','#0B7A3B'];
  const cx = innerWidth/2, cy = innerHeight*0.40, parts = [];
  for(let i=0;i<90;i++){
    const a = Math.random()*Math.PI*2, sp = 4 + Math.random()*7;
    parts.push({ x:cx, y:cy, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp - 3, g:.18+Math.random()*.1,
      s:4+Math.random()*5, rot:Math.random()*6, vr:(Math.random()-.5)*.3, col:colors[i%colors.length], life:60+Math.random()*30 });
  }
  let frame = 0;
  const id = setInterval(()=>{
    frame++; ctx.clearRect(0,0,innerWidth,innerHeight); let alive = false;
    for(const p of parts){ if(p.life <= 0) continue; alive = true;
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life--;
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.max(0, p.life/40);
      ctx.fillStyle = p.col; ctx.fillRect(-p.s/2, -p.s/2, p.s, p.s*0.6); ctx.restore();
    }
    if(!alive || frame > 150){ clearInterval(id); ctx.clearRect(0,0,innerWidth,innerHeight); }
  }, 1000/60);
}
function animateNumber(node, to, ms=600){
  to = Math.round(to);
  if(prefersReduced()){ node.textContent = to; return; }
  const start = performance.now();
  (function step(t){ const p = Math.min(1, (t-start)/ms); const e = 1 - Math.pow(1-p, 3); node.textContent = Math.round(to*e); if(p < 1) requestAnimationFrame(step); })(start);
}

/* ---------- helpers ---------- */
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const fmtClock = (ms) => new Date(Math.max(0,ms)).toISOString().slice(14,19);
const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
function setAccent(target, color){ const node = typeof target === 'string' ? $(target) : target; if(node) node.style.setProperty('--accent', color); }

/* ============================================================
   CHALLENGE GENERATORS  (MCQ data)
   ============================================================ */
const mk = (type, instruction, prompt, answer, options, explain) => ({ kind:'mcq', type, instruction, prompt, answer, options, explain });

function genArithmetic(r, d){
  let a,b,op,answer;
  if(d === 'easy'){
    a = ri(r,8,48); b = ri(r,3,28); op = r()<.5 ? '+' : '−';
    answer = op === '+' ? a+b : a-b; if(answer < 0){ [a,b] = [b,a]; answer = a-b; }
    return mk('CALCULATION','Solve the expression.',`${a} ${op} ${b}`, answer, choices(r,answer,8));
  }
  if(d === 'medium'){
    op = ['+','−','×'][ri(r,0,2)]; a = ri(r,12,79); b = op === '×' ? ri(r,3,12) : ri(r,8,55);
    answer = op === '+' ? a+b : op === '−' ? a-b : a*b; if(answer < 0){ [a,b] = [b,a]; answer = a-b; }
    return mk('CALCULATION','Solve the expression.',`${a} ${op} ${b}`, answer, choices(r,answer,14));
  }
  const k = ri(r,0,2);
  if(k === 0){ b = ri(r,3,12); answer = ri(r,4,16); a = b*answer; return mk('CALCULATION','Solve the expression.',`${a} ÷ ${b}`, answer, choices(r,answer,6)); }
  if(k === 1){ a = ri(r,11,29); b = ri(r,4,14); answer = a*b; return mk('CALCULATION','Solve the expression.',`${a} × ${b}`, answer, choices(r,answer,Math.max(12,Math.round(answer*.15)))); }
  a = ri(r,4,12); b = ri(r,3,9); const c = ri(r,5,40); answer = a*b + c;
  return mk('CALCULATION','Solve the expression.',`${a} × ${b} + ${c}`, answer, choices(r,answer,14));
}

function genSequence(r, d){
  let seq, answer, rule;
  if(d === 'easy'){
    const start = ri(r,2,12), step = ri(r,2,9); seq = []; for(let i=0;i<5;i++) seq.push(start + step*i);
    answer = seq.pop(); rule = `add ${step} each step`;
  } else if(d === 'medium' && r() < .5){
    let a = ri(r,1,5), b = ri(r,2,7); seq = [a,b]; while(seq.length < 5) seq.push(seq[seq.length-1] + seq[seq.length-2]);
    answer = seq.pop(); rule = 'each term is the sum of the previous two';
  } else if(d === 'medium'){
    const start = ri(r,2,8), step = ri(r,2,5); seq = [start]; for(let i=1;i<5;i++) seq.push(seq[seq.length-1] + step + i - 1);
    answer = seq.pop(); rule = 'the interval grows by one each step';
  } else {
    const start = ri(r,1,5), m = ri(r,2,3), add = ri(r,1,4); seq = [start]; for(let i=1;i<5;i++) seq.push(seq[seq.length-1]*m + add);
    answer = seq.pop(); rule = `multiply by ${m}, then add ${add}`;
  }
  return mk('SEQUENCE','Complete the sequence.', seq.join('   ') + '   ?', answer, choices(r, answer, Math.max(10, Math.round(answer*.18))), rule);
}

function genOddOne(r, d){
  let vals, answer, rule;
  if(d === 'easy'){
    const base = ri(r,2,6); vals = [base*2, base*3, base*4, base*5]; answer = base*ri(r,2,5) + 1;
    vals[ri(r,0,3)] = answer; rule = `the others are all multiples of ${base}`;
  } else if(d === 'medium'){
    if(r() < .5){ vals = shuffle(r, [4,9,16,25,36,49,64,81,100,121,144]).slice(0,4); answer = sample(r, [18,27,32,45,50,72,90,99,112,125,140]); rule = 'the others are all perfect squares'; }
    else { vals = shuffle(r, [12,18,24,36,42,54,66,78,96]).slice(0,4); answer = sample(r, [14,20,28,40,46,58,70,86,94]); rule = 'the others can all be divided by 6'; }
    vals[ri(r,0,3)] = answer;
  } else {
    const primes = [11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97]; vals = shuffle(r, primes).slice(0,4); answer = sample(r, [21,27,33,39,49,51,57,63,69,77,81,87,91,93]);
    vals[ri(r,0,3)] = answer; rule = 'the others are all prime';
  }
  return { kind:'mcq', type:'ODD ONE OUT', instruction:'Which number breaks the rule?', prompt:'One does not belong.', answer, options: shuffle(r, vals), explain: rule };
}

function genOperator(r, d){
  const ops = d === 'easy' ? ['+','−'] : ['+','−','×','÷'];
  let op = ops[ri(r,0,ops.length-1)], a,b,c;
  if(op === '+'){ a = ri(r,5,45); b = ri(r,3,30); c = a+b; }
  else if(op === '−'){ a = ri(r,15,70); b = ri(r,3,a-2); c = a-b; }
  else if(op === '×'){ a = ri(r,3, d==='hard'?18:12); b = ri(r,3, d==='hard'?15:10); c = a*b; }
  else { b = ri(r,2,10); c = ri(r,2,14); a = b*c; }
  // only one sign may fit, so 4 ? 2 = 2 (minus or divide) is thrown away
  if([a+b, a-b, a*b, a/b].filter(v => v === c).length !== 1) return genOperator(r, d);
  return { kind:'mcq', type:'MISSING OPERATOR', instruction:'Choose the missing operator.', prompt:`${a}   ?   ${b}   =   ${c}`, answer: op, options: shuffle(r, ['+','−','×','÷']) };
}

function genRelation(r, d){
  const x = ri(r,2, d==='hard'?12:8), m = ri(r,2, d==='easy'?4:7), add = ri(r,1, d==='hard'?9:5), y = x*m + add;
  const askX = r() < .45, answer = askX ? x : y;
  const prompt = askX ? `?  →  ${y}\nrule:  × ${m}, then + ${add}` : `${x}  →  ?\nrule:  × ${m}, then + ${add}`;
  return { kind:'mcq', type:'HIDDEN RULE', instruction:'Apply the rule.', prompt, answer, options: choices(r, answer, d==='hard'?14:8) };
}

/* fast arithmetic for Lightning - always a non-negative integer answer */
function genLightning(r, level){
  const L = Math.min(8, level);
  let a,b,op,answer;
  const pick = ri(r, 0, L < 2 ? 1 : L < 4 ? 2 : 3);
  if(L < 2){
    if(pick === 0){ a = ri(r,2,12+L*4); b = ri(r,1,9+L*3); answer = a+b; op = '+'; }
    else { a = ri(r,6,14+L*5); b = ri(r,1,a-1); answer = a-b; op = '−'; }
  } else if(L < 4){
    if(pick === 0){ a = ri(r,8,40); b = ri(r,5,40); answer = a+b; op = '+'; }
    else if(pick === 1){ a = ri(r,15,60); b = ri(r,3,a-2); answer = a-b; op = '−'; }
    else { a = ri(r,2,9); b = ri(r,2,9); answer = a*b; op = '×'; }
  } else {
    if(pick === 0){ a = ri(r,12,80); b = ri(r,8,60); answer = a+b; op = '+'; }
    else if(pick === 1){ a = ri(r,20,99); b = ri(r,4,a-2); answer = a-b; op = '−'; }
    else if(pick === 2){ a = ri(r,3,12+L); b = ri(r,3,9); answer = a*b; op = '×'; }
    else { b = ri(r,2,12); answer = ri(r,2,12); a = b*answer; op = '÷'; }
  }
  return { display:`${a} ${op} ${b}`, answer };
}

/* ============================================================
   TARGET ENGINE  (Make Target)
   ============================================================ */
function combineTarget(r, a, b, diff){
  const cands = [];
  cands.push({ v:a.v + b.v, s:`(${a.s} + ${b.s})` });
  if(a.v - b.v >= 0) cands.push({ v:a.v - b.v, s:`(${a.s} − ${b.s})` });
  else cands.push({ v:b.v - a.v, s:`(${b.s} − ${a.s})` });
  cands.push({ v:a.v * b.v, s:`(${a.s} × ${b.s})` });
  if(diff !== 'easy'){
    if(b.v !== 0 && a.v % b.v === 0) cands.push({ v:a.v / b.v, s:`(${a.s} ÷ ${b.s})` });
    else if(a.v !== 0 && b.v % a.v === 0) cands.push({ v:b.v / a.v, s:`(${b.s} ÷ ${a.s})` });
  }
  const good = cands.filter(c => c.v <= 9999);
  return good.length ? good[ri(r,0,good.length-1)] : null;
}
function stripOuter(s){ if(s.startsWith('(') && s.endsWith(')')){ let depth=0; for(let i=0;i<s.length;i++){ if(s[i]==='(')depth++; else if(s[i]===')'){depth--; if(depth===0 && i<s.length-1) return s;} } return s.slice(1,-1); } return s; }

function genTarget(r, diff){
  const count = 4;
  const maxOperand = diff === 'easy' ? 9 : diff === 'medium' ? 12 : 15;
  const minT = diff === 'easy' ? 6 : 10;
  const maxT = diff === 'easy' ? 60 : diff === 'medium' ? 140 : 320;
  for(let tries=0; tries<300; tries++){
    const numbers = []; for(let i=0;i<count;i++) numbers.push(ri(r,1,maxOperand));
    let pool = numbers.map(v => ({ v, s:String(v) })); let ok = true;
    while(pool.length > 1){
      let i = ri(r,0,pool.length-1), j; do{ j = ri(r,0,pool.length-1); }while(j === i);
      const c = combineTarget(r, pool[i], pool[j], diff); if(!c){ ok = false; break; }
      pool = pool.filter((_,k)=> k !== i && k !== j); pool.push(c);
    }
    if(!ok) continue;
    const target = pool[0].v;
    if(!Number.isInteger(target) || target < minT || target > maxT) continue;
    if(numbers.includes(target)) continue;
    return { numbers: shuffle(r, numbers), target, solution: stripOuter(pool[0].s) };
  }
  // simple fallback
  const a = ri(r,2,9), b = ri(r,2,9), c = ri(r,2,9), d2 = ri(r,2,9);
  return { numbers:[a,b,c,d2], target:a+b+c, solution:`${a} + ${b} + ${c}` };
}

function evalTokens(tokens){
  const prec = { '+':1, '−':1, '×':2, '÷':2 };
  const val = [], op = [];
  const apply = () => {
    const o = op.pop(); if(o === '(') return false; if(val.length < 2) return false;
    const b = val.pop(), a = val.pop();
    if(o === '+') val.push(a+b); else if(o === '−') val.push(a-b); else if(o === '×') val.push(a*b);
    else if(o === '÷') val.push(b === 0 ? NaN : a/b); return true;
  };
  let prev = null;
  for(const t of tokens){
    if(t.kind === 'num'){ if(prev === 'num' || prev === 'rp') return null; val.push(t.value); prev = 'num'; }
    else if(t.kind === 'op'){ if(prev === null || prev === 'op' || prev === 'lp') return null;
      while(op.length && op[op.length-1] !== '(' && prec[op[op.length-1]] >= prec[t.op]){ if(!apply()) return null; }
      op.push(t.op); prev = 'op'; }
    else if(t.kind === 'lp'){ if(prev === 'num' || prev === 'rp') return null; op.push('('); prev = 'lp'; }
    else if(t.kind === 'rp'){ if(prev !== 'num' && prev !== 'rp') return null;
      while(op.length && op[op.length-1] !== '('){ if(!apply()) return null; }
      if(!op.length) return null; op.pop(); prev = 'rp'; }
  }
  if(prev === 'op' || prev === 'lp' || prev === null) return null;
  while(op.length){ if(op[op.length-1] === '(') return null; if(!apply()) return null; }
  if(val.length !== 1) return null;
  const v = val[0]; return isFinite(v) ? v : null;
}

const OP_SYM = { '+':'+', '−':'−', '×':'×', '÷':'÷' };
function buildTargetUI(stage, puzzle, opts={}){
  stage.innerHTML = '';
  const tokens = [], used = new Set();
  let solved = false;

  const wrap = el('div',{class:'tg'});
  const target = el('div',{class:'tg-target'}, [
    el('div',{class:'lab'}, opts.diffLabel ? `Target · ${opts.diffLabel}` : 'Target'),
    el('span',{class:'val tnum'}, String(puzzle.target))
  ]);
  const expr = el('div',{class:'tg-expr empty'}, 'Tap numbers and operators');
  const now  = el('div',{class:'tg-now'});
  const rack = el('div',{class:'tg-rack'});
  const ops  = el('div',{class:'tg-ops'});
  const fb   = el('div',{class:'feedback'});
  wrap.append(target, expr, now, rack, ops, fb);
  if(opts.showGive){ const g = el('button',{class:'tg-give'},'Show a solution'); g.addEventListener('click',()=> opts.onGiveUp && opts.onGiveUp(puzzle.solution)); wrap.append(g); }
  stage.appendChild(wrap);

  const numBtns = puzzle.numbers.map((value, i)=>{
    const b = el('button',{class:'tg-num tnum'}, String(value));
    b.addEventListener('click', ()=>{ if(used.has(i)) return; tokens.push({kind:'num', value, id:i}); used.add(i); b.classList.add('used'); refresh(); });
    rack.appendChild(b); return b;
  });
  [['+','+'],['−','−'],['×','×'],['÷','÷'],['(','('],[')',')']].forEach(([sym,code])=>{
    const b = el('button',{}, sym);
    b.addEventListener('click', ()=>{ if(code === '(') tokens.push({kind:'lp'}); else if(code === ')') tokens.push({kind:'rp'}); else tokens.push({kind:'op', op:code}); refresh(); });
    ops.appendChild(b);
  });
  const undo = el('button',{class:'util del'},'⌫');
  undo.style.gridColumn = 'span 3';
  undo.addEventListener('click', ()=>{ const t = tokens.pop(); if(t && t.kind === 'num'){ used.delete(t.id); numBtns[t.id].classList.remove('used'); } refresh(); });
  const clear = el('button',{class:'util'},'Clear');
  clear.style.gridColumn = 'span 3';
  clear.addEventListener('click', ()=>{ tokens.length = 0; used.clear(); numBtns.forEach(b=>b.classList.remove('used')); refresh(); });
  ops.append(undo, clear);

  function display(){ return tokens.map(t => t.kind==='num' ? t.value : t.kind==='op' ? OP_SYM[t.op] : t.kind==='lp' ? '(' : ')').join(' '); }
  function refresh(){
    if(tokens.length === 0){ expr.className = 'tg-expr empty'; expr.textContent = 'Tap numbers and operators'; now.textContent = ''; now.className = 'tg-now'; return; }
    expr.textContent = display();
    const v = evalTokens(tokens);
    if(v === null){ expr.className = 'tg-expr'; now.textContent = '…'; now.className = 'tg-now'; return; }
    const rounded = Math.round(v*1e6)/1e6;
    now.innerHTML = '= <b>' + (Number.isInteger(rounded) ? rounded : rounded.toFixed(2)) + '</b>';
    if(Math.abs(v - puzzle.target) < 1e-9){ expr.className = 'tg-expr ok'; now.className = 'tg-now match'; if(!solved){ solved = true; opts.onSolve && opts.onSolve(); } }
    else { expr.className = 'tg-expr'; now.className = 'tg-now'; }
  }
  refresh();
  return {
    setFeedback:(text,cls)=>{ fb.textContent = text; fb.className = 'feedback ' + (cls||''); },
    lock:()=> wrap.querySelectorAll('button').forEach(b=> b.disabled = true)
  };
}

/* ============================================================
   GAME REGISTRY + FRAMEWORK
   ============================================================ */
const games = [];
function registerGame(def){ if(!def.run && def.start) def.run = ()=> launchGame(def.id); games.push(def); }
const gameById = (id) => games.find(g => g.id === id);

AX._active = null;
AX._runCleanups = function(){
  if(AX._active && AX._active.cleanups) AX._active.cleanups.slice().forEach(fn => { try{ fn(); }catch(e){} });
  AX._active = null;
};
function runArr(arr){ arr.slice().forEach(fn => { try{ fn(); }catch(e){} }); arr.length = 0; }

function makeApi(def, stage, cleanups, opts){
  return {
    stage, def, opts,
    rng: mulberry32(opts.seed ? hash('duel-' + opts.seed) : (Math.random()*4294967296) >>> 0),
    intensity: state.difficulty,
    skill: state.skill,
    el, ri, rf, sample, shuffle, choices,
    tone, vibe,
    flash: ()=> flash(def.accent),
    confetti: ()=> confettiBurst([def.accent]),
    target: { generate: genTarget },
    buildTargetUI,
    onCleanup:(fn)=> cleanups.push(fn),
    interval:(fn,ms)=>{ const id = setInterval(fn,ms); cleanups.push(()=>clearInterval(id)); return id; },
    timeout:(fn,ms)=>{ const id = setTimeout(fn,ms); cleanups.push(()=>clearTimeout(id)); return id; },
    raf:(fn)=>{ let id; const loop=(t)=>{ fn(t); id = requestAnimationFrame(loop); }; id = requestAnimationFrame(loop); cleanups.push(()=>cancelAnimationFrame(id)); return ()=>cancelAnimationFrame(id); },
    setStat:(t,warn)=>{ const s = $('#gameStat'); s.textContent = t; s.classList.toggle('warn', !!warn); },
    setSub:(t)=> $('#gameSub').textContent = t,
    setBar:(f)=>{ $('#gameBar').classList.remove('hidden'); $('#gameBar span').style.width = (clamp01(f)*100) + '%'; },
    hideBar:()=> $('#gameBar').classList.add('hidden'),
    now, base: ({ adaptive:-1, easy:0, medium:1, hard:2 })[state.difficulty],
    tap:(b, fn)=>{ let down = false; b.addEventListener('pointerdown', e => { if(e.button || b.disabled) return; down = true; fn(); }); const off = ()=> setTimeout(()=> down = false, 60); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); b.addEventListener('click', ()=>{ if(down){ down = false; return; } fn(); }); },
    finish:(r)=>{ runArr(cleanups); finishGame(def.id, def, r); }
  };
}

function launchGame(id, opts = {}){
  const def = gameById(id); if(!def) return;
  AX._runCleanups();
  setAccent('#gameView', def.accent); setAccent('#resultView', def.accent);
  $('#gameKicker').textContent = def.name;
  $('#gameSub').textContent = def.sub || def.tagline || '';
  $('#gameStat').textContent = ''; $('#gameStat').classList.remove('warn');
  $('#gameBar').classList.remove('hidden'); $('#gameBar span').style.width = '100%';
  const stage = $('#stage'); stage.innerHTML = '';
  const cleanups = [];
  const api = makeApi(def, stage, cleanups, opts);
  AX._active = { cleanups };
  show('#gameView');
  def.start(api);
}

/* ---------- results ---------- */
let resultPrimaryHandler = null;
function renderResultGrid(items){
  const g = $('#resultGrid'); g.innerHTML = '';
  g.className = 'result-grid ' + (items.length === 2 ? 'cols-2' : 'cols-3');
  items.slice(0,3).forEach(it => g.appendChild(el('div',{}, [ el('span',{}, it.label), el('strong',{class: it.pb ? 'pb' : ''}, String(it.value)) ])));
}
function renderResults(accent, o){
  setAccent('#resultView', accent);
  $('#resultEyebrow').textContent = o.eyebrow || '';
  $('#resultUnit').textContent = o.unit || 'POINTS';
  $('#resultTitle').textContent = o.title || '';
  $('#resultCopy').textContent = o.copy || '';
  renderResultGrid(o.grid || []);
  $('#resultPrimary span').textContent = o.primaryLabel || 'Play again';
  resultPrimaryHandler = o.primary || goHome;
  $('#resultShare').hidden = !o.share; $('#resultShare').onclick = o.share || null; $('#resultShare').textContent = o.shareLabel || 'Challenge a friend on the same sums';
  if(AX.showEarned) AX.showEarned(o.earned);
  show('#resultView');
  animateNumber($('#resultScore'), o.score || 0, 650);
}
function finishGame(id, def, r){
  if(r.answers){ state.totals.answers += r.answers; if(r.correct){ state.totals.correct += r.correct; state.totals.solved += r.correct; } }
  let pb = false; const old = state.best[id] || 0;
  if(r.best){ const cur = state.best[id] || 0; if(r.best.value > cur){ state.best[id] = r.best.value; pb = true; } }
  save();
  const earned = AX.earn(id, r.score, r.reached);
  renderResults(def.accent, {
    eyebrow: r.eyebrow || (def.name + ' complete'),
    score: r.score, unit: r.unit || 'POINTS',
    title: pb && old > 0 && !r.keepTitle ? 'Your best yet.' : r.title || 'Done.', copy: (r.copy || '') + (!pb && r.best && old > r.best.value && !r.keepTitle ? ` ${old - r.best.value} short of your best.` : ''), earned, share: r.share,
    grid: (r.grid || []).map(g => (g.pbKey && pb) ? { ...g, pb:true } : g),
    primaryLabel: r.primaryLabel || 'Play again',
    primary: r.primary || (()=> launchGame(id))
  });
    if(pb){ tone('win'); confettiBurst([def.accent]); } else if(r.win){ tone('win'); } else tone('correct');
  updateHome();
}

/* ============================================================
   CHALLENGE SEQUENCE  (Daily + Brain Teasers)
   ============================================================ */
function mountMCQ(stage, data, commit, next){
  stage.innerHTML = '';
  const wrap = el('div',{class:'puzzle'}, [
    el('div',{class:'puzzle-meta'}, [ el('span',{}, data.type), el('span',{}, data.diffLabel || '') ]),
    el('p',{class:'puzzle-instruction'}, data.instruction),
    el('div',{class:'puzzle-prompt'}, data.prompt),
    el('div',{class:'answers'}),
    el('div',{class:'feedback'})
  ]);
  stage.appendChild(wrap);
  const ansEl = wrap.querySelector('.answers'), fb = wrap.querySelector('.feedback');
  const t0 = now(); let done = false;
  data.options.forEach(v=>{
    const b = el('button',{}, String(v));
    b.addEventListener('click', ()=>{
      if(done) return; done = true;
      const ok = String(v) === String(data.answer);
      const elapsed = (now() - t0) / 1000;
      [...ansEl.children].forEach(x => x.disabled = true);
      if(ok){ b.classList.add('correct'); fb.textContent = elapsed < 4 ? 'Decisive.' : 'Correct.'; fb.className = 'feedback good'; }
      else { b.classList.add('wrong');
        const right = [...ansEl.children].find(x => x.textContent === String(data.answer)); if(right) right.classList.add('correct');
        fb.textContent = data.explain ? `Not quite. ${cap(data.explain)}.` : `Answer: ${data.answer}.`; fb.className = 'feedback bad';
      }
      commit(ok, elapsed);
      setTimeout(next, ok ? 650 : data.explain ? 2300 : 1400);
    });
    ansEl.appendChild(b);
  });
}
function mountTargetChallenge(stage, data, commit, next){
  const t0 = now(); let done = false, ctl;
  ctl = buildTargetUI(stage, data.puzzle, {
    diffLabel: data.diffLabel, showGive: true,
    onSolve: ()=>{ if(done) return; done = true; ctl.lock(); ctl.setFeedback('Solved.','good'); commit(true, (now()-t0)/1000); setTimeout(next, 700); },
    onGiveUp:(sol)=>{ if(done) return; done = true; ctl.lock(); ctl.setFeedback(`One way: ${sol}`,'bad'); commit(false, (now()-t0)/1000); setTimeout(next, 2300); }
  });
}
let seqTimer = null;
function runChallenges(cfg){
  AX._runCleanups();
  setAccent('#gameView', cfg.accent); setAccent('#resultView', cfg.accent);
  $('#gameKicker').textContent = cfg.kicker;
  $('#gameStat').textContent = '00:00'; $('#gameStat').classList.remove('warn');
  $('#gameBar').classList.remove('hidden');
  const stage = $('#stage'); stage.innerHTML = '';
  let i = cfg.startIndex || 0, score = cfg.startScore || 0, correct = 0, answers = 0, streak = 0, aborted = false;
  const t0 = Date.now();
  clearInterval(seqTimer);
  seqTimer = setInterval(()=> $('#gameStat').textContent = fmtClock(Date.now() - t0), 500);
  AX._active = { cleanups: [ ()=>{ clearInterval(seqTimer); aborted = true; } ] };
  show('#gameView');
  function step(){
    if(aborted) return;
    $('#gameSub').textContent = '';
    if(i >= cfg.count){ clearInterval(seqTimer); cfg.onDone({ score, correct, answers, duration:(Date.now()-t0)/1000 }); return; }
    $('#gameSub').textContent = `${i+1} of ${cfg.count}`;
    $('#gameBar span').style.width = `${(i/cfg.count)*100}%`;
    const data = cfg.build(i);
    // the answer is saved the moment you tap it, so leaving early cannot undo it
    const commit = (ok, elapsed)=>{
      answers++;
      if(ok){ correct++; streak++; score += Math.max(40, 120 - Math.floor(elapsed*3)); state.skill = Math.min(5, state.skill + .12); }
      else { streak = 0; state.skill = Math.max(0, state.skill - .16); }
      tone(ok ? (streak > 1 ? 'combo' : 'correct') : 'wrong', streak);
      state.totals.answers++; if(ok){ state.totals.correct++; state.totals.solved++; }
      if(cfg.mode === 'daily'){ const k = cfg.key, rec = state.daily[k] || {}; state.daily[k] = { completed: i+1, score, total: cfg.count, marks:[...(rec.marks||[]), ok ? 1 : 0], secs:(rec.secs||0) + elapsed }; if(i+1 >= cfg.count) completeStreak(k); }
      save();
    };
    const next = ()=>{ if(aborted) return; i++; step(); };
    if(data.kind === 'target') mountTargetChallenge(stage, data, commit, next);
    else mountMCQ(stage, data, commit, next);
  }
  step();
}

/* ---------- Brain Teasers (arcade) ---------- */
function startTeasers(){
  const def = gameById('teasers');
  const r = mulberry32((Math.random()*4294967296) >>> 0);
  const gens = [genSequence, genOddOne, genOperator, genRelation, genArithmetic];
  const COUNT = 10;
  runChallenges({
    kicker:'Brain Teasers', accent: def.accent, count: COUNT, mode:'teasers', startIndex:0,
    build:(i)=>{ const d = effDiff(i,'teasers'); const data = gens[i % gens.length](r, d); data.diffLabel = diffLabelOf(d); return data; },
    onDone:(s)=>{
      const acc = s.correct / Math.max(1, s.answers);
      const earned = AX.earn('teasers', s.score, { teased: s.correct });
      let pb = false; if((state.best.teasers || 0) < s.score){ state.best.teasers = s.score; pb = true; }
      save();
      renderResults(def.accent, {
        eyebrow:'Teasers complete', score:s.score, unit:'POINTS',
        title: acc >= .8 ? 'Sharp work.' : acc >= .5 ? 'Good run.' : 'Keep at it.',
        copy: `${s.correct} of ${s.answers} solved.`,
        grid:[ {label:'SOLVED', value:`${s.correct}/${s.answers}`}, {label:'ACCURACY', value:Math.round(acc*100)+'%'}, {label:'BEST', value:state.best.teasers, pb} ],
        primaryLabel:'Play again', primary:()=> startTeasers(), earned
      });
      if(pb){ tone('win'); confettiBurst([def.accent]); } else tone('correct');
      updateHome();
    }
  });
}

/* ---------- Daily ritual ---------- */
const DAILY_TYPES = ['arith','seq','odd','target','op','rel'];
function buildDailyChallenge(i, dateKey){
  const d = effDiffDaily(i);
  const r = mulberry32(hash(`daily-${dateKey}|${i}`));
  let data;
  switch(DAILY_TYPES[i]){
    case 'arith':  data = genArithmetic(r,d); break;
    case 'seq':    data = genSequence(r,d); break;
    case 'odd':    data = genOddOne(r,d); break;
    case 'op':     data = genOperator(r,d); break;
    case 'rel':    data = genRelation(r,d); break;
    case 'target': return { kind:'target', puzzle: genTarget(r,d), diffLabel: diffLabelOf(d) };
  }
  data.diffLabel = diffLabelOf(d);
  return data;
}
// a streak that was broken should not still be on the home page
const liveStreak = () => (state.lastComplete === today() || state.lastComplete === dayBefore(today())) ? state.streak : 0;
function completeStreak(k = today()){
  if(state.lastComplete === k) return;
  if(state.lastComplete === dayBefore(k)) state.streak++; else state.streak = 1;
  state.lastComplete = k;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
}
const DAY = (k) => new Date(k + 'T12:00:00').toLocaleDateString('en-GB', { day:'numeric', month:'short' });
function startDaily(){
  const k = today(), rec = state.daily[k], done = rec ? (rec.completed||0) : 0;
  if(done >= DAILY_COUNT){ completeStreak(k); showDaily(k); return; }
  runChallenges({
    kicker:"Today's set", accent:'#141414', count: DAILY_COUNT, mode:'daily', key:k,
    startIndex: done, startScore: rec ? (rec.score||0) : 0,
    build:(i)=> buildDailyChallenge(i, k),
    onDone:()=> showDaily(k, AX.earn('daily', state.daily[k].score))
  });
}
function shareDaily(k){
  const r = state.daily[k], m = r.marks || [], t = Math.round(r.secs||0);
  AX.send(`Axiom, ${DAY(k)}: ${m.filter(Boolean).length} of 6 in ${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}\n${m.map(x => x ? '■' : '□').join(' ')}\nSame six for everyone today.`, location.origin + location.pathname);
}
function showDaily(k, earned){
  const rec = state.daily[k] || {}, m = rec.marks || [], right = m.length ? m.filter(Boolean).length : Math.round((rec.accuracy||0)*6), secs = rec.secs || rec.duration || 0;
  renderResults('#141414', {
    eyebrow: earned ? "Today's set is done" : "You have done today's set", score: rec.score || 0, unit:'points',
    title: right === 6 ? 'All six.' : right >= 4 ? 'A good day.' : 'Tomorrow is another six.',
    copy: `New set at midnight. ${liveStreak() > 1 ? liveStreak() + ' days in a row so far.' : 'Come back tomorrow to start a streak.'}`,
    grid:[ {label:'right', value: right + ' of 6'}, {label:'time', value:fmtClock(secs*1000)}, {label:'best streak', value:state.bestStreak + (state.bestStreak === 1 ? ' day' : ' days')} ],
    primaryLabel:'Play Lightning', primary:()=> launchGame('lightning'), earned, share: m.length ? ()=> shareDaily(k) : null, shareLabel:"Share today's score"
  });
  if(earned){ tone('win'); if(right >= 5) confettiBurst(); }
  updateHome();
}

/* ============================================================
   HOME / HUB
   ============================================================ */
function fmtBest(def, v){ return def.bestFmt ? def.bestFmt(v) : String(v); }
function renderHub(){
  const grid = $('#gameGrid'); grid.innerHTML = '';
  games.slice().sort((a,b)=>(a.order||99)-(b.order||99)).forEach(def=>{
    const best = state.best[def.id];
    const card = el('button',{class:'game-card'});
    card.style.setProperty('--c', def.accent);
    card.innerHTML = `<div class="ico">${def.icon}</div><h3>${def.name}</h3><p>${def.tagline}</p>` +
      `<div class="best">${def.note ? def.note() : best ? def.bestLabel + ' ' + fmtBest(def, best) : def.tagline}</div>`;
    card.addEventListener('click', ()=> AX.play(def.id));
    grid.appendChild(card);
  });
}
AX.play = (id)=>{ const def = gameById(id); state.plays[id] = (state.plays[id]||0) + 1; save(); (def.run || (()=>launchGame(id)))(); };
function updateHome(){
  const k = today(); const rec = state.daily[k] || {}; const done = rec.completed || 0;
  $('#dateLabel').textContent = new Intl.DateTimeFormat('en',{weekday:'long', month:'long', day:'numeric'}).format(new Date());
  const ls = liveStreak(); $('#streakText').textContent = ls ? `${ls} day${ls === 1 ? '' : 's'} in a row` : '';
  $('#dailyStatus').textContent = done >= DAILY_COUNT ? 'done' : `${done} of ${DAILY_COUNT}`;
  $('#dailyButton span').textContent = done >= DAILY_COUNT ? "See today's score" : done ? "Carry on with today's set" : "Today's six";
  if(AX.homeExtras) AX.homeExtras();
  $$('#difficultyPicker button').forEach(b => b.classList.toggle('selected', b.dataset.level === state.difficulty));
  renderHub();
}

/* ---------- stats ---------- */
function openStats(){
  const acc = state.totals.answers ? Math.round(state.totals.correct/state.totals.answers*100) + '%' : '–';
  $('#totalSolved').textContent = state.totals.solved;
  $('#bestStreak').textContent = state.bestStreak + ' days';
  $('#allAccuracy').textContent = acc;
  const sg = $('#statsGames'); sg.innerHTML = '';
  games.slice().sort((a,b)=>(a.order||99)-(b.order||99)).forEach(def=>{
    const v = state.best[def.id];
    sg.appendChild(el('div',{}, [ el('span',{}, def.name), el('b',{}, v != null ? fmtBest(def, v) : '–') ]));
  });
  $('#statsDialog').showModal();
}

/* ---------- routing ---------- */
function show(id){ $$('.view').forEach(v => v.classList.remove('active')); $(id).classList.add('active'); window.scrollTo(0,0);
  if(id !== '#homeView' && !(history.state && history.state.in)) history.pushState({ in:1 }, ''); // the phone's back button leaves the game, not the site
}
addEventListener('popstate', ()=>{ if(!$('#homeView').classList.contains('active')) goHome(); });
function goHome(){ if(history.state && history.state.in) history.back(); AX._runCleanups(); $('#stage').innerHTML = ''; show('#homeView'); updateHome(); }

/* ============================================================
   BOOT
   ============================================================ */
function registerTeasers(){
  registerGame({
    id:'teasers', order:6, name:'Brain Teasers', kicker:'BRAIN TEASERS', tagline:'Patterns and logic',
    accent:'#00656E', bestLabel:'Best',
    icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="9" r="5.4"/><rect x="9" y="9" width="10" height="10" rx="2"/></svg>',
    run: startTeasers
  });
}
function boot(){
  $('#homeButton').onclick = goHome;
  $('#exitGame').onclick = goHome;
  $('#resultHomeButton').onclick = goHome;
  $('#dailyButton').onclick = startDaily;
  $('#resultPrimary').onclick = ()=> resultPrimaryHandler && resultPrimaryHandler();
  $('#statsButton').onclick = openStats;
  $('#closeStats').onclick = ()=> $('#statsDialog').close();
  $('#statsDialog').onclick = (e)=>{ if(e.target === $('#statsDialog')) $('#statsDialog').close(); };
  $('#difficultyPicker').onclick = (e)=>{ const lvl = e.target.dataset.level; if(lvl){ state.difficulty = lvl; save(); updateHome(); } };

  const st = $('#soundToggle');
  const syncSound = ()=>{ st.classList.toggle('off', !state.sound); $('#soundLabel').textContent = state.sound ? 'Sound on' : 'Sound off'; };
  st.onclick = ()=>{ state.sound = !state.sound; save(); syncSound(); if(state.sound) tone('tick'); };
  syncSound();

  registerTeasers();
  if(AX.extras) AX.extras();
  updateHome();

}

/* ---------- expose ---------- */
Object.assign(AX, {
  registerGame, launchGame, boot, state, save, updateHome, show, goHome,
  today, now, hash, mulberry32, ri, rf, shuffle, sample, choices,
  el, tone, vibe, flash, confettiBurst, prefersReduced,
  genLightning, genTarget, buildTargetUI, targetEngine:{ generate: genTarget }
});

})();
