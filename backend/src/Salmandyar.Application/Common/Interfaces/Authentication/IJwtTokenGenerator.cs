using Salmandyar.Domain.Entities;

namespace Salmandyar.Application.Common.Interfaces.Authentication;

/// <summary>Context سازمانی مورد استفاده هنگام صدور توکن.</summary>
public record TenantTokenContext(
    int OrganizationId,
    string? OrganizationSlug,
    string? OrganizationRoleName,
    bool IsImpersonation = false,
    string? ImpersonationReason = null);

public interface IJwtTokenGenerator
{
    Task<string> GenerateTokenAsync(User user, IList<string> roles);

    /// <summary>صدور توکن با Context سازمان فعال (برای ورود به پنل سازمان یا تغییر سازمان).</summary>
    Task<string> GenerateTokenAsync(User user, IList<string> roles, TenantTokenContext? tenantContext);
}
