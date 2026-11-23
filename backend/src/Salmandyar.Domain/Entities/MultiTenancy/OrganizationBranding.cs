namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>برندینگ اختصاصی سازمان (لوگو، رنگ‌ها و هویت بصری).</summary>
public class OrganizationBranding
{
    public int Id { get; set; }
    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    /// <summary>نام نمایشی برند (در صورت خالی بودن از Name سازمان استفاده می‌شود).</summary>
    public string? DisplayName { get; set; }

    public string? LogoUrl { get; set; }
    public string? FaviconUrl { get; set; }
    public string? LoginBackgroundUrl { get; set; }

    /// <summary>رنگ اصلی برند به‌صورت HEX. مثال: #0f766e</summary>
    public string PrimaryColor { get; set; } = "#0f766e";

    /// <summary>رنگ مکمل برند به‌صورت HEX.</summary>
    public string SecondaryColor { get; set; } = "#0ea5e9";

    /// <summary>رنگ تأکیدی برند به‌صورت HEX.</summary>
    public string AccentColor { get; set; } = "#14b8a6";

    public string? SupportPhone { get; set; }
    public string? SupportEmail { get; set; }
    public string? WebsiteUrl { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
