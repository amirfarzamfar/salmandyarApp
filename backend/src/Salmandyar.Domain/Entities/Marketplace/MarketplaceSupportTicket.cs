using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>تیکت پشتیبانی یار بازار.</summary>
public class MarketplaceSupportTicket
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>کد نمایشی خودکار و یکتا.</summary>
    public string Code { get; set; } = string.Empty;

    public string CreatedByUserId { get; set; } = string.Empty;
    public string? CreatedByName { get; set; }

    public Guid? BookingId { get; set; }
    public Guid? ServiceRequestId { get; set; }

    public MarketplaceSupportCategory Category { get; set; }
    public MarketplaceSupportStatus Status { get; set; } = MarketplaceSupportStatus.Open;
    public MarketplaceSupportPriority Priority { get; set; } = MarketplaceSupportPriority.Normal;

    public string Subject { get; set; } = string.Empty;
    public string? AssignedToUserId { get; set; }

    public string? ResolutionNote { get; set; }
    public DateTime? FirstRespondedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime? ClosedAt { get; set; }

    /// <summary>رضایت متقاضی از پشتیبانی (۱ تا ۵).</summary>
    public int? SatisfactionRating { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<MarketplaceSupportMessage> Messages { get; set; } = new List<MarketplaceSupportMessage>();
}
