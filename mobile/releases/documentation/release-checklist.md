# چک‌لیست انتشار (Release Checklist) — سالمندیار

> وضعیت‌ها: ✅ انجام‌شده | ⏳ در انتظار | ❌ مسدود/نیازمند اقدام

---

## الف) هویت و پیکربندی اپ
- [x] نام نمایشی فارسی «سالمندیار» و نام انگلیسی «Salmandyar»
- [x] Package ID معتبر: `ir.salmandyar.app`
- [x] versionName = `1.0.0` و versionCode = `1`
- [x] آیکون Adaptive + Splash Screen با لوگوی فعلی
- [x] پشتیبانی RTL (`supportsRtl="true"`) و رنگ برند `#00773B`

## ب) امنیت و حریم خصوصی
- [x] عدم وجود API Key/رمز در سورس و APK
- [x] مسدودسازی Cleartext HTTP در Release
- [x] `allowBackup=false` و `FLAG_SECURE`
- [x] مجوزهای حداقلی (بدون Location)
- [x] بررسی عدم وجود localhost/آدرس توسعه در Release
- [x] تجربهٔ قطع اینترنت (صفحهٔ خطا + تلاش مجدد)
- [x] صفحهٔ سیاست حریم خصوصی در کد (`/privacy`, `/privacy-policy`)
- [x] صفحهٔ حذف حساب در کد (`/account-deletion`) + دکمهٔ درون‌اپ + endpoint
- [ ] **انتشار صفحات حریم خصوصی/حذف حساب روی Production** (نیازمند تأیید مالک)

## پ) الزامات Google Play
- [x] targetSdk = 37 (≥ API 36 الزامی از ۳۱ اوت ۲۰۲۶)
- [x] خروجی به فرمت AAB
- [x] Upload Key مستقل + آمادهٔ Play App Signing
- [ ] تکمیل Data Safety در کنسول (جدول آماده در `privacy-data-safety.md`)
- [ ] ثبت Privacy Policy URL زنده در کنسول
- [ ] ثبت Account Deletion URL زنده در کنسول
- [ ] تکمیل Content rating و Target audience
- [ ] اسکرین‌شات‌ها و Feature Graphic در کنسول

## ت) الزامات کافه‌بازار
- [x] APK Release امضاشده
- [x] آیکون ۵۱۲×۵۱۲
- [ ] تکمیل توضیحات فارسی در پنل
- [ ] بارگذاری اسکرین‌شات‌ها
- [ ] ثبت Privacy Policy URL

## ث) Keystore
- [x] دو کلید مستقل (Play Upload + Bazaar)
- [x] کلیدها و رمزها در `.gitignore` (تأیید با `git check-ignore`)
- [x] پشتیبان رمزگذاری‌شدهٔ خارج از مخزن
- [x] مستندسازی در `signing-guide.md` (بدون افشای رمز)

## ج) بیلد و تست
- [x] `npm run build` موفق
- [x] `dotnet build` و `dotnet test` موفق (۱۰۹ تست)
- [x] `assembleRelease` و `bundleRelease` موفق
- [x] تأیید امضای APK و AAB
- [ ] تست کامل روی دستگاه واقعی (بخش ۳ گزارش تست)

## چ) قبل از کلیک نهایی «ارسال برای بررسی»
- [ ] تأیید مالک برای انتشار واقعی
- [ ] تأیید زنده‌بودن Privacy Policy و Account Deletion
- [x] موجود بودن ۶ اسکرین‌شات نسخهٔ نهایی در `assets/screenshots/`
- [ ] نسخهٔ پشتیبان کلیدها در محل امن تأییدشده
