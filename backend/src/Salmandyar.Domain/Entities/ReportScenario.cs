namespace Salmandyar.Domain.Entities;

/// <summary>
/// سناریوی مراقبتی (بیماری یا تجهیز پزشکی) در کتابخانه گزارش پرستاری سالمندیار.
/// هر سناریو مجموعه‌ای از آیتم‌های اختصاصی را در سه دسته اصلی گزارش (ارزیابی/اقدامات/نتیجه) فراهم می‌کند
/// و می‌تواند با سایر سناریوها برای یک بیمار ترکیب شود.
/// </summary>
public class ReportScenario
{
    public int Id { get; set; }

    /// <summary>کلید پایدار سناریو (Stable Key) برای Seedهای Idempotent.</summary>
    public string Code { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    /// <summary>کلید گروه بالینی (مثال: G1 برای سالمندان).</summary>
    public string GroupKey { get; set; } = string.Empty;

    /// <summary>عنوان گروه بالینی (مثال: سالمندان و مراقبت عمومی).</summary>
    public string GroupTitle { get; set; } = string.Empty;

    public int Order { get; set; }

    public bool IsActive { get; set; } = true;
    public bool IsDeleted { get; set; } = false;

    public virtual ICollection<ReportItem> Items { get; set; } = new List<ReportItem>();
}
