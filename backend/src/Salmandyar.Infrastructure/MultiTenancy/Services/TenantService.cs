using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Common.Interfaces.Authentication;
using Salmandyar.Application.Common.Interfaces.Identity;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>
/// Context سازمان و برندینگ برای پنل اختصاصی سازمان.
/// انتخاب/تغییر سازمان فعال فقط در سمت سرور و بر اساس عضویت معتبر کاربر انجام می‌شود.
/// </summary>
public sealed class TenantService : ITenantService
{
    private readonly ApplicationDbContext _db;
    private readonly IOrganizationMembershipResolver _membershipResolver;
    private readonly IJwtTokenGenerator _tokenGenerator;
    private readonly IOrganizationAuditService _audit;
    private readonly IModuleEntitlementService _modules;
    private readonly ITenantContext _tenant;
    private readonly IIdentityService _identity;

    public TenantService(
        ApplicationDbContext db,
        IOrganizationMembershipResolver membershipResolver,
        IJwtTokenGenerator tokenGenerator,
        IOrganizationAuditService audit,
        IModuleEntitlementService modules,
        ITenantContext tenant,
        IIdentityService identity)
    {
        _db = db;
        _membershipResolver = membershipResolver;
        _tokenGenerator = tokenGenerator;
        _audit = audit;
        _modules = modules;
        _tenant = tenant;
        _identity = identity;
    }

    public async Task<TenantBrandingDto?> GetBrandingBySlugAsync(string slug)
    {
        if (string.IsNullOrWhiteSpace(slug))
        {
            return null;
        }

        var normalized = slug.Trim().ToLowerInvariant();
        var organization = await _db.Organizations
            .AsNoTracking()
            .Include(o => o.Branding)
            .FirstOrDefaultAsync(o => o.Slug == normalized);

        if (organization == null)
        {
            return null;
        }

        return await BuildBrandingAsync(organization.Id, organization.Name, organization.Slug,
            organization.Type, forCurrentUser: _tenant.IsAuthenticated);
    }

    public async Task<SwitchOrganizationResultDto> SwitchAsync(SwitchOrganizationDto dto, string userId, string? ipAddress, string? userAgent)
    {
        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new OrganizationAccessDeniedException("شناسه کاربر معتبر نیست.");
        }

        var user = await _identity.GetUserByIdAsync(userId)
                   ?? throw new OrganizationAccessDeniedException("کاربر یافت نشد.");

        if (!user.IsActive)
        {
            throw new OrganizationAccessDeniedException("حساب کاربری شما فعال نیست.");
        }

        var organization = await _db.Organizations
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == dto.OrganizationId)
            ?? throw new KeyNotFoundException("سازمان یافت نشد.");

        string? roleName;

        if (dto.Impersonate)
        {
            // ورود مدیریتی فقط برای Super Admin و با ثبت دلیل مجاز است.
            if (!_tenant.IsSuperAdmin)
            {
                throw new OrganizationAccessDeniedException("ورود مدیریتی به سازمان فقط برای مدیر ارشد سامانه مجاز است.");
            }

            if (string.IsNullOrWhiteSpace(dto.Reason))
            {
                throw new InvalidOperationException("برای ورود مدیریتی، ثبت دلیل الزامی است.");
            }

            var membership = await _membershipResolver.GetMembershipAsync(userId, organization.Id);
            roleName = membership?.RoleName;
        }
        else
        {
            var membership = await _membershipResolver.GetMembershipAsync(userId, organization.Id);

            if (membership == null)
            {
                throw new OrganizationAccessDeniedException("شما عضو این سازمان نیستید.");
            }

            if (organization.Status != OrganizationStatus.Active)
            {
                throw new OrganizationAccessDeniedException("این سازمان در حال حاضر فعال نیست.");
            }

            roleName = membership.RoleName;
        }

        var roles = await _identity.GetUserRolesAsync(user);

        var tenantContext = new TenantTokenContext(
            organization.Id,
            organization.Slug,
            roleName,
            dto.Impersonate,
            dto.Impersonate ? dto.Reason : null);

        var token = await _tokenGenerator.GenerateTokenAsync(user, roles, tenantContext);

        await _audit.LogAsync(organization.Id,
            dto.Impersonate ? "ImpersonateOrganization" : "SwitchOrganization",
            "Organization", organization.Id.ToString(),
            dto.Impersonate
                ? $"ورود مدیریتی به سازمان «{organization.Name}» — دلیل: {dto.Reason}"
                : $"انتخاب سازمان فعال «{organization.Name}»",
            isImpersonation: dto.Impersonate,
            impersonationReason: dto.Impersonate ? dto.Reason : null,
            userId: userId);

        var branding = await BuildBrandingAsync(organization.Id, organization.Name, organization.Slug,
            organization.Type, forCurrentUser: true);

        return new SwitchOrganizationResultDto
        {
            Token = token,
            OrganizationId = organization.Id,
            OrganizationName = organization.Name,
            OrganizationSlug = organization.Slug,
            RoleName = roleName,
            Branding = branding
        };
    }

    private async Task<TenantBrandingDto> BuildBrandingAsync(int organizationId, string organizationName, string slug,
        OrganizationType type, bool forCurrentUser)
    {
        var branding = await _db.OrganizationBrandings
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.OrganizationId == organizationId);

        var subscriptionStatus = await _db.OrganizationSubscriptions
            .AsNoTracking()
            .Where(s => s.OrganizationId == organizationId)
            .OrderByDescending(s => s.Id)
            .Select(s => (SubscriptionStatus?)s.Status)
            .FirstOrDefaultAsync();

        var modules = await _modules.GetOrganizationModulesAsync(organizationId, forCurrentUser);

        return new TenantBrandingDto
        {
            OrganizationId = organizationId,
            OrganizationName = organizationName,
            OrganizationSlug = slug,
            DisplayName = string.IsNullOrWhiteSpace(branding?.DisplayName) ? organizationName : branding!.DisplayName!,
            LogoUrl = branding?.LogoUrl,
            FaviconUrl = branding?.FaviconUrl,
            LoginBackgroundUrl = branding?.LoginBackgroundUrl,
            PrimaryColor = string.IsNullOrWhiteSpace(branding?.PrimaryColor) ? "#0f766e" : branding!.PrimaryColor!,
            SecondaryColor = string.IsNullOrWhiteSpace(branding?.SecondaryColor) ? "#0ea5e9" : branding!.SecondaryColor!,
            AccentColor = string.IsNullOrWhiteSpace(branding?.AccentColor) ? "#14b8a6" : branding!.AccentColor!,
            SupportPhone = branding?.SupportPhone,
            SupportEmail = branding?.SupportEmail,
            WebsiteUrl = branding?.WebsiteUrl,
            OrganizationType = MultiTenancyMappings.TypeTitle(type),
            SubscriptionStatus = subscriptionStatus.HasValue
                ? MultiTenancyMappings.SubscriptionStatusTitle(subscriptionStatus.Value)
                : "بدون اشتراک",
            Modules = modules
        };
    }
}
