# یکپارچه‌سازی خدمات بیماران و سیستم اعلان‌ها - Implementation Plan

## Task 1: گسترش موجودیت ServiceNotificationRecord برای اعلان‌های دلخواه
- **Status**: `pending`
- **Priority**: high
- **Depends On**: None
- **Description**:
  - افزودن فیلدهای `RecipientPhoneNumber`, `RecipientEmail`, `EmailSubject` به موجودیت `ServiceNotificationRecord`
  - افزودن موجودیت جدید `ServiceNotificationTemplate` برای ذخیره الگوهای اعلان (نام، کانال، عنوان، پیام، لیست گیرندگان)
  - افزودن موجودیت `ServiceNotificationTemplateRecipient` برای گیرندگان هر الگو (نام، سمت، شماره موبایل، ایمیل، شناسه کاربر)
  - به‌روزرسانی `ApplicationDbContext` و ایجاد Migration
- **Acceptance Criteria Addressed**: AC-5, AC-6, AC-7, AC-8, AC-9, AC-10
- **Test Requirements**:
  - `rule` TR-1.1: Migration بدون خطا اجرا شود و رکوردهای `ServiceNotificationRecord` قبلی حفظ شوند
  - `rule` TR-1.2: موجودیت `ServiceNotificationTemplate` و `ServiceNotificationTemplateRecipient` در DbContext ثبت شوند
- **Notes**: فیلدهای جدید nullable باشند تا سازگاری عقب‌رو حفظ شود

## Task 2: گسترش DTOs برای اعلان‌های دلخواه چندگیرنده‌ای
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 1
- **Description**:
  - افزودن DTOهای جدید برای اعلان دلخواه: `CustomServiceNotificationDto` (کانال، عنوان/موضوع، پیام/متن، لیست گیرندگان)
  - افزودن `ServiceNotificationRecipientDto` (نام، سمت، شماره موبایل، ایمیل، شناسه کاربر)
  - افزودن DTOهای `ServiceNotificationTemplateDto`, `CreateServiceNotificationTemplateDto`
  - به‌روزرسانی `CreatePatientServiceDto` و `UpdatePatientServiceDto` برای پشتیبانی از لیست اعلان‌های دلخواه
  - به‌روزرسانی `CreateCareServiceDto` و `UpdateCareServiceDto` (بخش جزئیات بیمار) برای پشتیبانی از اعلان‌های دلخواه
- **Acceptance Criteria Addressed**: AC-5, AC-6, AC-7, AC-8, AC-9
- **Test Requirements**:
  - `rule` TR-2.1: DTOها شامل فیلدهای لازم برای پیامک، ایمیل و اعلان داخل برنامه باشند
  - `rule` TR-2.2: هر DTO اعلان دارای لیستی از گیرندگان باشد

## Task 3: یکپارچه‌سازی منطق ثبت خدمت در PatientService (جزئیات بیمار)
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 2
- **Description**:
  - در `PatientService.AddCareServiceAsync` و `UpdateCareServiceAsync`: پر کردن `ScheduledDate`, `ScheduledStartTime`, `ScheduledEndTime` از مقدار `PerformedAt`
  - جایگزینی منطق اعلان مبتنی بر `CareServiceReminderOptionsDto` با منطق مبتنی بر `ServiceNotificationRecord`
  - افزودن متد پردازش اعلان‌های دلخواه (ارسال SMS/Email/InApp برای هر گیرنده)
  - استفاده مجدد از منطق ارسال اعلان موجود در `PatientServiceManagementService`
- **Acceptance Criteria Addressed**: AC-1, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- **Test Requirements**:
  - `rule` TR-3.1: ثبت خدمت در جزئیات بیمار، `ScheduledDate` و `ScheduledStartTime` را پر کند
  - `rule` TR-3.2: اعلان دلخواه پیامک/ایمیل/درون‌برنامه برای گیرندگان ارسال شود
  - `rule` TR-3.3: رکوردهای `ServiceNotificationRecord` برای هر گیرنده ساخته شوند

## Task 4: یکپارچه‌سازی دریافت لیست خدمات در PatientService
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 1
- **Description**:
  - در `PatientService.GetCareServicesAsync`: بازگرداندن `ScheduledDate`, `ScheduledStartTime`, `ScheduledEndTime` علاوه بر `PerformedAt`
  - بازگرداندن تاریخچه اعلان‌ها (`Notifications`) در `CareServiceDto`
  - به‌روزرسانی `CareServiceDto` برای شامل کردن فیلدهای تاریخ استاندارد و اعلان‌ها
- **Acceptance Criteria Addressed**: AC-2, AC-4
- **Test Requirements**:
  - `rule` TR-4.1: `CareServiceDto` شامل `ScheduledDate` و `ScheduledStartTime` باشد
  - `rule` TR-4.2: خدمات ثبت‌شده در مدیریت خدمات با تاریخ صحیح در جزئیات بیمار نمایش داده شوند

## Task 5: افزودن سرویس مدیریت الگوهای اعلان
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 1, Task 2
- **Description**:
  - ایجاد `IServiceNotificationTemplateService` و پیاده‌سازی آن
  - متدهای CRUD برای الگوها و گیرندگان
  - امکان بارگذاری لیست الگوها برای استفاده در فرم ثبت خدمت
- **Acceptance Criteria Addressed**: AC-9
- **Test Requirements**:
  - `rule` TR-5.1: الگوی اعلان ذخیره و بازیابی شود
  - `rule` TR-5.2: گیرندگان الگو همراه با الگو ذخیره شوند

## Task 6: افزودن Controller و Endpointها برای الگوهای اعلان
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 5
- **Description**:
  - ایجاد `ServiceNotificationTemplatesController` با endpointهای CRUD
  - ثبت سرویس در DI
- **Acceptance Criteria Addressed**: AC-9
- **Test Requirements**:
  - `rule` TR-6.1: Endpointهای CRUD الگوها پاسخ صحیح بدهند

## Task 7: به‌روزرسانی PatientServiceManagementService برای پشتیبانی از اعلان‌های دلخواه
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 2, Task 3
- **Description**:
  - در `CreateServiceAsync` و `UpdateServiceAsync`: پشتیبانی از لیست اعلان‌های دلخواه چندگیرنده‌ای
  - یکپارچه‌سازی منطق ارسال اعلان با PatientService
  - افزودن متد مشترک برای پردازش و ارسال اعلان‌های دلخواه (SMS/Email/InApp)
- **Acceptance Criteria Addressed**: AC-4, AC-5, AC-6, AC-7, AC-8
- **Test Requirements**:
  - `rule` TR-7.1: ثبت خدمت در مدیریت خدمات با اعلان دلخواه، اعلان‌ها را ارسال کند
  - `rule` TR-7.2: منطق ارسال اعلان در هر دو سرویس یکسان باشد

## Task 8: به‌روزرسانی Frontend Types و Services
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 2, Task 6
- **Description**:
  - به‌روزرسانی `types/patient-service.ts` و `types/patient.ts` برای اعلان‌های دلخواه و الگوها
  - به‌روزرسانی `services/patient-services.service.ts` و `services/patient.service.ts` برای endpointهای جدید
  - افزودن `services/service-notification-template.service.ts`
- **Acceptance Criteria Addressed**: AC-5, AC-6, AC-7, AC-8, AC-9
- **Test Requirements**:
  - `rule` TR-8.1: Typeها شامل فیلدهای اعلان دلخواه و الگو باشند
  - `rule` TR-8.2: سرویس‌ها endpointهای جدید را پشتیبانی کنند

## Task 9: به‌روزرسانی CareServicesTab (جزئیات بیمار) برای اعلان‌های دلخواه
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 8
- **Description**:
  - جایگزینی بخش «تنظیم یادآور» با بخش «تنظیمات اعلان» یکپارچه
  - افزودن تب‌های اعلان: پیامک دلخواه، اعلان داخل برنامه، ایمیل دلخواه
  - افزودن مدیریت چند گیرنده (افزودن/حذف گیرنده با نام، سمت، شماره/ایمیل)
  - افزودن امکان انتخاب الگوی ذخیره‌شده
  - نمایش تاریخ و ساعت از `ScheduledDate`/`ScheduledStartTime`
  - نمایش تاریخچه اعلان‌های خدمت
- **Acceptance Criteria Addressed**: AC-2, AC-5, AC-6, AC-7, AC-8, AC-9, AC-11
- **Test Requirements**:
  - `rule` TR-9.1: فرم شامل سه نوع اعلان دلخواه باشد
  - `rule` TR-9.2: امکان افزودن چند گیرنده برای هر نوع اعلان وجود داشته باشد
  - `rubric` TR-9.3: یکپارچگی UI; scale 1-5; anchors 1/3/5; threshold >= 4; evidence بررسی بصری

## Task 10: به‌روزرسانی PatientServicesPage (مدیریت خدمات) برای اعلان‌های دلخواه
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 8
- **Description**:
  - به‌روزرسانی `CreateServiceDrawer` و `ServiceDetailDrawer` برای پشتیبانی از اعلان‌های دلخواه چندگیرنده‌ای
  - افزودن امکان انتخاب الگوی ذخیره‌شده
  - اطمینان از نمایش تاریخ صحیح از `ScheduledDate`/`ScheduledStartTime`
- **Acceptance Criteria Addressed**: AC-2, AC-5, AC-6, AC-7, AC-8, AC-9, AC-11
- **Test Requirements**:
  - `rule` TR-10.1: فرم ثبت خدمت در مدیریت خدمات شامل اعلان‌های دلخواه باشد
  - `rule` TR-10.2: امکان انتخاب الگوی ذخیره‌شده وجود داشته باشد

## Task 11: تست و اعتبارسنجی کامل
- **Status**: `pending`
- **Priority**: high
- **Depends On**: Task 3, Task 4, Task 7, Task 9, Task 10
- **Description**:
  - اجرای Migration و بررسی دیتابیس
  - تست ثبت خدمت در هر دو بخش و بررسی تاریخ در هر دو
  - تست ارسال اعلان پیامک/ایمیل/درون‌برنامه
  - تست ذخیره و بارگذاری الگو
  - تست سازگاری عقب‌رو با خدمات قدیمی
  - Build بک‌اند و فرانت‌اند
- **Acceptance Criteria Addressed**: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10
- **Test Requirements**:
  - `rule` TR-11.1: Build بک‌اند بدون خطا باشد
  - `rule` TR-11.2: Build فرانت‌اند بدون خطا باشد
  - `rule` TR-11.3: ثبت خدمت در هر دو بخش تاریخ یکسان در هر دو را نشان دهد
  - `rule` TR-11.4: اعلان دلخواه برای گیرنده‌ها ارسال و ثبت شود
