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
}
