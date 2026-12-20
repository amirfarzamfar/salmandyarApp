using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.MultiTenancy;

// ===================== Members =====================

public class OrganizationMemberQueryFilter
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public OrganizationMemberStatus? Status { get; set; }
    public int? OrganizationRoleId { get; set; }
    public bool? OnlyOwners { get; set; }
}

public class OrganizationMemberDto
{
    public int Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
    public string? NationalCode { get; set; }
    public int? OrganizationRoleId { get; set; }
    public string? RoleName { get; set; }
    public string? RoleDisplayName { get; set; }
    public string? JobTitle { get; set; }
    public OrganizationMemberStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public bool IsOwner { get; set; }
    public bool IsDefault { get; set; }
    public bool IsUserActive { get; set; }
    public DateTime JoinedAt { get; set; }
    public DateTime? RemovedAt { get; set; }
    public IReadOnlyList<string> Permissions { get; set; } = Array.Empty<string>();
}

public class AddOrganizationMemberDto
{
    /// <summary>شناسه کاربر موجود در پلتفرم. اگر خالی باشد از Identifier برای یافتن/ساخت استفاده می‌شود.</summary>
    public string? UserId { get; set; }

    /// <summary>ایمیل یا شماره موبایل برای یافتن کاربر موجود یا ارسال دعوت‌نامه.</summary>
    public string? Identifier { get; set; }

    public string? FullName { get; set; }
    public string? JobTitle { get; set; }
    public int? OrganizationRoleId { get; set; }
    public string? Department { get; set; }
    public string? EmployeeCode { get; set; }
    public bool SetAsDefault { get; set; }
    public bool SendInvitationIfNotFound { get; set; } = true;
    public string? Password { get; set; }

    /// <summary>
    /// در صورت نبود کاربر، حساب کاربری جدید با رمز عبور ساخته شود (به‌جای ارسال دعوت‌نامه).
    /// این گزینه برای «ایجاد کاربر ادمین سازمان» توسط Super Admin استفاده می‌شود.
    /// </summary>
    public bool CreateUserIfNotFound { get; set; }

    /// <summary>نام کاربر در هنگام ساخت حساب جدید.</summary>
    public string? FirstName { get; set; }

    /// <summary>نام خانوادگی کاربر در هنگام ساخت حساب جدید.</summary>
    public string? LastName { get; set; }

    /// <summary>آیا کاربر جدید مالک سازمان شود؟ (فقط Super Admin / مالک سازمان مجاز است)</summary>
    public bool IsOwner { get; set; }
}

public class AddOrganizationMemberResultDto
{
    public bool CreatedInvitation { get; set; }

    /// <summary>آیا حساب کاربری جدید برای این عضویت ساخته شد؟</summary>
    public bool CreatedUser { get; set; }

    public int? MemberId { get; set; }
    public string? UserId { get; set; }
    public int? InvitationId { get; set; }
    public string? InvitationToken { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class UpdateOrganizationMemberDto
{
    public int? OrganizationRoleId { get; set; }
    public string? JobTitle { get; set; }
    public OrganizationMemberStatus? Status { get; set; }
    public bool? IsDefault { get; set; }
    public bool? IsOwner { get; set; }
    public string? DirectPermissionKeysCsv { get; set; }
}

public class UpdateMemberStatusDto
{
    public bool IsActive { get; set; }
}

/// <summary>
/// تخصیص یا انتقال یک کاربر همراه با نقش سازمانی به یک سازمان دلخواه (فقط Super Admin).
/// این عملیات مستقل از سازمان فعال است و اجازه می‌دهد کاربر حتی از سازمان دیگری
/// (از جمله سازمان اصلی سالمندیار) به سازمان مقصد منتقل شود.
/// </summary>
public class AssignOrganizationToUserDto
{
    /// <summary>شناسه سازمان مقصد.</summary>
    public int OrganizationId { get; set; }

    /// <summary>نقش سازمانی کاربر در سازمان مقصد؛ در صورت خالی بودن، نقش پیش‌فرض سازمان انتخاب می‌شود.</summary>
    public int? OrganizationRoleId { get; set; }

    /// <summary>عنوان شغلی اختیاری کاربر در سازمان مقصد.</summary>
    public string? JobTitle { get; set; }

    /// <summary>
    /// در صورت فعال بودن، عضویت کاربر از سایر سازمان‌ها حذف می‌شود (انتقال کامل).
    /// مالکیت سازمان‌ها هرگز برداشته نمی‌شود تا سازمان بدون مالک نماند.
    /// </summary>
    public bool RemoveFromOtherOrganizations { get; set; }

    /// <summary>سازمان مقصد به‌عنوان سازمان پیش‌فرض کاربر تنظیم شود.</summary>
    public bool SetAsDefault { get; set; } = true;
}

// ===================== Roles =====================

public class OrganizationRoleDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsSystem { get; set; }
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; }
    public int SortOrder { get; set; }
    public int MemberCount { get; set; }
    public IReadOnlyList<string> Permissions { get; set; } = Array.Empty<string>();
}

public class UpsertOrganizationRoleDto
{
    public string Name { get; set; } = string.Empty;
    public string? DisplayName { get; set; }
    public string? Description { get; set; }
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }
    public List<string> Permissions { get; set; } = new();
}

public class PermissionCatalogDto
{
    public IReadOnlyList<PermissionGroupDto> Groups { get; set; } = Array.Empty<PermissionGroupDto>();
}

public class PermissionGroupDto
{
    public string Group { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? Description { get; set; }
    public IReadOnlyList<PermissionItemDto> Permissions { get; set; } = Array.Empty<PermissionItemDto>();
}

public class PermissionItemDto
{
    public string Key { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
}

// ===================== Invitations =====================

public class OrganizationInvitationQueryFilter
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public OrganizationInvitationStatus? Status { get; set; }
    public string? Search { get; set; }
}

public class OrganizationInvitationDto
{
    public int Id { get; set; }
    public string Identifier { get; set; } = string.Empty;
    public string? FullName { get; set; }
    public int? OrganizationRoleId { get; set; }
    public string? RoleDisplayName { get; set; }
    public string? JobTitle { get; set; }
    public OrganizationInvitationStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public string Token { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? AcceptedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
}

public class AcceptInvitationDto
{
    public string Token { get; set; } = string.Empty;
    public string? Password { get; set; }
    public string? FirstName { get; set; }
    public string? LastName { get; set; }
}

// ===================== Organization Managers (Super Admin) =====================

/// <summary>فیلتر فهرست مدیران و ادمین‌های سازمان‌ها (مخصوص Super Admin).</summary>
public class OrganizationManagerQueryFilter
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public int? OrganizationId { get; set; }

    /// <summary>وضعیت حساب کاربری (فعال/غیرفعال).</summary>
    public bool? IsActive { get; set; }

    /// <summary>فقط مالکان سازمان.</summary>
    public bool? OnlyOwners { get; set; }

    /// <summary>نام نقش سازمانی (OrganizationOwner / OrganizationAdmin).</summary>
    public string? RoleName { get; set; }
}

/// <summary>پیوند مدیر به یک سازمان مشخص.</summary>
public class OrganizationManagerLinkDto
{
    public int MemberId { get; set; }
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public OrganizationType OrganizationType { get; set; }
    public string OrganizationTypeTitle { get; set; } = string.Empty;
    public int? OrganizationRoleId { get; set; }
    public string? RoleName { get; set; }
    public string? RoleDisplayName { get; set; }
    public string? JobTitle { get; set; }
    public bool IsOwner { get; set; }
    public OrganizationMemberStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public DateTime JoinedAt { get; set; }
    public IReadOnlyList<string> Permissions { get; set; } = Array.Empty<string>();
}

/// <summary>ردیف مدیر/ادمین سازمان در فهرست سراسری.</summary>
public class OrganizationManagerListItemDto
{
    public string UserId { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? NationalCode { get; set; }
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }
    public bool IsActive { get; set; }
    public bool IsLocked { get; set; }
    public DateTime? LastLoginDate { get; set; }
    public List<string> IdentityRoles { get; set; } = new();
    public int ManagerOrganizationCount { get; set; }
    public List<OrganizationManagerLinkDto> Organizations { get; set; } = new();
}

/// <summary>جزئیات مدیر سازمان (شامل حساب، نقش‌ها و دسترسی‌های سازمانی).</summary>
public class OrganizationManagerDetailDto : OrganizationManagerListItemDto
{
}

/// <summary>تغییر وضعیت فعال/غیرفعال حساب کاربری مدیر.</summary>
public class UpdateOrganizationManagerAccountDto
{
    public bool IsActive { get; set; }
    public string? Reason { get; set; }
}

/// <summary>ریست رمز عبور مدیر توسط Super Admin.</summary>
public class ResetOrganizationManagerPasswordDto
{
    public string NewPassword { get; set; } = string.Empty;
}

/// <summary>ویرایش اطلاعات پایه پرونده مدیر سازمان توسط Super Admin.</summary>
public class UpdateOrganizationManagerProfileDto
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? NationalCode { get; set; }
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }
}

/// <summary>ویرایش دسترسی سازمانی یک مدیر (نقش، مالکیت و مجوزهای مستقیم) در یک سازمان.</summary>
public class UpdateOrganizationManagerAccessDto
{
    public int? OrganizationRoleId { get; set; }
    public bool? IsOwner { get; set; }
    public string? DirectPermissionKeysCsv { get; set; }
}

// ===================== Audit =====================

public class OrganizationAuditQueryFilter
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Action { get; set; }
    public string? EntityName { get; set; }
    public string? UserId { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public class OrganizationAuditLogDto
{
    public long Id { get; set; }
    public int? OrganizationId { get; set; }
    public string? OrganizationName { get; set; }
    public string? UserId { get; set; }
    public string? UserDisplayName { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? EntityName { get; set; }
    public string? EntityId { get; set; }
    public string? Description { get; set; }
    public bool IsImpersonation { get; set; }
    public string? ImpersonationReason { get; set; }
    public string? IpAddress { get; set; }
    public DateTime OccurredAt { get; set; }
}
