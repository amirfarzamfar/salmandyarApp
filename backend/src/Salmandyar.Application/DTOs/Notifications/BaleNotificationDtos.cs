using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Notifications;

/// <summary>یک مقصد ارسال اعلان در بله (گروه یا کانال).</summary>
public class BaleNotificationDestinationDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string ChatId { get; set; } = string.Empty;
    public BaleDestinationType Type { get; set; }
    public bool IsEnabled { get; set; } = true;
}

/// <summary>درخواست ذخیره یک مقصد بله. Id=0 به معنای مقصد جدید است.</summary>
public class UpdateBaleNotificationDestinationDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string ChatId { get; set; } = string.Empty;
    public BaleDestinationType Type { get; set; }
    public bool IsEnabled { get; set; } = true;
}

/// <summary>تنظیمات کامل ربات بله و مقاصد آن برای ماژول اعلان‌های پیامکی.</summary>
public class BaleNotificationSettingsDto
{
    public bool HasBotToken { get; set; }
    public string? BotTokenMasked { get; set; }
    public bool DryRun { get; set; }
    public List<BaleNotificationDestinationDto> Destinations { get; set; } = new();
    public DateTime? UpdatedAt { get; set; }
}

/// <summary>درخواست ذخیره تنظیمات ربات بله و مقاصد آن.</summary>
public class UpdateBaleNotificationSettingsDto
{
    /// <summary>توکن جدید ربات؛ در صورت خالی بودن، توکن قبلی حفظ می‌شود.</summary>
    public string? BotToken { get; set; }

    /// <summary>پاک کردن توکن ذخیره‌شده.</summary>
    public bool ClearBotToken { get; set; }

    public bool DryRun { get; set; }

    public List<UpdateBaleNotificationDestinationDto> Destinations { get; set; } = new();
}

/// <summary>نتیجه تست اتصال ربات بله.</summary>
public class BaleNotificationTestResultDto
{
    public bool Success { get; set; }
    public string? BotName { get; set; }
    public string? BotUsername { get; set; }
    public string? Error { get; set; }
}

/// <summary>یک مقصد کشف‌شده بله (گروه/کانال/چت) به‌همراه شناسه عددی آن.</summary>
public class BaleDiscoveredChatDto
{
    public string ChatId { get; set; } = string.Empty;
    public string? Title { get; set; }
    public string? Username { get; set; }
    public string? Type { get; set; }
}

/// <summary>نتیجه کشف مقاصد بله از پیام‌های دریافتی ربات.</summary>
public class BaleDiscoverChatsResultDto
{
    public bool Success { get; set; }
    public string? Error { get; set; }
    public List<BaleDiscoveredChatDto> Chats { get; set; } = new();
}

/// <summary>نتیجه ارسال پیام آزمایشی به یک مقصد بله.</summary>
public class BaleDestinationTestResultDto
{
    public string Title { get; set; } = string.Empty;
    public string ChatId { get; set; } = string.Empty;
    public bool Success { get; set; }
    public string? Error { get; set; }
}

/// <summary>نتیجه ارسال پیام آزمایشی به تمام مقاصد فعال بله.</summary>
public class BaleTestSendResultDto
{
    public bool Success { get; set; }
    public string? Error { get; set; }
    public string Message { get; set; } = string.Empty;
    public int SuccessCount { get; set; }
    public int FailureCount { get; set; }
    public List<BaleDestinationTestResultDto> Results { get; set; } = new();
}

/// <summary>درخواست ارسال پیام آزمایشی بله؛ در صورت خالی بودن متن، متن پیش‌فرض استفاده می‌شود.</summary>
public class SendBaleTestMessageDto
{
    public string? Message { get; set; }
}

/// <summary>پیام رویدادی که باید به مقاصد بله ارسال شود.</summary>
public class BaleNotificationMessage
{
    public string EventKey { get; set; } = string.Empty;
    public string EventDisplayName { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string? ReferenceId { get; set; }
    public int? PatientId { get; set; }
    public string? Link { get; set; }
}
