using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.CarePlan;

// ======================= بانک اقدامات مراقبتی =======================

public class CareActionDefinitionQueryDto
{
    public string? Search { get; set; }
    public int? CategoryId { get; set; }
    public bool IncludeInactive { get; set; }
    public bool OnlySystem { get; set; }
}

public class CareActionDefinitionDto
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public string? CategoryIconKey { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Goal { get; set; }
    /// <summary>ساعت پیش‌فرض به فرمت «HH:mm».</summary>
    public string? DefaultScheduledTime { get; set; }
    public int? DefaultFrequencyPerDay { get; set; }
    public CareTaskRecurrenceType DefaultRecurrenceType { get; set; }
    public CareTaskPriority DefaultPriority { get; set; }
    public string? DefaultAssignedRole { get; set; }
    public string? RecordingCriteria { get; set; }
    public string? AlertCondition { get; set; }
    public CareTaskOutputType RecommendedOutputType { get; set; }
    public bool RequiresEvidence { get; set; }
    public bool IsVisibleToPatient { get; set; }
    public bool IsSystem { get; set; }
    public bool IsActive { get; set; }
    public int SortOrder { get; set; }
}

public class CreateCareActionDefinitionDto
{
    public string? Code { get; set; }
    public int CategoryId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Goal { get; set; }
    public string? DefaultScheduledTime { get; set; }
    public int? DefaultFrequencyPerDay { get; set; }
    public CareTaskRecurrenceType DefaultRecurrenceType { get; set; } = CareTaskRecurrenceType.Daily;
    public CareTaskPriority DefaultPriority { get; set; } = CareTaskPriority.Normal;
    public string? DefaultAssignedRole { get; set; }
    public string? RecordingCriteria { get; set; }
    public string? AlertCondition { get; set; }
    public CareTaskOutputType RecommendedOutputType { get; set; } = CareTaskOutputType.None;
    public bool RequiresEvidence { get; set; }
    public bool IsVisibleToPatient { get; set; } = true;
    public int? SortOrder { get; set; }
}

public class UpdateCareActionDefinitionDto
{
    public int CategoryId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Goal { get; set; }
    public string? DefaultScheduledTime { get; set; }
    public int? DefaultFrequencyPerDay { get; set; }
    public CareTaskRecurrenceType DefaultRecurrenceType { get; set; } = CareTaskRecurrenceType.Daily;
    public CareTaskPriority DefaultPriority { get; set; } = CareTaskPriority.Normal;
    public string? DefaultAssignedRole { get; set; }
    public string? RecordingCriteria { get; set; }
    public string? AlertCondition { get; set; }
    public CareTaskOutputType RecommendedOutputType { get; set; } = CareTaskOutputType.None;
    public bool RequiresEvidence { get; set; }
    public bool IsVisibleToPatient { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public int? SortOrder { get; set; }
}

// ======================= کتابخانه تمپلیت‌ها =======================

public class CarePlanTemplateQueryDto
{
    public string? Search { get; set; }
    public string? Tag { get; set; }
    public bool IncludeInactive { get; set; }
}

public class CarePlanTemplateSummaryDto
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public List<string> ConditionTags { get; set; } = new();
    public int? TargetAgeMin { get; set; }
    public int? TargetAgeMax { get; set; }
    public CareLevel? TargetCareLevel { get; set; }
    public bool IsSystem { get; set; }
    public bool IsActive { get; set; }
    public int Version { get; set; }
    public int SortOrder { get; set; }
    public int ItemsCount { get; set; }
}

public class CarePlanTemplateDto : CarePlanTemplateSummaryDto
{
    public List<CarePlanTemplateItemDto> Items { get; set; } = new();
}

public class CarePlanTemplateItemDto
{
    public int Id { get; set; }
    public int? ActionDefinitionId { get; set; }
    public string? ActionCode { get; set; }
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Instructions { get; set; }
    public string? Goal { get; set; }
    /// <summary>ساعت پیش‌فرض به فرمت «HH:mm».</summary>
    public string? DefaultScheduledTime { get; set; }
    public int? DefaultFrequencyPerDay { get; set; }
    public CareTaskRecurrenceType DefaultRecurrenceType { get; set; }
    public CareTaskPriority DefaultPriority { get; set; }
    public string? DefaultAssignedRole { get; set; }
    public string? RecordingCriteria { get; set; }
    public string? AlertCondition { get; set; }
    public CareTaskOutputType OutputType { get; set; }
    public bool RequiresEvidence { get; set; }
    public bool IsVisibleToPatient { get; set; }
    public int OrderIndex { get; set; }
}

public class CarePlanTemplateItemInputDto
{
    public int? ActionDefinitionId { get; set; }
    public int CategoryId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Instructions { get; set; }
    public string? Goal { get; set; }
    public string? DefaultScheduledTime { get; set; }
    public int? DefaultFrequencyPerDay { get; set; }
    public CareTaskRecurrenceType DefaultRecurrenceType { get; set; } = CareTaskRecurrenceType.Daily;
    public CareTaskPriority DefaultPriority { get; set; } = CareTaskPriority.Normal;
    public string? DefaultAssignedRole { get; set; }
    public string? RecordingCriteria { get; set; }
    public string? AlertCondition { get; set; }
    public CareTaskOutputType OutputType { get; set; } = CareTaskOutputType.None;
    public bool RequiresEvidence { get; set; }
    public bool IsVisibleToPatient { get; set; } = true;
    public int OrderIndex { get; set; }
}

public class CreateCarePlanTemplateDto
{
    public string? Code { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public List<string> ConditionTags { get; set; } = new();
    public int? TargetAgeMin { get; set; }
    public int? TargetAgeMax { get; set; }
    public CareLevel? TargetCareLevel { get; set; }
    public bool IsSystem { get; set; }
    public int? SortOrder { get; set; }
    public List<CarePlanTemplateItemInputDto> Items { get; set; } = new();
}

public class UpdateCarePlanTemplateDto : CreateCarePlanTemplateDto
{
    public bool IsActive { get; set; } = true;
}

// ---- اعمال تمپلیت روی برنامه ----

public class ApplyTemplateRequestDto
{
    public int TemplateId { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    /// <summary>رد آیتم‌هایی که عنوان آن‌ها از قبل در برنامه وجود دارد.</summary>
    public bool SkipDuplicates { get; set; } = true;
    /// <summary>فهرست کدهای اقدام حذف‌شده توسط پرستار (شخصی‌سازی پیش از اعمال).</summary>
    public List<string> ExcludedActionCodes { get; set; } = new();
    /// <summary>فهرست عنوان‌های حذف‌شده (برای آیتم‌های بدون کد اقدام).</summary>
    public List<string> ExcludedTitles { get; set; } = new();
}

public class ApplyTemplateResultDto
{
    public int CarePlanId { get; set; }
    public int TemplateId { get; set; }
    public int AddedCount { get; set; }
    public int SkippedDuplicateCount { get; set; }
    public List<string> AddedTitles { get; set; } = new();
    public List<string> SkippedTitles { get; set; } = new();
}

public class SavePlanAsTemplateDto
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public List<string> ConditionTags { get; set; } = new();
}

// ======================= موتور پیشنهاددهنده =======================

public class CarePatientSummaryDto
{
    public int CareRecipientId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int? Age { get; set; }
    public CareLevel CareLevel { get; set; }
    public string CurrentStatus { get; set; } = string.Empty;
    public string? PrimaryDiagnosis { get; set; }
    public string? MedicalHistory { get; set; }
    public string? Needs { get; set; }
    public int? ActivePlanId { get; set; }
    public string? ActivePlanTitle { get; set; }
    public int ActiveTasksCount { get; set; }
    public bool HasRecentVitals { get; set; }
    public bool HasRecentLabs { get; set; }
    public DateTime? LastVitalAtUtc { get; set; }
    public DateTime? LastLabAtUtc { get; set; }
    public List<string> DetectedTags { get; set; } = new();
}

public class CareRecommendationDto
{
    public long Id { get; set; }
    public CareRecommendationType Type { get; set; }
    public CareRecommendationSeverity Severity { get; set; }
    public CareRecommendationStatus Status { get; set; }
    public CareRecommendationSource Source { get; set; }
    public string RuleKey { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string? SuggestedAction { get; set; }
    public string? DataLimitation { get; set; }
    /// <summary>اطلاعات مبنای پیشنهاد (مقادیر، تاریخ، بازه تحلیل).</summary>
    public List<CareRecommendationEvidenceDto> Evidence { get; set; } = new();
    public string? RelatedMetric { get; set; }
    public int? RelatedActionDefinitionId { get; set; }
    public int? RelatedTemplateId { get; set; }
    public DateTime GeneratedAtUtc { get; set; }
}

public class CareRecommendationEvidenceDto
{
    public string Label { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public DateTime? AtUtc { get; set; }
    public string? AnalysisWindow { get; set; }
}

public class CarePlanningSuggestionDto
{
    public int TemplateId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int MatchScore { get; set; }
    public List<string> MatchedTags { get; set; } = new();
    public string Reason { get; set; } = string.Empty;
    public int ItemsCount { get; set; }
}

public class CareConsultationResultDto
{
    public CarePatientSummaryDto Summary { get; set; } = new();
    public List<CareRecommendationDto> Recommendations { get; set; } = new();
    public List<CarePlanningSuggestionDto> SuggestedTemplates { get; set; } = new();
    public List<string> DataLimitations { get; set; } = new();
    public DateTime GeneratedAtUtc { get; set; }
}

public class GenerateRecommendationsDto
{
    public int CareRecipientId { get; set; }
    public int? CarePlanId { get; set; }
    /// <summary>در صورت false فقط پیشنهادها محاسبه و بازگردانده می‌شوند (بدون ذخیره).</summary>
    public bool Persist { get; set; } = true;
}

public class HandleRecommendationDto
{
    public CareRecommendationStatus Status { get; set; }
    public string? Note { get; set; }
}
