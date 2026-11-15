namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// تنظیمات اتصال به پیام‌رسان بله (تک‌رکوردی).
/// توکن ربات فقط در Backend نگهداری می‌شود و هرگز در API عمومی، Frontend یا Log نمایش داده نمی‌شود.
/// </summary>
public class AdBaleSettings
{
    public int Id { get; set; }

    /// <summary>توکن ربات بله. این مقدار محرمانه است.</summary>
    public string? BotToken { get; set; }

    /// <summary>شناسه عددی یا یوزرنیم کانال.</summary>
    public string? ChannelId { get; set; }

    /// <summary>شناسه عددی یا یوزرنیم گروه.</summary>
    public string? GroupId { get; set; }

    public bool ChannelEnabled { get; set; }
    public bool GroupEnabled { get; set; }

    /// <summary>امضای انتهای پیام.</summary>
    public string? Signature { get; set; }

    public bool ShowPhoneNumber { get; set; } = true;
    public bool ShowAdCode { get; set; } = true;
    public bool ShowDetailsLink { get; set; } = true;
    public bool SendFeaturedImage { get; set; }

    /// <summary>آدرس پایه سایت برای ساخت لینک جزئیات آگهی.</summary>
    public string? PublicSiteBaseUrl { get; set; }

    /// <summary>
    /// حالت آزمایشی: پیام به بله ارسال نمی‌شود و فقط نتیجه شبیه‌سازی می‌گردد.
    /// برای تست بدون توکن واقعی کاربرد دارد.
    /// </summary>
    public bool DryRun { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
