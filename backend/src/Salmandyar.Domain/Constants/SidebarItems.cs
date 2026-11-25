using System.Collections.ObjectModel;

namespace Salmandyar.Domain.Constants;

/// <summary>
/// تعریف یک زیرمنوی نوار ابزار کناری (سایدبار) پنل ادمین.
/// کلید هر زیرآیتم با الگوی "{parentKey}.{slug}" ساخته می‌شود و باید با کلید متناظر در سایدبار فرانت‌اند یکسان باشد.
/// </summary>
public sealed record SidebarSubItemDefinition(
    string Key,
    string DisplayName,
    int SortOrder,
    bool DefaultEnabled = true);

/// <summary>
/// تعریف یک آیتم نوار ابزار کناری (سایدبار) پنل ادمین به همراه زیرمنوهای آن.
/// افزودن آیتم جدید صرفاً با اضافه‌کردن یک رکورد به این رجیستری انجام می‌شود
/// و نیازی به تغییر منطق سیستم ندارد (Configuration-driven).
/// کلید هر آیتم باید با کلید متناظر در سایدبار فرانت‌اند یکسان باشد.
/// </summary>
public sealed record SidebarItemDefinition(
    string Key,
    string DisplayName,
    string Group,
    int SortOrder,
    bool DefaultEnabled = true,
    IReadOnlyList<SidebarSubItemDefinition>? SubItems = null);

/// <summary>ارجاع به یک زیرآیتم به همراه کلید آیتم والد آن.</summary>
public sealed record SidebarSubItemRef(string ParentKey, SidebarSubItemDefinition Definition);

/// <summary>
/// رجیستری مرکزی ماژول‌های اکوسیستم ادمین سالمندیار (درخت نوار ابزار کناری).
/// «هر ماژول = یک آیتم یا زیرآیتم سایدبار». Super Admin می‌تواند برای هر سازمان
/// هر آیتم/زیرآیتم را فعال یا غیرفعال کند.
/// </summary>
public static class SidebarItems
{
    public static IReadOnlyList<SidebarItemDefinition> All { get; } =
    [
        new("dashboard", "داشبورد", "عمومی", 10),
        new("patients", "مدیریت بیماران", "مراقبت", 20),
        new("services", "مدیریت خدمات", "مراقبت", 30),
        new("home-care-requests", "درخواست‌های Home Care", "درخواست‌ها", 40),
        new("guest-requests", "درخواست‌های بدون ثبت‌نام", "درخواست‌ها", 50),
        new("users", "مدیریت کاربران", "کاربران و پرسنل", 60),
        new("self-service-access", "دسترسی ثبت اطلاعات", "کاربران و پرسنل", 70),
        new("shifts", "مدیریت شیفت‌ها", "کاربران و پرسنل", 80),
        new("lab-catalog", "مدیریت آزمایش‌ها", "بالینی", 90),
        new("patient-services", "مدیریت خدمات بیماران", "بالینی", 100),
        new("medication-administration", "پایش مصرف دارو", "بالینی", 110),
        new(
            "care-plans", "برنامه مراقبتی", "مراقبت", 120,
            SubItems:
            [
                new("care-plans.list", "لیست برنامه‌ها", 10),
                new("care-plans.new", "ایجاد برنامه جدید", 20),
                new("care-plans.board", "داشبورد اجرای روز", 30)
            ]),
        new("report-config", "پیکربندی گزارشات", "گزارش‌ها", 130),
        new(
            "assessments", "مدیریت آزمون‌ها", "ارزیابی", 140,
            SubItems:
            [
                new("assessments.list", "لیست آزمون‌ها", 10),
                new("assessments.user-assignments", "مدیریت آزمون کاربران", 20),
                new("assessments.create", "ایجاد آزمون", 30),
                new("assessments.matching", "تطبیق هوشمند", 40),
                new("assessments.reports", "گزارش آزمون‌ها", 50)
            ]),
        new(
            "user-evaluations", "مدیریت ارزیابی کاربران", "ارزیابی", 150,
            SubItems:
            [
                new("user-evaluations.list", "لیست فرم‌های ارزیابی", 10),
                new("user-evaluations.user-assignments", "مدیریت ارزیابی کاربران", 20),
                new("user-evaluations.create", "ایجاد فرم ارزیابی", 30)
            ]),
        new(
            "contracts", "مدیریت قراردادها", "مالی", 160,
            SubItems:
            [
                new("contracts.list", "لیست شابلون‌ها", 10),
                new("contracts.assignments", "تخصیص‌های قرارداد", 20),
                new("contracts.templates-create", "ایجاد شابلون قرارداد", 30)
            ]),
        new("personnel", "مدیریت پرسنل", "کاربران و پرسنل", 170),
        new(
            "academy", "آکادمی سالمندیار", "آموزش", 180,
            SubItems:
            [
                new("academy.list", "لیست آموزش‌ها", 10),
                new("academy.create", "ایجاد آموزش جدید", 20),
                new("academy.categories", "دسته‌بندی‌ها", 30),
                new("academy.reports", "گزارش‌ها و آمار", 40)
            ]),
        new(
            "cms", "مدیریت محتوا (CMS)", "محتوا", 190,
            SubItems:
            [
                new("cms.articles", "مقالات", 10),
                new("cms.articles-create", "نوشتن مقاله جدید", 20),
                new("cms.diseases", "بیماری‌ها", 30),
                new("cms.cities", "شهرها", 40),
                new("cms.guides", "راهنماها", 50),
                new("cms.tools", "ابزارهای سلامت", 60),
                new("cms.authors", "نویسندگان و پزشکان", 70),
                new("cms.services", "لندینگ خدمات (SEO)", 80),
                new("cms.landings", "لندینگ", 90),
                new("cms.taxonomy", "دسته‌بندی‌ها و تگ‌ها", 100),
                new("cms.media", "مدیریت رسانه‌ها", 110)
            ]),
        new("sms-notifications", "مدیریت اعلان‌های پیامکی", "ارتباطات", 200),
        new(
            "ads", "نیازمندی‌ها", "محتوا", 210,
            SubItems:
            [
                new("ads.dashboard", "داشبورد و آمار", 10),
                new("ads.listings", "لیست آگهی‌ها", 20),
                new("ads.listings-create", "ثبت آگهی جدید", 30),
                new("ads.categories", "دسته‌بندی‌ها", 40),
                new("ads.contact-requests", "درخواست‌های ارتباط", 50),
                new("ads.publications", "انتشار بله", 60),
                new("ads.settings", "تنظیمات و قالب‌ها", 70)
            ]),
        new("menus", "مدیریت منوها", "محتوا", 220),
        new(
            "settings", "تنظیمات", "سیستم", 230,
            SubItems:
            [
                new("settings.notifications", "تنظیمات پیام", 10),
                new("settings.auth-otp", "ورود با رمز یکبار مصرف", 20),
                new("settings.password-reset", "بازیابی رمز عبور", 30),
                new("settings.medication-alerts", "تنظیم پیام هشدار دارو", 40),
                new("settings.social-links", "شبکه‌های اجتماعی", 50)
            ])
    ];

    public static IReadOnlyDictionary<string, SidebarItemDefinition> ByKey { get; } =
        new ReadOnlyDictionary<string, SidebarItemDefinition>(
            All.ToDictionary(x => x.Key, x => x, StringComparer.OrdinalIgnoreCase));

    /// <summary>نگاشت تخت همه زیرآیتم‌ها بر اساس کلید آن‌ها به همراه کلید والد.</summary>
    public static IReadOnlyDictionary<string, SidebarSubItemRef> SubItemsByKey { get; } =
        new ReadOnlyDictionary<string, SidebarSubItemRef>(
            All
                .SelectMany(parent => (parent.SubItems ?? []).Select(sub => new SidebarSubItemRef(parent.Key, sub)))
                .ToDictionary(x => x.Definition.Key, x => x, StringComparer.OrdinalIgnoreCase));

    /// <summary>همه کلیدهای آیتم و زیرآیتم.</summary>
    public static IReadOnlyList<string> AllKeys { get; } =
        All.Select(x => x.Key).Concat(SubItemsByKey.Keys).ToList();

    public static IReadOnlyList<string> DefaultEnabledKeys { get; } =
        All.Where(x => x.DefaultEnabled).Select(x => x.Key)
            .Concat(SubItemsByKey.Values.Where(x => x.Definition.DefaultEnabled).Select(x => x.Definition.Key))
            .ToList();

    /// <summary>آیا کلید داده‌شده یک آیتم یا زیرآیتم شناخته‌شده است؟</summary>
    public static bool IsKnownKey(string key) =>
        ByKey.ContainsKey(key) || SubItemsByKey.ContainsKey(key);
}
