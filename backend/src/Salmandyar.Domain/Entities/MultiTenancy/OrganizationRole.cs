namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// نقش اختصاصی سازمان. مدیر سازمان می‌تواند نقش‌های سفارشی بسازد.
/// نقش‌های سیستمی (IsSystem) قابل حذف نیستند.
/// </summary>
public class OrganizationRole
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    public string Name { get; set; } = string.Empty;
    public string NormalizedName { get; set; } = string.Empty;
    public string? Description { get; set; }

    /// <summary>نقش سیستمی قابل حذف/تغییر نام نیست.</summary>
    public bool IsSystem { get; set; }

    /// <summary>نقش پیش‌فرض برای اعضای جدید سازمان.</summary>
    public bool IsDefault { get; set; }

    /// <summary>ترتیب نمایش در لیست.</summary>
    public int SortOrder { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<OrganizationRolePermission> Permissions { get; set; } = new List<OrganizationRolePermission>();
    public virtual ICollection<OrganizationMember> Members { get; set; } = new List<OrganizationMember>();
}
