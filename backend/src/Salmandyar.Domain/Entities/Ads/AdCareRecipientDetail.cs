using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// اطلاعات فرد تحت مراقبت برای آگهی‌های مراقبتی (1:1 با AdListing).
/// اطلاعات شناسایی بیمار (نام کامل، کد ملی) در این جدول ذخیره نمی‌شود.
/// </summary>
public class AdCareRecipientDetail
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    public AdCareRecipientType RecipientType { get; set; } = AdCareRecipientType.Elderly;

    public AdGenderRequirement Gender { get; set; } = AdGenderRequirement.Any;

    public int? ApproximateAge { get; set; }

    public AdConsciousnessLevel? ConsciousnessLevel { get; set; }

    public AdMobilityStatus? MobilityStatus { get; set; }

    public bool CanWalk { get; set; }
    public bool NeedsWheelchair { get; set; }
    public bool NeedsBedCare { get; set; }
    public bool NeedsDiaper { get; set; }

    public string? NutritionStatus { get; set; }
    public string? CognitiveStatus { get; set; }
    public bool HasAlzheimerOrDementia { get; set; }
    public bool NeedsNightCare { get; set; }
    public bool NeedsSpecializedCare { get; set; }

    public int? RecipientCount { get; set; }

    public string? ExtraNotes { get; set; }
}
