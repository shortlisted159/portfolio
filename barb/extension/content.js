/* Finds the post box on X, LinkedIn and Reddit, reads the draft, underlines lines and lists why. It never changes your text. */
(function () {
  "use strict";
  const LI = /linkedin\.com$/.test(location.hostname), RD = /(?:^|\.)reddit\.com$/.test(location.hostname), BOX = RD ? 'textarea, [contenteditable="true"], [contenteditable=""]' : LI ? '.ql-editor[contenteditable="true"], [role="textbox"][contenteditable="true"]' : '[data-testid^="tweetTextarea_"]', SKIP = ".msg-form__contenteditable, .msg-form, [data-testid^='dmComposer']";
  let box = null, voice = null, allow = [], timer = 0, shut = false, auto = false, ok = new Set(), ui = null, past = [], last = "", here = "";
  chrome.storage.local.get(["voice", "allow", "past"], s => { voice = s.voice || null; allow = s.allow || []; past = s.past || []; go(); });
  chrome.storage.onChanged.addListener(c => { if (c.voice) voice = c.voice.newValue || null; if (c.allow) allow = c.allow.newValue || []; if (c.past) past = c.past.newValue || []; go(); });

  // The text of the box, with a map back to the page so a line can be underlined in place.
  function gather(el) {
    if (el.nodeName === "TEXTAREA") return { text: el.value, map: [] };
    let text = "", map = []; const block = n => /^(?:DIV|P|LI|BR)$/.test(n.nodeName);
    (function walk(n) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) { map.push([text.length, c]); text += c.data; }
        else if (c.nodeName === "BR") { if (!text.endsWith("\n")) text += "\n"; }
        else if (c.nodeType === 1 && c.getAttribute("aria-hidden") !== "true") { if (block(c) && text && !text.endsWith("\n")) text += "\n"; walk(c); }
      }
    })(el); return { text: text.replace(/\u00a0/g, " "), map };
  }
  function range(map, s, e) {
    const at = p => { let r = null; for (const m of map) if (m[0] <= p) r = m; else break; return r && [r[1], Math.min(r[1].length, p - r[0])]; }, a = at(s), b = at(e); if (!a || !b) return null;
    const r = document.createRange(); try { r.setStart(...a); r.setEnd(...b); return r; } catch (x) { return null; }
  }
  const canMark = typeof Highlight !== "undefined" && CSS.highlights;
  const paint = to => { const st = document.createElement("style"); st.textContent = "::highlight(barb){text-decoration:underline 2px #E5394F;text-underline-offset:4px}::highlight(barb-on){background-color:rgba(229,57,79,.26)}"; to.append(st); }, painted = new WeakSet(); if (canMark) paint(document.head || document.documentElement);
  const clear = () => { if (canMark) { CSS.highlights.delete("barb"); CSS.highlights.delete("barb-on"); } };

  const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  function build() {
    const host = h("div"); host.id = "barb-host"; host.style.cssText = "all:initial;position:fixed;right:20px;bottom:76px;z-index:2147483000"; const root = host.attachShadow({ mode: "open" }), st = h("style"); st.textContent = CSS_TEXT; const p = h("section", "p"); p.setAttribute("aria-label", "Barb"); root.append(st, p); ui = { host, p }; seat();
  }
  // A post window that covers the page (LinkedIn) hides everything outside it, so the panel has to sit inside that window.
  function seat() {
    const d = box && box.closest && box.closest("dialog:modal"), at = d || document.documentElement, r = d && d.getBoundingClientRect(), W = 344;
    if (ui.host.parentNode !== at) { at.append(ui.host); if (d) { if (!shut) shut = auto = innerWidth - r.right < W && r.left < W; } else if (auto) shut = auto = false; }
    const left = d && innerWidth - r.right < W && r.left >= W; Object.assign(ui.host.style, { right: left ? "auto" : "20px", left: left ? "20px" : "auto", bottom: d && shut ? "16px" : "76px" });
  }
  const CSS_TEXT = `*{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#bbb transparent}.p{width:316px;max-height:min(62vh,560px);overflow:auto;padding:14px 18px 16px;border-radius:6px;background:#fff;border:1.5px solid #17171A;border-left:6px solid #C8102E;box-shadow:0 10px 28px rgba(0,0,0,.18);color:#17171A;font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
.p.shut{width:auto;padding:0;overflow:hidden}.top{display:flex;justify-content:space-between;align-items:center;gap:10px}.t{font-weight:700;font-size:18px;line-height:1.2;margin:0}button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:6px 8px;border-radius:4px;min-height:32px}button:hover{background:#F1F1F3}button:focus-visible{outline:2px solid #1A4FD0;outline-offset:1px}
.shut button{padding:10px 16px;font-weight:600}.m{border-top:1px solid #DCDCE0;margin-top:12px;padding-top:12px}.q{margin:0 0 7px;color:#17171A;text-decoration:underline 2px #C8102E;text-underline-offset:4px;font-size:15px;cursor:pointer;overflow-wrap:anywhere}.w{margin:0 0 6px}.w b{font-weight:700;color:#C8102E}.w span{display:block;color:#4A4A52}.s{color:#4A4A52;font-size:14px}.a{color:#17171A;padding:4px 0;font-size:14px;min-height:28px;text-decoration:underline;text-underline-offset:3px}.a:hover{background:none;color:#C8102E}a.a{display:inline-block}ul{margin:6px 0 0;padding-left:18px;color:#4A4A52;font-size:14px}`;
  function draw(r, map) {
    if (!ui) build(); seat(); const p = ui.p; p.replaceChildren(); ui.host.style.display = ""; const n = r.marks.length, label = n ? `${n} line${n > 1 ? "s" : ""} to look at` : r.words < 8 ? "Listening" : r.voice ? "Sounds like you" : "Nothing stands out";
    p.classList.toggle("shut", shut); if (shut) { const b = h("button", "", `Barb: ${label.toLowerCase()}`); b.onclick = () => { shut = false; go(); }; p.append(b); return; }
    const top = h("div", "top"), x = h("button", "", "Hide"); x.onclick = () => { shut = true; go(); }; top.append(h("p", "t", label), x); p.append(top);
    r.marks.slice(0, 8).forEach(m => {
      const d = h("div", "m"), q = h("p", "q", m.x.length > 110 ? m.x.slice(0, 107) + "..." : m.x), rg = () => range(map, m.s, m.e);
      const on = () => { const g = rg(); if (g && canMark) CSS.highlights.set("barb-on", new Highlight(g)); }; d.onmouseenter = on; d.onmouseleave = () => canMark && CSS.highlights.delete("barb-on"); q.onclick = () => { const g = rg(); if (g) { g.startContainer.parentElement.scrollIntoView({ block: "center" }); on(); } };
      d.append(q); m.why.forEach(w => { const e = h("p", "w"); e.append(h("b", "", w.n), h("span", "", w.fix)); d.append(e); });
      const one = h("button", "a", "Keep this line"); one.onclick = () => { ok.add(m.x); go(); }; d.append(one); const al = h("button", "a", "  I do write like this"); al.style.marginLeft = "14px"; al.onclick = () => { allow = [...new Set([...allow, ...m.why.map(w => w.id)])]; chrome.storage.local.set({ allow }); go(); }; d.append(al); p.append(d);
    });
    if (r.notes.length && r.words > 7) { const d = h("div", "m"), u = h("ul"); r.notes.forEach(t => u.append(h("li", "", t))); d.append(h("p", "s", "Also worth a look"), u); p.append(d); }
    if (RD) { const s = (location.pathname.match(/^\/r\/([^/]+)/) || [])[1]; if (s) { const d = h("div", "m"), a = h("a", "a", `Read the rules of r/${s}`); a.href = `https://${location.hostname}/r/${s}/about/rules`; a.target = "_blank"; a.rel = "noopener"; d.append(a); p.append(d); } }
    if (!r.voice) { const d = h("div", "m"), b = h("button", "a", "Teach Barb your voice"); b.onclick = () => chrome.runtime.sendMessage("options"); d.append(h("p", "s", "For now I only know what chatbots sound like."), b); p.append(d); }
  }
  function go() {
    clear(); if (!box || !box.isConnected) { box = null; if (ui) ui.host.style.display = "none"; keep(); return; }
    const { text, map } = gather(box); if (RD) { if (!text.trim()) keep(); else { last = text; here = location.pathname; } } const r = Barb.read(text, voice, RD ? { reddit: true, title: title(), past: past.filter(p => p.at !== location.pathname).map(p => p.f) } : null); r.marks = r.marks.filter(m => !ok.has(m.x)).map(m => ({ ...m, why: m.why.filter(w => !allow.includes(w.id)) })).filter(m => m.why.length);
    if (canMark && r.marks.length) { const g = r.marks.map(m => range(map, m.s, m.e)).filter(Boolean); if (g.length) CSS.highlights.set("barb", new Highlight(...g)); } draw(r, map);
  }
  // Reddit: remember a finished reply as numbers only, so a copy of it can be spotted later.
  function keep() { const f = last && Barb.prints(last); last = ""; if (!f || f.length < 8 || past.some(p => p.at === here && Barb.alike(f, p.f) > .95)) return; past = [...past, { at: here, f }].slice(-30); chrome.storage.local.set({ past }); }
  function title() { const e = document.querySelector("shreddit-post[post-title]"); if (e) return e.getAttribute("post-title"); const t = document.querySelector('h1[slot="title"], .top-matter a.title, h1'); return t ? t.textContent : ""; }
  const up = (n, sel) => { while (n) { const hit = n.closest && n.closest(sel); if (hit) return hit; const r = n.getRootNode && n.getRootNode(); n = r && r.host; } return null; };
  function reddit(e) { if (!/\/(?:comments|submit)(?:\/|$)/.test(location.pathname)) return null; const t = e.composedPath()[0], b = up(t && t.nodeType === 1 ? t : t && t.parentElement, BOX); if (!b || up(b, "rs-app, [data-testid*='chat'], [role='search'], #barb-host")) return null; const r = b.getRootNode(); if (canMark && r !== document && !painted.has(r)) { painted.add(r); paint(r); } return b; }
  const from = e => RD ? reddit(e) : find(e.target);
  const find = t => { const b = t && t.closest && t.closest(BOX); return b && !b.closest(SKIP) ? b : null; }, soon = () => { clearTimeout(timer); timer = setTimeout(go, 260); };
  document.addEventListener("focusin", e => { const b = from(e); if (b && b !== box) { keep(); box = b; ok = new Set(); go(); } }, true);
  document.addEventListener("input", e => { const b = from(e); if (b) { box = b; soon(); } }, true);
  setInterval(() => { if (box && !box.isConnected) go(); }, 800);
})();
