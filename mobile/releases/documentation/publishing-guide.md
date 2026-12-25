# راهنمای انتشار در فروشگاه‌ها (Publishing Guide) — سالمندیار

> این سند مراحل بارگذاری دو خروجی امضاشده را در **Google Play** و **کافه‌بازار** توضیح می‌دهد.
> انتشار واقعی، پذیرش قرارداد و ارسال برای بررسی **فقط با تأیید صریح مالک** انجام می‌شود.

---

## ۰. وضعیت آماده‌بودن

| مورد | Google Play | کافه‌بازار |
| --- | --- | --- |
| فایل خروجی | `google-play/salmandyar-release.aab` | `bazaar/salmandyar-release.apk` |
| امضا | ✅ Upload Key (`salmandyar-upload.jks`) | ✅ کلید کافه‌بازار (`salmandyar-bazaar.jks`) |
| Package ID | `ir.salmandyar.app` | `ir.salmandyar.app` |
| نسخه | 1.0.0 (versionCode 1) | 1.0.0 (versionCode 1) |
| آیکون ۵۱۲ | ✅ `assets/icon/play-store-icon-512.png` | ✅ همان فایل |
| Feature Graphic ۱۰۲۴×۵۰۰ | ✅ `assets/feature-graphic.png` | — (الزامی نیست) |
| اسکرین‌شات | ✅ ۶ عدد ۱۰۸۰×۲۴۰۰ در `assets/screenshots/` | ✅ همان مجموعه |
| Privacy Policy زنده | ❌ **نیازمند انتشار روی سایت** (بخش ۴) | ❌ همان |
| Account Deletion زنده | ❌ **نیازمند انتشار روی سایت** (بخش ۴) | الزامی نیست |

---

## ۱. آدرس‌های عمومی موردنیاز فروشگاه‌ها

| کاربرد | آدرس |
| --- | --- |
| وب‌سایت | `https://salmandyarapp.ir` |
| Privacy Policy | `https://salmandyarapp.ir/privacy` و `https://salmandyarapp.ir/privacy-policy` |
| Account Deletion | `https://salmandyarapp.ir/account-deletion` |
| پشتیبانی (تلفن) | `۰۹۱۲۸۷۱۸۲۳۷` |
| پشتیبانی (ایمیل) | `support@salmandyar.com` |

> ⚠️ **یافتهٔ مهم ممیزی:** در زمان تدوین این سند، مسیرهای `/privacy-policy` و `/account-deletion`
> در محیط Production خطای **۴۰۴** برمی‌گردانند و مسیر `/privacy` نسخهٔ **قدیمی** (بدون بخش حذف حساب)
> را نشان می‌دهد. صفحات جدید در سورس موجودند اما **روی سرور منتشر نشده‌اند**.
> پیش از بارگذاری در Google Play، باید نسخهٔ جدید فرانت‌اند روی Production منتشر شود (نیازمند تأیید مالک).

---

## ۲. بارگذاری در Google Play

### پیش‌نیازها
- حساب **Google Play Console** (هزینهٔ یک‌بار ثبت‌نام توسعه‌دهنده).
- تأیید هویت توسعه‌دهنده (Google مدتی است احراز هویت را الزامی کرده است).
- **Play App Signing فعال باشد** (پیش‌فرض برای اپ‌های جدید).

### مراحل
1. **Create app** → نام پیش‌فرض: `سالمندیار` / نام انگلیسی: `Salmandyar`.
2. زبان پیش‌فرض: فارسی (`fa-IR`)؛ زبان‌های اضافه در صورت نیاز.
3. نوع اپ: **App**؛ نوع: **Free**.
4. **App content** (بخش الزامی):
   - **Privacy Policy:** آدرس `https://salmandyarapp.ir/privacy`.
   - **Data Safety:** جدول کامل در `privacy-data-safety.md`.
   - **Account deletion:** گزینهٔ «کاربران می‌توانند حذف حساب درخواست کنند» +
     آدرس `https://salmandyarapp.ir/account-deletion`.
   - **Content rating:** تکمیل پرسش‌نامه (رده‌بندی پیشنهادی: ۳+).
   - **Target audience:** گروه سنی بزرگسال (۱۸+) به‌دلیل محتوای خدمات درمانی.
   - **Ads:** «این اپ تبلیغ ندارد».
   - **Government apps / Financial features / Health:** بخش **Health** را مطابق واقعیت تکمیل کنید
     (اپ خدمات مراقبت در منزل ارائه می‌دهد و جایگزین مشاورهٔ پزشکی نیست).
5. **Store listing** (محتوای آماده در `store-content.md`):
   - آیکون ۵۱۲×۵۱۲ (PNG با alpha، حداکثر ۱MB).
   - Feature Graphic دقیقاً ۱۰۲۴×۵۰۰ (PNG/JPEG ۲۴-bit بدون alpha).
   - حداقل ۲ اسکرین‌شات (توصیه ۵–۸)؛ هر ضلع ۳۲۰–۳۸۴۰px.
6. **Production → Create new release:**
   - بارگذاری `google-play/salmandyar-release.aab`.
   - انتخاب «Let Google manage and protect your app signing key» (Upload Key ما = `salmandyar-upload.jks`).
   - Release notes (فارسی) از `google-play/release-notes.md`.
7. **تست:** در صورت نیاز ابتدا Internal testing / Closed testing، سپس Production.

### الزامات کلیدی فنی
- **فرمت:** اپ‌های جدید باید **Android App Bundle (.aab)** بارگذاری کنند.
- **Target SDK:** از **۳۱ اوت ۲۰۲۶** اپ‌های جدید باید حداقل **API 36 (Android 16)** را هدف بگیرند.
  اپ سالمندیار `targetSdk = 37` دارد → ✅ برآورده است.
- **Play App Signing:** الزامی؛ کلید نهایی امضا در اختیار Google است.
- **۱۶ KB page size:** اپ باید با حافظهٔ ۱۶KB سازگار باشد (کتابخانه‌های بومی ما native نیستند).

---

## ۳. بارگذاری در کافه‌بازار

### پیش‌نیازها
- حساب **پنل توسعه‌دهندگان کافه‌بازار** + پروفایل کسب‌وکار.
- احراز هویت (ایمیل/شمارهٔ همراه).

### مراحل
1. ورود به پنل → **افزودن برنامهٔ جدید**.
2. ثبت اطلاعات پایه: نام `سالمندیار`، Package ID `ir.salmandyar.app`، دسته‌بندی.
3. بارگذاری `bazaar/salmandyar-release.apk` (فایل **Release امضاشده**).
4. تکمیل توضیحات (فارسی) از `store-content.md`:
   - توضیح کوتاه و کامل، دسته‌بندی، کلمات کلیدی.
   - آیکون (حداقل ۵۱۲×۵۱۲).
   - حداقل ۱ اسکرین‌شات (توصیه ۵–۶).
   - آدرس Privacy Policy: `https://salmandyarapp.ir/privacy`.
   - آدرس وب‌سایت و اطلاعات پشتیبانی.
5. تعیین سطح دسترسی‌ها (مجوزها): دوربین، اینترنت — مطابق `AndroidManifest.xml`.
6. ارسال برای بررسی.

### نکات فنی مهم
- کافه‌بازار **Play App Signing** ندارد؛ کلید `salmandyar-bazaar.jks` **تنها** کلید امضای اپ کسب‌وکار شماست
  و از بین رفتن آن = عدم امکان انتشار به‌روزرسانی (کاربران باید حذف و دوباره نصب کنند).
- فرمت پذیرفته: **APK** (و AAB در بخش‌های جدیدتر پنل).
- نسخهٔ بارگذاری‌شده باید `versionCode` بزرگ‌تر از نسخهٔ قبلی پنل داشته باشد.

---

## ۴. انتشار صفحات عمومی روی سایت (اقدام لازم پیش از بارگذاری)

سه مسیر زیر باید روی Production در دسترس باشند:

| مسیر | وضعیت فعلی | اقدام |
| --- | --- | --- |
| `/privacy` | زنده اما نسخهٔ قدیمی | به‌روزرسانی به نسخهٔ جدید (۱۲ بخش) |
| `/privacy-policy` | ۴۰۴ | انتشار نسخهٔ جدید |
| `/account-deletion` | ۴۰۴ | انتشار صفحهٔ حذف حساب |

**روش پیشنهادی (بدون تغییر منطق سایت):** ساخت مجدد فرانت‌اند (`npm run build` در `frontend/`)
و استقرار همان ایمیج/فایل‌های استاتیک روی سرور Production از طریق سازوکار استقرار فعلی پروژه
(Docker/Nginx موجود). این کار **نیازمند تأیید مالک** است و در این مأموریت انجام نشده است.

پس از انتشار، صحت دسترسی با مرور سه آدرس فوق به‌صورت عمومی تأیید می‌شود.

---

## ۵. نسخه‌های بعدی (Versioning)

برای هر انتشار جدید:
1. مقدار `salmandyarVersionCode` را در `mobile/android/gradle.properties` **افزایش** دهید.
2. در صورت نیاز `salmandyarVersionName` را به‌روزرسانی کنید.
3. بازسازی خروجی‌ها و امضای مجدد با همان کلیدها (کلید را هرگز تغییر ندهید).
