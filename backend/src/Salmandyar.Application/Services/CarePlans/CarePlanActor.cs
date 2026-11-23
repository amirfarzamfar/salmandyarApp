using DomainRoles = Salmandyar.Domain.Constants.Roles;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// زمینه کاربر جاری برای عملیات ماژول برنامه مراقبتی (الگوی <c>LabActor</c> موجود پروژه).
/// </summary>
public record CarePlanActor(string UserId, string DisplayName, IReadOnlyCollection<string> Roles)
{
    public bool HasRole(params string[] roles) => roles.Any(role => Roles.Contains(role));

    public bool IsAdminLike => HasRole(DomainRoles.SuperAdmin, DomainRoles.Admin, DomainRoles.Manager);
    public bool IsSupervisorLike => IsAdminLike || HasRole(DomainRoles.Supervisor);
    public bool IsCaregiverRole => HasRole(DomainRoles.Nurse, DomainRoles.AssistantNurse, DomainRoles.ElderlyCareAssistant, DomainRoles.Physiotherapist);
    public bool IsPatientLike => HasRole(DomainRoles.Patient, DomainRoles.Elderly);

    /// <summary>نقش اصلی برای ثبت در تاریخچه تغییرات.</summary>
    public string PrimaryRole =>
        IsAdminLike
            ? (Roles.Contains(DomainRoles.SuperAdmin) ? DomainRoles.SuperAdmin : Roles.Contains(DomainRoles.Admin) ? DomainRoles.Admin : DomainRoles.Manager)
            : Roles.FirstOrDefault() ?? string.Empty;

    /// <summary>عامل سیستمی برای عملیات پس‌زمینه (تولید زمان‌بندی، اعلان‌ها و گزارش روزانه).</summary>
    public static CarePlanActor System { get; } =
        new("system", "سیستم", new[] { DomainRoles.SuperAdmin });
}

/// <summary>
/// استثنای دامنه ماژول برنامه مراقبتی؛ کنترلرها کد وضعیت را به پاسخ HTTP نگاشت می‌کنند.
/// </summary>
public class CarePlanException : Exception
{
    public int StatusCode { get; }

    public CarePlanException(int statusCode, string message) : base(message) => StatusCode = statusCode;

    public static CarePlanException NotFound(string message = "برنامه مراقبتی یا مورد مرتبط یافت نشد.") => new(404, message);
    public static CarePlanException Forbidden(string message = "دسترسی به این عملیات مجاز نیست.") => new(403, message);
    public static CarePlanException Conflict(string message = "نسخه برنامه تغییر کرده است؛ لطفاً اطلاعات را بازخوانی کنید.") => new(409, message);
    public static CarePlanException BadRequest(string message) => new(400, message);
}
