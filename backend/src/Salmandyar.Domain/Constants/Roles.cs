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
    public const string CaregiverPanelRoles = $"{Nurse},{AssistantNurse},{ElderlyCareAssistant},{Physiotherapist}";
    public const string AcademyCaregiverRoles = $"{Nurse},{AssistantNurse},{ElderlyCareAssistant},{Physiotherapist}";
    public const string ServiceCatalogManagementRoles = $"{SuperAdmin},{Admin},{Manager},{Supervisor},{Nurse}";
    public const string AcademyManagementRoles = $"{SuperAdmin},{Admin},{Manager},{Supervisor}";
    public const string AdsManagementRoles = $"{SuperAdmin},{Admin},{Manager},{Supervisor}";

    /// <summary>نقش‌های هویتی مدیریتی که به پنل اصلی (/dashboard) دسترسی دارند.</summary>
    public static readonly IReadOnlySet<string> ManagementRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        SuperAdmin, Admin, Manager, Supervisor
    };

    /// <summary>آیا نقش هویتی داده‌شده به پنل مدیریتی دسترسی دارد؟</summary>
    public static bool IsManagementRole(string? roleName) =>
        !string.IsNullOrWhiteSpace(roleName) && ManagementRoles.Contains(roleName);
}
