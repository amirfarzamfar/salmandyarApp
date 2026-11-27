namespace Salmandyar.Application.Services.Ads;

/// <summary>نتیجه ارسال پیام به بله.</summary>
public class AdBaleSendResult
{
    public bool Success { get; set; }
    public string? ExternalMessageId { get; set; }
    public string? Error { get; set; }
    /// <summary>آیا خطا موقتی است و باید دوباره تلاش شود؟</summary>
    public bool IsTransient { get; set; }
}

/// <summary>اطلاعات ربات بله.</summary>
public class AdBaleBotInfo
{
    public bool Success { get; set; }
    public long? BotId { get; set; }
    public string? FirstName { get; set; }
    public string? Username { get; set; }
    public string? Error { get; set; }
}

/// <summary>یک مقصد (گروه/کانال/چت خصوصی) که ربات بله آن را دیده است.</summary>
public class AdBaleDiscoveredChat
{
    /// <summary>شناسه عددی چت؛ مقدار معتبر برای پارامتر chat_id در ارسال.</summary>
    public string ChatId { get; set; } = string.Empty;
    public string? Title { get; set; }
    public string? Username { get; set; }
    /// <summary>نوع چت: private / group / supergroup / channel</summary>
    public string? Type { get; set; }
}

/// <summary>نتیجه کشف مقاصد بله از طریق getUpdates.</summary>
public class AdBaleChatsResult
{
    public bool Success { get; set; }
    public string? Error { get; set; }
    public List<AdBaleDiscoveredChat> Chats { get; set; } = new();
}

/// <summary>
/// کلاینت سطح پایین ارتباط با Bot API بله. نقطه دسترسی پیش‌فرض: https://tapi.bale.ai/bot{token}/METHOD
/// </summary>
public interface IAdBaleClient
{
    Task<AdBaleBotInfo> GetMeAsync(string botToken, CancellationToken cancellationToken = default);

    Task<AdBaleSendResult> SendMessageAsync(
        string botToken,
        string chatId,
        string text,
        CancellationToken cancellationToken = default);

    Task<AdBaleSendResult> SendPhotoAsync(
        string botToken,
        string chatId,
        string photoUrl,
        string? caption,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// کشف مقاصدی که ربات بله دیده است (getUpdates). خروجی شامل شناسه عددی چت است
    /// تا برای کانال‌ها و گروه‌های خصوصی که یوزرنیم ندارند نیز قابل استفاده باشد.
    /// </summary>
    Task<AdBaleChatsResult> GetRecentChatsAsync(string botToken, CancellationToken cancellationToken = default);
}
