/* WASLA — طبقة تعديلات الأدمن: إخفاء/تعديل متجر أو منتج بدون إعادة بناء الموقع */
(function () {
  var cfg = window.WASLA_FIREBASE || {};
  if (!cfg.projectId || !cfg.apiKey) return;
  var url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(cfg.projectId) +
            '/databases/(default)/documents/overrides?key=' + encodeURIComponent(cfg.apiKey) + '&pageSize=300';

  function fieldVal(f, k) {
    var v = f && f[k];
    if (!v) return undefined;
    if (v.booleanValue !== undefined) return v.booleanValue;
    if (v.stringValue !== undefined) return v.stringValue;
    if (v.integerValue !== undefined) return Number(v.integerValue);
    if (v.doubleValue !== undefined) return Number(v.doubleValue);
    return undefined;
  }

  function apply(map) {
    var path = location.pathname;
    var storeMatch = path.match(/\/store-([a-z0-9\-]+)\.html$/);
    var prodMatch = path.match(/\/product-([a-z0-9\-]+)\.html$/);

    var self = storeMatch ? map['store:' + storeMatch[1]] : (prodMatch ? map['product:' + prodMatch[1]] : null);
    if (self && self.hidden) {
      var main = document.querySelector('main');
      if (main) {
        main.innerHTML = '<div class="wrap" style="padding-block:60px"><div class="empty">' +
          '<h3>هذا المحتوى غير متاح حاليًا</h3>' +
          '<p>الصفحة اتشالت من الدليل. تصفح باقي المتاجر من الصفحة الرئيسية.</p>' +
          '<a class="btn btn-gold" href="/wasla/stores.html">كل المتاجر</a></div></div>';
      }
      document.title = 'غير متاح — وصلة';
      return;
    }

    if (prodMatch && self) {
      var h1 = document.querySelector('h1');
      if (self.name_ar && h1) h1.textContent = self.name_ar;
      if (self.price) {
        var priceEl = document.querySelector('.pdp-price');
        if (priceEl) priceEl.textContent = Number(self.price).toLocaleString('en-US') + ' ر.س';
      }
    }
    if (storeMatch && self && self.name_ar) {
      var sh = document.querySelector('h1');
      if (sh) sh.textContent = self.name_ar;
    }

    var offEls = document.querySelectorAll('[data-offer]');
    for (var j = 0; j < offEls.length; j++) {
      var oid = offEls[j].getAttribute('data-offer');
      var ov2 = map['offer:' + oid];
      if (ov2 && ov2.hidden) offEls[j].style.display = 'none';
    }

    var links = document.querySelectorAll('a[href*="/store-"], a[href*="/product-"]');
    for (var i = 0; i < links.length; i++) {
      var m = links[i].getAttribute('href').match(/\/(store|product)-([a-z0-9\-]+)\.html/);
      if (!m) continue;
      var key = (m[1] === 'store' ? 'store:' : 'product:') + m[2];
      var ov = map[key];
      if (ov && ov.hidden) {
        var card = links[i].closest('article, .store-card, .prod-card, li, .offer-card');
        if (card) card.style.display = 'none';
      }
    }
  }

  fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
    if (!data || !data.documents) return;
    var map = {};
    data.documents.forEach(function (d) {
      var id = d.name.split('/').pop();
      var f = d.fields || {};
      map[id] = { hidden: fieldVal(f, 'hidden'), name_ar: fieldVal(f, 'name_ar'), price: fieldVal(f, 'price') };
    });
    if (Object.keys(map).length) apply(map);
  }).catch(function () {});
})();
