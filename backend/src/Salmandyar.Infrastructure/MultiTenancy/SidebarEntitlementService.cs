using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>
/// کنترل فعال/غیرفعال بودن ماژول‌های اکوسیستم ادمین (آیتم‌ها و زیرمنوهای سایدبار) برای هر سازمان.
/// Super Admin می‌تواند برای هر سازمان هر آیتم یا زیرآیتم را فعال یا غیرفعال کند.
/// </summary>
public sealed class SidebarEntitlementService : ISidebarEntitlementService
{
    private static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(30);
    private static readonly ConcurrentDictionary<int, (DateTime ExpiresAt, IReadOnlyList<string> Keys)> EnabledCache = new();

    private readonly ApplicationDbContext _db;

    public SidebarEntitlementService(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<OrganizationSidebarItemStateDto>> GetOrganizationSidebarAsync(int organizationId)
    {
        var overrides = await LoadOverridesAsync(organizationId);

        return SidebarItems.All
            .OrderBy(x => x.SortOrder)
            .Select(item => new OrganizationSidebarItemStateDto
            {
                Key = item.Key,
                DisplayName = item.DisplayName,
                Group = item.Group,
                SortOrder = item.SortOrder,
                IsEnabled = Resolve(overrides, item.Key, item.DefaultEnabled),
                IsDefaultEnabled = item.DefaultEnabled,
                SubItems = (item.SubItems ?? [])
                    .OrderBy(s => s.SortOrder)
                    .Select(sub => new OrganizationSidebarSubItemStateDto
                    {
                        Key = sub.Key,
                        DisplayName = sub.DisplayName,
                        SortOrder = sub.SortOrder,
                        IsEnabled = Resolve(overrides, sub.Key, sub.DefaultEnabled),
                        IsDefaultEnabled = sub.DefaultEnabled
                    })
                    .ToList()
            })
            .ToList();
    }

    public async Task<IReadOnlyList<string>> GetEnabledSidebarKeysAsync(int organizationId, CancellationToken cancellationToken = default)
    {
        if (EnabledCache.TryGetValue(organizationId, out var cached) && cached.ExpiresAt > DateTime.UtcNow)
        {
            return cached.Keys;
        }

        var overrides = await LoadOverridesAsync(organizationId, cancellationToken);

        var keys = new List<string>();
        foreach (var item in SidebarItems.All)
        {
            if (Resolve(overrides, item.Key, item.DefaultEnabled))
            {
                keys.Add(item.Key);
            }

            foreach (var sub in item.SubItems ?? [])
            {
                if (Resolve(overrides, sub.Key, sub.DefaultEnabled))
                {
                    keys.Add(sub.Key);
                }
            }
        }

        EnabledCache[organizationId] = (DateTime.UtcNow.Add(CacheTtl), keys);
        return keys;
    }

    public async Task<OrganizationSidebarItemStateDto> SetSidebarItemStateAsync(int organizationId, string itemKey, SetSidebarItemStateDto dto, string actorUserId)
    {
        string key;
        string displayName;
        string group;
        int sortOrder;
        bool defaultEnabled;

        if (SidebarItems.ByKey.TryGetValue(itemKey, out var item))
        {
            key = item.Key;
            displayName = item.DisplayName;
            group = item.Group;
            sortOrder = item.SortOrder;
            defaultEnabled = item.DefaultEnabled;
        }
        else if (SidebarItems.SubItemsByKey.TryGetValue(itemKey, out var subRef))
        {
            key = subRef.Definition.Key;
            displayName = subRef.Definition.DisplayName;
            group = SidebarItems.ByKey.TryGetValue(subRef.ParentKey, out var parent) ? parent.DisplayName : string.Empty;
            sortOrder = subRef.Definition.SortOrder;
            defaultEnabled = subRef.Definition.DefaultEnabled;
        }
        else
        {
            throw new InvalidOperationException($"ماژول '{itemKey}' شناسایی نشد.");
        }

        var entity = await _db.OrganizationSidebarOverrides
            .FirstOrDefaultAsync(x => x.OrganizationId == organizationId && x.ItemKey == key);

        if (entity == null)
        {
            entity = new OrganizationSidebarOverride
            {
                OrganizationId = organizationId,
                ItemKey = key,
                IsEnabled = dto.IsEnabled,
                UpdatedByUserId = actorUserId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            _db.OrganizationSidebarOverrides.Add(entity);
        }
        else
        {
            entity.IsEnabled = dto.IsEnabled;
            entity.UpdatedByUserId = actorUserId;
            entity.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();
        InvalidateCache(organizationId);

        return new OrganizationSidebarItemStateDto
        {
            Key = key,
            DisplayName = displayName,
            Group = group,
            SortOrder = sortOrder,
            IsEnabled = dto.IsEnabled,
            IsDefaultEnabled = defaultEnabled
        };
    }

    public Task InvalidateCacheAsync(int organizationId)
    {
        InvalidateCache(organizationId);
        return Task.CompletedTask;
    }

    private async Task<Dictionary<string, bool>> LoadOverridesAsync(int organizationId, CancellationToken cancellationToken = default) =>
        await _db.OrganizationSidebarOverrides
            .AsNoTracking()
            .Where(x => x.OrganizationId == organizationId)
            .ToDictionaryAsync(x => x.ItemKey, x => x.IsEnabled, StringComparer.OrdinalIgnoreCase, cancellationToken);

    private static bool Resolve(IReadOnlyDictionary<string, bool> overrides, string key, bool defaultEnabled) =>
        overrides.TryGetValue(key, out var over) ? over : defaultEnabled;

    private static void InvalidateCache(int organizationId) => EnabledCache.TryRemove(organizationId, out _);
}
