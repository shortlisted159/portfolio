/* Wakes up when somebody leaves a message. The buzz itself carries no words, so nobody on the way can read them: this goes and asks the home, with the key only this phone has. */
const box = () => caches.open('home'), at = '/home/__key';
addEventListener('install', () => skipWaiting()); addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('message', e => e.waitUntil(box().then(c => e.data?.key ? c.put(at, new Response(e.data.key)) : c.delete(at)).then(() => e.ports[0]?.postMessage('ok'))));
const key = async () => { const r = await (await box()).match(at); return r ? r.text() : ''; };
addEventListener('push', e => e.waitUntil((async () => { let t = 'Somebody left a message', o = { body: 'Open your home to read it.', tag: 'home', icon: '/home/icon.png', badge: '/home/icon.png' };
  try { const k = await key(), h = k && (await (await fetch('/api/home', { headers: { 'x-home-key': k } })).json()).home, n = h && h.notes.find(x => !x.done && x.kind !== 'told'); if (n) { t = n.kind === 'urgent' ? 'Urgent, from ' + n.from : n.from; o = { ...o, body: n.t, tag: n.id, requireInteraction: n.kind === 'urgent' }; } } catch (x) {}
  await registration.showNotification(t, o); })()));
addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => { const k = await key(), u = '/home/' + (k ? '#k=' + k : ''); for (const c of await clients.matchAll({ type: 'window' })) if (new URL(c.url).pathname === '/home/' && c.url.includes('#k=')) return c.focus(); return clients.openWindow(u); })()); });
