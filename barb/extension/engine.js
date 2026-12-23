/* Barb: reads a draft and points at the lines that do not sound like you.
   Plain rules, run on your device. No network, no model, no score to chase. */
(function (root) {
  "use strict";
  // Each pattern: what it is, why it reads as written by a machine, and what to do instead.
  const P = [
    ["flip", /\b(?:it|this|that)(?:['’]s| is| was)(?: not|n['’]t) (?:just |only |merely |about )?[^.!?\n]{2,70}?[,;.—–-]+\s*(?:it|this|that)(?:['’]s| is| was)\b/i, "Not X, it is Y", "Say what it is. Drop the half that says what it is not."],
    ["flip", /\bnot (?:just|only|merely) [^.!?\n]{2,60}?[,—–-]+\s*(?:but|it['’]s)\b/i, "Not just X, but Y", "Pick the stronger half and keep only that."],
    ["flip", /\b(?:isn['’]t|aren['’]t|wasn['’]t) (?:just |only )?about [^.!?\n]{2,60}[.,;—–-]+\s*(?:it|they)(?:['’]s|['’]re| is| are| was) about\b/i, "Not about X, about Y", "Say what it is about, once."],
    ["flip", /\b(?:isn['’]t|is not|aren['’]t|wasn['’]t) (?:just|only|merely|simply) [^.!?\n]{2,60}[.,;—–-]+\s*(?:it|they|this|that)(?:['’]s|['’]re| is| are| was)\b/i, "Not just X. It is Y", "Say what it is. Drop the first half."],
    ["reveal", /\b(?:here['’]s the (?:thing|kicker|truth|secret|catch|part)|the (?:best|worst|scary|crazy|wild) part\?|the result\?|plot twist|but here['’]s|let that sink in|read that again)\b/i, "A drum roll", "Cut it. Go straight to the thing."],
    ["opener", /^(?:in (?:today['’]s|this|an|a) [^,.]{0,40}(?:world|landscape|era|age|market)|in an era (?:where|of)|let['’]s (?:dive|talk|unpack|explore)|i['’]?(?:ve| have) been thinking|have you ever wondered|imagine (?:a world|this)|picture this|i['’]m (?:thrilled|excited|humbled|proud|delighted) to)\b/i, "A warm-up line", "Delete it and see if the next line can open the post."],
    ["vendor", /\b(?:game[- ]?chang(?:er|ing)|cutting[- ]edge|seamless(?:ly)?|revolutioni[sz](?:e|es|ing)|transformative|unlock(?:s|ing)? (?:the |new |your )?(?:power|potential|value|growth)|supercharge[sd]?|elevate(?:s)? your|empower(?:s|ing)?|robust|holistic|next[- ]level|harness(?:ing)? the)\b/i, "Brochure words", "Say what it does, with a number or a name."],
    ["vocab", /\b(?:delv(?:e|es|ing)|underscor(?:e|es|ing)|showcas(?:e|es|ing)|tapestry|testament to|pivotal|intricate|nuanced|foster(?:s|ing)?|meticulous(?:ly)?|realm|landscape of|navigat(?:e|ing) the (?:complex|world|land)|multifaceted|crucial role|leverag(?:e|es|ing)|utili[sz](?:e|es|ing))\b/i, "A word chatbots overuse", "Use the word you would say out loud."],
    ["tail", /,\s+(?:highlighting|underscoring|showcasing|emphasi[sz]ing|reflecting|demonstrating|ensuring|enabling|fostering|making it (?:easier|possible))\b[^.!?\n]*[.!?]?$/i, "A tail that adds nothing", "End the sentence at the comma."],
    ["closer", /\b(?:at the end of the day|the (?:bottom line|takeaway|lesson)(?: is| here|:)|in conclusion|the future (?:is|belongs)|and that['’]s (?:okay|the point|what matters)|what do you think\?|thoughts\?$|agree\?$)\b|(?:thoughts|agree)\?$/i, "A borrowed ending", "Ask one real question, or stop a line earlier."],
    ["bullet", /^\s*(?:[✅👉🔥🚀💡⚡📌🎯➡→▪•]|\p{Extended_Pictographic})/u, "A decorative bullet", "Plain lines read as more yours."]
  ];
  // Only on Reddit: what gets a reply removed, or makes people stop reading it.
  const R = [
    ["praise", /^(?:(?:that['’]s |this is )?(?:a |an )?(?:great|excellent|fantastic|amazing|good|interesting) (?:question|point|post|insight)|love this|this is so true|so true|thanks for sharing|couldn['’]t agree more|absolutely[!,.])/i, "Praise before the answer", "Delete it. Start with the answer."],
    ["dm", /\b(?:dm me|send me a (?:dm|message)|(?:happy|feel free) to (?:dm|chat)|(?:my )?dms? (?:is|are) open|shoot me a (?:dm|message)|link in (?:my )?(?:bio|profile))\b/i, "Asking for a DM", "It reads as a pitch. Answer here, where everyone can use it."],
    ["pitch", /\b(?:check (?:out|it out)|sign up|free trial|book a (?:call|demo)|limited time|use (?:my )?code|join (?:my|our)|(?:our|my) (?:platform|solution|service) (?:helps|lets|can)|we(?:['’]ve| have)? help(?:ed)? (?:companies|businesses|teams|founders|people))\b/i, "Sales talk", "Answer the question so well they ask what you use."],
    ["link", /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|io|ai|app|co|dev|so)(?:\/\S*)?\b/i, "A link", "Links are a common reason replies get removed. Say it in words, and share the link if someone asks."],
    ["layout", /^\s*(?:#{1,4}\s|\*\*[^*]+\*\*:?\s*$|[-*]\s+\*\*)/, "Laid out like a chatbot answer", "Write it as you would type it on your phone."]
  ];
  const STOP = new Set("the a an and or but so of to in on at for with by from as is are was were be been it its this that these those i you we they he she my your our their me us them not no do does did have has had will would can could if then than when what which who how why just very about into over out up down all any some more most".split(" "));
  const words = t => t.toLowerCase().replace(/’/g, "'").match(/[a-z][a-z']*/g) || [];
  const rate = (t, re, n) => (t.match(re) || []).length / Math.max(1, n) * 100;
  const CONTR = /\b(?:\w+['’](?:t|re|ve|ll|d|m)|(?:it|that|there|what|here|let|he|she|who)['’]s)\b/gi, OPEN = /\b(?:it is|do not|does not|did not|is not|are not|cannot|can not|will not|i am|i have|we are|you are|that is|there is|would not|could not)\b/gi;
  // Split into sentences and keep where each one sits, so a line can be underlined in the page.
  function lines(text) {
    const out = []; let i = 0;
    for (const para of text.split("\n")) {
      const re = /[^.!?]+(?:[.!?]+(?=\s|$)|$|[.!?]+)/g; let m, buf = null;
      while ((m = re.exec(para)) && m[0]) {
        const piece = m[0]; if (!buf) buf = { s: i + m.index, x: "" }; buf.x += piece;
        const next = para[re.lastIndex]; if (next === undefined || /\s/.test(next) || !/[.!?]$/.test(piece)) { if (!/\b(?:mr|mrs|ms|dr|vs|e\.g|i\.e|no|rs)\.$/i.test(buf.x)) { push(buf); buf = null; } }
      }
      if (buf) push(buf); i += para.length + 1;
    }
    function push(b) { const lead = b.x.length - b.x.trimStart().length, x = b.x.trim(); if (x) out.push({ s: b.s + lead, e: b.s + lead + x.length, x }); }
    return out;
  }
  const mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length), sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
  /* Learn a voice from past posts: how long your sentences run, which marks you use, whether you contract, and the words you reach for. */
  function learn(posts) {
    const all = posts.map(p => p.trim()).filter(p => words(p).length >= 5); const t = all.join("\n"), w = words(t), L = all.flatMap(lines).map(l => words(l.x).length).filter(Boolean);
    if (w.length < 150) return { ready: false, words: w.length, posts: all.length };
    const c = (t.match(CONTR) || []).length, o = (t.match(OPEN) || []).length, bag = {}; for (const x of w) if (!STOP.has(x)) bag[x] = (bag[x] || 0) + 1;
    return { ready: true, posts: all.length, words: w.length, len: mean(L), sd: sd(L), long: L.slice().sort((a, b) => a - b)[Math.floor(L.length * .95)], dash: rate(t, /—|\s–\s|\s--\s/g, w.length), semi: rate(t, /;/g, w.length), bang: rate(t, /!/g, w.length), colon: rate(t, /:/g, w.length), emoji: rate(t, /\p{Extended_Pictographic}/gu, w.length), tag: rate(t, /#\w+/g, w.length), contract: c + o >= 6 ? c / (c + o) : null, bag, top: Object.entries(bag).filter(e => e[0].length > 3 && e[1] > 1 && !e[0].includes("'")).sort((a, b) => b[1] - a[1]).slice(0, 12).map(e => e[0]) };
  }
  function read(text, voice, place) {
    const reddit = !!(place && place.reddit);
    const V = voice && voice.ready ? voice : null, L = lines(text), marks = [];
    L.forEach((l, k) => {
      const why = []; const add = (id, n, fix, kind) => { if (!why.some(r => r.id === id)) why.push({ id, n, fix, kind }); };
      const nxt = L[k + 1], pair = nxt && nxt.s - l.e < 3 ? l.x + " " + nxt.x : l.x;
      for (const [id, re, n, fix] of P) {
        if (id === "opener" && k > 0) continue; if (id === "closer" && k < L.length - 2) continue;
        const m = l.x.match(re) || (id === "flip" && pair !== l.x && pair.match(re)); if (!m || m.index >= l.x.length) continue;
        // your own words are never held against you
        if (V && (id === "vocab" || id === "vendor") && words(m[0]).filter(x => !STOP.has(x)).every(x => V.bag[x])) continue;
        if (V && id === "bullet" && V.emoji > .5) continue;
        add(id, n, fix, "ai");
      }
      if (reddit) for (const [id, re, n, fix] of R) { if (id === "praise" && k > 0) continue; if (re.test(l.x)) add(id, n, fix, "reddit"); }
      const n = words(l.x).length;
      if (V) {
        if (n > Math.max(V.long + 6, V.len + 2.6 * V.sd, 22)) add("long", `${n} words. You usually write about ${Math.round(V.len)}`, "Split it where you would take a breath.", "you");
        for (const [id, re, r, name] of [["dash", /—|\s–\s/, V.dash, "long dashes"], ["semi", /;/, V.semi, "semicolons"], ["bang", /!/, V.bang, "exclamation marks"]]) if (r < .05 && re.test(l.x)) add(id, `You do not use ${name}`, "Use a full stop or a comma.", "you");
      } else if ((l.x.match(/—/g) || []).length > 1) add("dash", "Two long dashes in one line", "One idea per sentence.", "ai");
      if (why.length) marks.push({ s: l.s, e: l.e, x: l.x, why });
    });
    // three-part lists: one is a habit, two in a short post is a pattern
    const tri = L.filter(l => /\b[\w'’-]+(?: [\w'’-]+){0,2}, [\w'’-]+(?: [\w'’-]+){0,2},? and [\w'’-]+/i.test(l.x)); if (tri.length > 1) tri.slice(1).forEach(l => { const w = { id: "three", n: "Another list of three", fix: "Keep the one that matters.", kind: "ai" }, m = marks.find(q => q.s === l.s); if (m) m.why.push(w); else marks.push({ s: l.s, e: l.e, x: l.x, why: [w] }); });
    marks.sort((a, b) => a.s - b.s);
    return { marks, lines: L.length, words: words(text).length, notes: (reddit ? reply(text, L, marks, place) : basics(text, L)).concat(V ? habits(text, V) : []), voice: !!V };
  }
  // Runs of three words, as numbers. Enough to notice a repeat, not enough to read the reply back.
  function prints(text) { const w = words(text), out = new Set(); for (let i = 0; i + 2 < w.length; i++) { let h = 7; for (const c of w[i] + " " + w[i + 1] + " " + w[i + 2]) h = (h * 31 + c.charCodeAt(0)) >>> 0; out.add(h); } return [...out]; }
  const alike = (a, b) => { if (a.length < 8 || b.length < 8) return 0; const S = new Set(b); return a.filter(x => S.has(x)).length / Math.min(a.length, b.length); };
  // Notes for a reply in someone else's thread.
  function reply(text, L, marks, place) {
    const N = [], w = words(text); if (w.length < 8) return N;
    const mine = /\b(?:(?:i|we)(?:['’]ve| have)? (?:built|made|created|launched|wrote|run|sell)|my own (?:tool|app|product|sheet|template)|(?:it|this) is mine|full disclosure|disclosure:)\b/i.test(text), has = id => marks.some(m => m.why.some(y => y.id === id));
    if ((has("link") || has("pitch")) && !mine) N.push("If you mention something you made, say it is yours in the same line.");
    if (w.length > 130) N.push(`${w.length} words. Most replies people finish are shorter. Keep the part that answers.`);
    if (L.filter(l => /^\s*(?:[-*•]|\d+[.)])\s/.test(l.x)).length > 3) N.push("A long list. Give your best one and say why.");
    const T = [...new Set(words(place.title || "").filter(x => !STOP.has(x) && x.length > 3))].map(x => x.slice(0, 5)); if (T.length > 2 && !T.some(t => w.some(x => x.startsWith(t)))) N.push("Nothing here comes from their question. Could it be pasted under any post?");
    const P0 = prints(text); if ((place.past || []).some(p => alike(P0, p) > .5)) N.push("You have written nearly this before. Reddit treats repeated replies as spam, so write this one fresh.");
    return N;
  }
  // Whole-draft habits: one line of advice beats flagging every sentence.
  function habits(text, V) {
    const N = [], c = (text.match(CONTR) || []).length, o = (text.match(OPEN) || []).length; if (V.contract === null) return N;
    if (V.contract > .8 && o >= 2 && o > c) N.push(`Stiffer than you. You usually shorten things, like "don't" and "it's".`);
    if (V.contract < .2 && c >= 2 && c > o) N.push("Looser than you. You usually write the full form, like \"do not\".");
    return N;
  }
  // A few things worth knowing before you post. Notes, never a verdict.
  function basics(text, L) {
    const N = []; if (!L.length) return N; const first = text.trim().split("\n")[0];
    if (first.length > 140) N.push("Your first line is long. On a phone it will be cut before the point.");
    if (/https?:\/\/|www\./i.test(text)) N.push("There is a link in the post. Many people put it in the first reply instead.");
    if ((text.match(/#\w+/g) || []).length > 2) N.push("More than two hashtags.");
    if (words(text).length > 25 && !/\d/.test(text) && !/(?:^|[^.!?\s]\s)[A-Z][a-z]{2,}/.test(text)) N.push("No number and no name yet. One real detail makes it yours.");
    return N;
  }
  const api = { read, learn, lines, words, prints, alike }; if (typeof module !== "undefined") module.exports = api; else root.Barb = api;
})(typeof window !== "undefined" ? window : globalThis);
