using System.Globalization;
using System.Text;
using System.Text.Json;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>ابزارهای مشترک ماژول یار بازار (اسلاگ، کد یکتا، تبدیل لیست JSON).</summary>
internal static class MarketplaceHelpers
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    /// <summary>نرمال‌سازی حروف فارسی و حذف نویسه‌های کنترلی.</summary>
    public static string NormalizePersian(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        var sb = new StringBuilder(value.Length);
        foreach (var ch in value)
        {
            sb.Append(ch switch
            {
                'ي' => 'ی',
                'ك' => 'ک',
                '\u200c' => ' ',
                '\u200f' => ' ',
                '\u200e' => ' ',
                _ => ch
            });
        }

        return sb.ToString().Trim();
    }

    /// <summary>ساخت اسلاگ با حفظ حروف فارسی؛ در صورت خالی بودن مقدار پیش‌فرض برمی‌گرداند.</summary>
    public static string Slugify(string? value, string fallback = "item")
    {
        var normalized = NormalizePersian(value);
        var sb = new StringBuilder();
        var lastDash = false;

        foreach (var ch in normalized)
        {
            if (char.IsLetterOrDigit(ch))
            {
                sb.Append(char.ToLowerInvariant(ch));
                lastDash = false;
            }
            else if (ch is ' ' or '-' or '_' or '.' or ',' or '،' or '؛')
            {
                if (!lastDash && sb.Length > 0)
                {
                    sb.Append('-');
                    lastDash = true;
                }
            }
        }

        var slug = sb.ToString().Trim('-');
        if (string.IsNullOrWhiteSpace(slug))
        {
            slug = fallback;
        }

        if (slug.Length > 180)
        {
            slug = slug[..180].Trim('-');
        }

        return slug;
    }

    /// <summary>تولید کد نمایشی یکتا با پیشوند مشخص.</summary>
    public static string GenerateCode(string prefix) =>
        $"{prefix}-{DateTime.UtcNow:yyMMddHHmmss}-{Random.Shared.Next(100, 999).ToString(CultureInfo.InvariantCulture)}";

    /// <summary>تبدیل JSON ذخیره‌شده به لیست رشته‌ها؛ در صورت خرابی، لیست خالی برمی‌گرداند.</summary>
    public static List<string> DeserializeStringList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return new List<string>();
        }

        try
        {
            var list = JsonSerializer.Deserialize<List<string>>(json, JsonOptions);
            return list?.Where(x => !string.IsNullOrWhiteSpace(x)).ToList() ?? new List<string>();
        }
        catch (JsonException)
        {
            return new List<string>();
        }
    }

    /// <summary>تبدیل لیست رشته‌ها به JSON برای ذخیره‌سازی؛ لیست خالی به null تبدیل می‌شود.</summary>
    public static string? SerializeStringList(IEnumerable<string>? values)
    {
        var list = values?
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(x => x.Trim())
            .Distinct()
            .ToList();

        return list == null || list.Count == 0 ? null : JsonSerializer.Serialize(list, JsonOptions);
    }
}
