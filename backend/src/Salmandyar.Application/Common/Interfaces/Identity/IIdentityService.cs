using Salmandyar.Domain.Entities;

namespace Salmandyar.Application.Common.Interfaces.Identity;

public interface IIdentityService
{
    Task<(bool Success, string[] Errors)> CreateUserAsync(User user, string password, string role);
    Task<User?> GetUserByEmailAsync(string email);
    Task<User?> GetUserByIdentifierAsync(string identifier);
    Task<User?> GetUserByIdAsync(string userId);
    Task InvalidateUserSessionsAsync(User user);
    Task<bool> CheckPasswordAsync(User user, string password);
    Task<(bool Success, string[] Errors)> ChangePasswordAsync(User user, string currentPassword, string newPassword);
    Task<IList<string>> GetUserRolesAsync(User user);

    /// <summary>
    /// نقش هویتی متناظر با نقش سازمانی عضو را به‌روزرسانی می‌کند: نقش قبلی حذف و نقش جدید افزوده می‌شود
    /// تا پنل مقصد کاربر با نقش سازمانی جدید هم‌راستا بماند.
    /// </summary>
    Task<(bool Success, string[] Errors)> SyncOrganizationRoleAsync(User user, string? previousRole, string newRole);
    Task<string> GeneratePasswordResetTokenAsync(User user);
    Task<(bool Success, string[] Errors)> ResetPasswordAsync(User user, string token, string newPassword);
}
