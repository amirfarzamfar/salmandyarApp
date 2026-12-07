using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// یک رکورد اعتبارسنجی ارائه‌دهنده در یکی از سه سطح (هویت / حرفه‌ای / خدمت).
/// </summary>
public class ProviderVerification
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public ProviderVerificationLevel Level { get; set; }
    public ProviderVerificationStatus Status { get; set; } = ProviderVerificationStatus.Pending;

    public string? Note { get; set; }
    public string? ReviewedByUserId { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<ProviderVerificationDocument> Documents { get; set; } = new List<ProviderVerificationDocument>();
}
