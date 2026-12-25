using System.Collections.ObjectModel;

namespace Salmandyar.Domain.Constants;

public sealed record PermissionDefinition(
    string Key,
    string Group,
    string GroupDisplayName,
    string DisplayName,
    string Description);

public static class Permissions
{
    public const string ClaimType = "permission";

    public static class Dashboard
    {
        public const string View = "dashboard.view";
    }

    public static class Users
    {
        public const string View = "users.view";
        public const string Create = "users.create";
        public const string Edit = "users.edit";
        public const string Delete = "users.delete";
        public const string ManageRoles = "users.manage_roles";
        public const string ManagePermissions = "users.manage_permissions";
        public const string ResetPassword = "users.reset_password";
        public const string Lock = "users.lock";
        public const string AuditView = "users.audit_view";
        public const string ManageAssignments = "users.manage_assignments";
    }

    public static class Patients
    {
        public const string View = "patients.view";
        public const string Manage = "patients.manage";
        public const string UpdateAdminInfo = "patients.update_admin_info";
        public const string ManageProfiles = "patients.manage_profiles";
        public const string ManageSelfService = "patients.manage_self_service";
    }

    public static class Medications
    {
        public const string View = "medications.view";
        public const string Manage = "medications.manage";
        public const string ManageInventory = "medications.manage_inventory";
        public const string ManageAlerts = "medications.manage_alerts";
    }

    public static class Services
    {
        public const string View = "services.view";
        public const string ManageDefinitions = "services.manage_definitions";
        public const string ManageAssignments = "services.manage_assignments";
        public const string ManageTracking = "services.manage_tracking";
        public const string PatientServicesView = "patient_services.view";
        public const string PatientServicesCreate = "patient_services.create";
        public const string PatientServicesEdit = "patient_services.edit";
        public const string PatientServicesDelete = "patient_services.delete";
        public const string PatientServicesAssign = "patient_services.assign";
        public const string PatientServicesSchedule = "patient_services.schedule";
        public const string PatientServicesStatus = "patient_services.status";
        public const string PatientServicesNotifications = "patient_services.notifications";
        public const string PatientServicesBulk = "patient_services.bulk";
    }

    public static class Reports
    {
        public const string View = "reports.view";
        public const string CreateNursing = "reports.create_nursing";
        public const string ManageNursing = "reports.manage_nursing";
        public const string EditNursing = "reports.edit_nursing";
        public const string DeleteNursing = "reports.delete_nursing";
    }

    public static class Assessments
    {
        public const string View = "assessments.view";
        public const string Manage = "assessments.manage";
        public const string ManageAssignments = "assessments.manage_assignments";
        public const string ViewReports = "assessments.view_reports";
    }

    public static class Evaluations
    {
        public const string View = "evaluations.view";
        public const string Manage = "evaluations.manage";
        public const string ManageAssignments = "evaluations.manage_assignments";
    }

    public static class Shifts
    {
        public const string View = "shifts.view";
        public const string Manage = "shifts.manage";
    }

    public static class Matching
    {
        public const string View = "matching.view";
        public const string Manage = "matching.manage";
    }

    public static class Notifications
    {
        public const string ViewSettings = "notifications.view_settings";
        public const string ManageSettings = "notifications.manage_settings";
        public const string SendTest = "notifications.send_test";
    }

    public static class SmsNotifications
    {
        public const string View = "sms_notifications.view";
        public const string Manage = "sms_notifications.manage";
        public const string ViewLogs = "sms_notifications.view_logs";
    }

    public static class OtpSettings
    {
        public const string View = "otp_settings.view";
        public const string Manage = "otp_settings.manage";
    }

    public static class ReportConfig
    {
        public const string View = "report_config.view";
        public const string Manage = "report_config.manage";
    }

    public static class Exams
    {
        public const string View = "exams.view";
        public const string Participate = "exams.participate";
    }

    public static class Portal
    {
        public const string ViewProfile = "portal.view_profile";
        public const string ManageProfile = "portal.manage_profile";
        public const string RecordVitals = "portal.record_vitals";
        public const string AcknowledgeVitals = "portal.acknowledge_vitals";
        public const string ManageMedicationTimeline = "portal.manage_medication_timeline";
    }

    public static class GuestRequests
    {
        public const string View = "guest_requests.view";
        public const string Update = "guest_requests.update";
        public const string Assign = "guest_requests.assign";
        public const string Contact = "guest_requests.contact";
        public const string FollowUp = "guest_requests.follow_up";
        public const string ChangeStatus = "guest_requests.change_status";
        public const string ChangePriority = "guest_requests.change_priority";
        public const string SendSms = "guest_requests.send_sms";
        public const string Convert = "guest_requests.convert";
        public const string Reject = "guest_requests.reject";
        public const string ViewDashboard = "guest_requests.view_dashboard";
    }

    public static class Academy
    {
        public const string View = "academy.view";
        public const string Manage = "academy.manage";
        public const string ViewReports = "academy.view_reports";
    }

    public static class Media
    {
        public const string View = "media.view";
        public const string Upload = "media.upload";
        public const string Edit = "media.edit";
        public const string Delete = "media.delete";
        public const string Approve = "media.approve";
        public const string ManagePolicies = "media.manage_policies";
        public const string ManageCategories = "media.manage_categories";
        public const string ViewLogs = "media.view_logs";
        public const string ViewStorage = "media.view_storage";
        public const string ManageAccess = "media.manage_access";
    }

    public static class Ads
    {
        public const string View = "ads.view";
        public const string Create = "ads.create";
        public const string Edit = "ads.edit";
        public const string Delete = "ads.delete";
        public const string Approve = "ads.approve";
        public const string Publish = "ads.publish";
        public const string ManageCategories = "ads.manage_categories";
        public const string ContactRequestsView = "ads.contact_requests.view";
        public const string ContactRequestsManage = "ads.contact_requests.manage";
        public const string PublicationManage = "ads.publication.manage";
        public const string SettingsManage = "ads.settings.manage";
        public const string ViewReports = "ads.view_reports";
    }

    /// <summary>
    /// سیستم درخواست و گفت‌وگوی داخلی آگهی (مارکت‌پلیس آگهی).
    /// گروه مستقل با مجوزهای اختصاصی؛ «نظارت» فقط برای سوپرادمین فعال می‌شود.
    /// </summary>
    public static class AdMarketplace
    {
        /// <summary>مشاهدهٔ درخواست‌های گفت‌وگو در محدودهٔ مسئولیت کاربر.</summary>
        public const string View = "ad_marketplace.view";
        /// <summary>پاسخ‌گویی و ارسال پیام در مکالمه‌های در محدودهٔ مسئولیت.</summary>
        public const string Respond = "ad_marketplace.respond";
        /// <summary>مشاهده و مدیریت صندوق مدیریتی (تخصیص مسئول، تغییر وضعیت).</summary>
        public const string ManageInbox = "ad_marketplace.inbox.manage";
        /// <summary>تعیین مسئول پاسخ‌گویی پیش‌فرض آگهی‌های ادمین.</summary>
        public const string ManageListingResponder = "ad_marketplace.listing_responder.manage";
        /// <summary>نظارت کامل سوپرادمین روی همهٔ مکالمه‌ها (با ثبت در AuditLog).</summary>
        public const string Monitor = "ad_marketplace.monitor";
        /// <summary>بررسی و مدیریت گزارش‌های تخلف.</summary>
        public const string ManageReports = "ad_marketplace.reports.manage";
        /// <summary>مدیریت تنظیمات ماژول گفت‌وگوی آگهی.</summary>
        public const string ManageSettings = "ad_marketplace.settings.manage";
    }

    public static class CarePlans
    {
        public const string View = "care_plans.view";
        public const string Create = "care_plans.create";
        public const string Edit = "care_plans.edit";
        public const string Publish = "care_plans.publish";
        public const string ManageTasks = "care_plans.manage_tasks";
        public const string Execute = "care_plans.execute";
        public const string Approve = "care_plans.approve";
        public const string ViewReports = "care_plans.view_reports";
        public const string ManageMedications = "care_plans.manage_medications";
        public const string ManageMonitoring = "care_plans.manage_monitoring";
    }

    public static IReadOnlyList<PermissionDefinition> Definitions { get; } =
    [
        new(Dashboard.View, "dashboard", "داشبورد", "مشاهده داشبوردها", "اجازه مشاهده داشبوردهای اصلی سامانه را می‌دهد."),

        new(Users.View, "users", "مدیریت کاربران", "مشاهده کاربران", "اجازه مشاهده لیست، جزئیات و وضعیت کاربران را می‌دهد."),
        new(Users.Create, "users", "مدیریت کاربران", "ایجاد کاربر", "اجازه ایجاد کاربر جدید از پنل ادمین را می‌دهد."),
        new(Users.Edit, "users", "مدیریت کاربران", "ویرایش کاربر", "اجازه ویرایش اطلاعات پایه کاربر را می‌دهد."),
        new(Users.Delete, "users", "مدیریت کاربران", "حذف کاربر", "اجازه حذف حساب‌های کاربری مجاز را می‌دهد."),
        new(Users.ManageRoles, "users", "مدیریت کاربران", "مدیریت نقش کاربران", "اجازه تغییر نقش‌ها و عضویت کاربر در نقش‌ها را می‌دهد."),
        new(Users.ManagePermissions, "users", "مدیریت کاربران", "مدیریت سطوح دسترسی", "اجازه تنظیم دسترسی‌ها برای نقش‌ها و کاربران را می‌دهد."),
        new(Users.ResetPassword, "users", "مدیریت کاربران", "ریست رمز عبور", "اجازه ریست رمز عبور کاربران را می‌دهد."),
        new(Users.Lock, "users", "مدیریت کاربران", "قفل و بازکردن حساب", "اجازه قفل و بازکردن حساب کاربری را می‌دهد."),
        new(Users.AuditView, "users", "مدیریت کاربران", "مشاهده لاگ کاربران", "اجازه مشاهده لاگ فعالیت و تغییرات کاربران را می‌دهد."),
        new(Users.ManageAssignments, "users", "مدیریت کاربران", "مدیریت تخصیص بیماران", "اجازه تخصیص بیمار به مراقب و مدیریت آن را می‌دهد."),

        new(Patients.View, "patients", "بیماران و پرونده‌ها", "مشاهده بیماران", "اجازه مشاهده لیست بیماران و پرونده‌های مرتبط را می‌دهد."),
        new(Patients.Manage, "patients", "بیماران و پرونده‌ها", "مدیریت بیماران", "اجازه ایجاد، ویرایش و مدیریت رکوردهای بیمار را می‌دهد."),
        new(Patients.UpdateAdminInfo, "patients", "بیماران و پرونده‌ها", "ویرایش اطلاعات ادمین بیمار", "اجازه ویرایش اطلاعات مدیریتی پرونده بیمار را می‌دهد."),
        new(Patients.ManageProfiles, "patients", "بیماران و پرونده‌ها", "مدیریت پروفایل و مدارک", "اجازه مدیریت پروفایل و مدارک بیمار را می‌دهد."),
        new(Patients.ManageSelfService, "patients", "بیماران و پرونده‌ها", "مدیریت دسترسی ثبت اطلاعات", "اجازه تنظیم دسترسی self-service بیمار یا سالمند را می‌دهد."),

        new(Medications.View, "medications", "دارو و کاردکس", "مشاهده داروها", "اجازه مشاهده داروها، کاردکس و تایم‌لاین مصرف را می‌دهد."),
        new(Medications.Manage, "medications", "دارو و کاردکس", "مدیریت داروها", "اجازه افزودن، ویرایش و حذف داروها و رویدادهای مصرف را می‌دهد."),
        new(Medications.ManageInventory, "medications", "دارو و کاردکس", "مدیریت موجودی دارو", "اجازه مدیریت موجودی و اقلام دارویی را می‌دهد."),
        new(Medications.ManageAlerts, "medications", "دارو و کاردکس", "مدیریت هشدارهای دارو", "اجازه تنظیم قوانین و هشدارهای دارویی را می‌دهد."),

        new(Services.View, "services", "خدمات و سرویس‌ها", "مشاهده خدمات", "اجازه مشاهده خدمات و سرویس‌های مراقبتی را می‌دهد."),
        new(Services.ManageDefinitions, "services", "خدمات و سرویس‌ها", "مدیریت تعاریف خدمات", "اجازه مدیریت تعریف سرویس‌ها را می‌دهد."),
        new(Services.ManageAssignments, "services", "خدمات و سرویس‌ها", "مدیریت تخصیص خدمات", "اجازه تخصیص و برنامه‌ریزی خدمات را می‌دهد."),
        new(Services.ManageTracking, "services", "خدمات و سرویس‌ها", "مدیریت رهگیری خدمات", "اجازه ثبت و رهگیری اجرای خدمات را می‌دهد."),
        new(Services.PatientServicesView, "patient_services", "مدیریت خدمات بیماران", "مشاهده خدمات بیماران", "اجازه مشاهده لیست، جزئیات و آمار خدمات بیماران را می‌دهد."),
        new(Services.PatientServicesCreate, "patient_services", "مدیریت خدمات بیماران", "ثبت خدمت جدید", "اجازه ثبت و برنامه‌ریزی خدمت جدید برای بیماران را می‌دهد."),
        new(Services.PatientServicesEdit, "patient_services", "مدیریت خدمات بیماران", "ویرایش خدمات", "اجازه ویرایش اطلاعات ثبت‌شده خدمات را می‌دهد."),
        new(Services.PatientServicesDelete, "patient_services", "مدیریت خدمات بیماران", "حذف خدمات", "اجازه حذف یا لغو خدمات ثبت‌شده را می‌دهد."),
        new(Services.PatientServicesAssign, "patient_services", "مدیریت خدمات بیماران", "تخصیص خدمت‌دهنده", "اجازه تخصیص و تغییر پرستار/خدمت‌دهنده به خدمات را می‌دهد."),
        new(Services.PatientServicesSchedule, "patient_services", "مدیریت خدمات بیماران", "برنامه‌ریزی خدمات", "اجازه برنامه‌ریزی تکرارشونده و زمان‌بندی خدمات را می‌دهد."),
        new(Services.PatientServicesStatus, "patient_services", "مدیریت خدمات بیماران", "تغییر وضعیت خدمت", "اجازه تغییر وضعیت اجرایی خدمات (شروع، تکمیل، لغو و...) را می‌دهد."),
        new(Services.PatientServicesNotifications, "patient_services", "مدیریت خدمات بیماران", "مدیریت اعلان‌های خدمت", "اجازه ارسال و مدیریت اعلان‌های مربوط به خدمات را می‌دهد."),
        new(Services.PatientServicesBulk, "patient_services", "مدیریت خدمات بیماران", "عملیات گروهی خدمات", "اجازه انجام عملیات گروهی روی چند خدمت همزمان را می‌دهد."),

        new(Reports.View, "reports", "گزارش‌ها", "مشاهده گزارش‌ها", "اجازه مشاهده گزارش‌های مراقبتی و عملیاتی را می‌دهد."),
        new(Reports.CreateNursing, "reports", "گزارش‌ها", "ثبت گزارش پرستاری", "اجازه ایجاد گزارش پرستاری را می‌دهد."),
        new(Reports.ManageNursing, "reports", "گزارش‌ها", "مدیریت گزارش‌های پرستاری", "اجازه ویرایش یا مدیریت گزارش‌های پرستاری را می‌دهد."),
        new(Reports.EditNursing, "reports", "گزارش‌ها", "ویرایش گزارش پرستاری", "اجازه ویرایش گزارش‌های پرستاری ثبت‌شده را می‌دهد. پرسنل مراقبت فقط می‌توانند گزارش شیفت فعلی خودشان را ویرایش کنند."),
        new(Reports.DeleteNursing, "reports", "گزارش‌ها", "حذف گزارش پرستاری", "اجازه حذف گزارش‌های پرستاری را می‌دهد. این دسترسی فقط برای نقش‌های مدیریتی فعال می‌گردد."),

        new(Assessments.View, "assessments", "ارزیابی‌ها", "مشاهده ارزیابی‌ها", "اجازه مشاهده ارزیابی‌ها و فرم‌های آن‌ها را می‌دهد."),
        new(Assessments.Manage, "assessments", "ارزیابی‌ها", "مدیریت ارزیابی‌ها", "اجازه ایجاد، ویرایش و مدیریت ارزیابی‌ها را می‌دهد."),
        new(Assessments.ManageAssignments, "assessments", "ارزیابی‌ها", "مدیریت تخصیص ارزیابی", "اجازه تخصیص ارزیابی به کاربران را می‌دهد."),
        new(Assessments.ViewReports, "assessments", "ارزیابی‌ها", "مشاهده گزارش ارزیابی", "اجازه مشاهده گزارش‌ها و خروجی ارزیابی را می‌دهد."),

        new(Evaluations.View, "evaluations", "ارزیابی کاربران", "مشاهده ارزیابی کاربران", "اجازه مشاهده ارزیابی‌های کاربران را می‌دهد."),
        new(Evaluations.Manage, "evaluations", "ارزیابی کاربران", "مدیریت ارزیابی کاربران", "اجازه ایجاد و ویرایش ارزیابی کاربران را می‌دهد."),
        new(Evaluations.ManageAssignments, "evaluations", "ارزیابی کاربران", "مدیریت تخصیص ارزیابی کاربران", "اجازه تخصیص ارزیابی کاربران را می‌دهد."),

        new(Shifts.View, "shifts", "شیفت‌ها", "مشاهده شیفت‌ها", "اجازه مشاهده تقویم و برنامه شیفت‌ها را می‌دهد."),
        new(Shifts.Manage, "shifts", "شیفت‌ها", "مدیریت شیفت‌ها", "اجازه تعریف و ویرایش شیفت‌ها را می‌دهد."),

        new(Matching.View, "matching", "مچینگ و تخصیص", "مشاهده مچینگ", "اجازه مشاهده نتایج و صفحات مچینگ را می‌دهد."),
        new(Matching.Manage, "matching", "مچینگ و تخصیص", "مدیریت مچینگ", "اجازه انجام یا ویرایش عملیات مچینگ را می‌دهد."),

        new(Notifications.ViewSettings, "notifications", "اعلان‌ها", "مشاهده تنظیمات اعلان", "اجازه مشاهده تنظیمات اعلان‌ها را می‌دهد."),
        new(Notifications.ManageSettings, "notifications", "اعلان‌ها", "مدیریت تنظیمات اعلان", "اجازه تغییر تنظیمات اعلان‌ها را می‌دهد."),
        new(Notifications.SendTest, "notifications", "اعلان‌ها", "ارسال اعلان تست", "اجازه ارسال ایمیل یا پیامک تست را می‌دهد."),

        new(SmsNotifications.View, "sms_notifications", "اعلان‌های پیامکی", "مشاهده اعلان‌های پیامکی", "اجازه مشاهده تنظیمات و گزارش اعلان‌های پیامکی را می‌دهد."),
        new(SmsNotifications.Manage, "sms_notifications", "اعلان‌های پیامکی", "مدیریت اعلان‌های پیامکی", "اجازه فعال/غیرفعال کردن و ویرایش تنظیمات اعلان‌های پیامکی را می‌دهد."),
        new(SmsNotifications.ViewLogs, "sms_notifications", "اعلان‌های پیامکی", "مشاهده گزارش ارسال پیامک", "اجازه مشاهده تاریخچه ارسال پیامک‌های خودکار را می‌دهد."),

        new(OtpSettings.View, "otp_settings", "تنظیمات OTP", "مشاهده تنظیمات OTP", "اجازه مشاهده تنظیمات ورود با رمز یکبار مصرف را می‌دهد."),
        new(OtpSettings.Manage, "otp_settings", "تنظیمات OTP", "مدیریت تنظیمات OTP", "اجازه ویرایش تنظیمات ورود با رمز یکبار مصرف را می‌دهد."),

        new(ReportConfig.View, "report_config", "پیکربندی گزارش", "مشاهده پیکربندی گزارش", "اجازه مشاهده تنظیمات پیکربندی گزارش را می‌دهد."),
        new(ReportConfig.Manage, "report_config", "پیکربندی گزارش", "مدیریت پیکربندی گزارش", "اجازه ویرایش پیکربندی گزارش را می‌دهد."),

        new(Exams.View, "exams", "آزمون‌ها", "مشاهده آزمون‌ها", "اجازه مشاهده آزمون‌ها و اطلاعات آن‌ها را می‌دهد."),
        new(Exams.Participate, "exams", "آزمون‌ها", "شرکت در آزمون", "اجازه شرکت در آزمون یا ارسال پاسخ را می‌دهد."),

        new(Portal.ViewProfile, "portal", "پرتال کاربری", "مشاهده پروفایل پرتال", "اجازه مشاهده اطلاعات پروفایل در پرتال را می‌دهد."),
        new(Portal.ManageProfile, "portal", "پرتال کاربری", "مدیریت پروفایل پرتال", "اجازه ویرایش پروفایل و تکمیل wizard پرتال را می‌دهد."),
        new(Portal.RecordVitals, "portal", "پرتال کاربری", "ثبت علائم حیاتی", "اجازه ثبت علائم حیاتی از پرتال یا self-service را می‌دهد."),
        new(Portal.AcknowledgeVitals, "portal", "پرتال کاربری", "تایید علائم حیاتی", "اجازه تایید یا پیگیری علائم حیاتی را می‌دهد."),
        new(Portal.ManageMedicationTimeline, "portal", "پرتال کاربری", "مدیریت تایم‌لاین دارو", "اجازه تعامل با تایم‌لاین مصرف دارو را می‌دهد."),

        new(GuestRequests.ViewDashboard, "guest_requests", "درخواست‌های بدون ثبت‌نام", "مشاهده داشبورد درخواست‌ها", "اجازه مشاهده آمار و داشبورد عملیاتی درخواست‌های بدون ثبت‌نام را می‌دهد."),
        new(GuestRequests.View, "guest_requests", "درخواست‌های بدون ثبت‌نام", "مشاهده درخواست‌ها", "اجازه مشاهده لیست و جزئیات درخواست‌های بدون ثبت‌نام را می‌دهد."),
        new(GuestRequests.Update, "guest_requests", "درخواست‌های بدون ثبت‌نام", "ویرایش اطلاعات درخواست", "اجازه ویرایش اطلاعات پایه درخواست را می‌دهد."),
        new(GuestRequests.Assign, "guest_requests", "درخواست‌های بدون ثبت‌نام", "تخصیص مسئول", "اجازه تخصیص و تغییر مسئول درخواست (کارشناس یا نیروی مراقبت) را می‌دهد."),
        new(GuestRequests.Contact, "guest_requests", "درخواست‌های بدون ثبت‌نام", "ثبت تاریخچه تماس", "اجازه ثبت و مشاهده تاریخچه تماس با درخواست‌دهنده را می‌دهد."),
        new(GuestRequests.FollowUp, "guest_requests", "درخواست‌های بدون ثبت‌نام", "مدیریت پیگیری‌ها", "اجازه ایجاد، ویرایش و انجام پیگیری‌های زمانی برای درخواست را می‌دهد."),
        new(GuestRequests.ChangeStatus, "guest_requests", "درخواست‌های بدون ثبت‌نام", "تغییر وضعیت درخواست", "اجازه تغییر وضعیت عملیاتی درخواست (بررسی، تماس گرفته شد، واجد شرایط و...) را می‌دهد."),
        new(GuestRequests.ChangePriority, "guest_requests", "درخواست‌های بدون ثبت‌نام", "تغییر اولویت درخواست", "اجازه تنظیم و تغییر اولویت درخواست (کم، عادی، بالا، فوری) را می‌دهد."),
        new(GuestRequests.SendSms, "guest_requests", "درخواست‌های بدون ثبت‌نام", "ارسال پیامک", "اجازه ارسال پیامک اطلاع‌رسانی به درخواست‌دهنده را می‌دهد."),
        new(GuestRequests.Convert, "guest_requests", "درخواست‌های بدون ثبت‌نام", "تبدیل به بیمار", "اجازه بررسی و تبدیل درخواست به پرونده بیمار (یا اتصال به بیمار موجود) را می‌دهد."),
        new(GuestRequests.Reject, "guest_requests", "درخواست‌های بدون ثبت‌نام", "رد یا لغو درخواست", "اجازه رد یا لغو یک درخواست با ثبت دلیل را می‌دهد."),

        new(Academy.View, "academy", "آکادمی سالمندیار", "مشاهده آموزش‌ها", "اجازه مشاهده لیست و جزئیات آموزش‌های آکادمی سالمندیار در پنل ادمین را می‌دهد."),
        new(Academy.Manage, "academy", "آکادمی سالمندیار", "مدیریت آموزش‌ها", "اجازه ایجاد، ویرایش، انتشار و بایگانی آموزش‌ها را می‌دهد."),
        new(Academy.ViewReports, "academy", "آکادمی سالمندیار", "مشاهده گزارش‌های آکادمی", "اجازه مشاهده گزارش‌های تکمیل، نمرات و وضعیت قبولی پرسنل را می‌دهد."),

        new(Media.View, "media", "مدیریت رسانه‌ها", "مشاهده رسانه‌ها", "اجازه مشاهده کتابخانه رسانه و جزئیات فایل‌ها را می‌دهد."),
        new(Media.Upload, "media", "مدیریت رسانه‌ها", "آپلود رسانه", "اجازه آپلود فایل رسانه جدید طبق قوانین آپلود را می‌دهد."),
        new(Media.Edit, "media", "مدیریت رسانه‌ها", "ویرایش رسانه", "اجازه ویرایش متادیتا (عنوان، متن جایگزین، دسته و برچسب) فایل رسانه را می‌دهد."),
        new(Media.Delete, "media", "مدیریت رسانه‌ها", "حذف رسانه", "اجازه حذف نرم یا آرشیو رسانه با رعایت بررسی وابستگی را می‌دهد."),
        new(Media.Approve, "media", "مدیریت رسانه‌ها", "تأیید رسانه", "اجازه تأیید یا رد درخواست‌های آپلود رسانه را می‌دهد."),
        new(Media.ManagePolicies, "media", "مدیریت رسانه‌ها", "مدیریت قوانین آپلود", "اجازه ایجاد و ویرایش قوانین آپلود رسانه را می‌دهد."),
        new(Media.ManageCategories, "media", "مدیریت رسانه‌ها", "مدیریت دسته‌بندی رسانه", "اجازه مدیریت درخت دسته‌بندی رسانه‌ها را می‌دهد."),
        new(Media.ViewLogs, "media", "مدیریت رسانه‌ها", "مشاهده لاگ رسانه", "اجازه مشاهده لاگ فعالیت‌های رسانه را می‌دهد."),
        new(Media.ViewStorage, "media", "مدیریت رسانه‌ها", "مشاهده فضای ذخیره‌سازی", "اجازه مشاهده گزارش‌های مصرف و وضعیت فضای ذخیره‌سازی رسانه را می‌دهد."),
        new(Media.ManageAccess, "media", "مدیریت رسانه‌ها", "مدیریت سطوح دسترسی رسانه", "اجازه تنظیم سیاست‌های دسترسی نقش‌محور رسانه را می‌دهد."),

        new(Ads.View, "ads", "مدیریت نیازمندی‌ها", "مشاهده آگهی‌ها", "اجازه مشاهده لیست و جزئیات آگهی‌های نیازمندی را می‌دهد."),
        new(Ads.Create, "ads", "مدیریت نیازمندی‌ها", "ثبت آگهی جدید", "اجازه ایجاد پیش‌نویس آگهی جدید در پنل ادمین را می‌دهد."),
        new(Ads.Edit, "ads", "مدیریت نیازمندی‌ها", "ویرایش آگهی", "اجازه ویرایش اطلاعات آگهی را می‌دهد."),
        new(Ads.Delete, "ads", "مدیریت نیازمندی‌ها", "حذف آگهی", "اجازه حذف منطقی آگهی را می‌دهد."),
        new(Ads.Approve, "ads", "مدیریت نیازمندی‌ها", "تأیید و رد آگهی", "اجازه تأیید یا رد آگهی و ثبت علت را می‌دهد."),
        new(Ads.Publish, "ads", "مدیریت نیازمندی‌ها", "انتشار در سایت", "اجازه انتشار، لغو انتشار، تمدید و بایگانی آگهی در سایت را می‌دهد."),
        new(Ads.ManageCategories, "ads", "مدیریت نیازمندی‌ها", "مدیریت دسته‌بندی‌ها", "اجازه ایجاد، ویرایش، جابه‌جایی و غیرفعال‌سازی دسته‌ها و زیردسته‌ها را می‌دهد."),
        new(Ads.ContactRequestsView, "ads", "مدیریت نیازمندی‌ها", "مشاهده درخواست‌های ارتباط", "اجازه مشاهده درخواست‌های ارتباط ثبت‌شده روی آگهی‌ها را می‌دهد."),
        new(Ads.ContactRequestsManage, "ads", "مدیریت نیازمندی‌ها", "مدیریت درخواست‌های ارتباط", "اجازه تغییر وضعیت و ثبت یادداشت روی درخواست‌های ارتباط را می‌دهد."),
        new(Ads.PublicationManage, "ads", "مدیریت نیازمندی‌ها", "مدیریت انتشار بله", "اجازه زمان‌بندی، ویرایش، لغو و ارسال مجدد آگهی در پیام‌رسان بله را می‌دهد."),
        new(Ads.SettingsManage, "ads", "مدیریت نیازمندی‌ها", "تنظیمات نیازمندی‌ها", "اجازه پیکربندی ربات بله، قالب پیام و تنظیمات ماژول نیازمندی‌ها را می‌دهد."),
        new(Ads.ViewReports, "ads", "مدیریت نیازمندی‌ها", "مشاهده گزارش نیازمندی‌ها", "اجازه مشاهده داشبورد، آمار و گزارش‌های انتشار آگهی‌ها را می‌دهد."),

        new(AdMarketplace.View, "ad_marketplace", "گفت‌وگوی آگهی", "مشاهده درخواست‌های گفت‌وگو", "اجازه مشاهده درخواست‌ها و مکالمه‌های در محدودهٔ مسئولیت کاربر را می‌دهد."),
        new(AdMarketplace.Respond, "ad_marketplace", "گفت‌وگوی آگهی", "پاسخ‌گویی به درخواست‌ها", "اجازه ارسال پیام و پاسخ‌گویی در مکالمه‌های در محدودهٔ مسئولیت کاربر را می‌دهد."),
        new(AdMarketplace.ManageInbox, "ad_marketplace", "گفت‌وگوی آگهی", "مدیریت صندوق درخواست‌ها", "اجازه مشاهدهٔ صندوق مدیریتی، تخصیص مسئول پاسخ‌گویی و تغییر وضعیت درخواست‌ها را می‌دهد."),
        new(AdMarketplace.ManageListingResponder, "ad_marketplace", "گفت‌وگوی آگهی", "تعیین مسئول پاسخ‌گویی آگهی", "اجازه تعیین مسئول پاسخ‌گویی پیش‌فرض برای آگهی‌های ادمین را می‌دهد."),
        new(AdMarketplace.Monitor, "ad_marketplace", "گفت‌وگوی آگهی", "نظارت کامل سوپرادمین", "اجازهٔ نظارت کامل روی تمام مکالمه‌های آگهی همراه با ثبت رخداد در لاگ حسابرسی را می‌دهد. این مجوز اختصاصی است."),
        new(AdMarketplace.ManageReports, "ad_marketplace", "گفت‌وگوی آگهی", "مدیریت گزارش‌های تخلف", "اجازه بررسی، تأیید یا رد گزارش‌های تخلف مکالمه را می‌دهد."),
        new(AdMarketplace.ManageSettings, "ad_marketplace", "گفت‌وگوی آگهی", "تنظیمات گفت‌وگوی آگهی", "اجازهٔ مدیریت تنظیمات ماژول گفت‌وگو (فعال‌سازی چت، پیامک و پیوست) را می‌دهد."),

        new(CarePlans.View, "care_plans", "برنامه مراقبتی", "مشاهده برنامه مراقبتی", "اجازه مشاهده لیست و جزئیات برنامه‌های مراقبتی در محدوده دسترسی را می‌دهد."),
        new(CarePlans.Create, "care_plans", "برنامه مراقبتی", "ایجاد برنامه مراقبتی", "اجازه ایجاد، کپی و تمدید برنامه مراقبتی را می‌دهد."),
        new(CarePlans.Edit, "care_plans", "برنامه مراقبتی", "ویرایش برنامه مراقبتی", "اجازه ویرایش پیش‌نویس و برنامه فعال (با نسخه‌بندی) را می‌دهد."),
        new(CarePlans.Publish, "care_plans", "برنامه مراقبتی", "انتشار و چرخه وضعیت", "اجازه انتشار، توقف، تکمیل و آرشیو برنامه و مدیریت نسخه‌ها را می‌دهد."),
        new(CarePlans.ManageTasks, "care_plans", "برنامه مراقبتی", "مدیریت وظایف و دسته‌ها", "اجازه افزودن، ویرایش و غیرفعال‌سازی وظایف و دسته‌بندی اقدامات را می‌دهد."),
        new(CarePlans.Execute, "care_plans", "برنامه مراقبتی", "اجرای وظایف", "اجازه شروع، ثبت نتیجه و رد کردن اجرای وظایف مراقبتی را می‌دهد."),
        new(CarePlans.Approve, "care_plans", "برنامه مراقبتی", "تأیید وظایف", "اجازه تأیید یا رد اجرای وظایف نیازمند تأیید سوپروایزر را می‌دهد."),
        new(CarePlans.ViewReports, "care_plans", "برنامه مراقبتی", "مشاهده گزارش‌های برنامه", "اجازه مشاهده داشبورد اجرایی، تاریخچه و گزارش پیشرفت برنامه را می‌دهد."),
        new(CarePlans.ManageMedications, "care_plans", "برنامه مراقبتی", "مدیریت اقلام دارویی برنامه", "اجازه تأیید قلم دارویی و اتصال آن به کاردکس بیمار را می‌دهد."),
        new(CarePlans.ManageMonitoring, "care_plans", "برنامه مراقبتی", "مدیریت پایش علائم حیاتی", "اجازه تنظیم شاخص‌های پایش و حدود هشدار برنامه را می‌دهد.")
    ];

    public static IReadOnlyList<string> All { get; } = Definitions
        .Select(x => x.Key)
        .OrderBy(x => x)
        .ToList();

    public static IReadOnlyDictionary<string, PermissionDefinition> ByKey { get; } =
        new ReadOnlyDictionary<string, PermissionDefinition>(
            Definitions.ToDictionary(x => x.Key, x => x, StringComparer.OrdinalIgnoreCase));
}
