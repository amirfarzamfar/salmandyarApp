using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Alerting;

/// <summary>
/// الگوی قواعد هشدار (کتابخانهٔ مرکزی). هر ردیف یک نسخه از الگو است؛ نسخه‌های یک الگو
/// در <see cref="TemplateGroupKey"/> مشترک‌اند و تنها جدیدترین نسخه <see cref="IsLatest"/> است.
/// </summary>
public class AlertRuleTemplate
{
    public int Id { get; set; }

    /// <summary>کلید گروه نسخه‌ها؛ نسخه‌های یک الگو این مقدار را مشترک دارند.</summary>
    public Guid TemplateGroupKey { get; set; } = Guid.NewGuid();

    /// <summary>سازمان مالک؛ <c>null</c> یعنی الگوی سراسری سیستم.</summary>
    public int? OrganizationId { get; set; }

    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }

    public AlertRuleTemplateCategory Category { get; set; } = AlertRuleTemplateCategory.General;

    /// <summary>برچسب بیماری/شرایط کاربردی (مثلاً diabetes, hypertension).</summary>
    public string? DiseaseTag { get; set; }

    public int Version { get; set; } = 1;
    public bool IsLatest { get; set; } = true;
    public bool IsActive { get; set; } = true;

    /// <summary>آیا الگوی پیش‌فرض سراسری سالمندیار است.</summary>
    public bool IsGlobal { get; set; }

    public AlertApprovalStatus ApprovalStatus { get; set; } = AlertApprovalStatus.Draft;

    public string? OwnerUserId { get; set; }
    public string? CreatedByUserId { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }

    public virtual ICollection<AlertRuleTemplateItem> Items { get; set; } = new List<AlertRuleTemplateItem>();
}

/// <summary>یک قاعدهٔ شاخص درون یک الگو.</summary>
public class AlertRuleTemplateItem
{
    public int Id { get; set; }

    public int TemplateId { get; set; }
    public virtual AlertRuleTemplate Template { get; set; } = null!;

    public AlertEventSourceType SourceType { get; set; } = AlertEventSourceType.VitalSign;

    /// <summary>کلید رویداد برای منابع غیرعلائم حیاتی (دارو/برنامه مراقبتی).</summary>
    public string? EventKey { get; set; }

    public AlertMetric Metric { get; set; }

    /// <summary>نوع اندازه‌گیری برای شاخص‌هایی مثل قند خون (Fasting/Random).</summary>
    public string? MeasurementType { get; set; }

    public AlertComparisonOperator ComparisonOperator { get; set; }
    public double? ThresholdLow { get; set; }
    public double? ThresholdHigh { get; set; }
    public double? BaselineValue { get; set; }
    public string Unit { get; set; } = string.Empty;

    public AlertSeverity Severity { get; set; } = AlertSeverity.Medium;

    /// <summary>مدت تداوم لازم شرط (دقیقه) پیش از صدور هشدار.</summary>
    public int SustainedMinutes { get; set; }

    /// <summary>تعداد اندازه‌گیری تأییدکننده لازم برای صدور هشدار.</summary>
    public int ConfirmationCount { get; set; } = 1;

    /// <summary>مدت جلوگیری از ارسال تکراری (دقیقه).</summary>
    public int CooldownMinutes { get; set; } = 30;

    /// <summary>سیاست تکرار هشدار (دقیقه)؛ <c>null</c> یعنی تکرار ندارد.</summary>
    public int? RepeatIntervalMinutes { get; set; }

    public string? AlertInstruction { get; set; }

    /// <summary>آیا این قاعده حد بحرانی ایمنی است (مستقل از تنظیمات عادی بیمار).</summary>
    public bool IsCriticalSafety { get; set; }

    public int SortOrder { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
