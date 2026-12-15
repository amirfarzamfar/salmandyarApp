using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Alerting;

/// <summary>
/// قاعدهٔ هشدار اختصاصی بیمار. این قاعده در زنجیرهٔ وراثت
/// (Global → Organization → Patient Templates → Patient Overrides) بالاترین اولویت را دارد.
/// </summary>
public class PatientAlertRule
{
    public int Id { get; set; }

    public int ProfileId { get; set; }
    public virtual PatientNotificationProfile Profile { get; set; } = null!;

    /// <summary>شناسه بیمار برای محدودسازی درست (Tenant Isolation).</summary>
    public int CareRecipientId { get; set; }

    public string Title { get; set; } = string.Empty;

    public AlertEventSourceType SourceType { get; set; } = AlertEventSourceType.VitalSign;

    /// <summary>کلید رویداد برای منابع غیرعلائم حیاتی.</summary>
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

    /// <summary>بازهٔ فعال بودن روزانه؛ <c>null</c> یعنی همیشه فعال.</summary>
    public TimeOnly? ActiveFromTime { get; set; }
    public TimeOnly? ActiveToTime { get; set; }

    /// <summary>کانال‌های مجاز ارسال (مقادیر <see cref="NotificationDeliveryChannel"/>) با کاما.</summary>
    public string ChannelsCsv { get; set; } = string.Empty;

    public int? MessageTemplateId { get; set; }
    public virtual NotificationMessageTemplate? MessageTemplate { get; set; }

    /// <summary>مبدأ تولید این قاعده در صورت کپی از الگو.</summary>
    public int? SourceTemplateItemId { get; set; }

    public bool IsActive { get; set; } = true;
    public bool IsCriticalSafety { get; set; }

    public AlertApprovalStatus ApprovalStatus { get; set; } = AlertApprovalStatus.Draft;

    public string? CreatedByUserId { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}
