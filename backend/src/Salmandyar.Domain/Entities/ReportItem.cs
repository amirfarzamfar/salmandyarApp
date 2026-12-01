namespace Salmandyar.Domain.Entities;

public class ReportItem
{
    public int Id { get; set; }
    public int CategoryId { get; set; }
    public virtual ReportCategory Category { get; set; } = null!;

    /// <summary>کلید پایدار آیتم برای Seed های Idempotent.</summary>
    public string? Code { get; set; }

    /// <summary>سناریوی مراقبتی مالک آیتم؛ برای آیتم‌های مشترک بدون سناریو مقدار null است.</summary>
    public int? ScenarioId { get; set; }
    public virtual ReportScenario? Scenario { get; set; }

    public string Title { get; set; } = string.Empty;
    public string DefaultValue { get; set; } = string.Empty; // The text template or default value

    /// <summary>نوع ورودی فیلد: text | textarea | number | date | time | datetime</summary>
    public string InputType { get; set; } = "text";

    /// <summary>واحد اندازه‌گیری فیلدهای عددی (مثال: میلی‌متر جیوه)؛ در غیر این صورت null.</summary>
    public string? Unit { get; set; }

    public int? ParentId { get; set; } // For sub-items
    public virtual ReportItem? Parent { get; set; }
    public virtual ICollection<ReportItem> SubItems { get; set; } = new List<ReportItem>();

    public int Order { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsDeleted { get; set; } = false;
}
