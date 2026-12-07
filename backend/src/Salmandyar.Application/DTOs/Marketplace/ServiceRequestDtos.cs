using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Marketplace;

/// <summary>نمایش درخواست خدمت.</summary>
public class ServiceRequestDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string ServiceSeekerUserId { get; set; } = string.Empty;
    public string? ServiceSeekerName { get; set; }
    public int? CareRecipientId { get; set; }
    public string? CareRecipientName { get; set; }
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public Guid? ServiceListingId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Province { get; set; }
    public string? City { get; set; }
    public string? Area { get; set; }
    public string? Address { get; set; }
    public DateTime? PreferredStartAt { get; set; }
    public int? DurationMinutes { get; set; }
    public string? Frequency { get; set; }
    public decimal? BudgetAmount { get; set; }
    public MarketplaceRequestStatus Status { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateServiceRequestDto
{
    [Required]
    public int CategoryId { get; set; }

    public Guid? ServiceListingId { get; set; }
    public int? CareRecipientId { get; set; }

    [Required]
    [MaxLength(256)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(4000)]
    public string? Description { get; set; }

    [MaxLength(128)]
    public string? Province { get; set; }

    [MaxLength(128)]
    public string? City { get; set; }

    [MaxLength(256)]
    public string? Area { get; set; }

    [MaxLength(1024)]
    public string? Address { get; set; }

    public DateTime? PreferredStartAt { get; set; }
    public int? DurationMinutes { get; set; }

    [MaxLength(128)]
    public string? Frequency { get; set; }

    public decimal? BudgetAmount { get; set; }

    /// <summary>ثبت و ارسال بلافاصله (پیش‌نویس نشود).</summary>
    public bool Submit { get; set; }
}

public class UpdateServiceRequestDto
{
    [Required]
    public int CategoryId { get; set; }

    public int? CareRecipientId { get; set; }

    [Required]
    [MaxLength(256)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(4000)]
    public string? Description { get; set; }

    [MaxLength(128)]
    public string? Province { get; set; }

    [MaxLength(128)]
    public string? City { get; set; }

    [MaxLength(256)]
    public string? Area { get; set; }

    [MaxLength(1024)]
    public string? Address { get; set; }

    public DateTime? PreferredStartAt { get; set; }
    public int? DurationMinutes { get; set; }

    [MaxLength(128)]
    public string? Frequency { get; set; }

    public decimal? BudgetAmount { get; set; }
}

public class UpdateServiceRequestStatusDto
{
    [Required]
    public MarketplaceRequestStatus Status { get; set; }

    [MaxLength(1024)]
    public string? Note { get; set; }
}

public class ServiceRequestQueryDto
{
    public string? Search { get; set; }
    public MarketplaceRequestStatus? Status { get; set; }
    public int? CategoryId { get; set; }
    public string? City { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

/// <summary>نتیجهٔ تطبیق یک خدمت منتشرشده با یک درخواست.</summary>
public class MarketplaceMatchDto
{
    public Guid ListingId { get; set; }
    public string ListingTitle { get; set; } = string.Empty;
    public string ListingSlug { get; set; } = string.Empty;
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public bool ProviderVerified { get; set; }
    public int ProviderRatingAverage { get; set; }
    public decimal? BaseAmount { get; set; }
    public string? PriceUnit { get; set; }
    public int Score { get; set; }
    public List<string> Reasons { get; set; } = new();
}
