using System.Collections.ObjectModel;

namespace Salmandyar.Domain.Constants;

/// <summary>
/// تعریف یک حوزهٔ مجوز (Permission Group) در اکوسیستم سالمندیار.
/// افزودن حوزهٔ جدید صرفاً با اضافه کردن یک رکورد به این رجیستری انجام می‌شود
/// و نیازی به تغییر منطق سیستم ندارد (Configuration-driven).
/// </summary>
public sealed record OrganizationModuleDefinition(
    string Key,
    string DisplayName,
    string Group,
    string Description,
    bool IsCore,
    int SortOrder);

/// <summary>
/// رجیستری حوزه‌های مجوز نقش‌های سازمانی (Permission Groups).
/// این رجیستری مبنای ساخت کاتالوگ مجوزها و شابلون نقش‌ها است.
/// مدیریت فعال/غیرفعال‌سازی منوهای سایدبار در رجیستری جداگانه <see cref="SidebarItems"/> انجام می‌شود.
/// </summary>
public static class OrganizationModules
{
    public const string Dashboard = "dashboard";
    public const string PatientManagement = "patient_management";
    public const string ElderlyManagement = "elderly_management";
    public const string EmployeeManagement = "employee_management";
    public const string NursingManagement = "nursing_management";
    public const string MedicalRecords = "medical_records";
    public const string Kardex = "kardex";
    public const string MedicationManagement = "medication_management";
    public const string VitalSigns = "vital_signs";
    public const string Laboratory = "laboratory";
    public const string CarePlans = "care_plans";
    public const string NursingReports = "nursing_reports";
    public const string ShiftManagement = "shift_management";
    public const string ServiceRequests = "service_requests";
    public const string Cms = "cms";
    public const string Notifications = "notifications";
    public const string FinancialManagement = "financial_management";
    public const string Analytics = "analytics";
    public const string DocumentManagement = "document_management";
    public const string Assessments = "assessments";
    public const string Academy = "academy";
    public const string Ads = "ads";
    public const string MediaLibrary = "media_library";

    public static IReadOnlyList<OrganizationModuleDefinition> All { get; } =
    [
        new(Dashboard, "داشبورد", "پایه", "داشبوردهای مدیریتی و عملیاتی سازمان.", true, 10),
        new(PatientManagement, "مدیریت بیماران", "مراقبت", "ثبت، ویرایش و مدیریت پرونده بیماران.", true, 20),
        new(ElderlyManagement, "مدیریت سالمندان", "مراقبت", "مدیریت پرونده و اطلاعات سالمندان.", true, 30),
        new(EmployeeManagement, "مدیریت پرسنل", "سازمان", "مدیریت پرسنل، نقش‌ها و دسترسی‌های سازمان.", true, 40),
        new(NursingManagement, "مدیریت پرستاری", "مراقبت", "تخصیص و مدیریت فرآیندهای پرستاری.", false, 50),
        new(MedicalRecords, "پرونده پزشکی", "بالینی", "سوابق و اطلاعات پزشکی بیماران.", false, 60),
        new(Kardex, "کاردکس", "دارو", "کاردکس دارویی بیماران.", false, 70),
        new(MedicationManagement, "مدیریت دارو", "دارو", "مدیریت داروها، موجودی و هشدارها.", false, 80),
        new(VitalSigns, "علائم حیاتی", "بالینی", "ثبت و پیگیری علائم حیاتی.", false, 90),
        new(Laboratory, "آزمایشگاه", "بالینی", "ثبت و مدیریت آزمایش‌ها و نتایج.", false, 100),
        new(CarePlans, "برنامه مراقبتی", "مراقبت", "طراحی و اجرای برنامه‌های مراقبتی.", false, 110),
        new(NursingReports, "گزارش پرستاری", "گزارش", "ثبت و مدیریت گزارش‌های پرستاری.", false, 120),
        new(ShiftManagement, "مدیریت شیفت", "سازمان", "برنامه‌ریزی و مدیریت شیفت‌ها.", false, 130),
        new(ServiceRequests, "درخواست خدمات", "مراقبت", "مدیریت درخواست‌ها و خدمات.", false, 140),
        new(Cms, "مدیریت محتوا", "محتوا", "مدیریت محتوا و صفحات سایت.", false, 150),
        new(Notifications, "اعلان‌ها", "ارتباطات", "مدیریت اعلان‌ها و پیامک.", false, 160),
        new(FinancialManagement, "مدیریت مالی", "مالی", "مدیریت مالی و تراکنش‌های سازمان.", false, 170),
        new(Analytics, "تحلیل و گزارش", "گزارش", "گزارش‌های تحلیلی و عملکردی.", false, 180),
        new(DocumentManagement, "مدیریت اسناد", "محتوا", "مدیریت اسناد و مدارک.", false, 190),
        new(Assessments, "ارزیابی‌ها", "بالینی", "فرم‌ها و ارزیابی‌های تخصصی.", false, 200),
        new(Academy, "آکادمی", "آموزش", "آموزش و آزمون پرسنل.", false, 210),
        new(Ads, "نیازمندی‌ها", "محتوا", "مدیریت آگهی‌ها و نیازمندی‌ها.", false, 220),
        new(MediaLibrary, "کتابخانه رسانه", "محتوا", "مدیریت فایل‌ها و رسانه‌ها.", false, 230)
    ];

    public static IReadOnlyDictionary<string, OrganizationModuleDefinition> ByKey { get; } =
        new ReadOnlyDictionary<string, OrganizationModuleDefinition>(
            All.ToDictionary(x => x.Key, x => x, StringComparer.OrdinalIgnoreCase));

    public static IReadOnlyList<string> AllKeys { get; } = All.Select(x => x.Key).ToList();

    public static IReadOnlyList<string> CoreKeys { get; } = All.Where(x => x.IsCore).Select(x => x.Key).ToList();
}
