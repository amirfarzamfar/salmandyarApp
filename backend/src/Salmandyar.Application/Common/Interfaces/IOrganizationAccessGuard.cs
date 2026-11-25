namespace Salmandyar.Application.Common.Interfaces;

/// <summary>خطای عدم دسترسی به سازمان.</summary>
public class OrganizationAccessDeniedException : Exception
{
    public OrganizationAccessDeniedException(string message) : base(message) { }
    public OrganizationAccessDeniedException(string message, Exception inner) : base(message, inner) { }
}

/// <summary>خطای عدم دسترسی به ماژول غیرفعال.</summary>
public class ModuleNotEntitledException : Exception
{
    public ModuleNotEntitledException(string moduleKey, string message) : base(message)
    {
        ModuleKey = moduleKey;
    }

    public string ModuleKey { get; }
}

/// <summary>خطای پر بودن ظرفیت اشتراک.</summary>
public class SubscriptionCapacityExceededException : Exception
{
    public SubscriptionCapacityExceededException(string metricKey, string message) : base(message)
    {
        MetricKey = metricKey;
    }

    public string MetricKey { get; }
}

/// <summary>
/// محافظ دسترسی به محدوده سازمان.
/// تمام سرویس‌های چندسازمانی باید پیش از هر عملیات، محدوده سازمان را با این سرویس اعتبارسنجی کنند.
/// </summary>
public interface IOrganizationAccessGuard
{
    /// <summary>شناسه سازمان فعال را برمی‌گرداند و در صورت نبود Context معتبر، خطا می‌دهد.</summary>
    int RequireOrganizationContext();

    /// <summary>دسترسی به سازمان مشخص را بررسی می‌کند (عضویت فعال یا Super Admin).</summary>
    Task EnsureAccessAsync(int organizationId, CancellationToken cancellationToken = default);

    /// <summary>دسترسی مدیریتی به سازمان (نقش مدیریتی یا Super Admin).</summary>
    Task EnsureManageAccessAsync(int organizationId, CancellationToken cancellationToken = default);

    /// <summary>
    /// بررسی مجوز مشخص در محدوده سازمان داده‌شده.
    /// مجوزهای سازمانی از پایگاه‌داده (نقش سازمانی و مجوزهای مستقیم عضویت) خوانده می‌شوند
    /// و در توکن قرار نمی‌گیرند تا اندازه توکن کوچک بماند و مجوزها همیشه به‌روز باشند.
    /// </summary>
    Task EnsurePermissionAsync(int organizationId, string permission, CancellationToken cancellationToken = default);
}
