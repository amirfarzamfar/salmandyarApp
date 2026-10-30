namespace Salmandyar.Application.Services.Notifications;

/// <summary>اطلاعات لازم برای ارسال پیامک یک رویداد به گیرندگان تنظیم‌شده.</summary>
public class SmsDispatchContext
{
    /// <summary>کلید رویداد (مثلاً NotificationEventKeys.UserRegistered).</summary>
    public string EventKey { get; set; } = string.Empty;

    /// <summary>شناسه مرتبط با رویداد برای جلوگیری از ارسال تکراری (شناسه درخواست یا کاربر).</summary>
    public string? ReferenceId { get; set; }

    /// <summary>مقادیر متغیرهای قالب پیامک.</summary>
    public Dictionary<string, string> TemplateValues { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>نقش محرک رویداد (فقط برای رویداد ثبت‌نام جهت فیلتر نقش‌های مجاز).</summary>
    public string? TriggerRole { get; set; }
}

/// <summary>
/// سرویس مستقل و قابل استفاده مجدد برای ارسال اعلان‌های پیامکی رویدادها.
/// گیرندگان را از نقش‌ها، کاربران مشخص و مخاطبان دستی تجمیع می‌کند، شماره‌ها را نرمال و یکتا می‌کند
/// و ارسال را از طریق سرویس پیامک موجود پروژه انجام می‌دهد. خطا هرگز به رویداد اصلی منتقل نمی‌شود.
/// </summary>
public interface ISmsNotificationDispatcher
{
    /// <summary>ارسال اعلان رویداد و بازگرداندن تعداد پیامک‌های ارسال‌شده (یا تلاش‌شده).</summary>
    Task<int> DispatchAsync(SmsDispatchContext context, CancellationToken cancellationToken = default);
}
