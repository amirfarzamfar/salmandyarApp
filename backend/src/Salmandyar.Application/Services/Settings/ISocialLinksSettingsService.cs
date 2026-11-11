using Salmandyar.Application.DTOs.Settings;

namespace Salmandyar.Application.Services.Settings;

public interface ISocialLinksSettingsService
{
    Task<SocialLinksSettingsDto> GetSettingsAsync();
    Task<SocialLinksSettingsDto> UpdateSettingsAsync(UpdateSocialLinksSettingsDto dto);
}
