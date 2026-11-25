using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>
/// کنترل دسترسی سه‌سطحی ماژول‌ها:
/// ۱) گنجانده شدن ماژول در پلن اشتراک، ۲) فعال بودن ماژول برای سازمان، ۳) مجوز کاربر.
/// </summary>
public sealed class ModuleEntitlementService : IModuleEntitlementService
{
    private static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(30);
    private static readonly ConcurrentDictionary<int, (DateTime ExpiresAt, IReadOnlyList<string> Keys)> EnabledCache = new();

    private readonly ApplicationDbContext _db;
    private readonly ITenantContext _tenant;

    public ModuleEntitlementService(ApplicationDbContext db, ITenantContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    public IReadOnlyList<OrganizationModuleStateDto> GetModuleCatalog() =>
        OrganizationModules.All
            .OrderBy(m => m.SortOrder)
            .Select(m => new OrganizationModuleStateDto
            {
                Key = m.Key,
                DisplayName = m.DisplayName,
                Group = m.Group,
                Description = m.Description,
                IsCore = m.IsCore,
                SortOrder = m.SortOrder,
                IncludedInPlan = m.IsCore,
                EnabledForOrganization = m.IsCore,
                IsLocked = m.IsCore,
                UserHasAccess = true
            })
            .ToList();

    public async Task<IReadOnlyList<OrganizationModuleStateDto>> GetOrganizationModulesAsync(int organizationId, bool forCurrentUser = true)
    {
        var planIncluded = await GetPlanIncludedModulesAsync(organizationId);

        var overrides = await _db.OrganizationModuleOverrides
            .AsNoTracking()
            .Where(x => x.OrganizationId == organizationId)
            .ToDictionaryAsync(x => x.ModuleKey, x => x, StringComparer.OrdinalIgnoreCase);

        var userPermissions = forCurrentUser
            ? await GetCurrentUserPermissionsAsync(organizationId)
            : null;

        var result = new List<OrganizationModuleStateDto>(OrganizationModules.All.Count);
        foreach (var module in OrganizationModules.All.OrderBy(m => m.SortOrder))
        {
            overrides.TryGetValue(module.Key, out var over);
            var included = module.IsCore || planIncluded.Contains(module.Key);
            var enabledForOrg = module.IsCore || (over?.IsEnabled ?? included);

            var userHasAccess = !forCurrentUser || HasModuleAccess(userPermissions, module.Key, included && enabledForOrg);

            result.Add(new OrganizationModuleStateDto
            {
                Key = module.Key,
                DisplayName = module.DisplayName,
                Group = module.Group,
                Description = module.Description,
                IsCore = module.IsCore,
                SortOrder = module.SortOrder,
                IncludedInPlan = included,
                EnabledForOrganization = enabledForOrg,
                IsLocked = module.IsCore || (over?.IsLocked ?? false),
                UserHasAccess = userHasAccess
            });
        }

        return result;
    }

    public async Task<OrganizationModuleStateDto> SetModuleStateAsync(int organizationId, string moduleKey, SetModuleStateDto dto, string actorUserId)
    {
        var definition = OrganizationModules.ByKey.TryGetValue(moduleKey, out var module)
            ? module
            : throw new InvalidOperationException($"ماژول '{moduleKey}' شناسایی نشد.");

        if (definition.IsCore && !dto.IsEnabled)
        {
            throw new InvalidOperationException("ماژول‌های پایه قابل غیرفعال‌سازی نیستند.");
        }

        var planIncluded = await GetPlanIncludedModulesAsync(organizationId);
        var includedInPlan = definition.IsCore || planIncluded.Contains(moduleKey);

        if (dto.IsEnabled && !includedInPlan && !_tenant.IsSuperAdmin)
        {
            throw new InvalidOperationException("این ماژول در پلن اشتراک سازمان گنجانده نشده است. ابتدا پلن را ارتقا دهید.");
        }

        var isSuperAdmin = _tenant.IsSuperAdmin;

        var entity = await _db.OrganizationModuleOverrides
            .FirstOrDefaultAsync(x => x.OrganizationId == organizationId && x.ModuleKey == moduleKey);

        if (entity == null)
        {
            entity = new Domain.Entities.MultiTenancy.OrganizationModuleOverride
            {
                OrganizationId = organizationId,
                ModuleKey = moduleKey,
                IsEnabled = dto.IsEnabled,
                IsLocked = isSuperAdmin,
                Notes = dto.Notes,
                UpdatedByUserId = actorUserId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            _db.OrganizationModuleOverrides.Add(entity);
        }
        else
        {
            entity.IsEnabled = dto.IsEnabled;
            entity.Notes = dto.Notes;
            if (isSuperAdmin)
            {
                entity.IsLocked = true;
            }

            entity.UpdatedByUserId = actorUserId;
            entity.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();
        InvalidateCache(organizationId);

        var modules = await GetOrganizationModulesAsync(organizationId, forCurrentUser: false);
        return modules.First(m => string.Equals(m.Key, moduleKey, StringComparison.OrdinalIgnoreCase));
    }

    public async Task<bool> IsModuleEnabledAsync(int organizationId, string moduleKey, CancellationToken cancellationToken = default)
    {
        var keys = await GetEnabledModuleKeysAsync(organizationId, cancellationToken);
        return keys.Contains(moduleKey, StringComparer.OrdinalIgnoreCase);
    }

    public async Task EnsureModuleEnabledAsync(int organizationId, string moduleKey, CancellationToken cancellationToken = default)
    {
        if (OrganizationModules.ByKey.TryGetValue(moduleKey, out var module) && module.IsCore)
        {
            return;
        }

        if (!await IsModuleEnabledAsync(organizationId, moduleKey, cancellationToken))
        {
            throw new ModuleNotEntitledException(moduleKey,
                "این بخش برای سازمان شما فعال نیست. برای استفاده، از مدیر سامانه درخواست فعال‌سازی کنید.");
        }
    }

    public async Task<IReadOnlyList<string>> GetEnabledModuleKeysAsync(int organizationId, CancellationToken cancellationToken = default)
    {
        if (EnabledCache.TryGetValue(organizationId, out var cached) && cached.ExpiresAt > DateTime.UtcNow)
        {
            return cached.Keys;
        }

        var planIncluded = await GetPlanIncludedModulesAsync(organizationId, cancellationToken);

        var overrides = await _db.OrganizationModuleOverrides
            .AsNoTracking()
            .Where(x => x.OrganizationId == organizationId)
            .ToDictionaryAsync(x => x.ModuleKey, x => x.IsEnabled, StringComparer.OrdinalIgnoreCase, cancellationToken);

        var keys = new List<string>();
        foreach (var module in OrganizationModules.All)
        {
            if (module.IsCore)
            {
                keys.Add(module.Key);
                continue;
            }

            var included = planIncluded.Contains(module.Key);
            var enabled = overrides.TryGetValue(module.Key, out var over) ? over : included;
            if (enabled && included)
            {
                keys.Add(module.Key);
            }
        }

        EnabledCache[organizationId] = (DateTime.UtcNow.Add(CacheTtl), keys);
        return keys;
    }

    public Task InvalidateCacheAsync(int organizationId)
    {
        InvalidateCache(organizationId);
        return Task.CompletedTask;
    }

    private static void InvalidateCache(int organizationId) => EnabledCache.TryRemove(organizationId, out _);

    private async Task<HashSet<string>> GetPlanIncludedModulesAsync(int organizationId, CancellationToken cancellationToken = default)
    {
        var subscription = await _db.OrganizationSubscriptions
            .AsNoTracking()
            .Where(s => s.OrganizationId == organizationId)
            .OrderByDescending(s => s.Id)
            .Select(s => new { s.SubscriptionPlanId, s.Status, s.EndDate, s.GraceEndDate, s.TrialEndDate })
            .FirstOrDefaultAsync(cancellationToken);

        var result = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        // بدون اشتراک معتبر: فقط ماژول‌های پایه (تداوم مراقبت تضمین می‌شود).
        if (subscription == null)
        {
            return result;
        }

        var now = DateTime.UtcNow;
        var isUsable = subscription.Status is SubscriptionStatus.Active or SubscriptionStatus.Trial
                       || (subscription.Status == SubscriptionStatus.Expired && subscription.GraceEndDate.HasValue && subscription.GraceEndDate.Value >= now);

        if (!isUsable)
        {
            return result;
        }

        var moduleKeys = await _db.SubscriptionPlanModules
            .AsNoTracking()
            .Where(m => m.SubscriptionPlanId == subscription.SubscriptionPlanId && m.IsIncluded)
            .Select(m => m.ModuleKey)
            .ToListAsync(cancellationToken);

        foreach (var key in moduleKeys)
        {
            result.Add(key);
        }

        return result;
    }

    private async Task<HashSet<string>> GetCurrentUserPermissionsAsync(int organizationId)
    {
        var userId = _tenant.UserId;
        if (string.IsNullOrWhiteSpace(userId))
        {
            return new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        }

        var permissions = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        var rolePermissions = await _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.OrganizationId == organizationId
                        && m.UserId == userId
                        && m.Status == OrganizationMemberStatus.Active
                        && m.OrganizationRole != null
                        && m.OrganizationRole.IsActive)
            .SelectMany(m => m.OrganizationRole!.Permissions.Select(p => p.PermissionKey))
            .ToListAsync();

        foreach (var permission in rolePermissions)
        {
            permissions.Add(permission);
        }

        var direct = await _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.OrganizationId == organizationId && m.UserId == userId)
            .Select(m => m.DirectPermissionsCsv)
            .FirstOrDefaultAsync();

        if (!string.IsNullOrWhiteSpace(direct))
        {
            foreach (var permission in direct.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                permissions.Add(permission);
            }
        }

        return permissions;
    }

    private static bool HasModuleAccess(HashSet<string>? permissions, string moduleKey, bool moduleUsable)
    {
        if (!moduleUsable)
        {
            return false;
        }

        // کاربران با دسترسی کامل سازمان به همه ماژول‌های فعال دسترسی دارند.
        if (permissions == null || permissions.Count == 0)
        {
            return false;
        }

        if (permissions.Contains(OrganizationPermissions.Organization.ManageModules))
        {
            return true;
        }

        return permissions.Contains(OrganizationPermissions.Build(moduleKey, OrganizationPermissions.Actions.View))
               || permissions.Contains(OrganizationPermissions.Build(moduleKey, OrganizationPermissions.Actions.Manage));
    }
}
