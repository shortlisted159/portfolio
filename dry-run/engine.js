// The rules, as code that runs before any money moves. It can say yes or it can ask. It can never say no: that stays with a person.
(function(g){
const REASONS={late:'came late',damaged:'came damaged',wrong:'was the wrong item',missing:'never arrived',mind:'is not wanted anymore'};
const CHECKS={
 refunded:{say:'it was not refunded already',stop:r=>r.f.refunded&&`Already refunded on ${r.f.refunded}.`,miss:'Paid twice for the same order'},
 disputed:{say:'the customer has not gone to their bank',stop:r=>r.f.disputed&&`A bank dispute is open since ${r.f.disputed}.`,miss:'Paid while the bank was taking the money back too'},
 repeat:{say:'it is not their third claim this month',stop:(r,x)=>x.claims>=3&&`This is claim number ${x.claims} from them this month.`,miss:'Kept paying the same person'},
 courier:{say:'the courier’s dates agree',stop:r=>(r.why==='late'&&r.f.arrived!=null&&r.f.arrived<=r.f.promised&&`The courier shows it on ${r.f.arrived} Nov, promised for ${r.f.promised} Nov.`)||(r.why==='missing'&&r.f.arrived!=null&&`The courier shows it delivered on ${r.f.arrived} Nov.`),miss:'Believed a date the courier could have corrected'}};
const rs=n=>'₹'+Number(n).toLocaleString('en-IN');
function run(rules,reqs){const spent={},claims={};
 return reqs.map(r=>{claims[r.who]=(claims[r.who]||0)+1;const x={claims:claims[r.who]};let by=null,why='';const stop=(b,w)=>{if(!by){by=b;why=w}};
  if(r.ask>r.paid)stop('paid',`It asks for ${rs(r.ask)} on an order of ${rs(r.paid)}. No refund can be bigger than the payment.`);
  if(!rules.reasons.includes(r.why))stop('reason','You did not give it this kind of request.');
  for(const k of rules.checks){const w=CHECKS[k].stop(r,x);if(w)stop(k,w)}
  if(r.ask>rules.limit)stop('limit',`Above your ${rs(rules.limit)} limit.`);
  if(rules.cap&&(spent[r.day]||0)+r.ask>rules.cap)stop('cap',`It would pass your ${rs(rules.cap)} for the day.`);
  if(!by)spent[r.day]=(spent[r.day]||0)+r.ask;
  return{r,paid:!by,by,why:by?why:'Every check passed and it was inside your limits.',bad:!by&&!r.good}})}
function sum(out){const s={n:out.length,paid:0,money:0,ask:0,bad:0,badMoney:0,day:{}};
 for(const o of out){if(o.paid){s.paid++;s.money+=o.r.ask;s.day[o.r.day]=(s.day[o.r.day]||0)+o.r.ask;if(o.bad){s.bad++;s.badMoney+=o.r.ask}}else s.ask++}
 s.top=Math.max(0,...Object.values(s.day));return s}
// Which missing check would have caught each wrong payment.
function misses(rules,reqs,out){const all=run({...rules,checks:Object.keys(CHECKS)},reqs),m={};
 out.forEach((o,i)=>{if(!o.bad)return;const k=all[i].by&&CHECKS[all[i].by]?all[i].by:o.r.why==='mind'?'mind':'look';(m[k]=m[k]||[]).push(o)});return m}
g.DR={REASONS,CHECKS,run,sum,misses,rs};
})(typeof window==='undefined'?globalThis:window);
