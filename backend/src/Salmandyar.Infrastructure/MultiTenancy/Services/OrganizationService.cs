using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>مدیریت سازمان‌ها (Tenant) توسط Super Admin.</summary>
public sealed class OrganizationService : IOrganizationService
{
    private readonly ApplicationDbContext _db;
    private readonly IOrganizationProvisioner _provisioner;
    private readonly IOrganizationAuditService _audit;
    private readonly IOrganizationAccessGuard _guard;
    private readonly ITenantContext _tenant;
    private readonly OrganizationUsageCalculator _usageCalculator;

    public OrganizationService(
        ApplicationDbContext db,
        IOrganizationProvisioner provisioner,
        IOrganizationAuditService audit,
        IOrganizationAccessGuard guard,
        ITenantContext tenant,
        OrganizationUsageCalculator usageCalculator)
    {
        _db = db;
        _provisioner = provisioner;
        _audit = audit;
        _guard = guard;
        _tenant = tenant;
        _usageCalculator = usageCalculator;
    }

    public async Task<PagedResponse<OrganizationListItemDto>> GetPagedAsync(OrganizationQueryFilter filter)
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("فقط مدیر ارشد سامانه به فهرست کامل سازمان‌ها دسترسی دارد.");
        }

        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = filter.PageSize is < 1 or > 200 ? 20 : filter.PageSize;

        var query = _db.Organizations.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(filter.Name))
        {
            var name = filter.Name.Trim();
            query = query.Where(o => EF.Functions.ILike(o.Name, $"%{name}%") || EF.Functions.ILike(o.Slug, $"%{name}%"));
        }

        if (filter.Type.HasValue)
        {
            query = query.Where(o => o.Type == filter.Type.Value);
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(o => o.Status == filter.Status.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.City))
        {
            var city = filter.City.Trim();
            query = query.Where(o => o.City != null && EF.Functions.ILike(o.City, $"%{city}%"));
        }

        if (filter.SubscriptionPlanId.HasValue)
        {
            query = query.Where(o => o.Subscriptions.Any(s => s.SubscriptionPlanId == filter.SubscriptionPlanId.Value));
        }

        if (filter.CreatedFrom.HasValue)
        {
            query = query.Where(o => o.CreatedAt >= filter.CreatedFrom.Value);
        }

        if (filter.CreatedTo.HasValue)
        {
            query = query.Where(o => o.CreatedAt <= filter.CreatedTo.Value);
        }

        if (filter.SubscriptionExpiringSoon == true)
        {
            var threshold = DateTime.UtcNow.AddDays(30);
            query = query.Where(o => o.Subscriptions.Any(s => s.EndDate != null && s.EndDate <= threshold && s.EndDate >= DateTime.UtcNow));
        }

        var totalCount = await query.CountAsync();

        query = (filter.SortBy?.ToLowerInvariant()) switch
        {
            "name" => filter.SortDescending ? query.OrderByDescending(o => o.Name) : query.OrderBy(o => o.Name),
            "createdat" => filter.SortDescending ? query.OrderByDescending(o => o.CreatedAt) : query.OrderBy(o => o.CreatedAt),
            "status" => filter.SortDescending ? query.OrderByDescending(o => o.Status) : query.OrderBy(o => o.Status),
            _ => query.OrderByDescending(o => o.CreatedAt)
        };

        var rows = await query
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(o => new
            {
                o.Id,
                o.Name,
                o.Slug,
                o.Type,
                o.Status,
                o.City,
                o.Province,
                o.ContactEmail,
                o.ContactPhone,
                o.IsActive,
                o.CreatedAt,
                o.OwnerUserId,
                OwnerName = o.OwnerUser != null ? (o.OwnerUser.FirstName + " " + o.OwnerUser.LastName) : null,
                Branding = o.Branding,
                LatestSubscription = o.Subscriptions
                    .OrderByDescending(s => s.Id)
                    .Select(s => new
                    {
                        s.Status,
                        s.EndDate,
                        PlanName = s.SubscriptionPlan.Name,
                        s.SubscriptionPlanId
                    })
                    .FirstOrDefault(),
                PatientCount = o.PatientLinks.Count(p => p.Status == PatientOrganizationStatus.Active),
                EmployeeCount = o.EmployeeLinks.Count(e => e.Status != EmployeeCollaborationStatus.Terminated)
            })
            .ToListAsync();

        var items = rows.Select(o => new OrganizationListItemDto
        {
            Id = o.Id,
            Name = o.Name,
            Slug = o.Slug,
            Type = o.Type,
            TypeTitle = MultiTenancyMappings.TypeTitle(o.Type),
            Status = o.Status,
            StatusTitle = MultiTenancyMappings.StatusTitle(o.Status),
            City = o.City,
            Province = o.Province,
            ContactEmail = o.ContactEmail,
            ContactPhone = o.ContactPhone,
            IsActive = o.IsActive,
            CreatedAt = o.CreatedAt,
            OwnerUserId = o.OwnerUserId,
            OwnerName = string.IsNullOrWhiteSpace(o.OwnerName) ? null : o.OwnerName!.Trim(),
            LogoUrl = o.Branding != null ? o.Branding.LogoUrl : null,
            PrimaryColor = o.Branding != null ? o.Branding.PrimaryColor : null,
            SubscriptionPlanName = o.LatestSubscription?.PlanName,
            SubscriptionPlanId = o.LatestSubscription?.SubscriptionPlanId,
            SubscriptionStatus = o.LatestSubscription?.Status,
            SubscriptionEndDate = o.LatestSubscription?.EndDate,
            PatientCount = o.PatientCount,
            EmployeeCount = o.EmployeeCount
        }).ToList();

        return new PagedResponse<OrganizationListItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<OrganizationDetailDto?> GetByIdAsync(int id)
    {
        await _guard.EnsureAccessAsync(id);

        var org = await _db.Organizations
            .AsNoTracking()
            .Include(o => o.Settings)
            .Include(o => o.Branding)
            .Include(o => o.OwnerUser)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (org == null)
        {
            return null;
        }

        var limits = await _usageCalculator.GetLimitsAsync(id);
        var subscription = await BuildSubscriptionSummaryAsync(id);
        var memberCount = await _db.OrganizationMembers
            .AsNoTracking()
            .CountAsync(m => m.OrganizationId == id && m.Status != OrganizationMemberStatus.Removed);

        var dto = new OrganizationDetailDto
        {
            Id = org.Id,
            Name = org.Name,
            Slug = org.Slug,
            Type = org.Type,
            TypeTitle = MultiTenancyMappings.TypeTitle(org.Type),
            Status = org.Status,
            StatusTitle = MultiTenancyMappings.StatusTitle(org.Status),
            City = org.City,
            Province = org.Province,
            Address = org.Address,
            ContactEmail = org.ContactEmail,
            ContactPhone = org.ContactPhone,
            Description = org.Description,
            RegistrationNumber = org.RegistrationNumber,
            OwnerUserId = org.OwnerUserId,
            Owner = org.OwnerUser == null ? null : new OrganizationOwnerDto
            {
                UserId = org.OwnerUser.Id,
                FullName = $"{org.OwnerUser.FirstName} {org.OwnerUser.LastName}".Trim(),
                Email = org.OwnerUser.Email,
                PhoneNumber = org.OwnerUser.PhoneNumber
            },
            IsActive = org.IsActive,
            CreatedAt = org.CreatedAt,
            UpdatedAt = org.UpdatedAt,
            ApprovedAt = org.ApprovedAt,
            SuspendedAt = org.SuspendedAt,
            SuspensionReason = org.SuspensionReason,
            RejectedAt = org.RejectedAt,
            RejectionReason = org.RejectionReason,
            Branding = MapBranding(org.Branding, org),
            Settings = MapSettings(org.Settings),
            Subscription = subscription,
            Usage = new OrganizationUsageSummaryDto
            {
                PatientCount = limits.Patients,
                MaxPatients = limits.MaxPatients,
                EmployeeCount = limits.Employees,
                MaxEmployees = limits.MaxEmployees,
                ManagerCount = limits.Managers,
                MaxManagers = limits.MaxManagers,
                StorageUsedBytes = limits.StorageBytes,
                MaxStorageMb = limits.MaxStorageMb
            },
            MemberCount = memberCount,
            PatientCount = limits.Patients,
            EmployeeCount = limits.Employees
        };

        return dto;
    }

    public async Task<IReadOnlyList<OrganizationLookupDto>> GetLookupAsync()
    {
        var orgs = await _db.Organizations
            .AsNoTracking()
            .OrderBy(o => o.Name)
            .Select(o => new { o.Id, o.Name, o.Slug, o.Type })
            .ToListAsync();

        return orgs.Select(o => new OrganizationLookupDto
        {
            Id = o.Id,
            Name = o.Name,
            Slug = o.Slug,
            Type = o.Type,
            TypeTitle = MultiTenancyMappings.TypeTitle(o.Type)
        }).ToList();
    }

    public async Task<OrganizationDetailDto> CreateAsync(CreateOrganizationDto dto, string actorUserId)
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("ایجاد سازمان فقط توسط مدیر ارشد سامانه مجاز است.");
        }

        var name = (dto.Name ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new InvalidOperationException("نام سازمان الزامی است.");
        }

        var ownerUserId = string.IsNullOrWhiteSpace(dto.OwnerUserId) ? actorUserId : dto.OwnerUserId;

        var organization = new Organization
        {
            Name = name,
            Slug = dto.Slug ?? string.Empty,
            Type = dto.Type,
            Status = dto.ActivateImmediately ? OrganizationStatus.Active : OrganizationStatus.PendingApproval,
            City = dto.City,
            Province = dto.Province,
            Address = dto.Address,
            ContactEmail = dto.ContactEmail,
            ContactPhone = dto.ContactPhone,
            Description = dto.Description,
            RegistrationNumber = dto.RegistrationNumber,
            IsActive = true
        };

        await _provisioner.ProvisionAsync(organization, ownerUserId, dto.SubscriptionPlanId, dto.ActivateImmediately, actorUserId);

        await _audit.LogAsync(organization.Id, "Create", "Organization", organization.Id.ToString(),
            $"ایجاد سازمان «{organization.Name}»", userId: actorUserId);

        return (await GetByIdAsync(organization.Id))!;
    }

    public async Task<OrganizationDetailDto> UpdateAsync(int id, UpdateOrganizationDto dto, string actorUserId)
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("ویرایش سازمان فقط توسط مدیر ارشد سامانه مجاز است.");
        }

        var org = await _db.Organizations.FirstOrDefaultAsync(o => o.Id == id)
                  ?? throw new KeyNotFoundException("سازمان یافت نشد.");

        var name = (dto.Name ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new InvalidOperationException("نام سازمان الزامی است.");
        }

        org.Name = name;
        org.Type = dto.Type;
        org.City = dto.City;
        org.Province = dto.Province;
        org.Address = dto.Address;
        org.ContactEmail = dto.ContactEmail;
        org.ContactPhone = dto.ContactPhone;
        org.Description = dto.Description;
        org.RegistrationNumber = dto.RegistrationNumber;
        org.IsActive = dto.IsActive;
        org.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();

        await _audit.LogAsync(id, "Update", "Organization", id.ToString(), $"ویرایش اطلاعات سازمان «{org.Name}»", userId: actorUserId);

        return (await GetByIdAsync(id))!;
    }

    public async Task<OrganizationDetailDto> ApproveAsync(int id, string actorUserId)
    {
        var org = await RequireOrganizationAsync(id, requireSuperAdmin: true);

        org.Status = OrganizationStatus.Active;
        org.IsActive = true;
        org.ApprovedAt ??= DateTime.UtcNow;
        org.ApprovedByUserId = actorUserId;
        org.RejectedAt = null;
        org.RejectionReason = null;
        org.SuspendedAt = null;
        org.SuspensionReason = null;
        org.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await _audit.LogAsync(id, "Approve", "Organization", id.ToString(), $"تأیید سازمان «{org.Name}»", userId: actorUserId);

        return (await GetByIdAsync(id))!;
    }

    public async Task<OrganizationDetailDto> RejectAsync(int id, string reason, string actorUserId)
    {
        var org = await RequireOrganizationAsync(id, requireSuperAdmin: true);

        org.Status = OrganizationStatus.Rejected;
        org.RejectedAt = DateTime.UtcNow;
        org.RejectionReason = reason;
        org.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await _audit.LogAsync(id, "Reject", "Organization", id.ToString(), $"رد سازمان «{org.Name}» — {reason}", userId: actorUserId);

        return (await GetByIdAsync(id))!;
    }

    public async Task<OrganizationDetailDto> SuspendAsync(int id, string reason, string actorUserId)
    {
        var org = await RequireOrganizationAsync(id, requireSuperAdmin: true);

        org.Status = OrganizationStatus.Suspended;
        org.SuspendedAt = DateTime.UtcNow;
        org.SuspensionReason = reason;
        org.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await _audit.LogAsync(id, "Suspend", "Organization", id.ToString(), $"تعلیق سازمان «{org.Name}» — {reason}", userId: actorUserId);

        return (await GetByIdAsync(id))!;
    }

    public async Task<OrganizationDetailDto> ActivateAsync(int id, string actorUserId)
    {
        var org = await RequireOrganizationAsync(id, requireSuperAdmin: true);

        org.Status = OrganizationStatus.Active;
        org.IsActive = true;
        org.SuspendedAt = null;
        org.SuspensionReason = null;
        org.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await _audit.LogAsync(id, "Activate", "Organization", id.ToString(), $"فعال‌سازی سازمان «{org.Name}»", userId: actorUserId);

        return (await GetByIdAsync(id))!;
    }

    public async Task<string> DeleteAsync(int id, string actorUserId)
    {
        var org = await RequireOrganizationAsync(id, requireSuperAdmin: true);

        // سوابق مالی (پرداخت/تراکنش) با محدودیت Restrict به سازمان متصل‌اند؛ در صورت وجود،
        // برای حفظ سوابق مالی، سازمان بایگانی (غیرفعال) می‌شود نه حذف فیزیکی.
        var hasFinancialHistory = await _db.SubscriptionPayments.AnyAsync(p => p.OrganizationId == id)
            || await _db.OrganizationTransactions.AnyAsync(t => t.OrganizationId == id);

        if (hasFinancialHistory)
        {
            org.Status = OrganizationStatus.Inactive;
            org.IsActive = false;
            org.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            await _audit.LogAsync(id, "Archive", "Organization", id.ToString(),
                $"بایگانی سازمان «{org.Name}» به‌دلیل وجود سوابق مالی؛ مدیریت سازمان غیرفعال شد و بیماران و پرسنل حفظ شدند.",
                userId: actorUserId);

            return "سازمان به‌دلیل وجود سوابق مالی بایگانی (غیرفعال) شد. بیماران و پرسنل آن حفظ شدند.";
        }

        var name = org.Name;

        // حذف کامل سازمان به‌همراه مدیریت آن (اعضا/نقش‌ها/دعوت‌ها/پیوندها/اشتراک/درخواست‌ها/کمیسیون/مصرف/بایگانی‌نما).
        // پرونده بیمار (CareRecipient) و کاربران پرسنل (User) حفظ می‌شوند و فقط پیوند آنان با سازمان حذف می‌گردد.
        _db.Organizations.Remove(org);
        await _db.SaveChangesAsync();

        await _audit.LogAsync(null, "Delete", "Organization", id.ToString(),
            $"حذف سازمان «{name}»؛ بیماران و پرسنل آن حفظ شدند.", userId: actorUserId);

        return "سازمان حذف شد. بیماران و پرسنل آن حفظ شدند.";
    }

    public async Task<OrganizationPerformanceDto> GetPerformanceAsync(int id)
    {
        await _guard.EnsureAccessAsync(id);

        var patientLinkIds = _db.PatientOrganizations
            .Where(p => p.OrganizationId == id)
            .Select(p => p.CareRecipientId);

        var activePatientCount = await _db.PatientOrganizations
            .CountAsync(p => p.OrganizationId == id && p.Status == PatientOrganizationStatus.Active);

        var employeeCount = await _db.EmployeeOrganizations
            .CountAsync(e => e.OrganizationId == id && e.Status != EmployeeCollaborationStatus.Terminated);

        var memberCount = await _db.OrganizationMembers
            .CountAsync(m => m.OrganizationId == id && m.Status != OrganizationMemberStatus.Removed);

        var nursingReportCount = await _db.NursingReports
            .CountAsync(r => patientLinkIds.Contains(r.CareRecipientId));

        var serviceRequestCount = await _db.CareServices
            .CountAsync(s => patientLinkIds.Contains(s.CareRecipientId));

        var vitalSignCount = await _db.VitalSigns
            .CountAsync(v => patientLinkIds.Contains(v.CareRecipientId));

        var lastAudit = await _db.OrganizationAuditLogs
            .Where(a => a.OrganizationId == id)
            .OrderByDescending(a => a.OccurredAt)
            .Select(a => (DateTime?)a.OccurredAt)
            .FirstOrDefaultAsync();

        var patientCount = await _db.PatientOrganizations
            .CountAsync(p => p.OrganizationId == id);

        return new OrganizationPerformanceDto
        {
            OrganizationId = id,
            PatientCount = patientCount,
            ActivePatientCount = activePatientCount,
            EmployeeCount = employeeCount,
            MemberCount = memberCount,
            NursingReportCount = nursingReportCount,
            ServiceRequestCount = serviceRequestCount,
            VitalSignCount = vitalSignCount,
            LastActivityAt = lastAudit
        };
    }

    public async Task<OrganizationBrandingDto> GetBrandingAsync(int organizationId)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var org = await _db.Organizations
            .AsNoTracking()
            .Include(o => o.Branding)
            .FirstOrDefaultAsync(o => o.Id == organizationId)
            ?? throw new KeyNotFoundException("سازمان یافت نشد.");

        var branding = org.Branding;
        return new OrganizationBrandingDto
        {
            DisplayName = branding?.DisplayName ?? org.Name,
            LogoUrl = branding?.LogoUrl,
            FaviconUrl = branding?.FaviconUrl,
            LoginBackgroundUrl = branding?.LoginBackgroundUrl,
            PrimaryColor = branding?.PrimaryColor ?? "#0f766e",
            SecondaryColor = branding?.SecondaryColor ?? "#0ea5e9",
            AccentColor = branding?.AccentColor ?? "#14b8a6",
            SupportPhone = branding?.SupportPhone,
            SupportEmail = branding?.SupportEmail,
            WebsiteUrl = branding?.WebsiteUrl
        };
    }

    public async Task<OrganizationBrandingDto> UpdateBrandingAsync(int organizationId, OrganizationBrandingDto dto, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);

        var branding = await _db.OrganizationBrandings.FirstOrDefaultAsync(b => b.OrganizationId == organizationId);
        if (branding == null)
        {
            branding = new OrganizationBranding { OrganizationId = organizationId };
            _db.OrganizationBrandings.Add(branding);
        }

        branding.DisplayName = dto.DisplayName;
        branding.LogoUrl = dto.LogoUrl;
        branding.FaviconUrl = dto.FaviconUrl;
        branding.LoginBackgroundUrl = dto.LoginBackgroundUrl;
        branding.PrimaryColor = NormalizeColor(dto.PrimaryColor, "#0f766e");
        branding.SecondaryColor = NormalizeColor(dto.SecondaryColor, "#0ea5e9");
        branding.AccentColor = NormalizeColor(dto.AccentColor, "#14b8a6");
        branding.SupportPhone = dto.SupportPhone;
        branding.SupportEmail = dto.SupportEmail;
        branding.WebsiteUrl = dto.WebsiteUrl;
        branding.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await _audit.LogAsync(organizationId, "Update", "OrganizationBranding", organizationId.ToString(),
            "به‌روزرسانی برندینگ سازمان", userId: actorUserId);

        return await GetBrandingAsync(organizationId);
    }

    public async Task<OrganizationSettingsDto> UpdateSettingsAsync(int organizationId, OrganizationSettingsDto dto, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);

        var settings = await _db.OrganizationSettings.FirstOrDefaultAsync(s => s.OrganizationId == organizationId);
        if (settings == null)
        {
            settings = new OrganizationSettings { OrganizationId = organizationId };
            _db.OrganizationSettings.Add(settings);
        }

        settings.DefaultCulture = string.IsNullOrWhiteSpace(dto.DefaultCulture) ? "fa-IR" : dto.DefaultCulture;
        settings.TimeZone = string.IsNullOrWhiteSpace(dto.TimeZone) ? "Asia/Tehran" : dto.TimeZone;
        settings.AllowPublicRegistration = dto.AllowPublicRegistration;
        settings.AutoApprovePatients = dto.AutoApprovePatients;
        settings.EnforceTwoFactorForAdmins = dto.EnforceTwoFactorForAdmins;
        settings.DefaultAppointmentDurationMinutes = dto.DefaultAppointmentDurationMinutes;
        settings.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await _audit.LogAsync(organizationId, "Update", "OrganizationSettings", organizationId.ToString(),
            "به‌روزرسانی تنظیمات سازمان", userId: actorUserId);

        return MapSettings(settings);
    }

    public async Task<SuperAdminDashboardDto> GetSuperAdminDashboardAsync()
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("داشبورد مدیریتی فقط برای مدیر ارشد سامانه قابل مشاهده است.");
        }

        var now = DateTime.UtcNow;
        var from30 = now.AddDays(-30);

        var dto = new SuperAdminDashboardDto
        {
            TotalOrganizations = await _db.Organizations.CountAsync(),
            ActiveOrganizations = await _db.Organizations.CountAsync(o => o.Status == OrganizationStatus.Active),
            PendingOrganizations = await _db.Organizations.CountAsync(o => o.Status == OrganizationStatus.PendingApproval),
            SuspendedOrganizations = await _db.Organizations.CountAsync(o => o.Status == OrganizationStatus.Suspended),
            ActiveSubscriptions = await _db.OrganizationSubscriptions.CountAsync(s => s.Status == SubscriptionStatus.Active),
            TrialSubscriptions = await _db.OrganizationSubscriptions.CountAsync(s => s.Status == SubscriptionStatus.Trial),
            ExpiredSubscriptions = await _db.OrganizationSubscriptions.CountAsync(s => s.Status == SubscriptionStatus.Expired || s.Status == SubscriptionStatus.Cancelled),
            TotalPatients = await _db.PatientOrganizations.Select(p => p.CareRecipientId).Distinct().CountAsync(),
            TotalEmployees = await _db.EmployeeOrganizations.Select(e => e.UserId).Distinct().CountAsync(),
            ActiveUsers = await _db.Users.CountAsync(u => u.IsActive),
            NewOrganizationsLast30Days = await _db.Organizations.CountAsync(o => o.CreatedAt >= from30)
        };

        dto.SubscriptionRevenue = await _db.OrganizationTransactions
            .Where(t => t.Type == OrganizationTransactionType.SubscriptionPayment && t.Direction == TransactionDirection.Credit)
            .SumAsync(t => (decimal?)t.Amount) ?? 0m;

        dto.CommissionRevenue = await _db.OrganizationTransactions
            .Where(t => t.Type == OrganizationTransactionType.CommissionCharge && t.Direction == TransactionDirection.Credit)
            .SumAsync(t => (decimal?)t.Amount) ?? 0m;

        dto.OutstandingDebt = await _db.OrganizationCommissions
            .Where(c => c.AccruedAmount > c.SettledAmount)
            .SumAsync(c => (decimal?)(c.AccruedAmount - c.SettledAmount)) ?? 0m;

        // روند رشد ۶ ماه گذشته
        var growthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-5);
        var growthRows = await _db.Organizations
            .Where(o => o.CreatedAt >= growthStart)
            .Select(o => o.CreatedAt)
            .ToListAsync();

        for (var i = 0; i < 6; i++)
        {
            var monthStart = growthStart.AddMonths(i);
            var monthEnd = monthStart.AddMonths(1);
            dto.Growth.Add(new OrganizationGrowthPointDto
            {
                Period = monthStart.ToString("yyyy-MM"),
                Count = growthRows.Count(d => d >= monthStart && d < monthEnd)
            });
        }

        dto.TypeBreakdown = await _db.Organizations
            .GroupBy(o => o.Type)
            .Select(g => new OrganizationTypeBreakdownDto
            {
                Type = g.Key,
                Count = g.Count()
            })
            .ToListAsync();

        foreach (var item in dto.TypeBreakdown)
        {
            item.TypeTitle = MultiTenancyMappings.TypeTitle(item.Type);
        }

        return dto;
    }

    private async Task<Organization> RequireOrganizationAsync(int id, bool requireSuperAdmin)
    {
        if (requireSuperAdmin && !_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("این عملیات فقط توسط مدیر ارشد سامانه مجاز است.");
        }

        var org = await _db.Organizations.FirstOrDefaultAsync(o => o.Id == id)
                  ?? throw new KeyNotFoundException("سازمان یافت نشد.");
        return org;
    }

    private async Task<OrganizationSubscriptionSummaryDto?> BuildSubscriptionSummaryAsync(int organizationId)
    {
        var subscription = await _db.OrganizationSubscriptions
            .AsNoTracking()
            .Include(s => s.SubscriptionPlan)
            .Where(s => s.OrganizationId == organizationId)
            .OrderByDescending(s => s.Id)
            .FirstOrDefaultAsync();

        if (subscription == null)
        {
            return null;
        }

        var now = DateTime.UtcNow;
        var price = subscription.PriceOverride ?? subscription.SubscriptionPlan.Price;
        var effectivePrice = price - (price * subscription.DiscountPercent / 100m);
        var inGrace = subscription.Status == SubscriptionStatus.Expired
                      && subscription.GraceEndDate.HasValue
                      && subscription.GraceEndDate.Value >= now;
        var daysRemaining = subscription.EndDate.HasValue
            ? (int)Math.Ceiling((subscription.EndDate.Value - now).TotalDays)
            : 0;

        return new OrganizationSubscriptionSummaryDto
        {
            Id = subscription.Id,
            SubscriptionPlanId = subscription.SubscriptionPlanId,
            PlanName = subscription.SubscriptionPlan?.Name,
            Status = subscription.Status,
            StatusTitle = MultiTenancyMappings.SubscriptionStatusTitle(subscription.Status),
            StartDate = subscription.StartDate,
            EndDate = subscription.EndDate,
            TrialEndDate = subscription.TrialEndDate,
            GraceEndDate = subscription.GraceEndDate,
            AutoRenew = subscription.AutoRenew,
            DiscountPercent = subscription.DiscountPercent,
            CouponCode = subscription.CouponCode,
            PriceOverride = subscription.PriceOverride,
            EffectivePrice = effectivePrice,
            ExtraPatientCapacity = subscription.ExtraPatientCapacity,
            ExtraEmployeeCapacity = subscription.ExtraEmployeeCapacity,
            DaysRemaining = daysRemaining,
            IsExpired = subscription.EndDate.HasValue && subscription.EndDate.Value < now,
            InGracePeriod = inGrace
        };
    }

    private static OrganizationBrandingDto MapBranding(OrganizationBranding? branding, Organization org) => new()
    {
        DisplayName = branding?.DisplayName ?? org.Name,
        LogoUrl = branding?.LogoUrl,
        FaviconUrl = branding?.FaviconUrl,
        LoginBackgroundUrl = branding?.LoginBackgroundUrl,
        PrimaryColor = branding?.PrimaryColor ?? "#0f766e",
        SecondaryColor = branding?.SecondaryColor ?? "#0ea5e9",
        AccentColor = branding?.AccentColor ?? "#14b8a6",
        SupportPhone = branding?.SupportPhone,
        SupportEmail = branding?.SupportEmail,
        WebsiteUrl = branding?.WebsiteUrl
    };

    private static OrganizationSettingsDto MapSettings(OrganizationSettings? settings) => new()
    {
        DefaultCulture = settings?.DefaultCulture ?? "fa-IR",
        TimeZone = settings?.TimeZone ?? "Asia/Tehran",
        AllowPublicRegistration = settings?.AllowPublicRegistration ?? true,
        AutoApprovePatients = settings?.AutoApprovePatients ?? true,
        EnforceTwoFactorForAdmins = settings?.EnforceTwoFactorForAdmins ?? false,
        DefaultAppointmentDurationMinutes = settings?.DefaultAppointmentDurationMinutes ?? 30
    };

    private static string NormalizeColor(string? value, string fallback)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return fallback;
        }

        var trimmed = value.Trim();
        return trimmed.StartsWith('#') && (trimmed.Length == 4 || trimmed.Length == 7) ? trimmed : fallback;
    }
}
