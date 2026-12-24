/* The browser half of Relay (server: portfolio/operator/src/relay.js). Every app works without it.
   It counts opens and first touches with no cookie and no id. A score or a sealed copy is sent only when you press the button for it. */
(function () {
  'use strict'; const me = document.currentScript, app = me && me.dataset.app, B = (me && me.dataset.base || 'https://the-operator.sanjuktas40.workers.dev') + '/api/relay/', local = /^(localhost|127\.|$)/.test(location.hostname) && !(me && me.dataset.base);
  const call = async (path, body) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000); try { const r = await fetch(B + path, body ? { method: 'POST', body: JSON.stringify(body), signal: c.signal } : { signal: c.signal }), d = await r.json(); if (!r.ok) throw Object.assign(Error(d.error || 'It did not answer'), { status: r.status }); return d; } finally { clearTimeout(t); } };
  let who; try { who = JSON.parse(localStorage.getItem('relay-me')); } catch (e) {} if (!who || !/^[a-z0-9]{8,24}$/.test(who.id || '')) who = { id: [...crypto.getRandomValues(new Uint8Array(12))].map(x => (x % 36).toString(36)).join(''), n: '' };
  const name = n => { if (n !== undefined) { who.n = String(n).trim().slice(0, 14); try { localStorage.setItem('relay-me', JSON.stringify(who)); } catch (e) {} } return who.n || ''; };
  const hit = e => { if (!app || local) return; call('hit', { a: app, e }).catch(() => {}); };
  const seal = async code => { const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(code.toUpperCase().replace(/[^A-Z0-9]/g, '')), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('relay-' + app), iterations: 250000 }, raw, 512)); return { id: [...b.slice(0, 32)].map(x => x.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', b.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt']) }; };
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const shut = async (k, x) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, new TextEncoder().encode(JSON.stringify(x))))); };
  const open = async (k, box) => { const [i, d] = box.split('.'); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(i) }, k.key, un(d)))); };
  const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => LET[x % 32]).join('');
  /* A sealed copy that two phones share. merge(mine, theirs) decides what to keep when both changed. */
  const pair = async (secret, get, set, merge) => {
    const k = await seal(secret); let v = 0, busy = false, again = false, t = null;
    const pull = async () => { try { const r = await call('keep/' + k.id); if (r.v === v) return false; const them = await open(k, r.box); v = r.v; set(merge(get(), them)); return true; } catch (e) { if (e.status === 404) return null; throw e; } };
    const push = async () => { if (busy) { again = true; return; } busy = true; try { for (let i = 0; i < 4; i++) { const r = await call('keep/' + k.id, { v, box: await shut(k, get()) }); if (r.ok) { v = r.v; break; } const them = await open(k, r.box); v = r.v; set(merge(get(), them)); } } finally { busy = false; if (again) { again = false; push().catch(() => {}); } } };
    return { pull, push, soon: () => { clearTimeout(t); t = setTimeout(() => push().catch(() => {}), 1500); }, forget: () => call('keep/' + k.id, { forget: true }) };
  };
  const race = (room, on) => { const w = new WebSocket(B.replace('http', 'ws') + 'race/' + room + '?name=' + encodeURIComponent(name())); w.onmessage = e => { try { on(JSON.parse(e.data)); } catch (x) {} }; w.onclose = () => on({ t: 'closed' }); w.onerror = () => {}; return { send: m => { if (w.readyState === 1) w.send(JSON.stringify(m)); }, close: () => { w.onclose = null; w.close(); } }; };
  window.Relay = { hit, name, code, pair, race, scores: g => call('scores/' + g + '?id=' + who.id), post: (g, s) => call('scores/' + g, { id: who.id, n: name(), s }) };
  hit('open'); const first = () => { removeEventListener('pointerdown', first, true); removeEventListener('keydown', first, true); hit('start'); }; addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);
})();
