using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// مدرک بارگذاری‌شده برای یک رکورد اعتبارسنجی. فایل در مسیر خصوصی نگهداری می‌شود.
/// </summary>
public class ProviderVerificationDocument
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ProviderVerificationId { get; set; }
    public virtual ProviderVerification ProviderVerification { get; set; } = null!;

    public string DocumentType { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;

    /// <summary>مسیر ذخیره‌سازی خصوصی (خارج از wwwroot).</summary>
    public string StoragePath { get; set; } = string.Empty;

    public string? ContentType { get; set; }
    public long SizeBytes { get; set; }

    public ProviderDocumentStatus Status { get; set; } = ProviderDocumentStatus.Pending;
    public string? ReviewNote { get; set; }
    public DateTime? ExpiresAt { get; set; }

    public string? UploadedByUserId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
