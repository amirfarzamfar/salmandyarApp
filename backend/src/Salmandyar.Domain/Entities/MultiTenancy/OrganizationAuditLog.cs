namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// ثبت رویدادهای حساس سازمانی (مشاهده/ویرایش/حذف/دانلود اطلاعات، دسترسی مدیریتی Super Admin و ...).
/// جدا از AuditLog عمومی پروژه است تا بتواند OrganizationId و دلیل دسترسی را نگه دارد.
/// </summary>
public class OrganizationAuditLog
{
    public long Id { get; set; }

    /// <summary>سازمانی که رویداد در آن رخ داده (در صورت عدم وجود، null برای رویدادهای سراسری).</summary>
    public int? OrganizationId { get; set; }

    /// <summary>کاربری که رویداد را انجام داده.</summary>
    public string? UserId { get; set; }
    public string? UserDisplayName { get; set; }

    /// <summary>نوع عملیات (View/Create/Update/Delete/Export/Download/Impersonate/Login ...).</summary>
    public string Action { get; set; } = string.Empty;

    /// <summary>نام موجودیت هدف (مثلاً Patient، Nurse، Subscription).</summary>
    public string? EntityName { get; set; }
    public string? EntityId { get; set; }

    /// <summary>شرح رویداد.</summary>
    public string? Description { get; set; }

    /// <summary>آیا این رویداد ناشی از دسترسی مدیریتی Super Admin بوده است؟</summary>
    public bool IsImpersonation { get; set; }

    /// <summary>دلیل دسترسی مدیریتی (اجباری هنگام Impersonation).</summary>
    public string? ImpersonationReason { get; set; }

    /// <summary>IP و User-Agent درخواست.</summary>
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }

    /// <summary>داده‌های اضافی به صورت JSON.</summary>
    public string? MetadataJson { get; set; }

    public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
}
