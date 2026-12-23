const E=require('./engine.js');const ok=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}};
// parity
for(const K of[24000,25000,26000]){const c=E.price('C',K,25000,.14,.02),p=E.price('P',K,25000,.14,.02);ok(Math.abs(c-p-(25000-K))<.05,'parity '+K+' '+(c-p));}
const L=(k,K,side,entry,lots=1)=>({k,K,side,lots,entry});
let s=E.shape([L('C',25000,1,150),L('C',25200,-1,70)]);ok(Math.abs(s.max-120*65)<1&&Math.abs(s.min+80*65)<1&&s.be.length==1&&Math.abs(s.be[0]-25080)<.01&&!s.open,'bull '+JSON.stringify(s));
s=E.shape([L('C',25000,-1,150),L('P',25000,-1,140)]);ok(s.open&&s.min===-Infinity&&Math.abs(s.max-290*65)<1&&s.be.length==2,'sstr'+JSON.stringify(s));
s=E.shape([L('P',24700,1,20),L('P',24900,-1,60),L('C',25100,-1,60),L('C',25300,1,20)]);ok(!s.open&&Math.abs(s.max-80*65)<1&&Math.abs(s.min+120*65)<1&&s.be.length==2,'ic'+JSON.stringify(s));
s=E.shape([L('P',25000,-1,100)]);ok(s.open&&s.openDown,'short put');s=E.shape([L('F',0,1,25000),L('P',24800,1,60)]);ok(!s.open&&Math.abs(s.min+260*65)<1&&s.max===Infinity&&Math.abs(s.be[0]-25060)<.01,'protect'+JSON.stringify(s));
// fairness: buy ATM straddle at mid, hold to expiry, many weeks
let a=0,n=6000,sd=0,atm=0;for(let k=0;k<n;k++){const w=E.week({rv:14,iv:14},'f'+k),K=Math.round(w.S[0]/50)*50,c=E.price('C',K,w.S[0],.14,E.T(0))+E.price('P',K,w.S[0],.14,E.T(0));const e=Math.abs(w.S[E.STEPS]-K);a+=e-c;sd+=Math.log(w.S[E.STEPS]/w.S[0])**2;atm+=c}
console.log('fair straddle avg profit',(a/n).toFixed(1),'of cost',(atm/n).toFixed(0),'| week sd %',(Math.sqrt(sd/n)*100).toFixed(2),'expected',(14/Math.sqrt(52*252/260)).toFixed(2));
const w=E.week({rv:20,iv:15},'z'),legs=[L('C',25000,1,150),L('P',24800,-1,90)];let t=0;for(let i=0;i<E.STEPS;i++){const q=E.split(legs,{S:w.S[i],iv:w.iv[i],i},{S:w.S[i+1],iv:w.iv[i+1],i:i+1});t+=q.move+q.fear+q.time}
ok(Math.abs(t-(E.valueAt(legs,w.S[125],w.iv[125],125)-E.valueAt(legs,w.S[0],w.iv[0],0)))<.01,'split sum');
const S=25000,iv=.13;const ex=E.price('C',25000,S,iv,E.T(0));console.log('ATM call',ex.toFixed(1),'ATM last hour',E.price('C',25000,S,iv,E.T(121)).toFixed(1),'theta/day',E.greeks('C',25000,S,iv,E.T(0)).theta.toFixed(1));
console.log('margins short straddle',Math.round(E.margin([L('C',25000,-1,ex),L('P',25000,-1,ex)],S,iv,0)),'condor',Math.round(E.margin([L('P',24700,1,20),L('P',24900,-1,60),L('C',25100,-1,60),L('C',25300,1,20)],S,iv,0)),'long',E.margin([L('C',25000,1,ex)],S,iv,0));
console.log('chance long call',E.chance([L('C',25000,1,ex)],S,iv,0).toFixed(2));
console.log('one week',w.S.filter((_,i)=>i%25==0),w.iv.filter((_,i)=>i%25==0).map(x=>+(x*100).toFixed(1)));

if(!process.exitCode)console.log('all checks passed');
