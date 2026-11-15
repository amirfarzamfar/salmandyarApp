namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// اطلاعات تخصصی آگهی‌های همکاری و مشارکت مراکز (1:1 با AdListing).
/// </summary>
public class AdCooperationDetail
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    public string? CenterName { get; set; }
    public string? CenterType { get; set; }
    public string? LicenseNumber { get; set; }
    public string? CooperationKind { get; set; }
    public string? ActivityScope { get; set; }
    public string? ServicesOffered { get; set; }
    public int? Capacity { get; set; }
    public string? ContactPhone { get; set; }
    public string? Website { get; set; }
    public string? ExtraNotes { get; set; }
}
