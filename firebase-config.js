/* WASLA — إعدادات Firebase
 *
 * لتشغيل الحسابات على سيرفر حقيقي:
 *   1) أنشئ مشروع في https://console.firebase.google.com
 *   2) Authentication → Sign-in method → فعّل Email/Password
 *   3) Authentication → Settings → Authorized domains → أضف elsayed1334.github.io
 *   4) Project settings → Your apps → Web app → انسخ قيم firebaseConfig هنا
 *   5) (للتجار) Firestore Database → أنشئ قاعدة → أضف القواعد المناسبة لمجموعة merchants
 *
 * طالما القيم فاضية، الموقع يشتغل في «وضع تجريبي محلي»:
 * الحساب يُحفظ في متصفح الزائر فقط، ولا يُرسل لأي سيرفر.
 */
window.WASLA_FIREBASE = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
