namespace Salmandyar.Application.Common.Interfaces;

/// <summary>
/// Context سازمان فعال درخواست جاری.
/// مقدار OrganizationId فقط از Claim معتبر توکن (یا Context سمت سرور) خوانده می‌شود
/// و هرگز از ورودی کاربر پذیرفته نمی‌شود.
/// </summary>
public interface ITenantContext
{
    string? UserId { get; }

    /// <summary>شناسه سازمان فعال (null یعنی Context سراسری/بدون سازمان).</summary>
    int? OrganizationId { get; }

    string? OrganizationSlug { get; }
    string? OrganizationRole { get; }

    bool IsAuthenticated { get; }
    bool IsSuperAdmin { get; }
    bool HasOrganizationContext { get; }

    /// <summary>تمام نقش‌های هویتی کاربر جاری (خوانده‌شده از Claimهای معتبر توکن).</summary>
    IReadOnlyCollection<string> Roles { get; }

    /// <summary>آیا Super Admin از طریق ورود مدیریتی به سازمان دسترسی پیدا کرده است؟</summary>
    bool IsImpersonating { get; }
    string? ImpersonationReason { get; }
}
