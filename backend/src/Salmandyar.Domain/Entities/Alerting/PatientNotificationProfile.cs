using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Alerting;

/// <summary>
/// پروفایل مستقل مدیریت اعلان هر بیمار. مالک الگوهای فعال، قواعد اختصاصی،
/// گیرندگان و محدوده‌های پایه/بحرانی است.
/// </summary>
public class PatientNotificationProfile
{
    public int Id { get; set; }

    public int CareRecipientId { get; set; }
    public virtual CareRecipient CareRecipient { get; set; } = null!;

    public bool IsEnabled { get; set; } = true;

    /// <summary>وراثت تنظیمات از سطح سازمان (در صورت پشتیبانی).</summary>
    public bool InheritOrganizationSettings { get; set; } = true;

    public AlertConsentStatus ConsentStatus { get; set; } = AlertConsentStatus.Unknown;

    public string? Notes { get; set; }

    public string? CreatedByUserId { get; set; }
    public string? UpdatedByUserId { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }

    public virtual ICollection<PatientAlertTemplateAssignment> TemplateAssignments { get; set; } =
        new List<PatientAlertTemplateAssignment>();

    public virtual ICollection<PatientAlertRule> Rules { get; set; } = new List<PatientAlertRule>();

    public virtual ICollection<PatientAlertRecipient> Recipients { get; set; } =
        new List<PatientAlertRecipient>();

    public virtual ICollection<PatientBaselineRange> BaselineRanges { get; set; } =
        new List<PatientBaselineRange>();
}

/// <summary>تخصیص یک الگو به پروفایل بیمار.</summary>
public class PatientAlertTemplateAssignment
{
    public int Id { get; set; }

    public int ProfileId { get; set; }
    public virtual PatientNotificationProfile Profile { get; set; } = null!;

    public int TemplateId { get; set; }
    public virtual AlertRuleTemplate Template { get; set; } = null!;

    public bool IsActive { get; set; } = true;

    /// <summary>اولویت اعمال در صورت همپوشانی چند الگو (کمتر = بالاتر).</summary>
    public int Priority { get; set; }

    public string? AssignedByUserId { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
