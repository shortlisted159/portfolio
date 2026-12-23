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
  id:'lightning', order:1, name:'Lightning', kicker:'LIGHTNING', sub:'60-second sprint',
  tagline:'Sprint the clock', accent:'#1557D6', bestLabel:'Top score', icon:ICON.lightning,
  start(api){
    const DURATION = 60;
    let score=0, solved=0, errors=0, combo=0, bestCombo=0, input='', cur=null, ended=false;
    let lastSolve = performance.now(), n = 0;
    const seed = api.opts.seed || Math.random().toString(36).slice(2,8), beat = api.opts.beat;
    api.rng = AX.mulberry32(AX.hash('duel-' + seed));
    if(beat != null) api.setSub(`Beat ${beat}`);

    const root = api.el('div',{class:'lt'});
    const comboRow = api.el('div',{class:'lt-combo'}, [
      api.el('span',{class:'mult tnum'}, '×1'),
      api.el('div',{class:'lt-meter'}, [api.el('i')]),
      api.el('span',{class:'lt-score tnum'}, '0')
    ]);
    const arena = api.el('div',{class:'lt-stage'}, [
      api.el('div',{class:'lt-problem tnum'}, ''),
      api.el('div',{class:'lt-input tnum'}, [api.el('span',{class:'caret'})])
    ]);
    const keypad = api.el('div',{class:'keypad'});
    root.append(comboRow, arena, keypad);
    api.stage.appendChild(root);

    const multEl = comboRow.querySelector('.mult');
    const meterEl = comboRow.querySelector('.lt-meter i');
    const scoreEl = comboRow.querySelector('.lt-score');
    const probEl = arena.querySelector('.lt-problem');
    const inputEl = arena.querySelector('.lt-input');

    ['1','2','3','4','5','6','7','8','9','skip','0','del'].forEach(k=>{
      let label = k, cls = '';
      if(k === 'del'){ label = '⌫'; cls = 'del'; }
      else if(k === 'skip'){ label = 'Skip'; cls = 'act'; }
      const b = api.el('button',{class:cls}, label);
      b.addEventListener('click', ()=> press(k));
      keypad.appendChild(b);
    });

    const mult = () => Math.min(5, 1 + Math.floor(combo/3));
    function renderInput(){
      inputEl.innerHTML = '';
      if(input) inputEl.append(document.createTextNode(input));
      inputEl.append(api.el('span',{class:'caret'}));
    }
    function newProblem(){ cur = AX.genLightning(api.rng, Math.floor(n++/4)); probEl.textContent = cur.display; input = ''; renderInput(); }
    function syncCombo(){
      multEl.textContent = '×' + mult();
      multEl.classList.remove('bump'); void multEl.offsetWidth; multEl.classList.add('bump');
      meterEl.style.width = combo === 0 ? '0%' : ((combo % 3) / 3 * 100) + '%';
    }
    function correct(){
      const now = performance.now(), dt = (now - lastSolve)/1000; lastSolve = now;
      const speedBonus = Math.max(0, Math.round(14 - dt*4));
      combo++; bestCombo = Math.max(bestCombo, combo);
      score += (10 + speedBonus) * mult(); solved++;
      scoreEl.textContent = score; syncCombo();
      inputEl.classList.add('flash-ok'); setTimeout(()=> inputEl.classList.remove('flash-ok'), 200);
      api.tone(combo > 2 ? 'combo' : 'correct');
      newProblem();
    }
    function wrong(){
      errors++; combo = 0; syncCombo(); AX.miss(cur);
      inputEl.classList.remove('flash-no'); void inputEl.offsetWidth; inputEl.classList.add('flash-no');
      api.tone('wrong'); input = ''; renderInput();
    }
    function press(k){
      if(ended) return;
      if(k === 'del'){ input = input.slice(0,-1); renderInput(); return; }
      if(k === 'skip'){ wrong(); newProblem(); return; }
      if(input.length >= 4) return;
      input += k;
      const ans = String(cur.answer);
      if(input.length >= ans.length){ input === ans ? correct() : wrong(); }
      else renderInput();
    }

    newProblem();
    const t0 = performance.now();
    api.setBar(1);
    api.interval(()=>{
      const left = Math.max(0, DURATION - (performance.now()-t0)/1000);
      api.setStat(left.toFixed(1) + 's', left <= 10); api.setBar(left/DURATION);
      if(left <= 0) end();
    }, 100);

    function end(){
      if(ended) return; ended = true;
      const topMult = Math.min(5, 1 + Math.floor(bestCombo/3));
      api.finish({
        score, answers: solved + errors, correct: solved, best:{ value:score }, win:true,
        eyebrow:'Lightning complete', unit:'POINTS',
        title: beat != null ? (score > beat ? 'You won.' : score === beat ? 'A draw.' : 'They got you.') : solved >= 25 ? 'Blazing.' : solved >= 15 ? 'Quick hands.' : 'Warmed up.',
        copy: beat != null ? `You ${score}, them ${beat}. Same sums, same 60 seconds.` : `${solved} solved at ×${topMult} top combo.`,
        share: ()=> AX.challenge(seed, score),
        grid:[ {label:'SOLVED', value:solved}, {label:'BEST COMBO', value:bestCombo}, {label:'TOP SCORE', value:Math.max(score, S().best.lightning||0), pbKey:true} ],
        primaryLabel:'Run it back', primary:()=> AX.launchGame('lightning', beat != null ? { seed, beat } : {})
      });
    }
  }
});

/* ============================================================
   2 · NUMBER RUSH - tap numbers low→high, beat 45s
   ============================================================ */
reg({
  id:'rush', order:2, name:'Number Rush', kicker:'NUMBER RUSH', sub:'Tap low to high',
  tagline:'Tap in order, fast', accent:'#C2185B', bestLabel:'Top score', icon:ICON.rush,
  start(api){
    const DURATION = 45;
    let score=0, boards=0, misses=0, ended=false, expect=0, boardStart=0;

    const head = api.el('div',{class:'board-head'});
    const tilesEl = api.el('div',{class:'tiles'});
    const foot = api.el('div',{class:'board-foot'}, 'Tap from the lowest value up');
    tilesEl.style.setProperty('--cols', 3);
    api.stage.append(head, tilesEl, foot);

    const size = () => Math.min(9, 5 + Math.floor(boards/2));
    function makeBoard(){
      const n = size(), useExpr = boards >= 3, seen = new Set(), values = [];
      while(values.length < n){
        let v, label;
        if(useExpr && Math.random() < .5){ const a = api.ri(api.rng,1,12), b = api.ri(api.rng,1,12); v = a + b; label = `${a}+${b}`; }
        else { v = api.ri(api.rng,1,99); label = String(v); }
        if(seen.has(v)) continue; seen.add(v); values.push({ v, label });
      }
      const order = [...values].sort((a,b)=> a.v - b.v);
      expect = 0; boardStart = performance.now();
      head.innerHTML = `Board <b>${boards+1}</b> · ${n} tiles`;
      tilesEl.innerHTML = '';
      api.shuffle(api.rng, values).forEach(o=>{
        const b = api.el('div',{class:'tile tnum'}, o.label);
        b.addEventListener('click', ()=> tap(o, b, order));
        tilesEl.appendChild(b);
      });
    }
    function tap(o, b, order){
      if(ended || b.classList.contains('done')) return;
      if(order[expect] === o){
        b.classList.add('done'); expect++; api.tone('tick');
        if(expect >= order.length){
          boards++; const dt = (performance.now()-boardStart)/1000;
          score += order.length*5 + Math.max(10, Math.round(40 - dt*3));
          api.flash(); api.tone('combo'); api.setSub(`Score ${score}`); makeBoard();
        }
      } else {
        misses++; b.classList.remove('miss'); void b.offsetWidth; b.classList.add('miss'); api.tone('wrong');
      }
    }

    makeBoard(); api.setSub('Score 0');
    const t0 = performance.now(); api.setBar(1);
    api.interval(()=>{
      const left = Math.max(0, DURATION - (performance.now()-t0)/1000);
      api.setStat(left.toFixed(1) + 's', left <= 8); api.setBar(left/DURATION);
      if(left <= 0) end();
    }, 100);

    function end(){
      if(ended) return; ended = true;
      api.finish({
        score, best:{ value:score }, win:true, eyebrow:'Number Rush complete', unit:'POINTS',
        title: boards >= 8 ? 'Lightning order.' : boards >= 5 ? 'Well sorted.' : 'Good start.',
        copy: `${boards} boards cleared.`,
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
  id:'recall', order:3, name:'Recall', kicker:'RECALL', sub:'Memory grid',
  tagline:'Hold the pattern', accent:'#6A35C9', bestLabel:'Best level', icon:ICON.recall,
  start(api){
    const GRID = 5;
    let level=3, score=0, lives=3, expect=1, hidden=false, ended=false, maxCleared=0, cells=[];

    const head = api.el('div',{class:'board-head'});
    const grid = api.el('div',{class:'tiles'});
    const livesEl = api.el('div',{class:'lives'}, [api.el('i'), api.el('i'), api.el('i')]);
    const foot = api.el('div',{class:'board-foot'}, 'Memorise the order, then tap 1 upward');
    grid.style.setProperty('--cols', GRID);
    api.stage.append(head, grid, livesEl, foot);

    const setLives = () => [...livesEl.children].forEach((d,i)=> d.classList.toggle('gone', i >= lives));
    function makeLevel(){
      hidden = false; expect = 1;
      const total = GRID*GRID;
      const spots = api.shuffle(api.rng, [...Array(total).keys()]).slice(0, level);
      grid.innerHTML = ''; cells = [];
      for(let i=0;i<total;i++){ const c = api.el('div',{class:'tile blank'}); grid.appendChild(c); cells.push(c); }
      spots.forEach((pos, idx)=>{ const c = cells[pos]; c.dataset.num = idx+1; c.classList.remove('blank'); c.classList.add('lit'); c.textContent = idx+1; });
      cells.forEach(c => c.addEventListener('click', ()=> tapCell(c)));
      head.innerHTML = `Level <b>${level}</b> · find 1 to ${level}`;
      api.setSub(`Level ${level}`);
    }
    function hideNumbers(){ hidden = true; cells.forEach(c=>{ if(c.dataset.num){ c.classList.remove('lit'); c.classList.add('blank'); c.textContent = ''; } }); }
    function tapCell(c){
      if(ended) return;
      const num = Number(c.dataset.num || 0);
      if(!num){ if(hidden) mistake(c); return; }
      if(num === expect){
        if(expect === 1) hideNumbers();
        c.classList.remove('blank','lit'); c.classList.add('done'); c.textContent = '';
        api.tone('tick'); expect++;
        if(expect > level){
          maxCleared = Math.max(maxCleared, level); score += level*12; level++;
          api.flash(); api.tone('combo');
          api.timeout(()=>{ if(!ended) makeLevel(); }, 380);
        }
      } else mistake(c);
    }
    function mistake(c){
      lives--; setLives();
      c.classList.remove('miss'); void c.offsetWidth; c.classList.add('miss'); api.tone('wrong');
      if(lives <= 0) api.timeout(end, 450);
      else api.timeout(()=>{ if(!ended) makeLevel(); }, 600);
    }

    setLives(); makeLevel(); api.hideBar();
    api.interval(()=> api.setStat(String(score)), 200);

    function end(){
      if(ended) return; ended = true;
      api.finish({
        score, best:{ value:maxCleared }, win: maxCleared >= 6, eyebrow:'Recall complete', unit:'POINTS',
        title: maxCleared >= 8 ? 'Photographic.' : maxCleared >= 5 ? 'Strong memory.' : 'Keep training.',
        copy: `Reached level ${maxCleared}.`,
        grid:[ {label:'TOP LEVEL', value:maxCleared}, {label:'SCORE', value:score}, {label:'BEST LEVEL', value:Math.max(maxCleared, S().best.recall||0), pbKey:true} ],
        primaryLabel:'Try again', primary:()=> AX.launchGame('recall')
      });
    }
  }
});

/* ============================================================
   4 · MAKE TARGET - build an expression to the target, 90s
   ============================================================ */
reg({
  id:'target', order:4, name:'Make Target', kicker:'MAKE TARGET', sub:'Build the number',
  tagline:'Build the number', accent:'#A33B00', bestLabel:'Top score', icon:ICON.target,
  start(api){
    const DURATION = 90;
    let score=0, solved=0, skipped=0, ended=false, puzzleStart=0, ctl=null;

    const diff = () => { const lvl = Math.floor(solved/3); return lvl < 2 ? 'easy' : lvl < 4 ? 'medium' : 'hard'; };
    function loadPuzzle(){
      const p = api.target.generate(api.rng, diff());
      puzzleStart = performance.now();
      api.setSub(`Solved ${solved}`);
      ctl = api.buildTargetUI(api.stage, p, {
        showGive:true,
        onSolve:()=>{
          if(ended) return;
          const dt = (performance.now()-puzzleStart)/1000, bonus = Math.max(20, Math.round(80 - dt*3));
          score += bonus; solved++; api.flash(); api.tone('combo');
          ctl.lock(); ctl.setFeedback(`Solved   +${bonus}`, 'good');
          api.timeout(()=>{ if(!ended) loadPuzzle(); }, 700);
        },
        onGiveUp:(sol)=>{
          if(ended) return; skipped++; api.tone('wrong');
          ctl.lock(); ctl.setFeedback(`One way: ${sol}`, 'bad');
          api.timeout(()=>{ if(!ended) loadPuzzle(); }, 1600);
        }
      });
    }

    loadPuzzle();
    const t0 = performance.now(); api.setBar(1);
    api.interval(()=>{
      const left = Math.max(0, DURATION - (performance.now()-t0)/1000);
      api.setStat(left.toFixed(0) + 's', left <= 15); api.setBar(left/DURATION);
      if(left <= 0) end();
    }, 200);

    function end(){
      if(ended) return; ended = true;
      api.finish({
        score, best:{ value:score }, win: solved > 0, eyebrow:'Make Target complete', unit:'POINTS',
        title: solved >= 6 ? 'Number wizard.' : solved >= 3 ? 'Sharp building.' : 'Good effort.',
        copy: `${solved} targets built.`,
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
  id:'overunder', order:5, name:'Over / Under', kicker:'OVER / UNDER', sub:'Read the value',
  tagline:'Higher or lower?', accent:'#0B7A3B', bestLabel:'Top run', icon:ICON.overunder,
  start(api){
    let streak=0, best=0, lives=3, ended=false, leftVal=null, rightExpr='', rightVal=0;

    const wrap = api.el('div',{class:'ou'});
    const streakEl = api.el('div',{class:'ou-streak'}, [document.createTextNode('Run '), api.el('b',{class:'tnum'}, '0')]);
    const livesEl = api.el('div',{class:'lives'}, [api.el('i'), api.el('i'), api.el('i')]);
    const cards = api.el('div',{class:'ou-cards'});
    const mkBtn = (kind, label, arrow)=>{
      const b = api.el('button',{}, [api.el('span',{class:'ar'}, arrow), document.createTextNode(label)]);
      b.addEventListener('click', ()=> guess(kind)); return b;
    };
    const controls = api.el('div',{class:'ou-controls'}, [ mkBtn('over','Over','▲'), mkBtn('under','Under','▼') ]);
    wrap.append(streakEl, livesEl, cards, controls);
    api.stage.appendChild(wrap); api.hideBar();
    const bEl = streakEl.querySelector('b');

    const setLives = () => [...livesEl.children].forEach((d,i)=> d.classList.toggle('gone', i >= lives));
    const setButtons = (dis) => controls.querySelectorAll('button').forEach(b => b.disabled = dis);
    const lvl = () => Math.min(6, Math.floor(streak/3));
    function render(){
      cards.innerHTML = '';
      cards.append(
        api.el('div',{class:'ou-card'}, [ api.el('div',{class:'tag'}, 'Now'), api.el('div',{class:'v tnum'}, String(leftVal)) ]),
        api.el('div',{class:'ou-vs'}, 'VS'),
        api.el('div',{class:'ou-card q'}, [ api.el('div',{class:'tag'}, 'Next'), api.el('div',{class:'v tnum'}, rightExpr) ])
      );
    }
    function nextRight(){ let c; do{ c = genCompare(api.rng, lvl()); }while(c.value === leftVal); rightExpr = c.expr; rightVal = c.value; }
    function guess(kind){
      if(ended) return; setButtons(true);
      const ok = (kind === 'over') === (rightVal > leftVal);
      const rcard = cards.querySelectorAll('.ou-card')[1];
      rcard.querySelector('.v').textContent = rightVal;
      rcard.classList.add(ok ? 'reveal-ok' : 'reveal-no');
      if(ok){
        streak++; best = Math.max(best, streak); bEl.textContent = streak;
        api.tone(streak > 2 ? 'combo' : 'correct'); if(streak % 5 === 0) api.flash();
        api.timeout(()=>{ if(ended) return; leftVal = rightVal; nextRight(); render(); setButtons(false); }, 650);
      } else {
        lives--; setLives(); api.tone('wrong');
        if(lives <= 0) api.timeout(end, 850);
        else api.timeout(()=>{ if(ended) return; leftVal = rightVal; nextRight(); render(); setButtons(false); }, 900);
      }
    }

    setLives();
    leftVal = genCompare(api.rng, 0).value; nextRight(); render();
    api.interval(()=> api.setStat('run ' + streak), 200);

    function end(){
      if(ended) return; ended = true;
      api.finish({
        score: best*10, best:{ value:best }, win: best >= 5, eyebrow:'Over / Under complete', unit:'POINTS',
        title: best >= 12 ? 'Unshakable read.' : best >= 6 ? 'Good instincts.' : 'Keep reading.',
        copy: `Best run of ${best}.`,
        grid:[ {label:'BEST RUN', value:best}, {label:'POINTS', value:best*10}, {label:'TOP RUN', value:Math.max(best, S().best.overunder||0), pbKey:true} ],
        primaryLabel:'Play again', primary:()=> AX.launchGame('overunder')
      });
    }
  }
});

/* ---------- start the app once games are registered ---------- */
AX.boot();

})();
