namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>مدارک/مجوزهای پیوست یک خدمت در بازار (نگهداری در مسیر خصوصی).</summary>
public class ServiceListingDocument
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ServiceListingId { get; set; }
    public virtual ServiceListing ServiceListing { get; set; } = null!;

    public string DocumentType { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string StoragePath { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long SizeBytes { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
