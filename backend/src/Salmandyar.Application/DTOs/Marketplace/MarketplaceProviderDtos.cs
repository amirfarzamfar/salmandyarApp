using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Marketplace;

/// <summary>نمایش ارائه‌دهنده برای پنل‌ها و مدیر.</summary>
public class MarketplaceProviderDto
{
    public Guid Id { get; set; }
    public MarketplaceProviderKind Kind { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? Slug { get; set; }
    public string? Bio { get; set; }
    public string? Province { get; set; }
    public string? City { get; set; }
    public int? ServiceRadiusKm { get; set; }
    public List<string> ServiceAreas { get; set; } = new();
    public string? ContactPhone { get; set; }
    public string? AvatarUrl { get; set; }
    public MarketplaceProviderStatus Status { get; set; }
    public bool IdentityVerified { get; set; }
    public bool ProfessionalVerified { get; set; }
    public int RatingAverage { get; set; }
    public int RatingCount { get; set; }
    public int CompletedBookingsCount { get; set; }
    public int PublishedListingCount { get; set; }
    public string? ReviewNote { get; set; }
    public string? UserId { get; set; }
    public int? OrganizationId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
}

/// <summary>نمایش کامل ارائه‌دهنده همراه با وضعیت سطوح اعتبارسنجی.</summary>
public class MarketplaceProviderDetailDto : MarketplaceProviderDto
{
    public List<ProviderVerificationDto> Verifications { get; set; } = new();
}

/// <summary>نمایش عمومی ارائه‌دهنده در سایت (بدون داده حساس).</summary>
public class MarketplaceProviderPublicDto
{
    public Guid Id { get; set; }
    public MarketplaceProviderKind Kind { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? Slug { get; set; }
    public string? Bio { get; set; }
    public string? Province { get; set; }
    public string? City { get; set; }
    public bool IdentityVerified { get; set; }
    public bool ProfessionalVerified { get; set; }
    public int RatingAverage { get; set; }
    public int RatingCount { get; set; }
    public int CompletedBookingsCount { get; set; }
    public string? AvatarUrl { get; set; }
    public int PublishedListingCount { get; set; }
    public List<ServiceListingPublicDto> Listings { get; set; } = new();
}

public class ProviderVerificationDocumentDto
{
    public Guid Id { get; set; }
    public string DocumentType { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public ProviderDocumentStatus Status { get; set; }
    public string? ReviewNote { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class ProviderVerificationDto
{
    public Guid Id { get; set; }
    public ProviderVerificationLevel Level { get; set; }
    public ProviderVerificationStatus Status { get; set; }
    public string? Note { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public List<ProviderVerificationDocumentDto> Documents { get; set; } = new();
}

/// <summary>ثبت/ویرایش پروفایل ارائه‌دهنده توسط خودِ کاربر.</summary>
public class UpsertMarketplaceProviderDto
{
    [Required]
    [MaxLength(256)]
    public string DisplayName { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? Bio { get; set; }

    [MaxLength(128)]
    public string? Province { get; set; }

    [MaxLength(128)]
    public string? City { get; set; }

    public int? ServiceRadiusKm { get; set; }
    public List<string> ServiceAreas { get; set; } = new();

    [MaxLength(32)]
    public string? ContactPhone { get; set; }

    [MaxLength(512)]
    public string? AvatarUrl { get; set; }
}

/// <summary>ثبت یک مدرک برای سطح اعتبارسنجی.</summary>
public class SubmitVerificationDocumentDto
{
    [Required]
    public ProviderVerificationLevel Level { get; set; }

    [Required]
    [MaxLength(128)]
    public string DocumentType { get; set; } = string.Empty;

    public DateTime? ExpiresAt { get; set; }
}

/// <summary>بازبینی یک رکورد اعتبارسنجی توسط مدیر.</summary>
public class ReviewVerificationDto
{
    [Required]
    public ProviderVerificationStatus Status { get; set; }

    [MaxLength(1024)]
    public string? Note { get; set; }

    public DateTime? ExpiresAt { get; set; }
}

/// <summary>تغییر وضعیت پروفایل ارائه‌دهنده توسط مدیر.</summary>
public class UpdateProviderStatusDto
{
    [Required]
    public MarketplaceProviderStatus Status { get; set; }

    [MaxLength(1024)]
    public string? Note { get; set; }
}

public class MarketplaceProviderQueryDto
{
    public string? Search { get; set; }
    public MarketplaceProviderStatus? Status { get; set; }
    public MarketplaceProviderKind? Kind { get; set; }
    public string? City { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}
