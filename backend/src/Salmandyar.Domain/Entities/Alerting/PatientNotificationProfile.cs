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

    /// <summary>کلید کلی ارسال اعلان درون‌برنامه‌ای برای این بیمار.</summary>
    public bool InAppEnabled { get; set; } = true;

    /// <summary>کلید کلی ارسال پیامک برای این بیمار.</summary>
    public bool SmsEnabled { get; set; } = true;

    /// <summary>کلید کلی ارسال ایمیل برای این بیمار.</summary>
    public bool EmailEnabled { get; set; } = true;

    public AlertConsentStatus ConsentStatus { get; set; } = AlertConsentStatus.Unknown;

    public string? Notes { get; set; }

    /// <summary>
    /// قواعد عمومی اعلان دارو برای تمام داروهای بیمار (JSON از <c>MedicationNotificationDto</c>).
    /// این قواعد تنها برای داروهایی اعمال می‌شوند که قاعدهٔ اختصاصی برای همان رویداد ندارند و
    /// هرگز تنظیمات اختصاصی موجود داروها را بازنویسی نمی‌کنند.
    /// </summary>
    public string? GlobalMedicationNotificationsJson { get; set; }

    /// <summary>آیا قواعد عمومی اعلان داروی بیمار فعال است؟</summary>
    public bool GlobalMedicationNotificationsEnabled { get; set; }

    /// <summary>
    /// مهلت تاخیر مجاز پیش‌فرض (دقیقه) در قاعدهٔ عمومی — برای داروهایی که قاعدهٔ
    /// اختصاصی «هشدار فراموشی دوز» ندارند اعمال می‌شود. اگر خالی باشد، مقدار خود دارو استفاده می‌شود.
    /// </summary>
    public int? GlobalMedicationGracePeriodMinutes { get; set; }

    /// <summary>
    /// فعال بودن «تجمیع پیامک‌های هشدار دارو». در صورت فعال بودن، داروهایی که قاعدهٔ
    /// اختصاصی ندارند (و تنها مشمول قاعدهٔ عمومی می‌شوند) و زمان‌بندی پیامک آن‌ها در یک
    /// بازهٔ زمانی مشابه قرار می‌گیرد، در یک پیامک واحد تجمیع و برای هر
    /// (بیمار، نوبت مصرف، نوع هشدار، گیرنده) تنها یک‌بار ارسال می‌شوند.
    /// </summary>
    public bool MedicationBatchingEnabled { get; set; }

    /// <summary>
    /// بازهٔ تجمیع (دقیقه). پیامک‌های درون یک بازهٔ زمانی مشترک با هم تجمیع می‌شوند.
    /// خالی بودن یعنی مقدار پیش‌فرض (۶۰ دقیقه).
    /// </summary>
    public int? MedicationBatchingWindowMinutes { get; set; }

    /// <summary>
    /// تأخیر ارسال (دقیقه) پس از پایان بازهٔ تجمیع. خالی بودن یعنی بدون تأخیر.
    /// </summary>
    public int? MedicationBatchingDelayMinutes { get; set; }

    /// <summary>
    /// قالب سفارشی پیامک تجمیعی. در نبود آن، قالب پیش‌فرض سامانه استفاده می‌شود.
    /// جایگزین‌های قابل استفاده: <c>{PatientName}</c>، <c>{MedicationList}</c>،
    /// <c>{Count}</c>، <c>{Time}</c>، <c>{Date}</c>.
    /// </summary>
    public string? MedicationBatchingTemplate { get; set; }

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
