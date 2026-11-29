using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.MultiTenancy;

// ===================== Subscription Plans =====================

public class SubscriptionPlanDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal Price { get; set; }
    public BillingPeriod BillingPeriod { get; set; }
    public string BillingPeriodTitle { get; set; } = string.Empty;
    public int MaxPatients { get; set; }
    public int MaxEmployees { get; set; }
    public int MaxManagers { get; set; }
    public int MaxStorageMb { get; set; }
    public int TrialDays { get; set; }
    public int RenewalGraceDays { get; set; }
    public bool IsCustom { get; set; }
    public bool IsActive { get; set; }
    public string? SupportTier { get; set; }
    public string? FeatureHighlights { get; set; }
    public int SortOrder { get; set; }
    public int SubscriberCount { get; set; }
    public List<SubscriptionPlanModuleDto> Modules { get; set; } = new();
}

public class SubscriptionPlanModuleDto
{
    public string ModuleKey { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public bool IsIncluded { get; set; }
}

public class UpsertSubscriptionPlanDto
{
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal Price { get; set; }
    public BillingPeriod BillingPeriod { get; set; } = BillingPeriod.Monthly;
    public int MaxPatients { get; set; }
    public int MaxEmployees { get; set; }
    public int MaxManagers { get; set; }
    public int MaxStorageMb { get; set; }
    public int TrialDays { get; set; }
    public int RenewalGraceDays { get; set; } = 7;
    public bool IsCustom { get; set; }
    public bool IsActive { get; set; } = true;
    public string? SupportTier { get; set; }
    public string? FeatureHighlights { get; set; }
    public int SortOrder { get; set; }

    /// <summary>ماژول‌های موجود در پلن. در صورت null بودن، همه ماژول‌های غیرهسته گنجانده نمی‌شوند.</summary>
    public List<string>? IncludedModules { get; set; }
}

// ===================== Organization Subscription =====================

public class OrganizationSubscriptionSummaryDto
{
    public int? Id { get; set; }
    public int? SubscriptionPlanId { get; set; }
    public string? PlanName { get; set; }
    public SubscriptionStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public DateTime? TrialEndDate { get; set; }
    public DateTime? GraceEndDate { get; set; }
    public bool AutoRenew { get; set; }
    public decimal DiscountPercent { get; set; }
    public string? CouponCode { get; set; }
    public decimal? PriceOverride { get; set; }
    public decimal EffectivePrice { get; set; }
    public int ExtraPatientCapacity { get; set; }
    public int ExtraEmployeeCapacity { get; set; }
    public int DaysRemaining { get; set; }
    public bool IsExpired { get; set; }
    public bool InGracePeriod { get; set; }
}

public class OrganizationSubscriptionDto : OrganizationSubscriptionSummaryDto
{
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public List<SubscriptionPaymentDto> Payments { get; set; } = new();
}

public class CreateOrganizationSubscriptionDto
{
    public int SubscriptionPlanId { get; set; }
    public DateTime? StartDate { get; set; }
    public bool StartWithTrial { get; set; }
    public decimal DiscountPercent { get; set; }
    public string? CouponCode { get; set; }
    public decimal? PriceOverride { get; set; }
    public bool AutoRenew { get; set; }
}

// ===================== Organization Subscription Requests =====================

public class SubscriptionRequestDto
{
    public int Id { get; set; }
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public int SubscriptionPlanId { get; set; }
    public string PlanName { get; set; } = string.Empty;
    public SubscriptionRequestStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public string RequestedByUserId { get; set; } = string.Empty;
    public string? RequestedByName { get; set; }
    public string? Note { get; set; }
    public string? ReviewNote { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateSubscriptionRequestDto
{
    public int SubscriptionPlanId { get; set; }
    public string? Note { get; set; }
}

public class SubscriptionRequestQueryFilter
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public int? OrganizationId { get; set; }
    public SubscriptionRequestStatus? Status { get; set; }
}

public class ReviewSubscriptionRequestDto
{
    /// <summary>یادداشت بررسی‌کننده.</summary>
    public string? ReviewNote { get; set; }

    /// <summary>در صورت تأیید، آیا اشتراک به‌صورت فوری فعال‌سازی شود؟</summary>
    public bool ActivateSubscription { get; set; } = true;

    /// <summary>در صورت فعال‌سازی، آیا با دوره آزمایشی شروع شود؟</summary>
    public bool StartWithTrial { get; set; }
}

public class RenewSubscriptionDto
{
    public int? BillingPeriod { get; set; }
    public decimal DiscountPercent { get; set; }
    public string? CouponCode { get; set; }
    public decimal? AmountOverride { get; set; }
    public string? Notes { get; set; }
}

public class ChangeSubscriptionPlanDto
{
    public int NewPlanId { get; set; }
    public bool Prorate { get; set; } = true;
    public decimal DiscountPercent { get; set; }
    public string? Reason { get; set; }
}

public class RecordSubscriptionPaymentDto
{
    public decimal Amount { get; set; }
    public decimal DiscountAmount { get; set; }
    public string Currency { get; set; } = "IRT";
    public string Method { get; set; } = "manual";
    public string? ReferenceNumber { get; set; }
    public string? CouponCode { get; set; }
    public DateTime? PaymentDate { get; set; }
    public string? Notes { get; set; }

    /// <summary>کلید یکتای جلوگیری از ثبت تکراری. در صورت ارسال مجدد، تراکنش تکراری ثبت نمی‌شود.</summary>
    public string? IdempotencyKey { get; set; }
}

public class AddCapacityDto
{
    public int ExtraPatientCapacity { get; set; }
    public int ExtraEmployeeCapacity { get; set; }
    public decimal? ChargedAmount { get; set; }
    public string? Notes { get; set; }
}

public class SubscriptionPaymentDto
{
    public int Id { get; set; }
    public decimal Amount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal NetAmount { get; set; }
    public string Currency { get; set; } = string.Empty;
    public SubscriptionPaymentStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public string Method { get; set; } = string.Empty;
    public string? ReferenceNumber { get; set; }
    public DateTime PeriodStart { get; set; }
    public DateTime PeriodEnd { get; set; }
    public DateTime PaymentDate { get; set; }
    public string? Notes { get; set; }
}

public class CapacityCheckResultDto
{
    public bool Allowed { get; set; }
    public string MetricKey { get; set; } = string.Empty;
    public int Current { get; set; }
    public int Limit { get; set; }
    public int Remaining { get; set; }
    public string Message { get; set; } = string.Empty;
    public bool CanPurchaseMore { get; set; } = true;
}

// ===================== Finance =====================

public class OrganizationTransactionDto
{
    public long Id { get; set; }
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public OrganizationTransactionType Type { get; set; }
    public string TypeTitle { get; set; } = string.Empty;
    public TransactionDirection Direction { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime OccurredAt { get; set; }
}

public class OrganizationTransactionQueryFilter
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public int? OrganizationId { get; set; }
    public OrganizationTransactionType? Type { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public class OrganizationCommissionDto
{
    public int Id { get; set; }
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public decimal CommissionPercent { get; set; }
    public string CalculationBase { get; set; } = string.Empty;
    public string? ApplicableServiceKeysCsv { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool IsActive { get; set; }
    public CommissionSettlementStatus SettlementStatus { get; set; }
    public string SettlementStatusTitle { get; set; } = string.Empty;
    public decimal AccruedAmount { get; set; }
    public decimal SettledAmount { get; set; }
    public decimal OutstandingAmount { get; set; }
    public string? Notes { get; set; }
}

public class UpsertOrganizationCommissionDto
{
    public string Title { get; set; } = string.Empty;
    public decimal CommissionPercent { get; set; }
    public string CalculationBase { get; set; } = "ServiceAmount";
    public string? ApplicableServiceKeysCsv { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool IsActive { get; set; } = true;
    public string? Notes { get; set; }
}

public class OrganizationFinancialSummaryDto
{
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public decimal TotalSubscriptionRevenue { get; set; }
    public decimal TotalCommissionAccrued { get; set; }
    public decimal TotalCommissionSettled { get; set; }
    public decimal OutstandingCommission { get; set; }
    public decimal OutstandingDebt { get; set; }
    public int PaymentCount { get; set; }
    public DateTime? LastPaymentDate { get; set; }
}

// ===================== Super Admin Dashboard =====================

public class SuperAdminDashboardDto
{
    public int TotalOrganizations { get; set; }
    public int ActiveOrganizations { get; set; }
    public int PendingOrganizations { get; set; }
    public int SuspendedOrganizations { get; set; }
    public int ActiveSubscriptions { get; set; }
    public int ExpiredSubscriptions { get; set; }
    public int TrialSubscriptions { get; set; }
    public int TotalPatients { get; set; }
    public int TotalEmployees { get; set; }
    public int ActiveUsers { get; set; }
    public decimal SubscriptionRevenue { get; set; }
    public decimal CommissionRevenue { get; set; }
    public decimal OutstandingDebt { get; set; }
    public int NewOrganizationsLast30Days { get; set; }
    public List<OrganizationGrowthPointDto> Growth { get; set; } = new();
    public List<OrganizationTypeBreakdownDto> TypeBreakdown { get; set; } = new();
}

public class OrganizationGrowthPointDto
{
    public string Period { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class OrganizationTypeBreakdownDto
{
    public OrganizationType Type { get; set; }
    public string TypeTitle { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class OrganizationPerformanceDto
{
    public int OrganizationId { get; set; }
    public int PatientCount { get; set; }
    public int ActivePatientCount { get; set; }
    public int EmployeeCount { get; set; }
    public int MemberCount { get; set; }
    public int NursingReportCount { get; set; }
    public int ServiceRequestCount { get; set; }
    public int VitalSignCount { get; set; }
    public DateTime? LastActivityAt { get; set; }
}

// ===================== Global directory =====================

public class GlobalPatientQueryFilter
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public int? OrganizationId { get; set; }
    public OrganizationType? OrganizationType { get; set; }
    public PatientOrganizationStatus? LinkStatus { get; set; }
    public bool? MultiOrganizationOnly { get; set; }
}

public class GlobalPatientListItemDto
{
    public int CareRecipientId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? NationalCode { get; set; }
    public string? PhoneNumber { get; set; }
    public DateTime DateOfBirth { get; set; }
    public int? Age { get; set; }
    public string CurrentStatus { get; set; } = string.Empty;
    public string PrimaryDiagnosis { get; set; } = string.Empty;
    public bool IsRemovedFromPatientsList { get; set; }
    public DateTime CreatedAt { get; set; }
    public int OrganizationCount { get; set; }
    public List<GlobalPatientOrganizationLinkDto> Organizations { get; set; } = new();
}

public class GlobalPatientOrganizationLinkDto
{
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public OrganizationType OrganizationType { get; set; }
    public string OrganizationTypeTitle { get; set; } = string.Empty;
    public string? OrganizationPatientCode { get; set; }
    public PatientOrganizationStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public bool IsPrimary { get; set; }
    public PatientRecordAccessLevel AccessLevel { get; set; }
    public DateTime LinkedAt { get; set; }
}

public class GlobalPatientDetailDto : GlobalPatientListItemDto
{
    public string MedicalHistory { get; set; } = string.Empty;
    public string Needs { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string? FamilyMemberName { get; set; }
    public string? ResponsibleNurseName { get; set; }
    public int VitalSignCount { get; set; }
    public int NursingReportCount { get; set; }
}

public class GlobalEmployeeQueryFilter
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public int? OrganizationId { get; set; }
    public string? JobTitle { get; set; }
    public EmployeeCollaborationStatus? CollaborationStatus { get; set; }
    public string? RoleName { get; set; }
}

public class GlobalEmployeeListItemDto
{
    public string UserId { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? NationalCode { get; set; }
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }
    public bool IsActive { get; set; }
    public List<string> IdentityRoles { get; set; } = new();
    public int OrganizationCount { get; set; }
    public DateTime? FirstJoinedAt { get; set; }
    public List<GlobalEmployeeOrganizationLinkDto> Organizations { get; set; } = new();
}

public class GlobalEmployeeOrganizationLinkDto
{
    public int OrganizationId { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public OrganizationType OrganizationType { get; set; }
    public string OrganizationTypeTitle { get; set; } = string.Empty;
    public string? JobTitle { get; set; }
    public string? Department { get; set; }
    public string? EmployeeCode { get; set; }
    public string? RoleName { get; set; }
    public EmployeeCollaborationStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public DateTime JoinedAt { get; set; }
    public DateTime? LeftAt { get; set; }
}
