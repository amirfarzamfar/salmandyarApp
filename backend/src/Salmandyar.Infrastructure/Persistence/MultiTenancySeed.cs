using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;

namespace Salmandyar.Infrastructure.Persistence;

/// <summary>
/// Seed اولیه پلتفرم چندسازمانی:
/// ۱) پلن‌های اشتراک پیش‌فرض، ۲) سازمان پیش‌فرض «سالمندیار» برای مالکیت داده‌های موجود،
/// ۳) مهاجرت اصولی داده‌های قدیمی (پرسنل/بیماران) به سازمان پیش‌فرض.
/// کاملاً Idempotent است و اجرای دوباره رکورد تکراری نمی‌سازد.
/// </summary>
public static class MultiTenancySeed
{
    public const string DefaultOrganizationSlug = "salmandyar";
    public const string DefaultOrganizationName = "سالمندیار";
    private const string LegacyPlanCode = "legacy-default";

    /// <summary>اجرای کامل Seed چندسازمانی.</summary>
    public static async Task SeedAsync(ApplicationDbContext context, UserManager<User> userManager)
    {
        await SeedSubscriptionPlansAsync(context);

        var organization = await SeedDefaultOrganizationAsync(context, userManager);
        if (organization == null)
        {
            return;
        }

        await EnableAllModulesAsync(context, organization.Id);
        await MigrateLegacyDataAsync(context, organization.Id);
    }

    /// <summary>پلن‌های اشتراک پیش‌فرض پلتفرم. Idempotent بر اساس <c>Code</c>.</summary>
    private static async Task SeedSubscriptionPlansAsync(ApplicationDbContext context)
    {
        var definitions = BuildPlanDefinitions();
        var existingCodes = await context.SubscriptionPlans
            .Select(p => p.Code)
            .ToListAsync();

        var existing = new HashSet<string>(existingCodes, StringComparer.OrdinalIgnoreCase);
        var added = false;

        foreach (var definition in definitions)
        {
            if (existing.Contains(definition.Plan.Code))
            {
                continue;
            }

            definition.Plan.CreatedAt = DateTime.UtcNow;
            definition.Plan.UpdatedAt = DateTime.UtcNow;

            foreach (var moduleKey in definition.Modules)
            {
                definition.Plan.Modules.Add(new SubscriptionPlanModule
                {
                    ModuleKey = moduleKey,
                    IsIncluded = true,
                    CreatedAt = DateTime.UtcNow
                });
            }

            context.SubscriptionPlans.Add(definition.Plan);
            added = true;
        }

        if (added)
        {
            await context.SaveChangesAsync();
        }
    }

    /// <summary>سازمان پیش‌فرض «سالمندیار» با اشتراک فعال و دسترسی کامل به همه ماژول‌ها.</summary>
    private static async Task<Organization?> SeedDefaultOrganizationAsync(ApplicationDbContext context, UserManager<User> userManager)
    {
        var existing = await context.Organizations
            .FirstOrDefaultAsync(o => o.Slug == DefaultOrganizationSlug);

        if (existing != null)
        {
            return existing;
        }

        var legacyPlan = await context.SubscriptionPlans
            .FirstOrDefaultAsync(p => p.Code == LegacyPlanCode);

        if (legacyPlan == null)
        {
            // در صورت نبود پلن میراث، همه ماژول‌ها روی پلن پایه فعال می‌شوند تا تداوم مراقبت حفظ شود.
            legacyPlan = await context.SubscriptionPlans.OrderBy(p => p.SortOrder).FirstOrDefaultAsync();
        }

        var ownerUserId = await ResolveOwnerUserIdAsync(context, userManager);

        var organization = new Organization
        {
            Name = DefaultOrganizationName,
            Slug = DefaultOrganizationSlug,
            Type = OrganizationType.MedicalCenter,
            Status = OrganizationStatus.Active,
            Description = "سازمان پیش‌فرض پلتفرم سالمندیار؛ مالک داده‌های موجود پیش از راه‌اندازی چندسازمانی.",
            IsActive = true,
            OwnerUserId = ownerUserId,
            ApprovedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var provisioner = new OrganizationProvisioner(context);
        await provisioner.ProvisionAsync(
            organization,
            ownerUserId,
            legacyPlan?.Id,
            activateSubscription: legacyPlan != null,
            actorUserId: ownerUserId);

        // اطمینان از فعال بودن اشتراک پیش‌فرض بدون انقضا.
        if (legacyPlan != null)
        {
            var subscription = await context.OrganizationSubscriptions
                .Where(s => s.OrganizationId == organization.Id)
                .OrderByDescending(s => s.Id)
                .FirstOrDefaultAsync();

            if (subscription != null)
            {
                subscription.Status = SubscriptionStatus.Active;
                subscription.StartDate = DateTime.UtcNow;
                subscription.TrialEndDate = null;
                subscription.EndDate = DateTime.UtcNow.AddYears(100);
                subscription.GraceEndDate = subscription.EndDate.Value.AddDays(legacyPlan.RenewalGraceDays);
                subscription.UpdatedAt = DateTime.UtcNow;
                await context.SaveChangesAsync();
            }
        }

        return organization;
    }

    /// <summary>فعال‌سازی صریح همه ماژول‌ها برای سازمان (تداوم کامل امکانات موجود).</summary>
    private static async Task EnableAllModulesAsync(ApplicationDbContext context, int organizationId)
    {
        var existingKeys = await context.OrganizationModuleOverrides
            .Where(x => x.OrganizationId == organizationId)
            .Select(x => x.ModuleKey)
            .ToListAsync();

        var existing = new HashSet<string>(existingKeys, StringComparer.OrdinalIgnoreCase);
        var now = DateTime.UtcNow;
        var added = false;

        foreach (var module in OrganizationModules.All)
        {
            if (existing.Contains(module.Key))
            {
                continue;
            }

            context.OrganizationModuleOverrides.Add(new OrganizationModuleOverride
            {
                OrganizationId = organizationId,
                ModuleKey = module.Key,
                IsEnabled = true,
                IsLocked = false,
                Notes = "فعال‌سازی پیش‌فرض در راه‌اندازی چندسازمانی",
                CreatedAt = now,
                UpdatedAt = now
            });
            added = true;
        }

        if (added)
        {
            await context.SaveChangesAsync();
        }
    }

    /// <summary>
    /// مهاجرت داده‌های موجود به سازمان پیش‌فرض:
    /// پرسنل موجود به عضویت و سابقه همکاری سازمان، و بیماران موجود به ارتباط سازمانی.
    /// </summary>
    private static async Task MigrateLegacyDataAsync(ApplicationDbContext context, int organizationId)
    {
        var now = DateTime.UtcNow;

        // نقش‌های سازمانی برای نگاشت نقش سیستمی به نقش سازمانی.
        var roles = await context.OrganizationRoles
            .Where(r => r.OrganizationId == organizationId)
            .ToListAsync();
        var roleIdByName = roles.ToDictionary(r => r.NormalizedName, r => r.Id, StringComparer.OrdinalIgnoreCase);

        int? RoleId(string templateName) =>
            roleIdByName.TryGetValue(templateName.ToUpperInvariant(), out var id) ? id : null;

        // نقش‌های سیستمی هر کاربر.
        var roleNamesById = await context.Roles.ToDictionaryAsync(r => r.Id, r => r.Name ?? string.Empty);
        var userRolePairs = await context.UserRoles
            .Select(ur => new { ur.UserId, ur.RoleId })
            .ToListAsync();

        var rolesByUser = userRolePairs
            .GroupBy(x => x.UserId)
            .ToDictionary(
                g => g.Key,
                g => g.Select(x => roleNamesById.TryGetValue(x.RoleId, out var name) ? name : string.Empty)
                      .Where(n => !string.IsNullOrWhiteSpace(n))
                      .ToList(),
                StringComparer.Ordinal);

        var existingMemberUserIds = await context.OrganizationMembers
            .Where(m => m.OrganizationId == organizationId)
            .Select(m => m.UserId)
            .ToListAsync();
        var memberUserIds = new HashSet<string>(existingMemberUserIds, StringComparer.Ordinal);

        var existingEmployeeUserIds = await context.EmployeeOrganizations
            .Where(e => e.OrganizationId == organizationId)
            .Select(e => e.UserId)
            .ToListAsync();
        var employeeUserIds = new HashSet<string>(existingEmployeeUserIds, StringComparer.Ordinal);

        var users = await context.Users
            .Select(u => new { u.Id, u.FirstName, u.LastName, u.IsActive })
            .ToListAsync();

        foreach (var user in users)
        {
            rolesByUser.TryGetValue(user.Id, out var identityRoles);
            identityRoles ??= new List<string>();

            if (IsPortalOnlyUser(identityRoles))
            {
                continue;
            }

            var mappedRoleName = MapToOrganizationRole(identityRoles);
            var organizationRoleId = RoleId(mappedRoleName);

            if (!memberUserIds.Contains(user.Id))
            {
                context.OrganizationMembers.Add(new OrganizationMember
                {
                    OrganizationId = organizationId,
                    UserId = user.Id,
                    OrganizationRoleId = organizationRoleId,
                    JobTitle = null,
                    Status = user.IsActive ? OrganizationMemberStatus.Active : OrganizationMemberStatus.Suspended,
                    IsOwner = false,
                    IsDefault = false,
                    JoinedAt = now,
                    UpdatedAt = now
                });
                memberUserIds.Add(user.Id);
            }

            if (!employeeUserIds.Contains(user.Id))
            {
                context.EmployeeOrganizations.Add(new EmployeeOrganization
                {
                    OrganizationId = organizationId,
                    UserId = user.Id,
                    JobTitle = ResolveJobTitle(identityRoles),
                    Status = user.IsActive ? EmployeeCollaborationStatus.Active : EmployeeCollaborationStatus.Suspended,
                    JoinedAt = now,
                    CreatedAt = now,
                    UpdatedAt = now
                });
                employeeUserIds.Add(user.Id);
            }
        }

        if (context.ChangeTracker.HasChanges())
        {
            await context.SaveChangesAsync();
        }

        // ارتباط بیماران موجود با سازمان پیش‌فرض.
        var linkedPatientIds = await context.PatientOrganizations
            .Where(p => p.OrganizationId == organizationId)
            .Select(p => p.CareRecipientId)
            .ToListAsync();
        var linkedPatients = new HashSet<int>(linkedPatientIds);

        var patientIds = await context.CareRecipients
            .Select(c => c.Id)
            .ToListAsync();

        var addedPatientLink = false;
        foreach (var patientId in patientIds)
        {
            if (linkedPatients.Contains(patientId))
            {
                continue;
            }

            context.PatientOrganizations.Add(new PatientOrganization
            {
                OrganizationId = organizationId,
                CareRecipientId = patientId,
                Status = PatientOrganizationStatus.Active,
                IsPrimary = true,
                AccessLevel = PatientRecordAccessLevel.Full,
                LinkedAt = now,
                UpdatedAt = now
            });
            addedPatientLink = true;
        }

        if (addedPatientLink)
        {
            await context.SaveChangesAsync();
        }
    }

    /// <summary>کاربرانی که فقط دسترسی پورتال بیمار/سالمند/خانواده دارند، پرسنل محسوب نمی‌شوند.</summary>
    private static bool IsPortalOnlyUser(IReadOnlyCollection<string> roles)
    {
        if (roles.Count == 0)
        {
            return false;
        }

        var portalRoles = new[]
        {
            Roles.Patient, Roles.Elderly, Roles.PatientFamily
        };

        return roles.All(r => portalRoles.Contains(r, StringComparer.OrdinalIgnoreCase));
    }

    private static string MapToOrganizationRole(IReadOnlyCollection<string> roles)
    {
        var priority = new (string IdentityRole, string OrganizationRole)[]
        {
            (Roles.Admin, OrganizationRoleTemplates.Names.Admin),
            (Roles.Manager, OrganizationRoleTemplates.Names.DepartmentManager),
            (Roles.Supervisor, OrganizationRoleTemplates.Names.Supervisor),
            (Roles.Nurse, OrganizationRoleTemplates.Names.Nurse),
            (Roles.AssistantNurse, OrganizationRoleTemplates.Names.AssistantNurse),
            (Roles.Physiotherapist, OrganizationRoleTemplates.Names.Physiotherapist),
            (Roles.ElderlyCareAssistant, OrganizationRoleTemplates.Names.Caregiver),
            (Roles.Staff, OrganizationRoleTemplates.Names.Caregiver)
        };

        foreach (var (identityRole, organizationRole) in priority)
        {
            if (roles.Contains(identityRole, StringComparer.OrdinalIgnoreCase))
            {
                return organizationRole;
            }
        }

        return OrganizationRoleTemplates.DefaultRoleName;
    }

    private static string? ResolveJobTitle(IReadOnlyCollection<string> roles)
    {
        var titles = new (string IdentityRole, string Title)[]
        {
            (Roles.Admin, "مدیر"),
            (Roles.Manager, "مدیر بخش"),
            (Roles.Supervisor, "سوپروایزر"),
            (Roles.Nurse, "پرستار"),
            (Roles.AssistantNurse, "کمک‌پرستار"),
            (Roles.Physiotherapist, "فیزیوتراپیست"),
            (Roles.ElderlyCareAssistant, "مراقب / سالمندیار"),
            (Roles.Staff, "پرسنل")
        };

        foreach (var (identityRole, title) in titles)
        {
            if (roles.Contains(identityRole, StringComparer.OrdinalIgnoreCase))
            {
                return title;
            }
        }

        return null;
    }

    private static async Task<string?> ResolveOwnerUserIdAsync(ApplicationDbContext context, UserManager<User> userManager)
    {
        var superAdmins = await userManager.GetUsersInRoleAsync(Roles.SuperAdmin);
        var owner = superAdmins.FirstOrDefault();
        if (owner != null)
        {
            return owner.Id;
        }

        return await context.Users
            .OrderBy(u => u.CreatedAt)
            .Select(u => u.Id)
            .FirstOrDefaultAsync();
    }

    private static IReadOnlyList<(SubscriptionPlan Plan, IReadOnlyList<string> Modules)> BuildPlanDefinitions()
    {
        var core = OrganizationModules.CoreKeys;

        List<string> Set(params string[] extra) =>
            core.Concat(extra).Distinct(StringComparer.OrdinalIgnoreCase).ToList();

        var starter = Set(
            OrganizationModules.VitalSigns,
            OrganizationModules.Kardex,
            OrganizationModules.CarePlans,
            OrganizationModules.NursingReports,
            OrganizationModules.Notifications,
            OrganizationModules.ServiceRequests);

        var professional = Set(
            OrganizationModules.MedicalRecords,
            OrganizationModules.Kardex,
            OrganizationModules.MedicationManagement,
            OrganizationModules.VitalSigns,
            OrganizationModules.Laboratory,
            OrganizationModules.CarePlans,
            OrganizationModules.NursingReports,
            OrganizationModules.ShiftManagement,
            OrganizationModules.ServiceRequests,
            OrganizationModules.Notifications,
            OrganizationModules.Analytics,
            OrganizationModules.DocumentManagement,
            OrganizationModules.Assessments,
            OrganizationModules.NursingManagement);

        var enterprise = OrganizationModules.AllKeys.ToList();

        return new List<(SubscriptionPlan, IReadOnlyList<string>)>
        {
            (new SubscriptionPlan
            {
                Name = "پایه",
                Code = "starter",
                Description = "مناسب مراکز کوچک و شروع فعالیت؛ شامل ماژول‌های پایه مراقبت.",
                Price = 1_500_000m,
                BillingPeriod = BillingPeriod.Monthly,
                MaxPatients = 50,
                MaxEmployees = 10,
                MaxManagers = 2,
                MaxStorageMb = 2048,
                TrialDays = 14,
                RenewalGraceDays = 7,
                SupportTier = "پایه",
                FeatureHighlights = "پشتیبانی ایمیلی، برندینگ پایه",
                SortOrder = 10
            }, starter),

            (new SubscriptionPlan
            {
                Name = "حرفه‌ای",
                Code = "professional",
                Description = "مناسب مؤسسات پرستاری و مراکز درمانی با پرسنل و بیماران بیشتر.",
                Price = 4_500_000m,
                BillingPeriod = BillingPeriod.Monthly,
                MaxPatients = 300,
                MaxEmployees = 60,
                MaxManagers = 8,
                MaxStorageMb = 10240,
                TrialDays = 14,
                RenewalGraceDays = 7,
                SupportTier = "حرفه‌ای",
                FeatureHighlights = "پشتیبانی تلفنی، برندینگ اختصاصی، گزارش‌های تحلیلی",
                SortOrder = 20
            }, professional),

            (new SubscriptionPlan
            {
                Name = "سازمانی",
                Code = "enterprise",
                Description = "مناسب بیمارستان‌ها و مجموعه‌های بزرگ؛ دسترسی به تمام ماژول‌ها.",
                Price = 12_000_000m,
                BillingPeriod = BillingPeriod.Monthly,
                MaxPatients = 2000,
                MaxEmployees = 400,
                MaxManagers = 30,
                MaxStorageMb = 51200,
                TrialDays = 30,
                RenewalGraceDays = 14,
                SupportTier = "سازمانی",
                FeatureHighlights = "پشتیبانی اختصاصی، ماژول‌های کامل، ظرفیت بالا",
                SortOrder = 30
            }, enterprise),

            (new SubscriptionPlan
            {
                Name = "پیش‌فرض / میراث",
                Code = LegacyPlanCode,
                Description = "پلن داخلی سازمان پیش‌فرض سالمندیار با دسترسی کامل به همه ماژول‌ها و بدون محدودیت.",
                Price = 0m,
                BillingPeriod = BillingPeriod.Custom,
                MaxPatients = 1_000_000,
                MaxEmployees = 100_000,
                MaxManagers = 10_000,
                MaxStorageMb = 1_048_576,
                TrialDays = 0,
                RenewalGraceDays = 36500,
                IsCustom = true,
                SupportTier = "داخلی",
                FeatureHighlights = "دسترسی کامل سازمانی",
                SortOrder = 100
            }, enterprise)
        };
    }
}
