using Salmandyar.Domain.Entities.Content;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// ارتباط چندبه‌چند دسته‌بندی آگهی با شهرها؛ برای ساخت صفحات فرود «دسته در شهر».
/// </summary>
public class AdCategoryCity
{
    public int Id { get; set; }

    public int AdCategoryId { get; set; }
    public virtual AdCategory AdCategory { get; set; } = null!;

    public int CityId { get; set; }
    public virtual City City { get; set; } = null!;

    public bool IsActive { get; set; } = true;

    public int DisplayOrder { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
