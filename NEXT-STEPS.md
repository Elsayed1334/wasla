# وصلة — الخطوة الجاية (بعد 2026-12-13 05:22)

## جاهز ومتأكد على اللايف
- Firebase project: wasla-3f223 (Auth email/password، domain مضاف، Firestore eur3).
- Firestore rules منشورة (v2) وفيها دور أدمن:
  - admin uid مكتوب صريح في القواعد: XS8vLOzJTXbKkud8s3egnSXjYQp1
  - أيضاً `admins/{uid}` مدعومة (لسه فاضية، ممكن تتضاف من الكونسول بعدين).
  - plans/adPlans: قراءة للجميع، كتابة للأدمن.
  - subscriptions: إنشاء بحالة pending لصاحب الحساب، قراءة لصاحبه أو للأدمن، تحديث للأدمن.
  - ads: قراءة للإعلانات المقبولة أو لصاحبها/الأدمن، إنشاء pending، تحديث للأدمن.
- بيانات مزروعة: plans/basic 299، plans/premium 599، plans/full 999 (سنوي، SAR) — adPlans/slot 100 (7 أيام)، adPlans/slot_priority 150.
- حساب أدمن: elsayedi870@gmail.com / uid XS8vLOzJTXbKkud8s3egnSXjYQp1 — باسورد في الخزنة "Wasla admin (Elsayedi870)".
- ملفات: /downloads/wasla/firestore-rules-v2.txt (نسخة القواعد)، /downloads/wasla/data/plans.seed.json.

## المطلوب بناؤه
1. `frag_plans.py` + صفحة `/plans.html`: كروت الباقات من Firestore plans (السعر من البيانات، مفيش أرقام في الكود)، زر «اطلب الاشتراك» يفتح نموذج: اسم المتجر + رقم التحويل/إثبات الدفع + ملاحظة → يكتب `subscriptions/{autoId}` {uid, planId, planName, price, currency, months, status:'pending', transferRef, createdAt}.
2. في تبويب «متجري» بصفحة الحساب: قسم «إعلاني» → نموذج إعلان (عنوان، نص، رابط، صورة URL، نوع الخانة من adPlans، المبلغ، رقم التحويل) → يكتب `ads/{autoId}` {uid, ..., status:'pending', startsAt:null, endsAt:null}.
3. شريط الإعلانات أعلى الموقع (تحت الهيدر): يقرأ ads حيث status=='approved' و endsAt > now، ترتيب حسب planRank تنازلي، بحد أقصى 5، يختفي تمامًا لو مفيش بيانات.
4. `/admin.html` (noindex): بوابة أدمن = محاولة كتابة merge على plans/_gate؛ لو permission-denied تظهر رسالة «مش حساب أدمن». المحتوى: تعديل أسعار plans و adPlans (كل الحقول)، قائمة الإعلانات pending مع قبول (يحدد startsAt=now, endsAt=now+7d, status approved) أو رفض، وقائمة الاشتراكات pending مع تفعيل/رفض.
5. بعد البناء: build.py + flatten.py + rsync + push، ثم تحقق بصري 390px + لقطات، وإرسالها للأم.

## ملاحظات
- نشر القواعد من الكونسول: المسار اللي نجح هو /firestore/data → تبويب Rules → «Edit rules» → الكتابة عبر CodeMirror: `document.querySelector('.cm-content').cmView.view` ثم `view.dispatch({changes:{from:0,to:doc.length,insert:rules}})` → زر «Right now unpublished changes» → Publish. ما تنشرش مسودة فاضية أبدًا.
- الموقع بيرفض أرقام جوال غير سعودية (05 + 10 أرقام). حساب الأدمن مسجّل بـ 0500000000 مؤقتًا لحد ما المستخدم يبعت رقمه.
- في الخزنة حساب قديم غلط اسمه "Wasla admin (Elsayed)" (إيميل غلط) — مش مستخدم.
