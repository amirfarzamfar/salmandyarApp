namespace Salmandyar.Application.Common.Interfaces;

/// <summary>
/// زمینهٔ «عملیات سیستمی» ماژول برنامه مراقبتی (مثلاً زمان‌بند پس‌زمینه).
/// این زمینه همیشه به یک سازمان مشخص قید می‌شود و هرگز دسترسی سراسری یا بین‌سازمانی ایجاد نمی‌کند.
/// </summary>
public interface ICarePlanSystemScope
{
    /// <summary>آیا در حال حاضر یک زمینهٔ سیستمی فعال است؟</summary>
    bool IsActive { get; }

    /// <summary>شناسه سازمانی که زمینهٔ سیستمی به آن قید شده است.</summary>
    int? OrganizationId { get; }

    /// <summary>ورود به زمینهٔ سیستمی محدود به سازمان مشخص؛ با Dispose به حالت قبل بازمی‌گردد.</summary>
    IDisposable Enter(int organizationId);
}
