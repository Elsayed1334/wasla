/* WASLA app.js */
(function () {
  'use strict';
  var LS_LANG = 'wasla_lang';
  var LS_FAV = 'wasla_favs';
  var html = document.documentElement;

  /* ---------- language ---------- */
  var EN = {
    'search.ph': 'Search stores or products…',
    'nav.home': 'Home', 'nav.stores': 'Stores', 'nav.offers': 'Offers', 'nav.favs': 'Saved',
    'btn.save': 'Save', 'btn.saved': 'Saved', 'btn.share': 'Share', 'btn.directions': 'Directions',
    'btn.whatsapp': 'WhatsApp', 'btn.call': 'Call',
    'store.products': 'Products', 'store.offers': 'Offers', 'store.about': 'About the store',
    'store.hours': 'Working hours', 'store.today': 'Today', 'store.address': 'Address',
    'store.contact': 'Contact', 'store.social': 'Social', 'store.demo': 'Demo data',
    'pdp.availability': 'Availability', 'pdp.store': 'Sold by', 'pdp.related': 'You may also like',
    'pdp.inquiry': 'Ask about this product on WhatsApp',
    'fav.empty': 'Nothing saved yet', 'fav.emptyText': 'Tap the heart on any store or product to keep it here.',
    'fav.stores': 'Stores', 'fav.products': 'Products',
    'res.count': 'stores', 'res.none': 'No results', 'res.noneText': 'Try another word, or clear the filters.',
    'toast.copied': 'Link copied'
  };


  // Latin initials for store monograms in English mode
  var STORE_EN = {
    'bait-alkhashab': 'B', 'bait-almandi': 'B', 'computer-world': 'C', 'hail-tech': 'H',
    'khat-altool': 'K', 'lamsat-hail': 'L', 'louz-sweets': 'L', 'nakheel-fashion': 'N',
    'north-audio': 'N', 'raha-furniture': 'R', 'rimal-boutique': 'R', 'sidra-furnishings': 'S',
    'umm-abdullah-abayas': 'U', 'umm-faisal-cakes': 'U', 'wadi-hail-honey': 'W'
  };
  function storeInitials(isEn) {
    var cards = document.querySelectorAll('.store-link');
    for (var i = 0; i < cards.length; i++) {
      var a = cards[i];
      var m = /store-([a-z0-9-]+)\.html/.exec(a.getAttribute('href') || '');
      var el = a.querySelector('.store-logo');
      if (!m || !el) continue;
      if (el.getAttribute('data-ar-l') === null) el.setAttribute('data-ar-l', el.textContent.trim());
      el.textContent = (isEn && STORE_EN[m[1]]) ? STORE_EN[m[1]] : el.getAttribute('data-ar-l');
    }
    var lg = document.querySelector('.store-logo-lg');
    if (lg) {
      var mm = /store-([a-z0-9-]+)/.exec(location.pathname);
      if (lg.getAttribute('data-ar-l') === null) lg.setAttribute('data-ar-l', lg.textContent.trim());
      lg.textContent = (isEn && mm && STORE_EN[mm[1]]) ? STORE_EN[mm[1]] : lg.getAttribute('data-ar-l');
    }
  }


  // leftover store-page strings that have no data-en attribute
  var XTRA_EN = {
    'مفيش تقييمات معتمدة لسه.': 'No verified reviews yet.',
    'بيانات تجريبية للعرض': 'Demo data for preview',
    '© 2026 وصلة — كل الأسواق.. في وصلة واحدة': '© 2026 Wasla — every market, one link'
  };
  function extraStrings(isEn) {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var v = n.nodeValue;
      if (!v || !/[\u0600-\u06FF]/.test(v)) continue;
      var t = v.trim(), en = XTRA_EN[t];
      if (isEn && en) { if (t === en) continue; if (n.__arX === undefined) n.__arX = v; n.nodeValue = v.replace(t, en); }
      else if (!isEn && n.__arX !== undefined) { n.nodeValue = n.__arX; }
      else if (isEn && v.indexOf('،') > -1) { if (n.__arX === undefined) n.__arX = v; n.nodeValue = v.replace(/،/g, ','); }
    }
  }

  var __xt = null;
  function watchExtra(isEn) {
    if (__xt) { __xt.disconnect(); __xt = null; }
    __xt = new MutationObserver(function () {
      clearTimeout(__xt._t);
      __xt._t = setTimeout(function () { extraStrings(isEn); }, 80);
    });
    __xt.observe(document.body, { childList: true, subtree: true });
  }

  function applyLang(lang) {
    var isEn = lang === 'en';
    html.setAttribute('lang', isEn ? 'en' : 'ar');
    html.setAttribute('dir', isEn ? 'ltr' : 'rtl');
    html.classList.toggle('lang-en', isEn);
    var els = document.querySelectorAll('[data-en]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.dataset.ar) el.dataset.ar = el.textContent;
      el.textContent = isEn ? el.dataset.en : el.dataset.ar;
    }
    var ph = document.querySelectorAll('[data-en-ph]');
    for (var j = 0; j < ph.length; j++) {
      var p = ph[j];
      if (!p.dataset.arPh) p.dataset.arPh = p.getAttribute('placeholder') || '';
      p.setAttribute('placeholder', isEn ? p.dataset.enPh : p.dataset.arPh);
    }
    var ar = document.querySelectorAll('[data-en-aria]');
    for (var k = 0; k < ar.length; k++) {
      var a = ar[k];
      if (!a.dataset.arAria) a.dataset.arAria = a.getAttribute('aria-label') || '';
      a.setAttribute('aria-label', isEn ? a.dataset.enAria : a.dataset.arAria);
    }
    storeInitials(isEn);
    extraStrings(isEn);
    watchExtra(isEn);
    var tgl = document.querySelectorAll('.lang-toggle .lbl');
    for (var t = 0; t < tgl.length; t++) tgl[t].textContent = isEn ? 'عربي' : 'EN';
    try { localStorage.setItem(LS_LANG, lang); } catch (e) {}
    document.dispatchEvent(new CustomEvent('wasla:lang', { detail: lang }));
  }

  var savedLang = 'ar';
  try { savedLang = localStorage.getItem(LS_LANG) || 'ar'; } catch (e) {}
  applyLang(savedLang);

  document.addEventListener('click', function (e) {
    var t = e.target.closest('.lang-toggle');
    if (t) {
      e.preventDefault();
      applyLang(html.getAttribute('lang') === 'ar' ? 'en' : 'ar');
    }
  });

  function t(key) {
    if (html.getAttribute('lang') === 'en' && EN[key]) return EN[key];
    return null;
  }
  window.WASLA = { t: t, lang: function () { return html.getAttribute('lang'); } };

  /* ---------- favorites ---------- */
  function readFavs() {
    try { return JSON.parse(localStorage.getItem(LS_FAV)) || { stores: [], products: [] }; }
    catch (e) { return { stores: [], products: [] }; }
  }
  function writeFavs(f) {
    try { localStorage.setItem(LS_FAV, JSON.stringify(f)); } catch (e) {}
  }
  function favKey(el) {
    var kind = el.getAttribute('data-fav-kind');
    var id = el.getAttribute('data-fav-id');
    return kind && id ? kind + ':' + id : null;
  }
  function paintFavs() {
    var f = readFavs();
    var btns = document.querySelectorAll('[data-fav-kind]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var kind = b.getAttribute('data-fav-kind');
      var id = b.getAttribute('data-fav-id');
      var on = (f[kind + 's'] || []).indexOf(id) > -1;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var label = b.querySelector('[data-fav-label]');
      if (label) {
        label.textContent = on
          ? (html.getAttribute('lang') === 'en' ? 'Saved' : 'محفوظ')
          : (html.getAttribute('lang') === 'en' ? 'Save' : 'حفظ');
      }
    }
    var total = (f.stores || []).length + (f.products || []).length;
    var badges = document.querySelectorAll('.fav-count');
    for (var j = 0; j < badges.length; j++) {
      badges[j].textContent = total > 99 ? '99+' : String(total);
      badges[j].setAttribute('data-show', total ? '1' : '0');
    }
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-fav-kind]');
    if (!btn) return;
    e.preventDefault();
    var kind = btn.getAttribute('data-fav-kind');
    var id = btn.getAttribute('data-fav-id');
    var f = readFavs();
    var list = f[kind + 's'] || (f[kind + 's'] = []);
    var i = list.indexOf(id);
    if (i > -1) list.splice(i, 1); else list.push(id);
    writeFavs(f);
    paintFavs();
    document.dispatchEvent(new CustomEvent('wasla:favs'));
  });
  paintFavs();

  /* ---------- share ---------- */
  document.addEventListener('click', function (e) {
    var s = e.target.closest('[data-share]');
    if (!s) return;
    e.preventDefault();
    var url = s.getAttribute('data-share') || location.href;
    if (navigator.share) {
      navigator.share({ title: document.title, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () { toast(html.getAttribute('lang') === 'en' ? 'Link copied' : 'تم نسخ الرابط'); });
    }
  });

  function toast(msg) {
    var el = document.createElement('div');
    el.textContent = msg;
    el.style.cssText = 'position:fixed;inset-inline:0;bottom:88px;margin-inline:auto;width:max-content;max-width:90vw;background:#0E2A5A;color:#fff;padding:10px 18px;border-radius:999px;font-size:13.5px;z-index:200;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);opacity:0;transition:opacity .2s';
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.style.opacity = '1'; });
    setTimeout(function () {
      el.style.opacity = '0';
      setTimeout(function () { el.remove(); }, 220);
    }, 1800);
  }

  /* ---------- open / closed ---------- */
  function isOpen(hours, always) {
    if (always) return true;
    if (!hours) return false;
    var now = new Date();
    var day = String(now.getDay());
    var range = hours[day];
    if (!range) return false;
    var mins = now.getHours() * 60 + now.getMinutes();
    function toMin(s) { var p = s.split(':'); return (+p[0]) * 60 + (+p[1]); }
    var o = toMin(range[0]), c = toMin(range[1]);
    if (c <= o) return mins >= o || mins < c;
    return mins >= o && mins < c;
  }
  function paintOpen() {
    var nodes = document.querySelectorAll('span[data-hours]');
    var en = html.getAttribute('lang') === 'en';
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var hours;
      try { hours = JSON.parse(n.getAttribute('data-hours')); } catch (e) { hours = null; }
      var open = isOpen(hours, n.getAttribute('data-24h') === '1');
      n.textContent = '';
      var b = document.createElement('span');
      b.className = 'badge ' + (open ? 'badge-ok' : 'badge-off');
      b.innerHTML = '<span class="dot"></span>' + (open ? (en ? 'Open now' : 'مفتوح الآن') : (en ? 'Closed now' : 'مغلق الآن'));
      n.appendChild(b);
    }
    var todayRow = document.querySelector('[data-today-row]');
    if (todayRow) {
      var rows = document.querySelectorAll('.hours-row[data-day]');
      for (var r = 0; r < rows.length; r++) {
        rows[r].classList.toggle('today', rows[r].getAttribute('data-day') === String(new Date().getDay()));
      }
    }
  }
  paintOpen();
  document.addEventListener('wasla:lang', paintOpen);

  /* ---------- offer end dates ---------- */
  function daysTo(iso) {
    if (!iso) return 999;
    var p = iso.split('-');
    var end = new Date(+p[0], +p[1] - 1, +p[2]);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((end - today) / 86400000);
  }
  function paintEnds() {
    var en = html.getAttribute('lang') === 'en';
    var nodes = document.querySelectorAll('.ends-chip[data-ends]');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i], d = daysTo(n.getAttribute('data-ends')), txt;
      n.classList.remove('warn', 'done');
      if (d < 0) { txt = en ? 'Offer ended' : 'انتهى العرض'; n.classList.add('done'); }
      else if (d === 0) { txt = en ? 'Ends today' : 'ينتهي اليوم'; n.classList.add('warn'); }
      else if (d === 1) { txt = en ? 'Ends tomorrow' : 'ينتهي غدًا'; n.classList.add('warn'); }
      else if (d === 2) { txt = en ? '2 days left' : 'باقي يومين'; n.classList.add('warn'); }
      else {
        txt = en ? d + ' days left' : (d <= 10 ? 'باقي ' + d + ' أيام' : 'باقي ' + d + ' يوم');
        if (d <= 3) n.classList.add('warn');
      }
      n.textContent = txt;
      var card = n.closest('.offer-card');
      if (card) card.classList.toggle('is-ended', d < 0);
    }
  }
  paintEnds();
  document.addEventListener('wasla:lang', paintEnds);

  /* ---------- reveal on scroll ---------- */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- cart ---------- */
  var LS_CART = 'wasla_cart';
  function cartItems() { try { return JSON.parse(localStorage.getItem(LS_CART)) || []; } catch (e) { return []; } }
  function saveCart(list) { try { localStorage.setItem(LS_CART, JSON.stringify(list)); } catch (e) {} paintCart(); }
  function paintCart() {
    var n = cartItems().reduce(function (a, x) { return a + (x.qty || 1); }, 0);
    var badges = document.querySelectorAll('.cart-count');
    for (var i = 0; i < badges.length; i++) {
      badges[i].textContent = n;
      badges[i].setAttribute('data-show', n > 0 ? '1' : '0');
    }
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-cart-add]');
    if (!btn) return;
    var slug = btn.getAttribute('data-cart-slug');
    var list = cartItems();
    var found = null;
    for (var i = 0; i < list.length; i++) { if (list[i].slug === slug) { found = list[i]; break; } }
    if (found) { found.qty = (found.qty || 1) + 1; }
    else {
      list.push({
        slug: slug,
        name: btn.getAttribute('data-cart-name') || '',
        price: Number(btn.getAttribute('data-cart-price')) || 0,
        store: btn.getAttribute('data-cart-store') || '',
        storeName: btn.getAttribute('data-cart-storename') || '',
        qty: 1
      });
    }
    saveCart(list);
    var old = btn.innerHTML;
    btn.innerHTML = '<span>تمت الإضافة ✓</span>';
    setTimeout(function () { btn.innerHTML = old; }, 1400);
  });
  window.WASLA_CART = { items: cartItems, save: saveCart, paint: paintCart };
  paintCart();
})();
/* ---------- PWA: service worker + install bar ---------- */
(function(){
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('/wasla/sw.js',{scope:'/wasla/'}).catch(function(){});
  }
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if(standalone) return;
  try{ if(localStorage.getItem('wasla_install_off')==='1') return; }catch(e){}
  var deferred=null, shown=false;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent||'');
  function close(){
    var bar=document.getElementById('installBar');
    if(bar && bar.parentNode) bar.parentNode.removeChild(bar);
    try{ localStorage.setItem('wasla_install_off','1'); }catch(e){}
  }
  function show(installable){
    if(shown) return; shown=true;
    var bar=document.createElement('div');
    bar.id='installBar';
    bar.setAttribute('role','dialog');
    var EN = document.documentElement.getAttribute('lang') === 'en';
    bar.innerHTML='<div class="ib-ico">'+(EN?'W':'و')+'</div>'+
      '<div class="ib-txt"><b>'+(EN?'Install Wasla on your phone':'ثبّت وصلة على جوالك')+'</b><span>'+
      (installable ? (EN?'Opens like an app, without the browser, and loads faster.'
                        : 'تفتح زي التطبيق من غير متصفح، وأسرع في الفتح.')
                   : (EN?'In Safari: the Share button, then "Add to Home Screen".'
                        : 'من سفاري: زر المشاركة ← «إضافة إلى الشاشة الرئيسية».'))+
      '</span></div>'+
      (installable ? '<button class="ib-go" type="button">'+(EN?'Install':'تثبيت')+'</button>' : '')+
      '<button class="ib-no" type="button" aria-label="'+(EN?'Close':'إغلاق')+'">×</button>';
    document.body.appendChild(bar);
    var go=bar.querySelector('.ib-go');
    if(go) go.addEventListener('click',function(){
      if(!deferred) return;
      deferred.prompt();
      deferred.userChoice.then(function(){ deferred=null; close(); });
    });
    bar.querySelector('.ib-no').addEventListener('click',close);
  }
  window.addEventListener('beforeinstallprompt',function(e){
    e.preventDefault(); deferred=e; show(true);
  });
  if(isIOS) setTimeout(function(){ show(false); }, 4000);
})();
