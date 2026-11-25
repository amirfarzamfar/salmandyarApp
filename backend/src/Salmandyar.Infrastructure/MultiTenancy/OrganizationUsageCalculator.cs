using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>محاسبه مصرف منابع یک سازمان (بیمار، پرسنل، مدیر، فضای ذخیره‌سازی).</summary>
public sealed class OrganizationUsageCalculator
{
    private readonly ApplicationDbContext _db;

    public OrganizationUsageCalculator(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<int> GetPatientCountAsync(int organizationId, CancellationToken cancellationToken = default)
        => await _db.PatientOrganizations
            .AsNoTracking()
            .CountAsync(x => x.OrganizationId == organizationId && x.Status == PatientOrganizationStatus.Active, cancellationToken);

    public async Task<int> GetEmployeeCountAsync(int organizationId, CancellationToken cancellationToken = default)
        => await _db.EmployeeOrganizations
            .AsNoTracking()
            .CountAsync(x => x.OrganizationId == organizationId && x.Status != EmployeeCollaborationStatus.Terminated, cancellationToken);

    public async Task<int> GetManagerCountAsync(int organizationId, CancellationToken cancellationToken = default)
        => await _db.OrganizationMembers
            .AsNoTracking()
            .CountAsync(m => m.OrganizationId == organizationId
                             && m.Status == OrganizationMemberStatus.Active
                             && (m.IsOwner
                                 || (m.OrganizationRole != null
                                     && (m.OrganizationRole.Name == OrganizationRoleTemplates.Names.Owner
                                         || m.OrganizationRole.Name == OrganizationRoleTemplates.Names.Admin))),
                cancellationToken);

    public async Task<long> GetStorageUsedBytesAsync(int organizationId, CancellationToken cancellationToken = default)
        => await _db.OrganizationStorageUsages
            .AsNoTracking()
            .Where(x => x.OrganizationId == organizationId)
            .SumAsync(x => (long?)x.UsedBytes, cancellationToken) ?? 0L;

    public async Task<(int Patients, int MaxPatients, int Employees, int MaxEmployees, int Managers, int MaxManagers, long StorageBytes, int MaxStorageMb)>
        GetLimitsAsync(int organizationId, CancellationToken cancellationToken = default)
    {
        var subscription = await _db.OrganizationSubscriptions
            .AsNoTracking()
            .Where(s => s.OrganizationId == organizationId)
            .OrderByDescending(s => s.Id)
            .Select(s => new
            {
                s.SubscriptionPlan.MaxPatients,
                s.SubscriptionPlan.MaxEmployees,
                s.SubscriptionPlan.MaxManagers,
                s.SubscriptionPlan.MaxStorageMb,
                s.ExtraPatientCapacity,
                s.ExtraEmployeeCapacity,
                s.Status,
                s.EndDate,
                s.GraceEndDate
            })
            .FirstOrDefaultAsync(cancellationToken);

        var patients = await GetPatientCountAsync(organizationId, cancellationToken);
        var employees = await GetEmployeeCountAsync(organizationId, cancellationToken);
        var managers = await GetManagerCountAsync(organizationId, cancellationToken);
        var storage = await GetStorageUsedBytesAsync(organizationId, cancellationToken);

        if (subscription == null)
        {
            return (patients, 0, employees, 0, managers, 0, storage, 0);
        }

        var now = DateTime.UtcNow;
        var isUsable = subscription.Status is SubscriptionStatus.Active or SubscriptionStatus.Trial
                       || (subscription.Status == SubscriptionStatus.Expired
                           && subscription.GraceEndDate.HasValue
                           && subscription.GraceEndDate.Value >= now);

        var maxPatients = isUsable ? subscription.MaxPatients + subscription.ExtraPatientCapacity : 0;
        var maxEmployees = isUsable ? subscription.MaxEmployees + subscription.ExtraEmployeeCapacity : 0;

        return (patients, maxPatients, employees, maxEmployees, managers,
            isUsable ? subscription.MaxManagers : 0, storage, isUsable ? subscription.MaxStorageMb : 0);
    }

    public async Task<(int Current, int Limit)> GetMetricAsync(int organizationId, string metricKey, CancellationToken cancellationToken = default)
    {
        var limits = await GetLimitsAsync(organizationId, cancellationToken);
        return metricKey.ToLowerInvariant() switch
        {
            "patients" => (limits.Patients, limits.MaxPatients),
            "employees" => (limits.Employees, limits.MaxEmployees),
            "managers" => (limits.Managers, limits.MaxManagers),
            _ => (0, 0)
        };
    }
}
