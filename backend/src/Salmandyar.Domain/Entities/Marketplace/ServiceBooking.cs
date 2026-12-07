using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// رزرو قطعی خدمت پس از پذیرش پیشنهاد (یا تأیید مستقیم درخواست).
/// مستقل از ServiceRequest و ServiceProposal و متصل به پروندهٔ بیمار موجود.
/// </summary>
public class ServiceBooking
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>کد نمایشی خودکار و یکتا.</summary>
    public string Code { get; set; } = string.Empty;

    public Guid ServiceRequestId { get; set; }
    public virtual MarketplaceServiceRequest ServiceRequest { get; set; } = null!;

    public Guid? AcceptedProposalId { get; set; }
    public virtual ServiceProposal? AcceptedProposal { get; set; }

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public string? ProviderUserId { get; set; }
    public string ServiceSeekerUserId { get; set; } = string.Empty;
    public virtual User ServiceSeekerUser { get; set; } = null!;

    public int? CareRecipientId { get; set; }
    public virtual CareRecipient? CareRecipient { get; set; }

    public int CategoryId { get; set; }
    public Guid? ServiceListingId { get; set; }

    public string Title { get; set; } = string.Empty;
    public string? Province { get; set; }
    public string? City { get; set; }
    public string? Address { get; set; }

    public DateTime? ScheduledStartAt { get; set; }
    public int? DurationMinutes { get; set; }

    public decimal? AgreedAmount { get; set; }
    public string Currency { get; set; } = "IRT";

    public MarketplaceBookingStatus Status { get; set; } = MarketplaceBookingStatus.PendingConfirmation;
    public MarketplaceCancellationReason CancellationReason { get; set; } = MarketplaceCancellationReason.None;
    public string? CancellationNote { get; set; }
    public string? CancelledByUserId { get; set; }

    public DateTime? ConfirmedAt { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime? CancelledAt { get; set; }

    /// <summary>اتصال به زیرساخت مراقبتی موجود (فاز ۳).</summary>
    public int? LinkedCarePlanId { get; set; }
    public string? AssignedNurseUserId { get; set; }

    /// <summary>متن توافق/قرارداد ثبت‌شده برای رزرو.</summary>
    public string? AgreementTerms { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
