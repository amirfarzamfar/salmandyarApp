using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>ابزارهای کمکی ماژول نیازمندی‌ها (اسلاگ، برچسب‌های فارسی و قالب‌بندی مبلغ).</summary>
public static class AdHelpers
{
    /// <summary>ساخت اسلاگ با حفظ حروف فارسی و افزودن کد آگهی برای یکتایی.</summary>
    public static string BuildSlug(string title, string code)
    {
        var normalized = NormalizePersian(title);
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
            slug = "ad";
        }

        if (slug.Length > 200)
        {
            slug = slug[..200].Trim('-');
        }

        return $"{slug}-{code}".ToLowerInvariant();
    }

    public static string NormalizePersian(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;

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

    public static string FormatMoney(decimal value) =>
        value.ToString("N0", CultureInfo.InvariantCulture).Replace(",", "،");

    public static string AdTypeLabel(AdType type) => type switch
    {
        AdType.Employment => "استخدام و فرصت شغلی",
        AdType.Care => "مراقبت و درخواست نیرو",
        AdType.MedicalService => "خدمات پزشکی و پرستاری",
        AdType.Equipment => "تجهیزات و ملزومات پزشکی",
        AdType.Cooperation => "همکاری و مشارکت",
        _ => "نیازمندی"
    };

    public static string? CooperationTypeLabel(AdCooperationType? type) => type switch
    {
        AdCooperationType.FullTime => "تمام‌وقت",
        AdCooperationType.PartTime => "پاره‌وقت",
        AdCooperationType.ShiftWork => "شیفتی",
        AdCooperationType.NightShift => "شبانه",
        AdCooperationType.FullDayNight => "شبانه‌روزی",
        AdCooperationType.Hourly => "ساعتی",
        AdCooperationType.DailyWage => "روزمزد",
        AdCooperationType.Shift12Hours => "شیفت ۱۲ ساعته",
        AdCooperationType.Shift24Hours => "شیفت ۲۴ ساعته",
        AdCooperationType.Contract => "قراردادی",
        AdCooperationType.Project => "پروژه‌ای",
        _ => null
    };

    public static string? SalaryUnitLabel(AdSalaryUnit? unit) => unit switch
    {
        AdSalaryUnit.Monthly => "ماهانه",
        AdSalaryUnit.Daily => "روزانه",
        AdSalaryUnit.Hourly => "ساعتی",
        AdSalaryUnit.PerSession => "هر جلسه",
        AdSalaryUnit.PerShift => "هر شیفت",
        AdSalaryUnit.Yearly => "سالانه",
        _ => null
    };

    public static string GenderLabel(AdGenderRequirement gender) => gender switch
    {
        AdGenderRequirement.Male => "آقا",
        AdGenderRequirement.Female => "خانم",
        _ => "بدون محدودیت"
    };

    public static string DutyLabel(AdDuty duty) => duty.DutyType switch
    {
        AdDutyType.GeneralCare => "مراقبت عمومی",
        AdDutyType.VitalSignsMonitoring => "کنترل علائم حیاتی",
        AdDutyType.BloodSugarMonitoring => "کنترل قند خون",
        AdDutyType.Injections => "تزریقات",
        AdDutyType.WoundDressing => "پانسمان",
        AdDutyType.Catheterization => "سونداژ",
        AdDutyType.BathingAssistance => "کمک در استحمام",
        AdDutyType.FeedingAssistance => "کمک در غذا خوردن",
        AdDutyType.MobilityAssistance => "کمک در تحرک",
        AdDutyType.PatientTransfer => "جابه‌جایی بیمار",
        AdDutyType.MedicationManagement => "رسیدگی به داروها طبق نسخه",
        AdDutyType.Housekeeping => "امور منزل",
        AdDutyType.Cooking => "آشپزی",
        AdDutyType.ElderlyCompanionship => "همراهی سالمند",
        AdDutyType.Companionship => "همدمی",
        AdDutyType.NightCare => "مراقبت شبانه",
        AdDutyType.DailyStatusReport => "گزارش وضعیت روزانه",
        _ => string.IsNullOrWhiteSpace(duty.CustomText) ? "سایر موارد" : duty.CustomText!
    };

    public static string StatusLabel(AdStatus status) => status switch
    {
        AdStatus.Draft => "پیش‌نویس",
        AdStatus.PendingApproval => "در انتظار تأیید",
        AdStatus.Approved => "تأییدشده",
        AdStatus.Published => "منتشرشده",
        AdStatus.Rejected => "ردشده",
        AdStatus.Expired => "منقضی‌شده",
        AdStatus.Archived => "بایگانی‌شده",
        AdStatus.Cancelled => "لغوشده",
        _ => status.ToString()
    };

    /* -------------------- بلوک‌های محتوایی صفحهٔ فرود -------------------- */

    private const int MaxLandingBlocks = 40;

    private static readonly HashSet<string> AllowedLandingBlockTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "text", "heading", "list", "table", "image", "callout", "cta"
    };

    private static readonly HashSet<string> AllowedCalloutTones = new(StringComparer.OrdinalIgnoreCase)
    {
        "info", "warning", "success"
    };

    private static readonly JsonSerializerOptions LandingBlockJsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    /// <summary>
    /// اعتبارسنجی و نرمال‌سازی بلوک‌ها و تبدیل به JSON برای ذخیره در ستون LandingLayoutJson.
    /// ورودی‌های نامعتبر (نوع ناشناخته، بلوک خالی، آدرس غیرمجاز) حذف می‌شوند و در صورت خالی‌بودن نتیجه، null برگردانده می‌شود.
    /// </summary>
    public static string? SerializeLandingBlocks(List<AdLandingBlockDto>? blocks)
    {
        var normalized = NormalizeLandingBlocks(blocks);
        return normalized.Count == 0 ? null : JsonSerializer.Serialize(normalized, LandingBlockJsonOptions);
    }

    /// <summary>خواندن بلوک‌های محتوایی از JSON ذخیره‌شده؛ در صورت خرابی داده، لیست خالی برمی‌گرداند.</summary>
    public static List<AdLandingBlockDto> ParseLandingBlocks(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return new List<AdLandingBlockDto>();
        }

        try
        {
            var blocks = JsonSerializer.Deserialize<List<AdLandingBlockDto>>(json, LandingBlockJsonOptions);
            return NormalizeLandingBlocks(blocks);
        }
        catch (JsonException)
        {
            return new List<AdLandingBlockDto>();
        }
    }

    private static List<AdLandingBlockDto> NormalizeLandingBlocks(List<AdLandingBlockDto>? blocks)
    {
        var result = new List<AdLandingBlockDto>();
        if (blocks == null) return result;

        foreach (var block in blocks)
        {
            if (result.Count >= MaxLandingBlocks) break;
            if (block == null) continue;

            var type = (block.Type ?? string.Empty).Trim().ToLowerInvariant();
            if (!AllowedLandingBlockTypes.Contains(type)) continue;

            var tone = (block.Tone ?? string.Empty).Trim().ToLowerInvariant();
            var normalized = new AdLandingBlockDto
            {
                Type = type,
                Title = ClampText(block.Title, 300),
                Text = ClampText(block.Text, 5000),
                Level = block.Level is 2 or 3 ? block.Level : null,
                Items = CleanItems(block.Items, 50, 300),
                Ordered = block.Ordered == true ? true : null,
                TableHeaders = CleanItems(block.TableHeaders, 12, 200),
                TableRows = CleanTableRows(block.TableRows),
                ImageUrl = SanitizeUrl(block.ImageUrl),
                ImageAlt = ClampText(block.ImageAlt, 300),
                Caption = ClampText(block.Caption, 500),
                Tone = AllowedCalloutTones.Contains(tone) ? tone : null,
                ButtonLabel = ClampText(block.ButtonLabel, 100),
                ButtonHref = SanitizeUrl(block.ButtonHref)
            };

            if (IsLandingBlockEmpty(normalized)) continue;
            result.Add(normalized);
        }

        return result;
    }

    private static bool IsLandingBlockEmpty(AdLandingBlockDto block) => block.Type switch
    {
        "heading" => string.IsNullOrWhiteSpace(block.Title),
        "text" => string.IsNullOrWhiteSpace(block.Text),
        "list" => block.Items == null || block.Items.Count == 0,
        "table" => (block.TableHeaders == null || block.TableHeaders.Count == 0) &&
                   (block.TableRows == null || block.TableRows.Count == 0),
        "image" => string.IsNullOrWhiteSpace(block.ImageUrl),
        "callout" => string.IsNullOrWhiteSpace(block.Title) && string.IsNullOrWhiteSpace(block.Text),
        "cta" => string.IsNullOrWhiteSpace(block.Title) && string.IsNullOrWhiteSpace(block.ButtonLabel),
        _ => true
    };

    private static List<List<string>>? CleanTableRows(List<List<string>>? rows)
    {
        if (rows == null) return null;

        var cleaned = new List<List<string>>();
        foreach (var row in rows)
        {
            var cells = CleanItems(row, 12, 200);
            if (cells != null && cells.Count > 0) cleaned.Add(cells);
            if (cleaned.Count >= 50) break;
        }

        return cleaned.Count == 0 ? null : cleaned;
    }

    private static List<string>? CleanItems(IEnumerable<string>? items, int maxCount, int maxLength)
    {
        if (items == null) return null;

        var cleaned = new List<string>();
        foreach (var item in items)
        {
            var value = ClampText(item, maxLength);
            if (value != null) cleaned.Add(value);
            if (cleaned.Count >= maxCount) break;
        }

        return cleaned.Count == 0 ? null : cleaned;
    }

    private static string? ClampText(string? value, int maxLength)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;
        return trimmed.Length > maxLength ? trimmed[..maxLength] : trimmed;
    }

    /// <summary>
    /// فقط مسیر نسبی (شروع با «/») یا آدرس مطلق http/https پذیرفته می‌شود تا از XSS
    /// و مقادیر خطرناکی مثل javascript: در دکمه‌ها و تصاویر جلوگیری شود.
    /// </summary>
    private static string? SanitizeUrl(string? url)
    {
        var value = url?.Trim();
        if (string.IsNullOrEmpty(value)) return null;
        if (value.StartsWith('/')) return value;

        if (Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps))
        {
            return value;
        }

        return null;
    }
}
