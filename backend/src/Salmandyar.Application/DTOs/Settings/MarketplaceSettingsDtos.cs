namespace Salmandyar.Application.DTOs.Settings;

/// <summary>تنظیمات ماژول «یار بازار».</summary>
public class MarketplaceSettingsDto
{
    /// <summary>آیا بخش «یار بازار» در پنل پرسنل (پرستار) و بیماران مخفی است؟</summary>
    public bool IsHiddenInNurseAndPatientPanels { get; set; }

    public DateTime? UpdatedAt { get; set; }
}

/// <summary>به‌روزرسانی تنظیمات ماژول «یار بازار».</summary>
public class UpdateMarketplaceSettingsDto
{
    public bool IsHiddenInNurseAndPatientPanels { get; set; }
}
