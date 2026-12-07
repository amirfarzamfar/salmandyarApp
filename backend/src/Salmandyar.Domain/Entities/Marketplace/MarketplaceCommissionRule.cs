using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// قاعدهٔ کمیسیون پلتفرم سالمندیار برای خدمات بازار.
/// می‌تواند سراسری، مخصوص یک دسته یا مخصوص یک ارائه‌دهنده باشد.
/// هنگام محاسبهٔ مالی هر رزرو، قاعدهٔ با بالاترین اولویت و فعال انتخاب می‌شود.
/// </summary>
public class MarketplaceCommissionRule
{
    public int Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public MarketplaceCommissionScope Scope { get; set; } = MarketplaceCommissionScope.Global;

    public int? CategoryId { get; set; }
    public virtual MarketplaceCategory? Category { get; set; }

    public Guid? ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile? ProviderProfile { get; set; }

    /// <summary>درصد کمیسیون پلتفرم (۰ تا ۱۰۰).</summary>
    public decimal CommissionPercent { get; set; }

    /// <summary>مبلغ ثابت اضافهٔ کمیسیون (اختیاری).</summary>
    public decimal FixedAmount { get; set; }

    /// <summary>اولویت انتخاب در صورت تعدد قواعد (عدد بزرگ‌تر = اولویت بالاتر).</summary>
    public int Priority { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime StartDate { get; set; } = DateTime.UtcNow;
    public DateTime? EndDate { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
