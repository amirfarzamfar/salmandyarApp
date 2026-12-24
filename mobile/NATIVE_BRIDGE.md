# Native Bridge — قرارداد ارتباط وب‌اپ سالمندیار با قابلیت‌های بومی

این سند قرارداد (contract) ارتباط وب‌اپلیکیشن سالمندیار با قابلیت‌های Native
اپلیکیشن موبایل (Capacitor) را تعریف می‌کند.

> وضعیت: **فاز ۶ — طراحی و آماده‌سازی**
> در این فاز هیچ اتصالی از `frontend/` به این قرارداد انجام نشده است. پلاگین‌ها
> نصب، در «آزمایشگاه Native» روی دستگاه واقعی اجرا و در همین سند مستند شده‌اند.
> اتصال صفحات واقعی سالمندیار به این Bridge به فاز بعد موکول شده است.

---

## ۱. اصول کلی

1. **بدون تغییر در Frontend/Backend:** این قرارداد فقط مشخص می‌کند وب‌اپ
   «چگونه» می‌تواند در آینده با Native حرف بزند. هیچ کدی در `frontend/` یا
   `backend/` تغییر نکرده است.
2. **معماری Remote WebView حفظ می‌شود:** زمانی که محیط فعال آدرس داشته باشد
   (`development` / `staging`)، صفحات وب از سرور بارگذاری می‌شوند و همین
   قرارداد داخل همان WebView قابل استفاده است. هیچ خروجی استاتیک جایگزینی
   ساخته نشده است.
3. **هر قابلیت فقط در بستر بومی فعال است:** در مرورگر عادی وب، همه فراخوانی‌ها
   باید با «رفتار جایگزین» (بخش ۷) مدیریت شوند.
4. **هیچ داده بیماری به‌صورت خودکار ذخیره نمی‌شود:** ذخیره‌سازی تصویر بالینی در
   گالری عمومی ممنوع است (`saveToGallery: false`).

## ۲. دسترسی به پلاگین‌ها

داخل WebView، پلاگین‌ها از طریق پل Capacitor در دسترس‌اند:

```js
const P = window.Capacitor?.Plugins ?? {};
const { Camera, Filesystem, Share, Browser, Keyboard } = P;
```

تشخیص محیط بومی:

```js
const isNative = window.Capacitor?.isNativePlatform?.() === true;
```

## ۳. قرارداد دوربین

### ۳.۱ عکس‌برداری

```js
const media = await Camera.takePhoto({
  quality: 70,               // فقط JPEG
  targetWidth: 1280,         // محدودکردن حجم ارسالی
  correctOrientation: true,  // اصلاح چرخش در حالت Portrait
  saveToGallery: false,      // الزامی — تصویر بالینی در گالری عمومی ذخیره نشود
  includeMetadata: true,     // برای دریافت size/format بدون فراخوانی اضافی
});
```

### ۳.۲ انتخاب از گالری

```js
const { results } = await Camera.chooseFromGallery({
  mediaType: "photo",
  allowMultipleSelection: false,
  includeMetadata: true,
});
const media = results[0];
```

روی Android 13+ انتخاب تصویر از طریق **Photo Picker سیستمی** انجام می‌شود و
نیازی به مجوز خواندن حافظه نیست؛ روی نسخه‌های قدیمی‌تر `READ_EXTERNAL_STORAGE`
(با `maxSdkVersion="32"`) درخواست می‌شود.

### ۳.۳ ساختار خروجی موفق

```jsonc
{
  "type": "Photo",
  "uri": "file:///data/user/0/ir.salmandyar.app/cache/xxxx.jpeg", // مسیر واقعی فایل (Native)
  "webPath": "capacitor://localhost/_capacitor_file_/data/.../xxxx.jpeg", // فقط برای <img src>
  "saved": false, // ذخیره در گالری عمومی — همیشه false
  "metadata": {
    "size": 184320,           // بایت
    "format": "jpeg",         // Android ممکن است "jpg" بدهد
    "resolution": "1280x960",
    "creationDate": "2026-12-24T09:00:00.000Z"
  }
}
```

**قواعد مصرف‌کننده:**

- برای نمایش از `webPath` و برای عملیات فایل از `uri` استفاده شود.
- **هیچ‌گاه** از `resultType: "base64"` / `dataUrl` استفاده نشود؛ تصویر باید
  فقط به‌صورت URI جابه‌جا شود.
- قبل از استفاده، `metadata.size` با سقف مجاز مقایسه شود (پیشنهاد پروژه:
  ۸ مگابایت).
- مجاز بودن `metadata.format` بررسی شود (`jpeg` یا `jpg`).

### ۳.۴ مدیریت مجوز

```js
const status = await Camera.checkPermissions();     // { camera, photos }
const after = await Camera.requestPermissions({ permissions: ["camera", "photos"] });
```

وضعیت‌های ممکن: `granted` | `denied` | `prompt` | `prompt-with-rationale` | `limited`.

> نکته فنی: پلاگین دوربین مجوز `CAMERA` را **خودش اعلام نمی‌کند**؛ اگر در
> `AndroidManifest.xml` اپ اعلام نشده باشد، پلاگین آن را «اعلام‌نشده» می‌بیند و
> وضعیت را `granted` گزارش می‌کند در حالی که دوربین واقعاً کار نمی‌کند. این مجوز
> در فاز ۶ به Manifest اضافه شده است.

### ۳.۵ خطاها

| حالت | رفتار مورد انتظار | پیام پیشنهادی به کاربر |
|---|---|---|
| لغو توسط کاربر | `reject` با پیام حاوی `cancel` | «عملیات لغو شد.» |
| مجوز رد شده | `reject` با پیام حاوی `denied`/`permission` | «برای این کار به مجوز دوربین نیاز است.» |
| نبود قابلیت روی پلتفرم | `unimplemented` | «این قابلیت در این دستگاه در دسترس نیست.» |
| حجم بیشتر از سقف | خطا در سمت وب (بدون فراخوانی Native) | «حجم تصویر بیش از حد مجاز است.» |

## ۴. قرارداد فایل

فضای پیشنهادی: `Directory.Data` (فضای خصوصی اپلیکیشن، بدون نیاز به مجوز).

```js
// نوشتن
await Filesystem.writeFile({
  path: "native-lab/lab-note.txt",
  data: "…",
  directory: "DATA",
  encoding: "utf8",
});

// خواندن
const { data } = await Filesystem.readFile({
  path: "native-lab/lab-note.txt",
  directory: "DATA",
  encoding: "utf8",
});

// مسیر واقعی فایل (برای اشتراک‌گذاری)
const { uri } = await Filesystem.getUri({ path: "native-lab/lab-note.txt", directory: "DATA" });

// اطلاعات
const { size, mtime } = await Filesystem.stat({ path: "native-lab/lab-note.txt", directory: "DATA" });

// کپی از مسیر موقت دوربین به فضای خصوصی
await Filesystem.copy({
  from: media.uri,                     // file:// خروجی دوربین
  to: "native-lab/lab-photo.jpg",
  toDirectory: "DATA",
});

// حذف
await Filesystem.deleteFile({ path: "native-lab/lab-note.txt", directory: "DATA" });
```

**کاربردهای آینده:** خروجی PDF گزارش مراقبت، گزارش عملکرد پرستار، مستندات
بیمار و گزارش‌های مدیریتی. تولید PDF و APIهای وب در این فاز **تغییر نکرده‌اند**؛
فقط زیرساخت نوشتن/خواندن/حذف آماده شده است.

**مدیریت خطا:** نبود فضا یا خطای دسترسی به‌صورت `reject` برمی‌گردد و باید به
پیام فارسی قابل‌فهم تبدیل شود. فایل‌های موقت باید پس از استفاده حذف شوند
(`rmdir` با `recursive: true` روی پوشه آزمایشی).

## ۵. قرارداد اشتراک‌گذاری

```js
await Share.share({
  title: "گزارش مراقبت",
  text: "…",
  files: [fileUri],     // باید file:// باشد
  dialogTitle: "اشتراک‌گذاری فایل",
});
```

**قید مهم:** پلاگین `Share` فایل را **کپی نمی‌کند** و مستقیماً با `FileProvider`
اپ باز می‌کند (`<packageName>.fileprovider`). بنابراین مسیر فایل باید در
`res/xml/file_paths.xml` پوشش داده شده باشد. در فاز ۶ موارد زیر پوشش داده شد:

- `cache-path` (فایل موقت دوربین)
- `files-path` (فایل‌های فضای خصوصی اپ)

اگر مسیری خارج از این‌ها باشد، اشتراک‌گذاری با خطای `IllegalArgumentException`
شکست می‌خورد.

## ۶. قرارداد لینک خارجی

```js
await Browser.open({ url: "https://example.com/" });
```

**قواعد الزامی:**

1. فقط پروتکل `https:` مجاز است؛ `http`، `javascript:`، `intent:`، `file:` و
   `data:` باید **پیش از** فراخوانی رد شوند.
2. لینک‌های داخلی سالمندیار (دامنه‌های `allowNavigation`) داخل WebView می‌مانند
   و به `Browser` پاس داده نمی‌شوند.
3. `allowNavigation` با الگوی `*` بازنویسی نشود؛ فقط `hostname` دقیق دامنه‌ها
   ([environments.ts](config/environments.ts)).

```js
function openExternal(rawUrl) {
  const url = new URL(rawUrl); // ورودی نامعتبر → exception
  if (url.protocol !== "https:") throw new Error("فقط https مجاز است");
  return Browser.open({ url: url.toString() });
}
```

**بازگشت از مرورگر:** `Browser.addListener("browserFinished", …)` و
`browserPageLoaded` در اندروید پشتیبانی می‌شوند؛ پس از بستن مرورگر، اپ به
WebView برمی‌گردد و `handleOnResume` اجرا می‌شود.

## ۷. رفتار جایگزین در مرورگر عادی وب

| قابلیت | در وب (بدون Native) |
|---|---|
| `Camera.takePhoto` | `<input type="file" capture>` — نتیجه‌ای متفاوت با Native دارد |
| `Camera.chooseFromGallery` | `<input type="file" accept="image/*">` |
| `Camera.requestPermissions` | پیاده‌سازی نشده (`unimplemented`) — با try/catch مدیریت شود |
| `Filesystem.*` | روی وب به IndexedDB می‌نگارد، نه فایل واقعی — برای مسیرهای گزارش استفاده نشود |
| `Share.share` | از `navigator.share` استفاده می‌کند؛ ممکن است پشتیبانی نشود |
| `Browser.open` | `window.open` در تب جدید |
| `Keyboard.*` | بی‌اثر (کیبورد سیستمی مرورگر) |

**قاعده:** هر مصرف‌کننده باید با `Capacitor.isNativePlatform()` شاخه‌بندی کند و
در غیر بومی، رفتار وب را انتخاب کند؛ نه اینکه فراخوانی Native را بدون بررسی
انجام دهد.

## ۸. ساختار یکسان خطاها

پیشنهاد قرارداد برای لایه وب (در فاز بعد):

```ts
type BridgeError = {
  ok: false;
  code:
    | "cancelled"      // کاربر لغو کرد
    | "permission"     // مجوز داده نشد
    | "unsupported"    // پلتفرم پشتیبانی نمی‌کند
    | "too_large"      // حجم/نوع مجاز نیست
    | "storage"        // خطای فایل/فضا
    | "unknown";
  message: string; // پیام قابل‌نمایش فارسی
  raw?: string;    // پیام خام پلاگین (بدون داده حساس)
};

type BridgeResult<T> = { ok: true; value: T } | BridgeError;
```

## ۹. امنیت و لاگ

- در لاگ‌ها فقط **فرمت، حجم و نوع** ثبت شود؛ محتوای تصویر، مسیر کامل کاربر و
  هیچ توکن/شناسه‌ای ثبت نشود.
- تصاویر آزمایشی باید فاقد هرگونه اطلاعات شناسایی بیمار باشند.
- تصاویر بالینی فقط در فضای خصوصی اپ نگه‌داری شوند و پاک‌سازی فایل موقت پس از
  استفاده الزامی است.

## ۱۰. فایل‌های مرتبط

| مسیر | توضیح |
|---|---|
| `mobile/www/native-lab.html` | اجرای واقعی همه قابلیت‌های بالا (فقط با `CAP_NATIVE_LAB=1`) |
| `mobile/config/environments.ts` | پرچم `isNativeLabEnabled` و پروفایل محیط‌ها |
| `mobile/scripts/generate-runtime-config.ts` | انتشار `nativeLab` در `runtime-config.js` |
| `mobile/android/app/src/main/AndroidManifest.xml` | مجوزها و FileProvider |
| `mobile/android/app/src/main/res/xml/file_paths.xml` | مسیرهای مجاز `FileProvider` |
