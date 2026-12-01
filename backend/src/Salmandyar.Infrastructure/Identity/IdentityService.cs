using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces.Identity;
using Salmandyar.Domain.Entities;

namespace Salmandyar.Infrastructure.Identity;

public class IdentityService : IIdentityService
{
    private readonly UserManager<User> _userManager;
    private readonly RoleManager<IdentityRole> _roleManager;

    public IdentityService(UserManager<User> userManager, RoleManager<IdentityRole> roleManager)
    {
        _userManager = userManager;
        _roleManager = roleManager;
    }

    public async Task<(bool Success, string[] Errors)> CreateUserAsync(User user, string password, string role)
    {
        var result = await _userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            return (false, result.Errors.Select(e => e.Description).ToArray());
        }

        if (!await _roleManager.RoleExistsAsync(role))
        {
            var createRoleResult = await _roleManager.CreateAsync(new IdentityRole(role));
            if (!createRoleResult.Succeeded)
            {
                return (false, createRoleResult.Errors.Select(e => e.Description).ToArray());
            }
        }

        var roleResult = await _userManager.AddToRoleAsync(user, role);
        if (!roleResult.Succeeded)
        {
            return (false, roleResult.Errors.Select(e => e.Description).ToArray());
        }

        return (true, Array.Empty<string>());
    }

    public async Task<User?> GetUserByEmailAsync(string email)
    {
        return await _userManager.FindByEmailAsync(email);
    }

    public async Task<User?> GetUserByIdentifierAsync(string identifier)
    {
        // Try by Email
        var user = await _userManager.FindByEmailAsync(identifier);
        if (user != null) return user;

        // Try by Phone
        return await _userManager.Users.FirstOrDefaultAsync(u => u.PhoneNumber == identifier);
    }

    public async Task<User?> GetUserByIdAsync(string userId)
    {
        return await _userManager.FindByIdAsync(userId);
    }

    public async Task InvalidateUserSessionsAsync(User user)
    {
        var result = await _userManager.UpdateSecurityStampAsync(user);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(string.Join(", ", result.Errors.Select(e => e.Description)));
        }
    }

    public async Task<bool> CheckPasswordAsync(User user, string password)
    {
        return await _userManager.CheckPasswordAsync(user, password);
    }

    public async Task<(bool Success, string[] Errors)> ChangePasswordAsync(User user, string currentPassword, string newPassword)
    {
        var result = await _userManager.ChangePasswordAsync(user, currentPassword, newPassword);
        if (!result.Succeeded)
        {
            return (false, result.Errors.Select(e => e.Description).ToArray());
        }
        return (true, Array.Empty<string>());
    }

    public async Task<IList<string>> GetUserRolesAsync(User user)
    {
        return await _userManager.GetRolesAsync(user);
    }

    public async Task<(bool Success, string[] Errors)> SyncOrganizationRoleAsync(User user, string? previousRole, string newRole)
    {
        if (!string.IsNullOrWhiteSpace(previousRole) &&
            !string.Equals(previousRole, newRole, StringComparison.OrdinalIgnoreCase) &&
            await _userManager.IsInRoleAsync(user, previousRole))
        {
            var removeResult = await _userManager.RemoveFromRoleAsync(user, previousRole);
            if (!removeResult.Succeeded)
            {
                return (false, removeResult.Errors.Select(e => e.Description).ToArray());
            }
        }

        if (!await _roleManager.RoleExistsAsync(newRole))
        {
            var createRoleResult = await _roleManager.CreateAsync(new IdentityRole(newRole));
            if (!createRoleResult.Succeeded)
            {
                return (false, createRoleResult.Errors.Select(e => e.Description).ToArray());
            }
        }

        if (!await _userManager.IsInRoleAsync(user, newRole))
        {
            var addResult = await _userManager.AddToRoleAsync(user, newRole);
            if (!addResult.Succeeded)
            {
                return (false, addResult.Errors.Select(e => e.Description).ToArray());
            }
        }

        return (true, Array.Empty<string>());
    }

    public async Task<string> GeneratePasswordResetTokenAsync(User user)
    {
        return await _userManager.GeneratePasswordResetTokenAsync(user);
    }

    public async Task<(bool Success, string[] Errors)> ResetPasswordAsync(User user, string token, string newPassword)
    {
        var result = await _userManager.ResetPasswordAsync(user, token, newPassword);
        if (!result.Succeeded)
        {
            return (false, result.Errors.Select(e => e.Description).ToArray());
        }
        return (true, Array.Empty<string>());
    }
}
