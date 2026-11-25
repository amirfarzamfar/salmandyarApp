# معماری و پیشرفت پروژه چندسازمانی سالمندیار (Multi-Tenant SaaS)

> این سند مرجع اصلی مأموریت تبدیل سالمندیار به پلتفرم چندسازمانی است.
> در صورت قطع Context، از همین فایل برای ادامه کار استفاده می‌شود.

## ۱. گزارش معماری موجود (بازرسی انجام‌شده)

### Backend
- **Solution:** `backend/Salmandyar.sln` با ۴ پروژه:
  - `Salmandyar.Domain` — موجودیت‌ها، Enumها، Constants (Roles, Permissions).
  - `Salmandyar.Application` — DTOها، سرویس‌ها (Interface + پیاده‌سازی خدمات سراسری)، Validatorها.
  - `Salmandyar.Infrastructure` — `ApplicationDbContext`, Migrationها، Identity، JWT، سرویس‌های پیاده‌سازی، BackgroundServiceها.
  - `Salmandyar.API` — کنترلرها، Hubهای SignalR، `Program.cs`.
- **ORM:** EF Core 8.0.4 + `Npgsql.EntityFrameworkCore.PostgreSQL` 8.0.4، TargetFramework `net8.0`.
- **Identity:** `IdentityDbContext<User>` با `UserManager<User>`/`RoleManager<IdentityRole>`.
- **Migrationها:** `backend/src/Salmandyar.Infrastructure/Migrations/` (آخرین: `20261121192955_AddCarePlanModule`).
- **پیکربندی EF:** تمام تنظیمات به‌صورت Inline داخل `ApplicationDbContext.OnModelCreating` (خط ۱۹۲ تا ۳۱۹۹) به‌همراه `LabModelConfiguration`.
- **احراز هویت:** JWT Bearer ساخته‌شده در `JwtTokenGenerator`. Claimهای نقش (`ClaimTypes.Role`) و مجوز (`permission`) داخل توکن قرار می‌گیرند. اعتبارسنجی SecurityStamp در `OnTokenValidated`.
- **الگوی مجوز:** هیچ Policy/Attribute سفارشی وجود ندارد؛ کنترلرها به‌صورت Inline متد `HasPermission(string)` دارند که `User.HasClaim("permission", x)` را بررسی می‌کند و SuperAdmin/Admin را Bypass می‌کند.
- **ماژول‌های موجود:** بیماران، مراقبین (Caregiver)، خدمات، گزارش پرستاری، کاردکس/دارو، علائم حیاتی، آزمایشگاه، برنامه مراقبتی (CarePlan)، ارزیابی، شیفت، CMS/Content، رسانه، آگهی‌ها (Ads/Bale)، آکادمی، قراردادها، اعلان‌ها + SignalR، تنظیمات (`*Settings`).

### Frontend
- **Next.js 16.1.1** (App Router) + React 19 + Tailwind v4 + Radix UI + TanStack Query + axios.
- **پنل ادمین:** `frontend/src/app/dashboard/` با `layout.tsx` که `ProtectedRoute` (نقش‌های Admin/Supervisor/SuperAdmin/Manager)، `Sidebar` و `Header` دارد.
- **منوی Sidebar:** آرایه `navigation` به‌صورت Inline در `src/components/dashboard/Sidebar.tsx`.
- **لایه API:** `src/lib/axios.ts` (نمونه axios با interceptor توکن) + سرویس‌های `src/services/*.service.ts`.
- **وضعیت احراز هویت:** `src/lib/auth-session.ts` (کلیدهای `token`, `user`, کوکی `salmandyar_auth_token`)، `src/components/auth/UserContext.tsx` (`useUser`).
- **Theme:** Tailwind v4 بدون config؛ رنگ‌ها مستقیماً از پالت پیش‌فرض (teal به‌عنوان رنگ برند). RTL ثابت (`dir="rtl"`).
- **نقطه اتصال**: افزودن بخش «مدیریت سازمان‌ها» در `Sidebar.tsx` و روت `src/app/dashboard/admin/organizations/`.

### شکاف‌های شناسایی‌شده برای Multi-Tenant
1. هیچ موجودیت/مفهوم Organization/Tenant وجود ندارد.
2. توکن JWT هیچ Context سازمانی ندارد.
3. هیچ لایه جداسازی داده بین سازمان‌ها وجود ندارد.
4. نقش‌ها و مجوزها سراسری‌اند (Org-scoped نیستند).
5. هیچ سیستم اشتراک/ظرفیت/کمیسیون وجود ندارد.

## ۲. الگوی معماری انتخاب‌شده
- **Shared Database / Shared Schema** با ستون `OrganizationId` (بدون دیتابیس جدا برای هر سازمان، مطابق دستور).
- **Tenant Context** از Claim معتبر توکن (`organization_id`) + اعتبارسنجی عضویت در سرور تعیین می‌شود؛ هرگز از ورودی کاربر پذیرفته نمی‌شود.
- **جداسازی داده:** فیلتر اجباری بر اساس `OrganizationId` در سرویس‌ها + محافظ `OrganizationAccessGuard` + ثبت Audit. (Global Query Filter به دلیل نبود `OrganizationId` روی تمام موجودیت‌های موجود و ریسک Regression، در این فاز اعمال نشد و به‌صورت لایه‌ای پیاده شده است.)
- **مالکیت بیمار/پرسنل:** هویت پایه در `User`/`CareRecipient` می‌ماند و ارتباط چندسازمانی از طریق جدول‌های واسط `PatientOrganization` و `EmployeeOrganization` مدیریت می‌شود.
- **ماژول‌ها:** سه سطح کنترل: (۱) ماژول در پلن، (۲) ماژول برای سازمان (`OrganizationModuleOverride`)، (۳) مجوز کاربر.

## ۳. وضعیت پیشرفت

| فاز | شرح | وضعیت |
|-----|-----|-------|
| ۱ | گزارش معماری | ✅ انجام شد |
| ۲ | مدل دیتابیس چندسازمانی | ✅ انجام شد |
| ۳ | Backend + Migration | ✅ انجام شد |
| ۴ | احراز هویت/Context/مجوز | ✅ انجام شد |
| ۵ | APIهای سازمان/بیمار/پرسنل/اشتراک | ✅ انجام شد |
| ۶ | پنل Super Admin | ✅ انجام شد |
| ۷ | پنل سازمانی | ✅ انجام شد |
| ۸ | برندینگ + ماژول‌ها | ✅ انجام شد |
| ۹ | اشتراک/ظرفیت/پرداخت/کمیسیون | ✅ انجام شد |
| ۱۰ | اعلان‌ها/گزارش/Audit | ✅ انجام شد |
| ۱۱ | Build + Migration آزمایشی + تست | ✅ انجام شد |
| ۱۲ | رفع خطا | ✅ انجام شد |
| ۱۳ | مستندات نهایی | ✅ انجام شد |

> یادداشت: این جدول در پایان هر فاز به‌روزرسانی می‌شود.

## ۴. نتایج واقعی اجرا و صحت‌سنجی (آخرین به‌روزرسانی)

### Build
- **Backend:** `dotnet build Salmandyar.sln` → **موفق** با «۰ Error» (۲۷ Warning، همگی از کدهای موجود قبلی؛ هیچ خطای جدیدی از تغییرات چندسازمانی نیست).
- **Frontend:** `npm run build` (Next.js 16.1.1 / Turbopack) → **موفق**؛ کامپایل TypeScript بی‌خطا و تولید ۱۶۷ روت شامل تمام صفحات پلتفرم و سازمان.

### تست‌ها
- **دستور:** `dotnet test tests\Salmandyar.API.Tests\Salmandyar.API.Tests.csproj`
- **نتیجه:** `Passed! - Failed: 0, Passed: 41, Skipped: 0, Total: 41`
- **تست‌های جدید (۲۵ سناریوی جداسازی سازمان):** فایل `tests/Salmandyar.API.Tests/MultiTenancyIsolationTests.cs` با اجرای واقعی سرویس‌های `OrganizationAccessGuard`، `OrganizationAuditService` و `GlobalDirectoryService` روی SQLite در حافظه:
  - محافظ دسترسی: بدون Context، احراز هویت‌نشده، Super Admin، عضو فعال، عضو سازمان دیگر، عضویت Suspended/Pending/Removed، بدون عضویت.
  - دسترسی مدیریتی: Super Admin، مالک، نقش OrganizationAdmin/Owner، عضو عادی، غیرعضو.
  - مجوز: Super Admin، دارای مجوز، فاقد مجوز.
  - Audit: نمای سراسری (غیرمجاز/مجاز)، محدوده سازمانی (فقط رویدادهای همان سازمان)، عدم دسترسی به Audit سازمان دیگر.
  - نمای سراسری: بیماران/پرسنل (غیرمجاز/مجاز).
- **۱۶ تست قبلی** (`AdminContentControllerTests`) نیز بدون شکست باقی ماند.

### صفحات Frontend افزوده‌شده در این فاز
- **پنل پلتفرم (Super Admin):** `dashboard/platform` (داشبورد)، `organizations`، `subscription-plans`، `patients`، `employees`، `finance`، `audit`.
- **پنل سازمان:** `dashboard/organization` (خلاصه)، `members`، `roles`، `modules`، `subscription`، `branding`.
- **کامپوننت مشترک:** `components/multi-tenancy/MtUi.tsx`.

### نکات صادقانه و محدودیت‌های فاز
- صحت‌سنجی UI به‌صورت Build موفق TypeScript انجام شده است؛ تست تعاملی End-to-End در مرورگر با داده واقعی PostgreSQL انجام نشده است.
- تست‌های جداسازی روی SQLite در حافظه اجرا شده‌اند؛ رفتار Provider در PostgreSQL (مثل `ILike`) در مسیرهای دارای داده واقعی به‌صورت مستقل تست نشده است.
- Global Query Filter به‌صورت عمدی اعمال نشد؛ جداسازی از طریق فیلتر صریح `OrganizationId` در سرویس‌ها + `OrganizationAccessGuard` پیاده شده است.
