using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// دفتر تسویهٔ ارائه‌دهنده: سهم خالص هر پرداخت که باید به ارائه‌دهنده پرداخت شود.
/// هر پرداخت موفق یک ردیف دفتر ایجاد می‌کند و هنگام تسویه علامت‌گذاری می‌شود.
/// </summary>
public class MarketplaceSettlementLedgerEntry
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public Guid PaymentId { get; set; }
    public virtual MarketplacePayment Payment { get; set; } = null!;

    public Guid BookingId { get; set; }

    /// <summary>مبلغ خالص قابل پرداخت به ارائه‌دهنده.</summary>
    public decimal NetAmount { get; set; }

    public string Currency { get; set; } = "IRT";

    public bool IsSettled { get; set; }

    public Guid? SettlementId { get; set; }
    public virtual MarketplaceProviderSettlement? Settlement { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? SettledAt { get; set; }
}
