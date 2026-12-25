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
          '<a class="btn btn-gold" href="stores.html">كل المتاجر</a></div></div>';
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
    if (storeMatch && self && self.verified) {
      var sh2 = document.querySelector('h1');
      if (sh2 && !sh2.querySelector('.verified-badge')) {
        var vb = document.createElement('span');
        vb.className = 'verified-badge';
        vb.textContent = '\u2713 \u0645\u0648\u062b\u0651\u0642';
        vb.setAttribute('data-en', 'Verified');
        vb.title = '\u0645\u062a\u062c\u0631 \u0645\u0648\u062b\u0651\u0642 \u0645\u0646 \u0641\u0631\u064a\u0642 \u0648\u0635\u0644\u0629';
        sh2.appendChild(vb);
      }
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
      var card = links[i].closest('article, .store-card, .prod-card, li, .offer-card');
      if (ov && ov.hidden) {
        if (card) card.style.display = 'none';
      }
      if (ov && ov.verified && m[1] === 'store' && card && !card.querySelector('.verified-badge')) {
        var meta = card.querySelector('.store-meta') || card.querySelector('.store-body') || card;
        var cb = document.createElement('span');
        cb.className = 'verified-badge';
        cb.textContent = '\u2713 \u0645\u0648\u062b\u0651\u0642';
        cb.setAttribute('data-en', 'Verified');
        meta.appendChild(cb);
      }
    }
  }

  fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
    if (!data || !data.documents) return;
    var map = {};
    data.documents.forEach(function (d) {
      var id = d.name.split('/').pop();
      var f = d.fields || {};
      map[id] = { hidden: fieldVal(f, 'hidden'), name_ar: fieldVal(f, 'name_ar'), price: fieldVal(f, 'price'), verified: fieldVal(f, 'verified') };
    });
    if (Object.keys(map).length) apply(map);
  }).catch(function () {});
})();

/* WASLA — وضع النماذج: المتاجر التجريبية تتعلّم «نموذج» ويتشال منها أي رقم تواصل مولّد */
(function () {
  var DEMO = /9665551204(5[1-9]|6[0-5])/;
  var st = document.createElement('style');
  st.textContent = '.wasla-demo-badge{background:#FFF3D6;color:#7A5A12;border:1px solid #E4CE95;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700;display:inline-block;line-height:1.7}'
    + '.wasla-demo-note{margin:0 0 18px;padding:12px 16px;border-radius:14px;background:#FFF8E6;border:1px solid #EBD9A6;color:#6B4E12;font-size:14px;line-height:1.9}';
  document.head.appendChild(st);

  function badge(txt) { var s = document.createElement('span'); s.className = 'wasla-demo-badge'; s.textContent = txt || 'نموذج'; return s; }
  function isDemo(a) { var h = a.getAttribute('href') || ''; return DEMO.test(h); }
  function strip(root) {
    var hit = false;
    root.querySelectorAll('a[href*="wa.me/"],a[href^="tel:"]').forEach(function (a) {
      if (isDemo(a)) { a.remove(); hit = true; }
    });
    return hit;
  }

  function run() {
    // بطاقات المتاجر (الرئيسية / المتاجر / العروض / الأحياء / التصنيفات)
    document.querySelectorAll('.store-card, .offer-card, .prod-card, article').forEach(function (card) {
      var wa = card.querySelector('a[href*="wa.me/"]');
      if (!wa || !DEMO.test(wa.getAttribute('href'))) return;
      strip(card);
      var name = card.querySelector('.store-name, h3');
      if (name && !name.querySelector('.wasla-demo-badge')) { name.appendChild(document.createTextNode(' ')); name.appendChild(badge('نموذج')); }
      var tags = card.querySelector('.store-tags');
      if (tags && !tags.querySelector('.wasla-demo-badge')) tags.appendChild(badge('نموذج عرض'));
    });

    // صفحة متجر أو منتج تجريبي
    var demoLink = document.querySelector('a[href*="wa.me/9665551204"],a[href^="tel:+9665551204"],a[href^="tel:9665551204"]');
    if (demoLink) {
      strip(document);
      var hero = document.querySelector('.store-hero h1') || document.querySelector('main h1');
      if (hero && !document.getElementById('waslaDemoNote')) {
        var p = document.createElement('p');
        p.id = 'waslaDemoNote';
        p.className = 'wasla-demo-note';
        p.textContent = 'ده نموذج توضيحي لشكل صفحة المتجر — المتجر مش مسجّل ولا شغّال على وصلة، والبيانات المعروضة للعرض فقط.';
        hero.parentNode.insertBefore(p, hero.nextSibling);
        var gold = document.querySelector('.store-hero .badge');
        if (gold && gold.parentNode) gold.parentNode.insertBefore(badge('نموذج'), gold.nextSibling);
      }
      document.querySelectorAll('script[type="application/ld+json"]').forEach(function (s) {
        if (DEMO.test(s.textContent)) { try { var o = JSON.parse(s.textContent); delete o.telephone; s.textContent = JSON.stringify(o); } catch (e) {} }
      });
    }

    // روابط صفحة التاجر للمتاجر الحقيقية المعتمدة (Firestore)
    document.querySelectorAll('[data-store-id]').forEach(function (card) {
      if (card.dataset.waslaLinked) return;
      var id = card.getAttribute('data-store-id');
      var nameEl = card.querySelector('.store-name');
      if (!id || !nameEl || nameEl.querySelector('a')) return;
      var a = document.createElement('a');
      a.href = '/store.html?id=' + encodeURIComponent(id);
      a.style.cssText = 'color:inherit;text-decoration:none';
      a.textContent = nameEl.textContent;
      nameEl.textContent = '';
      nameEl.appendChild(a);
      card.dataset.waslaLinked = '1';
      card.style.cursor = 'pointer';
      card.addEventListener('click', function (e) {
        if (e.target.closest('a,button')) return;
        location.href = a.href;
      });
    });
  }

  run();
  setTimeout(run, 1200);
  setTimeout(run, 3000);
  var grid = document.getElementById('grid');
  if (grid && window.MutationObserver) { new MutationObserver(function () { run(); }).observe(grid, { childList: true, subtree: true }); }
})();
