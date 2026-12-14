/* WASLA — شريط الإعلانات: يقرأ الإعلانات المقبولة وغير المنتهية من Firestore (٥ خانات كحد أقصى) */
(function () {
  var host = document.getElementById('adsBar');
  if (!host) return;
  var cfg = window.WASLA_FIREBASE || {};
  var key = cfg.apiKey, project = cfg.projectId;
  if (!key || !project) return;

  var style = document.createElement('style');
  style.textContent =
    '#adsBar{display:none;background:#0E2A5A;color:#fff;padding:8px 0}' +
    '#adsBar.on{display:block}' +
    '#adsBar .ads-in{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;padding:0 12px}' +
    '#adsBar .ads-in::-webkit-scrollbar{display:none}' +
    '#adsBar .slot{flex:0 0 auto;display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.10);border:1px solid rgba(211,165,60,.55);border-radius:12px;padding:7px 11px;text-decoration:none;color:#fff;max-width:280px}' +
    '#adsBar .slot b{font-size:13px;font-weight:700;white-space:nowrap}' +
    '#adsBar .slot span{font-size:12px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px}' +
    '#adsBar .tag{font-size:10px;background:#D3A53C;color:#0E2A5A;border-radius:6px;padding:1px 5px;font-weight:700}';
  document.head.appendChild(style);

  var url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(project) +
            '/databases/(default)/documents:runQuery?key=' + encodeURIComponent(key);
  var body = {
    structuredQuery: {
      from: [{ collectionId: 'ads' }],
      where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'approved' } } },
      limit: 30
    }
  };

  function val(f, k, dflt) {
    var v = f[k];
    if (!v) return dflt;
    return v.stringValue != null ? v.stringValue
         : v.integerValue != null ? Number(v.integerValue)
         : v.doubleValue != null ? Number(v.doubleValue) : dflt;
  }

  function render(ads) {
    var inner = document.createElement('div');
    inner.className = 'ads-in';
    ads.forEach(function (a) {
      var el = document.createElement(a.link ? 'a' : 'div');
      el.className = 'slot';
      if (a.link) { el.href = a.link; el.target = '_blank'; el.rel = 'noopener sponsored'; }
      var tag = document.createElement('i'); tag.className = 'tag'; tag.textContent = 'إعلان';
      var b = document.createElement('b'); b.textContent = a.title || 'متجر';
      var s = document.createElement('span'); s.textContent = a.text || '';
      el.appendChild(tag); el.appendChild(b);
      if (a.text) el.appendChild(s);
      inner.appendChild(el);
    });
    host.innerHTML = '';
    host.appendChild(inner);
    host.classList.add('on');
  }

  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) {
      var now = Date.now();
      var ads = (rows || []).filter(function (r) { return r && r.document; }).map(function (r) {
        var f = r.document.fields || {};
        return {
          title: val(f, 'title', ''), text: val(f, 'text', ''), link: val(f, 'link', ''),
          amount: val(f, 'amount', 0), startsAt: val(f, 'startsAt', 0), endsAt: val(f, 'endsAt', 0)
        };
      }).filter(function (a) {
        return a.endsAt > now && (!a.startsAt || a.startsAt <= now);
      }).sort(function (a, b) { return b.amount - a.amount; }).slice(0, 5);
      if (ads.length) render(ads);
    })
    .catch(function () { /* الشريط يفضل مخفي لو الشبكة فشلت */ });
})();
