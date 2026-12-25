/**
 * تولید پیکربندی زمان‌اجرای پوسته وب — فاز ۳
 *
 * خروجی: mobile/www/runtime-config.js
 * این فایل توسط پوسته محلی (index.html) و صفحه خطا (error.html) خوانده می‌شود
 * تا بدانند محیط فعال چیست و در صورت نیاز به کدام آدرس برگردند.
 *
 * اجرا: npm run config:runtime
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { activeEnvironment, activeProfile, isNativeLabEnabled, isRemoteLocked, isRemoteUrlMissing } from "../config/environments.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outputFile = join(here, "..", "www", "runtime-config.js");

const payload = {
  env: activeEnvironment,
  label: activeProfile.label,
  url: activeProfile.url,
  allowNavigation: activeProfile.allowNavigation,
  // حالت‌های پیکربندی که پوسته محلی باید بر اساس آن‌ها تصمیم بگیرد.
  urlMissing: isRemoteUrlMissing,
  remoteLocked: isRemoteLocked,
  // صفحه تشخیصی Native (فاز ۶) — فقط در محیط local با CAP_NATIVE_LAB=1.
  nativeLab: isNativeLabEnabled,
};

const content =
  "/* فایل تولیدشده — دستی ویرایش نکنید؛ با «npm run config:runtime» بازساخته می‌شود. */\n" +
  `window.SALMANDYAR_RUNTIME = ${JSON.stringify(payload, null, 2)};\n`;

writeFileSync(outputFile, content, "utf8");

console.log(
  `[runtime-config] env=${payload.env} url=${payload.url || "(بدون آدرس — پوسته محلی)"}`
);

if (isRemoteUrlMissing) {
  const variable = activeEnvironment === "staging" ? "CAP_STAGING_URL" : "CAP_DEV_URL";
  console.warn(
    `[runtime-config] خطای پیکربندی: برای محیط «${activeProfile.label}» آدرس تعیین نشده است. ` +
      `متغیر محیطی ${variable} را تنظیم کنید. تا آن زمان اپ خطای پیکربندی نمایش می‌دهد ` +
      `و به هیچ محیط دیگری (از جمله Production) متصل نمی‌شود.`
  );
}

if (isRemoteLocked) {
  console.warn(
    "[runtime-config] توجه: طبق سیاست پروژه، اتصال راموت برای Production در این فاز غیرفعال است."
  );
}

if (isNativeLabEnabled) {
  console.warn(
    "[runtime-config] توجه: «آزمایشگاه Native» فعال است (CAP_NATIVE_LAB=1). " +
      "این صفحه فقط برای تست دستی روی دستگاه است و در Staging/Production نمایش داده نمی‌شود."
  );
}
