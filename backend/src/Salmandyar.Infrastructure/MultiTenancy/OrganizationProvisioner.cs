using System.Text;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>ساخت و آماده‌سازی کامل یک سازمان جدید (تنظیمات، برندینگ، نقش‌ها، مالک، اشتراک اولیه).</summary>
public interface IOrganizationProvisioner
{
    Task<Organization> ProvisionAsync(
        Organization organization,
        string? ownerUserId,
        int? subscriptionPlanId,
        bool activateSubscription,
        string? actorUserId,
        CancellationToken cancellationToken = default);

    Task EnsureSystemRolesAsync(int organizationId, CancellationToken cancellationToken = default);

    Task<string> GenerateUniqueSlugAsync(string? desiredSlug, string name, CancellationToken cancellationToken = default);
}

public sealed class OrganizationProvisioner : IOrganizationProvisioner
{
    private readonly ApplicationDbContext _db;

    public OrganizationProvisioner(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<string> GenerateUniqueSlugAsync(string? desiredSlug, string name, CancellationToken cancellationToken = default)
    {
        var baseSlug = NormalizeSlug(desiredSlug);
        if (string.IsNullOrWhiteSpace(baseSlug))
        {
            baseSlug = NormalizeSlug(name);
        }

        if (string.IsNullOrWhiteSpace(baseSlug))
        {
            baseSlug = "organization";
        }

        var candidate = baseSlug;
        var counter = 1;
        while (await _db.Organizations.AnyAsync(o => o.Slug == candidate, cancellationToken))
        {
            counter++;
            candidate = $"{baseSlug}-{counter}";
        }

        return candidate;
    }

    public async Task<Organization> ProvisionAsync(
        Organization organization,
        string? ownerUserId,
        int? subscriptionPlanId,
        bool activateSubscription,
        string? actorUserId,
        CancellationToken cancellationToken = default)
    {
        organization.Slug = await GenerateUniqueSlugAsync(organization.Slug, organization.Name, cancellationToken);
        organization.CreatedAt = DateTime.UtcNow;
        organization.UpdatedAt = DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(ownerUserId))
        {
            organization.OwnerUserId = ownerUserId;
        }

        if (organization.Status == OrganizationStatus.Active && organization.ApprovedAt == null)
        {
            organization.ApprovedAt = DateTime.UtcNow;
            organization.ApprovedByUserId = actorUserId;
        }

        _db.Organizations.Add(organization);

        _db.OrganizationSettings.Add(new OrganizationSettings
        {
            OrganizationId = organization.Id,
            Organization = organization
        });

        _db.OrganizationBrandings.Add(new OrganizationBranding
        {
            OrganizationId = organization.Id,
            Organization = organization,
            DisplayName = organization.Name
        });

        await _db.SaveChangesAsync(cancellationToken);

        await EnsureSystemRolesAsync(organization.Id, cancellationToken);

        if (!string.IsNullOrWhiteSpace(ownerUserId))
        {
            await AttachOwnerAsync(organization, ownerUserId!, actorUserId, cancellationToken);
        }

        if (subscriptionPlanId.HasValue)
        {
            await CreateInitialSubscriptionAsync(organization.Id, subscriptionPlanId.Value, activateSubscription, actorUserId, cancellationToken);
        }

        return organization;
    }

    public async Task EnsureSystemRolesAsync(int organizationId, CancellationToken cancellationToken = default)
    {
        var existingNames = await _db.OrganizationRoles
            .Where(r => r.OrganizationId == organizationId)
            .Select(r => r.NormalizedName)
            .ToListAsync(cancellationToken);

        var existing = new HashSet<string>(existingNames, StringComparer.OrdinalIgnoreCase);
        var added = false;

        foreach (var template in OrganizationRoleTemplates.All)
        {
            if (existing.Contains(template.Name))
            {
                continue;
            }

            var role = new OrganizationRole
            {
                OrganizationId = organizationId,
                Name = template.Name,
                NormalizedName = template.Name.ToUpperInvariant(),
                Description = template.Description,
                IsSystem = true,
                IsDefault = template.IsDefault,
                IsActive = true,
                SortOrder = template.SortOrder,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            foreach (var permission in template.Permissions.Distinct(StringComparer.OrdinalIgnoreCase))
            {
                role.Permissions.Add(new OrganizationRolePermission { PermissionKey = permission });
            }

            _db.OrganizationRoles.Add(role);
            added = true;
        }

        if (added)
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
    }

    private async Task AttachOwnerAsync(Organization organization, string ownerUserId, string? actorUserId, CancellationToken cancellationToken)
    {
        var alreadyMember = await _db.OrganizationMembers
            .AnyAsync(m => m.OrganizationId == organization.Id && m.UserId == ownerUserId, cancellationToken);

        if (alreadyMember)
        {
            return;
        }

        var ownerRole = await _db.OrganizationRoles
            .FirstOrDefaultAsync(r => r.OrganizationId == organization.Id
                                      && r.NormalizedName == OrganizationRoleTemplates.Names.Owner.ToUpperInvariant(), cancellationToken);

        var hasDefault = await _db.OrganizationMembers
            .AnyAsync(m => m.UserId == ownerUserId && m.IsDefault && m.Status != OrganizationMemberStatus.Removed, cancellationToken);

        _db.OrganizationMembers.Add(new OrganizationMember
        {
            OrganizationId = organization.Id,
            UserId = ownerUserId,
            OrganizationRoleId = ownerRole?.Id,
            JobTitle = "مالک سازمان",
            Status = OrganizationMemberStatus.Active,
            IsOwner = true,
            IsDefault = !hasDefault,
            InvitedByUserId = actorUserId,
            JoinedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });

        await _db.SaveChangesAsync(cancellationToken);
    }

    private async Task CreateInitialSubscriptionAsync(int organizationId, int planId, bool activate, string? actorUserId, CancellationToken cancellationToken)
    {
        var plan = await _db.SubscriptionPlans.FirstOrDefaultAsync(p => p.Id == planId, cancellationToken)
                   ?? throw new InvalidOperationException("پلن اشتراک انتخابی یافت نشد.");

        var now = DateTime.UtcNow;
        var useTrial = activate && plan.TrialDays > 0;

        var subscription = new OrganizationSubscription
        {
            OrganizationId = organizationId,
            SubscriptionPlanId = plan.Id,
            Status = useTrial ? SubscriptionStatus.Trial : (activate ? SubscriptionStatus.Active : SubscriptionStatus.PendingPayment),
            StartDate = now,
            TrialEndDate = useTrial ? now.AddDays(plan.TrialDays) : null,
            EndDate = useTrial ? now.AddDays(plan.TrialDays) : now.AddMonths(MultiTenancyMappings.AddBillingPeriod(now, plan.BillingPeriod)),
            AutoRenew = false,
            CreatedAt = now,
            UpdatedAt = now
        };

        subscription.GraceEndDate = (subscription.EndDate ?? now).AddDays(plan.RenewalGraceDays);

        _db.OrganizationSubscriptions.Add(subscription);
        await _db.SaveChangesAsync(cancellationToken);
    }

    private static string NormalizeSlug(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        var builder = new StringBuilder();
        foreach (var ch in value.Trim().ToLowerInvariant())
        {
            if (char.IsLetterOrDigit(ch) && ch < 128)
            {
                builder.Append(ch);
            }
            else if (ch is ' ' or '-' or '_' or '.')
            {
                builder.Append('-');
            }
        }

        var slug = builder.ToString().Trim('-');
        while (slug.Contains("--", StringComparison.Ordinal))
        {
            slug = slug.Replace("--", "-", StringComparison.Ordinal);
        }

        return slug.Length > 60 ? slug[..60].Trim('-') : slug;
    }
}
