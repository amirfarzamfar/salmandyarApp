namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>فایل پیوست درخواست خدمت (نگهداری در مسیر خصوصی).</summary>
public class ServiceRequestAttachment
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ServiceRequestId { get; set; }
    public virtual MarketplaceServiceRequest ServiceRequest { get; set; } = null!;

    public string FileName { get; set; } = string.Empty;
    public string StoragePath { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long SizeBytes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
