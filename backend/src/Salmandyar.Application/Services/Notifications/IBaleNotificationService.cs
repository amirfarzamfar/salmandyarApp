using Salmandyar.Application.DTOs.Notifications;

namespace Salmandyar.Application.Services.Notifications;

/// <summary>
/// سرویس مدیریت ربات بله در ماژول «مدیریت اعلان‌های پیامکی».
/// تنظیمات ربات و مقاصد (گروه‌ها/کانال‌ها) را نگه‌داری می‌کند و اعلان‌های فعال را
/// به همه مقاصد فعال بله ارسال و در جدول لاگ مشترک (با کانال Bale) ثبت می‌کند.
/// </summary>
public interface IBaleNotificationService
{
    Task<BaleNotificationSettingsDto> GetSettingsAsync();

    Task<BaleNotificationSettingsDto> UpdateSettingsAsync(UpdateBaleNotificationSettingsDto dto);

    Task<BaleNotificationTestResultDto> TestConnectionAsync();

    /// <summary>
    /// کشف مقاصدی که ربات بله دیده است؛ برای کانال‌ها/گروه‌های خصوصی که یوزرنیم ندارند
    /// شناسه عددی معتبر برمی‌گرداند.
    /// </summary>
    Task<BaleDiscoverChatsResultDto> DiscoverChatsAsync();

    /// <summary>
    /// ارسال یک پیام آزمایشی به همه مقاصد فعال بله و بازگرداندن نتیجه هر مقصد.
    /// برای تشخیص خطاهایی مثل «no such group or user» کاربرد دارد.
    /// </summary>
    Task<BaleTestSendResultDto> SendTestAsync(SendBaleTestMessageDto dto);

    /// <summary>
    /// ارسال یک پیام رویداد به همه مقاصد فعال بله و ثبت لاگ برای هر مقصد.
    /// تعداد ارسال‌های موفق را بازمی‌گرداند و هیچ خطایی را به فراخوان منتقل نمی‌کند.
    /// </summary>
    Task<int> SendEventMessageAsync(BaleNotificationMessage message, CancellationToken cancellationToken = default);
}
