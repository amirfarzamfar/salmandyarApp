namespace Salmandyar.Domain.Constants;

public static class Roles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin";
    public const string Manager = "Manager";
    public const string Supervisor = "Supervisor";
    public const string Nurse = "Nurse";
    public const string AssistantNurse = "AssistantNurse";
    public const string Physiotherapist = "Physiotherapist";
    public const string ElderlyCareAssistant = "ElderlyCareAssistant";
    public const string Elderly = "Elderly";
    public const string Patient = "Patient";
    public const string PatientFamily = "PatientFamily";

    /// <summary>نقش پایه پرسنل سازمانی که از طریق دعوت‌نامه به پلتفرم اضافه می‌شوند.</summary>
    public const string Staff = "Staff";

    /// <summary>
    /// نقش هویتی مالک سازمان. این نقش صرفاً به پنل سازمان خودِ کاربر دسترسی دارد
    /// و به هیچ‌وجه به پنل اصلی (پلتفرم) سالمندیار راه نمی‌یابد.
    /// </summary>
    public const string OrganizationOwner = "OrganizationOwner";

    /// <summary>
    /// نقش هویتی مدیر سازمان. این نقش صرفاً به پنل سازمان خودِ کاربر دسترسی دارد
    /// و به هیچ‌وجه به پنل اصلی (پلتفرم) سالمندیار راه نمی‌یابد.
    /// </summary>
    public const string OrganizationAdmin = "OrganizationAdmin";

    public const string CaregiverPanelRoles = $"{Nurse},{AssistantNurse},{ElderlyCareAssistant},{Physiotherapist}";
    public const string AcademyCaregiverRoles = $"{Nurse},{AssistantNurse},{ElderlyCareAssistant},{Physiotherapist}";
    public const string ServiceCatalogManagementRoles = $"{SuperAdmin},{Admin},{Manager},{Supervisor},{Nurse}";
    public const string AcademyManagementRoles = $"{SuperAdmin},{Admin},{Manager},{Supervisor}";
    public const string AdsManagementRoles = $"{SuperAdmin},{Admin},{Manager},{Supervisor}";

    /// <summary>
    /// نقش‌های هویتی مالک/مدیر سازمان که فقط به پنل سازمان خودشان دسترسی دارند.
    /// این نقش‌ها عمداً عضو <see cref="ManagementRoles"/> نیستند تا به پنل اصلی راه نیابند.
    /// </summary>
    public const string OrganizationPanelRoles = $"{OrganizationOwner},{OrganizationAdmin}";

    /// <summary>مجوزدهی ماژول‌های عملیاتی سازمان (بیماران، پرسنل، شیفت، ارزیابی، قرارداد و ...).</summary>
    public const string OrganizationOperationsRoles = $"{SuperAdmin},{Admin},{Manager},{Supervisor},{OrganizationOwner},{OrganizationAdmin}";

    /// <summary>مجوزدهی مدیریت کاربران و تنظیمات سطح سازمان.</summary>
    public const string OrganizationAdministrationRoles = $"{SuperAdmin},{Admin},{OrganizationOwner},{OrganizationAdmin}";

    /// <summary>
    /// مجوزدهی «ایجاد کاربر» و مشاهدهٔ فهرست نقش‌ها. سوپروایزر نیز مجاز به انجام این عملیات است،
    /// اما تخصیص نقش‌های مدیریتی برای او محدود می‌شود (به <see cref="IsAssignableBySupervisor"/> مراجعه کنید).
    /// </summary>
    public const string UserCreationRoles = $"{SuperAdmin},{Admin},{Supervisor},{OrganizationOwner},{OrganizationAdmin}";

    /// <summary>
    /// نقش‌های سطح پلتفرم و نقش‌های هویتی مالک/مدیر سازمان که مدیران سازمانی
    /// مجاز به مشاهده یا تخصیص آن‌ها به کاربران نیستند. تنها نقش مدیریتی مجاز
    /// برای سازمان‌ها <see cref="Supervisor"/> است.
    /// </summary>
    public static readonly IReadOnlySet<string> OrganizationForbiddenRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        SuperAdmin, Admin, Manager, OrganizationOwner, OrganizationAdmin
    };

    /// <summary>آیا این نقش برای مدیران سازمانی قابل مشاهده/تخصیص است؟</summary>
    public static bool IsAssignableByOrganization(string? roleName) =>
        !string.IsNullOrWhiteSpace(roleName) && !OrganizationForbiddenRoles.Contains(roleName);

    /// <summary>
    /// نقش‌هایی که «سوپروایزر» مجاز به تخصیص آن‌ها نیست. سوپروایزر می‌تواند کاربران را
    /// با نقش‌های غیرمدیریتی (بیمار، پرستار و ...) ایجاد کند، اما تخصیص نقش‌های
    /// مدیریتی — از جمله خودِ سوپروایزر — برای او ممنوع است.
    /// </summary>
    public static readonly IReadOnlySet<string> SupervisorForbiddenRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        SuperAdmin, Admin, Manager, Supervisor, OrganizationOwner, OrganizationAdmin
    };

    /// <summary>آیا این نقش برای «سوپروایزر» قابل مشاهده/تخصیص است؟</summary>
    public static bool IsAssignableBySupervisor(string? roleName) =>
        !string.IsNullOrWhiteSpace(roleName) && !SupervisorForbiddenRoles.Contains(roleName);

    /// <summary>نقش‌های هویتی مدیریتی پلتفرم که به پنل اصلی (/dashboard) دسترسی کامل دارند.</summary>
    public static readonly IReadOnlySet<string> ManagementRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        SuperAdmin, Admin, Manager, Supervisor
    };

    /// <summary>نقش‌های هویتی مالک/مدیر سازمان (فقط پنل سازمان، بدون دسترسی به پنل اصلی).</summary>
    public static readonly IReadOnlySet<string> OrganizationPanelRoleSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        OrganizationOwner, OrganizationAdmin
    };

    /// <summary>
    /// نقش‌هایی که مجاز به ورود به پوستهٔ داشبورد (/dashboard) هستند؛
    /// شامل مدیران پلتفرم و مالک/مدیر سازمان.
    /// </summary>
    public static readonly IReadOnlySet<string> DashboardAccessRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        SuperAdmin, Admin, Manager, Supervisor, OrganizationOwner, OrganizationAdmin
    };

    /// <summary>آیا نقش هویتی داده‌شده به پنل مدیریتی دسترسی دارد؟</summary>
    public static bool IsManagementRole(string? roleName) =>
        !string.IsNullOrWhiteSpace(roleName) && ManagementRoles.Contains(roleName);

    /// <summary>آیا نقش هویتی داده‌شده مالک/مدیر سازمان است؟</summary>
    public static bool IsOrganizationPanelRole(string? roleName) =>
        !string.IsNullOrWhiteSpace(roleName) && OrganizationPanelRoleSet.Contains(roleName);

    /// <summary>آیا نقش هویتی داده‌شده مجاز به ورود به پوستهٔ داشبورد است؟</summary>
    public static bool IsDashboardAccessRole(string? roleName) =>
        !string.IsNullOrWhiteSpace(roleName) && DashboardAccessRoles.Contains(roleName);

    /// <summary>نقش‌های هویتی پرستار و همکاران مراقبتی که پنل اختصاصی خود را دارند.</summary>
    public static readonly IReadOnlySet<string> CaregiverPanelRoleSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Nurse, AssistantNurse, Physiotherapist, ElderlyCareAssistant
    };

    /// <summary>نقش‌های هویتی بیمار/سالمند/خانواده که پنل پرتال دارند.</summary>
    public static readonly IReadOnlySet<string> PortalRoleSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Patient, Elderly, PatientFamily
    };

    /// <summary>
    /// آیا این نقش هویتی به‌تنهایی پنل مقصد کاربر را تعیین می‌کند (داشبورد، پرستار یا پرتال)؟
    /// اگر کاربر یکی از این نقش‌ها را داشته باشد، نقش سازمانی مدیریتی نباید جای آن را بگیرد.
    /// </summary>
    public static bool DeterminesPanelHome(string? roleName) =>
        !string.IsNullOrWhiteSpace(roleName) &&
        (DashboardAccessRoles.Contains(roleName) || CaregiverPanelRoleSet.Contains(roleName) || PortalRoleSet.Contains(roleName));
}
