using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Common.Interfaces.Identity;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>مدیریت اعضای سازمان (پرسنل) و دعوت‌نامه‌ها.</summary>
public sealed class OrganizationMemberService : IOrganizationMemberService
{
    private static readonly TimeSpan InvitationLifetime = TimeSpan.FromDays(14);

    private readonly ApplicationDbContext _db;
    private readonly IOrganizationAccessGuard _guard;
    private readonly IOrganizationAuditService _audit;
    private readonly IOrganizationProvisioner _provisioner;
    private readonly IIdentityService _identityService;
    private readonly IOrganizationSubscriptionService _subscriptions;
    private readonly ITenantContext _tenant;
    private readonly RoleManager<IdentityRole> _roleManager;

    public OrganizationMemberService(
        ApplicationDbContext db,
        IOrganizationAccessGuard guard,
        IOrganizationAuditService audit,
        IOrganizationProvisioner provisioner,
        IIdentityService identityService,
        IOrganizationSubscriptionService subscriptions,
        ITenantContext tenant,
        RoleManager<IdentityRole> roleManager)
    {
        _db = db;
        _guard = guard;
        _audit = audit;
        _provisioner = provisioner;
        _identityService = identityService;
        _subscriptions = subscriptions;
        _tenant = tenant;
        _roleManager = roleManager;
    }

    public async Task<PagedResponse<OrganizationMemberDto>> GetPagedAsync(int organizationId, OrganizationMemberQueryFilter filter)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = filter.PageSize is < 1 or > 200 ? 20 : filter.PageSize;

        var query = _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.OrganizationId == organizationId);

        if (filter.Status.HasValue)
        {
            query = query.Where(m => m.Status == filter.Status.Value);
        }

        if (filter.OrganizationRoleId.HasValue)
        {
            query = query.Where(m => m.OrganizationRoleId == filter.OrganizationRoleId.Value);
        }

        if (filter.OnlyOwners == true)
        {
            query = query.Where(m => m.IsOwner);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim();
            query = query.Where(m =>
                EF.Functions.ILike(m.User.FirstName, $"%{search}%") ||
                EF.Functions.ILike(m.User.LastName, $"%{search}%") ||
                (m.User.PhoneNumber != null && EF.Functions.ILike(m.User.PhoneNumber, $"%{search}%")) ||
                (m.User.Email != null && EF.Functions.ILike(m.User.Email, $"%{search}%")) ||
                (m.User.NationalCode != null && EF.Functions.ILike(m.User.NationalCode, $"%{search}%")));
        }

        var totalCount = await query.CountAsync();

        var items = await query
            .OrderByDescending(m => m.IsOwner)
            .ThenBy(m => m.JoinedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(m => new OrganizationMemberDto
            {
                Id = m.Id,
                UserId = m.UserId,
                FullName = (m.User.FirstName + " " + m.User.LastName).Trim(),
                Email = m.User.Email,
                PhoneNumber = m.User.PhoneNumber,
                NationalCode = m.User.NationalCode,
                OrganizationRoleId = m.OrganizationRoleId,
                RoleName = m.OrganizationRole != null ? m.OrganizationRole.Name : null,
                JobTitle = m.JobTitle,
                Status = m.Status,
                IsOwner = m.IsOwner,
                IsDefault = m.IsDefault,
                IsUserActive = m.User.IsActive,
                JoinedAt = m.JoinedAt,
                RemovedAt = m.RemovedAt,
                Permissions = m.DirectPermissionsCsv != null
                    ? m.DirectPermissionsCsv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList()
                    : new List<string>()
            })
            .ToListAsync();

        foreach (var item in items)
        {
            item.RoleDisplayName = ResolveRoleDisplayName(item.RoleName);
            item.StatusTitle = MultiTenancyMappings.MemberStatusTitle(item.Status);
        }

        return new PagedResponse<OrganizationMemberDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<OrganizationMemberDto?> GetByIdAsync(int organizationId, int memberId)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var member = await _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.Id == memberId && m.OrganizationId == organizationId)
            .Select(m => new OrganizationMemberDto
            {
                Id = m.Id,
                UserId = m.UserId,
                FullName = (m.User.FirstName + " " + m.User.LastName).Trim(),
                Email = m.User.Email,
                PhoneNumber = m.User.PhoneNumber,
                NationalCode = m.User.NationalCode,
                OrganizationRoleId = m.OrganizationRoleId,
                RoleName = m.OrganizationRole != null ? m.OrganizationRole.Name : null,
                JobTitle = m.JobTitle,
                Status = m.Status,
                IsOwner = m.IsOwner,
                IsDefault = m.IsDefault,
                IsUserActive = m.User.IsActive,
                JoinedAt = m.JoinedAt,
                RemovedAt = m.RemovedAt,
                Permissions = m.DirectPermissionsCsv != null
                    ? m.DirectPermissionsCsv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList()
                    : new List<string>()
            })
            .FirstOrDefaultAsync();

        if (member == null)
        {
            return null;
        }

        member.RoleDisplayName = ResolveRoleDisplayName(member.RoleName);
        member.StatusTitle = MultiTenancyMappings.MemberStatusTitle(member.Status);
        return member;
    }

    public async Task<AddOrganizationMemberResultDto> AddAsync(int organizationId, AddOrganizationMemberDto dto, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);
        await _guard.EnsurePermissionAsync(organizationId, OrganizationPermissions.Organization.ManageMembers);

        // اعطای مالکیت سازمان عملیات حساسی است و تنها برای Super Admin یا مالک فعلی مجاز است.
        if (dto.IsOwner)
        {
            await EnsureCanGrantOwnershipAsync(organizationId);
        }

        var user = await ResolveUserAsync(dto);
        var createdUser = false;

        // ساخت حساب کاربری جدید (مثلاً «کاربر ادمین سازمان» که توسط Super Admin تعیین می‌شود).
        if (user == null && dto.CreateUserIfNotFound)
        {
            // نقش سازمانی مؤثر تعیین می‌کند کاربر با کدام نقش هویتی ساخته شود تا به پنل دسترسی داشته باشد.
            var effectiveRoleName = await ResolveEffectiveOrganizationRoleNameAsync(organizationId, dto.OrganizationRoleId, dto.IsOwner);
            user = await CreateOrganizationUserAsync(dto, effectiveRoleName);
            createdUser = true;
        }

        if (user == null)
        {
            if (!dto.SendInvitationIfNotFound)
            {
                throw new InvalidOperationException("کاربری با این شناسه یافت نشد. برای ایجاد دعوت‌نامه، ارسال دعوت را فعال کنید.");
            }

            var identifier = (dto.Identifier ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(identifier))
            {
                throw new InvalidOperationException("برای ارسال دعوت‌نامه، ایمیل یا شماره موبایل الزامی است.");
            }

            var invitation = await CreateInvitationInternalAsync(organizationId, identifier, dto, actorUserId);

            await _audit.LogAsync(organizationId, "Invite", "OrganizationInvitation", invitation.Id.ToString(),
                $"ارسال دعوت‌نامه برای «{invitation.Identifier}»", userId: actorUserId);

            return new AddOrganizationMemberResultDto
            {
                CreatedInvitation = true,
                InvitationId = invitation.Id,
                InvitationToken = invitation.Token,
                Message = "کاربر جدید بود؛ دعوت‌نامه عضویت ایجاد شد."
            };
        }

        var alreadyMember = await _db.OrganizationMembers
            .AnyAsync(m => m.OrganizationId == organizationId
                           && m.UserId == user.Id
                           && m.Status != OrganizationMemberStatus.Removed);

        if (alreadyMember)
        {
            throw new InvalidOperationException("این کاربر از قبل عضو این سازمان است.");
        }

        await _subscriptions.EnsureCapacityAsync(organizationId, "employees");

        var member = await AttachUserAsync(organizationId, user, dto.OrganizationRoleId, dto.JobTitle,
            dto.Department, dto.EmployeeCode, dto.SetAsDefault, dto.IsOwner, actorUserId);

        await _audit.LogAsync(organizationId, "Create", "OrganizationMember", member.Id.ToString(),
            $"افزودن «{user.FirstName} {user.LastName}» به سازمان" + (createdUser ? " (حساب کاربری جدید ساخته شد)" : string.Empty),
            userId: actorUserId);

        return new AddOrganizationMemberResultDto
        {
            CreatedInvitation = false,
            CreatedUser = createdUser,
            MemberId = member.Id,
            UserId = user.Id,
            Message = createdUser
                ? "حساب کاربری ادمین سازمان ساخته و به سازمان متصل شد."
                : "کاربر با موفقیت به سازمان افزوده شد."
        };
    }

    /// <summary>
    /// تخصیص یا انتقال کاربر (همراه با نقش سازمانی) به سازمان دلخواه توسط Super Admin.
    /// مستقل از سازمان فعال عمل می‌کند و عضویت قبلی در سایر سازمان‌ها را (در صورت درخواست) کنار می‌گذارد.
    /// </summary>
    public async Task<AddOrganizationMemberResultDto> AssignUserToOrganizationAsync(string userId, AssignOrganizationToUserDto dto, string actorUserId)
    {
        // عملیات حساس تخصیص/انتقال سازمان فقط برای Super Admin و خارج از حالت ورود مدیریتی مجاز است.
        if (!_tenant.IsSuperAdmin || _tenant.IsImpersonating)
        {
            throw new OrganizationAccessDeniedException("تخصیص و انتقال سازمان کاربران فقط برای مدیر ارشد سامانه مجاز است.");
        }

        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new InvalidOperationException("شناسه کاربر الزامی است.");
        }

        var organizationId = dto.OrganizationId;
        var organizationExists = await _db.Organizations
            .AsNoTracking()
            .AnyAsync(o => o.Id == organizationId);
        if (!organizationExists)
        {
            throw new KeyNotFoundException("سازمان مقصد یافت نشد.");
        }

        var user = await _identityService.GetUserByIdAsync(userId)
            ?? throw new KeyNotFoundException("کاربر یافت نشد.");

        if (dto.OrganizationRoleId.HasValue)
        {
            await EnsureRoleBelongsToOrganizationAsync(organizationId, dto.OrganizationRoleId.Value);
        }

        // تضمین وجود نقش‌های سیستمی سازمان مقصد پیش از تخصیص.
        await _provisioner.EnsureSystemRolesAsync(organizationId);
        await _subscriptions.EnsureCapacityAsync(organizationId, "employees");

        var member = await _db.OrganizationMembers
            .Include(m => m.User)
            .FirstOrDefaultAsync(m => m.OrganizationId == organizationId && m.UserId == user.Id);

        var previousRoleId = member?.OrganizationRoleId;
        var effectiveRoleId = dto.OrganizationRoleId;

        if (member == null)
        {
            effectiveRoleId ??= await ResolveTransferOrganizationRoleIdAsync(user, organizationId);

            // عضویت جدید با بهره‌گیری از منطق موجود تا از تکرار کد جلوگیری شود.
            member = await AttachUserAsync(organizationId, user, effectiveRoleId, dto.JobTitle,
                null, null, dto.SetAsDefault, false, actorUserId);
        }
        else if (member.Status == OrganizationMemberStatus.Removed)
        {
            // فعال‌سازی مجدد عضویت حذف‌شده قبلی.
            effectiveRoleId ??= await ResolveTransferOrganizationRoleIdAsync(user, organizationId);

            member.Status = OrganizationMemberStatus.Active;
            member.RemovedAt = null;
            member.OrganizationRoleId = effectiveRoleId;
            if (!string.IsNullOrWhiteSpace(dto.JobTitle))
            {
                member.JobTitle = dto.JobTitle;
            }
            member.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            await SyncEmployeeRecordAsync(member, organizationId, user.Id);
            await _db.SaveChangesAsync();
        }
        else
        {
            // عضویت فعال موجود: به‌روزرسانی نقش/عنوان.
            if (effectiveRoleId.HasValue)
            {
                member.OrganizationRoleId = effectiveRoleId.Value;
            }
            if (!string.IsNullOrWhiteSpace(dto.JobTitle))
            {
                member.JobTitle = dto.JobTitle;
            }
            member.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }

        // همگام‌سازی نقش هویتی متناظر تا پنل مقصد کاربر با نقش سازمانی جدید هم‌راستا بماند.
        if (effectiveRoleId.HasValue)
        {
            await SyncMemberIdentityRoleAsync(user, previousRoleId, effectiveRoleId.Value);
        }

        // انتقال: کنارگذاشتن عضویت در سایر سازمان‌ها در صورت درخواست (مالکیت‌ها دست‌نخورده می‌ماند).
        var removedFromOthers = 0;
        if (dto.RemoveFromOtherOrganizations)
        {
            removedFromOthers = await DetachUserFromOtherOrganizationsAsync(user.Id, organizationId, actorUserId);
        }

        // تضمین عضویت پیش‌فرض: در صورت درخواست یا نبود عضویت پیش‌فرض دیگر.
        var hasDefaultElsewhere = await _db.OrganizationMembers
            .AnyAsync(m => m.UserId == user.Id && m.IsDefault
                           && m.Status != OrganizationMemberStatus.Removed
                           && m.Id != member.Id);

        if ((dto.SetAsDefault || !hasDefaultElsewhere) && !member.IsDefault)
        {
            await ClearOtherDefaultsAsync(user.Id, member.Id);
            member.IsDefault = true;
            member.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }

        await _audit.LogAsync(organizationId, "AssignUser", "OrganizationMember", member.Id.ToString(),
            $"تخصیص «{user.FirstName} {user.LastName}» به سازمان"
            + (removedFromOthers > 0 ? $" (انتقال از {removedFromOthers} سازمان قبلی)" : string.Empty),
            userId: actorUserId);

        return new AddOrganizationMemberResultDto
        {
            CreatedInvitation = false,
            CreatedUser = false,
            MemberId = member.Id,
            UserId = user.Id,
            Message = removedFromOthers > 0
                ? "کاربر با موفقیت به سازمان مقصد منتقل شد."
                : "کاربر با موفقیت به سازمان مقصد متصل شد."
        };
    }

    public async Task<OrganizationMemberDto> UpdateAsync(int organizationId, int memberId, UpdateOrganizationMemberDto dto, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);
        await _guard.EnsurePermissionAsync(organizationId, OrganizationPermissions.Organization.ManageMembers);

        var member = await _db.OrganizationMembers
            .Include(m => m.User)
            .FirstOrDefaultAsync(m => m.Id == memberId && m.OrganizationId == organizationId)
            ?? throw new KeyNotFoundException("عضو سازمان یافت نشد.");

        if (member.IsOwner && dto.IsOwner == false)
        {
            throw new InvalidOperationException("امکان حذف مالکیت سازمان از طریق این عملیات وجود ندارد.");
        }

        if (dto.OrganizationRoleId.HasValue)
        {
            await EnsureRoleBelongsToOrganizationAsync(organizationId, dto.OrganizationRoleId.Value);

            if (member.OrganizationRoleId != dto.OrganizationRoleId.Value)
            {
                var previousRoleId = member.OrganizationRoleId;
                member.OrganizationRoleId = dto.OrganizationRoleId.Value;
                await SyncMemberIdentityRoleAsync(member.User, previousRoleId, dto.OrganizationRoleId.Value);
            }
        }

        if (dto.JobTitle != null)
        {
            member.JobTitle = dto.JobTitle;
        }

        if (dto.Status.HasValue)
        {
            member.Status = dto.Status.Value;
        }

        if (dto.IsOwner == true)
        {
            member.IsOwner = true;
        }

        if (dto.IsDefault.HasValue)
        {
            if (dto.IsDefault.Value)
            {
                await ClearOtherDefaultsAsync(member.UserId, member.Id);
            }

            member.IsDefault = dto.IsDefault.Value;
        }

        if (dto.DirectPermissionKeysCsv != null)
        {
            member.DirectPermissionsCsv = NormalizePermissions(dto.DirectPermissionKeysCsv);
        }

        member.UpdatedAt = DateTime.UtcNow;

        await SyncEmployeeRecordAsync(member, organizationId, member.UserId);

        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "Update", "OrganizationMember", member.Id.ToString(),
            $"ویرایش عضویت «{member.User.FirstName} {member.User.LastName}»", userId: actorUserId);

        return (await GetByIdAsync(organizationId, memberId))!;
    }

    public async Task RemoveAsync(int organizationId, int memberId, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);
        await _guard.EnsurePermissionAsync(organizationId, OrganizationPermissions.Organization.ManageMembers);

        var member = await _db.OrganizationMembers
            .Include(m => m.User)
            .FirstOrDefaultAsync(m => m.Id == memberId && m.OrganizationId == organizationId)
            ?? throw new KeyNotFoundException("عضو سازمان یافت نشد.");

        if (member.IsOwner)
        {
            throw new InvalidOperationException("مالک سازمان قابل حذف نیست.");
        }

        if (string.Equals(member.UserId, _tenant.UserId, StringComparison.Ordinal))
        {
            throw new InvalidOperationException("حذف عضویت کاربر جاری مجاز نیست.");
        }

        member.Status = OrganizationMemberStatus.Removed;
        member.RemovedAt = DateTime.UtcNow;
        member.UpdatedAt = DateTime.UtcNow;

        var employee = await _db.EmployeeOrganizations
            .FirstOrDefaultAsync(e => e.OrganizationId == organizationId && e.UserId == member.UserId);
        if (employee != null)
        {
            employee.Status = EmployeeCollaborationStatus.Terminated;
            employee.LeftAt = DateTime.UtcNow;
            employee.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "Delete", "OrganizationMember", memberId.ToString(),
            $"حذف عضویت «{member.User.FirstName} {member.User.LastName}» از سازمان", userId: actorUserId);
    }

    public async Task<OrganizationMemberDto> SetStatusAsync(int organizationId, int memberId, bool isActive, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);
        await _guard.EnsurePermissionAsync(organizationId, OrganizationPermissions.Organization.ManageMembers);

        var member = await _db.OrganizationMembers
            .Include(m => m.User)
            .FirstOrDefaultAsync(m => m.Id == memberId && m.OrganizationId == organizationId)
            ?? throw new KeyNotFoundException("عضو سازمان یافت نشد.");

        if (member.IsOwner && !isActive)
        {
            throw new InvalidOperationException("غیرفعال‌سازی مالک سازمان مجاز نیست.");
        }

        member.Status = isActive ? OrganizationMemberStatus.Active : OrganizationMemberStatus.Suspended;
        member.UpdatedAt = DateTime.UtcNow;

        var employee = await _db.EmployeeOrganizations
            .FirstOrDefaultAsync(e => e.OrganizationId == organizationId && e.UserId == member.UserId);
        if (employee != null)
        {
            employee.Status = isActive ? EmployeeCollaborationStatus.Active : EmployeeCollaborationStatus.Suspended;
            employee.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, isActive ? "Activate" : "Deactivate", "OrganizationMember", memberId.ToString(),
            $"{(isActive ? "فعال‌سازی" : "غیرفعال‌سازی")} عضویت «{member.User.FirstName} {member.User.LastName}»", userId: actorUserId);

        return (await GetByIdAsync(organizationId, memberId))!;
    }

    public async Task<PagedResponse<OrganizationInvitationDto>> GetInvitationsAsync(int organizationId, OrganizationInvitationQueryFilter filter)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = filter.PageSize is < 1 or > 200 ? 20 : filter.PageSize;

        var query = _db.OrganizationInvitations
            .AsNoTracking()
            .Where(i => i.OrganizationId == organizationId);

        if (filter.Status.HasValue)
        {
            query = query.Where(i => i.Status == filter.Status.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim();
            query = query.Where(i => EF.Functions.ILike(i.Identifier, $"%{search}%")
                                     || (i.FullName != null && EF.Functions.ILike(i.FullName, $"%{search}%")));
        }

        var totalCount = await query.CountAsync();

        var items = await query
            .OrderByDescending(i => i.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(i => new OrganizationInvitationDto
            {
                Id = i.Id,
                Identifier = i.Identifier,
                FullName = i.FullName,
                OrganizationRoleId = i.OrganizationRoleId,
                RoleDisplayName = i.OrganizationRole != null ? i.OrganizationRole.Name : null,
                JobTitle = i.JobTitle,
                Status = i.Status,
                Token = i.Token,
                CreatedAt = i.CreatedAt,
                ExpiresAt = i.ExpiresAt,
                AcceptedAt = i.AcceptedAt,
                RevokedAt = i.RevokedAt
            })
            .ToListAsync();

        foreach (var item in items)
        {
            item.StatusTitle = MultiTenancyMappings.InvitationStatusTitle(item.Status);
            item.RoleDisplayName = ResolveRoleDisplayName(item.RoleDisplayName);
        }

        return new PagedResponse<OrganizationInvitationDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<OrganizationInvitationDto> CreateInvitationAsync(int organizationId, AddOrganizationMemberDto dto, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);
        await _guard.EnsurePermissionAsync(organizationId, OrganizationPermissions.Organization.ManageMembers);

        var identifier = (dto.Identifier ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(identifier))
        {
            throw new InvalidOperationException("ایمیل یا شماره موبایل برای دعوت‌نامه الزامی است.");
        }

        var invitation = await CreateInvitationInternalAsync(organizationId, identifier, dto, actorUserId);

        await _audit.LogAsync(organizationId, "Invite", "OrganizationInvitation", invitation.Id.ToString(),
            $"ارسال دعوت‌نامه برای «{identifier}»", userId: actorUserId);

        return new OrganizationInvitationDto
        {
            Id = invitation.Id,
            Identifier = invitation.Identifier,
            FullName = invitation.FullName,
            OrganizationRoleId = invitation.OrganizationRoleId,
            RoleDisplayName = ResolveRoleDisplayName(invitation.OrganizationRole?.Name),
            JobTitle = invitation.JobTitle,
            Status = invitation.Status,
            StatusTitle = MultiTenancyMappings.InvitationStatusTitle(invitation.Status),
            Token = invitation.Token,
            CreatedAt = invitation.CreatedAt,
            ExpiresAt = invitation.ExpiresAt
        };
    }

    public async Task RevokeInvitationAsync(int organizationId, int invitationId, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);

        var invitation = await _db.OrganizationInvitations
            .FirstOrDefaultAsync(i => i.Id == invitationId && i.OrganizationId == organizationId)
            ?? throw new KeyNotFoundException("دعوت‌نامه یافت نشد.");

        if (invitation.Status != OrganizationInvitationStatus.Pending)
        {
            throw new InvalidOperationException("فقط دعوت‌نامه‌های در انتظار پذیرش قابل لغو هستند.");
        }

        invitation.Status = OrganizationInvitationStatus.Revoked;
        invitation.RevokedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "RevokeInvitation", "OrganizationInvitation", invitationId.ToString(),
            $"لغو دعوت‌نامه «{invitation.Identifier}»", userId: actorUserId);
    }

    public async Task<AcceptInvitationResultDto> AcceptInvitationAsync(AcceptInvitationDto dto, string? currentUserId)
    {
        var token = (dto.Token ?? string.Empty).Trim();
        var invitation = await _db.OrganizationInvitations
            .Include(i => i.Organization)
            .Include(i => i.OrganizationRole)
            .FirstOrDefaultAsync(i => i.Token == token)
            ?? throw new KeyNotFoundException("دعوت‌نامه یافت نشد.");

        if (invitation.Status == OrganizationInvitationStatus.Revoked)
        {
            throw new InvalidOperationException("این دعوت‌نامه لغو شده است.");
        }

        if (invitation.Status == OrganizationInvitationStatus.Accepted)
        {
            throw new InvalidOperationException("این دعوت‌نامه قبلاً پذیرفته شده است.");
        }

        if (invitation.ExpiresAt < DateTime.UtcNow)
        {
            invitation.Status = OrganizationInvitationStatus.Expired;
            await _db.SaveChangesAsync();
            throw new InvalidOperationException("این دعوت‌نامه منقضی شده است.");
        }

        var userCreated = false;
        User? user = null;

        if (!string.IsNullOrWhiteSpace(currentUserId))
        {
            user = await _identityService.GetUserByIdAsync(currentUserId);
        }

        user ??= await _identityService.GetUserByIdentifierAsync(invitation.Identifier);

        if (user == null)
        {
            if (string.IsNullOrWhiteSpace(dto.Password))
            {
                throw new InvalidOperationException("برای پذیرش دعوت‌نامه، تعیین رمز عبور الزامی است.");
            }

            // نگاشت نقش سازمانی دعوت‌نامه به نقش هویتی تا کاربر به پنل صحیح وارد شود.
            var identityRole = MapToIdentityRole(invitation.OrganizationRole?.Name);
            await EnsureIdentityRoleAsync(identityRole);

            var isEmail = invitation.Identifier.Contains('@');
            user = new User
            {
                UserName = invitation.Identifier,
                Email = isEmail ? invitation.Identifier : null,
                PhoneNumber = isEmail ? null : invitation.Identifier,
                FirstName = string.IsNullOrWhiteSpace(dto.FirstName)
                    ? (invitation.FullName ?? "کاربر").Split(' ').FirstOrDefault() ?? "کاربر"
                    : dto.FirstName!,
                LastName = string.IsNullOrWhiteSpace(dto.LastName)
                    ? (invitation.FullName ?? string.Empty).Split(' ').Skip(1).FirstOrDefault() ?? string.Empty
                    : dto.LastName!,
                EmailConfirmed = true,
                IsActive = true
            };

            var (success, errors) = await _identityService.CreateUserAsync(user, dto.Password!, identityRole);
            if (!success)
            {
                throw new InvalidOperationException($"ساخت حساب کاربری انجام نشد: {string.Join(" ", errors)}");
            }

            userCreated = true;
        }

        var existing = await _db.OrganizationMembers
            .FirstOrDefaultAsync(m => m.OrganizationId == invitation.OrganizationId && m.UserId == user.Id);

        if (existing == null)
        {
            await _subscriptions.EnsureCapacityAsync(invitation.OrganizationId, "employees");

            await _provisioner.EnsureSystemRolesAsync(invitation.OrganizationId);

            var roleId = invitation.OrganizationRoleId;
            if (roleId == null || !await _db.OrganizationRoles.AnyAsync(r => r.Id == roleId && r.OrganizationId == invitation.OrganizationId))
            {
                roleId = await GetDefaultRoleIdAsync(invitation.OrganizationId);
            }

            var isDefault = !await _db.OrganizationMembers
                .AnyAsync(m => m.UserId == user.Id && m.IsDefault && m.Status != OrganizationMemberStatus.Removed);

            var member = new OrganizationMember
            {
                OrganizationId = invitation.OrganizationId,
                UserId = user.Id,
                OrganizationRoleId = roleId,
                JobTitle = invitation.JobTitle,
                Status = OrganizationMemberStatus.Active,
                IsOwner = false,
                IsDefault = isDefault,
                InvitedByUserId = invitation.InvitedByUserId,
                JoinedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            _db.OrganizationMembers.Add(member);
            await _db.SaveChangesAsync();

            await SyncEmployeeRecordAsync(member, invitation.OrganizationId, user.Id);
            await _db.SaveChangesAsync();
        }
        else if (existing.Status == OrganizationMemberStatus.Removed)
        {
            existing.Status = OrganizationMemberStatus.Active;
            existing.RemovedAt = null;
            existing.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }

        invitation.Status = OrganizationInvitationStatus.Accepted;
        invitation.AcceptedAt = DateTime.UtcNow;
        invitation.AcceptedByUserId = user.Id;
        await _db.SaveChangesAsync();

        await _audit.LogAsync(invitation.OrganizationId, "AcceptInvitation", "OrganizationInvitation", invitation.Id.ToString(),
            $"پذیرش دعوت‌نامه توسط «{user.FirstName} {user.LastName}»", userId: user.Id);

        return new AcceptInvitationResultDto
        {
            OrganizationId = invitation.OrganizationId,
            OrganizationName = invitation.Organization.Name,
            UserId = user.Id,
            UserCreated = userCreated,
            Message = "دعوت‌نامه با موفقیت پذیرفته شد."
        };
    }

    public async Task<IReadOnlyList<MyOrganizationDto>> GetMyOrganizationsAsync(string userId, int? currentOrganizationId)
    {
        var memberships = await _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.UserId == userId && m.Status != OrganizationMemberStatus.Removed)
            .Select(m => new MyOrganizationDto
            {
                OrganizationId = m.OrganizationId,
                Name = m.Organization.Name,
                Slug = m.Organization.Slug,
                Type = m.Organization.Type,
                LogoUrl = m.Organization.Branding != null ? m.Organization.Branding.LogoUrl : null,
                PrimaryColor = m.Organization.Branding != null ? m.Organization.Branding.PrimaryColor : null,
                RoleName = m.OrganizationRole != null ? m.OrganizationRole.Name : null,
                JobTitle = m.JobTitle,
                IsOwner = m.IsOwner,
                IsDefault = m.IsDefault,
                Status = m.Status,
                OrganizationStatus = m.Organization.Status
            })
            .ToListAsync();

        foreach (var item in memberships)
        {
            item.IsCurrent = item.OrganizationId == currentOrganizationId;
        }

        return memberships
            .OrderByDescending(m => m.IsCurrent)
            .ThenByDescending(m => m.IsDefault)
            .ThenBy(m => m.Name)
            .ToList();
    }

    private async Task<User?> ResolveUserAsync(AddOrganizationMemberDto dto)
    {
        if (!string.IsNullOrWhiteSpace(dto.UserId))
        {
            return await _identityService.GetUserByIdAsync(dto.UserId!);
        }

        if (!string.IsNullOrWhiteSpace(dto.Identifier))
        {
            return await _identityService.GetUserByIdentifierAsync(dto.Identifier!.Trim());
        }

        return null;
    }

    private async Task<OrganizationMember> AttachUserAsync(int organizationId, User user, int? roleId,
        string? jobTitle, string? department, string? employeeCode, bool setAsDefault, bool isOwner, string actorUserId)
    {
        if (roleId.HasValue)
        {
            await EnsureRoleBelongsToOrganizationAsync(organizationId, roleId.Value);
        }
        else if (isOwner)
        {
            roleId = await GetOwnerRoleIdAsync(organizationId) ?? await GetDefaultRoleIdAsync(organizationId);
        }
        else
        {
            roleId = await GetDefaultRoleIdAsync(organizationId);
        }

        var hasDefault = await _db.OrganizationMembers
            .AnyAsync(m => m.UserId == user.Id && m.IsDefault && m.Status != OrganizationMemberStatus.Removed);

        if (setAsDefault && hasDefault)
        {
            await ClearOtherDefaultsAsync(user.Id, exceptMemberId: 0);
        }

        var member = new OrganizationMember
        {
            OrganizationId = organizationId,
            UserId = user.Id,
            OrganizationRoleId = roleId,
            JobTitle = jobTitle,
            Status = OrganizationMemberStatus.Active,
            IsOwner = isOwner,
            IsDefault = setAsDefault || !hasDefault,
            InvitedByUserId = actorUserId,
            JoinedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _db.OrganizationMembers.Add(member);
        await _db.SaveChangesAsync();

        await SyncEmployeeRecordAsync(member, organizationId, user.Id, department, employeeCode);
        await _db.SaveChangesAsync();

        return member;
    }

    /// <summary>
    /// ساخت حساب کاربری جدید برای عضویت در سازمان (مثلاً «کاربر ادمین سازمان» توسط Super Admin).
    /// شناسه (ایمیل یا موبایل) و رمز عبور الزامی است. نقش هویتی براساس نقش سازمانی مؤثر تعیین می‌شود
    /// تا کاربر از همان ابتدا به پنل صحیح دسترسی داشته باشد.
    /// </summary>
    private async Task<User> CreateOrganizationUserAsync(AddOrganizationMemberDto dto, string organizationRoleName)
    {
        var identifier = (dto.Identifier ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(identifier))
        {
            throw new InvalidOperationException("برای ساخت حساب کاربری، ایمیل یا شماره موبایل الزامی است.");
        }

        if (string.IsNullOrWhiteSpace(dto.Password))
        {
            throw new InvalidOperationException("برای ساخت حساب کاربری، تعیین رمز عبور الزامی است.");
        }

        var isEmail = identifier.Contains('@');
        var nameParts = (dto.FullName ?? string.Empty)
            .Split(' ', StringSplitOptions.RemoveEmptyEntries);

        var firstName = string.IsNullOrWhiteSpace(dto.FirstName)
            ? (nameParts.FirstOrDefault() ?? "کاربر")
            : dto.FirstName!.Trim();

        var lastName = string.IsNullOrWhiteSpace(dto.LastName)
            ? string.Join(' ', nameParts.Skip(1))
            : dto.LastName!.Trim();

        // نگاشت نقش سازمانی به نقش هویتی تا کاربر بتواند به پنل مربوطه وارد شود.
        var identityRole = MapToIdentityRole(organizationRoleName);
        await EnsureIdentityRoleAsync(identityRole);

        var user = new User
        {
            UserName = identifier,
            Email = isEmail ? identifier : null,
            PhoneNumber = isEmail ? null : identifier,
            FirstName = firstName,
            LastName = lastName,
            EmailConfirmed = true,
            PhoneNumberConfirmed = !isEmail,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        var (success, errors) = await _identityService.CreateUserAsync(user, dto.Password!, identityRole);
        if (!success)
        {
            throw new InvalidOperationException($"ساخت حساب کاربری انجام نشد: {string.Join(" ", errors)}");
        }

        return user;
    }

    /// <summary>
    /// تعیین نام نقش سازمانی مؤثر برای ساخت حساب کاربری جدید.
    /// اولویت: نقش انتخاب‌شده ← نقش مالک (در صورت isOwner) ← نقش پیش‌فرض سازمان.
    /// </summary>
    private async Task<string> ResolveEffectiveOrganizationRoleNameAsync(int organizationId, int? roleId, bool isOwner)
    {
        var candidateRoleId = roleId;
        if (!candidateRoleId.HasValue && isOwner)
        {
            candidateRoleId = await GetOwnerRoleIdAsync(organizationId);
        }

        candidateRoleId ??= await GetDefaultRoleIdAsync(organizationId);

        if (candidateRoleId.HasValue)
        {
            await EnsureRoleBelongsToOrganizationAsync(organizationId, candidateRoleId.Value);

            var name = await _db.OrganizationRoles
                .AsNoTracking()
                .Where(r => r.Id == candidateRoleId.Value)
                .Select(r => r.Name)
                .FirstOrDefaultAsync();

            if (!string.IsNullOrWhiteSpace(name))
            {
                return name!;
            }
        }

        return OrganizationRoleTemplates.DefaultRoleName;
    }

    /// <summary>نگاشت نقش سازمانی به نقش هویتی Identity برای تعیین مسیر و دسترسی پنل کاربر.</summary>
    private static string MapToIdentityRole(string? organizationRoleName)
        => OrganizationRoleTemplates.ToIdentityRoleName(organizationRoleName);

    /// <summary>
    /// هنگام تغییر نقش سازمانی عضو، نقش هویتی متناظر را هم به‌روزرسانی می‌کند تا پنل مقصد کاربر
    /// (مثلاً پنل پرستار) با نقش جدید هم‌راستا شود و ورود به پنل اشتباه رخ ندهد.
    /// </summary>
    private async Task SyncMemberIdentityRoleAsync(User user, int? previousRoleId, int newRoleId)
    {
        var roleNames = await _db.OrganizationRoles
            .AsNoTracking()
            .Where(r => (previousRoleId.HasValue && r.Id == previousRoleId.Value) || r.Id == newRoleId)
            .Select(r => new { r.Id, r.Name })
            .ToListAsync();

        var newRoleName = roleNames.FirstOrDefault(r => r.Id == newRoleId)?.Name;
        if (string.IsNullOrWhiteSpace(newRoleName))
        {
            return;
        }

        string? previousIdentityRole = null;
        if (previousRoleId.HasValue)
        {
            var previousRoleName = roleNames.FirstOrDefault(r => r.Id == previousRoleId.Value)?.Name;
            previousIdentityRole = previousRoleName == null ? null : MapToIdentityRole(previousRoleName);
        }

        await _identityService.SyncOrganizationRoleAsync(user, previousIdentityRole, MapToIdentityRole(newRoleName));
    }

    /// <summary>اعطای مالکیت سازمان فقط برای Super Admin یا مالک فعلی سازمان مجاز است.</summary>
    private async Task EnsureCanGrantOwnershipAsync(int organizationId)
    {
        if (_tenant.IsSuperAdmin)
        {
            return;
        }

        var userId = _tenant.UserId;
        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new OrganizationAccessDeniedException("شناسه کاربر معتبر نیست.");
        }

        var isOwner = await _db.OrganizationMembers
            .AsNoTracking()
            .AnyAsync(m => m.OrganizationId == organizationId
                           && m.UserId == userId
                           && m.IsOwner
                           && m.Status == OrganizationMemberStatus.Active);

        if (!isOwner)
        {
            throw new OrganizationAccessDeniedException("اعطای مالکیت سازمان فقط توسط مالک سازمان یا مدیر پلتفرم مجاز است.");
        }
    }

    private async Task SyncEmployeeRecordAsync(OrganizationMember member, int organizationId, string userId,
        string? department = null, string? employeeCode = null)
    {
        var employee = await _db.EmployeeOrganizations
            .FirstOrDefaultAsync(e => e.OrganizationId == organizationId && e.UserId == userId);

        if (employee == null)
        {
            employee = new EmployeeOrganization
            {
                OrganizationId = organizationId,
                UserId = userId,
                EmployeeCode = employeeCode,
                JobTitle = member.JobTitle,
                Department = department,
                Status = EmployeeCollaborationStatus.Active,
                JoinedAt = member.JoinedAt,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            _db.EmployeeOrganizations.Add(employee);
        }
        else
        {
            employee.JobTitle = member.JobTitle;
            if (department != null)
            {
                employee.Department = department;
            }

            if (employeeCode != null)
            {
                employee.EmployeeCode = employeeCode;
            }

            employee.Status = member.Status switch
            {
                OrganizationMemberStatus.Active => EmployeeCollaborationStatus.Active,
                OrganizationMemberStatus.Suspended => EmployeeCollaborationStatus.Suspended,
                OrganizationMemberStatus.Removed => EmployeeCollaborationStatus.Terminated,
                _ => employee.Status
            };
            employee.UpdatedAt = DateTime.UtcNow;
        }
    }

    private async Task<OrganizationInvitation> CreateInvitationInternalAsync(int organizationId, string identifier,
        AddOrganizationMemberDto dto, string actorUserId)
    {
        var existingPending = await _db.OrganizationInvitations
            .Where(i => i.OrganizationId == organizationId
                        && i.Identifier == identifier
                        && i.Status == OrganizationInvitationStatus.Pending)
            .ToListAsync();

        foreach (var old in existingPending)
        {
            old.Status = OrganizationInvitationStatus.Revoked;
            old.RevokedAt = DateTime.UtcNow;
        }

        int? roleId = dto.OrganizationRoleId;
        if (roleId.HasValue)
        {
            await EnsureRoleBelongsToOrganizationAsync(organizationId, roleId.Value);
        }
        else
        {
            roleId = await GetDefaultRoleIdAsync(organizationId);
        }

        var invitation = new OrganizationInvitation
        {
            OrganizationId = organizationId,
            Identifier = identifier,
            FullName = dto.FullName,
            OrganizationRoleId = roleId,
            JobTitle = dto.JobTitle,
            Token = Guid.NewGuid().ToString("N"),
            Status = OrganizationInvitationStatus.Pending,
            InvitedByUserId = actorUserId,
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.Add(InvitationLifetime)
        };

        _db.OrganizationInvitations.Add(invitation);
        await _db.SaveChangesAsync();

        return invitation;
    }

    private async Task<int?> GetOwnerRoleIdAsync(int organizationId)
    {
        return await _db.OrganizationRoles
            .Where(r => r.OrganizationId == organizationId
                        && r.NormalizedName == OrganizationRoleTemplates.Names.Owner.ToUpperInvariant())
            .Select(r => (int?)r.Id)
            .FirstOrDefaultAsync();
    }

    private async Task<int?> GetDefaultRoleIdAsync(int organizationId)
    {
        var roleId = await _db.OrganizationRoles
            .Where(r => r.OrganizationId == organizationId && r.IsDefault)
            .Select(r => (int?)r.Id)
            .FirstOrDefaultAsync();

        if (roleId.HasValue)
        {
            return roleId;
        }

        return await _db.OrganizationRoles
            .Where(r => r.OrganizationId == organizationId && r.NormalizedName == OrganizationRoleTemplates.Names.Admin.ToUpperInvariant())
            .Select(r => (int?)r.Id)
            .FirstOrDefaultAsync();
    }

    /// <summary>
    /// تعیین نقش سازمانی کاربر در سازمان مقصد هنگام تخصیص/انتقال، بدون انتخاب صریح نقش.
    /// اولویت: نگاشت نقش‌های هویتی کاربر ← نقش سازمانی فعلی او در عضویت پیش‌فرضش ← نقش پیش‌فرض سازمان.
    /// این کار از پیش‌فرض شدن ناصحیح روی «مدیر سازمان» جلوگیری می‌کند.
    /// </summary>
    private async Task<int?> ResolveTransferOrganizationRoleIdAsync(User user, int targetOrganizationId)
    {
        var identityRoles = (await _identityService.GetUserRolesAsync(user)).ToList();
        var mappedRoleName = OrganizationRoleTemplates.ToOrganizationRoleName(identityRoles);

        if (!string.IsNullOrWhiteSpace(mappedRoleName))
        {
            var mappedRoleId = await GetRoleIdByNameAsync(targetOrganizationId, mappedRoleName!);
            if (mappedRoleId.HasValue)
            {
                return mappedRoleId;
            }
        }

        // نقش سازمانی فعلی کاربر از عضویت پیش‌فرض/اصلی‌اش استخراج می‌شود.
        var currentRoleName = await _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.UserId == user.Id
                        && m.Status != OrganizationMemberStatus.Removed
                        && m.OrganizationRoleId != null)
            .OrderByDescending(m => m.IsDefault)
            .ThenBy(m => m.JoinedAt)
            .Select(m => m.OrganizationRole!.Name)
            .FirstOrDefaultAsync();

        if (!string.IsNullOrWhiteSpace(currentRoleName))
        {
            var currentRoleId = await GetRoleIdByNameAsync(targetOrganizationId, currentRoleName!);
            if (currentRoleId.HasValue)
            {
                return currentRoleId;
            }
        }

        return await GetDefaultRoleIdAsync(targetOrganizationId);
    }

    private async Task<int?> GetRoleIdByNameAsync(int organizationId, string roleName)
    {
        var normalized = roleName.Trim().ToUpperInvariant();
        return await _db.OrganizationRoles
            .Where(r => r.OrganizationId == organizationId && r.NormalizedName == normalized)
            .Select(r => (int?)r.Id)
            .FirstOrDefaultAsync();
    }

    private async Task EnsureRoleBelongsToOrganizationAsync(int organizationId, int roleId)
    {
        var exists = await _db.OrganizationRoles
            .AnyAsync(r => r.Id == roleId && r.OrganizationId == organizationId);
        if (!exists)
        {
            throw new InvalidOperationException("نقش انتخابی متعلق به این سازمان نیست.");
        }
    }

    /// <summary>
    /// حذف (کنارگذاشتن) عضویت کاربر از سایر سازمان‌ها به‌جز سازمان هدف.
    /// عضویت‌هایی که کاربر در آن‌ها مالک سازمان است حفظ می‌شوند تا سازمان بدون مالک نماند.
    /// </summary>
    private async Task<int> DetachUserFromOtherOrganizationsAsync(string userId, int keepOrganizationId, string actorUserId)
    {
        var others = await _db.OrganizationMembers
            .Where(m => m.UserId == userId
                        && m.OrganizationId != keepOrganizationId
                        && m.Status != OrganizationMemberStatus.Removed)
            .ToListAsync();

        if (others.Count == 0)
        {
            return 0;
        }

        var now = DateTime.UtcNow;
        var detached = new List<OrganizationMember>();

        foreach (var other in others)
        {
            // مالکیت سازمان قابل جابه‌جایی نیست تا سازمان بدون مالک نماند.
            if (other.IsOwner)
            {
                continue;
            }

            other.Status = OrganizationMemberStatus.Removed;
            other.IsDefault = false;
            other.RemovedAt = now;
            other.UpdatedAt = now;
            detached.Add(other);

            var employee = await _db.EmployeeOrganizations
                .FirstOrDefaultAsync(e => e.OrganizationId == other.OrganizationId && e.UserId == userId);
            if (employee != null)
            {
                employee.Status = EmployeeCollaborationStatus.Terminated;
                employee.LeftAt = now;
                employee.UpdatedAt = now;
            }
        }

        if (detached.Count == 0)
        {
            return 0;
        }

        await _db.SaveChangesAsync();

        foreach (var other in detached)
        {
            await _audit.LogAsync(other.OrganizationId, "Transfer", "OrganizationMember", other.Id.ToString(),
                "انتقال کاربر به سازمان دیگر توسط مدیر ارشد سامانه", userId: actorUserId);
        }

        return detached.Count;
    }

    private async Task ClearOtherDefaultsAsync(string userId, int exceptMemberId)
    {
        var others = await _db.OrganizationMembers
            .Where(m => m.UserId == userId && m.IsDefault && m.Id != exceptMemberId)
            .ToListAsync();

        foreach (var other in others)
        {
            other.IsDefault = false;
        }
    }

    private async Task EnsureIdentityRoleAsync(string roleName)
    {
        if (!await _roleManager.RoleExistsAsync(roleName))
        {
            await _roleManager.CreateAsync(new IdentityRole(roleName));
        }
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
}
