/* Off claude.ai there is no window.claude. Apps only use it to save files,
   so this stands in with a normal browser download. On claude.ai it does nothing. */
(function () {
  if (window.claude && typeof window.claude.use === 'function') return;
  var downloads = {
    save: function (o) {
      var data = o && o.data, name = (o && o.filename) || 'download';
      var blob = data instanceof Blob ? data : new Blob([data == null ? '' : data]);
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return Promise.resolve({ ok: true });
    }
  };
  window.claude = { use: function (n) { return Promise.resolve(n === 'downloads' ? downloads : null); } };
})();
