using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// پروفایل ارائه‌دهنده در یار بازار. برای ارائه‌دهنده حقیقی به User و
/// برای ارائه‌دهنده حقوقی به Organization متصل می‌شود.
/// </summary>
public class MarketplaceProviderProfile
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public MarketplaceProviderKind Kind { get; set; } = MarketplaceProviderKind.Individual;

    /// <summary>شناسه کاربر برای ارائه‌دهنده حقیقی.</summary>
    public string? UserId { get; set; }
    public virtual User? User { get; set; }

    /// <summary>شناسه سازمان برای ارائه‌دهنده حقوقی.</summary>
    public int? OrganizationId { get; set; }
    public virtual Organization? Organization { get; set; }

    public string DisplayName { get; set; } = string.Empty;
    public string? Slug { get; set; }
    public string? Bio { get; set; }

    public string? Province { get; set; }
    public string? City { get; set; }
    public string? ServiceAreasJson { get; set; }
    public int? ServiceRadiusKm { get; set; }

    public string? ContactPhone { get; set; }
    public string? AvatarUrl { get; set; }

    public MarketplaceProviderStatus Status { get; set; } = MarketplaceProviderStatus.Draft;
    public bool IdentityVerified { get; set; }
    public bool ProfessionalVerified { get; set; }

    /// <summary>میانگین امتیاز در بازه ۰ تا ۱۰۰ (بدون اعشار).</summary>
    public int RatingAverage { get; set; }
    public int RatingCount { get; set; }
    public int CompletedBookingsCount { get; set; }

    public string? ReviewNote { get; set; }
    public string? ReviewedByUserId { get; set; }
    public DateTime? ReviewedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? SubmittedAt { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<ProviderVerification> Verifications { get; set; } = new List<ProviderVerification>();
    public virtual ICollection<ServiceListing> Listings { get; set; } = new List<ServiceListing>();
}
