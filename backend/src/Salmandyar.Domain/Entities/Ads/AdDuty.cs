using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// شرح وظایف انتخابی برای یک آگهی (چند گزینه‌ای).
/// </summary>
public class AdDuty
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    public AdDutyType DutyType { get; set; }

    /// <summary>متن آزاد برای گزینه «سایر موارد».</summary>
    public string? CustomText { get; set; }
}
