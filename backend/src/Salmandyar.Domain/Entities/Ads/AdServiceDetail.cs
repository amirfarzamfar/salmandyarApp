using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// اطلاعات تخصصی آگهی‌های خدمات پزشکی و پرستاری (1:1 با AdListing).
/// </summary>
public class AdServiceDetail
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    public string? ServiceType { get; set; }

    public AdServicePlace? ServicePlace { get; set; }

    public DateTime? RequiredDate { get; set; }
    public string? RequiredTime { get; set; }

    public int? SessionCount { get; set; }

    public string? PatientStatus { get; set; }
    public string? RequiredEquipment { get; set; }

    public AdPaymentType? PaymentType { get; set; }

    public string? ExtraNotes { get; set; }
}
