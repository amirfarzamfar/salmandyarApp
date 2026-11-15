using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// تاریخچه تغییر وضعیت آگهی (ثبت علت رد و تاریخ تغییر وضعیت).
/// </summary>
public class AdStatusHistory
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    public AdStatus? FromStatus { get; set; }

    public AdStatus ToStatus { get; set; }

    public string? Reason { get; set; }

    public string? ActorUserId { get; set; }
    public virtual User? ActorUser { get; set; }

    public AdStatusChangedBy ChangedBy { get; set; } = AdStatusChangedBy.Admin;

    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;
}
