using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Alerting;

/// <summary>
/// بانک هوشمند الگوهای پیام (نسخه‌دار). متن پیام‌ها با متغیرهای پویا مانند
/// <c>PatientName</c>, <c>MetricName</c>, <c>MeasuredValue</c>, <c>Severity</c> ذخیره می‌شود.
/// </summary>
public class NotificationMessageTemplate
{
    public int Id { get; set; }

    /// <summary>کلید گروه نسخه‌ها.</summary>
    public Guid TemplateGroupKey { get; set; } = Guid.NewGuid();

    /// <summary>سازمان مالک؛ <c>null</c> یعنی الگوی سراسری سیستم.</summary>
    public int? OrganizationId { get; set; }

    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;

    public AlertMessageCategory Category { get; set; } = AlertMessageCategory.Custom;
    public AlertEventSourceType SourceType { get; set; } = AlertEventSourceType.Custom;

    /// <summary>کلید رویداد مرتبط (برای پیشنهاد هوشمند).</summary>
    public string? EventKey { get; set; }

    /// <summary>شدت هدف؛ <c>null</c> یعنی برای همهٔ شدت‌ها.</summary>
    public AlertSeverity? Severity { get; set; }

    /// <summary>کانال هدف؛ <c>null</c> یعنی برای همهٔ کانال‌ها.</summary>
    public NotificationDeliveryChannel? Channel { get; set; }

    /// <summary>مخاطب هدف.</summary>
    public AlertRecipientRelationship? TargetRelationship { get; set; }

    /// <summary>نقش‌های هدف (کلید نقش‌ها با کاما).</summary>
    public string? TargetRolesCsv { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;

    public int Version { get; set; } = 1;
    public bool IsLatest { get; set; } = true;
    public bool IsActive { get; set; } = true;

    public AlertApprovalStatus ApprovalStatus { get; set; } = AlertApprovalStatus.Draft;

    public string? CreatedByUserId { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}
