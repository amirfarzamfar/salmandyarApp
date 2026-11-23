namespace Salmandyar.Domain.Entities.CarePlan;

public class CareActionCategory
{
    public int Id { get; set; }

    /// <summary>کد ثابت و یکتا؛ برای دسته‌های سیستمی پیش‌فرض مقدارگذاری می‌شود</summary>
    public string Code { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconKey { get; set; }

    /// <summary>دسته سیستمی (سفارش‌دهی‌شده) در برابر دسته اختصاصی</summary>
    public bool IsSystem { get; set; }
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }

    /// <summary>null = دسته سراسری؛ مقدار = دسته اختصاصی همان برنامه</summary>
    public int? CarePlanId { get; set; }
    public virtual CarePlan? CarePlan { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
