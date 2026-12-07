using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Application.DTOs.Marketplace;

/// <summary>دسته‌بندی خدمات بازار (نمایش با فرزندان).</summary>
public class MarketplaceCategoryDto
{
    public int Id { get; set; }
    public int? ParentId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconName { get; set; }
    public bool RequiresProfessionalVerification { get; set; }
    public bool IsActive { get; set; }
    public int DisplayOrder { get; set; }
    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }
    public int? ServiceDefinitionId { get; set; }
    public int PublishedListingCount { get; set; }
    public List<MarketplaceCategoryDto> Children { get; set; } = new();
}

/// <summary>گزینه ساده دسته‌بندی برای انتخابگرها.</summary>
public class MarketplaceCategoryOptionDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public int? ParentId { get; set; }
}

public class CreateMarketplaceCategoryDto
{
    [Required]
    [MaxLength(256)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(160)]
    public string? Slug { get; set; }

    [MaxLength(2000)]
    public string? Description { get; set; }

    [MaxLength(64)]
    public string? IconName { get; set; }

    public int? ParentId { get; set; }
    public bool RequiresProfessionalVerification { get; set; }
    public bool IsActive { get; set; } = true;
    public int DisplayOrder { get; set; }

    [MaxLength(256)]
    public string? MetaTitle { get; set; }

    [MaxLength(512)]
    public string? MetaDescription { get; set; }

    public int? ServiceDefinitionId { get; set; }
}

public class UpdateMarketplaceCategoryDto : CreateMarketplaceCategoryDto
{
}
