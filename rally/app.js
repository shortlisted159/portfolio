
/* Rally. The pose model is fetched only when a session starts, so the drills can be read with no connection. */

/* ---------- measurement engine (unchanged, validated) ---------- */
const L={NOSE:0,LSH:11,RSH:12,LEL:13,REL:14,LWR:15,RWR:16,LHIP:23,RHIP:24,
         LKN:25,RKN:26,LAN:27,RAN:28,LHEEL:29,RHEEL:30,LFT:31,RFT:32};
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const dst=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function ang(a,b,c){const u={x:a.x-b.x,y:a.y-b.y},v={x:c.x-b.x,y:c.y-b.y};
  const d=(u.x*v.x+u.y*v.y)/((Math.hypot(u.x,u.y)*Math.hypot(v.x,v.y))||1e-6);
  return Math.acos(Math.max(-1,Math.min(1,d)))*180/Math.PI}
function feats(lm,hand,ar){
  const X=i=>lm[i].x*ar, Y=i=>lm[i].y, P=i=>({x:X(i),y:Y(i)});
  const shC=mid(P(L.LSH),P(L.RSH)), hipC=mid(P(L.LHIP),P(L.RHIP));
  const torso=dst(shC,hipC)||1e-6;
  const anC=mid(P(L.LAN),P(L.RAN));
  const face=Math.sign((X(L.LFT)+X(L.RFT))/2-(X(L.LHEEL)+X(L.RHEEL))/2)||1;
  const SH=hand==="R"?L.RSH:L.LSH, EL=hand==="R"?L.REL:L.LEL, WR=hand==="R"?L.RWR:L.LWR;
  const BK=hand==="R"?L.RAN:L.LAN, FR=hand==="R"?L.LAN:L.RAN;
  return {
    torso, face,
    stance:Math.abs(X(L.LAN)-X(L.RAN))/torso,
    stagger:(X(FR)-X(BK))*face/torso,
    kneeF:ang(P(hand==="R"?L.LHIP:L.RHIP),P(hand==="R"?L.LKN:L.RKN),P(FR)),
    kneeB:ang(P(hand==="R"?L.RHIP:L.LHIP),P(hand==="R"?L.RKN:L.LKN),P(BK)),
    weight:(hipC.x-anC.x)*face/torso,
    lean:(shC.x-hipC.x)*face/torso,
    shRot:Math.abs(X(L.LSH)-X(L.RSH))/torso,
    hipRot:Math.abs(X(L.LHIP)-X(L.RHIP))/torso,
    elbow:ang(P(SH),P(EL),P(WR)),
    shFlex:ang(P(EL),P(SH),hipC),
    hand_y:(hipC.y-Y(WR))/torso,
    hand_x:(X(WR)-hipC.x)*face/torso,
    free_y:(hipC.y-Y(hand==="R"?L.LWR:L.RWR))/torso,
    legTorso:(anC.y-hipC.y)/torso,
    vis:[L.LAN,L.RAN,L.NOSE,L.LSH,L.RSH,L.LHIP,L.RHIP].reduce((a,i)=>a+(lm[i].visibility??0),0)/7,
  };
}

const C=(k,lo,hi,hint,m)=>({k,lo,hi,hint,m:!!m});

/* Frequency = share of 1,456 annotated professional shots. */
const DRILLS={
  fh_drive:{ label:"Forehand drive", grp:"s", n:582, ntxt:"the counter-hit, your first stroke",
    cam:{side:true, ht:"hip", d:"2.5 m"},
    view:"Phone on your playing side at hip height, about 2.5 m away. You'll be side-on to it.",
    hasM:true,
    steps:[
      {t:"Ready",c:"Feet wider than your shoulders, knees bent, bat up in front of your navel.",
       checks:[C("stance",1.00,1.75,"Jump your feet apart, wider than feels natural"),
               C("kneeB",132,158,"Bend your knees, don't bow forward"),
               C("weight",.04,.24,"Rock forward onto the balls of your feet"),
               C("shFlex",11,39,"Let the arm hang a little forward of your body",1),
               C("elbow",101,129,"Bring the bat up, elbow about half bent",1)]},
      {t:"Load",c:"Turn hips and shoulders away. The turn is the backswing, don't swing the arm back.",
       checks:[C("shRot",.10,.48,"Turn your shoulders further away"),
               C("weight",-.30,-.06,"Sit onto your back foot"),
               C("shFlex",2,30,"Drop the arm close to your body as you coil",1),
               C("elbow",140,168,"Let the elbow open as you turn",1)]},
      {t:"Contact",c:"Rotate back through. Elbow closes. Meet the ball in front, waist to chest.",
       checks:[C("hipRot",.42,.80,"Drive your hips through"),
               C("weight",.02,.26,"Shift onto the front foot"),
               C("shFlex",30,58,"Swing the arm forward off your body",1),
               C("elbow",121,149,"Close the elbow into the ball",1),
               C("hand_y",.28,.72,"Meet it between waist and chest")]},
      {t:"Finish",c:"Keep going, hand up near your forehead, chest facing where the ball went.",
       checks:[C("shFlex",71,99,"Sweep the arm all the way up",1),
               C("elbow",108,136,"Elbow keeps closing past contact",1),
               C("shRot",.55,1.00,"Rotate your chest all the way through"),
               C("weight",.08,.34,"Everything on the front foot")]}]},

  fh_loop:{ label:"Forehand topspin", grp:"s", n:582, ntxt:"lifting a backspin ball, the big weapon",
    cam:{side:true, ht:"hip", d:"2.5 m"},
    view:"Phone on your playing side at hip height, 2.5 m away. Played low, keep your feet in frame.",
    hasM:true,
    steps:[
      {t:"Ready",c:"Sink lower than a drive. You'll be lifting this ball, not just driving it.",
       checks:[C("kneeB",118,146,"Get lower, deep knees are what pros actually agree on",1),
               C("stance",1.10,1.85,"Wider base to sink into"),
               C("shFlex",15,43,"Arm forward of the body, relaxed",1),
               C("weight",.02,.24,"Balanced, ready to drop")]},
      {t:"Load",c:"Coil away and drop the bat below where the ball will be. Lower than any other stroke.",
       checks:[C("shFlex",0,20,"Let the arm hang almost straight down",1),
               C("hand_y",-.35,.22,"Bat down near your back knee"),
               C("kneeB",112,142,"Sit deep and stay there"),
               C("weight",-.32,-.08,"Load the back leg")]},
      {t:"Contact",c:"Brush up the back of the ball. Think up more than forward, legs first.",
       checks:[C("shFlex",14,42,"Arm stays close, the lift comes from your legs",1),
               C("hipRot",.40,.80,"Hips drive up and through"),
               C("hand_y",.30,.85,"Rising through the ball"),
               C("weight",0,.26,"Transfer up and forward")]},
      {t:"Finish",c:"Finish above your head, higher than a drive. That's the lift you paid for the backspin.",
       checks:[C("shFlex",81,109,"All the way up, higher than the drive",1),
               C("hand_y",1.00,1.80,"Hand above your head"),
               C("shRot",.55,1.00,"Chest all the way round"),
               C("weight",.10,.36,"Finished on the front foot")]}]},

  bh_drive:{ label:"Backhand drive", grp:"s", n:268, ntxt:"the other first stroke, quick and flat",
    cam:{side:false, ht:"hip", d:"2.5 m"},
    view:"Phone directly in front of you at hip height, 2.5 m away. You'll face it square.",
    steps:[
      {t:"Ready",c:"Square on. Feet a little wider than shoulders, bat in front of your stomach.",
       checks:[C("stance",1.00,1.70,"Feet wider"),
               C("shRot",.62,1.00,"Face the camera squarely"),
               C("kneeB",134,160,"Soften your knees"),
               C("hand_y",.10,.55,"Bat at stomach height")]},
      {t:"Load",c:"Draw the forearm in toward your body. The elbow folds. Barely any turn.",
       checks:[C("elbow",70,110,"Fold the forearm right in"),
               C("shRot",.58,1.00,"Stay square, don't turn away"),
               C("weight",-.16,.06,"Keep your weight centred")]},
      {t:"Contact",c:"Extend the forearm through the ball, in front, close to the body.",
       checks:[C("elbow",125,158,"Extend the forearm through"),
               C("hand_x",.40,.95,"Contact further in front"),
               C("hand_y",.30,.75,"Stomach to chest height"),
               C("weight",0,.22,"Small shift forward")]},
      {t:"Finish",c:"Short finish, out and slightly up. Straight back to ready.",
       checks:[C("elbow",140,172,"Full extension, then stop"),
               C("hand_y",.45,1.00,"Finish slightly up"),
               C("stance",1.00,1.70,"Keep the base wide, you're about to move")]}]},

  fh_serve:{ label:"Backspin serve", grp:"s", n:198, ntxt:"a low, heavy serve to open the point",
    cam:{side:true, ht:"hip", d:"2.5 m"},
    view:"Phone on your playing side at hip height, 2.5 m away. Your free arm must stay in frame.",
    partial:true,
    steps:[
      {t:"Stance",c:"Side-on, ball flat on your open free palm, above table height where it can be seen.",
       checks:[C("stance",.95,1.65,"Set a stable, side-on base"),
               C("free_y",.10,.60,"Free hand out and up, palm flat"),
               C("shRot",.10,.50,"Turn side-on")]},
      {t:"Toss",c:"Throw near-vertical, at least 16 cm. Free arm clears away as the bat draws back.",
       checks:[C("free_y",.85,1.90,"Toss arm rises, throw it properly"),
               C("hand_y",.40,1.00,"Bat up and back as the ball rises"),
               C("elbow",70,115,"Load the forearm")]},
      {t:"Contact",c:"Cut down and under the ball. Fast bat, thin contact, spin comes from speed, not force.",
       checks:[C("elbow",120,158,"Whip the forearm through"),
               C("hand_y",-.15,.35,"Contact low, you're cutting under it"),
               C("hand_x",.35,1.00,"In front of your body"),
               C("weight",-.05,.22,"Small transfer forward")]},
      {t:"Recover",c:"Finish small and get straight back to ready, a return is coming.",
       checks:[C("stance",1.05,1.80,"Reset into a ready base"),
               C("hand_y",.05,.60,"Bat back up in front"),
               C("kneeB",128,158,"Knees bent, ready")]}]},

  bh_push:{ label:"Backhand push", grp:"s", n:194, ntxt:"a slow, low touch to control the point",
    cam:{side:false, ht:"table", d:"2 m"},
    view:"Phone in front of you, low, table height, about 2 m away.",
    steps:[
      {t:"Ready",c:"Step in close over the table. Square. Bat open in front of your stomach.",
       checks:[C("stance",.90,1.55,"In close, feet apart"),
               C("weight",.08,.32,"Lean in over the table"),
               C("shRot",.58,1.00,"Stay square"),
               C("kneeB",128,156,"Bend to get low, don't stoop")]},
      {t:"Load",c:"Lift the bat a few inches, up and back. The elbow folds. That's the whole backswing.",
       checks:[C("elbow",78,118,"Fold the forearm slightly"),
               C("hand_y",.35,.85,"Lift the bat a little"),
               C("shRot",.58,1.00,"Body still, this is a touch shot")]},
      {t:"Contact",c:"Cut down and forward through the bottom of the ball. Elbow extends.",
       checks:[C("elbow",128,162,"Extend forward through it"),
               C("hand_y",.02,.45,"Coming down below where you started"),
               C("hand_x",.40,.95,"Reach out in front"),
               C("weight",.06,.30,"Weight in, over the ball")]},
      {t:"Recover",c:"Stop short. Straight back off the table into ready.",
       checks:[C("hand_y",.05,.55,"Bat back up in front"),
               C("stance",1.00,1.70,"Reset the base"),
               C("weight",.02,.24,"Back onto balanced feet")]}]},

  bh_block:{ label:"Backhand block", grp:"s", n:132, ntxt:"absorbing pace, no swing",
    cam:{side:false, ht:"hip", d:"2 m"},
    view:"Phone in front of you at hip height, 2 m away.",
    steps:[
      {t:"Ready",c:"Square, close in, bat already out in front. A block has no backswing, you absorb, not hit.",
       checks:[C("stance",1.00,1.70,"Wide, stable, close in"),
               C("hand_x",.30,.85,"Bat already in front, no time to prepare"),
               C("shRot",.62,1.00,"Square to the incoming ball"),
               C("kneeB",132,158,"Bent and still")]},
      {t:"Meet",c:"Angle the bat slightly over the ball and meet it right after the bounce. Hold the shape, don't swing.",
       checks:[C("hand_x",.45,1.00,"Meet it early, out in front"),
               C("hand_y",.20,.65,"Bat between waist and chest"),
               C("elbow",95,135,"Elbow soft, you're absorbing pace"),
               C("weight",.02,.24,"Stay balanced, don't lunge")]},
      {t:"Absorb",c:"A tiny push forward, nothing more. If your hand travels far you've turned a block into a bad drive.",
       checks:[C("hand_x",.50,1.10,"Barely moved, that's right"),
               C("elbow",100,142,"Almost no change, a block is a held shape"),
               C("shRot",.60,1.00,"Still square")]},
      {t:"Ready again",c:"You never left ready. Prove it.",
       checks:[C("stance",1.00,1.70,"Base never moved"),
               C("weight",.02,.26,"Centred"),
               C("kneeB",130,158,"Still bent")]}]},

  fh_push:{ label:"Forehand push", grp:"s", n:85, ntxt:"the forehand version of the push",
    cam:{side:true, ht:"table", d:"2 m"},
    view:"Phone on your playing side, low, table height, about 2 m away.",
    steps:[
      {t:"Ready",c:"Step in close, over where the table would be. Bat open, tip slightly down.",
       checks:[C("stance",.90,1.60,"Feet apart, reaching in"),
               C("weight",.08,.32,"Lean in over the table"),
               C("kneeB",130,158,"Bend to get low, don't stoop")]},
      {t:"Load",c:"Lift the bat a few inches. Small. Nothing else moves.",
       checks:[C("hand_y",.35,.85,"Lift the bat a little higher"),
               C("shRot",.14,.55,"Barely any turn, touch shot"),
               C("elbow",85,125,"Fold the forearm slightly")]},
      {t:"Contact",c:"Cut down and forward through the bottom of the ball. Elbow extends.",
       checks:[C("elbow",125,160,"Extend forward through it"),
               C("hand_y",.02,.45,"Coming down below where you started"),
               C("hand_x",.55,1.10,"Reach out in front"),
               C("weight",.06,.30,"Weight in, over the ball")]},
      {t:"Recover",c:"Stop short. Straight back off the table into ready.",
       checks:[C("hand_y",.05,.55,"Bat back up in front"),
               C("stance",1.00,1.70,"Reset the base"),
               C("weight",.02,.24,"Back onto balanced feet")]}]},

  bh_flick:{ label:"Backhand flick", grp:"s", n:62, ntxt:"attacking a short ball over the table",
    cam:{side:false, ht:"table", d:"2 m"},
    view:"Phone in front of you, low, table height, 2 m away.",
    steps:[
      {t:"Step in",c:"Right foot in under the table. Get your body over the ball, a flick is played from close, never reached for.",
       checks:[C("weight",.12,.40,"Get in over the ball"),
               C("kneeB",118,150,"Bend in, low"),
               C("hand_x",.20,.75,"Bat in over the table")]},
      {t:"Load",c:"Elbow up and forward, forearm folded under the ball. Small and coiled.",
       checks:[C("elbow",62,102,"Fold the forearm right in"),
               C("hand_y",-.10,.38,"Bat under the height of the ball"),
               C("shRot",.55,1.00,"Square, elbow leading")]},
      {t:"Snap",c:"Forearm snaps out and up through the back of the ball. Fast and short.",
       checks:[C("elbow",125,165,"Snap the forearm out"),
               C("hand_y",.35,.90,"Up through the back of the ball"),
               C("hand_x",.45,1.05,"Out in front")]},
      {t:"Out",c:"Short finish, foot back out, reset. You're close to the table with no time.",
       checks:[C("stance",1.00,1.75,"Foot back out, base reset"),
               C("weight",.02,.26,"Weight back to centred"),
               C("kneeB",128,158,"Back to ready height")]}]},

  footwork:{ label:"Ready & recover", grp:"f", n:0, ntxt:"the position between every shot",
    cam:{side:false, ht:"hip", d:"3 m"},
    view:"Phone in front of you at hip height, 3 m away, both feet must stay in frame.",
    steps:[
      {t:"Ready base",c:"Feet wider than shoulders, knees bent, weight forward. You return here after every single ball.",
       checks:[C("stance",1.10,1.85,"Wider, wider than feels natural"),
               C("kneeB",128,155,"Bend more"),
               C("kneeF",128,155,"Both knees"),
               C("weight",.06,.28,"Onto the balls of your feet"),
               C("lean",.02,.26,"Chest slightly over your toes")]},
      {t:"Load right",c:"Push across onto your right foot without standing up.",
       checks:[C("weight",-.32,-.06,"Sit onto the right side"),
               C("kneeB",125,152,"Don't stand up as you shift"),
               C("stance",1.10,1.85,"Base stays wide")]},
      {t:"Load left",c:"Now across to the left. Same height the whole way, your head shouldn't bob.",
       checks:[C("weight",.08,.34,"All the way across"),
               C("kneeF",125,152,"Stay down"),
               C("stance",1.10,1.85,"Base stays wide")]},
      {t:"Recover",c:"Back to the ready base. Centred, bent, ready to go again.",
       checks:[C("stance",1.10,1.85,"Reset wide"),
               C("weight",.04,.26,"Centred and forward"),
               C("kneeB",128,155,"Still bent")]}]},

  fw_side:{ label:"Side to side", grp:"f", n:0, ntxt:"two-step movement, the base of everything",
    cam:{side:false, ht:"hip", d:"3.5 m"},
    view:"Phone in front of you, 3.5 m back. Both feet in frame at your widest step.",
    steps:[
      {t:"Centre",c:"Ready base in the middle. Two-step footwork: trailing foot moves first, leading foot follows.",
       checks:[C("stance",1.10,1.85,"Wide base"),
               C("kneeB",128,155,"Bent"),
               C("weight",.04,.28,"Forward on the balls of your feet")]},
      {t:"Step wide right",c:"Push off the left, move right. Land in the same wide base, not a lunge.",
       checks:[C("stance",1.15,2.00,"Land wide, not stretched"),
               C("kneeB",120,152,"Land bent, absorb it"),
               C("lean",-.10,.24,"Stay upright, don't fall sideways")]},
      {t:"Back to centre",c:"Push back off the right foot. Same height. Head level.",
       checks:[C("stance",1.10,1.85,"Reset to base width"),
               C("weight",.02,.28,"Centred"),
               C("kneeB",126,155,"Never stood up")]},
      {t:"Step wide left",c:"Other way. If your head bobs between steps, you're pushing with your back, not your legs.",
       checks:[C("stance",1.15,2.00,"Land wide"),
               C("kneeF",120,152,"Land bent"),
               C("lean",-.10,.24,"Upright")]}]},

  fw_inout:{ label:"In & out", grp:"f", n:0, ntxt:"for every short ball, the step everyone skips",
    cam:{side:true, ht:"hip", d:"3 m"},
    view:"Phone on your side, 3 m back, hip height.",
    steps:[
      {t:"Back position",c:"Ready base, a step back from the table. This is where you loop from.",
       checks:[C("stance",1.10,1.85,"Wide base"),
               C("weight",.04,.26,"Balanced forward"),
               C("kneeB",126,155,"Bent")]},
      {t:"Step in",c:"Right foot in under the table for the short ball. Body follows the foot, don't reach with the arm.",
       checks:[C("stagger",.25,.90,"Lead with the foot, not the hand"),
               C("weight",.14,.44,"Body goes with the foot"),
               C("kneeF",115,148,"Bend into it, low over the ball")]},
      {t:"Step out",c:"Push back off that front foot. This is the step everyone skips, and why they get jammed.",
       checks:[C("stagger",-.15,.35,"Foot back out, feet level"),
               C("weight",.02,.28,"Weight back to centred"),
               C("stance",1.10,1.85,"Base wide again")]},
      {t:"Ready",c:"Fully recovered, back position, ready to loop.",
       checks:[C("stance",1.10,1.85,"Reset"),
               C("kneeB",128,155,"Still bent"),
               C("weight",.04,.26,"Balanced")]}]},
};

/* ============================================================================
   TARGET FIGURES, drawn from the drill's own numbers.
   Each step's figure is built from the MIDPOINT of that step's check bands,
   through the same limb geometry the camera uses. So the figure is the exact
   centre of the zone you're being held to, nothing invented on top.
   Anthropometric link lengths (torso units): thigh .85, shank .854,
   upper arm .646, forearm .507.
   ============================================================================ */
const B={th:.85, sk:.854, ua:.646, fa:.507, hw:.16, sw:.22, hr:.155};
const R=d=>d*Math.PI/180;

/* two-link IK: joint between A (origin, len l1) and target W (len l2), bend side s */
function ik(A,W,l1,l2,s){
  let dx=W.x-A.x, dy=W.y-A.y, d=Math.hypot(dx,dy);
  const dmax=(l1+l2)*.995, dmin=Math.abs(l1-l2)*1.05;
  if(d>dmax){dx*=dmax/d;dy*=dmax/d;d=dmax} if(d<dmin){const k=dmin/(d||1e-6);dx*=k;dy*=k;d=dmin}
  const a=(l1*l1-l2*l2+d*d)/(2*d), h=Math.sqrt(Math.max(l1*l1-a*a,0));
  const px=A.x+a*dx/d, py=A.y+a*dy/d;
  return {J:{x:px+s*h*(-dy/d), y:py+s*h*(dx/d)}, W:{x:A.x+dx, y:A.y+dy}};
}
const midv=c=>(c.lo+c.hi)/2;
function gv(g,k,dflt){return k in g?g[k]:dflt}

function figureSVG(step, drill, size){
  const g={}; step.checks.forEach(c=>g[c.k]=midv(c));
  const side=drill.cam.side;
  const P=[], line=(a,b,w,o)=>P.push(`<line x1="${a.x.toFixed(3)}" y1="${(-a.y).toFixed(3)}" x2="${b.x.toFixed(3)}" y2="${(-b.y).toFixed(3)}" stroke="#FFFFFF" stroke-width="${w}" stroke-linecap="round" opacity="${o??1}"/>`);
  const dot=(p,r,fill)=>P.push(`<circle cx="${p.x.toFixed(3)}" cy="${(-p.y).toFixed(3)}" r="${r}" fill="${fill}"/>`);

  const weight=gv(g,"weight",.10), lean=gv(g,"lean", side?.10:.06);
  const hip={x:0,y:0}, sh={x:lean,y:1};
  let ankL,ankR,kneeAng={L:gv(g,"kneeB",148),R:gv(g,"kneeF",gv(g,"kneeB",148))};

  if(side){
    const split=("stagger" in g)?Math.max(Math.abs(g.stagger),.18):.52;
    const cx=hip.x-weight;
    ankL={x:cx-split/2}; ankR={x:cx+split/2};           // back / front
  }else{
    const st=gv(g,"stance",1.3), cx=hip.x-weight;
    ankL={x:cx-st/2}; ankR={x:cx+st/2};
  }
  // ground from mean knee angle
  const dOf=t=>Math.sqrt(B.th*B.th+B.sk*B.sk-2*B.th*B.sk*Math.cos(R(t)));
  const dm=(dOf(kneeAng.L)+dOf(kneeAng.R))/2;
  const spread=Math.max(Math.abs(ankL.x-hip.x),Math.abs(ankR.x-hip.x));
  const gy=-Math.sqrt(Math.max(dm*dm-spread*spread*.55,.35));
  ankL.y=gy; ankR.y=gy;
  const hipL={x:hip.x-(side?.03:B.hw),y:0}, hipR={x:hip.x+(side?.03:B.hw),y:0};
  const legL=ik(hipL,ankL,B.th,B.sk, side?-1:-1);
  const legR=ik(hipR,ankR,B.th,B.sk, side?-1:1);

  // torso, head
  line(hip,sh,.16); 
  const head={x:sh.x+(side?.10:0), y:sh.y+.14+B.hr};
  P.push(`<circle cx="${head.x}" cy="${-head.y}" r="${B.hr}" fill="none" stroke="#FFFFFF" stroke-width=".10"/>`);
  // legs (far leg dim in side view)
  line(hipL,legL.J,.11,side?.45:1); line(legL.J,legL.W,.11,side?.45:1);
  line(hipR,legR.J,.11); line(legR.J,legR.W,.11);
  dot(legL.W,.075,"#FF5A3C"); dot(legR.W,.075,"#FF5A3C");
  P.push(`<line x1="${(Math.min(ankL.x,ankR.x)-.35)}" y1="${(-gy+.10).toFixed(3)}" x2="${(Math.max(ankL.x,ankR.x)+.35)}" y2="${(-gy+.10).toFixed(3)}" stroke="#FFFFFF" stroke-width=".03" opacity=".3"/>`);

  // playing arm
  const shP={x:sh.x+(side?0:B.sw), y:1};
  let elP,wrP;
  const eMid=gv(g,"elbow",null), sfMid=gv(g,"shFlex",null);
  if(side && sfMid!==null){
    // FK from measured-style angles: shFlex off the trunk, elbow interior
    const uaA=R(sfMid);
    elP={x:shP.x+B.ua*Math.sin(uaA), y:shP.y-B.ua*Math.cos(uaA)};
    const inner=eMid??135;
    const faA=uaA+R(180-inner);
    wrP={x:elP.x+B.fa*Math.sin(faA), y:elP.y-B.fa*Math.cos(faA)};
  }else{
    // IK to hand target from the bands
    const ty=gv(g,"hand_y",.35);
    const tx=side?gv(g,"hand_x",.55):(B.sw+((eMid??120)-60)/180*.55);
    const r2=ik(shP,{x:hip.x+tx,y:ty},B.ua,B.fa, 1);
    elP=r2.J; wrP=r2.W;
  }
  line(shP,elP,.13); line(elP,wrP,.12);
  // bat: small paddle continuing the forearm, placement aid, not a measurement
  const bd={x:wrP.x-elP.x,y:wrP.y-elP.y}, bl=Math.hypot(bd.x,bd.y)||1;
  const bat={x:wrP.x+bd.x/bl*.20, y:wrP.y+bd.y/bl*.20};
  line(wrP,bat,.07);
  P.push(`<circle cx="${bat.x.toFixed(3)}" cy="${(-bat.y).toFixed(3)}" r=".13" fill="#FF5A3C"/>`);

  // free arm
  const shF={x:sh.x-(side?0:B.sw), y:1};
  const fy=gv(g,"free_y",null);
  if(fy!==null){
    const rF=ik(shF,{x:hip.x-(side?.30:.45),y:fy},B.ua,B.fa,-1);
    line(shF,rF.J,.10,.8); line(rF.J,rF.W,.09,.8); dot(rF.W,.06,"#FFFFFF");
  }else{
    const rF=ik(shF,{x:shF.x-(side?.28:.34),y:.30},B.ua,B.fa,-1);
    line(shF,rF.J,.10,side?.4:.8); line(rF.J,rF.W,.09,side?.4:.8);
  }

  // frame
  const minX=Math.min(ankL.x,ankR.x,wrP.x,hip.x)-.55, maxX=Math.max(ankL.x,ankR.x,wrP.x,bat.x)+.55;
  const minY=-(Math.max(head.y+B.hr,wrP.y)+.30), maxY=-gy+.30;
  return `<svg viewBox="${minX.toFixed(2)} ${minY.toFixed(2)} ${(maxX-minX).toFixed(2)} ${(maxY-minY).toFixed(2)}" ${size?`width="${size}"`:""} xmlns="http://www.w3.org/2000/svg">${P.join("")}</svg>`;
}

/* ============================================================================
   SWING MODE ENGINE, full-speed reps, ported from the validated sets build.
   Judges two things only, because only two are defensible:
   (a) sequence, order and direction of movement per rep. Elite joint ANGLES
       vary enormously between players, so magnitude gates have no ground truth;
       the ORDER (hips → shoulder → elbow → hand) and the sign of each change
       is what's stable.
   (b) dispersion, CV across the set at contact ("funnel"). Competes only with
       your own last set. Bands from the literature: <20 tight, 20–40, >40.
   The wrist is deliberately never judged: most variable joint on record.
   ============================================================================ */
class Seg{
  constructor(){this.reset()}
  reset(){this.open=false;this.win=[];this.phase="idle"}
  push(s,cfg){
    if(!this.open){ if(s.spd>cfg.on){this.open=true;this.win=[s];this.phase="backswing"} return null }
    this.win.push(s);
    const dur=s.t-this.win[0].t;
    if(dur>cfg.maxMs){this.reset();return null}
    const pk=this.win.reduce((m,p)=>p.spd>m.spd?p:m,this.win[0]);
    this.phase=(s.t>=pk.t&&s.spd<pk.spd*0.92)?"follow":"forward";
    if(s.spd<cfg.off){
      const win=this.win; this.reset();
      if(dur<cfg.minMs||pk.spd<cfg.minPeak) return null;
      const ci=win.indexOf(pk); let bi=0;
      for(let i=ci-1;i>0;i--){
        const a=win[i].v,b=pk.v;
        const c=(a.x*b.x+a.y*b.y)/((Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y))||1e-6);
        if(c<-0.34){bi=i;break}
      }
      return {win,bi,ci};
    }
    return null;
  }
}
const argmaxT=(win,a,b,fn)=>{let bi=a,bv=-Infinity;for(let i=a;i<=b;i++){const v=fn(win[i],i);if(v>bv){bv=v;bi=i}}return win[bi].t};
function accelAt(win,ci,key){ /* quadratic fit around contact -> 2nd derivative */
  const a=Math.max(0,ci-4),b=Math.min(win.length-1,ci+4);
  if(b-a<4) return 0;
  const t0=win[ci].t; let Sm=[0,0,0,0,0],Ty=[0,0,0];
  for(let i=a;i<=b;i++){
    const t=(win[i].t-t0)/1000, y=win[i][key], p=[1,t,t*t,t*t*t,t*t*t*t];
    for(let k2=0;k2<5;k2++)Sm[k2]+=p[k2];
    Ty[0]+=y;Ty[1]+=y*t;Ty[2]+=y*t*t;
  }
  const M=[[Sm[0],Sm[1],Sm[2]],[Sm[1],Sm[2],Sm[3]],[Sm[2],Sm[3],Sm[4]]];
  const det=m=>m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
  const D=det(M); if(Math.abs(D)<1e-12)return 0;
  return 2*det(M.map((r,i)=>r.map((v,j)=>j===2?Ty[i]:v)))/D;
}
function makeRep(st,side){
  const {win,bi,ci}=st, at=i=>win[i].frame;
  const Rf=at(0),Bf=at(bi),Cf=at(ci),Ff=at(win.length-1);
  const SH=side==="R"?L.RSH:L.LSH, EL=side==="R"?L.REL:L.LEL, WR=side==="R"?L.RWR:L.LWR;
  const HIP=side==="R"?L.RHIP:L.LHIP, KN=side==="R"?L.RKN:L.LKN, AN=side==="R"?L.RAN:L.LAN;
  const oWR=side==="R"?L.LWR:L.RWR;
  const torso=win[ci].torso;
  const elbow=f=>ang(f[SH],f[EL],f[WR]);
  const shoul=f=>ang(f[EL],f[SH],mid(f[L.LHIP],f[L.RHIP]));
  const knee =f=>ang(f[HIP],f[KN],f[AN]);
  const chord={x:Ff[WR].x-Bf[WR].x, y:Ff[WR].y-Bf[WR].y};
  let ps=Math.atan2(-chord.y,chord.x)*180/Math.PI;
  ps=((ps+180)%360)-180;
  const planeSigned=Math.abs(ps)>90?(ps>0?180-ps:-180-ps):ps;   // fold: sign = rising/falling
  const hipW=f=>Math.abs(f[L.LHIP].x-f[L.RHIP].x)/torso;
  const shW =f=>Math.abs(f[L.LSH].x-f[L.RSH].x)/torso;
  const rate=fn=>(s,i)=>{if(i<=bi)return -Infinity;
    const dt=Math.max(win[i].t-win[i-1].t,1)/1000;
    return Math.abs(fn(win[i].frame)-fn(win[i-1].frame))/dt};
  const hi=Math.min(ci+2,win.length-1);
  const tHip=argmaxT(win,bi,hi,rate(hipW)), tSh=argmaxT(win,bi,hi,rate(shW));
  const tEl=argmaxT(win,bi,hi,rate(elbow)), tWr=win[ci].t;
  const hC=mid(Cf[L.LHIP],Cf[L.RHIP]), hB=mid(Bf[L.LHIP],Bf[L.RHIP]);
  const ax=accelAt(win,ci,"wx"), ay=accelAt(win,ci,"wy");
  return {win,bi,ci,
    el:{ready:elbow(Rf),back:elbow(Bf),contact:elbow(Cf),follow:elbow(Ff)},
    sh:{ready:shoul(Rf),back:shoul(Bf),contact:shoul(Cf),follow:shoul(Ff)},
    tHip,tSh,tEl,tWr, planeSigned,
    tossRise:-(Cf[oWR].y-Rf[oWR].y)/torso,
    hipShift:Math.abs(hC.x-hB.x)/torso,
    wristVsHip:(hC.y-Cf[WR].y)/torso,
    elbowContact:elbow(Cf), kneeContact:knee(Cf), planeAbs:Math.abs(planeSigned),
    peak:win[ci].spd, accelTU:Math.hypot(ax,ay),
    durMs:win[win.length-1].t-win[0].t};
}
const mean=a=>a.reduce((s,x)=>s+x,0)/(a.length||1);
const sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)))};
const cv=a=>{const m=Math.abs(mean(a));return m<1e-6?0:100*sd(a)/m};

const SEQ_CHAIN={id:"chain",t:"Hips lead, hand finishes",cue:"Arm went first",
  test:r=>r.tHip<=r.tSh+40&&r.tSh<=r.tEl+40&&r.tEl<=r.tWr+40,
  w:"The stroke runs hips → shoulder → elbow → hand, each link passing speed up. When the arm fires first the chain is broken and the hand makes all the speed alone."};
const SEQ_ACCEL={id:"accel",t:"Still accelerating at contact",cue:"Decelerating into contact",
  test:r=>r.ci>r.bi+1&&r.ci<r.win.length-2,
  w:"Your hand peaked before the ball. The peak should sit at contact, not behind it."};
const SEQ_FOLLOW={id:"follow",t:"Swing continues past contact",cue:"Stopped at contact",
  test:r=>r.sh.follow>r.sh.contact+8,
  w:"The finish is the proof you were still accelerating, a stroke that stops at the ball was slowing down before it."};

const SWING={
  fh_drive:{seg:{on:.85,off:.30,minPeak:1.6,minMs:180,maxMs:1600},accelTarget:128,
    accelNote:"pro group mean vs topspin, the one number elite players converge on",
    seqs:[SEQ_CHAIN,
      {id:"elExt",t:"Elbow opens in the backswing",cue:"Backswing too closed",
       test:r=>r.el.back>r.el.ready+5,
       w:"Open going back, close coming forward, no range in the backswing means no acceleration left for contact."},
      {id:"elFlex",t:"Elbow closes into contact",cue:"Elbow not closing",
       test:r=>r.el.contact<r.el.back-5,
       w:"Forearm flexion through the forward swing is where the last burst of hand speed comes from."},
      {id:"rise",t:"Path climbs through the ball",cue:"Flat, no topspin",
       test:r=>r.planeSigned>4,
       w:"Topspin is brushing up the back of the ball, a path that isn't rising can't produce it."},
      SEQ_ACCEL,SEQ_FOLLOW],
    disp:[["elbowContact","elbow at contact"],["planeAbs","swing plane"],["wristVsHip","contact height"],["peak","hand speed"]]},
  fh_loop:{seg:{on:.75,off:.28,minPeak:1.4,minMs:200,maxMs:1800},accelTarget:161,
    accelNote:"pro group mean vs backspin, the tightest number in the literature",
    seqs:[SEQ_CHAIN,
      {id:"elExt",t:"Elbow opens in the backswing",cue:"Backswing too closed",
       test:r=>r.el.back>r.el.ready+5,w:"Same chain as the drive but you need more of it, lifting backspin costs more."},
      {id:"elFlex",t:"Elbow closes into contact",cue:"Elbow not closing",
       test:r=>r.el.contact<r.el.back-5,w:"Forearm snap is what lifts heavy backspin."},
      {id:"steep",t:"Path steeper than a drive",cue:"Not steep enough",
       test:r=>r.planeSigned>25,w:"Under about 25° you're driving into the backspin instead of lifting it."},
      {id:"low",t:"Dropped under the ball",cue:"Legs too straight",
       test:r=>r.kneeContact<165,w:"Knee bend is the one thing pros actually agree on, get under it."},
      SEQ_ACCEL,SEQ_FOLLOW],
    disp:[["elbowContact","elbow at contact"],["planeAbs","swing plane"],["wristVsHip","contact height"],["kneeContact","knee at contact"]]},
  bh_drive:{seg:{on:.60,off:.24,minPeak:1.0,minMs:150,maxMs:1400},accelTarget:null,
    seqs:[SEQ_CHAIN,
      {id:"elFold",t:"Elbow folds in the backswing",cue:"Not drawing in",
       test:r=>r.el.back<r.el.ready-5,
       w:"The backhand is the forehand's mirror at the elbow: draw IN going back, extend through the ball. Same principle, opposite sign."},
      {id:"elPunch",t:"Elbow extends through contact",cue:"No forearm extension",
       test:r=>r.el.contact>r.el.back+5,w:"Extension is the backhand's engine, without it you're pushing with the shoulder."},
      {id:"rise",t:"Path climbs through the ball",cue:"Flat, no topspin",
       test:r=>r.planeSigned>4,w:"Brushing up is what makes it topspin."},
      SEQ_ACCEL],
    disp:[["elbowContact","elbow at contact"],["planeAbs","swing plane"],["wristVsHip","contact height"],["peak","hand speed"]]},
  bh_push:{seg:{on:.30,off:.13,minPeak:.45,minMs:220,maxMs:2000},accelTarget:null,control:true,
    seqs:[
      {id:"descend",t:"Path descends through the ball",cue:"Not cutting down",
       test:r=>r.planeSigned<-4,w:"Backspin is the opposite sign, downward through the bottom of the ball, or it isn't backspin."},
      {id:"elExt",t:"Elbow extends into contact",cue:"No extension",
       test:r=>r.el.contact>r.el.back+4,w:"The push is a forearm extension into the ball, in front of the body."},
      {id:"quiet",t:"Body stays quiet",cue:"Over-rotating",
       test:r=>r.hipShift<.08,
       w:"Inverted on purpose: on a drive hip movement is the goal; on a push it's the fault, rotation costs you the recovery."}],
    disp:[["elbowContact","elbow at contact"],["planeAbs","swing plane"],["wristVsHip","contact height"],["peak","hand speed"]]},
  fh_push:{seg:{on:.32,off:.14,minPeak:.5,minMs:220,maxMs:2000},accelTarget:null,control:true,
    seqs:[
      {id:"descend",t:"Path descends through the ball",cue:"Not cutting down",
       test:r=>r.planeSigned<-4,w:"Downward through the bottom of the ball."},
      {id:"elExt",t:"Elbow extends into contact",cue:"No extension",
       test:r=>r.el.contact>r.el.back+4,w:"Forearm extension into the ball, not a body stroke."},
      {id:"quiet",t:"Body stays quiet",cue:"Over-rotating",
       test:r=>r.hipShift<.09,w:"Control stroke, big rotation adds speed you don't want and costs the recovery."},
      {id:"front",t:"Contact in front of the body",cue:"Too low and late",
       test:r=>r.wristVsHip>-.15,w:"Meet it early and out in front, over the table."}],
    disp:[["elbowContact","elbow at contact"],["planeAbs","swing plane"],["wristVsHip","contact height"],["peak","hand speed"]]},
  fh_serve:{seg:{on:.45,off:.18,minPeak:.8,minMs:300,maxMs:3000},accelTarget:null,partial:true,
    seqs:[
      {id:"toss",t:"Free arm rises before the swing",cue:"No toss",
       test:r=>r.tossRise>.25,
       w:"The camera can watch your toss arm, never the ball. This checks the arm only."},
      {id:"descend",t:"Racket cuts down through contact",cue:"Not cutting",
       test:r=>r.planeSigned<-8,w:"A backspin serve is a downward brush under the ball."},
      {id:"late",t:"Speed arrives late, not early",cue:"Peaking too early",
       test:r=>r.ci>r.bi+(r.win.length-r.bi)*.35,
       w:"The acceleration should arrive at the ball, peaking early is what makes a serve readable."}],
    disp:[["planeAbs","swing plane"],["wristVsHip","contact height"],["peak","hand speed"]]},
};

/* ---------- app state ---------- */
const $=id=>document.getElementById(id);

/* Persistent stats. localStorage works where Rally actually runs (localhost/https
   for the camera); in sandboxed previews it's blocked, so degrade to in-memory
   rather than crash. A practice day only counts when >=1 full round is completed. */
const store=(()=>{try{const t="__rally_t";localStorage.setItem(t,"1");localStorage.removeItem(t);
  return {get:k=>localStorage.getItem(k),set:(k,v)=>localStorage.setItem(k,v)}}
  catch(e){const m={};return {get:k=>m[k]??null,set:(k,v)=>{m[k]=v}}}})();
const ds=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
let ST;
try{ST=JSON.parse(store.get("rally_v1"))||null}catch(e){ST=null}
if(!ST||typeof ST!=="object")ST={streak:0,lastDay:null,drills:{},totalSec:0};
const saveST=()=>{try{store.set("rally_v1",JSON.stringify(ST))}catch(e){}};
/* streak already broken by a missed day? show 0 until they practise again */
const liveStreak=()=>{
  if(!ST.lastDay)return 0;
  const today=ds(new Date()), yest=ds(new Date(Date.now()-864e5));
  return (ST.lastDay===today||ST.lastDay===yest)?ST.streak:0;
};
const agoTxt=t=>{if(!t)return"";const d=Math.floor((Date.now()-t)/864e5);
  return d===0?"today":d===1?"yesterday":d+" days ago"};

const S={key:null,hand:"R",pace:"control",step:0,hold:0,setup:true,loops:0,t0:0,
         corrections:{},camOn:false,lastSpoke:0,
         mode:"pos",setSize:20,reps:[],frozen:null,faultCue:null,faultRun:0,facing:"environment"};
if(ST.hand==="L"||ST.hand==="R")S.hand=ST.hand;
if(ST.facing==="user"||ST.facing==="environment")S.facing=ST.facing;
let sw={seg:new Seg(),prev:null,ema:null};
const HOLD={control:1500,link:600,speed:250};
let pose=null,stream=null,lastT=0,F=null,raf=null;
const TTS=(typeof window!=="undefined"&&window.speechSynthesis&&window.SpeechSynthesisUtterance)?window.speechSynthesis:null;
addEventListener("popstate",()=>{const c=document.querySelector(".screen.on");if(!c||c.id==="home"||c.id==="onboard")return;if(c.id==="session"){runId++;S.camOn=false;dropWake();camOff()}homeList();show("home")});
const show=id=>{if(id==="home"){if(history.state&&history.state.in)history.back()}else if(id!=="onboard"&&!(history.state&&history.state.in))history.pushState({in:1},"");scrollTo(0,0);document.querySelectorAll(".screen").forEach(s=>s.classList.remove("on"));$(id).classList.add("on")};

/* ---------- home ---------- */
const FLAME='<svg viewBox="0 0 24 24" width="13" height="13" fill="none" style="vertical-align:-1.5px"><path d="M12 3c1 3-2.5 4.5-2.5 8a4.5 4.5 0 009 0c0-2-1-3.4-2-4.5.1 1.4-.6 2.2-1.4 2.5C15.5 7.6 14.5 4.6 12 3z" fill="#FF5A3C"/></svg>';
function homeList(){
  $("listStrokes").innerHTML=""; $("listFoot").innerHTML="";
  const stk=liveStreak(), mins=Math.round(ST.totalSec/60);
  const flip=(n,w)=>`<div class="fl"><b>${String(n).padStart(2,"0").split("").map(c=>`<i>${c}</i>`).join("")}</b><span>${w}</span></div>`;
  $("streakRow").innerHTML=flip(stk,stk===1?"day in a row":"days in a row")+flip(mins,mins===1?"minute trained":"minutes trained");
  const maxN=Math.max(...Object.values(DRILLS).map(d=>d.n));
  const ORDER=["fh_drive","bh_drive","fh_loop","bh_push","fh_push","bh_block","bh_flick","fh_serve",
               "footwork","fw_side","fw_inout"];
  for(const k of ORDER){ const d=DRILLS[k]; if(!d)continue;
    const b=document.createElement("button");b.className="card";
    const st=ST.drills[k];
    const tot=st?(st.rounds||0)+(st.sets||0):0, balls=d.n?Math.max(1,Math.round(5*d.n/maxN)):0;
    b.innerHTML=`<div class="fig">${figureSVG(d.steps[0],d)}</div><div class="bd"><div class="nm">${d.label}</div><div class="mt">${d.ntxt}</div>${balls?`<div class="freq" aria-label="${balls} out of 5 for how common it is">${"<i></i>".repeat(balls)}${"<u></u>".repeat(5-balls)}</div>`:""}${tot?`<div class="dn">${tot} ${tot===1?"round":"rounds"}, ${agoTxt(st.last)}</div>`:""}</div>`;
    b.onclick=()=>openDetail(k);
    (d.grp==="s"?$("listStrokes"):$("listFoot")).appendChild(b);
  }
}

/* ---------- onboarding (first run: playing hand + height → torso length) ---------- */
let obUnit="cm", obHand=(ST.hand==="L")?"L":"R";
function obPaint(){
  $("obHand").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===obHand?"true":"false"));
  $("obUnit").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===obUnit?"true":"false"));
  $("obCm").style.display=obUnit==="cm"?"flex":"none";
  $("obFt").style.display=obUnit==="ft"?"flex":"none";
}
$("obHand").querySelectorAll("button").forEach(b=>b.onclick=()=>{obHand=b.dataset.v;obPaint()});
$("obUnit").querySelectorAll("button").forEach(b=>b.onclick=()=>{obUnit=b.dataset.v;obPaint()});
function obHeightCm(){
  if(obUnit==="cm"){const v=parseFloat($("obHeightCm").value);return (v>=120&&v<=220)?Math.round(v):null}
  const ft=parseFloat($("obFeet").value), inch=parseFloat($("obInch").value)||0;
  if(!(ft>=3&&ft<=7))return null;
  const cm=Math.round((ft*12+inch)*2.54); return (cm>=120&&cm<=220)?cm:null;
}
function finishOnboard(save){
  ST.hand=obHand;
  if(save){const h=obHeightCm(); if(h){ST.heightCm=h; ST.torsoCm=Math.round(h*0.29)}}
  ST.onboarded=true; if(ST.hand==="L"||ST.hand==="R")S.hand=ST.hand; saveST();
  homeList(); show("home");
}
$("obSave").onclick=()=>{
  const typed=obUnit==="cm"?$("obHeightCm").value:$("obFeet").value+$("obInch").value, w=document.querySelector(".obWhy");
  if(typed&&!obHeightCm()){w.textContent=obUnit==="cm"?"That height does not look right. Type a number from 120 to 220, or leave it empty.":"That height does not look right. Type something like 5 and 7, or leave it empty.";w.classList.add("bad");return}
  finishOnboard(true)};
$("obSkip").onclick=()=>finishOnboard(false);
$("editProfile").onclick=()=>{
  $("obTitle").textContent="Your hand and height";
  obHand=(ST.hand==="L")?"L":"R"; obUnit="cm";
  $("obHeightCm").value=ST.heightCm||""; $("obFeet").value=""; $("obInch").value="";
  obPaint(); show("onboard");
};

homeList();
obPaint();
if(!ST.onboarded){show("onboard")}

/* ---------- detail ---------- */
function camDiagram(cam){
  const side=cam.side;
  return `
  <rect x="0" y="0" width="320" height="118" rx="10" fill="#0F3F86"/>
  <rect x="118" y="32" width="140" height="7" rx="1.5" fill="#1A5BB5" stroke="#FFFFFF" stroke-width="1"/>
  <line x1="188" y1="28" x2="188" y2="43" stroke="#FFFFFF" stroke-width="1.4"/>
  <circle cx="130" cy="68" r="7.5" fill="#FF5A3C"/>
  <text x="119" y="90" fill="#FF5A3C" font-family="Figtree" font-size="12" font-weight="600">You</text>
  ${side
    ?`<rect x="28" y="61" width="25" height="14" rx="3" fill="#FFFFFF"/>
      <line x1="53" y1="68" x2="119" y2="68" stroke="#FFFFFF" stroke-width="1" stroke-dasharray="4 4"/>
      <text x="24" y="92" fill="#FFFFFF" font-family="Figtree" font-size="12">Phone, at your side</text>`
    :`<rect x="117" y="98" width="25" height="13" rx="3" fill="#FFFFFF"/>
      <line x1="130" y1="98" x2="130" y2="78" stroke="#FFFFFF" stroke-width="1" stroke-dasharray="4 4"/>
      <text x="149" y="109" fill="#FFFFFF" font-family="Figtree" font-size="12">Phone, in front</text>`}
  <text x="232" y="110" fill="#FFFFFF" font-family="Figtree" font-size="12">${cam.d}, ${cam.ht} height</text>
  <text x="12" y="17" fill="#FFFFFF" font-family="Figtree" font-size="12">From above</text>`;
}
/* Plain, physical setup instructions, no metres-only, no jargon. */
function stepsFor(d){return {"2 m":"about 2 big steps","2.5 m":"about 3 big steps",
  "3 m":"about 4 big steps","3.5 m":"4 to 5 big steps"}[d]||d;}
function heightFor(h){return h==="table"
  ? "low down, about table height (roughly knee-to-hip)"
  : "about hip height (waist-high)";}
function setupText(cam){
  const face=cam.side
    ? "Stand side-on to it, with your playing shoulder pointing at the phone."
    : "Stand facing it square-on.";
  return `Prop your phone up so it stands straight, against a wall, a bottle, or a bag, at ${heightFor(cam.ht)}. `+
         `${face} Step back ${stepsFor(cam.d)}, until your whole body from head to feet fits in the picture.`;
}
function openDetail(k){
  S.key=k; const d=DRILLS[k];
  $("dTitle").textContent=d.label;
  $("dFreq").textContent=d.ntxt[0].toUpperCase()+d.ntxt.slice(1)+".";
  $("dSteps").innerHTML=d.steps.map((s,i)=>
    `<div class="stepCard"><div class="fig">${figureSVG(s,d)}</div>
     <div class="bd"><div class="sn">Step ${i+1} of ${d.steps.length}</div>
     <div class="st">${s.t}</div><div class="sc">${s.c}</div></div></div>`).join("");
  $("camDiag").innerHTML=camDiagram(d.cam);
  $("dView").innerHTML=setupText(d.cam)+(d.view?` <span style="color:var(--tx3)">${d.view}</span>`:"");
  $("dNote").textContent=noteFor(d);
  const hasSwing=!!SWING[k];
  $("modeRow").style.display=hasSwing?"flex":"none";
  $("segHand").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===S.hand));
  $("segPace").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===S.pace));
  S.mode="pos"; syncModeUI();
  show("detail");
}
function noteFor(d){
  const pos="The figures show the shape you're aiming for at each step, the middle of the range the app holds you to. "+
    (d.partial?"For the serve, the camera watches your arm and body only, it can't see the ball, the toss, or the table, so passing here doesn't make the serve legal. ":"")+
    "It reads your body, never the bat, the paddle in the figures just marks where your hand ends up.";
  const swing="Full swings: shadow the stroke at full speed. The app stays quiet, counts your swings, and at the end tells you the one thing to fix and how consistent you were. It checks the order your body moves in, not exact angles, since every player's angles differ. "+
    (SWING[S.key]?.control?"This is a touch shot, so swing speed isn't scored, a fast push is usually a bad one. ":"");
  return S.mode==="swing"?swing:pos;
}
function syncModeUI(){
  const swingOn=S.mode==="swing";
  $("segMode").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===S.mode));
  $("paceRow").style.display=swingOn?"none":"flex";
  $("setsRow").style.display=swingOn?"flex":"none";
  $("modeHint").textContent=swingOn
    ? "Shadow the stroke at full speed. The app stays quiet, counts your swings, and gives feedback at the end."
    : "Go through the stroke slowly. The app freezes you at each position, holds you there until the shape is right, then moves you on.";
  if(S.key)$("dNote").textContent=noteFor(DRILLS[S.key]);
  $("dStart").textContent=swingOn?"Start set":"Start drill";
}
$("segMode").querySelectorAll("button").forEach(b=>b.onclick=()=>{S.mode=b.dataset.v;syncModeUI()});
function pressSet(btn){$("segSets").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===btn?"true":"false"))}
$("segSets").querySelectorAll("button").forEach(b=>b.onclick=()=>{
  pressSet(b);
  if(b.dataset.v==="custom"){
    $("customWrap").style.display="flex";
    const v=parseInt($("customReps").value,10);
    if(v>=1&&v<=200)S.setSize=v;
    $("customReps").focus();
  }else{
    $("customWrap").style.display="none";
    S.setSize=+b.dataset.v;
  }
});
$("customReps").oninput=()=>{
  const v=parseInt($("customReps").value,10);
  if(v>=1&&v<=200){S.setSize=v;pressSet($("segSets").querySelector('[data-v="custom"]'));$("customWrap").style.display="flex";}
};
$("dBack").onclick=()=>show("home");
const seg=(id,key)=>{$(id).querySelectorAll("button").forEach(b=>b.onclick=()=>{
  $(id).querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed","false"));
  b.setAttribute("aria-pressed","true"); S[key]=b.dataset.v;});};
seg("segHand","hand"); seg("segPace","pace");

/* ---------- session ---------- */
$("dStart").onclick=()=>{
  /* iOS unlocks speech only inside a user gesture, warm it here once */
  if(TTS&&!S._ttsWarm){try{const u=new window.SpeechSynthesisUtterance(" ");u.volume=0;TTS.speak(u);S._ttsWarm=true}catch(e){}}
  startSession();
};

/* keep the screen awake mid-drill; re-acquire if the tab comes back */
let wakeLock=null;
async function grabWake(){try{wakeLock=await navigator.wakeLock?.request("screen")}catch(e){wakeLock=null}}
function dropWake(){try{wakeLock?.release()}catch(e){} wakeLock=null}
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="visible"&&S.camOn)grabWake();
});
$("exit").onclick=()=>S.mode==="swing"?endSwing(true):endSession();
const ICO_SND='<svg viewBox="0 0 24 24" fill="none"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#FFFFFF"/><path d="M16.5 8.5a5 5 0 010 7" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/></svg>';
const ICO_MUTE='<svg viewBox="0 0 24 24" fill="none"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#FFFFFF"/><path d="M17 9l4 6M21 9l-4 6" stroke="#FF5A3C" stroke-width="1.7" stroke-linecap="round"/></svg>';
function paintMute(){$("mute").innerHTML=ST.muted?ICO_MUTE:ICO_SND}
paintMute();
$("mute").onclick=()=>{ST.muted=!ST.muted;saveST();paintMute();if(ST.muted&&TTS){try{TTS.cancel()}catch(e){}}};
const ICO_FLIP='<svg viewBox="0 0 24 24" fill="none"><path d="M4 7h11a5 5 0 015 5" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 7l3-3M4 7l3 3" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 17H9a5 5 0 01-5-5" stroke="#FF5A3C" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 17l-3 3M20 17l-3-3" stroke="#FF5A3C" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$("flip").innerHTML=ICO_FLIP;
function applyMirror(){$("stage").classList.toggle("flipped",S.facing==="user")}
async function flipCamera(){
  const next=S.facing==="user"?"environment":"user";
  const btn=$("flip"); btn.disabled=true;
  try{
    /* grab the new camera first, then drop the old one, so a failure leaves us where we were */
    const ns=await navigator.mediaDevices.getUserMedia({
      video:{facingMode:{ideal:next},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:60}},audio:false});
    if(stream){stream.getTracks().forEach(t=>t.stop())}
    stream=ns; S.facing=next; ST.facing=next; saveST();
    $("vid").srcObject=stream; await $("vid").play();
    applyMirror(); fit();
  }catch(e){/* only one camera, or blocked, stay on the current one */}
  btn.disabled=false;
}
$("flip").onclick=flipCamera;
$("endSet").onclick=()=>endSwing(true);
$("doneHome").onclick=()=>{homeList();show("home")};
$("doneAgain").onclick=()=>startSession();
$("scHome").onclick=()=>{homeList();show("home")};
$("scAgain").onclick=()=>startSession();

let runId=0;
function camOff(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;$("vid").srcObject=null}}
async function startSession(){
  const me=++runId; S.ready=false; S._t=0;
  show("session");
  S.step=0;S.hold=0;S.setup=true;S.loops=0;S.corrections={};S.t0=performance.now();
  S.reps=[];S.frozen=null;S.faultCue=null;S.faultRun=0;sw={seg:new Seg(),prev:null,ema:null};
  $("sheet").classList.toggle("swing",S.mode==="swing");
  $("setupOv").classList.remove("off");
  if(S.mode==="swing"){
    const d=DRILLS[S.key];
    $("prog").innerHTML="";
    $("stepT").textContent=d.label;
    $("stepC").textContent="Shadow at full speed. Every stroke you finish gets read.";
    const ci=Math.min(2,d.steps.length-1);          // contact step as the target
    $("targetFig").innerHTML=figureSVG(d.steps[ci],d);
    $("repN").textContent="0";$("repOf").textContent="/ "+S.setSize;
    buildPips(); coach("Get ready","");
  }else{
    buildProg(); renderStep();
  }
  if(!pose){
    $("setupBig").textContent="Loading the coach…";
    $("setupSmall").textContent="First run only, the pose model is about 9 MB.";
    try{
      const { PoseLandmarker, FilesetResolver } = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14");
      const fs=await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
      pose=await PoseLandmarker.createFromOptions(fs,{
        baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",delegate:"GPU"},
        runningMode:"VIDEO",numPoses:1,minPoseDetectionConfidence:.5,minTrackingConfidence:.5});
    }catch(e){$("setupBig").textContent="Couldn't load the pose model";
      $("setupSmall").textContent="It needs a connection the first time. Check yours, press the cross, and start again.";return}
  }
  if(me!==runId)return;
  if(!stream){
    $("setupBig").textContent="Camera permission…";
    $("setupSmall").textContent="Rally runs entirely on your phone. No video leaves it.";
    try{
      stream=await navigator.mediaDevices.getUserMedia({
        video:{facingMode:{ideal:S.facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:60}},audio:false});
      $("vid").srcObject=stream; await $("vid").play();
    }catch(e){$("setupBig").textContent=e.name==="NotFoundError"?"No camera found":"The camera is blocked";
      $("setupSmall").textContent=e.name==="NotFoundError"?"Open Rally on a phone or a laptop that has a camera.":"Allow the camera for this page in your browser settings, then come back and start again.";return}
  }
  if(me!==runId){camOff();return}
  S.ready=true; S.t0=performance.now(); fit(); applyMirror(); S.camOn=true; grabWake();
  $("setupBig").textContent="Set your phone down";
  $("setupSmall").textContent=setupText(DRILLS[S.key].cam)+
    (S.facing==="environment"?" To watch the screen as you practise, tap the flip button (top-right) to use the front camera." : "");
  lastT=0; if(raf)cancelAnimationFrame(raf); raf=requestAnimationFrame(loop);
}
function endSession(){
  runId++; camOff(); if(!S.ready){S.camOn=false;show("detail");return}
  S.camOn=false; dropWake(); if(raf)cancelAnimationFrame(raf);
  const secs=Math.round((performance.now()-S.t0)/1000);
  /* persist */
  const dstat=ST.drills[S.key]||(ST.drills[S.key]={rounds:0,seconds:0,last:null});
  dstat.rounds+=S.loops; dstat.seconds+=secs; dstat.last=Date.now();
  ST.totalSec+=secs;
  if(S.loops>0){
    const today=ds(new Date());
    if(ST.lastDay!==today){
      const yest=ds(new Date(Date.now()-864e5));
      ST.streak=(ST.lastDay===yest)?ST.streak+1:1;
      ST.lastDay=today;
    }
  }
  saveST();
  $("dsTime").textContent=secs>=60?Math.floor(secs/60)+"m "+(secs%60)+"s":secs+"s";
  $("dsLoops").textContent=S.loops;
  $("dsStreak").textContent=liveStreak();
  const top=Object.entries(S.corrections).sort((a,b)=>b[1]-a[1])[0];
  $("doneTip").textContent = S.loops===0
    ? "No full rounds yet, go again and settle into each position. The ball crossing the line means you've held it. Streaks only count completed rounds."
    : top
      ? `The correction that came up most: “${top[0]}”, ${top[1]} times. Start your next round by fixing that one first.`
      : "Clean rounds, nothing kept coming back. Move the pace up a notch.";
  show("done");
}
function buildProg(){
  $("prog").innerHTML=DRILLS[S.key].steps.map(()=>"<i></i>").join("");
  paintProg();
}
function paintProg(){
  [...$("prog").children].forEach((el,i)=>{el.className=i<S.step?"done":i===S.step?"cur":""});
}
function renderStep(){
  const d=DRILLS[S.key], st=d.steps[S.step];
  $("stepT").textContent=st.t;
  $("stepC").textContent=st.c;
  $("targetFig").innerHTML=figureSVG(st,d);
  $("dots").innerHTML=st.checks.map(()=>"<i></i>").join("");
  coach("Get into position","");
  paintProg();
}

const ICO_OK='<svg viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#B7F04A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICO_FIX='<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="#FFFFFF" stroke-width="1.6"/><path d="M12 8v4.6" stroke="#FF5A3C" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="16" r="1.25" fill="#FF5A3C"/></svg>';
function coach(main,sub,ok){
  $("coachMain").textContent=main;
  $("coachSub").textContent=sub;
  $("coachIco").innerHTML=ok?ICO_OK:ICO_FIX;
  $("coachIco").style.background=ok?"rgba(183,240,74,.2)":"var(--panel2)";
}

/* ---------- loop ---------- */
function fit(){
  const r=$("stage").getBoundingClientRect(),d=devicePixelRatio||1,sk=$("sk");
  sk.width=r.width*d;sk.height=r.height*d;sk.getContext("2d").setTransform(d,0,0,d,0,0);
}
addEventListener("resize",()=>{fit();if(S.mode==="swing"&&S.camOn)sizeRibbon()});

function loop(){
  if(!S.camOn)return;
  const now=performance.now(), vid=$("vid");
  if(vid.readyState>=2&&now!==lastT){
    lastT=now; S.dt=S._t?Math.min(120,now-S._t):16; S._t=now;
    const lm=pose.detectForVideo(vid,now).landmarks?.[0];
    drawSkel(lm);
    if(lm){
      const ar=vid.videoWidth/vid.videoHeight||1.777;
      F=feats(lm,S.hand,ar);
      S.setup?doSetup():(S.mode==="swing"?doSwing(now,lm):doStep());
    }else if(S.setup){
      $("setupBig").textContent="I can't see you yet";
      $("setupSmall").textContent="Step fully into the frame.";
    }
  }
  raf=requestAnimationFrame(loop);
}

function doSetup(){
  let big="",small="",ok=false;
  const lt=F.legTorso;
  if(F.vis<.55){big="I can't see all of you";small="Step back until your head and both feet are in the frame.";S._hFail=null}
  else if(F.torso>.26){big="A bit further back";small="Your whole swing needs to fit, a couple of steps away.";S._hFail=null}
  else if(F.torso<.13){big="Come closer";small="Too far for a clean reading, a couple of steps in.";S._hFail=null}
  else if(lt<1.30||lt>2.10){
    /* Height is a sanity check, not a precision gate. If it's the only thing
       failing and the reading is stable for 5s, let them through, a slightly
       tilted camera beats a user stuck on a wall they can't see. */
    if(!S._hFail)S._hFail=performance.now();
    if(performance.now()-S._hFail>5000){
      ok=true;big="Good enough, starting";
      small="The phone looks a little tilted, but the reading is steady. If the corrections feel off later, stand it up straighter at hip height and try again.";
    }else{
      big="Stand your phone up straight";
      small="It looks tilted. Prop it so it stands upright at about hip height, not leaning back, and not aimed up or down at you.";
    }
  }
  else {S._hFail=null;ok=true;big="Hold still…";small="Locking on.";}
  $("setupBig").textContent=big;$("setupSmall").textContent=small;
  if(ok){S.hold+=S.dt;if(S.hold>1100){S.setup=false;S.hold=0;S._hFail=null;$("setupOv").classList.add("off");
    if(S.mode==="swing"){sizeRibbon();coach("Go, full speed","",true);say("Go")}
    else{renderStep();say(DRILLS[S.key].steps[0].t)}}}
  else S.hold=0;
}

/* ---------- swing runtime ---------- */
function buildPips(){
  $("pips").innerHTML=Array.from({length:S.setSize},()=>'<div class="pip"><i></i></div>').join("");
}
function paintPip(i,score){
  const p=$("pips").children[i];if(!p)return;
  p.firstChild.style.height=Math.max(14,score*100)+"%";
  p.firstChild.style.background=score===1?"var(--good)":score>=.6?"var(--ball)":"var(--fault)";
}
function sizeRibbon(){
  const rb=$("ribbon"),d=devicePixelRatio||1,r=rb.getBoundingClientRect();
  if(r.width>0){rb.width=r.width*d;rb.height=44*d;rb.getContext("2d").setTransform(d,0,0,d,0,0)}
}
function doSwing(now,lm){
  const WR=S.hand==="R"?L.RWR:L.LWR;
  const ar=$("vid").videoWidth/$("vid").videoHeight||1.777;
  const shC=mid(lm[L.LSH],lm[L.RSH]),hpC=mid(lm[L.LHIP],lm[L.RHIP]);
  const torso=dst(shC,hpC);
  if(torso<0.06)return;
  const w={x:(lm[WR].x*ar-hpC.x*ar)/torso,y:(lm[WR].y-hpC.y)/torso};
  sw.ema=sw.ema?{x:sw.ema.x*.55+w.x*.45,y:sw.ema.y*.55+w.y*.45}:w;
  let spd=0,v={x:0,y:0};
  if(sw.prev){const dt=Math.max(now-sw.prev.t,1)/1000;
    v={x:(sw.ema.x-sw.prev.p.x)/dt,y:(sw.ema.y-sw.prev.p.y)/dt};spd=Math.hypot(v.x,v.y)}
  sw.prev={t:now,p:{...sw.ema}};
  const st=sw.seg.push({t:now,wx:sw.ema.x,wy:sw.ema.y,v,spd,frame:lm,torso},SWING[S.key].seg);
  drawRibbon(sw.seg.open?sw.seg.win:S.frozen);
  if(st){S.frozen=st.win;onRep(st)}
}
function onRep(st){
  const cfg=SWING[S.key];
  const r=makeRep(st,S.hand);
  const results=cfg.seqs.map(q=>({id:q.id,t:q.t,cue:q.cue,w:q.w,pass:!!q.test(r)}));
  r.results=results;
  r.score=results.filter(x=>x.pass).length/results.length;
  S.reps.push(r);
  paintPip(S.reps.length-1,r.score);
  $("repN").textContent=String(S.reps.length);
  const miss=results.find(x=>!x.pass);
  if(miss){
    S.corrections[miss.cue]=(S.corrections[miss.cue]||0)+1;
    coach(miss.cue,"");                       // on-screen only, no voice per rep
    if(miss.cue===S.faultCue)S.faultRun++; else {S.faultCue=miss.cue;S.faultRun=1}
    if(S.faultRun===3)say(miss.cue);          // speak once, only when a fault clearly keeps repeating
  }else{
    coach("Clean","",true);
    S.faultCue=null;S.faultRun=0;
  }
  if(S.reps.length>=S.setSize){say("Set complete");setTimeout(()=>endSwing(false),450)}
}
function drawRibbon(win){
  const rb=$("ribbon"),cx=rb.getContext("2d");
  const W=rb.width/(devicePixelRatio||1),H=44;
  cx.clearRect(0,0,W,H);
  cx.strokeStyle="rgba(245,243,238,.15)";cx.lineWidth=1;
  cx.beginPath();cx.moveTo(0,H-1);cx.lineTo(W,H-1);cx.stroke();
  if(!win||win.length<3)return;
  const max=Math.max(2,...win.map(p=>p.spd)),t0=win[0].t,span=Math.max(win[win.length-1].t-t0,1);
  const X=p=>((p.t-t0)/span)*W, Y=p=>H-2-(p.spd/max)*(H-6);
  cx.beginPath();cx.moveTo(X(win[0]),H-1);win.forEach(p=>cx.lineTo(X(p),Y(p)));
  cx.lineTo(X(win[win.length-1]),H-1);cx.closePath();
  const g=cx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,"rgba(255,138,30,.25)");g.addColorStop(1,"rgba(255,138,30,0)");
  cx.fillStyle=g;cx.fill();
  cx.beginPath();win.forEach((p,i)=>i?cx.lineTo(X(p),Y(p)):cx.moveTo(X(p),Y(p)));
  cx.strokeStyle="#FF5A3C";cx.lineWidth=1.6;cx.stroke();
  const pk=win.reduce((m,p)=>p.spd>m.spd?p:m,win[0]);
  cx.beginPath();cx.moveTo(X(pk),0);cx.lineTo(X(pk),H);
  cx.strokeStyle="rgba(245,243,238,.55)";cx.lineWidth=1;cx.stroke();
}
function bandColor(c){return c<20?"var(--good)":c<40?"var(--ball)":"var(--fault)"}
function bandWord(c){return c<20?"tight":c<40?"medium":"loose"}
function endSwing(early){
  runId++; camOff();
  S.camOn=false;dropWake();if(raf)cancelAnimationFrame(raf);
  const n=S.reps.length;
  if(n===0){show("detail");return}
  const cfg=SWING[S.key], d=DRILLS[S.key];
  const secs=Math.round((performance.now()-S.t0)/1000);
  /* persist: a completed set counts like a round for the streak */
  const dstat=ST.drills[S.key]||(ST.drills[S.key]={rounds:0,seconds:0,last:null});
  dstat.sets=(dstat.sets||0)+1; dstat.swingReps=(dstat.swingReps||0)+n;
  dstat.seconds+=secs; dstat.last=Date.now(); ST.totalSec+=secs;
  if(!early||n>=S.setSize){
    const today=ds(new Date());
    if(ST.lastDay!==today){const yest=ds(new Date(Date.now()-864e5));
      ST.streak=(ST.lastDay===yest)?ST.streak+1:1;ST.lastDay=today}
  }
  saveST();
  /* scorecard */
  const rows=cfg.seqs.map(q=>{
    const hits=S.reps.filter(r=>r.results.find(x=>x.id===q.id)?.pass).length;
    return {q,hits,pct:Math.round(100*hits/n)};
  }).sort((a,b)=>a.pct-b.pct);
  const disp=cfg.disp.map(([k,name])=>({name,c:cv(S.reps.map(r=>r[k]))}));
  const funnel=mean(disp.map(x=>x.c));
  const accels=S.reps.map(r=>r.accelTU).filter(x=>isFinite(x)&&x>0);
  const aMS=(cfg.accelTarget&&ST.torsoCm)?mean(accels)*(ST.torsoCm/100):null;

  const worst=rows[0], allGood=worst.pct>=90;
  const consWord=funnel<20?"Very consistent":funnel<40?"Getting there":"All over the place";
  const consCol=bandColor(funnel);
  const consMsg=funnel<20
    ? "Your swings looked almost the same each time, that repetition is how a shot gets grooved. Try nudging the speed up and see if it holds."
    : funnel<40
    ? "Your swings varied a fair bit. Slow down a touch and repeat the same shape before you push the pace."
    : "Every swing was quite different, so nothing's being grooved yet. Halve the speed and try to make each one feel the same.";

  $("scTitle").textContent=n+(n===1?" swing":" swings");
  $("scSub").textContent=d.label+(early&&n<S.setSize?", ended early":"");
  $("scBody").innerHTML=
    `<div class="scLead">
       <div class="k">${allGood?"Nice, keep going":"Work on this next"}</div>
       <div class="h">${allGood?"Nothing kept slipping.":worst.q.cue+"."}</div>
       <div class="p">${allGood?"You hit every part of the stroke consistently. Bump the speed up a notch, or run another set.":worst.q.w}</div>
     </div>`+
    `<div class="eyebrow">How each part of the stroke went</div>`+
    rows.map(r=>`<div class="chk">
      <div class="mk" style="color:${r.pct>=90?"var(--good)":r.pct>=60?"var(--ball)":"var(--fault)"}">${r.hits}/${n}</div>
      <div><div class="t">${r.q.t}</div>${r.pct<90?`<div class="w">${r.q.w}</div>`:""}</div></div>`).join("")+
    `<div class="eyebrow">How consistent you were</div>
     <p class="read"><span class="consChip" style="color:${consCol}">${consWord}.</span> ${consMsg}</p>`+
    (cfg.accelTarget?(aMS
      ?`<div class="eyebrow">Swing speed</div>
        <div class="cv"><div class="n">your swings</div>
        <div class="track"><i style="width:${Math.min(100,100*aMS/cfg.accelTarget)}%;background:var(--ball)"></i></div>
        <div class="val">${aMS.toFixed(0)}</div></div>
        <p class="read">Yours came out around <b>${aMS.toFixed(0)}</b>; a strong player sits near ${cfg.accelTarget}. A phone camera always reads this low, so don't chase the number, just aim to beat your own over time.</p>`
      :`<div class="eyebrow">Swing speed</div><p class="read">Add your height to see this, tap <b>Your hand and height</b> on the home screen. The app uses it to turn your swing into a real speed.</p>`)
     :cfg.control?`<div class="eyebrow">Swing speed</div><p class="read">Not measured, this is a control shot, and a fast push is usually a bad one.</p>`:"")+
    (cfg.partial?`<p class="read" style="color:var(--tx3)">One thing to know: the camera sees your arm but never the ball, so a serve can pass everything here and still be illegal in a real match.</p>`:"");
  $("sheet").classList.remove("swing");
  show("score");
}

function doStep(){
  const st=DRILLS[S.key].steps[S.step];
  const dots=$("dots").children;
  let worstIdx=-1, inCount=0;
  st.checks.forEach((c,i)=>{
    const v=F[c.k], inb=v>=c.lo&&v<=c.hi;
    dots[i].className=inb?"in":"";
    if(inb)inCount++;
    if(!inb&&worstIdx<0)worstIdx=i;
  });
  const need=HOLD[S.pace];
  if(worstIdx<0){
    coach("Hold it","",true);
    S.hold+=S.dt;
    const p=Math.min(1,S.hold/need);
    $("holdWrap").classList.add("live");
    $("holdFill").style.width=(p*100)+"%";
    $("holdBall").style.left=(p*100)+"%";
    if(S.hold>=need){
      S.hold=0;$("holdWrap").classList.remove("live");$("holdFill").style.width="0";$("holdBall").style.left="0";
      const d=DRILLS[S.key];
      S.step++;
      if(S.step>=d.steps.length){S.step=0;S.loops++;say("Round "+S.loops)}
      renderStep(); say(d.steps[S.step].t);
    }
  }else{
    const c=st.checks[worstIdx];
    dots[worstIdx].className="worst";
    S.corrections[c.hint]=(S.corrections[c.hint]||0)+1;
    coach(c.hint, st.checks.length-inCount===1?"Last one, everything else is set":"");
    S.hold=0;$("holdWrap").classList.remove("live");$("holdFill").style.width="0";$("holdBall").style.left="0";
  }
}
function say(m){
  if(!TTS||ST.muted||performance.now()-S.lastSpoke<900)return;
  S.lastSpoke=performance.now();
  try{TTS.cancel();const u=new window.SpeechSynthesisUtterance(m);u.rate=1.1;TTS.speak(u)}catch(e){}
}

/* ---------- live skeleton: quiet ivory, orange feet + playing hand ---------- */
const BONES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],
             [23,25],[25,27],[24,26],[26,28],[27,31],[28,32]];
function drawSkel(lm){
  const sk=$("sk"),cx=sk.getContext("2d");
  const W=sk.width/(devicePixelRatio||1),H=sk.height/(devicePixelRatio||1);
  cx.clearRect(0,0,W,H); if(!lm)return;
  const vid=$("vid");
  const ar=vid.videoWidth/vid.videoHeight||1.777,sar=W/H;
  let sx=1,sy=1,ox=0,oy=0;
  if(ar>sar){sx=(H*ar)/W;ox=-(H*ar-W)/2}else{sy=(W/ar)/H;oy=-(W/ar-H)/2}
  const P=i=>({x:lm[i].x*W*sx+ox,y:lm[i].y*H*sy+oy});
  cx.lineCap="round";
  for(const [a,b] of BONES){const p=P(a),q=P(b);
    cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(q.x,q.y);
    cx.strokeStyle="rgba(237,234,227,.32)";cx.lineWidth=2.5;cx.stroke()}
  [27,28].forEach(i=>{const p=P(i);cx.beginPath();cx.arc(p.x,p.y,6,0,6.284);
    cx.fillStyle="#FF5A3C";cx.fill()});
  const p=P(S.hand==="R"?16:15);
  cx.beginPath();cx.arc(p.x,p.y,6,0,6.284);cx.fillStyle="#FF5A3C";cx.fill();
}
