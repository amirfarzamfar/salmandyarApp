# راهنمای امضای نسخهٔ انتشار (Signing Guide) — سالمندیار

> این سند مرجع نگه‌داری و استفادهٔ کلیدهای امضای اپلیکیشن اندروید است.
> **هیچ رمز عبور، کلید خصوصی یا مقدار محرمانه‌ای در این فایل یا در Git ثبت نشده است.**

---

## ۱. هویت نسخهٔ انتشار

| مورد | مقدار |
| --- | --- |
| نام نمایشی (فارسی) | سالمندیار |
| نام انگلیسی | Salmandyar |
| Package ID | `ir.salmandyar.app` |
| versionName | `1.0.0` |
| versionCode | `1` |
| minSdk | 26 (Android 8.0) |
| targetSdk | 37 |
| compileSdk | 37 |
| ابزار ساخت | AGP 9.4.1 / Gradle 9.8.2 / JDK 21 |

منبع نسخه: `mobile/android/gradle.properties` (کلیدهای `salmandyarVersionCode` و `salmandyarVersionName`).
منبع SDK: `mobile/android/variables.gradle`.

---

## ۲. دو کلید مستقل و چرایی آن

پروژه دو کلید امضای **مستقل** دارد تا انتشار در دو فروشگاه به هم وابسته نباشد:

| کاربرد | فایل کلید | Alias | فایل رمز |
| --- | --- | --- | --- |
| Google Play (Upload Key) | `mobile/android/salmandyar-upload.jks` | `salmandyar-upload` | `mobile/android/keystore.properties` |
| کافه‌بازار | `mobile/android/salmandyar-bazaar.jks` | `salmandyar-bazaar` | `mobile/android/keystore-bazaar.properties` |

مشخصهٔ گواهی‌ها (SSH/SHA-256):

- کلید Google Play: `F5:09:98:F9:1C:BE:E6:D6:CD:52:8A:FF:0B:5D:54:A5:95:63:D6:DD:4B:0E:5C:AA:2C:73:80:14:A2:74:89:90`
- کلید کافه‌بازار: `42:0C:8A:C6:EF:41:B5:2F:F6:51:EB:75:70:BC:8D:9B:FB:1B:2C:9B:A1:B9:AA:30:C3:DF:9D:15:3E:54:8E:E6`
- DN هر دو: `CN=Salmandyar, OU=Salmandyar, O=Salmandyar, L=Tehran, ST=Tehran, C=IR`

---

## ۳. Play App Signing: تفاوت Upload Key و App Signing Key

در Google Play دو کلید وجود دارد و **نباید اشتباه گرفته شوند**:

1. **Upload Key (کلید بارگذاری)** — همان `salmandyar-upload.jks` است. ما با آن فایل AAB را امضا می‌کنیم و در کنسول بارگذاری می‌کنیم. اگر این کلید گم شود، Google اجازهٔ **بازنشانی (reset)** آن را می‌دهد، چون کلید نهایی امضا نیست.
2. **App Signing Key (کلید امضای برنامه)** — Google آن را در سرورهای خودش نگه می‌دارد و با آن، نسخهٔ نهایی نصب‌شده روی دستگاه کاربران را امضا می‌کند.

نتیجه: کلید اصلی امضای نسخهٔ نصب‌شده در اختیار ما نیست و از ما محافظت می‌شود. تنها در اولین بارگذاری باید گزینهٔ «Let Google manage your app signing key» را انتخاب کنیم (پیش‌فرض فعلی Google Play).

> برای کافه‌بازار چنین سرویسی وجود ندارد؛ بنابراین **کلید `salmandyar-bazaar.jks` تنها کلید امضای اپ در بازار است و گم شدن آن = عدم امکان انتشار به‌روزرسانی** (کاربران باید اپ را حذف و دوباره نصب کنند). از این کلید با احتیاط کامل نگه‌داری کنید.

---

## ۴. دستورهای ساخت خروجی‌ها

پیش‌نیاز: `JAVA_HOME` به JDK 21 اشاره کند.

```powershell
cd mobile/android
$env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot\'

# AAB برای Google Play (پیش‌فرض: -PsignTarget=play)
.\gradlew.bat bundleRelease -PsignTarget=play

# APK برای کافه‌بازار
.\gradlew.bat assembleRelease -PsignTarget=bazaar
```

خروجی‌ها:

- AAB: `mobile/android/app/build/outputs/bundle/release/app-release.aab`
- APK: `mobile/android/app/build/outputs/apk/release/app-release.apk`

منطق انتخاب کلید و بارگذاری رمزها در `mobile/android/app/build.gradle` تعریف شده است
(توابع `loadSigningProperties` و `resolveSigning`). اگر فایل `.properties` موجود نباشد،
Gradle مقادیر را از متغیرهای محیطی می‌خواند:

| متغیر محیطی | کاربرد |
| --- | --- |
| `SALMANDYAR_KEYSTORE_PATH` / `_PASSWORD` / `_KEY_ALIAS` / `_KEY_PASSWORD` | کلید Google Play |
| `SALMANDYAR_BAZAAR_KEYSTORE_PATH` / `_PASSWORD` / `_KEY_ALIAS` / `_KEY_PASSWORD` | کلید کافه‌بازار |

اگر هیچ اطلاعات امضایی موجود نباشد، بیلد **بدون امضا** ساخته می‌شود و متوقف نمی‌شود
(برای CI قابل‌قبول است). اما برای انتشار تجاری حتماً باید امضا داشته باشد.

---

## ۵. بررسی صحت امضا

```powershell
# APK
C:\Android\sdk\build-tools\37.0.0\apksigner.bat verify --print-certs app\build\outputs\apk\release\app-release.apk

# AAB
& "$env:JAVA_HOME\bin\keytool.exe" -printcert -jarfile app\build\outputs\bundle\release\app-release.aab
```

خروجی مورد انتظار: `Verified ... v2 scheme: true` و تطابق SHA-256 گواهی با مقادیر بخش ۲.

---

## ۶. نگه‌داری و پشتیبان کلیدها

- فایل‌های کلید (`*.jks`) و فایل‌های رمز (`keystore*.properties`, `keystore-backup-password.txt`) **همه در `.gitignore` هستند** و هرگز نباید Commit شوند. تأیید:
  ```powershell
  git check-ignore -v mobile/android/salmandyar-upload.jks
  git ls-files mobile/android | Select-String -Pattern "\.jks|keystore"
  ```
  (خروجی دستور دوم باید خالی باشد.)

- **پشتیبان رمزگذاری‌شدهٔ خارج از مخزن:**
  - مسیر: `C:\Users\amirFarzam\Desktop\salmandyar-keys-backup\salmandyar-keystores-backup.enc`
  - SHA-256 فایل پشتیبان: `2F3C20C2311BA10CA9D9CA1F7CCF45A4006EA76F72966E39CC1184989399F5A0`
  - ابزار پشتیبان/بازیابی: `C:\Users\amirFarzam\Desktop\salmandyar-keys-backup\keystore-backup.ps1`
  - رمز پشتیبان: در فایل `mobile/android/keystore-backup-password.txt` (محرمانه، gitignored)

  الگوریتم: AES-256-CBC (PKCS7) + PBKDF2-HMAC-SHA256 (۲۰۰٬۰۰۰ تکرار) + HMAC-SHA256 به‌صورت Encrypt-then-MAC.

  بازیابی:
  ```powershell
  cd C:\Users\amirFarzam\Desktop\salmandyar-keys-backup
  .\keystore-backup.ps1 -Mode Decrypt -InputFile .\salmandyar-keystores-backup.enc `
      -OutputDir .\restored -Password (Get-Content "<مسیر>\mobile\android\keystore-backup-password.txt")
  ```

> **هشدار:** فایل کلید امضای کافه‌بازار را در چند محل مطمئن (فضای ابری رمزگذاری‌شده،
> حافظهٔ فلش رمزگذاری‌شده) نگه دارید. از بین رفتن آن قابل‌بازیابی نیست.

---

## ۷. نکتهٔ محیط ساخت (فقط این ماشین)

شبکهٔ این ماشین به `dl.google.com` دسترسی ندارد؛ برای همین یک init script سطح‌محیط نوشته شده
تا مصنوعات Google Maven از آینه‌های در دسترس (Aliyun / Huawei) خوانده شوند:

- فایل: `C:\Users\amirFarzam\.gradle\init.d\00-salmandyar-mirrors.gradle`

این فایل **بخشی از مخزن پروژه نیست** و روی ماشینی که به `dl.google.com` دسترسی دارد
هیچ تأثیری ندارد (Gradle اول مخازن پروژه را می‌خواند و به این آینه‌ها نیاز پیدا نمی‌کند).
