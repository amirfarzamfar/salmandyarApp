using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// اطلاعات تخصصی آگهی‌های تجهیزات و ملزومات پزشکی (1:1 با AdListing).
/// </summary>
public class AdEquipmentDetail
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    public string? ProductName { get; set; }
    public string? Brand { get; set; }
    public string? Model { get; set; }

    public AdEquipmentCondition Condition { get; set; } = AdEquipmentCondition.New;

    public AdEquipmentTransactionType TransactionType { get; set; } = AdEquipmentTransactionType.Sale;

    public decimal? Price { get; set; }

    public bool IsRentable { get; set; }
    public string? RentDuration { get; set; }

    public string? DeliveryTerms { get; set; }

    public string? ExtraNotes { get; set; }
}
