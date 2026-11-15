namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// تصاویر گالری یک آگهی.
/// </summary>
public class AdImage
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    public string Url { get; set; } = string.Empty;

    public string? Alt { get; set; }

    public int DisplayOrder { get; set; }

    public bool IsPrimary { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
