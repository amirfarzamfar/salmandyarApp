using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.MultiTenancy;

// ===================== Organization =====================

public class OrganizationQueryFilter
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Name { get; set; }
    public OrganizationType? Type { get; set; }
    public OrganizationStatus? Status { get; set; }
    public string? City { get; set; }
    public int? SubscriptionPlanId { get; set; }
    public DateTime? CreatedFrom { get; set; }
    public DateTime? CreatedTo { get; set; }
    public bool? SubscriptionExpiringSoon { get; set; }
    public string? SortBy { get; set; }
    public bool SortDescending { get; set; } = true;
}

public class OrganizationListItemDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public OrganizationType Type { get; set; }
    public string TypeTitle { get; set; } = string.Empty;
    public OrganizationStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? Province { get; set; }
    public string? ContactEmail { get; set; }
    public string? ContactPhone { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public string? OwnerUserId { get; set; }
    public string? OwnerName { get; set; }
    public string? LogoUrl { get; set; }
    public string? PrimaryColor { get; set; }
    public string? SubscriptionPlanName { get; set; }
    public int? SubscriptionPlanId { get; set; }
    public SubscriptionStatus? SubscriptionStatus { get; set; }
    public DateTime? SubscriptionEndDate { get; set; }
    public int PatientCount { get; set; }
    public int EmployeeCount { get; set; }
}

public class OrganizationLookupDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public OrganizationType Type { get; set; }
    public string TypeTitle { get; set; } = string.Empty;
}

public class OrganizationDetailDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public OrganizationType Type { get; set; }
    public string TypeTitle { get; set; } = string.Empty;
    public OrganizationStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? Province { get; set; }
    public string? Address { get; set; }
    public string? ContactEmail { get; set; }
    public string? ContactPhone { get; set; }
    public string? Description { get; set; }
    public string? RegistrationNumber { get; set; }
    public string? OwnerUserId { get; set; }
    public OrganizationOwnerDto? Owner { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? SuspendedAt { get; set; }
    public string? SuspensionReason { get; set; }
    public DateTime? RejectedAt { get; set; }
    public string? RejectionReason { get; set; }
    public OrganizationBrandingDto Branding { get; set; } = new();
    public OrganizationSettingsDto Settings { get; set; } = new();
    public OrganizationSubscriptionSummaryDto? Subscription { get; set; }
    public OrganizationUsageSummaryDto Usage { get; set; } = new();
    public int MemberCount { get; set; }
    public int PatientCount { get; set; }
    public int EmployeeCount { get; set; }
}

public class OrganizationOwnerDto
{
    public string UserId { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
}

public class CreateOrganizationDto
{
    public string Name { get; set; } = string.Empty;
    public string? Slug { get; set; }
    public OrganizationType Type { get; set; } = OrganizationType.NursingInstitute;
    public string? City { get; set; }
    public string? Province { get; set; }
    public string? Address { get; set; }
    public string? ContactEmail { get; set; }
    public string? ContactPhone { get; set; }
    public string? Description { get; set; }
    public string? RegistrationNumber { get; set; }

    /// <summary>شناسه کاربر مدیر سازمان (اختیاری). در صورت خالی بودن، خود کاربر جاری مالک می‌شود.</summary>
    public string? OwnerUserId { get; set; }

    /// <summary>پلن اشتراک اولیه (اختیاری).</summary>
    public int? SubscriptionPlanId { get; set; }

    /// <summary>فعال‌سازی سازمان در همان لحظه ایجاد (فقط Super Admin).</summary>
    public bool ActivateImmediately { get; set; } = true;
}

public class UpdateOrganizationDto
{
    public string Name { get; set; } = string.Empty;
    public OrganizationType Type { get; set; }
    public string? City { get; set; }
    public string? Province { get; set; }
    public string? Address { get; set; }
    public string? ContactEmail { get; set; }
    public string? ContactPhone { get; set; }
    public string? Description { get; set; }
    public string? RegistrationNumber { get; set; }
    public bool IsActive { get; set; } = true;
}

public class OrganizationActionDto
{
    public string? Reason { get; set; }
}

public class OrganizationBrandingDto
{
    public string? DisplayName { get; set; }
    public string? LogoUrl { get; set; }
    public string? FaviconUrl { get; set; }
    public string? LoginBackgroundUrl { get; set; }
    public string PrimaryColor { get; set; } = "#0f766e";
    public string SecondaryColor { get; set; } = "#0ea5e9";
    public string AccentColor { get; set; } = "#14b8a6";
    public string? SupportPhone { get; set; }
    public string? SupportEmail { get; set; }
    public string? WebsiteUrl { get; set; }
}

public class OrganizationSettingsDto
{
    public string DefaultCulture { get; set; } = "fa-IR";
    public string TimeZone { get; set; } = "Asia/Tehran";
    public bool AllowPublicRegistration { get; set; } = true;
    public bool AutoApprovePatients { get; set; } = true;
    public bool EnforceTwoFactorForAdmins { get; set; }
    public int DefaultAppointmentDurationMinutes { get; set; } = 30;
}

public class OrganizationUsageSummaryDto
{
    public int PatientCount { get; set; }
    public int MaxPatients { get; set; }
    public int EmployeeCount { get; set; }
    public int MaxEmployees { get; set; }
    public int ManagerCount { get; set; }
    public int MaxManagers { get; set; }
    public long StorageUsedBytes { get; set; }
    public int MaxStorageMb { get; set; }
}

// ===================== Module entitlement =====================

public class OrganizationModuleStateDto
{
    public string Key { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string Group { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public bool IsCore { get; set; }
    public int SortOrder { get; set; }

    /// <summary>سطح ۱: آیا ماژول در پلن اشتراک سازمان گنجانده شده است؟</summary>
    public bool IncludedInPlan { get; set; }

    /// <summary>سطح ۲: آیا ماژول برای این سازمان فعال است؟</summary>
    public bool EnabledForOrganization { get; set; }

    /// <summary>آیا Super Admin این وضعیت را قفل کرده است؟</summary>
    public bool IsLocked { get; set; }

    /// <summary>سطح ۳: آیا کاربر جاری مجوز استفاده دارد؟</summary>
    public bool UserHasAccess { get; set; }

    /// <summary>آیا ماژول در نهایت برای کاربر قابل استفاده است؟</summary>
    public bool IsEffective => EnabledForOrganization && UserHasAccess;
}

public class SetModuleStateDto
{
    public bool IsEnabled { get; set; }
    public string? Notes { get; set; }
}

/// <summary>وضعیت یک زیرآیتم (زیرمنو) نوار ابزار کناری برای یک سازمان.</summary>
public class OrganizationSidebarSubItemStateDto
{
    public string Key { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public int SortOrder { get; set; }

    /// <summary>وضعیت مؤثر فعلی (با اعمال بازنویسی سازمان در صورت وجود).</summary>
    public bool IsEnabled { get; set; }

    /// <summary>مقدار پیش‌فرض سیستم برای این زیرآیتم.</summary>
    public bool IsDefaultEnabled { get; set; }
}

/// <summary>وضعیت یک آیتم نوار ابزار کناری (ماژول) به همراه زیرمنوهای آن برای یک سازمان.</summary>
public class OrganizationSidebarItemStateDto
{
    public string Key { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string Group { get; set; } = string.Empty;
    public int SortOrder { get; set; }

    /// <summary>وضعیت مؤثر فعلی (با اعمال بازنویسی سازمان در صورت وجود).</summary>
    public bool IsEnabled { get; set; }

    /// <summary>مقدار پیش‌فرض سیستم برای این آیتم.</summary>
    public bool IsDefaultEnabled { get; set; }

    /// <summary>زیرمنوهای این ماژول.</summary>
    public IReadOnlyList<OrganizationSidebarSubItemStateDto> SubItems { get; set; } = Array.Empty<OrganizationSidebarSubItemStateDto>();
}

/// <summary>درخواست تغییر وضعیت یک آیتم نوار ابزار کناری.</summary>
public class SetSidebarItemStateDto
{
    public bool IsEnabled { get; set; }
}

// ===================== Branding / Tenant bootstrap =====================

public class TenantBrandingDto
{
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public string OrganizationSlug { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? LogoUrl { get; set; }
    public string? FaviconUrl { get; set; }
    public string? LoginBackgroundUrl { get; set; }
    public string PrimaryColor { get; set; } = "#0f766e";
    public string SecondaryColor { get; set; } = "#0ea5e9";
    public string AccentColor { get; set; } = "#14b8a6";
    public string? SupportPhone { get; set; }
    public string? SupportEmail { get; set; }
    public string? WebsiteUrl { get; set; }
    public string OrganizationType { get; set; } = string.Empty;
    public string SubscriptionStatus { get; set; } = string.Empty;
    public IReadOnlyList<OrganizationModuleStateDto> Modules { get; set; } = Array.Empty<OrganizationModuleStateDto>();
}

public class MyOrganizationDto
{
    public int OrganizationId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public OrganizationType Type { get; set; }
    public string? LogoUrl { get; set; }
    public string? PrimaryColor { get; set; }
    public string? RoleName { get; set; }
    public string? JobTitle { get; set; }
    public bool IsOwner { get; set; }
    public bool IsDefault { get; set; }
    public bool IsCurrent { get; set; }
    public OrganizationMemberStatus Status { get; set; }
    public OrganizationStatus OrganizationStatus { get; set; }
}

public class SwitchOrganizationDto
{
    public int OrganizationId { get; set; }

    /// <summary>فقط برای Super Admin — ورود مدیریتی با ثبت دلیل.</summary>
    public bool Impersonate { get; set; }
    public string? Reason { get; set; }
}

public class SwitchOrganizationResultDto
{
    public string Token { get; set; } = string.Empty;
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public string OrganizationSlug { get; set; } = string.Empty;
    public string? RoleName { get; set; }
    public TenantBrandingDto Branding { get; set; } = new();
}
