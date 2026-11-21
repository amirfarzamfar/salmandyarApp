namespace Salmandyar.Domain.Entities;

/// <summary>
/// تنظیمات اعلان پیامکی برای یک رویداد مشخص (مثلاً «ثبت درخواست فوری» یا «ثبت‌نام کاربر جدید»).
/// هر رویداد یک رکورد دارد و گیرندگان، قالب پیامک و وضعیت فعال/غیرفعال در همین رکورد نگه‌داری می‌شوند.
/// از سرویس پیامک موجود پروژه (INotificationService) برای ارسال استفاده می‌شود.
/// </summary>
public class SmsNotificationRule
{
    public int Id { get; set; }

    /// <summary>کلید یکتای رویداد (NotificationEventKeys).</summary>
    public string EventKey { get; set; } = string.Empty;

    public string DisplayName { get; set; } = string.Empty;

    /// <summary>ارسال پیامک برای این رویداد فعال است یا خیر.</summary>
    public bool IsEnabled { get; set; }

    /// <summary>قالب متن پیامک با متغیرهای {Placeholder}.</summary>
    public string SmsTemplate { get; set; } = string.Empty;

    /// <summary>نقش‌های سیستمی که باید پیامک را دریافت کنند (JSON آرایه رشته).</summary>
    public string RecipientRolesJson { get; set; } = "[]";

    /// <summary>شناسه کاربران مشخص انتخاب‌شده از سیستم (JSON آرایه رشته).</summary>
    public string RecipientUserIdsJson { get; set; } = "[]";

    /// <summary>مخاطبان دستی خارج از سیستم: نام، نام خانوادگی و موبایل (JSON آرایه آبجکت).</summary>
    public string ManualRecipientsJson { get; set; } = "[]";

    /// <summary>نقش‌هایی که ثبت‌نام آن‌ها باعث ارسال اعلان می‌شود (فقط برای رویداد ثبت‌نام).</summary>
    public string TriggerRolesJson { get; set; } = "[]";

    /// <summary>سقف تعداد گیرندگان برای جلوگیری از ارسال انبوه ناخواسته.</summary>
    public int MaxRecipients { get; set; } = 50;

    /// <summary>ارسال این اعلان به گروه‌ها و کانال‌های بله (مقاصد تنظیم‌شده) فعال است یا خیر.</summary>
    public bool SendToBale { get; set; }

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public string? UpdatedByUserId { get; set; }
}
