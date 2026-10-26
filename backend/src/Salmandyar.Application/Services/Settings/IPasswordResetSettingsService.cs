using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Domain.Entities;

namespace Salmandyar.Application.Services.Settings;

public interface IPasswordResetSettingsService
{
    Task<PasswordResetSettingsDto> GetSettingsAsync();
    Task<PasswordResetSettingsDto> UpdateSettingsAsync(UpdatePasswordResetSettingsDto dto);
    Task<PasswordResetSettings> GetSettingsEntityAsync();
}
