namespace Salmandyar.Domain.Enums;

/// <summary>
/// محل نمایش یک منو در سایت. هر منو تنها به یکی از این نواحی تعلق دارد.
/// </summary>
public enum MenuLocation
{
    /// <summary>هدر اصلی سایت (منوی دسکتاپ/تبلت)</summary>
    Header = 0,

    /// <summary>فوتر سایت</summary>
    Footer = 1,

    /// <summary>منوی کشویی موبایل</summary>
    Mobile = 2
}

/// <summary>
/// نوع منبع محتوایی که یک آیتم منو به آن اشاره می‌کند.
/// لینک نهایی هر آیتم در زمان خواندن از روی همین منبع و شناسهٔ محتوا ساخته می‌شود
/// تا با تغییر عنوان/نامک محتوا، منو خودکار به‌روز بماند.
/// </summary>
public enum MenuLinkType
{
    /// <summary>لینک دلخواه (داخلی یا خارجی)</summary>
    Custom = 0,

    /// <summary>مقاله</summary>
    Article = 1,

    /// <summary>دسته‌بندی مقالات</summary>
    ArticleCategory = 2,

    /// <summary>بیماری</summary>
    Disease = 3,

    /// <summary>شهر</summary>
    City = 4,

    /// <summary>ابزار سلامت</summary>
    HealthTool = 5,

    /// <summary>لندینگ خدمات / صفحه سئو</summary>
    ServiceLanding = 6,

    /// <summary>راهنما</summary>
    Guide = 7,

    /// <summary>نویسنده / پزشک</summary>
    Author = 8,

    /// <summary>سایر صفحات منتشرشده و ثابت سایت</summary>
    StaticPage = 9
}
