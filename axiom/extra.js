/* AXIOM extras: a rematch with the sums you missed, a duel link, and the keyboard. Loaded before games.js. */
(function(){
'use strict';
const $ = s => document.querySelector(s), OPS = { '-':'−', '*':'×', 'x':'×', '/':'÷' };

/* ---------- sums you got wrong come back until you get them right twice ---------- */
AX.miss = cur => { const m = AX.state.miss = AX.state.miss || {}; m[cur.display] = { a: cur.answer, need: 2 }; const k = Object.keys(m); if(k.length > 60) delete m[k[0]]; AX.save(); };
AX.registerGame({
  id:'rematch', order:0, name:'Rematch', sub:'No clock', tagline:'The sums you got wrong', accent:'#C4221B', note:()=>{ const n = Object.keys(AX.state.miss || {}).length; return n ? n + ' waiting for you' : 'Sums you miss go here'; },
  icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 1 2.5 5.8"/><path d="M4 19v-5h5"/></svg>',
  start(api){
    const M = AX.state.miss || {}; let keys = api.shuffle(api.rng, Object.keys(M)).slice(0,15), right = 0, wrong = 0, input = '', cur = null, over = false;
    api.hideBar();
    if(!keys.length){ const go = api.el('button',{class:'primary-button'}, 'Play Lightning'); go.onclick = () => AX.play('lightning'); api.stage.append(api.el('div',{class:'puzzle'}, [api.el('div',{class:'puzzle-prompt small'}, 'Nothing to fix yet.'), api.el('p',{class:'puzzle-instruction'}, 'Play Lightning. Any sum you miss waits for you here until you get it right twice.'), go])); return; }
    const prob = api.el('div',{class:'lt-problem tnum'}), box = api.el('div',{class:'lt-input tnum'}), note = api.el('div',{class:'feedback'}), pad = api.el('div',{class:'keypad'}), root = api.el('div',{class:'lt'}, [api.el('div',{class:'lt-stage'}, [prob, box, note]), pad]);
    api.stage.append(root);
    ['1','2','3','4','5','6','7','8','9','show','0','del'].forEach(k => { const b = api.el('button',{class: k === 'del' ? 'del' : k === 'show' ? 'act' : ''}, k === 'del' ? '⌫' : k === 'show' ? 'Show' : k); api.tap(b, () => press(k)); pad.append(b); });
    const draw = () => { box.textContent = input || ' '; }, stat = () => api.setStat(keys.length + ' left');
    function next(){ if(!keys.length) return end(); cur = keys[0]; prob.textContent = cur; input = ''; draw(); stat(); }
    function miss(){ wrong++; M[cur].need = 2; note.textContent = cur + ' = ' + M[cur].a; note.className = 'feedback bad'; api.tone('wrong'); keys.push(keys.shift()); AX.save(); api.timeout(() => { note.textContent = ''; next(); }, 1600); cur = null; }
    function press(k){
      if(over || !cur) return; if(k === 'del'){ input = input.slice(0,-1); return draw(); } if(k === 'show') return miss();
      if(!M[cur]) return next(); input += k; draw(); const a = String(M[cur].a); if(input.length < a.length) return; if(input !== a) return miss();
      right++; api.tone('correct'); note.textContent = ''; keys.shift(); if(--M[cur].need <= 0) delete M[cur]; else keys.push(cur); AX.save(); next();
    }
    function end(){ over = true; api.finish({ score:right, answers:right + wrong, correct:right, win:true, unit:'RIGHT', eyebrow:'Rematch complete', title:'All settled.', copy:'Those are now right twice each.', grid:[{label:'RIGHT', value:right},{label:'STILL SHAKY', value:wrong}], primaryLabel:'Back to Lightning', primary:() => AX.launchGame('lightning') }); }
    next();
  }
});

/* ---------- duel: a link that carries the same sums and your score ---------- */
AX.send = async (text, url) => {
  const b = $('#resultShare');
  if(navigator.share && matchMedia('(pointer: coarse)').matches){ try{ await navigator.share({ text, url }); return; }catch(e){ if(e.name === 'AbortError') return; } }
  try{ await navigator.clipboard.writeText(text + '\n' + url); b.textContent = 'Copied. Paste it to them.'; }catch(e){ prompt('Copy this', text + ' ' + url); }
};
AX.challenge = (seed, score) => AX.send(`I got ${score} in 60 seconds. Same sums for you.`, location.origin + location.pathname + '?duel=' + seed + '&score=' + score);
AX.extras = () => {
  const q = new URLSearchParams(location.search), seed = (q.get('duel') || '').replace(/[^a-z0-9]/gi,'').slice(0,12), beat = Math.min(99999, Math.max(0, parseInt(q.get('score'),10) || 0)), box = $('#duel');
  if(seed){ box.hidden = false; $('#duelText').textContent = `Someone scored ${beat}. You get the same sums and the same 60 seconds.`; $('#duelGo').onclick = () => AX.launchGame('lightning', { seed, beat }); }
};

/* ---------- keyboard ---------- */
document.addEventListener('keydown', e => {
  if(e.metaKey || e.ctrlKey || e.altKey || !$('#gameView').classList.contains('active')) return;
  const hit = b => { if(b && !b.disabled){ e.preventDefault(); b.click(); return true; } }, by = (sel, t) => [...document.querySelectorAll('#stage ' + sel)].find(b => b.textContent.trim() === t && !b.classList.contains('used'));
  if(e.key === 'Escape') return hit($('#exitGame')); if(e.key === 'Backspace') return hit($('#stage .del')); const ou = document.querySelectorAll('.ou-controls button');
  if(ou.length && e.key === 'ArrowUp') return hit(ou[0]); if(ou.length && e.key === 'ArrowDown') return hit(ou[1]);
  if(/^[0-9]$/.test(e.key)) return hit(by('.keypad button', e.key)) || hit(by('.tg-num', e.key)) || ($('#stage .answers') && hit($('#stage .answers').children[+e.key - 1]));
  if('+-*x/()'.includes(e.key)) hit(by('.tg-ops button', OPS[e.key] || e.key));
});
})();
