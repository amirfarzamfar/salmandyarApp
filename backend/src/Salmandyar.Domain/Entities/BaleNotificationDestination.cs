using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities;

/// <summary>
/// یک مقصد ارسال اعلان‌های پیامکی در بله (گروه یا کانال).
/// هر تعداد مقصد می‌تواند تعریف شود و اعلان‌های فعال برای بله به همه مقاصد فعال ارسال می‌شوند.
/// </summary>
public class BaleNotificationDestination
{
    public int Id { get; set; }

    /// <summary>عنوان نمایشی مقصد (برای شناسایی در پنل مدیریت).</summary>
    public string Title { get; set; } = string.Empty;

    /// <summary>شناسه عددی یا یوزرنیم گروه/کانال در بله.</summary>
    public string ChatId { get; set; } = string.Empty;

    /// <summary>نوع مقصد (گروه یا کانال).</summary>
    public BaleDestinationType Type { get; set; }

    /// <summary>آیا ارسال به این مقصد فعال است.</summary>
    public bool IsEnabled { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
