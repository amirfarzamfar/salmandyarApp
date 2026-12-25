using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// سیستم درخواست و گفت‌وگوی داخلی سالمندیار برای آگهی‌ها (مارکت‌پلیس آگهی).
/// این ماژول کاملاً مستقل از <see cref="AdContactRequest"/> است و آن را تغییر نمی‌دهد.
/// ارتباط آگهی فقط از طریق <see cref="AdListingId"/> برقرار می‌شود (بدون تغییر در آگهی).
/// </summary>
public class AdMarketplaceRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>کد رهگیری نمایشی و یکتا.</summary>
    public string Code { get; set; } = string.Empty;

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    /// <summary>کاربر ثبت‌کنندهٔ درخواست.</summary>
    public string SenderUserId { get; set; } = string.Empty;
    public virtual User SenderUser { get; set; } = null!;

    /// <summary>نوع اقدام متقاضی بر اساس نوع آگهی.</summary>
    public AdServiceRequestType RequestType { get; set; } = AdServiceRequestType.General;

    public AdServiceRequestStatus Status { get; set; } = AdServiceRequestStatus.Submitted;

    /// <summary>موضوع اختیاری درخواست.</summary>
    public string? Subject { get; set; }

    /// <summary>متن پیام اولیه‌ی متقاضی.</summary>
    public string Message { get; set; } = string.Empty;

    /// <summary>شمارهٔ تماس متقاضی در لحظهٔ ثبت درخواست (اسنپ‌شات).</summary>
    public string? ContactPhone { get; set; }

    /// <summary>
    /// مسئول پاسخ‌گویی این درخواست. اگر null باشد، درخواست در «صندوق مدیریتی» قرار می‌گیرد
    /// و سوپرادمین می‌تواند آن را تخصیص دهد.
    /// </summary>
    public string? AssignedResponderUserId { get; set; }
    public virtual User? AssignedResponderUser { get; set; }
    public DateTime? AssignedAt { get; set; }

    public DateTime LastStatusChangedAt { get; set; } = DateTime.UtcNow;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ClosedAt { get; set; }

    public virtual ICollection<AdMarketplaceConversation> Conversations { get; set; } = new List<AdMarketplaceConversation>();
    public virtual ICollection<AdMarketplaceTimelineEvent> TimelineEvents { get; set; } = new List<AdMarketplaceTimelineEvent>();
    public virtual ICollection<AdMarketplaceAdminNote> AdminNotes { get; set; } = new List<AdMarketplaceAdminNote>();
}

/// <summary>رویداد تایم‌لاین درخواست (ثبت، تخصیص، تغییر وضعیت و ...).</summary>
public class AdMarketplaceTimelineEvent
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid RequestId { get; set; }
    public virtual AdMarketplaceRequest Request { get; set; } = null!;
    public AdMarketplaceTimelineEventType EventType { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? ActorUserId { get; set; }
    public virtual User? ActorUser { get; set; }
    public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
}

/// <summary>یادداشت مدیریتی روی درخواست (فقط برای پنل مدیریت/نظارت).</summary>
public class AdMarketplaceAdminNote
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid RequestId { get; set; }
    public virtual AdMarketplaceRequest Request { get; set; } = null!;
    public string AuthorUserId { get; set; } = string.Empty;
    public virtual User AuthorUser { get; set; } = null!;
    public string Note { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>مکالمهٔ اختصاصی مرتبط با یک درخواست.</summary>
public class AdMarketplaceConversation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid RequestId { get; set; }
    public virtual AdMarketplaceRequest Request { get; set; } = null!;
    public AdConversationStatus Status { get; set; } = AdConversationStatus.Active;
    public DateTime? LastMessageAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<AdMarketplaceConversationParticipant> Participants { get; set; } = new List<AdMarketplaceConversationParticipant>();
    public virtual ICollection<AdMarketplaceMessage> Messages { get; set; } = new List<AdMarketplaceMessage>();
    public virtual ICollection<AdMarketplaceReport> Reports { get; set; } = new List<AdMarketplaceReport>();
}

/// <summary>عضو مکالمه با وضعیت آخرین مطالعه (برای پیام خوانده‌نشده).</summary>
public class AdMarketplaceConversationParticipant
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ConversationId { get; set; }
    public virtual AdMarketplaceConversation Conversation { get; set; } = null!;
    public string UserId { get; set; } = string.Empty;
    public virtual User User { get; set; } = null!;
    public string RoleLabel { get; set; } = string.Empty;
    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastReadAt { get; set; }
}

/// <summary>پیام ذخیره‌شده در مکالمهٔ مارکت‌پلیس آگهی.</summary>
public class AdMarketplaceMessage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ConversationId { get; set; }
    public virtual AdMarketplaceConversation Conversation { get; set; } = null!;

    /// <summary>فرستنده؛ برای پیام‌های سیستمی null است.</summary>
    public string? SenderUserId { get; set; }
    public virtual User? SenderUser { get; set; }

    public AdMarketplaceMessageType MessageType { get; set; } = AdMarketplaceMessageType.Text;
    public string Body { get; set; } = string.Empty;
    public DateTime SentAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<AdMarketplaceMessageAttachment> Attachments { get; set; } = new List<AdMarketplaceMessageAttachment>();
}

/// <summary>پیوست پیام.</summary>
public class AdMarketplaceMessageAttachment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid MessageId { get; set; }
    public virtual AdMarketplaceMessage Message { get; set; } = null!;
    public string OriginalFileName { get; set; } = string.Empty;
    public string StoredFileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public string FileUrl { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
}

/// <summary>گزارش تخلف یک مکالمه توسط کاربر.</summary>
public class AdMarketplaceReport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ConversationId { get; set; }
    public virtual AdMarketplaceConversation Conversation { get; set; } = null!;
    public string ReporterUserId { get; set; } = string.Empty;
    public virtual User ReporterUser { get; set; } = null!;
    public string Reason { get; set; } = string.Empty;
    public string? Description { get; set; }
    public AdConversationReportStatus Status { get; set; } = AdConversationReportStatus.Open;
    public string? ReviewedByUserId { get; set; }
    public virtual User? ReviewedByUser { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// تنظیمات هر آگهی برای ماژول گفت‌وگو (تعیین مسئول پاسخ‌گویی پیش‌فرض آگهی‌های ادمین).
/// این جدول کاملاً جدا از منطق ثبت/انتشار آگهی است و آن را تغییر نمی‌دهد.
/// </summary>
public class AdMarketplaceListingSetting
{
    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    /// <summary>مسئول پاسخ‌گویی پیش‌فرض آگهی (عمدتاً برای آگهی‌های ادمین).</summary>
    public string? ResponderUserId { get; set; }
    public virtual User? ResponderUser { get; set; }

    /// <summary>آیا گفت‌وگوی این آگهی فعال است؟</summary>
    public bool IsChatEnabled { get; set; } = true;

    /// <summary>پیام خوش‌آمد/خودکار اختیاری در آغاز مکالمه.</summary>
    public string? AutoReplyMessage { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// تنظیمات سراسری ماژول گفت‌وگوی آگهی (تک‌سطری).
/// به‌صورت پیش‌فرض پیامک غیرفعال است.
/// </summary>
public class AdMarketplaceChatSettings
{
    /// <summary>شناسهٔ ثابت تک‌سطری.</summary>
    public int Id { get; set; } = 1;
    public bool ChatEnabled { get; set; } = true;
    /// <summary>ارسال پیامک برای رویدادهای چت — پیش‌فرض غیرفعال (تصمیم کاربر).</summary>
    public bool SmsNotificationsEnabled { get; set; } = false;
    public bool AllowAttachments { get; set; } = true;
    public int MaxMessageLength { get; set; } = 2000;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public string? UpdatedByUserId { get; set; }
}
