/* ============================================================
   AXIOM - arcade games
   Five real-time games. Each registers via AX.registerGame and
   receives an `api` (timers, rng, effects, finish) on start.
   ============================================================ */
(function(){
'use strict';

const reg = AX.registerGame;
const S   = () => AX.state;

const ICON = {
  lightning:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/></svg>',
  rush:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4v-6H4zM10 20h4V9h-4zM16 20h4V4h-4z"/></svg>',
  recall:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="7.5" height="7.5" rx="1.6" fill="currentColor"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6" fill="currentColor"/></svg>',
  target:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/></svg>',
  overunder:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9l5-5 5 5"/><path d="M7 15l5 5 5-5"/></svg>'
};

/* ============================================================
   1 · LIGHTNING - 60s arithmetic sprint, keypad + combos
   ============================================================ */
reg({
  id:'lightning', order:1, name:'Lightning', sub:'60-second sprint',
  tagline:'Sprint the clock', accent:'#1557D6', bestLabel:'Top score', icon:ICON.lightning,
  start(api){
    const DURATION = 60, best = S().best.lightning || 0, duel = api.opts.beat != null, beat = api.opts.beat;
    let score=0, solved=0, errors=0, combo=0, bestCombo=0, input='', cur=null, ended=false, tries=0, t0=0, passed=false;
    let lastSolve = 0, n = 0, lvl = api.base < 0 ? Math.min(3, Math.floor(api.skill)) : [0,2,4][api.base];
    const seed = api.opts.seed || Math.random().toString(36).slice(2,8);
    api.rng = AX.mulberry32(AX.hash('duel-' + seed));

    const comboRow = api.el('div',{class:'lt-combo'}, [
      api.el('span',{class:'mult tnum'}, '×1'), api.el('div',{class:'lt-meter'}, [api.el('i')]), api.el('span',{class:'lt-score tnum'}, '0') ]);
    const probEl = api.el('div',{class:'lt-problem tnum'}), inputEl = api.el('div',{class:'lt-input tnum'}), lastEl = api.el('div',{class:'lt-last tnum'}, 'The clock starts on your first key');
    const keypad = api.el('div',{class:'keypad'});
    api.stage.append(api.el('div',{class:'lt'}, [comboRow, api.el('div',{class:'lt-stage'}, [probEl, inputEl, lastEl]), keypad]));
    const multEl = comboRow.querySelector('.mult'), meterEl = comboRow.querySelector('.lt-meter i'), scoreEl = comboRow.querySelector('.lt-score');

    ['1','2','3','4','5','6','7','8','9','skip','0','del'].forEach(k=>{
      const b = api.el('button',{class: k === 'del' ? 'del' : k === 'skip' ? 'act' : '', 'aria-label': k === 'del' ? 'Delete' : k}, k === 'del' ? '⌫' : k === 'skip' ? 'Skip' : k);
      api.tap(b, ()=> press(k)); keypad.appendChild(b);
    });

    const mult = () => Math.min(5, 1 + Math.floor(combo/3));
    const goal = duel ? beat : best;
    const tellGoal = () => api.setSub(duel ? `Beat ${beat}` : goal ? (score > goal ? 'New best' : `${goal - score} to your best`) : '60 seconds');
    function renderInput(){ inputEl.innerHTML = ''; if(input) inputEl.append(input); inputEl.append(api.el('span',{class:'caret'})); }
    function newProblem(){
      const was = cur && cur.display; let g = 0;
      // in a duel both players must get the same sums, so the level only follows the count there
      do{ cur = AX.genLightning(api.rng, duel || api.opts.seed ? Math.floor(n/4) : Math.floor(lvl)); }while(cur.display === was && g++ < 5);
      n++; tries = 0; probEl.textContent = cur.display; input = ''; renderInput();
    }
    function syncCombo(){
      multEl.textContent = '×' + mult(); multEl.classList.remove('bump'); void multEl.offsetWidth; multEl.classList.add('bump');
      meterEl.style.width = (combo >= 12 ? 100 : combo % 3 / 3 * 100) + '%';
    }
    function correct(){
      const t = api.now(), dt = (t - lastSolve)/1000; lastSolve = t;
      combo++; bestCombo = Math.max(bestCombo, combo); solved++;
      score += (10 + Math.floor(lvl)*2 + Math.max(0, Math.round(14 - dt*4))) * mult();
      lvl = Math.min(8, lvl + (dt < 3 ? .34 : dt < 6 ? .2 : .05));
      scoreEl.textContent = score; syncCombo(); lastEl.textContent = ''; tellGoal();
      inputEl.classList.add('flash-ok'); api.timeout(()=> inputEl.classList.remove('flash-ok'), 200);
      if(!passed && goal && score > goal){ passed = true; api.tone('win'); } else api.tone(combo > 1 ? 'combo' : 'correct', combo);
      newProblem();
    }
    function wrong(move){
      errors++; combo = 0; tries++; lvl = Math.max(0, lvl - .7); syncCombo(); AX.miss(cur); api.tone('wrong');
      inputEl.classList.remove('flash-no'); void inputEl.offsetWidth; inputEl.classList.add('flash-no');
      if(move || tries >= 2){ lastEl.textContent = `${cur.display} = ${cur.answer}`; lastSolve = api.now(); newProblem(); }
      else { lastEl.textContent = 'Not that. One more go.'; input = ''; renderInput(); }
    }
    function press(k){
      if(ended) return;
      if(!t0){ t0 = lastSolve = api.now(); lastEl.textContent = ''; }
      if(k === 'del'){ input = input.slice(0,-1); renderInput(); return; }
      if(k === 'skip') return wrong(true);
      input += k; renderInput();
      const ans = String(cur.answer);
      if(input.length >= ans.length) input === ans ? correct() : wrong(false);
    }

    newProblem(); tellGoal(); api.setBar(1); api.setStat('60.0');
    api.interval(()=>{
      if(!t0) return;
      const left = Math.max(0, DURATION - (api.now()-t0)/1000);
      api.setStat(left.toFixed(1), left <= 10); api.setBar(left/DURATION);
      if(left <= 0) end();
    }, 100);

    function end(){
      if(ended) return; ended = true;
      api.finish({
        score, answers: solved + errors, correct: solved, best:{ value:score }, win:true, reached:{ solved, combo:bestCombo }, keepTitle:duel,
        eyebrow:'Lightning', unit:'POINTS',
        title: beat != null ? (score > beat ? 'You won.' : score === beat ? 'A draw.' : 'They got you.') : solved >= 25 ? 'Blazing.' : solved >= 15 ? 'Quick hands.' : 'Warmed up.',
        copy: beat != null ? `You ${score}, them ${beat}. Same sums, same 60 seconds.` : `${solved} right, ${errors} wrong.`,
        share: ()=> AX.challenge(seed, score),
        grid:[ {label:'SOLVED', value:solved}, {label:'in a row', value:bestCombo}, {label:'TOP SCORE', value:Math.max(score, S().best.lightning||0), pbKey:true} ],
        primaryLabel:'Run it back', primary:()=> AX.launchGame('lightning', beat != null ? { seed, beat } : {})
      });
    }
  }
});

/* ============================================================
   2 · NUMBER RUSH - tap numbers low→high, beat 45s
   ============================================================ */
reg({
  id:'rush', order:2, name:'Number Rush', sub:'Tap low to high',
  tagline:'Tap in order, fast', accent:'#C2185B', bestLabel:'Top score', icon:ICON.rush,
  start(api){
    const DURATION = 45;
    let score=0, boards=0, misses=0, ended=false, expect=0, boardStart=0, t0=0, lost=0;
    const base = api.base < 0 ? 0 : api.base;

    const head = api.el('div',{class:'board-head'});
    const tilesEl = api.el('div',{class:'tiles'});
    const foot = api.el('div',{class:'board-foot'}, 'Tap the lowest number first. A wrong tap costs two seconds.');
    tilesEl.style.setProperty('--cols', 3);
    api.stage.append(head, tilesEl, foot);

    const size = () => Math.min(9, 4 + base + Math.ceil(boards/2));
    function makeBoard(){
      const n = size(), useExpr = boards >= 3 - base, seen = new Set(), values = [];
      while(values.length < n){
        let v, label;
        if(useExpr && Math.random() < .5){ const a = api.ri(api.rng,1,12), b = api.ri(api.rng,1,12); v = a + b; label = `${a}+${b}`; }
        else { v = api.ri(api.rng,1,99); label = String(v); }
        if(seen.has(v)) continue; seen.add(v); values.push({ v, label });
      }
      const order = [...values].sort((a,b)=> a.v - b.v);
      expect = 0; boardStart = api.now(); tilesEl.style.setProperty('--cols', n <= 4 ? 2 : 3); tilesEl.classList.toggle('few', n <= 4);
      head.innerHTML = `Board <b>${boards+1}</b>`;
      tilesEl.innerHTML = '';
      api.shuffle(api.rng, values).forEach(o=>{
        const b = api.el('button',{class:'tile tnum'}, o.label);
        api.tap(b, ()=> tap(o, b, order));
        tilesEl.appendChild(b);
      });
    }
    function tap(o, b, order){
      if(ended || b.classList.contains('done')) return;
      if(!t0) t0 = boardStart = api.now();
      if(order[expect] === o){
        b.classList.add('done'); expect++; api.tone('combo', expect);
        if(expect >= order.length){
          boards++; const dt = (api.now()-boardStart)/1000;
          score += order.length*5 + Math.max(10, Math.round(40 - dt*3));
          api.flash(); api.setSub(`${score} points`); makeBoard();
        }
      } else {
        misses++; lost += 2; api.setStat('-2', true); b.classList.remove('miss'); void b.offsetWidth; b.classList.add('miss'); api.tone('wrong');
      }
    }

    makeBoard(); api.setBar(1); api.setStat('45.0');
    api.interval(()=>{
      if(!t0) return;
      const left = Math.max(0, DURATION - lost - (api.now()-t0)/1000);
      api.setStat(left.toFixed(1), left <= 8); api.setBar(left/DURATION);
      if(left <= 0) end();
    }, 100);

    function end(){
      if(ended) return; ended = true;
      api.finish({
        score, best:{ value:score }, win:true, reached:{ boards }, eyebrow:'Number Rush', unit:'POINTS',
        title: boards >= 8 ? 'Lightning order.' : boards >= 5 ? 'Well sorted.' : 'Good start.',
        copy: `${boards} ${boards === 1 ? 'board' : 'boards'} cleared.`,
        grid:[ {label:'BOARDS', value:boards}, {label:'MISTAPS', value:misses}, {label:'TOP SCORE', value:Math.max(score, S().best.rush||0), pbKey:true} ],
        primaryLabel:'Go again', primary:()=> AX.launchGame('rush')
      });
    }
  }
});

/* ============================================================
   3 · RECALL - chimp-style number-position memory
   ============================================================ */
reg({
  id:'recall', order:3, name:'Recall', sub:'Memory grid',
  tagline:'Hold the pattern', accent:'#6A35C9', bestLabel:'Best level', icon:ICON.recall,
  start(api){
    const GRID = 5;
    const start = api.base < 0 ? Math.max(3, (S().best.recall||0) - 2) : 3 + api.base;
    let level=start, score=0, lives=3, expect=1, hidden=false, ended=false, wait=false, maxCleared=0, cells=[];

    const head = api.el('div',{class:'board-head'});
    const grid = api.el('div',{class:'tiles'});
    const livesEl = api.el('div',{class:'lives'}, [api.el('i'), api.el('i'), api.el('i')]);
    const foot = api.el('div',{class:'board-foot'}, 'Look as long as you like. They hide when you tap 1.');
    grid.style.setProperty('--cols', GRID);
    api.stage.append(head, grid, livesEl, foot);

    const setLives = () => [...livesEl.children].forEach((d,i)=> d.classList.toggle('gone', i >= lives));
    function makeLevel(){
      hidden = false; wait = false; expect = 1;
      const total = GRID*GRID;
      const spots = api.shuffle(api.rng, [...Array(total).keys()]).slice(0, level);
      grid.innerHTML = ''; cells = [];
      for(let i=0;i<total;i++){ const c = api.el('button',{class:'tile blank'}); grid.appendChild(c); cells.push(c); }
      spots.forEach((pos, idx)=>{ const c = cells[pos]; c.dataset.num = idx+1; c.classList.remove('blank'); c.classList.add('lit'); c.textContent = idx+1; });
      cells.forEach(c => api.tap(c, ()=> tapCell(c)));
      head.innerHTML = `Find 1 to <b>${level}</b>`;
      api.setSub(`${level} numbers`);
    }
    function hideNumbers(){ hidden = true; cells.forEach(c=>{ if(c.dataset.num){ c.classList.remove('lit'); c.classList.add('blank'); c.textContent = ''; } }); }
    function tapCell(c){
      if(ended || wait || c.classList.contains('done')) return;
      const num = Number(c.dataset.num || 0);
      if(!num){ if(hidden) mistake(c); return; }
      if(num === expect){
        if(expect === 1) hideNumbers();
        c.classList.remove('blank','lit'); c.classList.add('done'); c.textContent = '';
        api.tone('combo', expect); expect++;
        if(expect > level){
          maxCleared = Math.max(maxCleared, level); score += level*12; level++;
          wait = true; api.flash();
          api.timeout(()=>{ if(!ended) makeLevel(); }, 380);
        }
      } else mistake(c);
    }
    function mistake(c){
      lives--; setLives(); wait = true;
      cells.forEach(x => { if(x.dataset.num && !x.classList.contains('done')){ x.textContent = x.dataset.num; x.classList.remove('blank'); x.classList.add('shown'); } });
      c.classList.remove('miss'); void c.offsetWidth; c.classList.add('miss'); api.tone('wrong');
      if(lives <= 0) api.timeout(end, 1100);
      else api.timeout(()=>{ if(!ended) makeLevel(); }, 1100);
    }

    setLives(); makeLevel(); api.hideBar();
    api.interval(()=> api.setStat(String(score)), 200); api.setStat('0');

    function end(){
      if(ended) return; ended = true;
      api.finish({
        score, best:{ value:maxCleared }, win: maxCleared >= 6, reached:{ level:maxCleared }, eyebrow:'Recall', unit:'POINTS',
        title: maxCleared >= 8 ? 'Photographic.' : maxCleared >= 5 ? 'Strong memory.' : 'Keep training.',
        copy: maxCleared ? `You held ${maxCleared} numbers at once.` : 'Look for longer before you tap 1.',
        grid:[ {label:'this time', value:maxCleared}, {label:'points', value:score}, {label:'best', value:Math.max(maxCleared, S().best.recall||0), pbKey:true} ],
        primaryLabel:'Try again', primary:()=> AX.launchGame('recall')
      });
    }
  }
});

/* ============================================================
   4 · MAKE TARGET - build an expression to the target, 90s
   ============================================================ */
reg({
  id:'target', order:4, name:'Make Target', sub:'Build the number',
  tagline:'Build the number', accent:'#A33B00', bestLabel:'Top score', icon:ICON.target,
  start(api){
    const DURATION = 90;
    let score=0, solved=0, skipped=0, ended=false, puzzleStart=0, ctl=null;

    const diff = () => { const lvl = Math.floor(solved/3) + (api.base > 0 ? api.base*2 : 0); return lvl < 2 ? 'easy' : lvl < 4 ? 'medium' : 'hard'; };
    function loadPuzzle(){
      const p = api.target.generate(api.rng, diff());
      puzzleStart = api.now();
      api.setSub(solved ? `${solved} built` : '90 seconds');
      ctl = api.buildTargetUI(api.stage, p, {
        showGive:true,
        onSolve:()=>{
          if(ended) return;
          const dt = (api.now()-puzzleStart)/1000, bonus = Math.max(20, Math.round(80 - dt*3));
          score += bonus; solved++; api.flash(); api.tone('combo', solved);
          ctl.lock(); ctl.setFeedback(`Yes. ${bonus} points.`, 'good');
          api.timeout(()=>{ if(!ended) loadPuzzle(); }, 700);
        },
        onGiveUp:(sol)=>{
          if(ended) return; skipped++; api.tone('wrong');
          ctl.lock(); ctl.setFeedback(`One way: ${sol}`, 'bad');
          api.timeout(()=>{ if(!ended) loadPuzzle(); }, 2000);
        }
      });
    }

    loadPuzzle();
    const t0 = api.now(); api.setBar(1);
    api.interval(()=>{
      const left = Math.max(0, DURATION - (api.now()-t0)/1000);
      api.setStat(left.toFixed(0), left <= 15); api.setBar(left/DURATION);
      if(left <= 0) end();
    }, 200);

    function end(){
      if(ended) return; ended = true;
      api.finish({
        score, best:{ value:score }, win: solved > 0, reached:{ built:solved }, eyebrow:'Make Target', unit:'POINTS',
        title: solved >= 6 ? 'Number wizard.' : solved >= 3 ? 'Sharp building.' : 'Good effort.',
        copy: `${solved} ${solved === 1 ? 'target' : 'targets'} built.`,
        grid:[ {label:'BUILT', value:solved}, {label:'SKIPPED', value:skipped}, {label:'TOP SCORE', value:Math.max(score, S().best.target||0), pbKey:true} ],
        primaryLabel:'New targets', primary:()=> AX.launchGame('target')
      });
    }
  }
});

/* ============================================================
   5 · OVER / UNDER - is the next value higher or lower?
   ============================================================ */
function genCompare(rng, lvl){
  const t = AX.ri(rng, 0, lvl < 1 ? 1 : lvl < 3 ? 2 : 3);
  let a, b, expr, value;
  if(t === 0){ a = AX.ri(rng,10,40+lvl*10); b = AX.ri(rng,8,30+lvl*8); value = a + b; expr = `${a} + ${b}`; }
  else if(t === 1){ a = AX.ri(rng,20,60+lvl*10); b = AX.ri(rng,3,a-2); value = a - b; expr = `${a} − ${b}`; }
  else if(t === 2){ a = AX.ri(rng,3,7+lvl*2); b = AX.ri(rng,3,9+lvl); value = a * b; expr = `${a} × ${b}`; }
  else { b = AX.ri(rng,2,9); value = AX.ri(rng,3,12); a = b*value; expr = `${a} ÷ ${b}`; }
  return { expr, value };
}
reg({
  id:'overunder', order:5, name:'Over / Under', sub:'Read the value',
  tagline:'Is the next one higher?', accent:'#0B7A3B', bestLabel:'Top run', icon:ICON.overunder,
  start(api){
    let streak=0, best=0, lives=3, ended=false, busy=false, since=0, leftVal=null, rightExpr='', rightVal=0;

    const wrap = api.el('div',{class:'ou'});
    const streakEl = api.el('div',{class:'ou-streak'}, [document.createTextNode('Run '), api.el('b',{class:'tnum'}, '0')]);
    const livesEl = api.el('div',{class:'lives'}, [api.el('i'), api.el('i'), api.el('i')]);
    const cards = api.el('div',{class:'ou-cards'});
    const mkBtn = (kind, label, arrow)=>{
      const b = api.el('button',{}, [api.el('span',{class:'ar'}, arrow), document.createTextNode(label)]);
      api.tap(b, ()=> guess(kind)); return b;
    };
    const controls = api.el('div',{class:'ou-controls'}, [ mkBtn('over','Higher','▲'), mkBtn('under','Lower','▼') ]);
    wrap.append(livesEl, cards, controls);
    api.stage.appendChild(wrap); api.setBar(1);
    const bEl = streakEl.querySelector('b');

    const setLives = () => [...livesEl.children].forEach((d,i)=> d.classList.toggle('gone', i >= lives));
    const setButtons = (dis) => { busy = dis; since = api.now(); controls.querySelectorAll('button').forEach(b => b.disabled = dis); };
    const lvl = () => Math.min(6, Math.floor(streak/3) + Math.max(0, api.base)*2), limit = () => Math.max(3.5, 9 - streak*.3 - Math.max(0, api.base));
    function render(){
      cards.innerHTML = '';
      cards.append(
        api.el('div',{class:'ou-card'}, [ api.el('div',{class:'tag'}, 'Now'), api.el('div',{class:'v tnum'}, String(leftVal)) ]),
        
        api.el('div',{class:'ou-card q'}, [ api.el('div',{class:'tag'}, 'Next'), api.el('div',{class:'v tnum'}, rightExpr) ])
      );
    }
    function nextRight(){ let c; const gap = Math.max(3, 24 - streak*2 - Math.max(0, api.base)*6); let g = 0;
      do{ c = genCompare(api.rng, lvl()); }while(c.value === leftVal || (Math.abs(c.value - leftVal) > gap && g++ < 400)); rightExpr = c.expr; rightVal = c.value; }
    function guess(kind){
      if(ended || busy) return; setButtons(true);
      const ok = kind && (kind === 'over') === (rightVal > leftVal);
      const rcard = cards.querySelectorAll('.ou-card')[1];
      rcard.querySelector('.v').textContent = rightVal; if(!kind) rcard.querySelector('.tag').textContent = 'Too slow';
      rcard.classList.add(ok ? 'reveal-ok' : 'reveal-no');
      if(ok){
        streak++; best = Math.max(best, streak); bEl.textContent = streak;
        api.tone('combo', streak); if(streak % 5 === 0) api.flash();
        api.timeout(()=>{ if(ended) return; leftVal = rightVal; nextRight(); render(); setButtons(false); }, 650);
      } else {
        lives--; setLives(); api.tone('wrong');
        if(lives <= 0) api.timeout(end, 850);
        else api.timeout(()=>{ if(ended) return; leftVal = rightVal; nextRight(); render(); setButtons(false); }, 900);
      }
    }

    setLives();
    leftVal = genCompare(api.rng, 0).value; nextRight(); render(); since = api.now() + 1500;
    api.interval(()=>{
      api.setStat(String(streak)); api.setSub(S().best.overunder ? `Best run ${Math.max(best, S().best.overunder)}` : 'Three lives');
      if(busy || ended) return; const left = 1 - Math.max(0, api.now() - since)/1000/limit(); api.setBar(left); if(left <= 0) guess(null);
    }, 100);

    function end(){
      if(ended) return; ended = true;
      api.finish({
        score: best*10, best:{ value:best }, win: best >= 5, reached:{ run:best }, eyebrow:'Over / Under', unit:'POINTS',
        title: best >= 12 ? 'Unshakable read.' : best >= 6 ? 'Good instincts.' : 'Keep reading.',
        copy: `Your longest run was ${best}.`,
        grid:[ {label:'BEST RUN', value:best}, {label:'POINTS', value:best*10}, {label:'TOP RUN', value:Math.max(best, S().best.overunder||0), pbKey:true} ],
        primaryLabel:'Play again', primary:()=> AX.launchGame('overunder')
      });
    }
  }
});

/* ---------- start the app once games are registered ---------- */
AX.boot();

})();
