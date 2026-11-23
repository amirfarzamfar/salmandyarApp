using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.CarePlan;

// ======================= برنامه مراقبتی =======================

public class CarePlanListQueryDto
{
    public int? PatientId { get; set; }
    public CarePlanStatus? Status { get; set; }
    public string? CaregiverId { get; set; }
    public string? Search { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

public class CreateCarePlanDto
{
    public int CareRecipientId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? PrimaryCaregiverId { get; set; }
    public string? SupervisorId { get; set; }
    /// <summary>در صورت مقدار، برنامه از یک برنامه قبلی کپی/تمدید می‌شود.</summary>
    public int? BasedOnPlanId { get; set; }
}

public class UpdateCarePlanDto
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? PrimaryCaregiverId { get; set; }
    public string? SupervisorId { get; set; }
    /// <summary>توکن همزمانی نسخه‌محور؛ در صورت عدم تطابق ۴۰۹ برگردانده می‌شود.</summary>
    public int Version { get; set; }
}

public class CarePlanStatusChangeDto
{
    public string? Reason { get; set; }
}

public class CopyCarePlanDto
{
    public string? Title { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool CopyAssessment { get; set; } = true;
    public bool CopyGoals { get; set; } = true;
    public bool CopyTasks { get; set; } = true;
    public bool CopyMedications { get; set; } = true;
    public bool CopyMonitoring { get; set; } = true;
}

public class CarePlanListItemDto
{
    public int Id { get; set; }
    public int CareRecipientId { get; set; }
    public string CareRecipientName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public CarePlanStatus Status { get; set; }
    public int Version { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? PrimaryCaregiverId { get; set; }
    public string? PrimaryCaregiverName { get; set; }
    public string? SupervisorId { get; set; }
    public string? SupervisorName { get; set; }
    public int ActiveTasksCount { get; set; }
    public int PendingOccurrencesToday { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
}

public class CarePlanDetailDto
{
    public int Id { get; set; }
    public int CareRecipientId { get; set; }
    public string CareRecipientName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public CarePlanStatus Status { get; set; }
    public int Version { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public int? BasedOnPlanId { get; set; }
    public string? PrimaryCaregiverId { get; set; }
    public string? PrimaryCaregiverName { get; set; }
    public string? SupervisorId { get; set; }
    public string? SupervisorName { get; set; }
    public string? ArchivedReason { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? PublishedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }

    public CarePlanAssessmentDto? Assessment { get; set; }
    public List<CareGoalDto> Goals { get; set; } = new();
    public List<CarePlanMedicationDto> Medications { get; set; } = new();
    public List<CarePlanVitalMonitorDto> VitalMonitors { get; set; } = new();
    public int TasksCount { get; set; }
    public int ActiveTasksCount { get; set; }
}

public class CarePlanVersionDto
{
    public int Id { get; set; }
    public int VersionNumber { get; set; }
    public string ContentHash { get; set; } = string.Empty;
    public string? ChangeSummary { get; set; }
    public string ChangedByName { get; set; } = string.Empty;
    public DateTime ChangedAtUtc { get; set; }
}

public class CarePlanChangeLogDto
{
    public long Id { get; set; }
    public string EntityName { get; set; } = string.Empty;
    public string? EntityId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public string ActorName { get; set; } = string.Empty;
    public string ActorRole { get; set; } = string.Empty;
    public DateTime CreatedAtUtc { get; set; }
}

// ======================= ارزیابی بالینی =======================

public class CarePlanAssessmentDto
{
    public int Id { get; set; }
    public int CarePlanId { get; set; }
    public string GeneralCondition { get; set; } = string.Empty;
    public ConsciousnessLevel Consciousness { get; set; }
    public MobilityStatus Mobility { get; set; }
    public FallRiskLevel FallRisk { get; set; }
    public NutritionStatus Nutrition { get; set; }
    public SkinRiskLevel SkinAndBedSore { get; set; }
    public CognitiveStatus CognitiveAndPsych { get; set; }
    public string SpecialNeeds { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public int PlanVersion { get; set; }
    public DateTime RecordedAtUtc { get; set; }
    public string? RecordedById { get; set; }
    public string? RecordedByName { get; set; }
}

public class UpdateCarePlanAssessmentDto
{
    public string GeneralCondition { get; set; } = string.Empty;
    public ConsciousnessLevel Consciousness { get; set; }
    public MobilityStatus Mobility { get; set; }
    public FallRiskLevel FallRisk { get; set; }
    public NutritionStatus Nutrition { get; set; }
    public SkinRiskLevel SkinAndBedSore { get; set; }
    public CognitiveStatus CognitiveAndPsych { get; set; }
    public string SpecialNeeds { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
}

// ======================= اهداف مراقبتی =======================

public class CareGoalDto
{
    public int Id { get; set; }
    public int CarePlanId { get; set; }
    public int? CarePlanAssessmentId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public CareGoalType Type { get; set; }
    public string? MetricName { get; set; }
    public string? MetricUnit { get; set; }
    public string? BaselineValue { get; set; }
    public string? TargetValue { get; set; }
    public DateTime? DueDate { get; set; }
    public CareGoalStatus Status { get; set; }
    public int OrderIndex { get; set; }
}

public class CreateCareGoalDto
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public CareGoalType Type { get; set; } = CareGoalType.ShortTerm;
    public string? MetricName { get; set; }
    public string? MetricUnit { get; set; }
    public string? BaselineValue { get; set; }
    public string? TargetValue { get; set; }
    public DateTime? DueDate { get; set; }
    public int OrderIndex { get; set; }
}

public class UpdateCareGoalDto : CreateCareGoalDto
{
    public CareGoalStatus Status { get; set; } = CareGoalStatus.NotStarted;
}

// ======================= دسته‌بندی اقدامات =======================

public class CareActionCategoryDto
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconKey { get; set; }
    public bool IsSystem { get; set; }
    public bool IsActive { get; set; }
    public int SortOrder { get; set; }
    public int? CarePlanId { get; set; }
}

public class CreateCareActionCategoryDto
{
    public string? Code { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconKey { get; set; }
    public int? SortOrder { get; set; }
    /// <summary>در صورت مقدار، دسته اختصاصی همان برنامه ساخته می‌شود.</summary>
    public int? CarePlanId { get; set; }
}

public class UpdateCareActionCategoryDto
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconKey { get; set; }
    public int? SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}
