using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// درخواست خدمت ثبت‌شده توسط متقاضی (خانواده/بیمار/سازمان).
/// بیمار متصل‌شده صرفاً به CareRecipient موجود ارجاع می‌دهد و پروندهٔ جدیدی ساخته نمی‌شود.
/// </summary>
public class MarketplaceServiceRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>کد نمایشی خودکار و یکتا.</summary>
    public string Code { get; set; } = string.Empty;

    public string ServiceSeekerUserId { get; set; } = string.Empty;
    public virtual User ServiceSeekerUser { get; set; } = null!;

    /// <summary>اتصال اختیاری به پرونده بیمار موجود.</summary>
    public int? CareRecipientId { get; set; }
    public virtual CareRecipient? CareRecipient { get; set; }

    public int CategoryId { get; set; }
    public virtual MarketplaceCategory Category { get; set; } = null!;

    /// <summary>درخواست مستقیم روی یک خدمت خاص (اختیاری).</summary>
    public Guid? ServiceListingId { get; set; }
    public virtual ServiceListing? ServiceListing { get; set; }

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

    public string? PreferencesJson { get; set; }
    public string? DynamicFieldsJson { get; set; }

    public MarketplaceRequestStatus Status { get; set; } = MarketplaceRequestStatus.Draft;
    public string? RejectionReason { get; set; }
    public string? ReviewedByUserId { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ClosedAt { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<ServiceRequestAttachment> Attachments { get; set; } = new List<ServiceRequestAttachment>();
}
