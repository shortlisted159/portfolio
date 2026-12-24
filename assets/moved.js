/* An app that used to live here has its own address now. No saved progress: go straight there.
   Saved progress: offer to take it along. It passes from this tab to the new one, on this device only. */
(function () {
  var s = document.currentScript.dataset, keys = s.keys.split(' '), to = location.search + location.hash, saved = {}, any = false, done = false;
  try { done = localStorage.getItem('moved.' + s.app) === '1'; keys.forEach(function (k) { var v = localStorage.getItem(k); if (v !== null) { saved[k] = v; any = true; } }); } catch (e) {}
  if (!any || done) { location.replace(s.to + '/' + to); return; }
  addEventListener('DOMContentLoaded', function () {
    document.body.innerHTML = '<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#f3f1ec;color:#1d1b18;font:18px/1.5 system-ui,sans-serif}main{max-width:460px;padding:28px}h1{font-size:30px;line-height:1.15;margin:0 0 10px}button,a{display:inline-block;font:600 17px system-ui,sans-serif;padding:13px 20px;border:0;border-radius:8px;margin:16px 8px 0 0;cursor:pointer}button{background:#1d1b18;color:#fff}a{color:inherit}</style><main><h1></h1><p>Your progress is saved in this browser under the old link. I can bring it with you.</p><button>Take my progress</button><a>Open without it</a></main>';
    document.querySelector('h1').textContent = s.name + ' has its own address now'; document.querySelector('a').href = s.to + '/' + to;
    document.querySelector('button').onclick = function () { window.open(s.to + '/carry.html', '_blank'); };
  });
  addEventListener('message', function (e) { if (e.origin !== s.to || !e.data) return; if (e.data.ready === s.app) e.source.postMessage({ app: s.app, saved: saved, to: to }, e.origin); if (e.data.moved) { try { localStorage.setItem('moved.' + s.app, '1'); } catch (x) {} document.querySelector('p').textContent = 'Done. Your progress is in the new tab, and this link goes straight there from now on.'; document.querySelector('button').remove(); document.querySelector('a').textContent = 'Open ' + s.name; } });
})();
