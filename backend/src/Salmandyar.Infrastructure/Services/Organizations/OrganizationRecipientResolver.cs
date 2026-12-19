using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Constants;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Organizations;

/// <summary>
/// منبع مشترک استخراج مخاطبان سازمانی مرتبط با بیمار (مالک، مدیر و سوپروایزر سازمان).
/// تنها کاربران فعالِ عضو سازمان‌های متصل به همان بیمار برگردانده می‌شوند و داده‌ها
/// کاملاً از ساختار موجود کاربران/نقش‌ها استخراج می‌گردد؛ هیچ نقش یا مخاطب جدیدی ساخته نمی‌شود.
/// </summary>
public static class OrganizationRecipientResolver
{
    public enum OrganizationRecipientKind
    {
        Owner = 0,
        Admin = 1,
        Supervisor = 2
    }

    public sealed record OrganizationRecipient(
        string UserId,
        string FullName,
        string? PhoneNumber,
        string? Email,
        OrganizationRecipientKind Kind,
        string RoleLabel);

    /// <summary>نقش‌های هویتی مدیریتی که در نبودِ نقش سازمانی، «مدیر سازمان» تلقی می‌شوند.</summary>
    private static readonly IReadOnlySet<string> AdminIdentityRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Roles.SuperAdmin, Roles.Admin, Roles.Manager, Roles.OrganizationAdmin
    };

    /// <summary>
    /// مخاطبان سازمانی (مالک/مدیر/سوپروایزر) سازمان‌های متصل به بیمار را برمی‌گرداند.
    /// </summary>
    public static async Task<List<OrganizationRecipient>> GetPatientOrganizationRecipientsAsync(
        ApplicationDbContext db,
        int careRecipientId,
        CancellationToken ct = default)
    {
        var organizationIds = await db.PatientOrganizations.AsNoTracking()
            .Where(po => po.CareRecipientId == careRecipientId && po.UnlinkedAt == null)
            .Select(po => po.OrganizationId)
            .Distinct()
            .ToListAsync(ct);

        if (organizationIds.Count == 0)
        {
            return new List<OrganizationRecipient>();
        }

        var members = await (
            from m in db.OrganizationMembers.AsNoTracking()
            join u in db.Users.AsNoTracking() on m.UserId equals u.Id
            where m.RemovedAt == null && u.IsActive && organizationIds.Contains(m.OrganizationId)
            select new
            {
                u.Id,
                u.FirstName,
                u.LastName,
                u.PhoneNumber,
                u.Email,
                m.IsOwner,
                RoleName = m.OrganizationRole != null ? m.OrganizationRole.Name : null
            }).ToListAsync(ct);

        if (members.Count == 0)
        {
            return new List<OrganizationRecipient>();
        }

        // نقش هویتی اعضا: پرستار/مراقب سازمان هرگز «مدیر سازمان» نیست. نقش سازمانیِ
        // تنظیم‌نشده ممکن است به‌صورت پیش‌فرض OrganizationAdmin ذخیره شده باشد؛ پس
        // تفکیک نهایی بر اساس نقش هویتی انجام می‌شود تا پرستار در گروه مدیران نیفتد.
        var memberIds = members.Select(m => m.Id).Distinct().ToList();
        var identityRoleRows = await (
            from ur in db.UserRoles.AsNoTracking()
            join r in db.Roles.AsNoTracking() on ur.RoleId equals r.Id
            where memberIds.Contains(ur.UserId)
            select new { ur.UserId, r.Name }).ToListAsync(ct);

        var caregiverUserIds = new HashSet<string>(
            identityRoleRows
                .Where(x => x.Name != null && Roles.CaregiverPanelRoleSet.Contains(x.Name))
                .Select(x => x.UserId),
            StringComparer.OrdinalIgnoreCase);

        // گام جایگزین: اگر نقش سازمانی عضو تنظیم نشده باشد، بر پایهٔ نقش هویتی تفکیک
        // می‌کنیم تا مدیر/سوپروایزر سازمان از فهرست گیرندگان جا نماند. پرستار/مراقب
        // در گام بعد حذف می‌شود و هرگز در گروه مدیران قرار نمی‌گیرد.
        var adminIdentityUserIds = new HashSet<string>(
            identityRoleRows
                .Where(x => x.Name != null && AdminIdentityRoles.Contains(x.Name))
                .Select(x => x.UserId),
            StringComparer.OrdinalIgnoreCase);

        var supervisorIdentityUserIds = new HashSet<string>(
            identityRoleRows
                .Where(x => x.Name != null && string.Equals(x.Name, Roles.Supervisor, StringComparison.OrdinalIgnoreCase))
                .Select(x => x.UserId),
            StringComparer.OrdinalIgnoreCase);

        var result = new List<OrganizationRecipient>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var m in members)
        {
            OrganizationRecipientKind? kind = null;
            var label = string.Empty;

            if (m.IsOwner || string.Equals(m.RoleName, OrganizationRoleTemplates.Names.Owner, StringComparison.OrdinalIgnoreCase))
            {
                kind = OrganizationRecipientKind.Owner;
                label = "مالک سازمان";
            }
            else if (caregiverUserIds.Contains(m.Id))
            {
                // پرستار/مراقب است، نه مدیر یا سوپروایزر سازمان.
                continue;
            }
            else if (string.IsNullOrWhiteSpace(m.RoleName) && adminIdentityUserIds.Contains(m.Id))
            {
                // نقش سازمانی تنظیم نشده؛ بر پایهٔ نقش هویتی به‌عنوان مدیر سازمان شناسایی می‌شود.
                kind = OrganizationRecipientKind.Admin;
                label = "مدیر سازمان";
            }
            else if (string.IsNullOrWhiteSpace(m.RoleName) && supervisorIdentityUserIds.Contains(m.Id))
            {
                // نقش سازمانی تنظیم نشده؛ بر پایهٔ نقش هویتی به‌عنوان سوپروایزر سازمان شناسایی می‌شود.
                kind = OrganizationRecipientKind.Supervisor;
                label = "سوپروایزر سازمان";
            }
            else if (string.Equals(m.RoleName, OrganizationRoleTemplates.Names.Admin, StringComparison.OrdinalIgnoreCase))
            {
                kind = OrganizationRecipientKind.Admin;
                label = "مدیر سازمان";
            }
            else if (string.Equals(m.RoleName, OrganizationRoleTemplates.Names.Supervisor, StringComparison.OrdinalIgnoreCase))
            {
                kind = OrganizationRecipientKind.Supervisor;
                label = "سوپروایزر سازمان";
            }

            if (kind is null || !seen.Add(m.Id))
            {
                continue;
            }

            var name = $"{m.FirstName} {m.LastName}".Trim();
            if (string.IsNullOrWhiteSpace(name))
            {
                name = m.Id;
            }

            result.Add(new OrganizationRecipient(m.Id, name, m.PhoneNumber, m.Email, kind.Value, label));
        }

        return result
            .OrderBy(r => r.Kind)
            .ThenBy(r => r.FullName, StringComparer.CurrentCulture)
            .ToList();
    }
}
