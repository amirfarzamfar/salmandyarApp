using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>مدیریت پلن‌های اشتراک (SaaS) توسط Super Admin.</summary>
public sealed class SubscriptionPlanService : ISubscriptionPlanService
{
    private readonly ApplicationDbContext _db;
    private readonly IOrganizationAuditService _audit;
    private readonly ITenantContext _tenant;

    public SubscriptionPlanService(ApplicationDbContext db, IOrganizationAuditService audit, ITenantContext tenant)
    {
        _db = db;
        _audit = audit;
        _tenant = tenant;
    }

    public async Task<IReadOnlyList<SubscriptionPlanDto>> GetAllAsync(bool includeInactive = false)
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("مدیریت پلن‌های اشتراک فقط برای مدیر ارشد سامانه مجاز است.");
        }

        var query = _db.SubscriptionPlans.AsNoTracking().AsQueryable();
        if (!includeInactive)
        {
            query = query.Where(p => p.IsActive);
        }

        var plans = await query
            .OrderBy(p => p.SortOrder)
            .ThenBy(p => p.Id)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Code,
                p.Description,
                p.Price,
                p.BillingPeriod,
                p.MaxPatients,
                p.MaxEmployees,
                p.MaxManagers,
                p.MaxStorageMb,
                p.TrialDays,
                p.RenewalGraceDays,
                p.IsCustom,
                p.IsActive,
                p.SupportTier,
                p.FeatureHighlights,
                p.SortOrder,
                SubscriberCount = p.Subscriptions.Count(s => s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial),
                Modules = p.Modules.Select(m => new { m.ModuleKey, m.IsIncluded }).ToList()
            })
            .ToListAsync();

        return plans.Select(p => new SubscriptionPlanDto
        {
            Id = p.Id,
            Name = p.Name,
            Code = p.Code,
            Description = p.Description,
            Price = p.Price,
            BillingPeriod = p.BillingPeriod,
            BillingPeriodTitle = MultiTenancyMappings.BillingPeriodTitle(p.BillingPeriod),
            MaxPatients = p.MaxPatients,
            MaxEmployees = p.MaxEmployees,
            MaxManagers = p.MaxManagers,
            MaxStorageMb = p.MaxStorageMb,
            TrialDays = p.TrialDays,
            RenewalGraceDays = p.RenewalGraceDays,
            IsCustom = p.IsCustom,
            IsActive = p.IsActive,
            SupportTier = p.SupportTier,
            FeatureHighlights = p.FeatureHighlights,
            SortOrder = p.SortOrder,
            SubscriberCount = p.SubscriberCount,
            Modules = BuildModuleList(p.Modules.ToDictionary(m => m.ModuleKey, m => m.IsIncluded, StringComparer.OrdinalIgnoreCase))
        }).ToList();
    }

    public async Task<IReadOnlyList<SubscriptionPlanDto>> GetActivePlansAsync()
    {
        var plans = await _db.SubscriptionPlans
            .AsNoTracking()
            .Include(p => p.Modules)
            .Where(p => p.IsActive)
            .OrderBy(p => p.SortOrder)
            .ThenBy(p => p.Id)
            .ToListAsync();

        return plans.Select(MapPlan).ToList();
    }

    public async Task<SubscriptionPlanDto?> GetByIdAsync(int id)
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("مدیریت پلن‌های اشتراک فقط برای مدیر ارشد سامانه مجاز است.");
        }

        var plan = await _db.SubscriptionPlans
            .AsNoTracking()
            .Include(p => p.Modules)
            .FirstOrDefaultAsync(p => p.Id == id);

        return plan == null ? null : MapPlan(plan);
    }

    public async Task<SubscriptionPlanDto> CreateAsync(UpsertSubscriptionPlanDto dto, string actorUserId)
    {
        RequireSuperAdmin();

        Validate(dto);

        var code = dto.Code.Trim();
        if (await _db.SubscriptionPlans.AnyAsync(p => p.Code == code))
        {
            throw new InvalidOperationException("پلنی با این کد از قبل وجود دارد.");
        }

        var plan = new SubscriptionPlan
        {
            Name = dto.Name.Trim(),
            Code = code,
            Description = dto.Description,
            Price = dto.Price,
            BillingPeriod = dto.BillingPeriod,
            MaxPatients = dto.MaxPatients,
            MaxEmployees = dto.MaxEmployees,
            MaxManagers = dto.MaxManagers,
            MaxStorageMb = dto.MaxStorageMb,
            TrialDays = dto.TrialDays,
            RenewalGraceDays = dto.RenewalGraceDays,
            IsCustom = dto.IsCustom,
            IsActive = dto.IsActive,
            SupportTier = dto.SupportTier,
            FeatureHighlights = dto.FeatureHighlights,
            SortOrder = dto.SortOrder,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        ApplyModules(plan, dto.IncludedModules);

        _db.SubscriptionPlans.Add(plan);
        await _db.SaveChangesAsync();

        await _audit.LogAsync(null, "Create", "SubscriptionPlan", plan.Id.ToString(),
            $"ایجاد پلن اشتراک «{plan.Name}»", userId: actorUserId);

        return (await GetByIdAsync(plan.Id))!;
    }

    public async Task<SubscriptionPlanDto> UpdateAsync(int id, UpsertSubscriptionPlanDto dto, string actorUserId)
    {
        RequireSuperAdmin();

        Validate(dto);

        var plan = await _db.SubscriptionPlans
            .Include(p => p.Modules)
            .FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("پلن اشتراک یافت نشد.");

        var code = dto.Code.Trim();
        if (await _db.SubscriptionPlans.AnyAsync(p => p.Code == code && p.Id != id))
        {
            throw new InvalidOperationException("پلنی با این کد از قبل وجود دارد.");
        }

        plan.Name = dto.Name.Trim();
        plan.Code = code;
        plan.Description = dto.Description;
        plan.Price = dto.Price;
        plan.BillingPeriod = dto.BillingPeriod;
        plan.MaxPatients = dto.MaxPatients;
        plan.MaxEmployees = dto.MaxEmployees;
        plan.MaxManagers = dto.MaxManagers;
        plan.MaxStorageMb = dto.MaxStorageMb;
        plan.TrialDays = dto.TrialDays;
        plan.RenewalGraceDays = dto.RenewalGraceDays;
        plan.IsCustom = dto.IsCustom;
        plan.IsActive = dto.IsActive;
        plan.SupportTier = dto.SupportTier;
        plan.FeatureHighlights = dto.FeatureHighlights;
        plan.SortOrder = dto.SortOrder;
        plan.UpdatedAt = DateTime.UtcNow;

        _db.SubscriptionPlanModules.RemoveRange(plan.Modules);
        plan.Modules.Clear();
        ApplyModules(plan, dto.IncludedModules);

        await _db.SaveChangesAsync();

        await _audit.LogAsync(null, "Update", "SubscriptionPlan", plan.Id.ToString(),
            $"ویرایش پلن اشتراک «{plan.Name}»", userId: actorUserId);

        return (await GetByIdAsync(plan.Id))!;
    }

    public async Task DeleteAsync(int id, string actorUserId)
    {
        RequireSuperAdmin();

        var plan = await _db.SubscriptionPlans
            .Include(p => p.Modules)
            .FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("پلن اشتراک یافت نشد.");

        var hasSubscriptions = await _db.OrganizationSubscriptions.AnyAsync(s => s.SubscriptionPlanId == id);
        if (hasSubscriptions)
        {
            plan.IsActive = false;
            plan.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            await _audit.LogAsync(null, "Deactivate", "SubscriptionPlan", plan.Id.ToString(),
                $"غیرفعال‌سازی پلن «{plan.Name}» (دارای اشتراک فعال)", userId: actorUserId);
            return;
        }

        _db.SubscriptionPlanModules.RemoveRange(plan.Modules);
        _db.SubscriptionPlans.Remove(plan);
        await _db.SaveChangesAsync();

        await _audit.LogAsync(null, "Delete", "SubscriptionPlan", id.ToString(),
            $"حذف پلن اشتراک «{plan.Name}»", userId: actorUserId);
    }

    private static SubscriptionPlanDto MapPlan(SubscriptionPlan plan)
    {
        var included = plan.Modules.ToDictionary(m => m.ModuleKey, m => m.IsIncluded, StringComparer.OrdinalIgnoreCase);
        return new SubscriptionPlanDto
        {
            Id = plan.Id,
            Name = plan.Name,
            Code = plan.Code,
            Description = plan.Description,
            Price = plan.Price,
            BillingPeriod = plan.BillingPeriod,
            BillingPeriodTitle = MultiTenancyMappings.BillingPeriodTitle(plan.BillingPeriod),
            MaxPatients = plan.MaxPatients,
            MaxEmployees = plan.MaxEmployees,
            MaxManagers = plan.MaxManagers,
            MaxStorageMb = plan.MaxStorageMb,
            TrialDays = plan.TrialDays,
            RenewalGraceDays = plan.RenewalGraceDays,
            IsCustom = plan.IsCustom,
            IsActive = plan.IsActive,
            SupportTier = plan.SupportTier,
            FeatureHighlights = plan.FeatureHighlights,
            SortOrder = plan.SortOrder,
            Modules = BuildModuleList(included)
        };
    }

    /// <summary>کاتالوگ ماژول‌های ممکن (آیتم‌های سایدبار) بدون هیچ ماژول انتخاب‌شده.</summary>
    public IReadOnlyList<SubscriptionPlanModuleDto> GetModuleCatalog() =>
        BuildModuleList(new Dictionary<string, bool>(StringComparer.OrdinalIgnoreCase));

    private static List<SubscriptionPlanModuleDto> BuildModuleList(IReadOnlyDictionary<string, bool> included) =>
        SidebarItems.All
            .OrderBy(m => m.SortOrder)
            .Select(m => new SubscriptionPlanModuleDto
            {
                ModuleKey = m.Key,
                DisplayName = m.DisplayName,
                IsIncluded = included.TryGetValue(m.Key, out var value) && value
            })
            .ToList();

    private static void ApplyModules(SubscriptionPlan plan, List<string>? includedModules)
    {
        var requested = includedModules == null
            ? new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            : new HashSet<string>(includedModules.Where(x => !string.IsNullOrWhiteSpace(x)), StringComparer.OrdinalIgnoreCase);

        foreach (var module in SidebarItems.All)
        {
            if (!requested.Contains(module.Key))
            {
                continue;
            }

            plan.Modules.Add(new SubscriptionPlanModule
            {
                ModuleKey = module.Key,
                IsIncluded = true,
                CreatedAt = DateTime.UtcNow
            });
        }
    }

    private static void Validate(UpsertSubscriptionPlanDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
        {
            throw new InvalidOperationException("نام پلن الزامی است.");
        }

        if (string.IsNullOrWhiteSpace(dto.Code))
        {
            throw new InvalidOperationException("کد پلن الزامی است.");
        }

        if (dto.Price < 0)
        {
            throw new InvalidOperationException("قیمت پلن نمی‌تواند منفی باشد.");
        }
    }

    private void RequireSuperAdmin()
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("مدیریت پلن‌های اشتراک فقط برای مدیر ارشد سامانه مجاز است.");
        }
    }
}
