namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>مرخصی یا زمان مسدودشدهٔ ارائه‌دهنده (خارج از تقویم کاری).</summary>
public class ProviderTimeOff
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public string? Reason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
