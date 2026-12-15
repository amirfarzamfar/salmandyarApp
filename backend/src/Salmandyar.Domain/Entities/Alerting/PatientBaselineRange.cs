using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Alerting;

/// <summary>
/// محدودهٔ بالینی اختصاصی بیمار. تفکیک صریح محدودهٔ هدف، محدودهٔ هشدار،
/// حدود بحرانی ایمنی و مقدار پایه. تغییر محدودهٔ بالینی تنها با تأیید مسئول مجاز است.
/// </summary>
public class PatientBaselineRange
{
    public int Id { get; set; }

    public int ProfileId { get; set; }
    public virtual PatientNotificationProfile Profile { get; set; } = null!;

    public int CareRecipientId { get; set; }

    public AlertMetric Metric { get; set; }
    public string? MeasurementType { get; set; }
    public string Unit { get; set; } = string.Empty;

    /// <summary>محدودهٔ هدف اختصاصی بیمار.</summary>
    public double? TargetLower { get; set; }
    public double? TargetUpper { get; set; }

    /// <summary>محدودهٔ هشدار.</summary>
    public double? AlertLower { get; set; }
    public double? AlertUpper { get; set; }

    /// <summary>حدود بحرانی ایمنی — مستقل از تنظیمات عادی و همیشه فعال.</summary>
    public double? CriticalLower { get; set; }
    public double? CriticalUpper { get; set; }

    /// <summary>مقدار پایهٔ ثبت‌شدهٔ بیمار (در صورت تأیید بالینی).</summary>
    public double? BaselineValue { get; set; }

    public bool IsClinicallyApproved { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}
