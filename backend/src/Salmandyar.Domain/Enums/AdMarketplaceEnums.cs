namespace Salmandyar.Domain.Enums;

/// <summary>
/// چرخهٔ وضعیت درخواست کاربر روی آگهی (سیستم تعاملی مارکت‌پلیس آگهی).
/// این Enum کاملاً مستقل از <see cref="AdContactRequestStatus"/> است که مربوط به فرم تماس مهمان می‌باشد.
/// </summary>
public enum AdServiceRequestStatus
{
    /// <summary>ثبت‌شده؛ هنوز توسط طرف مقابل مشاهده نشده است.</summary>
    Submitted = 0,
    /// <summary>توسط طرف مقابل مشاهده شده است.</summary>
    Viewed = 1,
    /// <summary>در حال مذاکره.</summary>
    Negotiating = 2,
    /// <summary>پذیرفته‌شده.</summary>
    Accepted = 3,
    /// <summary>ردشده.</summary>
    Rejected = 4,
    /// <summary>لغوشده توسط درخواست‌دهنده.</summary>
    Cancelled = 5,
    /// <summary>تکمیل‌شده.</summary>
    Completed = 6
}

/// <summary>نوع اقدام متقاضی بر اساس نوع آگهی (استخدام پرستار، ارائه خدمت، تجهیزات و ...).</summary>
public enum AdServiceRequestType
{
    /// <summary>همکاری/استخدام (برای آگهی‌های استخدام پرستار).</summary>
    Cooperation = 0,
    /// <summary>دریافت خدمت پرستاری/درمانی.</summary>
    ServiceRequest = 1,
    /// <summary>درخواست مراقب برای سالمند.</summary>
    CaregiverRequest = 2,
    /// <summary>خرید یا استعلام تجهیزات پزشکی.</summary>
    Purchase = 3,
    /// <summary>استعلام عمومی.</summary>
    Inquiry = 4,
    /// <summary>پیشنهاد همکاری سازمانی.</summary>
    OrganizationalCooperation = 5,
    /// <summary>سایر/عمومی.</summary>
    General = 6
}

/// <summary>وضعیت مکالمهٔ اختصاصی مرتبط با درخواست.</summary>
public enum AdConversationStatus
{
    /// <summary>فعال و قابل گفت‌وگو.</summary>
    Active = 0,
    /// <summary>مسدودشده (ارسال پیام ممنوع).</summary>
    Blocked = 1,
    /// <summary>بسته‌شده.</summary>
    Closed = 2
}

/// <summary>وضعیت بررسی گزارش تخلف مکالمه.</summary>
public enum AdConversationReportStatus
{
    /// <summary>باز و در انتظار بررسی.</summary>
    Open = 0,
    /// <summary>بررسی‌شده.</summary>
    Reviewed = 1,
    /// <summary>رد‌شده (بی‌اساس).</summary>
    Dismissed = 2
}

/// <summary>نوع پیام در مکالمهٔ مارکت‌پلیس آگهی.</summary>
public enum AdMarketplaceMessageType
{
    /// <summary>پیام متنی کاربر.</summary>
    Text = 0,
    /// <summary>پیام سیستمی (ثبت درخواست، تغییر وضعیت و ...).</summary>
    System = 1,
    /// <summary>پیام دارای پیوست.</summary>
    Attachment = 2
}

/// <summary>نوع رویداد تایم‌لاین درخواست مارکت‌پلیس آگهی.</summary>
public enum AdMarketplaceTimelineEventType
{
    /// <summary>ثبت درخواست.</summary>
    RequestSubmitted = 0,
    /// <summary>تخصیص مسئول پاسخ‌گویی.</summary>
    ResponderAssigned = 1,
    /// <summary>تغییر وضعیت.</summary>
    StatusChanged = 2,
    /// <summary>ثبت یادداشت مدیریتی.</summary>
    NoteAdded = 3,
    /// <summary>ثبت گزارش تخلف.</summary>
    ReportSubmitted = 4,
    /// <summary>بررسی گزارش تخلف.</summary>
    ReportReviewed = 5,
    /// <summary>بسته‌شدن مکالمه.</summary>
    ConversationClosed = 6
}
