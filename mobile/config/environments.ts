/**
 * پروفایل محیط‌های اپلیکیشن موبایل سالمندیار — فاز ۳
 *
 * انتخاب محیط با متغیر محیطی CAP_ENV انجام می‌شود:
 *   PowerShell:  $env:CAP_ENV='staging'; npm run config:runtime; npx cap sync android
 *   مقادیر مجاز: local (پیش‌فرض) | development | staging | production
 *
 * آدرس هر محیط قابل تنظیم است:
 *   CAP_DEV_URL        آدرس سرور توسعه (مثلاً http://192.168.1.20:3000)
 *   CAP_STAGING_URL    آدرس محیط آزمایشی (باید HTTPS باشد)
 *   CAP_TRUSTED_HOSTS  دامنه‌های مورداعتماد اضافی، جداشده با کاما
 *
 * پرچم صفحه تشخیصی Native (فاز ۶) — فقط در محیط local قابل فعال‌سازی است:
 *   CAP_NATIVE_LAB=1   نمایش «آزمایشگاه Native» برای تست قابلیت‌های بومی
 *
 * نمونه اتصال به Staging:
 *   $env:CAP_ENV='staging'; $env:CAP_STAGING_URL='https://<staging-host>'
 *   npm run config:runtime ; npx cap sync android
 *
 * نکته: مقدار واقعی آدرس فقط از متغیرهای محیطی خوانده می‌شود و در مخزن
 * Git ثبت نمی‌شود (www/runtime-config.js در .gitignore نادیده گرفته شده است).
 * اگر آدرس Staging تعیین نشده باشد، اپ خطای پیکربندی نمایش می‌دهد و به هیچ
 * محیط دیگری (از جمله Production) متصل نمی‌شود.
 *
 * این فایل کاملاً داخل mobile/ است و هیچ اثری روی وب یا بک‌اند ندارد.
 */

export type CapEnvironment = "local" | "development" | "staging" | "production";

export interface EnvironmentProfile {
  /** نام نمایشی محیط (فارسی). */
  label: string;
  /**
   * آدرس نسخه آنلاین که داخل WebView بارگذاری می‌شود.
   * رشته خالی = فقط پوسته محلی باندل‌شده؛ هیچ اتصال شبکه‌ای برقرار نمی‌شود.
   */
  url: string;
  /**
   * دامنه‌های مورداعتماد که مجازند داخل WebView بمانند.
   * هر لینکی خارج از این فهرست در مرورگر سیستم باز می‌شود.
   */
  allowNavigation: string[];
}

/** خواندن متغیر محیطی بدون وابستگی به تایپ‌های Node. */
function readEnv(name: string): string {
  const env = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  return (env?.[name] ?? "").trim();
}

function hostnameOf(url: string): string {
  if (!url) {
    return "";
  }
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter((value) => value.length > 0)));
}

const devUrl = readEnv("CAP_DEV_URL");
const stagingUrl = readEnv("CAP_STAGING_URL");
const extraTrustedHosts = readEnv("CAP_TRUSTED_HOSTS")
  .split(",")
  .map((host) => host.trim())
  .filter((host) => host.length > 0);

export const environments: Record<CapEnvironment, EnvironmentProfile> = {
  // پیش‌فرض: پوسته محلی باندل‌شده، بدون هیچ اتصال شبکه‌ای.
  local: {
    label: "پوسته محلی (بدون اتصال)",
    url: "",
    allowNavigation: [],
  },

  // توسعه روی شبکه محلی. آدرس 10.0.2.2 یعنی «میزبان» از دید شبیه‌ساز اندروید.
  development: {
    label: "توسعه (سرور محلی)",
    url: devUrl,
    allowNavigation: unique([
      hostnameOf(devUrl),
      "localhost",
      "10.0.2.2",
      ...extraTrustedHosts,
    ]),
  },

  // محیط آزمایشی. آدرس باید با CAP_STAGING_URL تعیین شود.
  staging: {
    label: "آزمایشی (Staging)",
    url: stagingUrl,
    allowNavigation: unique([hostnameOf(stagingUrl), ...extraTrustedHosts]),
  },

  /*
   * فاز ۸ — نقطهٔ تصمیم‌گیری Production (مستند):
   *
   * طبق سیاست پروژه، اتصال Remote برای Production در این فاز عمداً غیرفعال
   * است و باید غیرفعال بماند. هیچ دامنه‌ای حدس زده یا تنظیم نمی‌شود.
   *
   * برای فعال‌سازی نسخهٔ تولید در آینده، باید آدرس رسمی و تأییدشدهٔ Production
   * توسط مالک پروژه اعلام شود؛ سپس مقدار آن به‌صورت زیر تعیین می‌گردد:
   *     $env:CAP_ENV='production'; $env:CAP_PRODUCTION_URL='https://<official-host>'
   * و پس از تأیید، فیلد url این پروفایل از متغیر محیطی CAP_PRODUCTION_URL پر شود.
   * تا آن زمان اپ نسخهٔ Release به هیچ محیطی (نه Local و نه Development) متصل نمی‌شود.
   *
   * allowNavigation فقط با hostname دقیق تعریف می‌شود؛ الگوی Wildcard ممنوع است.
   */
  production: {
    label: "تولید — Remote URL غیرفعال (سیاست پروژه)",
    url: "",
    allowNavigation: unique([
      "salmandyarapp.ir",
      ...extraTrustedHosts,
    ]),
  },
};

/** تبدیل نام محیط به یک مقدار معتبر؛ مقدار ناشناخته به local برمی‌گردد. */
export function resolveEnvironment(name: string | undefined): CapEnvironment {
  const value = (name ?? "").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(environments, value)
    ? (value as CapEnvironment)
    : "local";
}

export const activeEnvironment: CapEnvironment = resolveEnvironment(
  readEnv("CAP_ENV")
);

export const activeProfile: EnvironmentProfile = environments[activeEnvironment];

/**
 * محیط فعال منتظر یک آدرس راموت است ولی آدرس تعیین نشده است.
 *
 * در این حالت اپ هیچ‌گاه نباید به‌صورت خودکار به محیط دیگری (به‌ویژه
 * Production) برگردد؛ بلکه باید خطای پیکربندی واضح نمایش دهد.
 */
export const isRemoteUrlMissing =
  activeEnvironment !== "local" &&
  activeEnvironment !== "production" &&
  activeProfile.url.length === 0;

/**
 * محیط فعال، اتصال راموت را عمداً غیرفعال کرده است (سیاست پروژه برای Production).
 * این یک خطای پیکربندی نیست.
 */
export const isRemoteLocked = activeEnvironment === "production";

/**
 * فعال‌بودن «آزمایشگاه Native» (صفحه تشخیصی فاز ۶).
 *
 * این صفحه فقط در محیط local و تنها با تنظیم صریح `CAP_NATIVE_LAB=1` فعال
 * می‌شود؛ بنابراین در development، staging و production هرگز قابل نمایش
 * نیست و با هیچ آدرسی قابل دسترسی نخواهد بود.
 */
export const isNativeLabEnabled =
  activeEnvironment === "local" && readEnv("CAP_NATIVE_LAB") === "1";
