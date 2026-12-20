using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.MultiTenancy;

namespace Salmandyar.Application.Services.MultiTenancy;

/// <summary>مدیریت سازمان‌ها توسط Super Admin.</summary>
public interface IOrganizationService
{
    Task<PagedResponse<OrganizationListItemDto>> GetPagedAsync(OrganizationQueryFilter filter);
    Task<OrganizationDetailDto?> GetByIdAsync(int id);
    Task<IReadOnlyList<OrganizationLookupDto>> GetLookupAsync();
    Task<OrganizationDetailDto> CreateAsync(CreateOrganizationDto dto, string actorUserId);
    Task<OrganizationDetailDto> UpdateAsync(int id, UpdateOrganizationDto dto, string actorUserId);
    Task<OrganizationDetailDto> ApproveAsync(int id, string actorUserId);
    Task<OrganizationDetailDto> RejectAsync(int id, string reason, string actorUserId);
    Task<OrganizationDetailDto> SuspendAsync(int id, string reason, string actorUserId);
    Task<OrganizationDetailDto> ActivateAsync(int id, string actorUserId);

    /// <summary>
    /// حذف سازمان توسط Super Admin. مدیریت سازمان حذف می‌شود اما داده بیماران و پرسنل حفظ می‌گردد.
    /// در صورت وجود سوابق مالی، سازمان بایگانی (غیرفعال) می‌شود تا سابقه مالی آسیب نبیند.
    /// </summary>
    Task<string> DeleteAsync(int id, string actorUserId);

    Task<OrganizationPerformanceDto> GetPerformanceAsync(int id);

    Task<OrganizationBrandingDto> GetBrandingAsync(int organizationId);
    Task<OrganizationBrandingDto> UpdateBrandingAsync(int organizationId, OrganizationBrandingDto dto, string actorUserId);
    Task<OrganizationSettingsDto> UpdateSettingsAsync(int organizationId, OrganizationSettingsDto dto, string actorUserId);

    Task<SuperAdminDashboardDto> GetSuperAdminDashboardAsync();
}

/// <summary>مدیریت اعضای سازمان (پرسنل).</summary>
public interface IOrganizationMemberService
{
    Task<PagedResponse<OrganizationMemberDto>> GetPagedAsync(int organizationId, OrganizationMemberQueryFilter filter);
    Task<OrganizationMemberDto?> GetByIdAsync(int organizationId, int memberId);
    Task<AddOrganizationMemberResultDto> AddAsync(int organizationId, AddOrganizationMemberDto dto, string actorUserId);

    /// <summary>
    /// تخصیص یا انتقال کاربر (همراه با نقش سازمانی) به سازمان دلخواه توسط Super Admin.
    /// برخلاف <see cref="AddAsync"/> که به سازمان مسیر جاری محدود است، این متد مستقل از سازمان فعال
    /// عمل می‌کند و اجازه می‌دهد کاربر حتی از سازمان دیگری به سازمان مقصد منتقل شود.
    /// </summary>
    Task<AddOrganizationMemberResultDto> AssignUserToOrganizationAsync(string userId, AssignOrganizationToUserDto dto, string actorUserId);
    Task<OrganizationMemberDto> UpdateAsync(int organizationId, int memberId, UpdateOrganizationMemberDto dto, string actorUserId);
    Task RemoveAsync(int organizationId, int memberId, string actorUserId);
    Task<OrganizationMemberDto> SetStatusAsync(int organizationId, int memberId, bool isActive, string actorUserId);

    Task<PagedResponse<OrganizationInvitationDto>> GetInvitationsAsync(int organizationId, OrganizationInvitationQueryFilter filter);
    Task<OrganizationInvitationDto> CreateInvitationAsync(int organizationId, AddOrganizationMemberDto dto, string actorUserId);
    Task RevokeInvitationAsync(int organizationId, int invitationId, string actorUserId);
    Task<AcceptInvitationResultDto> AcceptInvitationAsync(AcceptInvitationDto dto, string? currentUserId);

    Task<IReadOnlyList<MyOrganizationDto>> GetMyOrganizationsAsync(string userId, int? currentOrganizationId);
}

public class AcceptInvitationResultDto
{
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public bool UserCreated { get; set; }
    public string Message { get; set; } = string.Empty;
}

/// <summary>مدیریت نقش‌ها و مجوزهای سازمان.</summary>
public interface IOrganizationRoleService
{
    Task<IReadOnlyList<OrganizationRoleDto>> GetRolesAsync(int organizationId);
    Task<OrganizationRoleDto?> GetRoleAsync(int organizationId, int roleId);
    Task<OrganizationRoleDto> CreateRoleAsync(int organizationId, UpsertOrganizationRoleDto dto, string actorUserId);
    Task<OrganizationRoleDto> UpdateRoleAsync(int organizationId, int roleId, UpsertOrganizationRoleDto dto, string actorUserId);
    Task DeleteRoleAsync(int organizationId, int roleId, string actorUserId);
    PermissionCatalogDto GetPermissionCatalog();
}

/// <summary>کنترل فعال/غیرفعال بودن آیتم‌های نوار ابزار کناری (سایدبار) پنل ادمین برای هر سازمان.</summary>
public interface ISidebarEntitlementService
{
    /// <summary>فهرست کامل آیتم‌های سایدبار به همراه وضعیت مؤثر برای سازمان.</summary>
    Task<IReadOnlyList<OrganizationSidebarItemStateDto>> GetOrganizationSidebarAsync(int organizationId);

    /// <summary>فهرست کلید آیتم‌های فعال سازمان (مورد استفاده سایدبار فرانت‌اند).</summary>
    Task<IReadOnlyList<string>> GetEnabledSidebarKeysAsync(int organizationId, CancellationToken cancellationToken = default);

    Task<OrganizationSidebarItemStateDto> SetSidebarItemStateAsync(int organizationId, string itemKey, SetSidebarItemStateDto dto, string actorUserId);

    Task InvalidateCacheAsync(int organizationId);
}

/// <summary>مدیریت پلن‌های اشتراک.</summary>
public interface ISubscriptionPlanService
{
    Task<IReadOnlyList<SubscriptionPlanDto>> GetAllAsync(bool includeInactive = false);

    /// <summary>پلن‌های فعال قابل انتخاب برای درخواست اشتراک (بدون نیاز به دسترسی Super Admin).</summary>
    Task<IReadOnlyList<SubscriptionPlanDto>> GetActivePlansAsync();

    Task<SubscriptionPlanDto?> GetByIdAsync(int id);
    Task<SubscriptionPlanDto> CreateAsync(UpsertSubscriptionPlanDto dto, string actorUserId);
    Task<SubscriptionPlanDto> UpdateAsync(int id, UpsertSubscriptionPlanDto dto, string actorUserId);
    Task DeleteAsync(int id, string actorUserId);

    /// <summary>کاتالوگ ماژول‌های ممکن (آیتم‌های سایدبار) برای انتخاب در پلن.</summary>
    IReadOnlyList<SubscriptionPlanModuleDto> GetModuleCatalog();
}

/// <summary>مدیریت اشتراک سازمان، ظرفیت، پرداخت و کمیسیون.</summary>
public interface IOrganizationSubscriptionService
{
    Task<OrganizationSubscriptionDto?> GetCurrentAsync(int organizationId);
    Task<OrganizationSubscriptionDto> CreateOrActivateAsync(int organizationId, CreateOrganizationSubscriptionDto dto, string actorUserId);
    Task<OrganizationSubscriptionDto> RenewAsync(int organizationId, RenewSubscriptionDto dto, string actorUserId);
    Task<OrganizationSubscriptionDto> ChangePlanAsync(int organizationId, ChangeSubscriptionPlanDto dto, string actorUserId);
    Task<OrganizationSubscriptionDto> SuspendAsync(int organizationId, string reason, string actorUserId);
    Task<OrganizationSubscriptionDto> CancelAsync(int organizationId, string reason, string actorUserId);
    Task<OrganizationSubscriptionDto> AddCapacityAsync(int organizationId, AddCapacityDto dto, string actorUserId);
    Task<SubscriptionPaymentDto> RecordPaymentAsync(int organizationId, RecordSubscriptionPaymentDto dto, string actorUserId);

    Task<CapacityCheckResultDto> CheckCapacityAsync(int organizationId, string metricKey, int additional = 1);
    Task EnsureCapacityAsync(int organizationId, string metricKey, int additional = 1);

    Task<OrganizationUsageSummaryDto> GetUsageAsync(int organizationId);

    /// <summary>پردازش اشتراک‌های منقضی‌شده و ورود به دوره مهلت تمدید.</summary>
    Task<int> ProcessExpirationsAsync(CancellationToken cancellationToken = default);
}

/// <summary>
/// درخواست اشتراک سازمان‌ها. سازمان‌ها فقط می‌توانند پلن‌های فعال را مشاهده و درخواست ثبت/لغو کنند؛
/// بررسی و تأیید/رد درخواست‌ها در اختیار Super Admin است.
/// </summary>
public interface IOrganizationSubscriptionRequestService
{
    /// <summary>پلن‌های فعال قابل انتخاب برای درخواست (برای اعضای سازمان و Super Admin).</summary>
    Task<IReadOnlyList<SubscriptionPlanDto>> GetRequestablePlansAsync();

    /// <summary>فهرست درخواست‌ها. در صورت تعیین OrganizationId فقط همان سازمان؛ در غیر این صورت همه (Super Admin).</summary>
    Task<PagedResponse<SubscriptionRequestDto>> GetRequestsAsync(SubscriptionRequestQueryFilter filter);

    Task<SubscriptionRequestDto> CreateAsync(int organizationId, CreateSubscriptionRequestDto dto, string actorUserId);

    Task<SubscriptionRequestDto> CancelAsync(int organizationId, int requestId, string actorUserId);

    Task<SubscriptionRequestDto> ApproveAsync(int requestId, ReviewSubscriptionRequestDto dto, string actorUserId);

    Task<SubscriptionRequestDto> RejectAsync(int requestId, ReviewSubscriptionRequestDto dto, string actorUserId);
}

/// <summary>مدیریت مالی و کمیسیون.</summary>
public interface IOrganizationFinanceService
{
    Task<PagedResponse<OrganizationTransactionDto>> GetTransactionsAsync(OrganizationTransactionQueryFilter filter);
    Task<OrganizationFinancialSummaryDto> GetSummaryAsync(int organizationId);
    Task<IReadOnlyList<OrganizationFinancialSummaryDto>> GetAllSummariesAsync();

    Task<IReadOnlyList<OrganizationCommissionDto>> GetCommissionsAsync(int organizationId);
    Task<OrganizationCommissionDto> UpsertCommissionAsync(int organizationId, int? commissionId, UpsertOrganizationCommissionDto dto, string actorUserId);
    Task<OrganizationCommissionDto> SettleCommissionAsync(int organizationId, int commissionId, decimal amount, string actorUserId);
    Task RecordTransactionAsync(int organizationId, Domain.Enums.OrganizationTransactionType type, Domain.Enums.TransactionDirection direction, decimal amount, string? description, string? idempotencyKey, string? actorUserId = null, long? subscriptionPaymentId = null);
}

/// <summary>ثبت و مشاهده Audit سازمانی.</summary>
public interface IOrganizationAuditService
{
    Task LogAsync(int? organizationId, string action, string? entityName, string? entityId, string? description,
        bool isImpersonation = false, string? impersonationReason = null, string? metadataJson = null,
        string? userId = null, string? userDisplayName = null);

    Task<PagedResponse<OrganizationAuditLogDto>> GetPagedAsync(int? organizationId, OrganizationAuditQueryFilter filter);
}

/// <summary>نمایش سراسری بیماران و پرسنل برای Super Admin.</summary>
public interface IGlobalDirectoryService
{
    Task<PagedResponse<GlobalPatientListItemDto>> GetPatientsAsync(GlobalPatientQueryFilter filter);
    Task<GlobalPatientDetailDto?> GetPatientAsync(int careRecipientId);
    Task<PagedResponse<GlobalEmployeeListItemDto>> GetEmployeesAsync(GlobalEmployeeQueryFilter filter);
    Task<GlobalEmployeeListItemDto?> GetEmployeeAsync(string userId);
}

/// <summary>
/// مدیریت سراسری مدیران و ادمین‌های سازمان‌ها برای Super Admin.
/// فقط کاربرانی نمایش داده می‌شوند که در دست‌کم یک سازمان نقش مالک یا مدیر سازمان دارند،
/// و کنترل حساب کاربری و دسترسی سازمانی آن‌ها امکان‌پذیر است.
/// </summary>
public interface IOrganizationManagerDirectoryService
{
    Task<PagedResponse<OrganizationManagerListItemDto>> GetManagersAsync(OrganizationManagerQueryFilter filter);
    Task<OrganizationManagerDetailDto?> GetManagerAsync(string userId);
    Task<OrganizationManagerDetailDto> UpdateManagerAsync(string userId, UpdateOrganizationManagerProfileDto dto, string actorUserId);
    Task<OrganizationManagerDetailDto> UpdateAccountStatusAsync(string userId, UpdateOrganizationManagerAccountDto dto, string actorUserId);
    Task ResetPasswordAsync(string userId, ResetOrganizationManagerPasswordDto dto, string actorUserId);
    Task ForceLogoutAsync(string userId, string actorUserId);
    Task<OrganizationManagerDetailDto> UpdateOrganizationAccessAsync(string userId, int organizationId, UpdateOrganizationManagerAccessDto dto, string actorUserId);

    /// <summary>حذف کامل کاربر مدیر سازمان توسط Super Admin.</summary>
    Task DeleteManagerAsync(string userId, string actorUserId);
}

/// <summary>Context سازمان و برندینگ برای پنل سازمانی.</summary>
public interface ITenantService
{
    Task<TenantBrandingDto?> GetBrandingBySlugAsync(string slug);
    Task<SwitchOrganizationResultDto> SwitchAsync(SwitchOrganizationDto dto, string userId, string? ipAddress, string? userAgent);
}
