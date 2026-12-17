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
