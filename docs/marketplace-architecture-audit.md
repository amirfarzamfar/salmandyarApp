# Salmandyar Healthcare Marketplace — Architecture Audit (فاز صفر)

> **نوع سند:** Architecture Audit — فاز صفر (پیش از هرگونه کدنویسی)
> **مرجع:** بخش ۲۷ «فازبندی اجرایی» دستور MASTER DEVELOPMENT PROMPT
> **وضعیت:** فقط مستندسازی. در این فاز هیچ تغییر گسترده‌ای در کد انجام نشده است.
> **اصل حاکم بر اولویت‌ها:** Data Integrity > Security > Business Logic > API Functionality > UX/UI > Development Speed

---

## ۰. خلاصه اجرایی

سالمندیار امروز یک پلتفرم مراقبت سلامت چندسازمانی (Multi-Tenant) بالغ است:

- Backend: ASP.NET Core 8 با Clean Architecture (`Domain` / `Application` / `Infrastructure` / `API`)
- Database: PostgreSQL + Entity Framework Core (بدون Global Query Filter — ایزولاسیون بر پایه Claim)
- Auth: ASP.NET Identity + JWT Bearer با Claim سازمان
- Frontend: Next.js App Router + React + TypeScript + Tailwind (RTL، تم روشن قفل‌شده)
- Realtime: SignalR (`/serviceHub`, `/notificationHub`)

**نتیجه کلیدی Audit:**

| یافته | وضعیت |
|---|---|
| نقش و مجوز و احراز هویت قابل استفادهٔ مجدد | ✅ کامل |
| Provider حقیقی (CaregiverProfile متصل به User) | ✅ موجود — نیازمند توسعه incremental |
| Provider سازمانی (Organization + OrganizationMember) | ✅ موجود |
| اعلان + SignalR | ✅ کامل |
| قرارداد (Contracts) | ✅ موجود |
| فایل خصوصی امن (PrivateDocumentStorage) | ✅ موجود |
| مالی سازمان (Commission / Transaction / Payment) | ✅ موجود (سازمانی) |
| **موجودیت ServiceListing / Proposal / Booking** | ❌ وجود ندارد — باید ساخته شود |
| **فیلد قیمت‌گذاری روی ServiceDefinition** | ❌ وجود ندارد — باید ساخته شود |
| **Provider Verification Center (سه‌سطحی)** | ❌ وجود ندارد — فقط بازبینی مدرک پرسنل |
| **Marketplace Matching (Provider ↔ Request)** | ❌ وجود ندارد — Matching فعلی senior↔caregiver درون‌سازمانی است |
| **مسیر/ماژول `/marketplace`** | ❌ وجود ندارد (تأیید شد: هیچ ارجاع «marketplace» در کد نیست) |

جمع‌بندی: زیرساخت‌های افقی (Auth، Tenancy، Notification، Contracts، File، Finance) بالغ و قابل اتکا هستند؛ لایهٔ دامنهٔ Marketplace (Listing/Request/Proposal/Booking/Verification) باید به‌صورت **افزایشی** روی همین هسته ساخته شود و هیچ سیستم موازی‌ای ایجاد نکند.

---

## ۱. معماری فعلی (Current Architecture)

### ۱.۱ لایه‌بندی Backend

- `Salmandyar.Domain` — موجودیت‌ها، Enumها، ثابت‌ها (Constants)
- `Salmandyar.Application` — اینترفیس‌ها، DTOها، سرویس‌های Application، Validatorها
- `Salmandyar.Infrastructure` — پیاده‌سازی سرویس‌ها، `ApplicationDbContext`، MultiTenancy
- `Salmandyar.API` — کنترلرها، Hubs، سرویس‌های Media، `Program.cs`

فایل مرجع ترکیب: [Program.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.API/Program.cs)

نکات `Program.cs`:

- Exception Handler با نگاشت دامنه‌ای: `OrganizationAccessDeniedException → 403`، `SubscriptionCapacityExceededException → 409`، `KeyNotFoundException → 404`، `InvalidOperationException → 400`
- CORS policy `AllowNextApp`
- سرو استاتیک سفارشی با `PublicUploadsFileProvider` که مسیرهای `/uploads/patient-profiles` و `/uploads/caregiver-profiles` را پنهان و به Endpoint امن هدایت می‌کند
- `MapHub` روی `/serviceHub` و `/notificationHub`
- Localization با `ResourcesPath = "Resources"` و تمام پیام‌های ModelBinding فارسی‌سازی‌شده

### ۱.۲ چهار پنل فعلی و پوسته‌ها

| پنل | مسیر Frontend | نقش‌های هویتی |
|---|---|---|
| Admin / Platform | `/dashboard/admin`, `/dashboard/platform` | SuperAdmin, Admin, Manager, Supervisor |
| Organization | `/dashboard/organization` | OrganizationOwner, OrganizationAdmin |
| Nurse | `/nurse-portal` | Nurse, AssistantNurse, Physiotherapist, ElderlyCareAssistant |
| Patient | `/portal` | Patient, Elderly, PatientFamily |

مرجع نقش‌ها: [Roles.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Constants/Roles.cs)

گروه‌های ترکیبی مهم برای طراحی Marketplace:

```csharp
CaregiverPanelRoles          = "Nurse,AssistantNurse,ElderlyCareAssistant,Physiotherapist"
ServiceCatalogManagementRoles = "SuperAdmin,Admin,Manager,Supervisor,Nurse"
OrganizationOperationsRoles  = "SuperAdmin,Admin,Manager,Supervisor,OrganizationOwner,OrganizationAdmin"
OrganizationAdministrationRoles = "SuperAdmin,Admin,OrganizationOwner,OrganizationAdmin"
```

### ۱.۳ Multi-Tenancy (بدون Global Query Filter)

ایزولاسیون داده از طریق Claim توکن و محدودسازی دستی انجام می‌شود، نه فیلتر سراسری EF Core.

Claimهای Context سازمان — [OrganizationPermissions.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Constants/OrganizationPermissions.cs) (`TenantClaims`):

- `organization_id`
- `organization_slug`
- `organization_role`
- `org_impersonation` / `org_impersonation_reason`

اینترفیس Context — [ITenantContext.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Application/Common/Interfaces/ITenantContext.cs):

```csharp
int? OrganizationId { get; }
bool IsSuperAdmin { get; }
bool HasOrganizationContext { get; }
bool IsImpersonating { get; }
```

هلپر محدودسازی — [OrganizationScopeExtensions.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Infrastructure/MultiTenancy/OrganizationScopeExtensions.cs):

- `HasGlobalDataAccess()` — Super Admin و نه در حالت Impersonation
- `ScopedOrganizationId()` — سازمان مؤثر برای محدودسازی
- `VisibleCareRecipientIds(db, tenant)` — بیماران مجاز (تخصیص‌یافته + سازمانی + خودِ کاربر)
- `VisibleOrganizationUserIds(db, tenant)` — کاربران/پرسنل مجاز
- `IsUserVisibleAsync(...)`

محافظ دسترسی — [IOrganizationAccessGuard.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Application/Common/Interfaces/IOrganizationAccessGuard.cs):

```csharp
int RequireOrganizationContext();
Task EnsureAccessAsync(int organizationId, ...);
Task EnsureManageAccessAsync(int organizationId, ...);
Task EnsurePermissionAsync(int organizationId, string permission, ...);
```

> **پیامد برای Marketplace:** هر درخواست/پیشنهاد/رزرو باید یا `OrganizationId` صریح داشته باشد و با `EnsureAccessAsync` محافظت شود، یا اگر cross-tenant است (ارائه‌دهندهٔ حقیقی مستقل)، مالکیت با `UserId` و بررسی IDOR جداگانه تضمین شود.

### ۱.۴ RBAC دوسطحی (Configuration-driven)

- **سطح سیستم:** [Permissions.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Constants/Permissions.cs) — گروه‌های گروه‌بندی‌شده: Dashboard, Users, Patients, Medications, Services, Reports, Assessments, Evaluations, Shifts, Matching, Notifications, SmsNotifications, OtpSettings, ReportConfig, Exams, Portal, GuestRequests, Academy, Media, Ads, CarePlans.
- **سطح سازمان:** [OrganizationPermissions.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Constants/OrganizationPermissions.cs) — الگوی `org.{moduleKey}.{action}` با ۸ کنش استاندارد: `view, create, edit, delete, approve, export, assign, manage`.
- **ماژول‌ها:** [OrganizationModules.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Constants/OrganizationModules.cs) — ۲۳ ماژول؛ افزودن حوزهٔ جدید فقط با یک رکورد در رجیستری.

> این الگو یعنی افزودن ماژول‌های Marketplace (مثلاً `marketplace_services`, `marketplace_requests`, `marketplace_providers`) **بدون تغییر منطق** RBAC امکان‌پذیر است.

### ۱.۵ Frontend

- Auth چندلایه: Cookie (`salmandyar_auth_token`) + localStorage/sessionStorage
  - [auth-session.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/lib/auth-session.ts), [auth-jwt.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/lib/auth-jwt.ts), [middleware.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/middleware.ts)
- API Client: [axios.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/lib/axios.ts), [network.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/lib/network.ts) (`getApiBaseUrl()`)، لایهٔ سرویس‌ها در `frontend/src/services/`
- لایهٔ SSR جدا: [content-api.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/lib/content-api.ts), [ads-api.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/lib/ads-api.ts)
- SEO: [structured-data.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/lib/seo/structured-data.tsx)، [sitemap.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/sitemap.ts)، [robots.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/robots.ts)

### ۱.۶ سیستم آگهی فعلی (`/ads`) — منطقهٔ ممنوعهٔ تغییر

مسیرهای فعلی که **باید دست‌نخورده بمانند**:

- [ads/page.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/ads/page.tsx) + [AdsPageClient.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/ads/AdsPageClient.tsx)
- [ads/[slug]/page.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/ads/%5Bslug%5D/page.tsx)
- [ads/category/[slug]/page.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/app/ads/category/%5Bslug%5D/page.tsx)
- Backend: `AdListingsController`, `AdCategoriesController`, `AdPublicationsController`, `AdContactRequestsController`, `AdSettingsController`, `PublicAdsController`
- موجودیت‌ها در `Salmandyar.Domain/Entities/Ads/`

> **قانون سخت:** Marketplace در `/marketplace` توسعه می‌یابد و **صفر وابستگی** به Business Logic / API / DB / URL آگهی دارد.

---

## ۲. موجودیت‌های موجود (Existing Entities)

مسیر: `backend/src/Salmandyar.Domain/Entities/`

### دسته‌های مرتبط با Marketplace

| گروه | موجودیت‌های کلیدی | کاربرد برای Marketplace |
|---|---|---|
| Provider حقیقی | `CaregiverProfile`, `CaregiverProfileDocument` | پایهٔ ProviderProfile (متصل به `UserId`) |
| خدمات | `ServiceDefinition`, `ServiceCategory`, `CareService`, `ServiceSchedule`, `ServiceActivityLog`, `ServiceAssignmentHistory` | پایهٔ ServiceListing / اجرای خدمت |
| درخواست‌ها | `GuestServiceRequest` (+`GuestContactLog`, `GuestFollowUp`), `HomeCareRequest` | الگوی گردش‌کار درخواست (قابل الگوبرداری، نه ادغام) |
| Matching | `AssessmentSubmission` (فیلد `AnalysisResultJson`) | ورودی الگوریتم Matching فعلی |
| سازمان | `Organization` + `OrganizationMember`, `OrganizationRole`, `OrganizationRolePermission`, `OrganizationSettings`, `OrganizationBranding`, `OrganizationSubscription`, `OrganizationInvitation`, `OrganizationSidebarOverride` | Provider سازمانی + Tenancy |
| پیوندها | `PatientOrganization`, `EmployeeOrganization` | ایزولاسیون و محدودسازی |
| مالی | `OrganizationCommission`, `OrganizationTransaction`, `SubscriptionPayment`, `SubscriptionPlan`, `OrganizationUsageRecord`, `OrganizationStorageUsage` | پایهٔ کمیسیون/تراکنش Marketplace |
| قرارداد | `ContractTemplate`, `ContractAssignment`, `ContractField`, `ContractFieldValue`, `ContractSigningAuditLog` | توافق طرفین رزرو |
| بالینی | `CarePlan*`, `Medications/*`, `VitalSign`, `NursingReport`, `NursingReportDetail`, `LabTests` | زیرساخت اتصال فاز سوم |
| اعلان | `UserNotification`, `NotificationDeliveryLog`, `NotificationSettings`, `ServiceNotification*`, `SmsNotificationRule`, `BaleNotification*` | اعلان‌های Marketplace |
| رسانه/فایل | `Media*` (کامل) | مدارک و تصاویر |
| محتوا | `Content/*` (`City`, `CityService`, `FAQ`, `Article`, `ServiceSeoProfile`, `ServiceCoverageArea`, `ServiceLandingOverride`, …) | SEO و صفحات شهری |
| آگهی (ممنوعه) | `Ads/*` | دست‌نخورده |

### جزئیات کلیدی برای طراحی

**`CaregiverProfile`** — [CaregiverProfile.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Entities/CaregiverProfile.cs)

- متصل به `UserId`
- اطلاعات هویتی/تماس/استخدام/مهارت (JSON)/بانکی
- فیلدهای گردش‌کار: `EmploymentStatus`, `IsCompleted`, `IsReopenedForEdit`, `ReviewedByUserId`, `ForceCompletedByAdmin`
- `ICollection<CaregiverProfileDocument> Documents`

**`ServiceDefinition`** — [ServiceDefinition.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Entities/ServiceDefinition.cs)

```csharp
int Id; string Code; string Title; ServiceCategory Category;
string Description; bool IsActive; int? DefaultFormId;
```

> ⚠️ **بدون هیچ فیلد قیمت‌گذاری.** نسخهٔ Marketplace یک موجودیت مستقل (ServiceListing) با مدل قیمت خواهد داشت.

**`Organization`** — [Organization.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Entities/MultiTenancy/Organization.cs)

- `Type` (`OrganizationType`), `Status` (`OrganizationStatus`), `Slug`, `City/Province`, `OwnerUserId`

**`OrganizationCommission`** — [OrganizationCommission.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Entities/MultiTenancy/OrganizationCommission.cs)

- `CommissionPercent`, `CalculationBase = "ServiceAmount"`, `ApplicableServiceKeysCsv`, `SettlementStatus`, `AccruedAmount`, `SettledAmount`

**`OrganizationTransaction`** — [OrganizationTransaction.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Entities/MultiTenancy/OrganizationTransaction.cs)

- append-only، `IdempotencyKey`، `ReversalOfTransactionId` → آمادهٔ Idempotency و تراکنش معکوس

---

## ۳. سرویس‌ها و APIهای قابل استفادهٔ مجدد

### ۳.۱ اعلان و Realtime

- `IUserNotificationService` — [IUserNotificationService.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Application/Services/Notifications/IUserNotificationService.cs)

```csharp
Task CreateNotificationAsync(string userId, string title, string message,
    NotificationType type, string? referenceId = null, string? link = null,
    string? severity = null, NotificationSendContext? context = null);
```

- `IRealtimeNotificationDispatcher` (پیاده‌سازی `SignalRRealtimeNotificationDispatcher`)، گروه SignalR `User_{userId}`، متد کلاینت `ReceiveNotification`

### ۳.۲ Matching موجود (محدود، قابل توسعهٔ افزایشی)

- [MatchingController.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.API/Controllers/MatchingController.cs) — Route `api/Matching/recommend/{seniorId}`، `[Authorize(Roles = OrganizationOperationsRoles)]`
- `MatchingService` (rule-based بر پایهٔ `AssessmentSubmission.AnalysisResultJson`) — تطبیق **سالمند ↔ پرستار** در محدودهٔ سازمان

> این با «تطبیق درخواست خدمت ↔ ارائه‌دهندهٔ واجد صلاحیت» در Marketplace **متفاوت** است و باید به‌عنوان موتور مستقل (اما با همان سبک Rule-Based) ساخته شود.

### ۳.۳ ذخیره‌سازی امن فایل

- `PrivateDocumentStorage` (مسیر `App_Data/patient-documents/`، خارج از `wwwroot`)
- `PatientProfileDocumentStorage` (سقف حجم آپلود)
- `MediaTokenService` (توکن HMAC-SHA256 با انقضای پیش‌فرض ۳۰۰ ثانیه)
- محدودیت آپلود رسانه ~۸۰۰KB

### ۳.۴ MultiTenancy

`OrganizationScopeExtensions` + `IOrganizationAccessGuard` (بخش ۱.۳)

### ۳.۵ پاسخ صفحه‌بندی‌شده

- `PagedResponse<T>` (Items, TotalCount, PageNumber, PageSize, TotalPages)

### ۳.۶ الگوی ثبت سرویس

- `services.AddScoped<IInterface, Implementation>()` در `DependencyInjection.cs` (Application و Infrastructure)

### ۳.۷ لایهٔ سرویس Frontend

- `frontend/src/services/` (~۴۰ فایل) به‌عنوان الگوی استاندارد تماس با API
- لایهٔ SSR مستقل برای محتوای عمومی/آگهی

---

## ۴. موجودیت‌های موردنیاز Marketplace (New Entities)

> همهٔ موارد زیر **جدید** هستند و باید در `Salmandyar.Domain/Entities/Marketplace/` با Namespace مستقل افزوده شوند. هیچ‌کدام نباید جایگزین یا ادغام با موجودیت‌های موجود شود.

### ۴.۱ Provider (ارائه‌دهنده)

- `MarketplaceProviderProfile` — متصل به `UserId` (حقیقی) یا `OrganizationId` (حقوقی)
  - `ProviderKind` (Individual / Organization), `Status`, شهر/محدوده, ظرفیت, معرفی
- `ProviderVerification` — سه سطح مستقل: `Identity` / `Professional` / `Service`
  - وضعیت‌ها: Pending / UnderReview / CorrectionRequired / Verified / Rejected / Suspended / Expired
  - تاریخچه، مدیر بررسی‌کننده، نتیجه، توضیحات
- `ProviderVerificationDocument` — مدارک حرفه‌ای/هویتی (private)، `ExpiresAt`

### ۴.۲ Catalog (کاتالوگ)

- `MarketplaceCategory` — درخت دسته‌بندی (فعال/غیرفعال، شرایط احراز صلاحیت)
- `MarketplaceServiceTemplate` — قالب خدمات و فیلدهای تخصصی پویا (فرم مرحله‌ای per-category)
- `ServiceListing` — خدمت منتشرشدهٔ یک ارائه‌دهنده
  - کلیدها: `ProviderProfileId`, `CategoryId`, `Title`, `Description`, `CoverageAreas`, `RequiredQualifications`
  - قیمت‌گذاری: `PricingModel` (Hourly/Daily/Overnight/Shift/Session/Unit/Negotiable/OrgTariff), `BaseAmount`, `PriceUnit`, `StandardDuration`, `OvertimeRate`, `TravelFee`, `HolidayFee`, `MinBookingDuration`, `CancellationPolicy`, `TariffValidUntil`
  - گردش‌کار انتشار: Draft → PendingReview → Verified/Rejected → Published → Suspended
- `ServiceListingDocument` — مدارک/مجوزهای خدمت (private)

### ۴.۳ Demand (تقاضا)

- `MarketplaceServiceRequest` — درخواست متقاضی
  - وضعیت‌ها: Draft / Submitted / UnderReview / Approved / Matching / WaitingForProvider / ProposalReceived / NoProviderFound / Cancelled / Closed
  - `ServiceSeekerId` (User), `CareRecipientId?` (بیمار موجود — **بدون ایجاد پرونده جدید**), `CategoryId`, `City/Area/Address`, زمان/مدت, `BudgetAmount`, `Preferences`, `DynamicFieldsJson` (اطلاعات تخصصی per-category)
- `ServiceRequestAttachment`

### ۴.۴ Offer & Booking

- `ServiceProposal` — پیشنهاد ارائه‌دهنده
  - وضعیت‌ها: Submitted / Accepted / Rejected / Expired / Withdrawn
  - `Amount`, `Duration`, `StartDate`, `Terms`, `Description`, `ValidUntil`, `IncludedItemsJson`
- `ServiceBooking` — رزرو قطعی
  - وضعیت‌ها: PendingConfirmation / Confirmed / Scheduled / InProgress / Completed / Cancelled / Disputed / NoShow
  - تفکیک سه‌گانهٔ مبالغ: **ProposedAmount ≠ AgreedAmount ≠ PaidAmount**

### ۴.۵ Availability

- `ProviderAvailability` — روزهای کاری، ساعت شروع/پایان، ظرفیت روزانه/شیفتی، روزهای تعطیل
- `ProviderTimeOff` — مرخصی/زمان مسدودشده
- (ظرفیت سازمانی و ظرفیت پرسنل مستقل بررسی می‌شوند)

### ۴.۶ Execution & Quality

- `BookingExecutionLog` — شروع/پایان/حضور/مشکلات/تغییر شیفت
- `ProviderReplacementRequest` — جایگزینی نیرو (با بررسی صلاحیت)
- `ServiceRating` — فقط برای رزرو Completed (multi-criteria + متن + پاسخ ارائه‌دهنده)
- `RatingsDisputeFlag` — بررسی نظرات مشکوک

### ۴.۷ Support & Dispute

- `MarketplaceTicket` + `MarketplaceTicketMessage` — تیکت پشتیبانی (دسته/اولویت/وضعیت/پیوست)
- `MarketplaceDispute` + `MarketplaceDisputeLog` — اختلاف و پیگیری ادمین

### ۴.۸ Finance (گسترش مالی موجود)

- `MarketplaceFinancialAgreement` — توافق مالی رزرو (تفکیک AgreedAmount از PaidAmount)
- حساب کمیسیون Marketplace را می‌توان روی `OrganizationCommission` / `OrganizationTransaction` موجود سوار کرد (بدون جدول تکراری)

### ۴.۹ State & Audit

- `MarketplaceStatusHistory` — تاریخچهٔ تمام انتقال‌های وضعیت (entity, from, to, actor, reason, at)
- استفاده از قابلیت موجود `AuditLog` / `OrganizationAuditService` در حد امکان

---

## ۵. ساختار پیشنهادی

### ۵.۱ Backend — چیدمان ماژول مستقل (اما درون Clean Architecture موجود)

```
Salmandyar.Domain/
  Entities/Marketplace/            ← موجودیت‌های جدید
  Enums/Marketplace/               ← وضعیت‌ها و مدل‌های قیمت/صلاحیت
  Constants/MarketplacePermissions.cs (اختیاری — گروه مجوز سطح سیستم)
  Constants/OrganizationModules.cs  ← افزودن کلیدهای marketplace_* (فقط رکورد)

Salmandyar.Application/
  DTOs/Marketplace/
  Services/Marketplace/            ← اینترفیس‌ها (IMarketplaceProviderService, ...)

Salmandyar.Infrastructure/
  Services/Marketplace/            ← پیاده‌سازی
  Persistence/ApplicationDbContext.cs ← افزودن DbSet<...> جدید

Salmandyar.API/
  Controllers/Marketplace/         ← کنترلرهای Marketplace
  Controllers/Marketplace/PublicMarketplaceController.cs ← Endpointهای عمومی SEO
```

**قواعد اتصال:**

- Provider حقیقی ← روی `User`/`CaregiverProfile` موجود (متصل، نه تکراری)
- Provider حقوقی ← روی `Organization` موجود
- بیمار متصل به درخواست ← فقط `CareRecipientId` موجود؛ **هیچ پروندهٔ بیمار جدیدی صرفاً برای درخواست ایجاد نشود**
- اعلان ← `IUserNotificationService` موجود
- فایل ← `PrivateDocumentStorage` موجود
- سرویس‌های جدید با `AddScoped` در `DependencyInjection.cs` ثبت شوند

### ۵.۲ Frontend — مسیرهای App Router

پیشنهاد نگاشت (مطابق بخش ۴ و ۲۳ دستور):

| مسیر عمومی (SEO, Indexable) | مسیر پنل (Private, Noindex) |
|---|---|
| `/marketplace` | `/portal/marketplace/my-requests` |
| `/marketplace/services` | `/portal/marketplace/bookings` |
| `/marketplace/services/[slug]` | `/portal/marketplace/proposals` |
| `/marketplace/providers` | `/nurse-portal/marketplace/services` |
| `/marketplace/providers/[slug]` | `/nurse-portal/marketplace/requests` |
| `/marketplace/organizations` | `/nurse-portal/marketplace/bookings` |
| `/marketplace/organizations/[slug]` | `/dashboard/organization/marketplace` |
| `/marketplace/locations/[city]` | `/dashboard/admin/marketplace/*` |
| `/marketplace/opportunities` | |
| `/marketplace/opportunities/[slug]` | |
| `/marketplace/request-service` | |

**ادغام در چهار پنل فعلی (بدون پنل موازی):**

- **Admin:** «Marketplace Management» → زیرمنوها (داشبورد، درخواست‌ها، ارائه‌دهندگان، مرکز اعتبارسنجی، خدمات، سازمان‌ها، پیشنهادها، رزروها، در حال اجرا، لغوها، شکایات، پشتیبانی، ارزیابی، گزارش تجاری، دسته‌بندی، تعرفه، صلاحیت، تنظیمات Matching، محدوده جغرافیایی، تنظیمات)
- **Organization:** «بازار خدمات سازمان» (پروفایل، خدمات، تعرفه، مدارک، درخواست‌های دریافتی، پیشنهادهای ارسالی، رزروها، تخصیص پرسنل، ظرفیت/تقویم، گزارش، قرارداد، مالی)
- **Nurse:** «بازار خدمات و فرصت‌های حرفه‌ای» (پروفایل، مدارک، تخصص، خدمات، محدوده، تعرفه، ساعات، ظرفیت، تقویم، درخواست‌های پیشنهادی، پیشنهاد قیمت، رزروها، در حال اجرا، تاریخچه، ارزیابی، درآمد)
- **Patient:** «دریافت خدمات از سالمندیار» (جست‌وجو، ثبت درخواست، انتخاب بیمار مرتبط، درخواست‌های من، پیشنهادها، مقایسه، رزروها، در حال اجرا، تاریخچه، گزارش، نظر، شکایت)

سایدبارها:
- [Sidebar.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/dashboard/Sidebar.tsx)
- [nurse-portal/sidebar.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/nurse-portal/sidebar.tsx) + `workspace-nav.ts`
- [portal-section-nav.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/components/portal/portal-section-nav.tsx)

> مدیرت دسترسی سایدبار بر پایهٔ `organizationSidebarService.getMySidebar()` است و **Fail-closed** عمل می‌کند؛ افزودن آیتم باید با افزودن ماژول در رجیستری هماهنگ شود.

### ۵.۳ SEO

- الگوهای موجود: [structured-data.tsx](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/lib/seo/structured-data.tsx) (۱۲+ Schema)، `sitemap.ts`، `robots.ts`
- استراتژی: صفحات کاتالوگ/ارائه‌دهنده `force-dynamic` یا `revalidate` مناسب + `generateMetadata` + Canonical + Breadcrumb + Schema.org + OG
- صفحات پنل و داده‌های خصوصی (درخواست/مدارک/رزرو) → `noindex`

---

## ۶. ریسک‌های امنیتی (Security Risks)

| # | ریسک | Mitigation پیشنهادی |
|---|---|---|
| S1 | **IDOR** — تغییر شناسه در URL درخواست/پیشنهاد/رزرو | بررسی مالکیت با `UserId` + `IOrganizationAccessGuard` در تمام Endpointهای خصوصی |
| S2 | **Tenant Leak** — نبود Global Query Filter | استفادهٔ اجباری از `ScopedOrganizationId` / `Visible*Ids` در هر Query سازمانی |
| S3 | **پروندهٔ بیمار بدون رضایت** | `ConsentManagement` + محدودیت زمانی/عملیاتی دسترسی پس از رزرو (فاز ۳) |
| S4 | **نشت مدارک** | تمام مدارک در `PrivateDocumentStorage` (خارج از `wwwroot`)؛ بدون مسیر عمومی؛ توکن‌دار |
| S5 | **Concurrency در ظرفیت/پرداخت** | کنترل هم‌زمانی (Optimistic Concurrency / Unique constraints) |
| S6 | **Idempotency** | استفاده از `IdempotencyKey` موجود در `OrganizationTransaction` و افزودن آن به موجودیت‌های مالی جدید |
| S7 | **State Machine غیرمجاز** | انتقال وضعیت فقط از طریق Business Logic + ثبت `StatusHistory` |
| S8 | **Mock/Demo در محیط عملیاتی** | ممنوعیت مطلق؛ هر API واقعی یا اصلاً نمایش داده نشود |
| S9 | **امضای دیجیتال/قرارداد** | استفاده از `ContractSigningAuditLog` و `ContentHash` موجود |
| S10 | **دسترسی نامحدود پس از رزرو** | Least Privilege؛ رزرو ≠ دسترسی به کل پرونده |
| S11 | **Provider فاقد مجوز** | شرط قطعی صلاحیت در Matching (امتیاز جایگزین صلاحیت قانونی نیست) |
| S12 | **Retention** | سیاست نگهداری/حذف اطلاعات مشخص در موجودیت‌های جدید |

---

## ۷. ریسک‌های Regression (بازگشت)

| # | ریسک | Mitigation |
|---|---|---|
| R1 | تغییر ناخواستهٔ سیستم آگهی `/ads` | ممنوعیت مطلق تغییر؛ جداسازی Namespace/مسیر/API |
| R2 | تغییر منطق Patient/Nurse/Organization | توسعهٔ افزایشی؛ عدم بازنویسی `CarePlan`/`Kardex`/`VitalSign`/`NursingReport` |
| R3 | تداخل Role/Panel | استفاده از نقش‌های موجود؛ نقش جدید فقط در صورت ضرورت واقعی |
| R4 | تداخل سایدبار/ماژول سازمانی | افزودن کلید ماژول جدید در رجیستری (نه تغییر منطق) |
| R5 | Serialization Enum (نکتهٔ Lessons Learned) | توجه به سریالایز عددی Enumها و شکست منطق شرطی TypeScript |
| R6 | ساخت پروندهٔ بیمار تکراری | اتصال به `CareRecipientId` موجود فقط |
| R7 | Migration روی DB موجود | Migration افزایشی (Additive)؛ بدون Drop/Reseed؛ داده‌های موجود حفظ شود |
| R8 | شکستن SEO فعلی | بدون تغییر مسیرهای موجود؛ `sitemap`/`robots` فقط افزودنی |
| R9 | تداخل DI | ثبت سرویس‌های جدید با Interface یکتا |
| R10 | رفتار Fail-closed سایدبار | هماهنگی افزودن آیتم‌های Marketplace با رجیستری و دسترسی‌ها |

---

## ۸. فایل‌های قابل توسعه (Extensible Files)

> فایل‌های محوری که توسعهٔ Marketplace از آن‌ها عبور می‌کند. تغییرات باید **افزایشی** باشند.

**Backend**

- [Program.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.API/Program.cs) — ثبت DI/Middleware (در صورت نیاز)
- `Salmandyar.Infrastructure/Persistence/ApplicationDbContext.cs` — افزودن DbSetها
- `Salmandyar.Application/DependencyInjection.cs` و `Salmandyar.Infrastructure/DependencyInjection.cs` — ثبت سرویس‌ها
- [OrganizationModules.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Constants/OrganizationModules.cs) — افزودن ماژول‌های `marketplace_*`
- [Permissions.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Constants/Permissions.cs) — (اختیاری) گروه مجوز `Marketplace` سطح سیستم
- [Roles.cs](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/backend/src/Salmandyar.Domain/Constants/Roles.cs) — فقط در صورت نیاز واقعی به گروه ترکیبی جدید

**Frontend**

- [role-routing.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/utils/role-routing.ts) — نگاشت نقش↔پنل
- [middleware.ts](file:///c:/Users/amirFarzam/Desktop/salmandyar-main/salmandyar-main/frontend/src/middleware.ts) — حفاظت مسیرها
- `frontend/src/services/` — افزودن سرویس‌های Marketplace
- سایدبارهای چهار پنل + `workspace-nav.ts` + `portal-section-nav.tsx`
- `frontend/src/app/sitemap.ts` / `robots.ts` — افزودنی

---

## ۹. نقشهٔ راه (Roadmap)

| فاز | محتوا | خروجی |
|---|---|---|
| **صفر (جاری)** | Architecture Audit | همین سند — بدون تغییر کد |
| **اول — MVP** | صفحهٔ اصلی Marketplace، دسته‌بندی، ProviderProfile + اتصال به User، ثبت مدارک، اعتبارسنجی ادمین، ServiceListing + تأیید، ServiceRequest، نمایش در پنل بیمار/پرستار/سازمان، Matching اولیه، جست‌وجو/فیلتر، صفحات SEO | چرخهٔ «ثبت درخواست → یافتن ارائه‌دهندهٔ معتبر» واقعاً کار کند |
| **دوم — Operations** | Proposal، قیمت‌گذاری، Availability، تقویم، Booking، تأیید، اجرا، لغو، جایگزینی، گزارش، ارزیابی، شکایت، پشتیبانی، اعلان | چرخهٔ کامل عملیات |
| **سوم — Care Integration** | اتصال رزرو به پروندهٔ بیمار، تخصیص پرستار، Care Plan، وظایف، گزارش در پرونده، نظارت سوپروایزر، دسترسی خانواده | اتصال به زیرساخت مراقبت |
| **چهارم — Business & Monetization** | پرداخت، کمیسیون، تسویه، قرارداد، مالی، اشتراک سازمان/Provider، گزارش تجاری | درآمدزایی |
| **پنجم — Scale & Intelligence** | Matching هوشمند، پیشنهاد خودکار، تحلیل جغرافیایی، پیش‌بینی ظرفیت، بهینه‌سازی قیمت، SaaS چندسازمانی | مقیاس |

**معیار پذیرش نهایی (بخش ۲۸):** سناریوی ۲۲ مرحله‌ای از «ورود پرستار → پروفایل حرفه‌ای → مدارک → تأیید ادمین → ثبت خدمت → انتشار → ثبت درخواست بیمار → Matching → پیشنهاد → انتخاب → رزرو → اجرا → گزارش → تکمیل → نظر → مشاهدهٔ تاریخچه توسط ادمین» باید واقعاً کار کند، همراه با Regression Tests برای سلامت چهار پنل.

---

## ۱۰. جمع‌بندی و گام بعدی

- زیرساخت‌های افقی بالغ و قابل اتکا هستند (Auth/Tenancy/Notification/Contracts/File/Finance).
- لایهٔ دامنهٔ Marketplace (Provider Verification، Category، ServiceListing، Request، Proposal، Booking، Availability، Execution، Rating، Support) غایب است و باید **افزایشی** ساخته شود.
- هیچ سیستمی برای Patient/Medical Record/Medication/Kardex/VitalSign/NursingReport/CarePlan دوباره ساخته نمی‌شود.
- مسیر `/ads` و منطق فعلی بیمار/پرستار/سازمان دست‌نخورده می‌مانند.

**گام بعدی:** با تأیید این سند، ورود به **فاز اول (MVP Marketplace)** آغاز می‌شود؛ ابتدا طراحی Schema و Migration افزایشی برای موجودیت‌های بخش ۴، سپس Endpointها و در نهایت صفحات عمومی و پنل‌ها.
