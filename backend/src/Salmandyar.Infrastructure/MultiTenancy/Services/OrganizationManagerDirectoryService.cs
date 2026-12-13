using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>
/// مدیریت سراسری مدیران و ادمین‌های سازمان‌ها برای Super Admin.
/// فقط کاربرانی نمایش داده می‌شوند که در دست‌کم یک سازمان نقش «مالک سازمان» یا «مدیر سازمان» دارند.
/// کنترل حساب کاربری (فعال/غیرفعال، ریست رمز، خروج اجباری) و دسترسی سازمانی (نقش، مالکیت، مجوز مستقیم) فراهم است.
/// </summary>
public sealed class OrganizationManagerDirectoryService : IOrganizationManagerDirectoryService
{
    /// <summary>نقش‌های سازمانی که به عنوان «مدیر/ادمین سازمان» در نظر گرفته می‌شوند.</summary>
    private static readonly string[] ManagerRoleNames =
    {
        OrganizationRoleTemplates.Names.Owner,
        OrganizationRoleTemplates.Names.Admin
    };

    private readonly ApplicationDbContext _db;
    private readonly ITenantContext _tenant;
    private readonly UserManager<User> _userManager;
    private readonly IOrganizationAuditService _audit;

    public OrganizationManagerDirectoryService(
        ApplicationDbContext db,
        ITenantContext tenant,
        UserManager<User> userManager,
        IOrganizationAuditService audit)
    {
        _db = db;
        _tenant = tenant;
        _userManager = userManager;
        _audit = audit;
    }

    public async Task<PagedResponse<OrganizationManagerListItemDto>> GetManagersAsync(OrganizationManagerQueryFilter filter)
    {
        EnsureSuperAdmin("مدیریت سراسری مدیران سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");

        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = filter.PageSize is < 1 or > 200 ? 20 : filter.PageSize;

        var memberQuery = BuildManagerMemberQuery(filter);
        var usersQuery = _db.Users.AsNoTracking().Where(u => memberQuery.Any(m => m.UserId == u.Id));

        // کاربران پورتال (بیمار/سالمند/خانواده) مدیر یا ادمین سازمان محسوب نمی‌شوند.
        usersQuery = usersQuery.Where(u =>
            !_db.UserRoles.Any(ur => ur.UserId == u.Id
                && _db.Roles.Any(r => r.Id == ur.RoleId
                    && (r.Name == Roles.Patient || r.Name == Roles.Elderly || r.Name == Roles.PatientFamily))));

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var s = filter.Search.Trim();
            usersQuery = usersQuery.Where(u =>
                EF.Functions.ILike(u.FirstName, $"%{s}%")
                || EF.Functions.ILike(u.LastName, $"%{s}%")
                || (u.NationalCode != null && EF.Functions.ILike(u.NationalCode, $"%{s}%"))
                || (u.PhoneNumber != null && EF.Functions.ILike(u.PhoneNumber, $"%{s}%"))
                || (u.Email != null && EF.Functions.ILike(u.Email, $"%{s}%")));
        }

        if (filter.IsActive.HasValue)
        {
            usersQuery = usersQuery.Where(u => u.IsActive == filter.IsActive.Value);
        }

        var totalCount = await usersQuery.CountAsync();

        var pageUsers = await usersQuery
            .OrderBy(u => u.LastName)
            .ThenBy(u => u.FirstName)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(u => new
            {
                u.Id,
                u.FirstName,
                u.LastName,
                u.NationalCode,
                u.PhoneNumber,
                u.Email,
                u.IsActive,
                u.LockoutEnd,
                u.LastLoginDate
            })
            .ToListAsync();

        if (pageUsers.Count == 0)
        {
            return new PagedResponse<OrganizationManagerListItemDto>
            {
                Items = new List<OrganizationManagerListItemDto>(),
                TotalCount = totalCount,
                PageNumber = pageNumber,
                PageSize = pageSize
            };
        }

        var pageUserIds = pageUsers.Select(u => u.Id).ToList();

        var rolesByUser = await GetIdentityRolesByUserIdsAsync(pageUserIds);
        var linksByUser = await GetManagerLinksByUserIdsAsync(pageUserIds);

        var now = DateTimeOffset.UtcNow;

        var items = pageUsers.Select(user =>
        {
            rolesByUser.TryGetValue(user.Id, out var roles);
            linksByUser.TryGetValue(user.Id, out var links);
            links ??= new List<OrganizationManagerLinkDto>();

            return new OrganizationManagerListItemDto
            {
                UserId = user.Id,
                FullName = $"{user.FirstName} {user.LastName}".Trim(),
                NationalCode = user.NationalCode,
                PhoneNumber = user.PhoneNumber,
                Email = user.Email,
                IsActive = user.IsActive,
                IsLocked = user.LockoutEnd.HasValue && user.LockoutEnd > now,
                LastLoginDate = user.LastLoginDate,
                IdentityRoles = roles ?? new List<string>(),
                ManagerOrganizationCount = links.Count,
                Organizations = links
            };
        }).ToList();

        return new PagedResponse<OrganizationManagerListItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<OrganizationManagerDetailDto?> GetManagerAsync(string userId)
    {
        EnsureSuperAdmin("مشاهده پرونده مدیران سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");

        var user = await _db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new
            {
                u.Id,
                u.FirstName,
                u.LastName,
                u.NationalCode,
                u.PhoneNumber,
                u.Email,
                u.IsActive,
                u.LockoutEnd,
                u.LastLoginDate
            })
            .FirstOrDefaultAsync();

        if (user == null)
        {
            return null;
        }

        var links = await GetManagerLinksByUserIdsAsync(new[] { userId });
        if (!links.TryGetValue(userId, out var managerLinks) || managerLinks.Count == 0)
        {
            return null;
        }

        var rolesByUser = await GetIdentityRolesByUserIdsAsync(new[] { userId });
        rolesByUser.TryGetValue(userId, out var roles);

        var now = DateTimeOffset.UtcNow;

        return new OrganizationManagerDetailDto
        {
            UserId = user.Id,
            FullName = $"{user.FirstName} {user.LastName}".Trim(),
            NationalCode = user.NationalCode,
            PhoneNumber = user.PhoneNumber,
            Email = user.Email,
            IsActive = user.IsActive,
            IsLocked = user.LockoutEnd.HasValue && user.LockoutEnd > now,
            LastLoginDate = user.LastLoginDate,
            IdentityRoles = roles ?? new List<string>(),
            ManagerOrganizationCount = managerLinks.Count,
            Organizations = managerLinks
        };
    }

    public async Task<OrganizationManagerDetailDto> UpdateAccountStatusAsync(string userId,
        UpdateOrganizationManagerAccountDto dto, string actorUserId)
    {
        EnsureSuperAdmin("تغییر وضعیت حساب مدیران سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");

        var user = await _userManager.FindByIdAsync(userId)
            ?? throw new KeyNotFoundException("کاربر یافت نشد.");

        await EnsureIsManagerAsync(userId);

        if (!dto.IsActive && string.Equals(userId, actorUserId, StringComparison.Ordinal))
        {
            throw new InvalidOperationException("غیرفعال‌سازی حساب کاربری جاری مجاز نیست.");
        }

        user.IsActive = dto.IsActive;
        user.BanReason = dto.IsActive ? null : (string.IsNullOrWhiteSpace(dto.Reason) ? "حساب توسط مدیر پلتفرم غیرفعال شد." : dto.Reason!.Trim());

        EnsureIdentitySucceeded(await _userManager.UpdateAsync(user), "تغییر وضعیت حساب کاربری");

        if (!dto.IsActive)
        {
            await _userManager.SetLockoutEndDateAsync(user, DateTimeOffset.MaxValue);
            await _userManager.UpdateSecurityStampAsync(user);
        }
        else
        {
            await _userManager.SetLockoutEndDateAsync(user, null);
        }

        await _audit.LogAsync(null, dto.IsActive ? "ActivateManager" : "DeactivateManager", "User", userId,
            $"{(dto.IsActive ? "فعال‌سازی" : "غیرفعال‌سازی")} حساب مدیر «{user.FirstName} {user.LastName}»",
            userId: actorUserId);

        return (await GetManagerAsync(userId))!;
    }

    public async Task ResetPasswordAsync(string userId, ResetOrganizationManagerPasswordDto dto, string actorUserId)
    {
        EnsureSuperAdmin("ریست رمز مدیران سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");

        if (string.IsNullOrWhiteSpace(dto.NewPassword) || dto.NewPassword.Length < 6)
        {
            throw new InvalidOperationException("رمز عبور جدید باید حداقل ۶ کاراکتر باشد.");
        }

        var user = await _userManager.FindByIdAsync(userId)
            ?? throw new KeyNotFoundException("کاربر یافت نشد.");

        await EnsureIsManagerAsync(userId);

        var token = await _userManager.GeneratePasswordResetTokenAsync(user);
        EnsureIdentitySucceeded(await _userManager.ResetPasswordAsync(user, token, dto.NewPassword), "ریست رمز عبور");
        await _userManager.UpdateSecurityStampAsync(user);

        await _audit.LogAsync(null, "ResetManagerPassword", "User", userId,
            $"ریست رمز عبور مدیر «{user.FirstName} {user.LastName}» توسط مدیر پلتفرم",
            userId: actorUserId);
    }

    public async Task ForceLogoutAsync(string userId, string actorUserId)
    {
        EnsureSuperAdmin("خروج اجباری مدیران سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");

        var user = await _userManager.FindByIdAsync(userId)
            ?? throw new KeyNotFoundException("کاربر یافت نشد.");

        await EnsureIsManagerAsync(userId);

        EnsureIdentitySucceeded(await _userManager.UpdateSecurityStampAsync(user), "خروج اجباری کاربر");

        await _audit.LogAsync(null, "ForceLogoutManager", "User", userId,
            $"خروج اجباری مدیر «{user.FirstName} {user.LastName}» توسط مدیر پلتفرم",
            userId: actorUserId);
    }

    public async Task<OrganizationManagerDetailDto> UpdateOrganizationAccessAsync(string userId, int organizationId,
        UpdateOrganizationManagerAccessDto dto, string actorUserId)
    {
        EnsureSuperAdmin("ویرایش دسترسی مدیران سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");

        var user = await _userManager.FindByIdAsync(userId)
            ?? throw new KeyNotFoundException("کاربر یافت نشد.");

        var member = await _db.OrganizationMembers
            .FirstOrDefaultAsync(m => m.OrganizationId == organizationId
                                      && m.UserId == userId
                                      && m.Status != OrganizationMemberStatus.Removed)
            ?? throw new KeyNotFoundException("این کاربر مدیر این سازمان نیست.");

        if (dto.OrganizationRoleId.HasValue)
        {
            var roleExists = await _db.OrganizationRoles
                .AnyAsync(r => r.Id == dto.OrganizationRoleId.Value && r.OrganizationId == organizationId);
            if (!roleExists)
            {
                throw new InvalidOperationException("نقش انتخابی متعلق به این سازمان نیست.");
            }

            member.OrganizationRoleId = dto.OrganizationRoleId.Value;
        }

        // اعطای مالکیت مجاز است؛ سلب مالکیت از این بخش انجام نمی‌شود تا سازمان بدون مالک نماند.
        if (dto.IsOwner == true)
        {
            member.IsOwner = true;
        }

        if (dto.DirectPermissionKeysCsv != null)
        {
            member.DirectPermissionsCsv = NormalizePermissions(dto.DirectPermissionKeysCsv);
        }

        member.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "UpdateManagerAccess", "OrganizationMember", member.Id.ToString(),
            $"ویرایش دسترسی سازمانی مدیر «{user.FirstName} {user.LastName}»",
            userId: actorUserId);

        return (await GetManagerAsync(userId))!;
    }

    public async Task<OrganizationManagerDetailDto> UpdateManagerAsync(string userId,
        UpdateOrganizationManagerProfileDto dto, string actorUserId)
    {
        EnsureSuperAdmin("ویرایش مدیران سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");

        var user = await _userManager.FindByIdAsync(userId)
            ?? throw new KeyNotFoundException("کاربر یافت نشد.");

        await EnsureIsManagerAsync(userId);

        var firstName = (dto.FirstName ?? string.Empty).Trim();
        var lastName = (dto.LastName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(firstName) || string.IsNullOrWhiteSpace(lastName))
        {
            throw new InvalidOperationException("نام و نام خانوادگی الزامی است.");
        }

        var email = string.IsNullOrWhiteSpace(dto.Email) ? null : dto.Email!.Trim();
        var phone = string.IsNullOrWhiteSpace(dto.PhoneNumber) ? null : dto.PhoneNumber!.Trim();
        var nationalCode = string.IsNullOrWhiteSpace(dto.NationalCode) ? null : dto.NationalCode!.Trim();

        if (!string.Equals(user.Email, email, StringComparison.OrdinalIgnoreCase))
        {
            EnsureIdentitySucceeded(await _userManager.SetEmailAsync(user, email), "به‌روزرسانی ایمیل");
        }

        if (!string.Equals(user.PhoneNumber, phone, StringComparison.Ordinal))
        {
            EnsureIdentitySucceeded(await _userManager.SetPhoneNumberAsync(user, phone), "به‌روزرسانی شماره تماس");
        }

        user.FirstName = firstName;
        user.LastName = lastName;
        user.NationalCode = nationalCode;
        EnsureIdentitySucceeded(await _userManager.UpdateAsync(user), "ویرایش اطلاعات مدیر");

        await _audit.LogAsync(null, "UpdateManagerProfile", "User", userId,
            $"ویرایش اطلاعات مدیر «{firstName} {lastName}»", userId: actorUserId);

        return (await GetManagerAsync(userId))!;
    }

    public async Task DeleteManagerAsync(string userId, string actorUserId)
    {
        EnsureSuperAdmin("حذف مدیران سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");

        if (string.Equals(userId, actorUserId, StringComparison.Ordinal))
        {
            throw new InvalidOperationException("حذف حساب کاربری جاری مجاز نیست.");
        }

        var user = await _userManager.FindByIdAsync(userId)
            ?? throw new KeyNotFoundException("کاربر یافت نشد.");

        await EnsureIsManagerAsync(userId);

        // مالکیت سازمان با محدودیت Restrict به کاربر وابسته است؛ پیش از حذف باید مالکیت منتقل شود.
        var ownedOrganizations = await _db.Organizations
            .Where(o => o.OwnerUserId == userId)
            .Select(o => o.Name)
            .ToListAsync();

        if (ownedOrganizations.Count > 0)
        {
            throw new InvalidOperationException(
                $"این کاربر مالک {ownedOrganizations.Count} سازمان است. ابتدا مالکیت سازمان «{string.Join("، ", ownedOrganizations)}» را منتقل کنید.");
        }

        var displayName = $"{user.FirstName} {user.LastName}".Trim();

        try
        {
            EnsureIdentitySucceeded(await _userManager.DeleteAsync(user), "حذف کاربر");
        }
        catch (DbUpdateException)
        {
            throw new InvalidOperationException("حذف این کاربر به‌دلیل وابستگی‌های موجود امکان‌پذیر نیست. ابتدا وابستگی‌های او را رفع کنید.");
        }

        await _audit.LogAsync(null, "DeleteManager", "User", userId,
            $"حذف کامل کاربر مدیر «{displayName}» توسط مدیر پلتفرم", userId: actorUserId);
    }

    private IQueryable<OrganizationMember> BuildManagerMemberQuery(OrganizationManagerQueryFilter filter)
    {
        var query = _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.Status != OrganizationMemberStatus.Removed
                        && (m.IsOwner
                            || (m.OrganizationRole != null && ManagerRoleNames.Contains(m.OrganizationRole.Name))));

        if (filter.OrganizationId.HasValue)
        {
            query = query.Where(m => m.OrganizationId == filter.OrganizationId.Value);
        }

        if (filter.OnlyOwners == true)
        {
            query = query.Where(m => m.IsOwner);
        }

        if (!string.IsNullOrWhiteSpace(filter.RoleName))
        {
            var roleName = filter.RoleName.Trim();
            query = query.Where(m => m.OrganizationRole != null && m.OrganizationRole.Name == roleName);
        }

        return query;
    }

    private async Task<Dictionary<string, List<string>>> GetIdentityRolesByUserIdsAsync(IReadOnlyCollection<string> userIds)
    {
        if (userIds.Count == 0)
        {
            return new Dictionary<string, List<string>>();
        }

        var rows = await (from ur in _db.UserRoles
                          join r in _db.Roles on ur.RoleId equals r.Id
                          where userIds.Contains(ur.UserId)
                          select new { ur.UserId, RoleName = r.Name })
            .ToListAsync();

        return rows
            .GroupBy(x => x.UserId)
            .ToDictionary(
                g => g.Key,
                g => g.Select(x => x.RoleName ?? string.Empty)
                    .Where(n => n.Length > 0)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .OrderBy(n => n)
                    .ToList());
    }

    private async Task<Dictionary<string, List<OrganizationManagerLinkDto>>> GetManagerLinksByUserIdsAsync(
        IReadOnlyCollection<string> userIds)
    {
        if (userIds.Count == 0)
        {
            return new Dictionary<string, List<OrganizationManagerLinkDto>>();
        }

        var rows = await _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => userIds.Contains(m.UserId)
                        && m.Status != OrganizationMemberStatus.Removed
                        && (m.IsOwner
                            || (m.OrganizationRole != null && ManagerRoleNames.Contains(m.OrganizationRole.Name))))
            .Select(m => new
            {
                m.Id,
                m.UserId,
                m.OrganizationId,
                OrganizationName = m.Organization.Name,
                m.Organization.Type,
                m.OrganizationRoleId,
                RoleName = m.OrganizationRole != null ? m.OrganizationRole.Name : null,
                m.JobTitle,
                m.IsOwner,
                m.Status,
                m.JoinedAt,
                m.DirectPermissionsCsv
            })
            .ToListAsync();

        return rows
            .GroupBy(x => x.UserId)
            .ToDictionary(
                g => g.Key,
                g => g.OrderBy(l => l.OrganizationName)
                    .Select(l => new OrganizationManagerLinkDto
                    {
                        MemberId = l.Id,
                        OrganizationId = l.OrganizationId,
                        OrganizationName = l.OrganizationName,
                        OrganizationType = l.Type,
                        OrganizationTypeTitle = MultiTenancyMappings.TypeTitle(l.Type),
                        OrganizationRoleId = l.OrganizationRoleId,
                        RoleName = l.RoleName,
                        RoleDisplayName = ResolveRoleDisplayName(l.RoleName),
                        JobTitle = l.JobTitle,
                        IsOwner = l.IsOwner,
                        Status = l.Status,
                        StatusTitle = MultiTenancyMappings.MemberStatusTitle(l.Status),
                        JoinedAt = l.JoinedAt,
                        Permissions = SplitPermissions(l.DirectPermissionsCsv)
                    })
                    .ToList());
    }

    private async Task EnsureIsManagerAsync(string userId)
    {
        var isManager = await _db.OrganizationMembers
            .AsNoTracking()
            .AnyAsync(m => m.UserId == userId
                           && m.Status != OrganizationMemberStatus.Removed
                           && (m.IsOwner
                               || (m.OrganizationRole != null && ManagerRoleNames.Contains(m.OrganizationRole.Name)))
                           && !_db.UserRoles.Any(ur => ur.UserId == m.UserId
                               && _db.Roles.Any(r => r.Id == ur.RoleId
                                   && (r.Name == Roles.Patient || r.Name == Roles.Elderly || r.Name == Roles.PatientFamily))));

        if (!isManager)
        {
            throw new OrganizationAccessDeniedException("این کاربر در هیچ سازمانی نقش مدیر یا ادمین ندارد.");
        }
    }

    private void EnsureSuperAdmin(string message)
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException(message);
        }
    }

    private static IReadOnlyList<string> SplitPermissions(string? csv)
    {
        if (string.IsNullOrWhiteSpace(csv))
        {
            return Array.Empty<string>();
        }

        return csv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static string? NormalizePermissions(string? csv)
    {
        if (string.IsNullOrWhiteSpace(csv))
        {
            return null;
        }

        var allowed = new HashSet<string>(OrganizationPermissions.Assignable, StringComparer.OrdinalIgnoreCase);
        var normalized = csv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(p => allowed.Contains(p))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        return normalized.Count == 0 ? null : string.Join(',', normalized);
    }

    private static string? ResolveRoleDisplayName(string? roleName)
    {
        if (string.IsNullOrWhiteSpace(roleName))
        {
            return roleName;
        }

        return OrganizationRoleTemplates.ByName.TryGetValue(roleName, out var template)
            ? template.DisplayName
            : roleName;
    }

    private static void EnsureIdentitySucceeded(IdentityResult result, string operation)
    {
        if (result.Succeeded)
        {
            return;
        }

        var message = string.Join("، ", result.Errors.Select(x => x.Description));
        throw new InvalidOperationException($"{operation} انجام نشد: {message}");
    }
}
