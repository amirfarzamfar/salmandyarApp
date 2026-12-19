using Salmandyar.Application.DTOs.Medications;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Alerting;

// ======================= نمای کلی / پروفایل =======================

public class AlertCenterOverviewDto
{
    public int CareRecipientId { get; set; }
    public bool ProfileExists { get; set; }
    public bool IsEnabled { get; set; }

    /// <summary>کلید کلی ارسال اعلان درون‌برنامه‌ای برای این بیمار.</summary>
    public bool InAppEnabled { get; set; } = true;

    /// <summary>کلید کلی ارسال پیامک برای این بیمار.</summary>
    public bool SmsEnabled { get; set; } = true;

    /// <summary>کلید کلی ارسال ایمیل برای این بیمار.</summary>
    public bool EmailEnabled { get; set; } = true;

    public AlertConsentStatus ConsentStatus { get; set; }
    public int ActiveRuleCount { get; set; }
    public int AssignedTemplateCount { get; set; }
    public int ActiveRecipientCount { get; set; }
    public int OpenEventCount { get; set; }

    // ---- شمارنده‌های یکپارچهٔ مرکز هشدار (داشبورد مدیریتی) ----

    /// <summary>تعداد اعلان‌های خدماتی فعال بیمار (در انتظار ارسال).</summary>
    public int ActiveServiceNotificationCount { get; set; }

    /// <summary>تعداد قواعد فعال هشدار علائم حیاتی بیمار.</summary>
    public int ActiveVitalSignRuleCount { get; set; }

    /// <summary>تعداد قواعد فعال اعلان دارو (عمومی بیمار + اختصاصی داروها).</summary>
    public int ActiveMedicationNotificationCount { get; set; }

    /// <summary>آیا قاعدهٔ عمومی اعلان داروی بیمار فعال است؟</summary>
    public bool GlobalMedicationNotificationsEnabled { get; set; }

    /// <summary>وضعیت کلی تنظیمات ارتباطی بیمار: unconfigured | partial | configured | disabled.</summary>
    public string CommunicationStatus { get; set; } = "unconfigured";

    /// <summary>کانال‌های ارتباطی درگیر (InApp/Sms/Email/...) بر اساس تنظیمات فعلی بیمار.</summary>
    public List<string> CommunicationChannels { get; set; } = new();

    public List<AlertEventDto> RecentEvents { get; set; } = new();
    public List<AlertDeliveryDto> RecentDeliveries { get; set; } = new();
    public List<AlertRuleConflictDto> Conflicts { get; set; } = new();
}

/// <summary>
/// قاعدهٔ عمومی اعلان دارو برای تمام داروهای بیمار. تنها برای داروهایی اعمال می‌شود
/// که قاعدهٔ اختصاصی برای همان رویداد ندارند و هرگز تنظیمات اختصاصی موجود را بازنویسی نمی‌کند.
/// </summary>
public class GlobalMedicationNotificationRuleDto
{
    public int CareRecipientId { get; set; }

    /// <summary>آیا قاعدهٔ عمومی فعال است؟</summary>
    public bool IsEnabled { get; set; }

    /// <summary>کارت‌های اعلان عمومی (چند کانال، چند گیرنده، زمان‌بندی).</summary>
    public List<MedicationNotificationDto> Notifications { get; set; } = new();

    /// <summary>
    /// مهلت تاخیر مجاز پیش‌فرض (دقیقه) برای همهٔ داروهایی که قاعدهٔ اختصاصی
    /// «هشدار فراموشی دوز» ندارند. خالی بودن یعنی استفاده از مقدار خود دارو.
    /// </summary>
    public int? GracePeriodMinutes { get; set; }

    /// <summary>فعال بودن «تجمیع پیامک‌های هشدار دارو» برای بیمار.</summary>
    public bool BatchingEnabled { get; set; }

    /// <summary>بازهٔ تجمیع (دقیقه). خالی یعنی پیش‌فرض (۶۰ دقیقه).</summary>
    public int? BatchingWindowMinutes { get; set; }

    /// <summary>تأخیر ارسال (دقیقه) پس از پایان بازهٔ تجمیع. خالی یعنی بدون تأخیر.</summary>
    public int? BatchingDelayMinutes { get; set; }

    /// <summary>
    /// قالب سفارشی پیامک تجمیعی. جایگزین‌ها: <c>{PatientName}</c>، <c>{MedicationList}</c>،
    /// <c>{Count}</c>، <c>{Time}</c>، <c>{Date}</c>. خالی یعنی قالب پیش‌فرض سامانه.
    /// </summary>
    public string? BatchingTemplate { get; set; }
}

public class PatientNotificationProfileDto
{
    public int CareRecipientId { get; set; }
    public bool IsEnabled { get; set; }
    public bool InheritOrganizationSettings { get; set; }

    /// <summary>کلید کلی ارسال اعلان درون‌برنامه‌ای برای این بیمار.</summary>
    public bool InAppEnabled { get; set; } = true;

    /// <summary>کلید کلی ارسال پیامک برای این بیمار.</summary>
    public bool SmsEnabled { get; set; } = true;

    /// <summary>کلید کلی ارسال ایمیل برای این بیمار.</summary>
    public bool EmailEnabled { get; set; } = true;

    public AlertConsentStatus ConsentStatus { get; set; }
    public string? Notes { get; set; }
    public List<AlertTemplateAssignmentDto> TemplateAssignments { get; set; } = new();
    public List<PatientBaselineRangeDto> BaselineRanges { get; set; } = new();
}

public class AlertTemplateAssignmentDto
{
    public int Id { get; set; }
    public int TemplateId { get; set; }
    public string TemplateName { get; set; } = string.Empty;
    public AlertRuleTemplateCategory Category { get; set; }
    public int Priority { get; set; }
    public bool IsActive { get; set; }
    public int Version { get; set; }
}

public class PatientAlertRuleDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public AlertEventSourceType SourceType { get; set; }
    public string? EventKey { get; set; }
    public AlertMetric? Metric { get; set; }
    public string? MeasurementType { get; set; }
    public AlertComparisonOperator ComparisonOperator { get; set; }
    public double? ThresholdLow { get; set; }
    public double? ThresholdHigh { get; set; }
    public double? BaselineValue { get; set; }
    public string Unit { get; set; } = string.Empty;
    public AlertSeverity Severity { get; set; }
    public int SustainedMinutes { get; set; }
    public int ConfirmationCount { get; set; }
    public int CooldownMinutes { get; set; }
    public int? RepeatIntervalMinutes { get; set; }
    public TimeOnly? ActiveFromTime { get; set; }
    public TimeOnly? ActiveToTime { get; set; }
    public List<string> Channels { get; set; } = new();
    public int? MessageTemplateId { get; set; }
    public string? MessageTemplateName { get; set; }
    public bool IsActive { get; set; }
    public bool IsCriticalSafety { get; set; }
    public AlertApprovalStatus ApprovalStatus { get; set; }
    public string? CreatedByUserId { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
}

public class PatientAlertRecipientDto
{
    public int Id { get; set; }
    public AlertRecipientRelationship Relationship { get; set; }
    public string? UserId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }
    public int Priority { get; set; }
    public int EscalationOrder { get; set; }
    public int? EscalationTimeoutMinutes { get; set; }
    public List<string> AllowedChannels { get; set; } = new();
    public List<string> AllowedSeverities { get; set; } = new();
    public AlertConsentStatus ConsentStatus { get; set; }
    public bool IsActive { get; set; }
    public string? Notes { get; set; }
}

public class PatientBaselineRangeDto
{
    public int Id { get; set; }
    public AlertMetric Metric { get; set; }
    public string? MeasurementType { get; set; }
    public string Unit { get; set; } = string.Empty;
    public double? TargetLower { get; set; }
    public double? TargetUpper { get; set; }
    public double? AlertLower { get; set; }
    public double? AlertUpper { get; set; }
    public double? CriticalLower { get; set; }
    public double? CriticalUpper { get; set; }
    public double? BaselineValue { get; set; }
    public bool IsClinicallyApproved { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
    public string? Notes { get; set; }
}

// ======================= رویدادها / تحویل‌ها =======================

public class AlertEventDto
{
    public long Id { get; set; }
    public int CareRecipientId { get; set; }
    public AlertEventSourceType SourceType { get; set; }
    public string EventKey { get; set; } = string.Empty;
    public AlertMetric? Metric { get; set; }
    public double? MeasuredValue { get; set; }
    public string? Unit { get; set; }
    public AlertSeverity Severity { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public AlertEventStatus Status { get; set; }
    public int EscalationLevel { get; set; }
    public DateTime TriggeredAtUtc { get; set; }
    public DateTime? AcknowledgedAtUtc { get; set; }
    public string? AcknowledgedByUserId { get; set; }
    public DateTime? EscalatedAtUtc { get; set; }
    public DateTime? ResolvedAtUtc { get; set; }
    public string? ReferenceId { get; set; }
    public string? Link { get; set; }
    public int? RuleId { get; set; }
    public List<AlertDeliveryDto> Deliveries { get; set; } = new();
}

public class AlertDeliveryDto
{
    public long Id { get; set; }
    public NotificationDeliveryChannel Channel { get; set; }
    public AlertDeliveryStatus Status { get; set; }
    public string Recipient { get; set; } = string.Empty;
    public string? RecipientName { get; set; }
    public string? Subject { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? Severity { get; set; }
    public string? Link { get; set; }
    public int AttemptCount { get; set; }
    public int MaxAttempts { get; set; }
    public DateTime? ScheduledAtUtc { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public DateTime? DeliveredAtUtc { get; set; }
    public DateTime? FailedAtUtc { get; set; }
    public string? Provider { get; set; }
    public string? ProviderMessageId { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public List<AlertDeliveryAttemptDto> Attempts { get; set; } = new();
}

public class AlertDeliveryAttemptDto
{
    public long Id { get; set; }
    public int AttemptNumber { get; set; }
    public AlertDeliveryStatus Status { get; set; }
    public string? Provider { get; set; }
    public string? ProviderMessageId { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime AttemptedAtUtc { get; set; }
}

// ======================= تاریخچهٔ یکپارچه =======================

/// <summary>
/// یک قلم در تاریخچهٔ یکپارچهٔ اعلان‌های بیمار. این نمای واحد، هشدارهای موتور
/// (<see cref="Domain.Entities.Alerting.AlertEvent"/>), پیام‌های اختصاصی خانواده و
/// ارسال‌های مستقل Outbox را در یک فهرست ادغام می‌کند تا مرکز هشدار، مرجع واحد
/// همهٔ اعلان‌های بیمار باشد.
/// </summary>
public class UnifiedHistoryItemDto
{
    /// <summary>کلید یکتای منطقی قلم؛ مثلاً <c>event:12</c>، <c>family:5</c> یا <c>delivery:9</c>.</summary>
    public string Id { get; set; } = string.Empty;

    /// <summary>نوع قلم: <c>alert</c> (هشدار)، <c>family</c> (پیام خانواده) یا <c>delivery</c> (ارسال مستقل).</summary>
    public string EntryType { get; set; } = "alert";

    public int CareRecipientId { get; set; }

    public string Title { get; set; } = string.Empty;
    public string? Message { get; set; }

    /// <summary>نوع منبع تولیدکننده (فقط برای اقلام هشدار و پیام خانواده مقدار دارد).</summary>
    public AlertEventSourceType? SourceType { get; set; }

    /// <summary>توضیح انسانی منبع تولیدکننده؛ مثلاً «هشدار از تنظیمات عدم مصرف دارو در Kardex».</summary>
    public string? SourceLabel { get; set; }

    public string? EventKey { get; set; }
    public AlertMessageCategory Category { get; set; }
    public AlertSeverity? Severity { get; set; }

    /// <summary>شاخص بالینی و مقدار اندازه‌گیری‌شده (فقط برای هشدارهای علائم حیاتی).</summary>
    public AlertMetric? Metric { get; set; }
    public double? MeasuredValue { get; set; }
    public string? Unit { get; set; }

    public string? Recipient { get; set; }
    public string? RecipientName { get; set; }

    /// <summary>کانال اصلی قلم (برای اقلام تک‌کاناله).</summary>
    public NotificationDeliveryChannel? Channel { get; set; }

    /// <summary>همهٔ کانال‌های درگیر در این قلم.</summary>
    public List<NotificationDeliveryChannel> Channels { get; set; } = new();

    public DateTime CreatedAtUtc { get; set; }
    public DateTime? SentAtUtc { get; set; }

    public AlertDeliveryStatus? DeliveryStatus { get; set; }
    public int DeliveryCount { get; set; }
    public int FailedCount { get; set; }

    /// <summary>وضعیت تأیید هشدار (فقط برای اقلام هشدار).</summary>
    public AlertEventStatus? EventStatus { get; set; }
    public string? AcknowledgedByUserId { get; set; }
    public DateTime? AcknowledgedAtUtc { get; set; }

    /// <summary>شناسهٔ رویداد هشدار برای عملیات تأیید (در صورت هشدار بودن).</summary>
    public long? EventId { get; set; }

    /// <summary>مرجع رویداد/ارسال اصلی برای پرهیز از ارسال یا ثبت تکراری.</summary>
    public string? ReferenceId { get; set; }
    public string? Link { get; set; }

    /// <summary>جزئیات ارسال به‌تفکیک کانال (برای اقلام هشدار و ارسال مستقل).</summary>
    public List<AlertDeliveryDto> Deliveries { get; set; } = new();
}

// ======================= تعارض/قواعد مؤثر =======================

public class AlertRuleConflictDto
{
    public AlertEventSourceType SourceType { get; set; }
    public string? MetricOrEventKey { get; set; }
    public string Message { get; set; } = string.Empty;
    public List<AlertRuleConflictCandidateDto> Candidates { get; set; } = new();
}

public class AlertRuleConflictCandidateDto
{
    public string Origin { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public AlertSeverity Severity { get; set; }
}

public class EffectiveRulesResponseDto
{
    public List<EffectiveRuleDto> Rules { get; set; } = new();
    public List<AlertRuleConflictDto> Conflicts { get; set; } = new();
}

public class EffectiveRuleDto
{
    public string Origin { get; set; } = string.Empty;
    public int? RuleId { get; set; }
    public int? TemplateItemId { get; set; }
    public string? TemplateName { get; set; }
    public string Title { get; set; } = string.Empty;
    public AlertEventSourceType SourceType { get; set; }
    public string? EventKey { get; set; }
    public AlertMetric? Metric { get; set; }
    public AlertComparisonOperator ComparisonOperator { get; set; }
    public double? ThresholdLow { get; set; }
    public double? ThresholdHigh { get; set; }
    public string Unit { get; set; } = string.Empty;
    public AlertSeverity Severity { get; set; }
    public int SustainedMinutes { get; set; }
    public int ConfirmationCount { get; set; }
    public int CooldownMinutes { get; set; }
    public List<string> Channels { get; set; } = new();
    public bool IsCriticalSafety { get; set; }
}

// ======================= کتابخانه الگوها =======================

public class AlertRuleTemplateDto
{
    public int Id { get; set; }
    public Guid TemplateGroupKey { get; set; }
    public int? OrganizationId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public AlertRuleTemplateCategory Category { get; set; }
    public string? DiseaseTag { get; set; }
    public int Version { get; set; }
    public bool IsLatest { get; set; }
    public bool IsActive { get; set; }
    public bool IsGlobal { get; set; }
    public AlertApprovalStatus ApprovalStatus { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
    public List<AlertRuleTemplateItemDto> Items { get; set; } = new();
}

public class AlertRuleTemplateItemDto
{
    public int Id { get; set; }
    public AlertEventSourceType SourceType { get; set; }
    public string? EventKey { get; set; }
    public AlertMetric Metric { get; set; }
    public string? MeasurementType { get; set; }
    public AlertComparisonOperator ComparisonOperator { get; set; }
    public double? ThresholdLow { get; set; }
    public double? ThresholdHigh { get; set; }
    public double? BaselineValue { get; set; }
    public string Unit { get; set; } = string.Empty;
    public AlertSeverity Severity { get; set; }
    public int SustainedMinutes { get; set; }
    public int ConfirmationCount { get; set; }
    public int CooldownMinutes { get; set; }
    public int? RepeatIntervalMinutes { get; set; }
    public string? AlertInstruction { get; set; }
    public bool IsCriticalSafety { get; set; }
    public int SortOrder { get; set; }
}

public class NotificationMessageTemplateDto
{
    public int Id { get; set; }
    public Guid TemplateGroupKey { get; set; }
    public int? OrganizationId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public AlertMessageCategory Category { get; set; }
    public AlertEventSourceType SourceType { get; set; }
    public string? EventKey { get; set; }
    public AlertSeverity? Severity { get; set; }
    public NotificationDeliveryChannel? Channel { get; set; }
    public AlertRecipientRelationship? TargetRelationship { get; set; }
    public List<string> TargetRoles { get; set; } = new();
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public int Version { get; set; }
    public bool IsLatest { get; set; }
    public bool IsActive { get; set; }
    public AlertApprovalStatus ApprovalStatus { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
}

// ======================= پیام‌های خانواده =======================

public class PatientFamilyMessageDto
{
    public long Id { get; set; }
    public int CareRecipientId { get; set; }
    public string SenderUserId { get; set; } = string.Empty;
    public string SenderName { get; set; } = string.Empty;
    public NotificationDeliveryChannel Channel { get; set; }
    public string? Subject { get; set; }
    public string Body { get; set; } = string.Empty;
    public AlertDeliveryStatus Status { get; set; }
    public DateTime? ScheduledAtUtc { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public List<PatientFamilyMessageRecipientDto> Recipients { get; set; } = new();
}

public class PatientFamilyMessageRecipientDto
{
    public long Id { get; set; }
    public string? UserId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }
    public AlertDeliveryStatus Status { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public string? ProviderMessageId { get; set; }
    public string? ErrorMessage { get; set; }
}

// ======================= بدنه‌های درخواست =======================

/// <summary>
/// به‌روزرسانی جزئی پروفایل اعلان بیمار. هر فیلد <c>null</c> یعنی «تغییر نده»،
/// بنابراین ارسال تنها <c>{ isEnabled }</c> (مثل سوییچ فعال/غیرفعال در نمای کلی)
/// سایر تنظیمات (رضایت، یادداشت، وراثت سازمانی) را بازنشانی نمی‌کند.
/// </summary>
public class UpdateProfileRequest
{
    public bool? IsEnabled { get; set; }
    public bool? InheritOrganizationSettings { get; set; }

    /// <summary>کلید کلی ارسال اعلان درون‌برنامه‌ای برای این بیمار.</summary>
    public bool? InAppEnabled { get; set; }

    /// <summary>کلید کلی ارسال پیامک برای این بیمار.</summary>
    public bool? SmsEnabled { get; set; }

    /// <summary>کلید کلی ارسال ایمیل برای این بیمار.</summary>
    public bool? EmailEnabled { get; set; }

    public AlertConsentStatus? ConsentStatus { get; set; }
    public string? Notes { get; set; }
}

public class CreateAssignmentRequest
{
    public int TemplateId { get; set; }
    public int Priority { get; set; }
}

public class SaveAlertRuleRequest
{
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
    public TimeOnly? ActiveFromTime { get; set; }
    public TimeOnly? ActiveToTime { get; set; }
    public List<string> Channels { get; set; } = new();
    public int? MessageTemplateId { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsCriticalSafety { get; set; }
}

public class SaveAlertRecipientRequest
{
    public AlertRecipientRelationship Relationship { get; set; } = AlertRecipientRelationship.FamilyMember;
    public string? UserId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }
    public int Priority { get; set; }
    public int EscalationOrder { get; set; }
    public int? EscalationTimeoutMinutes { get; set; }
    public List<string> AllowedChannels { get; set; } = new();
    public List<string> AllowedSeverities { get; set; } = new();
    public AlertConsentStatus ConsentStatus { get; set; } = AlertConsentStatus.Unknown;
    public bool IsActive { get; set; } = true;
    public string? Notes { get; set; }
}

public class SaveBaselineRangesRequest
{
    public List<PatientBaselineRangeDto> Ranges { get; set; } = new();
}

public class AcknowledgeEventRequest
{
    public string? Note { get; set; }
}

public class SendFamilyMessageRequest
{
    public List<long> RecipientIds { get; set; } = new();
    public NotificationDeliveryChannel Channel { get; set; } = NotificationDeliveryChannel.InApp;
    public string? Subject { get; set; }
    public string? Body { get; set; }
    public int? MessageTemplateId { get; set; }
}

public class SaveAlertRuleTemplateRequest
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public AlertRuleTemplateCategory Category { get; set; } = AlertRuleTemplateCategory.Custom;
    public string? DiseaseTag { get; set; }
    public bool IsActive { get; set; } = true;
    public List<AlertRuleTemplateItemDto> Items { get; set; } = new();
}

public class SaveNotificationMessageTemplateRequest
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public AlertMessageCategory Category { get; set; } = AlertMessageCategory.Custom;
    public AlertEventSourceType SourceType { get; set; } = AlertEventSourceType.Custom;
    public string? EventKey { get; set; }
    public AlertSeverity? Severity { get; set; }
    public NotificationDeliveryChannel? Channel { get; set; }
    public AlertRecipientRelationship? TargetRelationship { get; set; }
    public List<string> TargetRoles { get; set; } = new();
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}
