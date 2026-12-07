using Salmandyar.Application.DTOs.Settings;

namespace Salmandyar.Application.Services.Settings;

public interface IMarketplaceSettingsService
{
    /// <summary>تنظیمات ماژول «یار بازار» را برمی‌گرداند (در صورت نبود، مقدار پیش‌فرض می‌سازد).</summary>
    Task<MarketplaceSettingsDto> GetSettingsAsync();

    /// <summary>آیا بخش «یار بازار» در پنل پرسنل و بیماران مخفی است؟</summary>
    Task<bool> IsHiddenInNurseAndPatientPanelsAsync();

    /// <summary>تنظیمات ماژول «یار بازار» را به‌روزرسانی می‌کند.</summary>
    Task<MarketplaceSettingsDto> UpdateSettingsAsync(UpdateMarketplaceSettingsDto dto);
}
