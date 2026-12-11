using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>
/// ثبت و ممیزی خروجی موتور پیشنهاددهنده هوشمند. هر پیشنهاد تولیدشده با مبنای آن ذخیره می‌شود
/// تا قابل ردیابی، رسیدگی (تأیید/رد توسط پرستار) و ممیزی باشد.
/// هوش مصنوعی هرگز خودکار به برنامه فعال تبدیل نمی‌شود؛ این رکورد فقط یک «پیشنهاد» است.
/// </summary>
public class CareRecommendation
{
    public long Id { get; set; }

    public int CareRecipientId { get; set; }
    public virtual CareRecipient CareRecipient { get; set; } = null!;

    /// <summary>برنامه مرتبط در صورت وجود (پیشنهاد می‌تواند بدون برنامه فعال هم باشد).</summary>
    public int? CarePlanId { get; set; }
    public virtual CarePlan? CarePlan { get; set; }

    public CareRecommendationType Type { get; set; }
    public CareRecommendationSeverity Severity { get; set; }
    public CareRecommendationStatus Status { get; set; } = CareRecommendationStatus.New;
    public CareRecommendationSource Source { get; set; } = CareRecommendationSource.Rule;

    /// <summary>کلید قاعده تولیدکننده (برای جلوگیری از پیشنهاد تکراری).</summary>
    public string RuleKey { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    /// <summary>علت پیشنهاد (توضیح‌پذیری).</summary>
    public string Reason { get; set; } = string.Empty;

    /// <summary>اطلاعات مبنای پیشنهاد (JSON: مقادیر، تاریخ‌ها، بازه تحلیل).</summary>
    public string? EvidenceJson { get; set; }

    /// <summary>اقدام پیشنهادی برای بررسی توسط پرستار.</summary>
    public string? SuggestedAction { get; set; }

    /// <summary>محدودیت داده/اطمینان (مثال: داده ناقص یا قدیمی).</summary>
    public string? DataLimitation { get; set; }

    /// <summary>تعداد اقلام مرتبط (اقدامات پیشنهادی) در صورت وجود.</summary>
    public int? RelatedActionDefinitionId { get; set; }
    public virtual CareActionDefinition? RelatedActionDefinition { get; set; }

    public int? RelatedTemplateId { get; set; }
    public virtual CarePlanTemplate? RelatedTemplate { get; set; }

    /// <summary>ردیف/شناسه پیکربندی پایش مرتبط در صورت وجود.</summary>
    public string? RelatedMetric { get; set; }

    public DateTime GeneratedAtUtc { get; set; } = DateTime.UtcNow;

    public string? HandledById { get; set; }
    public DateTime? HandledAtUtc { get; set; }
    public string? HandleNote { get; set; }

    /// <summary>اثر انگشت یکتای پیشنهاد برای جلوگیری از تکرار (Recipient + RuleKey + Plan).</summary>
    public string DedupKey { get; set; } = string.Empty;
}
