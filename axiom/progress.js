/* AXIOM progress: points, calculators you unlock, three goals a day, and the seven-day strip. Loaded after app.js. */
(function(){
'use strict';
const $ = s => document.querySelector(s), S = () => AX.state, el = AX.el;
/* name, body, light edge, dark edge, foot, mat, text on the body */
const SKINS = [
 ['Office blue','#8FB4CB','#B4D0E0','#6C93AC','#54788F','#1E5B4B','#16303F'],
 ['Tangerine','#EE9A4D','#F8BE86','#C87429','#9C5514','#31506B','#3A1C04'],
 ['Mint','#8CCBA9','#B5E2C9','#63A683','#47826400','#5A3A52','#0F3322'],
 ['Bubblegum','#EFA3BC','#F9C9D8','#CF7694','#A95371','#2B4A6E','#4A1027'],
 ['Butter','#EBCB62','#F7E199','#C6A232','#97791B','#4C3B66','#3B2D02'],
 ['Lilac','#B7A5DC','#D6CAEF','#8F7BBC','#6D5A99','#2F5D50','#2A1B4B'],
 ['Brick','#D27760','#E7A08D','#A9523D','#7F3726','#1F4F59','#330D04'],
 ['Pistachio','#B9C46C','#D7DF9B','#929D45','#6C762A','#5B2F3B','#2A3003'],
 ['Graphite','#59636C','#7C8791','#3D464E','#262D33','#8A4B2A','#F4F6F7'],
 ['Solid gold','#D9AE3C','#FBE08C','#A67D17','#74550A','#1B2A49','#2E2200']];
const cost = n => 60 + n*45; // points needed to go from calculator n to n+1
function level(points){ let n = 0, left = points || 0; while(n < SKINS.length-1 && left >= cost(n)){ left -= cost(n); n++; } return { n, left, need: n < SKINS.length-1 ? cost(n) : 0 }; }
AX.level = level;
function wear(i){ const s = SKINS[i] || SKINS[0], r = document.documentElement.style; ['--body','--body-l','--body-d','--foot','--mat','--print'].forEach((k,j) => r.setProperty(k, s[j+1].slice(0,7))); const m = $('meta[name=theme-color]'); if(m) m.content = s[1]; }
AX.wear = () => wear(Math.min(S().skin || 0, level(S().points).n));

const SCALE = { lightning:.12, rush:.25, recall:.3, target:.3, overunder:.6, teasers:.07, daily:.2, rematch:4 };

/* ---------- three goals a day, set close to what you can already do ---------- */
const near = (id, base, top) => Math.min(top, Math.max(base, Math.round((S().marks?.[id] || 0) * .8)));
const POOL = {
  solved: ['lightning', () => near('solved',10,45), n => `Solve ${n} sums in one Lightning run`],
  combo:  ['lightning', () => near('combo',6,30), n => `Get ${n} right in a row in Lightning`],
  boards: ['rush', () => near('boards',4,12), n => `Clear ${n} boards in Number Rush`],
  level:  ['recall', () => near('level',5,14), n => `Remember ${n} numbers in Recall`],
  built:  ['target', () => near('built',2,10), n => `Build ${n} targets in Make Target`],
  run:    ['overunder', () => near('run',5,25), n => `Get a run of ${n} in Over / Under`],
  teased: ['teasers', () => near('teased',6,10), n => `Solve ${n} of 10 Brain Teasers`]
};
function goals(){
  const st = S(), k = AX.today();
  if(!st.goals || st.goals.day !== k){
    const r = AX.mulberry32(AX.hash('goals-' + k)), pick = []; for(const g of AX.shuffle(r, Object.keys(POOL))){ if(!pick.some(p => POOL[p.k][0] === POOL[g][0])) pick.push({ k:g, n:POOL[g][1](), done:false }); if(pick.length === 3) break; }
    st.goals = { day:k, list:pick }; AX.save();
  }
  return st.goals.list;
}
/* called at the end of every game. Returns what changed, for the result screen */
AX.earn = (id, score, reached = {}) => {
  const st = S(), before = level(st.points), hit = [];
  let pts = Math.max(score > 0 ? 1 : 0, Math.round((score || 0) * (SCALE[id] || .1)));
  goals().forEach(g => { if(!g.done && POOL[g.k][0] === id && (reached[g.k] || 0) >= g.n){ g.done = true; pts += 40; hit.push(POOL[g.k][2](g.n)); } });
  st.marks = st.marks || {}; Object.keys(reached).forEach(k => st.marks[k] = Math.max(st.marks[k] || 0, reached[k]));
  st.points = (st.points || 0) + pts; const after = level(st.points), up = after.n > before.n;
  if(up){ st.skin = after.n; AX.wear(); } AX.save();
  return { pts, hit, up, after };
};
AX.showEarned = e => {
  const box = $('#earned'); if(!box) return; box.innerHTML = ''; if(!e) return;
  if(e.hit.length) box.append(el('p',{class:'hit'}, 'Goal done: ' + e.hit.join('. ') + '.'));
  box.append(el('p',{}, e.up ? `You unlocked the ${SKINS[e.after.n][0]} calculator. You are using it now.` : e.after.need ? `${e.pts} points. ${e.after.need - e.after.left} more for the ${SKINS[e.after.n+1][0]} calculator.` : `${e.pts} points. You have every calculator.`));
  const bar = el('div',{class:'xp'}, [el('i')]); box.append(bar); bar.firstChild.style.width = (e.after.need ? e.after.left / e.after.need * 100 : 100) + '%';
};

AX.homeExtras = () => {
  const st = S(), lv = level(st.points), done = k => (st.daily[k]?.completed || 0) >= 6;
  const w = $('#week'); w.innerHTML = ''; const d = new Date(); d.setHours(12); d.setDate(d.getDate() - 6);
  for(let i = 0; i < 7; i++){ const k = d.toLocaleDateString('en-CA'); w.append(el('span',{class:(done(k) ? 'on ' : '') + (i === 6 ? 'now' : ''), 'aria-label': d.toLocaleDateString('en',{weekday:'long'}) + (done(k) ? ', done' : ', not done')}, d.toLocaleDateString('en',{weekday:'narrow'}))); d.setDate(d.getDate() + 1); }
  const g = $('#goals'); g.innerHTML = ''; goals().forEach(x => { const b = el('button',{class: x.done ? 'done' : ''}, [el('i'), el('span',{}, POOL[x.k][2](x.n))]); b.onclick = () => AX.play(POOL[x.k][0]); g.append(b); });
  const s = $('#shelf'); s.innerHTML = ''; SKINS.forEach((k, i) => { const open = i <= lv.n, b = el('button',{class: open ? (i === Math.min(st.skin || 0, lv.n) ? 'on' : '') : 'locked', 'aria-label': k[0] + (open ? '' : ', locked'), title: k[0]}, [el('i'), el('b'), el('b'), el('b'), el('b'), el('b'), el('b')]); b.style.setProperty('--b', k[1]); b.style.setProperty('--f', k[4].slice(0,7)); b.disabled = !open; b.onclick = () => { st.skin = i; AX.save(); AX.wear(); AX.homeExtras(); AX.tone('tick'); }; s.append(b); });
  $('#shelfText').textContent = lv.need ? `${lv.need - lv.left} points to the ${SKINS[lv.n+1][0]} one` : 'You have them all';
};
AX.wear();
})();
