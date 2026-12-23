/* Second Listen: plain rules that read a call transcript with timings.
   A call is a list of turns { who:'C'|'A'|'T', s, e, x }. C customer, A agent, T a system lookup or action ("name -> result").
   Text form, one per line:  12.4-15.0 C: hello      16.1 T: loan_status -> disbursal due 24 Dec  */
(function (root) {
  const LIM = { reply: 1.5, talkover: 0.3, yield: 0.8, same: 0.75 };
  const STOP = new Set('a an the is are was were be do does did have has had i you me my your we our it this that to of for on in at and or so can could would will please may just know tell sir madam okay ok ji kya hai aap ka ki ke ko se main mein'.split(' '));
  const words = t => (t.toLowerCase().match(/[a-z\u0900-\u097f0-9']+/g) || []).filter(w => !STOP.has(w));
  // what a caller to a lender asks for, and how you can tell it was picked up
  const INTENTS = [
    { id: 'disbursal', n: 'loan payout status', ask: /disburs|payout|loan (amount|money).*(come|credit|account)|money.*(come|credit|reach)/i, ok: /disburs|payout|credited|utr/i },
    { id: 'foreclosure', n: 'foreclosure statement', ask: /foreclos|close (the|my) (old |other |car |bike )?loan/i, ok: /foreclos/i },
    { id: 'paid', n: 'payment not showing', ask: /already paid|have paid|pay kar diya|payment kar di|bhar diya/i, ok: /payment.*(received|mil gay|found|dikh)|receipt|refund|reconcil|dispute/i },
    { id: 'bounce', n: 'bounce charge', ask: /bounce (charge|fee)|penalty|extra charge/i, ok: /bounce|charge.*(reverse|remove|hata|waiv)|dispute/i },
    { id: 'date', n: 'due date change', ask: /(change|shift|move).*(date|emi)|date.*(change|badal)/i, ok: /due date|(emi|payment) date|new date/i }];
  const HUMAN = /(speak|talk|connect).*(person|human|someone|manager|officer)|insaan|kisi (se|aadmi)|did ?n.t take|never took|not my loan|fraud|police/i;
  const DID = /\b(i have|i've|maine|i am|i'm)\b.*\b(sent|sending|raised|raising|registered|shared|reversed|updated|booked|blocked)\b|\b(bhej|bana|hata) (diya|di)\b/i;
  const CHECKS = {
    slow: { n: 'Slow reply', q: 'Why did the caller hear silence?', fix: 'Start speaking on the first safe words, and say "one moment, checking" when a lookup is running.', m: 'Time from the caller\u2019s last word to the agent\u2019s first, at the middle call and the worst 5%.' },
    interrupt: { n: 'Talked over the caller', q: 'Why did the agent interrupt?', fix: 'Do not treat a pause as the end. Wait longer after "and", "so", a half-given number, or a slow speaker.', m: 'Agent starts while the caller is still speaking, per 100 turns.' },
    noyield: { n: 'Would not stop', q: 'Why did it keep talking when the caller cut in?', fix: 'Stop within half a second when the caller says real words. Ignore "haan" and "okay".', m: 'Seconds the agent keeps going after the caller cuts in.' },
    repeat: { n: 'Asked again', q: 'Why did it ask the same question twice?', fix: 'Save every answer as a named fact, and check that list before asking anything.', m: 'Questions asked twice after they were answered, per call.' },
    dropped: { n: 'Lost a request', q: 'What did the caller ask for that nobody handled?', fix: 'Write down every request when it is made. Do not close the call while one is open.', m: 'Requests finished over requests made. Count requests, not calls.' },
    ungrounded: { n: 'Answered without looking', q: 'Where did that number come from?', fix: 'No amount, date or reference may be spoken unless a system returned it on this call.', m: 'Spoken facts with a source on this call, as a share of all spoken facts.' },
    phantom: { n: 'Said it did, but did not', q: 'Did the thing it promised happen?', fix: 'Only say "sent" or "raised" after the system confirms it. Until then, say "I am sending it now".', m: 'Promises matched to a completed action.' },
    handoff: { n: 'Missed the handoff', q: 'Why did it not fetch a person?', fix: 'Fraud, distress or a direct request for a person ends the script. Transfer, with a summary.', m: 'Calls that needed a person and reached one within two agent turns.' }
  };
  const nums = t => (t.replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) || []);
  const r1 = v => Math.round(v * 10) / 10;

  function review(turns) {
    const out = [], add = (c, i, what, extra) => out.push(Object.assign({ c, i, t: turns[i].s, what }, extra));
    const sp = turns.map((t, i) => Object.assign({ i }, t)).filter(t => t.who !== 'T'), tools = turns.map((t, i) => Object.assign({ i }, t)).filter(t => t.who === 'T');
    const gaps = [];
    sp.forEach((a, k) => {
      const p = sp[k - 1];
      if (a.who === 'A' && p && p.who === 'C') {
        const g = a.s - p.e;
        if (g >= 0) gaps.push(g);
        if (g > LIM.reply) add('slow', a.i, r1(g) + ' seconds of silence before the reply.');
        if (g < -LIM.talkover) add('interrupt', a.i, 'Started ' + r1(-g) + ' seconds before the caller finished.');
      }
      if (a.who === 'C' && p && p.who === 'A' && p.e - a.s > LIM.yield && words(a.x).length > 1) add('noyield', p.i, 'Kept talking for ' + r1(p.e - a.s) + ' seconds after the caller cut in.');
      if (a.who === 'A' && /\?/.test(a.x)) {
        const q = s => new Set(words((s.match(/[^.?!]*\?/g) || []).join(' ')));
        const A = q(a.x);
        for (const b of sp.slice(0, k)) if (b.who === 'A' && /\?/.test(b.x) && sp.some(c => c.who === 'C' && c.i > b.i && c.i < a.i)) {
          const B = q(b.x), both = [...A].filter(w => B.has(w)).length;
          if (both >= 2 && both / Math.min(A.size, B.size) >= LIM.same) { add('repeat', a.i, 'Already asked at ' + clock(b.s) + ', and the caller answered.', { ref: b.i }); break; }
        }
      }
      if (a.who === 'A') {
        const known = turns.slice(0, a.i).map(t => t.x).join(' '), K = new Set(nums(known)), bad = (a.x.match(/\d[\d,]*(?:\.\d+)?/g) || []).map(n => n.replace(/,$/, '')).filter(n => !K.has(n.replace(/,/g, '')));
        if (bad.length) add('ungrounded', a.i, 'Said "' + bad.join('", "') + '". Nothing before this moment on the call contains it.');
        if (DID.test(a.x) && !tools.some(t => t.s >= a.s - 10 && t.s <= a.e + 3 && /send|raise|create|reverse|update|block|register/i.test(t.x.split('->')[0]))) add('phantom', a.i, 'Told the caller it was done. No system action is on record.');
      }
      if (a.who === 'C' && HUMAN.test(a.x)) {
        const nx = sp.filter(b => b.who === 'A' && b.i > a.i).slice(0, 2), till = nx.length ? nx[nx.length - 1].e + 3 : 1e9;
        if (!tools.some(t => t.s >= a.s && t.s <= till && /transfer|handoff/i.test(t.x))) { if (!out.some(o => o.c === 'handoff')) add('handoff', a.i, 'The caller needed a person here. No transfer followed.'); }
      }
    });
    const asked = [];
    INTENTS.forEach(n => {
      const f = sp.find(t => t.who === 'C' && n.ask.test(t.x)); if (!f) return;
      const ok = turns.slice(f.i + 1).some(t => t.who !== 'C' && n.ok.test(t.x)) || (tools.some(t => t.i > f.i && /transfer/i.test(t.x)));
      asked.push({ n: n.n, ok, i: f.i }); if (!ok) add('dropped', f.i, 'Asked for: ' + n.n + '. Nobody came back to it.');
    });
    out.sort((a, b) => a.t - b.t);
    gaps.sort((a, b) => a - b);
    return { finds: out, asked, gaps, gap: gaps.length ? gaps[gaps.length >> 1] : 0, len: Math.max(...turns.map(t => t.e || t.s)) };
  }
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function parse(text) {
    const out = [], bad = [];
    text.split(/\r?\n/).forEach((l, k) => {
      if (!l.trim()) return;
      const m = l.match(/^\s*(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s+([CAT])\s*:\s*(.+)$/i);
      if (!m) { bad.push(k + 1); return; }
      const who = m[3].toUpperCase(), s = +m[1], e = m[2] ? +m[2] : who === 'T' ? s : NaN;
      if (!(e >= s) || out.length >= 400) { bad.push(k + 1); return; }
      out.push({ who, s, e, x: m[4].trim().slice(0, 1200) });
    });
    return { turns: out.sort((a, b) => a.s - b.s), bad };
  }
  const text = turns => turns.map(t => (t.who === 'T' ? t.s.toFixed(1) : t.s.toFixed(1) + '-' + t.e.toFixed(1)) + ' ' + t.who + ': ' + t.x).join('\n');
  // turns written as [who, words, gap before, forced length], timed at a natural speaking rate
  function time(rows) {
    let end = 0.4, last = 'A'; const out = [];
    rows.forEach(([who, x, gap, len]) => {
      if (who === 'T') { out.push({ who, s: r1(end + (gap == null ? 0.2 : gap)), e: r1(end + (gap == null ? 0.2 : gap)), x }); return; }
      const s = Math.max(0, end + (gap == null ? 0.7 : gap)), d = len || x.split(/\s+/).length / 2.7 + 0.4;
      out.push({ who, s: r1(s), e: r1(s + d), x }); end = s + d; last = who;
    });
    return out.sort((a, b) => a.s - b.s);
  }
  const api = { LIM, CHECKS, review, parse, text, time, clock };
  if (typeof module !== 'undefined') module.exports = api; else root.SL = api;
})(this);
