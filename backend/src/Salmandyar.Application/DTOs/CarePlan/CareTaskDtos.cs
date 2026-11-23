using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.CarePlan;

// ======================= تعریف وظیفه =======================

public class CareTaskListQueryDto
{
    public int? PlanId { get; set; }
    public int? CategoryId { get; set; }
    public string? AssignedTo { get; set; }
    public bool? IsActive { get; set; }
}

public class CareTaskDto
{
    public int Id { get; set; }
    public int CarePlanId { get; set; }
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Instructions { get; set; } = string.Empty;
    public string? AssignedToUserId { get; set; }
    public string? AssignedToName { get; set; }
    public string? AssignedRole { get; set; }
    public DateTime TaskStartDate { get; set; }
    public DateTime? TaskEndDate { get; set; }
    public string ScheduledTime { get; set; } = "00:00";
    public int? WindowMinutes { get; set; }
    public CareTaskRecurrenceType RecurrenceType { get; set; }
    public int? RecurrenceInterval { get; set; }
    public List<string> WeekDays { get; set; } = new();
    public int? DayOfMonth { get; set; }
    public CareTaskPriority Priority { get; set; }
    public bool RequiresSupervisorApproval { get; set; }
    public CareTaskOutputType OutputType { get; set; }
    public bool RequiresEvidence { get; set; }
    public bool WarnIfNotExecuted { get; set; }
    public bool IsMedicationTask { get; set; }
    public int? MedicationItemId { get; set; }
    public CareVitalMetric? VitalMetric { get; set; }
    public bool IsVisibleToPatient { get; set; }
    public int OrderIndex { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class CreateCareTaskDto
{
    public int CarePlanId { get; set; }
    public int CategoryId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Instructions { get; set; } = string.Empty;
    public string? AssignedToUserId { get; set; }
    public string? AssignedRole { get; set; }
    public DateTime TaskStartDate { get; set; }
    public DateTime? TaskEndDate { get; set; }
    /// <summary>ساعت اجرا به فرمت "HH:mm".</summary>
    public string ScheduledTime { get; set; } = "08:00";
    public int? WindowMinutes { get; set; }
    public CareTaskRecurrenceType RecurrenceType { get; set; } = CareTaskRecurrenceType.Once;
    public int? RecurrenceInterval { get; set; }
    public List<string> WeekDays { get; set; } = new();
    public int? DayOfMonth { get; set; }
    public CareTaskPriority Priority { get; set; } = CareTaskPriority.Normal;
    public bool RequiresSupervisorApproval { get; set; }
    public CareTaskOutputType OutputType { get; set; } = CareTaskOutputType.None;
    public bool RequiresEvidence { get; set; }
    public bool WarnIfNotExecuted { get; set; } = true;
    public bool IsMedicationTask { get; set; }
    public int? MedicationItemId { get; set; }
    public CareVitalMetric? VitalMetric { get; set; }
    public bool IsVisibleToPatient { get; set; } = true;
    public int OrderIndex { get; set; }
}

public class UpdateCareTaskDto : CreateCareTaskDto
{
    public bool IsActive { get; set; } = true;
}

// ======================= Occurrence (واحد اجرا) =======================

public class CareTaskOccurrenceQueryDto
{
    public int? PlanId { get; set; }
    public int? CategoryId { get; set; }
    public string? AssignedTo { get; set; }
    public DateTime? Date { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public CareTaskStatus? Status { get; set; }
    public bool OverdueOnly { get; set; }
    public bool PendingApprovalOnly { get; set; }
}

public class CareTaskOccurrenceDto
{
    public long Id { get; set; }
    public int CareTaskId { get; set; }
    public int CarePlanId { get; set; }
    public string TaskTitle { get; set; } = string.Empty;
    public string Instructions { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public int CareRecipientId { get; set; }
    public string CareRecipientName { get; set; } = string.Empty;
    public DateTime ScheduledForUtc { get; set; }
    public DateTime WindowStartUtc { get; set; }
    public DateTime? WindowEndUtc { get; set; }
    public CareTaskStatus Status { get; set; }
    public string? AssignedToUserId { get; set; }
    public string? AssignedToName { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public string? CompletedByUserId { get; set; }
    public string? CompletedByName { get; set; }
    public string? Notes { get; set; }
    public string? SkipReason { get; set; }
    public string? LateReason { get; set; }
    public CareApprovalStatus ApprovalStatus { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
    public string? RejectionReason { get; set; }
    public CareTaskPriority Priority { get; set; }
    public CareTaskOutputType OutputType { get; set; }
    public bool RequiresEvidence { get; set; }
    public bool IsOverdue { get; set; }
    public List<CareTaskResultDto> Results { get; set; } = new();
}

public class CareTaskResultDto
{
    public int Id { get; set; }
    public CareTaskOutputType ResultType { get; set; }
    public double? NumericValue { get; set; }
    public string? Unit { get; set; }
    public string? TextValue { get; set; }
    public string? FileName { get; set; }
    public string? MimeType { get; set; }
    /// <summary>آدرس دانلود امن (از طریق PrivateDocumentsController).</summary>
    public string? FileUrl { get; set; }
    public string RecordedByUserId { get; set; } = string.Empty;
    public DateTime RecordedAtUtc { get; set; }
}

public class CareTaskResultInputDto
{
    public CareTaskOutputType ResultType { get; set; } = CareTaskOutputType.Text;
    public double? NumericValue { get; set; }
    public string? Unit { get; set; }
    public string? TextValue { get; set; }
    /// <summary>پس از آپلود در مسیر خصوصی توسط کنترلر پر می‌شود.</summary>
    public string? FilePath { get; set; }
    public string? FileName { get; set; }
    public string? MimeType { get; set; }
}

public class CompleteCareTaskOccurrenceDto
{
    public string? Notes { get; set; }
    /// <summary>در صورت اجرای خارج از پنجره مجاز، علت تأخیر الزامی است.</summary>
    public string? LateReason { get; set; }
    public List<CareTaskResultInputDto> Results { get; set; } = new();
}

public class SkipCareTaskOccurrenceDto
{
    public string SkipReason { get; set; } = string.Empty;
}

public class CancelCareTaskOccurrenceDto
{
    public string? Reason { get; set; }
}

public class RejectCareTaskOccurrenceDto
{
    public string RejectionReason { get; set; } = string.Empty;
}
