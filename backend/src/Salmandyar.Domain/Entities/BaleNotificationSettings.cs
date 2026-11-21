namespace Salmandyar.Domain.Entities;

/// <summary>
/// تنظیمات اتصال ربات بله برای ماژول «مدیریت اعلان‌های پیامکی» (تک‌رکوردی).
/// توکن ربات فقط در Backend نگه‌داری می‌شود و هرگز کامل در API یا Frontend نمایش داده نمی‌شود.
/// </summary>
public class BaleNotificationSettings
{
    public int Id { get; set; }

    /// <summary>توکن ربات بله. این مقدار محرمانه است.</summary>
    public string? BotToken { get; set; }

    /// <summary>
    /// حالت آزمایشی: پیام به بله ارسال نمی‌شود و فقط نتیجه شبیه‌سازی می‌گردد.
    /// برای تست بدون توکن واقعی کاربرد دارد.
    /// </summary>
    public bool DryRun { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
