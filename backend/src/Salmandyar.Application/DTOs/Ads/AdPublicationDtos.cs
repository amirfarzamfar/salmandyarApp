using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Ads;

public class AdPublicationDto
{
    public Guid Id { get; set; }
    public Guid AdListingId { get; set; }
    public string AdCode { get; set; } = string.Empty;
    public string AdTitle { get; set; } = string.Empty;
    public AdPublicationDestination Destination { get; set; }
    public AdBaleDeliveryStatus Status { get; set; }
    public string? TargetChatId { get; set; }
    public string? MessageText { get; set; }
    public DateTime? ScheduledAtUtc { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public DateTime? NextAttemptAtUtc { get; set; }
    public int AttemptCount { get; set; }
    public int MaxAttempts { get; set; }
    public string? LastError { get; set; }
    public string? ExternalMessageId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class AdPublicationQueryDto
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public Guid? AdListingId { get; set; }
    public AdPublicationDestination? Destination { get; set; }
    public AdBaleDeliveryStatus? Status { get; set; }
    public DateTime? ScheduledFrom { get; set; }
    public DateTime? ScheduledTo { get; set; }
    public bool SortDescending { get; set; } = true;
}

/// <summary>درخواست زمان‌بندی انتشار در بله برای یک یا چند مقصد.</summary>
public class ScheduleAdPublicationDto
{
    public bool PublishToChannel { get; set; }
    public bool PublishToGroup { get; set; }
    /// <summary>ساعت محلی ایران (Asia/Tehran).</summary>
    public DateTime ScheduledAtLocal { get; set; }
    /// <summary>متن نهایی پیام؛ اگر خالی باشد از قالب پیش‌فرض تولید می‌شود.</summary>
    public string? MessageText { get; set; }
}

public class UpdateAdPublicationScheduleDto
{
    public DateTime? ScheduledAtLocal { get; set; }
    public string? MessageText { get; set; }
}

/// <summary>درخواست انتشار فوری آگهی در بله (ارسال آنی بدون انتظار برای زمان‌بندی).</summary>
public class PublishAdPublicationNowDto
{
    public bool PublishToChannel { get; set; } = true;
    public bool PublishToGroup { get; set; }
    /// <summary>متن نهایی پیام؛ اگر خالی باشد از قالب پیش‌فرض تولید می‌شود.</summary>
    public string? MessageText { get; set; }
    /// <summary>قالب دلخواه برای تولید پیام؛ در صورت خالی بودن قالب مناسب آگهی انتخاب می‌شود.</summary>
    public int? TemplateId { get; set; }
}

public class AdPublicationPreviewRequestDto
{
    public Guid AdListingId { get; set; }
    public int? TemplateId { get; set; }
    public string? MessageTextOverride { get; set; }
}

public class AdPublicationPreviewDto
{
    public string MessageText { get; set; } = string.Empty;
    public int? TemplateId { get; set; }
    public string? TemplateTitle { get; set; }
}

public class AdBaleSettingsDto
{
    public bool HasBotToken { get; set; }
    /// <summary>نمایش ماسک‌شده توکن برای پنل ادمین (هرگز توکن کامل برگردانده نمی‌شود).</summary>
    public string? BotTokenMasked { get; set; }
    public string? ChannelId { get; set; }
    public string? GroupId { get; set; }
    public bool ChannelEnabled { get; set; }
    public bool GroupEnabled { get; set; }
    public string? Signature { get; set; }
    public bool ShowPhoneNumber { get; set; }
    public bool ShowAdCode { get; set; }
    public bool ShowDetailsLink { get; set; }
    public bool SendFeaturedImage { get; set; }
    public string? PublicSiteBaseUrl { get; set; }
    public bool DryRun { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class UpdateAdBaleSettingsDto
{
    /// <summary>اگر ارسال شود جایگزین توکن قبلی می‌شود؛ مقدار خالی یعنی تغییری اعمال نشود.</summary>
    public string? BotToken { get; set; }
    /// <summary>در صورت true بودن، توکن ذخیره‌شده پاک می‌شود.</summary>
    public bool ClearBotToken { get; set; }
    public string? ChannelId { get; set; }
    public string? GroupId { get; set; }
    public bool ChannelEnabled { get; set; }
    public bool GroupEnabled { get; set; }
    public string? Signature { get; set; }
    public bool ShowPhoneNumber { get; set; } = true;
    public bool ShowAdCode { get; set; } = true;
    public bool ShowDetailsLink { get; set; } = true;
    public bool SendFeaturedImage { get; set; }
    public string? PublicSiteBaseUrl { get; set; }
    public bool DryRun { get; set; }
}

public class AdBaleTemplateDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public int? CategoryId { get; set; }
    public string? CategoryTitle { get; set; }
    public AdType? AdType { get; set; }
    public string Body { get; set; } = string.Empty;
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class CreateAdBaleTemplateDto
{
    public string Title { get; set; } = string.Empty;
    public int? CategoryId { get; set; }
    public AdType? AdType { get; set; }
    public string Body { get; set; } = string.Empty;
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpdateAdBaleTemplateDto : CreateAdBaleTemplateDto
{
}

public class AdBaleTestResultDto
{
    public bool Success { get; set; }
    public string? BotName { get; set; }
    public string? BotUsername { get; set; }
    public string? Error { get; set; }
}

/// <summary>یک مقصد کشف‌شده بله (گروه/کانال/چت) به‌همراه شناسه عددی قابل استفاده.</summary>
public class AdBaleDiscoveredChatDto
{
    public string ChatId { get; set; } = string.Empty;
    public string? Title { get; set; }
    public string? Username { get; set; }
    public string? Type { get; set; }
}

/// <summary>نتیجه کشف مقاصد بله از پیام‌های دریافتی ربات.</summary>
public class AdBaleDiscoverChatsResultDto
{
    public bool Success { get; set; }
    public string? Error { get; set; }
    public List<AdBaleDiscoveredChatDto> Chats { get; set; } = new();
}

/// <summary>نتیجه ارسال پیام آزمایشی به یک مقصد انتشار.</summary>
public class AdBaleDestinationTestResultDto
{
    public AdPublicationDestination Destination { get; set; }
    public string? ChatId { get; set; }
    public bool Success { get; set; }
    public string? Error { get; set; }
}

/// <summary>نتیجه ارسال پیام آزمایشی به مقاصد فعال بخش آگهی‌ها.</summary>
public class AdBaleTestSendResultDto
{
    public bool Success { get; set; }
    public string? Error { get; set; }
    public string Message { get; set; } = string.Empty;
    public int SuccessCount { get; set; }
    public int FailureCount { get; set; }
    public List<AdBaleDestinationTestResultDto> Results { get; set; } = new();
}

/// <summary>درخواست ارسال پیام آزمایشی بله؛ در صورت خالی بودن متن، متن پیش‌فرض استفاده می‌شود.</summary>
public class SendAdBaleTestMessageDto
{
    public string? Message { get; set; }
}
