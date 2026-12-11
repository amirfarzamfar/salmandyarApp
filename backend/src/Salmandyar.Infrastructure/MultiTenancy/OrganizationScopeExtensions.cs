using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>
/// هلپر مشترک ایزوله‌سازی داده سازمانی.
/// Super Admin (خارج از حالت ورود مدیریتی) دسترسی سراسری دارد؛ سایر کاربران تنها داده‌های سازمان جاری خود را می‌بینند.
/// موجودیت‌های کسب‌وکاری OrganizationId مستقیم ندارند؛ محدودسازی از طریق بیماران سازمان
/// (PatientOrganizations) یا اعضای/پرسنل سازمان (OrganizationMembers/EmployeeOrganizations) انجام می‌شود.
/// </summary>
public static class OrganizationScopeExtensions
{
    /// <summary>دسترسی سراسری به داده‌ها (Super Admin و نه در حالت ورود مدیریتی به سازمان).</summary>
    public static bool HasGlobalDataAccess(this ITenantContext tenant) =>
        tenant.IsSuperAdmin && !tenant.IsImpersonating;

    /// <summary>سازمان جاری برای محدودسازی؛ اگر کاربر سراسری یا بدون سازمان باشد null است.</summary>
    public static int? ScopedOrganizationId(this ITenantContext tenant) =>
        tenant.HasGlobalDataAccess() ? null : (tenant.OrganizationId is > 0 ? tenant.OrganizationId : null);

    /// <summary>
    /// شناسه بیمارانی که کاربر جاری اجازه دیدن آنان را دارد.
    /// دسترسی سراسری = همه بیماران؛ در غیر آن = بیماران سازمان جاری به‌همراه بیمارانی که کاربر
    /// به‌صورت فعال به آنان تخصیص یافته یا پرستار مسئول آنان است (تا کارکنان مراقبتی بتوانند به
    /// بیماران تخصیصی خود دسترسی داشته باشند، حتی اگر اتصال سازمانی بیمار ثبت نشده باشد).
    /// اگر سازمانی وجود نداشته باشد، تنها بیماران تخصیصی کاربر دیده می‌شوند.
    /// </summary>
    public static IQueryable<int> VisibleCareRecipientIds(this ApplicationDbContext db, ITenantContext tenant)
    {
        // زمینهٔ سیستمی (زمان‌بند): تنها بیماران سازمان مشخص‌شده — بدون دسترسی سراسری و بدون baseline.
        // این شاخه تضمین می‌کند که عملیات پس‌زمینه هرگز بیماران سایر سازمان‌ها را نبیند.
        if (AmbientCarePlanSystemScope.AmbientOrganizationId is int systemOrganizationId)
        {
            return db.CareRecipients
                .Where(cr =>
                    db.PatientOrganizations.Any(po => po.OrganizationId == systemOrganizationId && po.CareRecipientId == cr.Id && po.UnlinkedAt == null) ||
                    (cr.UserId != null && (
                        db.OrganizationMembers.Any(m => m.OrganizationId == systemOrganizationId && m.UserId == cr.UserId && m.RemovedAt == null) ||
                        db.EmployeeOrganizations.Any(e => e.OrganizationId == systemOrganizationId && e.UserId == cr.UserId && e.LeftAt == null))) ||
                    (cr.FamilyMemberId != null && (
                        db.OrganizationMembers.Any(m => m.OrganizationId == systemOrganizationId && m.UserId == cr.FamilyMemberId && m.RemovedAt == null) ||
                        db.EmployeeOrganizations.Any(e => e.OrganizationId == systemOrganizationId && e.UserId == cr.FamilyMemberId && e.LeftAt == null))))
                .Select(cr => cr.Id);
        }

        if (tenant.HasGlobalDataAccess())
        {
            return db.CareRecipients.Select(cr => cr.Id);
        }

        var userId = tenant.UserId;
        var assignedRecipientIds = string.IsNullOrWhiteSpace(userId)
            ? db.CareRecipients.Where(_ => false).Select(cr => cr.Id)
            : db.CareRecipients
                .Where(cr =>
                    db.CareAssignments.Any(a =>
                        a.CaregiverId == userId && a.PatientId == cr.Id && a.Status == AssignmentStatus.Active) ||
                    cr.ResponsibleNurseId == userId)
                .Select(cr => cr.Id);

        // پروندهٔ متصل به حساب خود کاربر (پورتال بیمار/خانواده) همیشه برای خودش قابل مشاهده است،
        // حتی اگر عضو سازمانی نباشد و توکن او Claim سازمان نداشته باشد.
        var ownRecipientIds = string.IsNullOrWhiteSpace(userId)
            ? db.CareRecipients.Where(_ => false).Select(cr => cr.Id)
            : db.CareRecipients
                .Where(cr => cr.UserId == userId || cr.FamilyMemberId == userId)
                .Select(cr => cr.Id);

        var baselineRecipientIds = assignedRecipientIds.Union(ownRecipientIds);

        if (tenant.ScopedOrganizationId() is not int organizationId)
        {
            return baselineRecipientIds;
        }

        var organizationRecipientIds = db.CareRecipients
            .Where(cr =>
                db.PatientOrganizations.Any(po => po.OrganizationId == organizationId && po.CareRecipientId == cr.Id && po.UnlinkedAt == null) ||
                (cr.UserId != null && (
                    db.OrganizationMembers.Any(m => m.OrganizationId == organizationId && m.UserId == cr.UserId && m.RemovedAt == null) ||
                    db.EmployeeOrganizations.Any(e => e.OrganizationId == organizationId && e.UserId == cr.UserId && e.LeftAt == null))) ||
                (cr.FamilyMemberId != null && (
                    db.OrganizationMembers.Any(m => m.OrganizationId == organizationId && m.UserId == cr.FamilyMemberId && m.RemovedAt == null) ||
                    db.EmployeeOrganizations.Any(e => e.OrganizationId == organizationId && e.UserId == cr.FamilyMemberId && e.LeftAt == null))))
            .Select(cr => cr.Id);

        return organizationRecipientIds.Union(baselineRecipientIds);
    }

    /// <summary>
    /// شناسه کاربرانی که عضو یا پرسنل سازمان جاری هستند (برای ایزوله‌سازی داده‌های وابسته به کاربر).
    /// دسترسی سراسری = همه کاربران؛ نبود سازمان = لیست خالی.
    /// </summary>
    public static IQueryable<string> VisibleOrganizationUserIds(this ApplicationDbContext db, ITenantContext tenant)
    {
        if (tenant.HasGlobalDataAccess())
        {
            return db.Users.Select(u => u.Id);
        }

        if (tenant.ScopedOrganizationId() is not int organizationId)
        {
            return db.Users.Where(_ => false).Select(u => u.Id);
        }

        return db.OrganizationMembers
            .Where(m => m.OrganizationId == organizationId && m.RemovedAt == null)
            .Select(m => m.UserId)
            .Union(db.EmployeeOrganizations
                .Where(e => e.OrganizationId == organizationId && e.LeftAt == null)
                .Select(e => e.UserId));
    }

    /// <summary>
    /// بررسی می‌کند آیا کاربر مقصد (UserId) در محدودهٔ دادهٔ سازمان جاری قابل مشاهده است یا نه.
    /// شامل اعضا/پرسنل سازمان و نیز بیماران لینک‌شده به سازمان (بر اساس UserId/FamilyMemberId بیمار).
    /// دسترسی سراسری = همیشه true؛ نبود کاربر یا سازمان = false.
    /// </summary>
    public static async Task<bool> IsUserVisibleAsync(
        this ApplicationDbContext db, ITenantContext tenant, string? userId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(userId)) return false;
        if (tenant.HasGlobalDataAccess()) return true;

        return await db.VisibleOrganizationUserIds(tenant).AnyAsync(id => id == userId, ct)
            || await db.CareRecipients.AnyAsync(
                cr => (cr.UserId == userId || cr.FamilyMemberId == userId)
                      && db.VisibleCareRecipientIds(tenant).Contains(cr.Id),
                ct);
    }
}
