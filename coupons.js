/* WASLA — coupons.js
 * أكواد خصم المتاجر: التاجر بيعمل كود من لوحة تحكمه، والعميل بيدخله في السلة على أول طلب.
 * ملف مستقل، بيتحمّل على account.html و cart.html من غير أي تعديل في HTML الناتج.
 *
 * التخزين: merchants/{uid}.codes + codeKeys (التاجر بس بيكتبها، والقراءة عامة)
 * الاستخدام: كل طلب فيه code / discount / subtotal / total + codesUsed
 */
(function () {
  'use strict';
  var cfg = window.WASLA_FIREBASE || {};
  if (!cfg.projectId || !cfg.apiKey) return;

  var SDK = 'https://www.gstatic.com/firebasejs/10.12.5/';
  var LS_CART = 'wasla_cart';
  var SS_CODE = 'wasla_code_applied';
  var MAX_CODE = 20;

  var bootP = null;
  function boot() {
    if (bootP) return bootP;
    bootP = (async function () {
      var A = await import(SDK + 'firebase-app.js');
      var FS = await import(SDK + 'firebase-firestore.js');
      var AU = await import(SDK + 'firebase-auth.js');
      var app = null;
      for (var i = 0; i < 40; i++) {
        if (A.getApps().length) { app = A.getApp(); break; }
        await sleep(150);
      }
      if (!app) app = A.initializeApp(window.WASLA_FIREBASE);
      var auth = AU.getAuth(app);
      if (!auth.currentUser) {
        await new Promise(function (resolve) {
          var stop = AU.onAuthStateChanged(auth, function () { stop(); resolve(); });
          setTimeout(resolve, 2500);
        });
      }
      return { A: A, FS: FS, AU: AU, auth: auth, db: FS.getFirestore(app) };
    })();
    return bootP;
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function money(n) { return (Number(n) || 0).toLocaleString('en-US') + ' ر.س'; }
  function esc(x) {
    return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.className = css;
    if (text != null) e.textContent = text;
    return e;
  }
  function msg(node, text, kind) {
    if (!node) return;
    node.textContent = text || '';
    node.className = 'form-msg ' + (kind || '');
    node.style.display = text ? 'block' : 'none';
  }
  function normCode(v) { return String(v || '').trim().toUpperCase().replace(/\s+/g, ''); }
  function readCart() {
    try { return JSON.parse(localStorage.getItem(LS_CART)) || []; } catch (e) { return []; }
  }
  function groupCart(list) {
    var g = {};
    list.forEach(function (it) { var k = it.store || 'store'; (g[k] = g[k] || []).push(it); });
    return g;
  }
  function sumList(list) {
    return (list || []).reduce(function (a, x) { return a + (Number(x.price) || 0) * (Number(x.qty) || 1); }, 0);
  }
  function codeValue(c) {
    return c.type === 'percent' ? (Number(c.value) || 0) + '%' : (Number(c.value) || 0) + ' ر.س';
  }
  function codeStatus(c) {
    if (c.active === false) return { txt: 'موقوف', cls: 'badge-off' };
    if (c.expiresAt && Date.now() > Number(c.expiresAt)) return { txt: 'منتهي', cls: 'badge-off' };
    if (Number(c.maxUses) > 0 && Number(c.usedCount || 0) >= Number(c.maxUses)) return { txt: 'خلص حدّه', cls: 'badge-off' };
    return { txt: 'شغال', cls: 'badge-ok' };
  }

  /* =======================================================================
   *  السلة: تطبيق الكود + إرسال الطلب
   * ===================================================================== */
  var cartState = { applied: null, fb: null, mounting: false };

  function discountFor(slug) {
    var a = cartState.applied;
    if (!a || a.storeSlug !== slug) return 0;
    var groups = groupCart(readCart());
    var sub = groups[slug] ? sumList(groups[slug]) : 0;
    var d = a.type === 'percent' ? Math.round(sub * (Number(a.value) || 0) / 100) : (Number(a.value) || 0);
    if (d < 0) d = 0;
    if (d > sub) d = sub;
    return d;
  }

  function rememberCode(code) {
    try { if (code) sessionStorage.setItem(SS_CODE, code); else sessionStorage.removeItem(SS_CODE); } catch (e) {}
  }
  function recallCode() { try { return sessionStorage.getItem(SS_CODE) || ''; } catch (e) { return ''; } }

  function refreshCartTotals() {
    var totalEl = document.getElementById('cartTotal');
    var discRow = document.getElementById('wsDiscRow');
    var finalRow = document.getElementById('wsFinalRow');
    if (!totalEl || !discRow || !finalRow) return;
    var list = readCart();
    var groups = groupCart(list);
    var sub = sumList(list);
    if (cartState.applied && !groups[cartState.applied.storeSlug]) {
      cartState.applied = null;
      rememberCode('');
      msg(document.getElementById('wsCodeMsg'), 'الكود اتشال لأن منتجات المتجر مش في سلتك.', 'warn');
    }
    var disc = cartState.applied ? discountFor(cartState.applied.storeSlug) : 0;
    var input = document.getElementById('wsCodeInput');
    var clearBtn = document.getElementById('wsCodeClear');
    if (input) input.value = cartState.applied ? cartState.applied.code : '';
    if (clearBtn) clearBtn.style.display = cartState.applied ? '' : 'none';
    var sendOrig = document.getElementById('ordSend');
    var sendMine = document.getElementById('wsSend');
    if (sendOrig && sendMine) {
      sendOrig.style.display = cartState.applied ? 'none' : '';
      sendMine.style.display = cartState.applied ? '' : 'none';
    }
    if (disc > 0) {
      discRow.style.display = 'flex';
      finalRow.style.display = 'flex';
      document.getElementById('wsDiscLbl').textContent = 'الخصم (كود ' + cartState.applied.code + ')';
      document.getElementById('wsDiscVal').textContent = '− ' + money(disc);
      document.getElementById('wsFinalVal').textContent = money(Math.max(0, sub - disc));
    } else {
      discRow.style.display = 'none';
      finalRow.style.display = 'none';
    }
  }

  /* التحقق: وجود الكود، حالته، صلاحيته، المتجر، أقل مبلغ، ومرة واحدة لكل عميل */
  async function verifyCode(raw) {
    var code = normCode(raw);
    if (!code) return { ok: false, msg: 'اكتب الكود الأول.' };
    if (code.length > MAX_CODE) return { ok: false, msg: 'الكود أطول من اللازم.' };
    var fb = cartState.fb || (cartState.fb = await boot());
    var FS = fb.FS, db = fb.db;
    var user = fb.auth.currentUser;
    if (!user) return { ok: false, needAuth: true, msg: 'لازم تدخل بحسابك الأول عشان نتحقق من الكود ونمنع استخدامه مرتين.' };

    var snap = await FS.getDocs(FS.query(FS.collection(db, 'merchants'), FS.where('codeKeys', 'array-contains', code)));
    var hit = null, c = null;
    snap.forEach(function (d) {
      var data = d.data() || {};
      var arr = Array.isArray(data.codes) ? data.codes : [];
      for (var i = 0; i < arr.length; i++) {
        if (normCode(arr[i].code) === code) {
          hit = { uid: d.id, slug: data.storeSlug || '', storeName: data.storeName || '' };
          c = arr[i];
          break;
        }
      }
    });
    if (!hit || !c) return { ok: false, msg: 'الكود ده مش موجود. اتأكد من الحروف والأرقام تاني.' };
    if (c.active === false) return { ok: false, msg: 'الكود ده موقوف عند المتجر.' };
    if (c.expiresAt && Date.now() > Number(c.expiresAt)) return { ok: false, msg: 'الكود ده انتهت مدته.' };
    if (Number(c.maxUses) > 0 && Number(c.usedCount || 0) >= Number(c.maxUses)) return { ok: false, msg: 'الكود ده خلص عدد استخداماته.' };
    if (!hit.slug) return { ok: false, msg: 'المتجر لسه رابطش الكود بمتجره. اتواصل معاه.' };

    var groups = groupCart(readCart());
    if (!groups[hit.slug]) return { ok: false, msg: 'الكود ده لمتجر تاني مش موجود في سلتك.' };
    var sub = sumList(groups[hit.slug]);
    if (Number(c.minTotal) > 0 && sub < Number(c.minTotal)) {
      return { ok: false, msg: 'الكود يحتاج طلب بـ ' + money(c.minTotal) + ' على الأقل من المتجر ده.' };
    }

    var os = await FS.getDocs(FS.query(FS.collection(db, 'orders'), FS.where('uid', '==', user.uid)));
    var usedBefore = os.docs.some(function (d) {
      var o = d.data() || {};
      if (o.code && normCode(o.code) === code) return true;
      if (Array.isArray(o.codesUsed) && o.codesUsed.map(normCode).indexOf(code) >= 0) return true;
      return false;
    });
    if (usedBefore) return { ok: false, msg: 'انت استخدمت الكود ده قبل كده. الكود لأول طلب بس.' };

    var disc = c.type === 'percent' ? Math.round(sub * (Number(c.value) || 0) / 100) : (Number(c.value) || 0);
    if (disc > sub) disc = sub;
    if (!(disc > 0)) return { ok: false, msg: 'الكود مش بيعمل خصم على الطلب ده.' };
    return {
      ok: true,
      code: {
        code: code, type: c.type === 'amount' ? 'amount' : 'percent', value: Number(c.value) || 0,
        merchantUid: hit.uid, storeSlug: hit.slug, storeName: hit.storeName, discount: disc, subtotal: sub
      }
    };
  }

  async function applyCode(raw) {
    var btn = document.getElementById('wsCodeApply');
    var box = document.getElementById('wsCodeMsg');
    if (btn) btn.disabled = true;
    try {
      var r = await verifyCode(raw);
      if (!r.ok) {
        cartState.applied = null;
        rememberCode('');
        refreshCartTotals();
        msg(box, r.msg, 'err');
        if (r.needAuth) setTimeout(function () { location.href = '/wasla/login.html'; }, 1500);
        return;
      }
      var replaced = !!(cartState.applied && cartState.applied.code !== r.code.code);
      cartState.applied = r.code;
      rememberCode(r.code.code);
      refreshCartTotals();
      msg(box, 'تم تطبيق الكود ' + r.code.code + ' — خصم ' + money(discountFor(r.code.storeSlug)) + ' على ' + r.code.storeName + '.'
        + (replaced ? ' الكود الجديد بدل القديم، مفيش تجميع بين كودين.' : ''), 'ok');
    } catch (e) {
      msg(box, 'ما قدرنا نتحقق من الكود: ' + (e.code || e.message), 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function showOrderNotice(text, ok) {
    var m = document.getElementById('ordMsg');
    if (!m) return;
    m.className = 'notice';
    m.classList.remove('hide');
    m.style.borderColor = ok ? 'var(--gold)' : '#c0392b';
    m.textContent = text;
  }

  async function sendOrder() {
    var list = readCart();
    if (!list.length) return;
    var nameEl = document.getElementById('ordName');
    var phoneEl = document.getElementById('ordPhone');
    var noteEl = document.getElementById('ordNote');
    var name = nameEl ? nameEl.value.trim() : '';
    var phone = phoneEl ? phoneEl.value.trim() : '';
    var note = noteEl ? noteEl.value.trim() : '';
    if (!name || !phone) { showOrderNotice('اكتب اسمك ورقم جوالك الأول.', false); return; }
    if (!/^05\d{8}$/.test(phone)) { showOrderNotice('رقم الجوال لازم يبدأ بـ 05 ويكون 10 أرقام.', false); return; }
    var fb = cartState.fb || (cartState.fb = await boot());
    var user = fb.auth.currentUser;
    if (!user) {
      showOrderNotice('لازم تدخل بحسابك الأول عشان نبعت الطلب ونقدر نتابعه معاك.', false);
      setTimeout(function () { location.href = '/wasla/login.html'; }, 1400);
      return;
    }
    var btn = document.getElementById('wsSend');
    if (btn) btn.disabled = true;
    var usedCode = null;
    try {
      if (cartState.applied) {
        var chk = await verifyCode(cartState.applied.code);
        if (!chk.ok) {
          cartState.applied = null;
          rememberCode('');
          refreshCartTotals();
          msg(document.getElementById('wsCodeMsg'), chk.msg, 'err');
          if (btn) btn.disabled = false;
          return;
        }
        usedCode = chk.code;
      }
      var groups = groupCart(list);
      var made = 0;
      for (var slug in groups) {
        if (!Object.prototype.hasOwnProperty.call(groups, slug)) continue;
        var its = groups[slug].map(function (x) {
          return { slug: x.slug, name: x.name, price: Number(x.price) || 0, qty: Number(x.qty) || 1 };
        });
        var sub = sumList(groups[slug]);
        var disc = (usedCode && usedCode.storeSlug === slug) ? discountFor(slug) : 0;
        var payload = {
          uid: user.uid, email: user.email || '',
          storeSlug: slug, storeName: groups[slug][0].storeName || '',
          items: its, subtotal: sub, total: Math.max(0, sub - disc), currency: 'SAR',
          customerName: name, phone: phone, note: note,
          status: 'new', createdAt: Date.now()
        };
        if (disc > 0) {
          payload.code = usedCode.code;
          payload.codesUsed = [usedCode.code];
          payload.codeType = usedCode.type;
          payload.codeValue = usedCode.value;
          payload.discount = disc;
        }
        await fb.FS.addDoc(fb.FS.collection(fb.db, 'orders'), payload);
        made++;
      }
      try { localStorage.setItem(LS_CART, '[]'); } catch (e) {}
      cartState.applied = null;
      rememberCode('');
      var wrap = document.getElementById('cartWrap');
      var empty = document.getElementById('cartEmpty');
      if (wrap) wrap.classList.add('hide');
      if (empty) empty.classList.remove('hide');
      showOrderNotice('تم إرسال الطلب (' + made + ' طلب)' + (usedCode ? (' بكود الخصم ' + usedCode.code) : '')
        + '. المتجر هيتواصل معاك على ' + phone + ' لتأكيد التوصيل.', true);
    } catch (e) {
      showOrderNotice('ما قدرنا نرسل الطلب: ' + (e.code || e.message), false);
      if (btn) btn.disabled = false;
    }
  }

  function mountCart() {
    if (cartState.mounting || document.getElementById('wsCouponBox')) return;
    if (document.getElementById('codeBox')) return; /* نسخة مدمجة في HTML موجودة بالفعل */
    var totalEl = document.getElementById('cartTotal');
    if (!totalEl || !totalEl.parentElement) return;
    cartState.mounting = true;
    var row = totalEl.parentElement;
    var label = row.querySelector('span');
    if (label) label.textContent = 'الإجمالي الفرعي';

    var box = el('div');
    box.id = 'wsCouponBox';
    box.style.cssText = 'margin-top:14px;border-top:1px solid #e6e0d4;padding-top:12px';
    box.innerHTML =
      '<label for="wsCodeInput" style="display:block;font-weight:600">عندك كود خصم من المتجر؟</label>' +
      '<div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">' +
        '<input id="wsCodeInput" class="input" style="flex:1;min-width:150px;letter-spacing:2px;text-transform:uppercase" placeholder="WASLA10" dir="ltr" autocomplete="off">' +
        '<button id="wsCodeApply" class="btn btn-gold" type="button">تطبيق</button>' +
        '<button id="wsCodeClear" class="btn btn-ghost" type="button" style="display:none">إلغاء الكود</button>' +
      '</div>' +
      '<div id="wsCodeMsg" class="form-msg" style="display:none" role="status" aria-live="polite"></div>' +
      '<div id="wsDiscRow" style="display:none;justify-content:space-between;color:#1f7a4d;margin-top:10px"><span id="wsDiscLbl">الخصم</span><strong id="wsDiscVal">0</strong></div>' +
      '<div id="wsFinalRow" style="display:none;justify-content:space-between;border-top:1px dashed #e6e0d4;padding-top:6px;margin-top:6px"><span>الإجمالي بعد الخصم</span><strong id="wsFinalVal">0</strong></div>' +
      '<p style="color:var(--muted);font-size:13px;margin:6px 0 0">كود واحد بس لكل طلب، وأول طلب لكل عميل من المتجر.</p>';
    row.parentNode.insertBefore(box, row.nextSibling);

    var sendOrig = document.getElementById('ordSend');
    if (sendOrig && !document.getElementById('wsSend')) {
      var mine = el('button', 'btn btn-gold', 'ابعت الطلب');
      mine.type = 'button';
      mine.id = 'wsSend';
      mine.style.display = 'none';
      sendOrig.parentNode.insertBefore(mine, sendOrig.nextSibling);
      mine.addEventListener('click', sendOrder);
    }

    document.getElementById('wsCodeApply').addEventListener('click', function () {
      applyCode(document.getElementById('wsCodeInput').value);
    });
    document.getElementById('wsCodeInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); applyCode(this.value); }
    });
    document.getElementById('wsCodeClear').addEventListener('click', function () {
      cartState.applied = null;
      rememberCode('');
      refreshCartTotals();
      msg(document.getElementById('wsCodeMsg'), 'اتشال الكود.', '');
    });

    new MutationObserver(refreshCartTotals).observe(totalEl, { childList: true, characterData: true, subtree: true });
    refreshCartTotals();
    var kept = recallCode();
    if (kept && readCart().length) applyCode(kept);
    cartState.mounting = false;
  }

  /* =======================================================================
   *  لوحة التاجر: تبويب «أكواد الخصم»
   * ===================================================================== */
  var dashP = null;

  function shareText(c, storeName) {
    var base = 'https://elsayed1334.github.io/wasla/';
    return 'عرض من ' + storeName + ' على وصلة 🎁\n'
      + 'كود الخصم: ' + c.code + '\n'
      + 'خصم ' + codeValue(c) + ' على أول طلب' + (Number(c.minTotal) > 0 ? (' فوق ' + (Number(c.minTotal) || 0) + ' ر.س') : '') + '.\n'
      + 'اطلب من هنا: ' + base;
  }

  function genCode() {
    var pool = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = '';
    for (var i = 0; i < 5; i++) out += pool.charAt(Math.floor(Math.random() * pool.length));
    return 'WS-' + out;
  }

  var dashOrders = null;

  /* يوضّح على كارت الطلب إنه اتخصم منه كود، للتاجر */
  function annotateOrders(orders) {
    var host = document.getElementById('ordersBody');
    if (!host || !orders || !orders.length) return;
    var cards = Array.prototype.slice.call(host.children).filter(function (n) {
      return n.tagName === 'DIV' && (n.textContent || '').indexOf('ر.س') >= 0;
    });
    cards.forEach(function (card) {
      if (card.querySelector('[data-ws-code]')) return;
      var txt = card.textContent || '';
      var hit = null;
      for (var i = 0; i < orders.length; i++) {
        var o = orders[i];
        if (!o.code) continue;
        if (txt.indexOf((Number(o.total) || 0) + ' ر.س') < 0) continue;
        if (o.phone && txt.indexOf(String(o.phone)) < 0) continue;
        hit = o; break;
      }
      if (!hit) return;
      var d = document.createElement('div');
      d.setAttribute('data-ws-code', '1');
      d.style.cssText = 'font-size:13px;color:#1f7a4d;font-weight:700';
      d.textContent = 'كود الخصم: ' + hit.code + ' — خصم ' + (Number(hit.discount) || 0) + ' ر.س'
        + (hit.subtotal ? (' (قبل الخصم ' + (Number(hit.subtotal) || 0) + ' ر.س)') : '');
      card.appendChild(d);
    });
  }

  async function loadDashOrders(fb, slug) {
    var snap = await fb.FS.getDocs(fb.FS.query(fb.FS.collection(fb.db, 'orders'), fb.FS.where('storeSlug', '==', slug)));
    dashOrders = snap.docs.map(function (d) { return d.data() || {}; });
    return dashOrders;
  }

  async function renderCodes() {
    var host = document.getElementById('wsCodesBody');
    if (!host) return;
    host.innerHTML = '<p style="color:var(--muted)">جاري تحميل الأكواد…</p>';
    try {
      var fb = await boot();
      var user = fb.auth.currentUser;
      if (!user) {
        host.innerHTML = '<div class="acct-empty"><h3>ادخل بحسابك</h3><p>الأكواد تظهر بعد تسجيل الدخول.</p></div>';
        return;
      }
      var FS = fb.FS, db = fb.db;
      var profSnap = await FS.getDoc(FS.doc(db, 'merchants', user.uid));
      var prof = profSnap.exists() ? profSnap.data() : null;
      var slug = prof && prof.storeSlug ? prof.storeSlug : null;
      if (!slug) {
        host.innerHTML = '<div class="acct-empty"><h3>اربط متجرك الأول</h3><p>'
          + 'من تبويب «الطلبات» اختر متجرك واضغط «اربط»، وبعدها تقدر تعمل أكواد خصم.</p></div>';
        return;
      }
      var storeName = (prof && prof.storeName) || slug;
      var codes = (prof && Array.isArray(prof.codes)) ? prof.codes.slice() : [];

      var orders = [];
      try { orders = await loadDashOrders(fb, slug); } catch (e) { orders = []; }
      annotateOrders(orders);
      var counts = {};
      orders.forEach(function (o) {
        if (o.code) {
          var k = normCode(o.code);
          counts[k] = (counts[k] || 0) + 1;
        }
      });
      var dirty = false;
      codes.forEach(function (c) {
        var n = counts[normCode(c.code)] || 0;
        if (Number(c.usedCount || 0) !== n) { c.usedCount = n; dirty = true; }
      });
      if (dirty) { try { await saveCodes(fb, codes); } catch (e) {} }

      var form = '<div class="panel" style="border:1px solid #e6e0d4;border-radius:14px;padding:14px;display:grid;gap:10px;margin-bottom:14px">'
        + '<h3 style="margin:0">كود جديد</h3>'
        + '<label>الكود'
        + '<div style="display:flex;gap:8px;margin-top:4px"><input id="wsCdCode" class="input" style="flex:1;letter-spacing:2px;text-transform:uppercase" placeholder="WASLA10" dir="ltr" autocomplete="off">'
        + '<button class="btn btn-ghost" type="button" id="wsCdGen">توليد</button></div></label>'
        + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
        + '<label>نوع الخصم<select id="wsCdType" class="input" style="margin-top:4px"><option value="percent">نسبة %</option><option value="amount">مبلغ ثابت (ر.س)</option></select></label>'
        + '<label>القيمة<input id="wsCdValue" class="input" type="number" min="1" step="1" inputmode="numeric" placeholder="10" style="margin-top:4px"></label>'
        + '<label>حد الاستخدام<input id="wsCdMax" class="input" type="number" min="1" step="1" inputmode="numeric" placeholder="20" style="margin-top:4px"></label>'
        + '<label>أقل مبلغ للطلب (اختياري)<input id="wsCdMin" class="input" type="number" min="0" step="1" inputmode="numeric" placeholder="0" style="margin-top:4px"></label>'
        + '</div>'
        + '<label>آخر يوم للكود (اختياري)<input id="wsCdExp" class="input" type="date" style="margin-top:4px"></label>'
        + '<div><button class="btn btn-gold" type="button" id="wsCdSave">أنشئ الكود</button></div>'
        + '<div class="form-msg" id="wsCdMsg" role="status" aria-live="polite" style="display:none"></div>'
        + '<p style="color:var(--muted);font-size:13px;margin:0">العميل بيدخل الكود في السلة على أول طلب. كود واحد لكل طلب، والعميل ما يقدرش يستخدمه مرتين.</p>'
        + '</div>';

      var listHtml;
      if (!codes.length) {
        listHtml = '<div class="acct-empty">ما فيه أكواد بعد. اعمل أول كود من فوق.</div>';
      } else {
        listHtml = '<div class="acct-list">' + codes.map(function (c, i) {
          var st = codeStatus(c);
          return '<div class="acct-row"><div class="acct-row-main"><b style="letter-spacing:2px" dir="ltr">' + esc(c.code) + '</b>'
            + '<span class="acct-row-meta">خصم <b>' + esc(codeValue(c)) + '</b> · استُخدم <b>' + (Number(c.usedCount || 0)) + '</b> / ' + (Number(c.maxUses) || 0)
            + (Number(c.minTotal) > 0 ? (' · أقل طلب ' + (Number(c.minTotal) || 0) + ' ر.س') : '')
            + (c.expiresAt ? (' · لحد ' + new Date(Number(c.expiresAt)).toLocaleDateString('ar-SA')) : '')
            + ' · <span class="badge ' + st.cls + '">' + st.txt + '</span></span></div>'
            + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
            + '<button class="btn btn-ghost btn-sm" type="button" data-ws-copy="' + i + '">انسخ العرض</button>'
            + '<button class="btn btn-ghost btn-sm" type="button" data-ws-wa="' + i + '">واتساب</button>'
            + '<button class="btn btn-ghost btn-sm" type="button" data-ws-toggle="' + i + '">' + (c.active === false ? 'تشغيل' : 'إيقاف') + '</button>'
            + '<button class="btn btn-ghost btn-sm" type="button" data-ws-del="' + i + '" style="color:#B8322A">حذف</button>'
            + '</div></div>';
        }).join('') + '</div>';
      }
      host.innerHTML = form + listHtml;

      document.getElementById('wsCdGen').addEventListener('click', function () {
        document.getElementById('wsCdCode').value = genCode();
      });

      document.getElementById('wsCdSave').addEventListener('click', async function () {
        var code = normCode(document.getElementById('wsCdCode').value);
        var type = document.getElementById('wsCdType').value === 'amount' ? 'amount' : 'percent';
        var value = Number(document.getElementById('wsCdValue').value || 0);
        var maxUses = Number(document.getElementById('wsCdMax').value || 0);
        var minTotal = Number(document.getElementById('wsCdMin').value || 0);
        var exp = document.getElementById('wsCdExp').value;
        var m = document.getElementById('wsCdMsg');
        if (!/^[A-Z0-9-]{3,20}$/.test(code)) return msg(m, 'الكود من 3 إلى 20 حرف: حروف إنجليزي وأرقام وشرطة بس.', 'warn');
        if (codes.some(function (c) { return normCode(c.code) === code; })) return msg(m, 'الكود ده موجود عندك بالفعل.', 'warn');
        if (!(value > 0)) return msg(m, 'اكتب قيمة الخصم.', 'warn');
        if (type === 'percent' && value > 90) return msg(m, 'النسبة لازم تكون 90% أو أقل.', 'warn');
        if (type === 'amount' && value > 10000) return msg(m, 'المبلغ كبير جدًا.', 'warn');
        if (!(maxUses >= 1)) return msg(m, 'حدد عدد مرات استخدام الكود (1 أو أكثر).', 'warn');
        var item = {
          code: code, type: type, value: value, maxUses: maxUses, minTotal: minTotal,
          expiresAt: exp ? new Date(exp + 'T23:59:59').getTime() : null,
          active: true, usedCount: 0, createdAt: Date.now()
        };
        try {
          await saveCodes(fb, codes.concat([item]));
          renderCodes();
        } catch (e) {
          msg(m, 'ما قدرنا نحفظ الكود: ' + (e.code || e.message), 'warn');
        }
      });

      host.querySelectorAll('[data-ws-copy]').forEach(function (b) {
        b.addEventListener('click', async function () {
          var c = codes[+b.getAttribute('data-ws-copy')];
          var txt = shareText(c, storeName);
          var m = document.getElementById('wsCdMsg');
          try { await navigator.clipboard.writeText(txt); msg(m, 'اتنسخ نص العرض، ابعته للعميل.', 'ok'); }
          catch (e) { msg(m, txt, 'warn'); }
        });
      });
      host.querySelectorAll('[data-ws-wa]').forEach(function (b) {
        b.addEventListener('click', function () {
          var c = codes[+b.getAttribute('data-ws-wa')];
          window.open('https://wa.me/?text=' + encodeURIComponent(shareText(c, storeName)), '_blank');
        });
      });
      host.querySelectorAll('[data-ws-toggle]').forEach(function (b) {
        b.addEventListener('click', async function () {
          var i = +b.getAttribute('data-ws-toggle');
          var next = codes.slice();
          next[i] = Object.assign({}, next[i], { active: next[i].active === false });
          try { await saveCodes(fb, next); renderCodes(); }
          catch (e) { msg(document.getElementById('wsCdMsg'), 'ما قدرنا نحدّث: ' + (e.code || e.message), 'warn'); }
        });
      });
      host.querySelectorAll('[data-ws-del]').forEach(function (b) {
        b.addEventListener('click', async function () {
          var i = +b.getAttribute('data-ws-del');
          if (!confirm('حذف الكود ' + codes[i].code + '؟ الطلبات القديمة مش هتتأثر.')) return;
          var next = codes.slice();
          next.splice(i, 1);
          try { await saveCodes(fb, next); renderCodes(); }
          catch (e) { msg(document.getElementById('wsCdMsg'), 'ما قدرنا نحذف: ' + (e.code || e.message), 'warn'); }
        });
      });
    } catch (e) {
      host.innerHTML = '<p style="color:#B8322A">تعذّر تحميل الأكواد: ' + esc(e.code || e.message) + '</p>';
    }
  }

  async function saveCodes(fb, codes) {
    var user = fb.auth.currentUser;
    if (!user) throw new Error('not_signed_in');
    var clean = (codes || []).map(function (c) {
      return {
        code: normCode(c.code), type: c.type === 'amount' ? 'amount' : 'percent',
        value: Number(c.value) || 0, maxUses: Number(c.maxUses) || 0, minTotal: Number(c.minTotal) || 0,
        expiresAt: c.expiresAt || null, active: c.active !== false,
        usedCount: Number(c.usedCount) || 0, createdAt: c.createdAt || Date.now()
      };
    });
    await fb.FS.setDoc(fb.FS.doc(fb.db, 'merchants', user.uid), {
      codes: clean, codeKeys: clean.map(function (c) { return c.code; }), codesAt: Date.now()
    }, { merge: true });
  }

  function mountDashboard() {
    var tabs = document.getElementById('acctTabs');
    var ordersPanel = document.querySelector('.acct-panel[data-panel="orders"]');
    if (!tabs || !ordersPanel) return;
    if (document.getElementById('codesBody')) return; /* نسخة مدمجة في HTML موجودة بالفعل */
    if (!tabs.querySelector('[data-tab="store"]')) return; /* عميل مش تاجر */

    if (!document.getElementById('wsCodesPanel')) {
      var sec = document.createElement('section');
      sec.className = 'acct-panel hide';
      sec.setAttribute('data-panel', 'codes');
      sec.id = 'wsCodesPanel';
      sec.innerHTML = '<div class="panel"><h2>أكواد الخصم</h2>'
        + '<p style="color:var(--muted);margin-top:0">اعمل كود يستخدمه عميلك على أول طلب. الخصم بيتخصم من منتجات متجرك بس.</p>'
        + '<div id="wsCodesBody"></div></div>';
      ordersPanel.parentNode.insertBefore(sec, ordersPanel.nextSibling);
    }

    function ensureTab() {
      if (tabs.querySelector('[data-tab="codes"]')) return;
      if (!tabs.querySelector('[data-tab="store"]')) return; /* عميل مش تاجر */
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('data-tab', 'codes');
      b.setAttribute('aria-selected', 'false');
      b.textContent = 'أكواد الخصم';
      tabs.appendChild(b);
    }
    ensureTab();
    new MutationObserver(ensureTab).observe(tabs, { childList: true });

    var ordersBody = document.getElementById('ordersBody');
    if (ordersBody) {
      var tmr = null;
      new MutationObserver(function () {
        if (tmr) clearTimeout(tmr);
        tmr = setTimeout(async function () {
          try {
            if (!dashOrders) {
              var fb = await boot();
              var u = fb.auth.currentUser;
              if (!u) return;
              var profSnap = await fb.FS.getDoc(fb.FS.doc(fb.db, 'merchants', u.uid));
              var slug = profSnap.exists() ? (profSnap.data().storeSlug || '') : '';
              if (!slug) return;
              await loadDashOrders(fb, slug);
            }
            annotateOrders(dashOrders);
          } catch (e) {}
        }, 400);
      }).observe(ordersBody, { childList: true });
    }

    var panel = document.getElementById('wsCodesPanel');
    new MutationObserver(function () {
      if (!panel.classList.contains('hide')) renderCodes();
    }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  }

  /* =======================================================================
   *  التشغيل
   * ===================================================================== */
  function start() {
    if (document.getElementById('cartWrap')) mountCart();
    if (document.getElementById('acctTabs')) mountDashboard();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  /* صفحات بترسم السلة بعد التحميل (لو الأصناف اتحمّلت متأخر) */
  var tries = 0;
  var t = setInterval(function () {
    tries++;
    if (document.getElementById('cartWrap') && !document.getElementById('wsCouponBox')) mountCart();
    if (document.getElementById('acctTabs') && !document.getElementById('wsCodesPanel')) mountDashboard();
    if (tries > 40 || (document.getElementById('wsCouponBox') || document.getElementById('wsCodesPanel'))) clearInterval(t);
  }, 500);
})();
