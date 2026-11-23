namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// مصرف فضای ذخیره‌سازی سازمان (جمع کل و به تفکیک نوع فایل).
/// </summary>
public class OrganizationStorageUsage
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    /// <summary>نوع فایل/دسته (Documents, Images, Labs, Other ...).</summary>
    public string Category { get; set; } = "Other";

    /// <summary>حجم مصرف‌شده به بایت.</summary>
    public long UsedBytes { get; set; }

    public int FileCount { get; set; }

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
