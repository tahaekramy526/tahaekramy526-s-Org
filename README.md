# إنجاز (Enjaz) — كل يوم خطوة نحو الأفضل

منصة متكاملة لإدارة الحياة الشخصية والإنتاجية، ومتابعة العادات والمهام والأهداف والمراجعة اليومية ومواقيت الصلاة، مع دعم كامل للغتين العربية (RTL) والإنجليزية (LTR) والوضعين الفاتح والداكن وتطبيق الويب التقدمي (PWA).

## المتطلبات والتهيئة

1. **تثبيت الحزم**:
   ```bash
   npm install
   ```

2. **متغيرات البيئة (Environment Secrets)**:
   - `GEMINI_API_KEY`: لتشغيل المساعد الذكي (`/api/ai/assist`) عبر خادم Express الآمن.
   - `VAPID_PUBLIC_KEY` و `VAPID_PRIVATE_KEY` و `VAPID_SUBJECT` (اختياري): لحفظ مفاتيح إشعارات Web Push بشكل ثابت عبر إعادة التشغيل (في حال عدم ضبطها يولّد الخادم مفاتيح مؤقتة للجلسة الحالية).

3. **Firebase Authentication**:
   - تسجيل الدخول عبر **Google** مفعّل وجاهز مباشرة.
   - لتفعيل التسجيل بالبريد الإلكتروني وكلمة المرور واستعادة كلمة المرور: افتح **Firebase Console > Authentication > Sign-in method** وفعّل مزود **Email/Password**.

4. **التشغيل والبناء**:
   - التطوير: `npm run dev`
   - البناء للإنتاج: `npm run build`
   - تشغيل الإنتاج: `npm start`
   - اختبارات القواعد والوظائف الأساسية:
     ```bash
     npx eslint firestore.rules
     npx tsx --test firestore.rules.test.ts src/tests/core.test.ts
     ```
