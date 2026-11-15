using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Ads;

public class AdCategoryDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconName { get; set; }
    public int? ParentId { get; set; }
    public AdType? AdType { get; set; }
    public bool IsPrimary { get; set; }
    public bool IsActive { get; set; }
    public int DisplayOrder { get; set; }
    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }
    public int ActiveListingCount { get; set; }
    public List<AdCategoryDto> Children { get; set; } = new();
}

public class AdCategoryOptionDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public int? ParentId { get; set; }
    public AdType? AdType { get; set; }
}

public class CreateAdCategoryDto
{
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconName { get; set; }
    public int? ParentId { get; set; }
    public AdType? AdType { get; set; }
    public bool IsPrimary { get; set; }
    public bool IsActive { get; set; } = true;
    public int DisplayOrder { get; set; }
    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }
}

public class UpdateAdCategoryDto : CreateAdCategoryDto
{
}

public class ReorderAdCategoryDto
{
    public int Id { get; set; }
    public int DisplayOrder { get; set; }
    public int? ParentId { get; set; }
}
