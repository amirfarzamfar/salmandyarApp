namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>پیام گفت‌وگوی یک تیکت پشتیبانی.</summary>
public class MarketplaceSupportMessage
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid TicketId { get; set; }
    public virtual MarketplaceSupportTicket Ticket { get; set; } = null!;

    public string AuthorUserId { get; set; } = string.Empty;
    public string? AuthorName { get; set; }

    /// <summary>آیا ارسال‌کنندهٔ پیام از تیم پشتیبانی است.</summary>
    public bool IsStaff { get; set; }

    public string Body { get; set; } = string.Empty;

    /// <summary>مسیر فایل‌های پیوست به‌صورت JSON.</summary>
    public string? AttachmentPathsJson { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
