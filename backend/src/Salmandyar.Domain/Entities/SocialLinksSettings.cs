namespace Salmandyar.Domain.Entities;

/// <summary>
/// تنظیمات لینک شبکه‌های اجتماعی سایت (اینستاگرام، یوتیوب، بله، تلگرام، واتساپ، آپارات).
/// این تنظیمات از پنل ادمین قابل مدیریت است و در فوتر و بخش‌های مختلف سایت نمایش داده می‌شود.
/// مقدار خالی برای هر شبکه یعنی آن آیکون در سایت نمایش داده نشود.
/// </summary>
public class SocialLinksSettings
{
    public int Id { get; set; }

    public string? InstagramUrl { get; set; }
    public string? YoutubeUrl { get; set; }
    public string? BaleUrl { get; set; }
    public string? TelegramUrl { get; set; }
    public string? WhatsappUrl { get; set; }
    public string? AparatUrl { get; set; }
}
