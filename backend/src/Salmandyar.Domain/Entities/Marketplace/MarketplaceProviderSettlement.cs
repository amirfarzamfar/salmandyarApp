using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// تسویهٔ مالی ارائه‌دهنده: پرداخت خالص درآمد محقق‌شده به ارائه‌دهنده.
/// با درخواست ارائه‌دهنده ایجاد و توسط ادمین (پرداخت/رد) پردازش می‌شود.
/// </summary>
public class MarketplaceProviderSettlement
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Code { get; set; } = string.Empty;

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public decimal Amount { get; set; }
    public string Currency { get; set; } = "IRT";

    public MarketplaceSettlementStatus Status { get; set; } = MarketplaceSettlementStatus.Requested;

    public MarketplacePaymentMethod? Method { get; set; }
    public string? Reference { get; set; }
    public string? Note { get; set; }

    public DateTime? PeriodStart { get; set; }
    public DateTime? PeriodEnd { get; set; }

    public string? RequestedByUserId { get; set; }
    public string? ProcessedByUserId { get; set; }

    public DateTime RequestedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ProcessedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<MarketplaceSettlementLedgerEntry> LedgerEntries { get; set; } = new List<MarketplaceSettlementLedgerEntry>();
}
