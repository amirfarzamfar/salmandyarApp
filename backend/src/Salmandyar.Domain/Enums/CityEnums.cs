namespace Salmandyar.Domain.Enums;

/// <summary>
/// وضعیت بازار محلی هر شهر. این وضعیت مستقل از وضعیت انتشار صفحه و وضعیت SEO است.
/// </summary>
public enum CityMarketStatus
{
    /// <summary>در حال برنامه‌ریزی</summary>
    Planning = 0,

    /// <summary>در حال جذب نیرو</summary>
    Recruiting = 1,

    /// <summary>آماده دریافت درخواست</summary>
    ReadyForRequests = 2,

    /// <summary>فعالیت محدود</summary>
    LimitedOperation = 3,

    /// <summary>فعالیت کامل</summary>
    FullyOperational = 4,

    /// <summary>موقتاً غیرفعال</summary>
    TemporarilyInactive = 5
}

/// <summary>
/// وضعیت انتشار و ایندکس صفحهٔ عمومی شهر.
/// </summary>
public enum CityPublishStatus
{
    /// <summary>پیش‌نویس</summary>
    Draft = 0,

    /// <summary>نیازمند تکمیل</summary>
    NeedsCompletion = 1,

    /// <summary>آماده انتشار</summary>
    ReadyToPublish = 2,

    /// <summary>منتشرشده</summary>
    Published = 3,

    /// <summary>منتشرشده با Noindex</summary>
    PublishedNoIndex = 4,

    /// <summary>غیرفعال</summary>
    Inactive = 5
}
