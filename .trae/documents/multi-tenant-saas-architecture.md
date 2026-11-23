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
| ۲ | مدل دیتابیس چندسازمانی | 🔄 در حال انجام |
| ۳ | Backend + Migration | ⏳ |
| ۴ | احراز هویت/Context/مجوز | ⏳ |
| ۵ | APIهای سازمان/بیمار/پرسنل/اشتراک | ⏳ |
| ۶ | پنل Super Admin | ⏳ |
| ۷ | پنل سازمانی | ⏳ |
| ۸ | برندینگ + ماژول‌ها | ⏳ |
| ۹ | اشتراک/ظرفیت/پرداخت/کمیسیون | ⏳ |
| ۱۰ | اعلان‌ها/گزارش/Audit | ⏳ |
| ۱۱ | Build + Migration آزمایشی + تست | ⏳ |
| ۱۲ | رفع خطا | ⏳ |
| ۱۳ | مستندات نهایی | ⏳ |

> یادداشت: این جدول در پایان هر فاز به‌روزرسانی می‌شود.
