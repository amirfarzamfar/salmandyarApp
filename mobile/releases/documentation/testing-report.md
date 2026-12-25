# گزارش تست و انطباق (Testing Report) — سالمندیار

> نسخه: 1.0.0 (versionCode 1) | Package: `ir.salmandyar.app` | تاریخ تدوین: ۱۴۰۴

---

## ۱. نتیجهٔ تست‌ها در یک نگاه

| بخش | فرمان | نتیجه |
| --- | --- | --- |
| Frontend build | `npm run build` (Next.js 16.1.1) | ✅ موفق |
| Backend build | `dotnet build` | ✅ موفق (۰ خطا، ۱۲ هشدار) |
| Backend tests | `dotnet test` | ✅ ۱۰۹ passed / ۰ failed |
| Android APK | `gradlew assembleRelease -PsignTarget=bazaar` | ✅ BUILD SUCCESSFUL |
| Android AAB | `gradlew bundleRelease -PsignTarget=play` | ✅ BUILD SUCCESSFUL |
| بررسی امضای APK | `apksigner verify` | ✅ v2 scheme = true |
| بررسی امضای AAB | `keytool -printcert -jarfile` | ✅ گواهی صحیح Play |
| بازرسی محتوای APK | بررسی `assets/public/*` | ✅ بدون localhost/آدرس توسعه |

### هشدارهای مشاهده‌شده (غیرمسدودکننده)
- `NU1902/NU1903`: آسیب‌پذیری شناخته‌شده در `SixLabors.ImageSharp 3.1.11` (بک‌اند).
  بیلد موفق بود؛ پیشنهاد می‌شود در گام بعدی نسخهٔ وصله‌شده بررسی شود.

---

## ۲. بازرسی محتوای خروجی Release

| مورد | نتیجه |
| --- | --- |
| `runtime-config.js` داخل APK | `env=production`, `url=https://salmandyarapp.ir`, `nativeLab=false` |
| `capacitor.config.json` داخل APK | `appId=ir.salmandyar.app`, `server.url=https://salmandyarapp.ir` |
| وجود `localhost` / `10.0.2.2` | ❌ یافت نشد |
| آدرس‌های توسعه | ❌ یافت نشد |

---

## ۳. تست روی دستگاه واقعی

| تست | وضعیت |
| --- | --- |
| نصب APK روی گوشی | ✅ نصب ریلیز امضاشده روی Samsung SM-A325F (Android 13) |
| ورود و خروج از حساب | ⏳ در انتظار تست دستی |
| ماندگاری نشست | ⏳ در انتظار تست دستی |
| قطع و وصل اینترنت | ⏳ در انتظار تست دستی |
| رفتار دکمهٔ Back | ✅ ناوبری درون WebView (goBack)؛ خروج در ریشه |
| آپلود تصویر | ⏳ در انتظار تست دستی |
| باز شدن لینک‌های خارجی | ⏳ در انتظار تست دستی |
| بررسی Logcat | ⏳ در انتظار تست دستی |
| تهیهٔ اسکرین‌شات فروشگاه | ✅ ۶ اسکرین‌شات عمومی ۱۰۸۰×۲۴۰۰ |

> ⚠️ **طبق درخواست مأموریت، تا زمانی که همهٔ تست‌های دستی روی دستگاه واقعی انجام نشود،
> خروجی «قابل انتشار نهایی» اعلام نمی‌شود.** تست‌های نیازمند ورود (ورود/خروج، ماندگاری
> نشست، آپلود تصویر) به‌دلیل در اختیار نبودن حساب آزمایشی همچنان در انتظارند.

---

## ۴. کدهای گواهی (بدون اطلاعات محرمانه)

| کلید | SHA-256 گواهی |
| --- | --- |
| Google Play (Upload Key) | `F5:09:98:F9:1C:BE:E6:D6:CD:52:8A:FF:0B:5D:54:A5:95:63:D6:DD:4B:0E:5C:AA:2C:73:80:14:A2:74:89:90` |
| کافه‌بازار | `42:0C:8A:C6:EF:41:B5:2F:F6:51:EB:75:70:BC:8D:9B:FB:1B:2C:9B:A1:B9:AA:30:C3:DF:9D:15:3E:54:8E:E6` |

---

## ۵. خروجی‌های نهایی

| فایل | مسیر | SHA-256 | حجم |
| --- | --- | --- | --- |
| AAB گوگل‌پلی | `mobile/releases/google-play/salmandyar-release.aab` | `937521260233132D639D550816F8608122B4F3F9A3B2906B0312C3AE1C727B8E` | ۴٫۵ MB |
| APK کافه‌بازار | `mobile/releases/bazaar/salmandyar-release.apk` | `02C6BEC0948DC45152ADF7374B4371AF6501254167C7DB495E2643D6D84C5281` | ۴٫۱ MB |

هش دو فایل داخل `releases/` با خروجی مستقیم بیلد Gradle مطابقت کامل دارد (تأیید شد).
