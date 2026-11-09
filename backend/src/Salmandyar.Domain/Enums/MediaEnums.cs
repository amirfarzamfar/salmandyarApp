namespace Salmandyar.Domain.Enums;

/// <summary>
/// سطح دسترسی فایل رسانه. Public از طریق URL عمومی در دسترس است و
/// Private فقط از طریق Endpoint امن و بررسی مجوز قابل دریافت است.
/// </summary>
public enum MediaAccessLevel
{
    Public = 0,
    Private = 1
}

/// <summary>وضعیت تأیید فایل رسانه در گردش کار بازبینی.</summary>
public enum MediaApprovalStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2,
    Archived = 3
}

/// <summary>منبع اولیه ایجاد رسانه (برای گزارش‌گیری و مهاجرت).</summary>
public enum MediaSourceType
{
    AdminUpload = 0,
    Article = 1,
    Landing = 2,
    Profile = 3,
    Medical = 4,
    Migration = 5,
    Other = 6
}

/// <summary>سیاست نگهداری فایل.</summary>
public enum MediaRetentionPolicy
{
    None = 0,
    Days30 = 1,
    Days90 = 2,
    Years1 = 3,
    Permanent = 4
}

/// <summary>نوع نسخه‌های مشتق‌شده تصویر (Variants).</summary>
public enum MediaVariantType
{
    Thumbnail = 0,
    Medium = 1,
    Large = 2,
    WebP = 3,
    OgImage = 4
}

/// <summary>نوع عملیات ثبت‌شده در لاگ فعالیت رسانه.</summary>
public enum MediaActivityAction
{
    Upload = 0,
    Update = 1,
    Delete = 2,
    Approve = 3,
    Reject = 4,
    Replace = 5,
    Download = 6,
    Access = 7,
    CategoryChange = 8,
    Archive = 9,
    Restore = 10,
    PolicyCreate = 11,
    PolicyUpdate = 12,
    PolicyDelete = 13,
    CategoryCreate = 14,
    CategoryUpdate = 15,
    CategoryDelete = 16,
    UsageLink = 17,
    UsageUnlink = 18,
    TagChange = 19
}

/// <summary>نتیجه عملیات در لاگ فعالیت.</summary>
public enum MediaActivityResult
{
    Success = 0,
    Failure = 1
}

/// <summary>دامنه دسترسی نقش در سیاست دسترسی رسانه.</summary>
public enum MediaAccessScope
{
    All = 0,
    Own = 1,
    AssignedCases = 2,
    PublicOnly = 3,
    ContentOnly = 4
}
