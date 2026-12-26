using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Domain.Entities.Content;

/// <summary>
/// منطقه یا محلهٔ تحت پوشش یک شهر. برای مدیریت حرفه‌ای محدودهٔ خدمات هر شهر استفاده می‌شود.
/// </summary>
public class CityArea
{
    public int Id { get; set; }

    public int CityId { get; set; }

    public virtual City City { get; set; } = null!;

    /// <summary>نام منطقه (مثلاً «سعادت‌آباد»).</summary>
    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    /// <summary>نام محله (اختیاری).</summary>
    [MaxLength(200)]
    public string? Neighborhood { get; set; }

    /// <summary>نامک برای ساختار لینک محله‌ای در آینده.</summary>
    [MaxLength(150)]
    public string? Slug { get; set; }

    public string? Description { get; set; }

    /// <summary>وضعیت پوشش خدماتی منطقه.</summary>
    public bool IsCovered { get; set; } = true;

    /// <summary>امکان اعزام نیرو به این منطقه.</summary>
    public bool SupportsDispatch { get; set; } = true;

    /// <summary>فهرست خدمات قابل ارائه در این منطقه (آرایه JSON از نامک/عنوان خدمات).</summary>
    public string? ServicesJson { get; set; }

    public int DisplayOrder { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
