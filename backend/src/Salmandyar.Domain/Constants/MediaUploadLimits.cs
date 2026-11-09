namespace Salmandyar.Domain.Constants;

/// <summary>
/// محدودیت‌های سراسری و سخت سیستم مدیریت رسانه.
/// سقف حجم هر فایل حداکثر ۸۰۰ کیلوبایت است و هیچ قانون آپلودی نمی‌تواند از آن بالاتر تنظیم شود.
/// </summary>
public static class MediaUploadLimits
{
    /// <summary>سقف سخت حجم هر فایل: ۸۰۰ کیلوبایت = 819200 بایت.</summary>
    public const long MaxSizeBytes = 800 * 1024;

    public const int MaxSizeKb = 800;
}
