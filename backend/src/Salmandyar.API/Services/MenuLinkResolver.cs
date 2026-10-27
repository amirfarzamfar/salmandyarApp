using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Services;

/// <summary>
/// سرویس کمکی ساخت و پاک‌سازی لینک آیتم‌های منو.
/// مسیر هر آیتم در زمان خواندن (نه ذخیره) از روی نوع منبع و نامک محتوای مرتبط ساخته می‌شود؛
/// بنابراین با تغییر عنوان یا نامک محتوا در CMS، منو خودکار به‌روز می‌ماند و لینک شکسته باقی نمی‌ماند.
/// </summary>
public static class MenuLinkResolver
{
    /// <summary>
    /// حداکثر عمق مجاز درخت منو؛ سطح ریشه عمق صفر است، پس حداکثر «سه» سطح نمایش (منو → زیرمنو → زیرمنوی دوم).
    /// </summary>
    public const int MaxDepth = 2;

    /// <summary>ساخت مسیر نهایی یک آیتم بر اساس نوع منبع و نامک محتوا.</summary>
    public static string? BuildContentPath(MenuLinkType type, string? slug)
    {
        var cleanSlug = CleanSlug(slug);
        if (cleanSlug == null) return null;

        return type switch
        {
            MenuLinkType.Article => $"/articles/{cleanSlug}",
            MenuLinkType.ArticleCategory => $"/articles/category/{cleanSlug}",
            MenuLinkType.Disease => $"/diseases/{cleanSlug}",
            MenuLinkType.City => $"/cities/{cleanSlug}",
            MenuLinkType.HealthTool => $"/tools/{cleanSlug}",
            MenuLinkType.ServiceLanding => $"/services/{cleanSlug}",
            MenuLinkType.Guide => $"/guides/{cleanSlug}",
            MenuLinkType.Author => $"/authors/{cleanSlug}",
            _ => null
        };
    }

    /// <summary>پاک‌سازی لینک دلخواه؛ فقط مسیرهای داخلی و نشانی‌های http/https معتبر پذیرفته می‌شوند.</summary>
    public static string? SanitizeUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        var trimmed = url.Trim();

        // جلوگیری از پروتکل‌های نسبی و اسکیم‌های خطرناک (javascript:, data:, vbscript:, //evil.com)
        if (trimmed.StartsWith("//", StringComparison.Ordinal)) return null;
        if (trimmed.StartsWith("#", StringComparison.Ordinal)) return trimmed;
        if (trimmed.StartsWith("/", StringComparison.Ordinal)) return ContainsControlChars(trimmed) ? null : trimmed;

        if (Uri.TryCreate(trimmed, UriKind.Absolute, out var absolute))
        {
            if (absolute.Scheme is not ("http" or "https")) return null;
            return ContainsControlChars(trimmed) ? null : trimmed;
        }

        // مسیر نسبی بدون اسلش ابتدایی؛ اگر شامل «:» باشد یعنی اسکیم ناشناخته است.
        if (trimmed.Contains(':')) return null;
        if (ContainsControlChars(trimmed)) return null;
        return "/" + trimmed;
    }

    /// <summary>
    /// ساخت لینک نهایی یک آیتم منو. برای محتوای CMS از نامک معتبر و برای بقیه از لینک دلخواه استفاده می‌شود.
    /// </summary>
    public static string? Resolve(MenuLinkType type, string? slug, string? customUrl)
    {
        var contentPath = BuildContentPath(type, slug);
        if (contentPath != null) return contentPath;
        return SanitizeUrl(customUrl);
    }

    private static bool ContainsControlChars(string value) =>
        value.Any(ch => char.IsControl(ch) || ch == '<' || ch == '>' || ch == '"' || ch == '\'');

    private static string? CleanSlug(string? slug)
    {
        if (string.IsNullOrWhiteSpace(slug)) return null;
        var trimmed = slug.Trim();
        if (ContainsControlChars(trimmed)) return null;
        if (trimmed.Contains('\\')) return null;
        return trimmed;
    }
}
