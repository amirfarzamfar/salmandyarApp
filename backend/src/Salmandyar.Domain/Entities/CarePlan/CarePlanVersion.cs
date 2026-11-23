namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>اسنپ‌شات و نسخه برنامه در لحظه انتشار یا ویرایش برنامه فعال</summary>
public class CarePlanVersion
{
    public int Id { get; set; }

    public int CarePlanId { get; set; }
    public virtual CarePlan CarePlan { get; set; } = null!;

    public int VersionNumber { get; set; }

    /// <summary>اسنپ‌شات کامل برنامه (JSON)</summary>
    public string SnapshotJson { get; set; } = string.Empty;

    /// <summary>هش SHA-256 محتوا برای اثبات تغییرناپذیری</summary>
    public string ContentHash { get; set; } = string.Empty;

    public string? ChangeSummary { get; set; }

    public string ChangedById { get; set; } = string.Empty;
    public string ChangedByName { get; set; } = string.Empty;
    public DateTime ChangedAtUtc { get; set; } = DateTime.UtcNow;
}
