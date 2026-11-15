using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// درخواست ارتباط ثبت‌شده توسط کاربر روی یک آگهی.
/// اطلاعات این فرم هرگز به‌صورت عمومی نمایش داده نمی‌شود.
/// </summary>
public class AdContactRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    public string FullName { get; set; } = string.Empty;

    public string PhoneNumber { get; set; } = string.Empty;

    public string? Message { get; set; }

    public AdContactRequestStatus Status { get; set; } = AdContactRequestStatus.New;

    public string? InternalNote { get; set; }

    public string? AssignedToUserId { get; set; }
    public virtual User? AssignedToUser { get; set; }

    public DateTime? FollowedUpAt { get; set; }

    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
