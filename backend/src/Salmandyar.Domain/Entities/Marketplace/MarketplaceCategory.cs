namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// دسته‌بندی خدمات یار بازار (چندسطحی). مستقل از دسته‌بندی آگهی‌ها است.
/// </summary>
public class MarketplaceCategory
{
    public int Id { get; set; }
    public int? ParentId { get; set; }
    public virtual MarketplaceCategory? Parent { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconName { get; set; }

    /// <summary>آیا خدمات این دسته نیازمند سطح «صلاحیت حرفه‌ای» هستند؟</summary>
    public bool RequiresProfessionalVerification { get; set; }

    public bool IsActive { get; set; } = true;
    public int DisplayOrder { get; set; }

    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }

    /// <summary>اتصال اختیاری به خدمت موجود سالمندیار (بدون جدول تکراری).</summary>
    public int? ServiceDefinitionId { get; set; }
    public virtual ServiceDefinition? ServiceDefinition { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<MarketplaceCategory> Children { get; set; } = new List<MarketplaceCategory>();
    public virtual ICollection<ServiceListing> Listings { get; set; } = new List<ServiceListing>();
}
