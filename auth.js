/* WASLA — auth.js
 * واجهة حسابات العميل والتاجر.
 * تشتغل بوضعين:
 *   1) firebase — لو ملف firebase-config.js فيه مفاتيح مشروع حقيقي (Firebase Auth).
 *   2) local    — وضع تجريبي محلي: الحساب يُحفظ في localStorage على هذا المتصفح فقط.
 * الحسابات في الوضع المحلي ما تُرسل لأي سيرفر، وكلمات المرور تُخزَّن كبصمة PBKDF2 مش نص صريح.
 */
(function () {
  'use strict';

  var USERS_KEY = 'wasla_users_v1';
  var SESSION_KEY = 'wasla_session_v1';
  var MEM_KEY = 'wasla_session_mem';
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.5/';

  var cfg = window.WASLA_FIREBASE || {};
  var fbReady = null;
  var fbState = { mode: 'local', projectId: '', warning: '' };

  function read(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function uid() {
    return 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function normEmail(e) { return String(e || '').trim().toLowerCase(); }
  function normPhone(p) {
    var s = String(p || '').replace(/[^\d+]/g, '');
    if (s.indexOf('+966') === 0) s = '0' + s.slice(4);
    if (s.indexOf('966') === 0) s = '0' + s.slice(3);
    return s;
  }

  /* ---------- hashing (demo mode) ---------- */
  function hasSubtle() {
    return !!(window.crypto && window.crypto.subtle && window.crypto.getRandomValues);
  }
  function b64(buf) {
    var bytes = new Uint8Array(buf), s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }
  function weakHash(salt, pass) {
    // احتياطي فقط لو المتصفح لا يدعم WebCrypto (نادر على HTTPS)
    var h = 5381, str = salt + ':' + pass;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return 'weak:' + h.toString(36);
  }
  function hashPass(pass, salt) {
    if (!hasSubtle()) return Promise.resolve(weakHash(salt, pass));
    var enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(pass), { name: 'PBKDF2' }, false, ['deriveBits'])
      .then(function (key) {
        return crypto.subtle.deriveBits(
          { name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256);
      })
      .then(function (bits) { return 'pbkdf2:' + b64(bits); });
  }
  function newSalt() {
    if (!hasSubtle()) return String(Math.random()).slice(2);
    var a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return b64(a);
  }

  /* ---------- firebase ---------- */
  function firebaseConfigured() {
    var need = ['apiKey', 'authDomain', 'projectId', 'appId'];
    for (var i = 0; i < need.length; i++) {
      if (!cfg[need[i]] || !String(cfg[need[i]]).trim()) return false;
    }
    return true;
  }

  function initFirebase() {
    if (fbReady) return fbReady;
    if (!firebaseConfigured()) {
      fbState.mode = 'local';
      fbReady = Promise.resolve(null);
      return fbReady;
    }
    fbReady = Promise.all([
      import(SDK + 'firebase-app.js'),
      import(SDK + 'firebase-auth.js')
    ]).then(function (mods) {
      var appMod = mods[0], authMod = mods[1];
      var app = appMod.initializeApp(cfg);
      var auth = authMod.getAuth(app);
      fbState.mode = 'firebase';
      fbState.projectId = cfg.projectId;
      return {
        app: app, auth: auth, mod: authMod,
        db: function () {
          return import(SDK + 'firebase-firestore.js').then(function (fs) {
            var db = fs.getFirestore(app);
            return { fs: fs, db: db };
          });
        }
      };
    }).catch(function (err) {
      fbState.mode = 'local';
      fbState.warning = 'firebase_unreachable';
      return null;
    });
    return fbReady;
  }

  /* ---------- session (local mode) ---------- */
  function localSession() {
    var s = read(SESSION_KEY, null);
    if (s) return s;
    try {
      var m = sessionStorage.getItem(MEM_KEY);
      return m ? JSON.parse(m) : null;
    } catch (e) { return null; }
  }
  function setLocalSession(user, remember) {
    var payload = { uid: user.uid, email: user.email, role: user.role, name: user.name, at: Date.now() };
    if (remember) {
      write(SESSION_KEY, payload);
      try { sessionStorage.removeItem(MEM_KEY); } catch (e) {}
    } else {
      try { sessionStorage.setItem(MEM_KEY, JSON.stringify(payload)); } catch (e) {}
      try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    }
  }
  function clearLocalSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    try { sessionStorage.removeItem(MEM_KEY); } catch (e) {}
  }
  function publicUser(u) {
    if (!u) return null;
    return {
      uid: u.uid, role: u.role || 'customer', name: u.name || '', email: u.email || '',
      phone: u.phone || '', store: u.store || null, createdAt: u.createdAt || null
    };
  }
  function findLocalUser(email) {
    var users = read(USERS_KEY, []);
    for (var i = 0; i < users.length; i++) {
      if (normEmail(users[i].email) === normEmail(email)) return users[i];
    }
    return null;
  }

  /* ---------- public API ---------- */
  var API = {
    modeInfo: function () { return { mode: fbState.mode, projectId: fbState.projectId, warning: fbState.warning }; },
    ready: function () { return initFirebase(); },

    current: function () {
      return initFirebase().then(function (fb) {
        if (fb) {
          return new Promise(function (resolve) {
            var stop = fb.mod.onAuthStateChanged(fb.auth, function (u) {
              stop();
              if (!u) return resolve(null);
              resolve({
                uid: u.uid, role: (u.displayName && u.displayName.indexOf('merchant:') === 0) ? 'merchant' : 'customer',
                name: (u.displayName || '').replace(/^(merchant|customer):/, '') || (u.email || '').split('@')[0],
                email: u.email, phone: u.phoneNumber || '', store: null, provider: 'firebase'
              });
            }, function () { resolve(null); });
          });
        }
        var s = localSession();
        if (!s) return null;
        var full = findLocalUser(s.email);
        if (!full) { clearLocalSession(); return null; }
        var out = publicUser(full);
        out.provider = 'local';
        return out;
      });
    },

    signUp: function (data) {
      return initFirebase().then(function (fb) {
        if (fb) {
          var displayName = data.role + ':' + data.name;
          return fb.mod.createUserWithEmailAndPassword(fb.auth, normEmail(data.email), data.password)
            .then(function (cred) {
              return fb.mod.updateProfile(cred.user, { displayName: displayName }).catch(function () {}).then(function () {
                // رسالة تأكيد البريد — Firestore ما يقبل الكتابة غير بعد التأكيد
                return fb.mod.sendEmailVerification(cred.user).catch(function () {});
              }).then(function () {
                if (data.role === 'merchant' && data.store) {
                  var profile = {
                    storeName: data.store.name, category: data.store.cat, district: data.store.hood,
                    phone: data.phone, email: normEmail(data.email), ownerName: data.name,
                    status: 'pending', createdAt: new Date().toISOString()
                  };
                  try { localStorage.setItem('wasla_pending_store_' + cred.user.uid, JSON.stringify(profile)); } catch (e) {}
                  return fb.db().then(function (h) {
                    var ref = h.fs.doc(h.db, 'merchants', cred.user.uid);
                    return h.fs.setDoc(ref, profile).then(function () {
                      try { localStorage.removeItem('wasla_pending_store_' + cred.user.uid); } catch (e) {}
                      return {};
                    }).catch(function () {
                      return { __warning: 'verify_email' };
                    });
                  }).catch(function () {
                    return { __warning: 'store_profile_not_saved' };
                  });
                }
                return {};
              }).then(function (extra) {
                return {
                  user: {
                    uid: cred.user.uid, role: data.role, name: data.name, email: normEmail(data.email),
                    phone: data.phone, store: data.store || null, provider: 'firebase'
                  },
                  warning: extra && extra.__warning ? extra.__warning : ''
                };
              });
            });
        }

        var users = read(USERS_KEY, []);
        if (findLocalUser(data.email)) {
          var err = new Error('email_taken');
          err.code = 'email_taken';
          throw err;
        }
        var salt = newSalt();
        return hashPass(data.password, salt).then(function (hash) {
          var user = {
            uid: uid(), role: data.role, name: data.name, email: normEmail(data.email),
            phone: normPhone(data.phone), store: data.store || null,
            salt: salt, hash: hash, createdAt: new Date().toISOString()
          };
          users.push(user);
          if (!write(USERS_KEY, users)) {
            var e2 = new Error('storage_full');
            e2.code = 'storage_full';
            throw e2;
          }
          setLocalSession(user, true);
          var out = publicUser(user);
          out.provider = 'local';
          return { user: out, warning: '' };
        });
      });
    },

    signIn: function (data) {
      return initFirebase().then(function (fb) {
        if (fb) {
          return fb.mod.signInWithEmailAndPassword(fb.auth, normEmail(data.email), data.password)
            .then(function (cred) {
              var dn = cred.user.displayName || '';
              var role = dn.indexOf('merchant:') === 0 ? 'merchant' : 'customer';
              return {
                user: {
                  uid: cred.user.uid, role: role, name: dn.replace(/^(merchant|customer):/, '') || (cred.user.email || '').split('@')[0],
                  email: cred.user.email, phone: cred.user.phoneNumber || '', store: null, provider: 'firebase'
                },
                warning: ''
              };
            });
        }
        var u = findLocalUser(data.email);
        if (!u) {
          var e = new Error('no_user'); e.code = 'no_user'; throw e;
        }
        return hashPass(data.password, u.salt).then(function (hash) {
          if (hash !== u.hash) {
            var e2 = new Error('bad_password'); e2.code = 'bad_password'; throw e2;
          }
          setLocalSession(u, data.remember !== false);
          var out = publicUser(u);
          out.provider = 'local';
          return { user: out, warning: '' };
        });
      });
    },

    signOut: function () {
      return initFirebase().then(function (fb) {
        if (fb) return fb.mod.signOut(fb.auth);
        clearLocalSession();
      });
    },

    resetPassword: function (email) {
      return initFirebase().then(function (fb) {
        if (!fb) {
          var e = new Error('reset_needs_backend');
          e.code = 'reset_needs_backend';
          throw e;
        }
        return fb.mod.sendPasswordResetEmail(fb.auth, normEmail(email));
      });
    },

    resendVerification: function () {
      return initFirebase().then(function (fb) {
        if (!fb || !fb.auth.currentUser) { var e = new Error('no_user'); e.code = 'no_user'; throw e; }
        return fb.mod.sendEmailVerification(fb.auth.currentUser);
      });
    },

    emailVerified: function () {
      return initFirebase().then(function (fb) {
        if (!fb || !fb.auth.currentUser) return false;
        var u = fb.auth.currentUser;
        return u.reload().then(function () { return !!u.emailVerified; }).catch(function () { return !!u.emailVerified; });
      });
    },

    deleteLocalAccount: function () {
      var s = localSession();
      var users = read(USERS_KEY, []);
      if (s) users = users.filter(function (u) { return normEmail(u.email) !== normEmail(s.email); });
      write(USERS_KEY, users);
      clearLocalSession();
    },

    hasLocalAccounts: function () { return (read(USERS_KEY, []) || []).length > 0; }
  };

  window.WASLA_AUTH = API;
  initFirebase();
})();
