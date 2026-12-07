namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// تاریخچهٔ انتقال وضعیت موجودیت‌های بازار (خدمت، درخواست، پروفایل ارائه‌دهنده).
/// برای ردیابی و ممیزی؛ فقط افزودنی است.
/// </summary>
public class MarketplaceStatusHistory
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string EntityType { get; set; } = string.Empty;
    public Guid EntityId { get; set; }

    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public string? ActorUserId { get; set; }
    public string? Reason { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
