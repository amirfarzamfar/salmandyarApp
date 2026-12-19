using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Alerting;

/// <summary>ورودی ارزیابی موتور هشدار. تمام مقادیر اندازه‌گیری‌شده در <see cref="MetricValues"/> نیز می‌آیند.</summary>
public class AlertEvaluationInput
{
    public int CareRecipientId { get; set; }
    public AlertEventSourceType SourceType { get; set; } = AlertEventSourceType.VitalSign;
    public string EventKey { get; set; } = string.Empty;
    public AlertMetric? Metric { get; set; }
    public double? MeasuredValue { get; set; }
    public string? Unit { get; set; }
    public string? MeasurementType { get; set; }
    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public string? ReferenceId { get; set; }
    public string? ActorUserId { get; set; }
    public IReadOnlyDictionary<AlertMetric, double>? MetricValues { get; set; }
}

/// <summary>موتور ارزیابی قواعد هشدار: رویداد تولید و صف تحویل را می‌سازد.</summary>
public interface IAlertEvaluationService
{
    Task<IReadOnlyList<AlertEvent>> EvaluateAsync(AlertEvaluationInput input, CancellationToken ct = default);
}

/// <summary>یک قاعدهٔ مؤثر (یا override بیمار، یا آیتم الگوی تخصیص‌یافته).</summary>
public class EffectiveAlertRule
{
    /// <summary>PatientOverride یا Template.</summary>
    public string Origin { get; set; } = "Template";
    public int? RuleId { get; set; }
    public int? TemplateItemId { get; set; }
    public string? TemplateName { get; set; }
    public string Title { get; set; } = string.Empty;
    public AlertEventSourceType SourceType { get; set; } = AlertEventSourceType.VitalSign;
    public string? EventKey { get; set; }
    public AlertMetric? Metric { get; set; }
    public string? MeasurementType { get; set; }
    public AlertComparisonOperator ComparisonOperator { get; set; }
    public double? ThresholdLow { get; set; }
    public double? ThresholdHigh { get; set; }
    public double? BaselineValue { get; set; }
    public string Unit { get; set; } = string.Empty;
    public AlertSeverity Severity { get; set; } = AlertSeverity.Medium;
    public int SustainedMinutes { get; set; }
    public int ConfirmationCount { get; set; } = 1;
    public int CooldownMinutes { get; set; } = 30;
    public int? RepeatIntervalMinutes { get; set; }
    public IReadOnlyList<NotificationDeliveryChannel> Channels { get; set; } = Array.Empty<NotificationDeliveryChannel>();
    public bool IsCriticalSafety { get; set; }
    public int? MessageTemplateId { get; set; }
    public string? Instruction { get; set; }

    /// <summary>کلید پایدار قاعده برای ساخت کلید یکتای رویداد.</summary>
    public string RuleKey => RuleId is int id ? $"r{id}" : TemplateItemId is int ti ? $"t{ti}" : "adhoc";
}

/// <summary>تعارض بین دو قاعده که یک (منبع، شاخص) را هدف گرفته‌اند ولی مقادیر متفاوت دارند.</summary>
public class AlertRuleConflict
{
    public AlertEventSourceType SourceType { get; set; }
    public string? MetricOrEventKey { get; set; }
    public string Message { get; set; } = string.Empty;
    public IReadOnlyList<AlertRuleConflictCandidate> Candidates { get; set; } = Array.Empty<AlertRuleConflictCandidate>();
}

public class AlertRuleConflictCandidate
{
    public string Origin { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public AlertSeverity Severity { get; set; }
}

public class ResolvedAlertRules
{
    public IReadOnlyList<EffectiveAlertRule> Rules { get; set; } = Array.Empty<EffectiveAlertRule>();
    public IReadOnlyList<AlertRuleConflict> Conflicts { get; set; } = Array.Empty<AlertRuleConflict>();
}

/// <summary>حل‌کنندهٔ قواعد مؤثر یک بیمار بر اساس زنجیرهٔ وراثت.</summary>
public interface IAlertRuleResolver
{
    Task<ResolvedAlertRules> ResolveAsync(int careRecipientId, CancellationToken ct = default);
}

/// <summary>رندر متن پیام با متغیرهای پویا (<c>{{Var}}</c>).</summary>
public interface IAlertMessageRenderer
{
    string Render(string template, IReadOnlyDictionary<string, string> variables);
}

/// <summary>سرویس پرس‌وجو/فرمان مرکز هشدار بیمار (برای کنترلرها).</summary>
public interface IPatientAlertCenterService
{
    Task<AlertCenterOverviewDto> GetOverviewAsync(int patientId, CancellationToken ct = default);
    Task<PatientNotificationProfileDto> GetProfileAsync(int patientId, CancellationToken ct = default);
    Task<PatientNotificationProfileDto> UpdateProfileAsync(int patientId, UpdateProfileRequest request, string? actorUserId, CancellationToken ct = default);

    Task<EffectiveRulesResponseDto> GetEffectiveRulesAsync(int patientId, CancellationToken ct = default);

    Task<List<AlertTemplateAssignmentDto>> GetAssignmentsAsync(int patientId, CancellationToken ct = default);
    Task<AlertTemplateAssignmentDto> CreateAssignmentAsync(int patientId, CreateAssignmentRequest request, string? actorUserId, CancellationToken ct = default);
    Task DeleteAssignmentAsync(int patientId, int id, string? actorUserId, CancellationToken ct = default);

    Task<List<PatientAlertRuleDto>> GetRulesAsync(int patientId, CancellationToken ct = default);
    Task<PatientAlertRuleDto> CreateRuleAsync(int patientId, SaveAlertRuleRequest request, string? actorUserId, CancellationToken ct = default);
    Task<PatientAlertRuleDto> UpdateRuleAsync(int patientId, int id, SaveAlertRuleRequest request, string? actorUserId, CancellationToken ct = default);
    Task DeleteRuleAsync(int patientId, int id, string? actorUserId, CancellationToken ct = default);

    Task<List<PatientAlertRecipientDto>> GetRecipientsAsync(int patientId, CancellationToken ct = default);
    Task<PatientAlertRecipientDto> CreateRecipientAsync(int patientId, SaveAlertRecipientRequest request, string? actorUserId, CancellationToken ct = default);
    Task<PatientAlertRecipientDto> UpdateRecipientAsync(int patientId, int id, SaveAlertRecipientRequest request, string? actorUserId, CancellationToken ct = default);
    Task DeleteRecipientAsync(int patientId, int id, string? actorUserId, CancellationToken ct = default);

    /// <summary>
    /// مخاطبان مرتبط با بیمار (پرستار مسئول/شیفت جاری، خانواده، مدیران و سوپروایزرهای
    /// سازمان) برای افزودن سریع به‌عنوان گیرندهٔ هشدار — از همان منطق «ایجاد اعلان دارو (پیشرفته)».
    /// </summary>
    Task<ServiceNotificationRecipientCandidatesDto> GetRecipientCandidatesAsync(int patientId, CancellationToken ct = default);

    Task<List<PatientBaselineRangeDto>> GetBaselineRangesAsync(int patientId, CancellationToken ct = default);
    Task<List<PatientBaselineRangeDto>> UpdateBaselineRangesAsync(int patientId, List<PatientBaselineRangeDto> ranges, string? actorUserId, CancellationToken ct = default);

    /// <summary>
    /// قاعدهٔ عمومی اعلان دارو برای تمام داروهای بیمار. از همان ساختار و منطق
    /// «ایجاد اعلان دارو (پیشرفته)» استفاده می‌کند و تنظیمات اختصاصی داروها را بازنویسی نمی‌کند.
    /// </summary>
    Task<GlobalMedicationNotificationRuleDto> GetGlobalMedicationNotificationsAsync(int patientId, CancellationToken ct = default);
    Task<GlobalMedicationNotificationRuleDto> UpdateGlobalMedicationNotificationsAsync(int patientId, GlobalMedicationNotificationRuleDto request, string? actorUserId, CancellationToken ct = default);

    Task<List<AlertEventDto>> GetEventsAsync(int patientId, AlertEventStatus? status, int take, CancellationToken ct = default);
    Task<AlertEventDto> AcknowledgeEventAsync(int patientId, long eventId, AcknowledgeEventRequest request, string? actorUserId, string? actorName, CancellationToken ct = default);

    Task<List<AlertDeliveryDto>> GetDeliveriesAsync(int patientId, int take, CancellationToken ct = default);

    /// <summary>
    /// تاریخچهٔ یکپارچهٔ تمام اعلان‌های بیمار: هشدارهای موتور + پیام‌های خانواده +
    /// ارسال‌های مستقل صف اعلان، ادغام‌شده در یک فهرست مرتب بر اساس زمان ایجاد.
    /// این متد فقط می‌خواند و هیچ ارسال دوباره‌ای انجام نمی‌دهد.
    /// </summary>
    Task<List<UnifiedHistoryItemDto>> GetUnifiedHistoryAsync(int patientId, int take, CancellationToken ct = default);
}

/// <summary>CRUD و نسخه‌بندی الگوهای قواعد و الگوهای پیام.</summary>
public interface IAlertTemplateLibraryService
{
    Task<List<AlertRuleTemplateDto>> GetTemplatesAsync(AlertRuleTemplateCategory? category, bool includeGlobal, CancellationToken ct = default);
    Task<AlertRuleTemplateDto> GetTemplateAsync(int id, CancellationToken ct = default);
    Task<AlertRuleTemplateDto> CreateTemplateAsync(SaveAlertRuleTemplateRequest request, string? actorUserId, CancellationToken ct = default);
    Task<AlertRuleTemplateDto> UpdateTemplateAsync(int id, SaveAlertRuleTemplateRequest request, string? actorUserId, CancellationToken ct = default);
    Task<AlertRuleTemplateDto> CloneTemplateAsync(int id, string? actorUserId, CancellationToken ct = default);
    Task<AlertRuleTemplateDto> ApproveTemplateAsync(int id, string? actorUserId, CancellationToken ct = default);
    Task<List<AlertRuleTemplateDto>> GetTemplateVersionsAsync(Guid groupKey, CancellationToken ct = default);

    Task<List<NotificationMessageTemplateDto>> GetMessageTemplatesAsync(string? eventKey, AlertSeverity? severity, NotificationDeliveryChannel? channel, AlertEventSourceType? sourceType, CancellationToken ct = default);
    Task<NotificationMessageTemplateDto> CreateMessageTemplateAsync(SaveNotificationMessageTemplateRequest request, string? actorUserId, CancellationToken ct = default);
    Task<NotificationMessageTemplateDto> UpdateMessageTemplateAsync(int id, SaveNotificationMessageTemplateRequest request, string? actorUserId, CancellationToken ct = default);
    Task<NotificationMessageTemplateDto> ApproveMessageTemplateAsync(int id, string? actorUserId, CancellationToken ct = default);
}

/// <summary>پیام‌های اختصاصی تیم درمان به خانوادهٔ بیمار.</summary>
public interface IPatientFamilyMessageService
{
    Task<List<PatientFamilyMessageDto>> GetHistoryAsync(int patientId, int take, CancellationToken ct = default);
    Task<PatientFamilyMessageDto> SendAsync(int patientId, SendFamilyMessageRequest request, string senderUserId, string senderName, CancellationToken ct = default);
}

/// <summary>هوک تشدید (Escalation) برای رویدادهای تأییدنشده.</summary>
public interface IAlertEscalationService
{
    /// <summary>تعداد رویدادهای تشدیدشده در این چرخه را برمی‌گرداند.</summary>
    Task<int> ProcessEscalationsAsync(CancellationToken ct = default);
}
