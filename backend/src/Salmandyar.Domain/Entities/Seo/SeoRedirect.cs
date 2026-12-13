namespace Salmandyar.Domain.Entities.Seo;

/// <summary>
/// قاعدهٔ ریدایرکت داخلی (۳۰۱/۳۰۲/۳۰۸) برای مدیریت تغییر آدرس صفحات داخلی سایت.
/// این موجودیت فقط نگاشت مسیر است و هیچ عملیات DNS یا SSL انجام نمی‌دهد.
/// </summary>
public class SeoRedirect
{
    public int Id { get; set; }

    /// <summary>مسیر مبدأ نرمال‌شده و یکتا (با اسلش ابتدایی، بدون دامنه و بدون query).</summary>
    public string FromPath { get; set; } = string.Empty;

    /// <summary>مسیر مقصد (نسبی با اسلش ابتدایی یا مطلق روی دامنهٔ رسمی سایت).</summary>
    public string ToPath { get; set; } = string.Empty;

    /// <summary>کد وضعیت HTTP ریدایرکت: 301 (دائمی)، 302 یا 308.</summary>
    public int StatusCode { get; set; } = 301;

    public bool IsActive { get; set; } = true;

    /// <summary>تعداد دفعاتی که این قاعده اعمال شده است (آمار اختیاری).</summary>
    public int Hits { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }
}
