using System.Globalization;
using Salmandyar.Domain.Entities;

namespace Salmandyar.Application.Services;

/// <summary>
/// Pure, shared helpers that turn raw laboratory values into statuses, trends and
/// plain-language analysis. Kept free of database access so every panel reuses the
/// exact same logic.
/// </summary>
public static class LabInsights
{
    private const string DisclaimerText =
        "این تحلیل صرفاً بر پایه داده‌های ثبت‌شده و به‌صورت خودکار تولید شده است و جایگزین تشخیص یا تجویز پزشک نیست. محدوده مرجع هر آزمایش ممکن است بر اساس سن، جنسیت، شرایط بیمار و آزمایشگاه انجام‌دهنده متفاوت باشد؛ تصمیم‌گیری درمانی تنها بر عهده کادر درمان است.";

    private static readonly char[] PersianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

    public static string Fa(string? text)
    {
        if (string.IsNullOrEmpty(text)) return text ?? string.Empty;
        var chars = text.ToCharArray();
        for (var i = 0; i < chars.Length; i++)
            if (chars[i] is >= '0' and <= '9') chars[i] = PersianDigits[chars[i] - '0'];
        return new string(chars);
    }

    public static string Num(decimal value) => Fa(value.ToString("0.##", CultureInfo.InvariantCulture));

    public static string Num(decimal? value) => value.HasValue ? Num(value.Value) : "—";

    /// <summary>
    /// Best-effort numeric parsing used to read legacy rows whose value was stored as text even
    /// though the test definition is numeric. Supports Persian/Arabic digits and separators.
    /// Returns null when the text is not a plain number, so qualitative values stay untouched.
    /// </summary>
    public static decimal? TryParseNumber(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var builder = new System.Text.StringBuilder(raw.Length);
        foreach (var ch in raw.Trim())
        {
            if (ch is >= '۰' and <= '۹') builder.Append((char)('0' + (ch - '۰')));
            else if (ch is >= '٠' and <= '٩') builder.Append((char)('0' + (ch - '٠')));
            else if (ch == '٫') builder.Append('.');
            else builder.Append(ch);
        }
        var text = builder.ToString();
        if (text.Contains(',') && text.Contains('.')) text = text.Replace(",", string.Empty);
        else text = text.Replace(',', '.');
        return decimal.TryParse(text, NumberStyles.Float, CultureInfo.InvariantCulture, out var value) ? value : null;
    }

    /// <summary>Best-effort boolean parsing for legacy positive/negative rows stored as text.</summary>
    public static bool? TryParseBoolean(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var text = raw.Trim();
        if (bool.TryParse(text, out var parsed)) return parsed;
        return text switch
        {
            "مثبت" or "مثبت است" or "positive" or "Positive" or "+" or "1" or "۱" or "بله" or "دارد" => true,
            "منفی" or "منفی است" or "negative" or "Negative" or "-" or "0" or "۰" or "خیر" or "ندارد" => false,
            _ => null
        };
    }

    public static string DataTypeLabel(LabDataType type) => type switch
    {
        LabDataType.Number => "عددی",
        LabDataType.Text => "متنی",
        LabDataType.Boolean => "بله/خیر",
        LabDataType.Qualitative => "کیفی",
        LabDataType.PositiveNegative => "مثبت/منفی",
        LabDataType.Structured => "ساختاریافته",
        _ => "نامشخص"
    };

    public static string StatusLabel(string status) => status switch
    {
        "normal" => "طبیعی",
        "high" => "بالاتر از محدوده مرجع",
        "low" => "پایین‌تر از محدوده مرجع",
        "critical-high" => "بحرانی (بالاتر از حد خطر)",
        "critical-low" => "بحرانی (پایین‌تر از حد خطر)",
        "positive" => "مثبت",
        "negative" => "منفی",
        "info" => "ثبت‌شده",
        _ => "نامشخص"
    };

    public static string TrendLabel(string trend) => trend switch
    {
        "up" => "افزایشی",
        "down" => "کاهشی",
        "stable" => "بدون تغییر معنادار",
        _ => "نامشخص"
    };

    /// <summary>Classifies a single result against its (snapshot) reference and critical ranges.</summary>
    public static string StatusOf(LabDataType type, decimal? numeric, bool? boolean, string? text,
        decimal? referenceMin, decimal? referenceMax, decimal? criticalMin, decimal? criticalMax)
    {
        switch (type)
        {
            case LabDataType.Number:
                if (numeric is null) return "unknown";
                var v = numeric.Value;
                if (criticalMax is not null && v >= criticalMax.Value) return "critical-high";
                if (criticalMin is not null && v <= criticalMin.Value) return "critical-low";
                if (referenceMin is not null && v < referenceMin.Value) return "low";
                if (referenceMax is not null && v > referenceMax.Value) return "high";
                if (referenceMin is null && referenceMax is null) return "unknown";
                return "normal";
            case LabDataType.Boolean:
            case LabDataType.PositiveNegative:
                if (boolean is null) return "unknown";
                return boolean.Value ? "positive" : "negative";
            default:
                return string.IsNullOrWhiteSpace(text) ? "unknown" : "info";
        }
    }

    public static string TrendOf(IReadOnlyList<decimal> ascendingValues)
    {
        if (ascendingValues.Count < 2) return "unknown";
        var first = ascendingValues[0];
        var last = ascendingValues[^1];
        var delta = last - first;
        var epsilon = Math.Max(Math.Abs(first) * 0.02m, 0.0001m);
        if (delta > epsilon) return "up";
        if (delta < -epsilon) return "down";
        return "stable";
    }

    public static string ValueText(LabHistoryPointDto? point)
    {
        if (point is null) return "—";
        switch (point.DataType)
        {
            case LabDataType.Number:
                return point.NumericValue is null ? "—" : $"{Num(point.NumericValue.Value)}{(string.IsNullOrWhiteSpace(point.Unit) ? "" : $" {point.Unit}")}";
            case LabDataType.Boolean:
            case LabDataType.PositiveNegative:
                return point.BooleanValue switch { true => "مثبت", false => "منفی", null => "—" };
            default:
                return string.IsNullOrWhiteSpace(point.TextValue) ? "—" : point.TextValue!;
        }
    }

    public static string? ReferenceText(LabDefinitionInfoDto def)
    {
        if (def.DataType != LabDataType.Number) return null;
        if (def.ReferenceMin is null && def.ReferenceMax is null) return null;
        var unit = string.IsNullOrWhiteSpace(def.Unit) ? "" : $" {def.Unit}";
        var min = def.ReferenceMin is null ? "…" : Num(def.ReferenceMin.Value);
        var max = def.ReferenceMax is null ? "…" : Num(def.ReferenceMax.Value);
        return $"{min} تا {max}{unit}";
    }

    public static string? CriticalText(LabDefinitionInfoDto def)
    {
        if (def.DataType != LabDataType.Number) return null;
        if (def.CriticalMin is null && def.CriticalMax is null) return null;
        var unit = string.IsNullOrWhiteSpace(def.Unit) ? "" : $" {def.Unit}";
        var min = def.CriticalMin is null ? "…" : Num(def.CriticalMin.Value);
        var max = def.CriticalMax is null ? "…" : Num(def.CriticalMax.Value);
        return $"{min} تا {max}{unit}";
    }

    public static string BuildSummary(LabDefinitionInfoDto def, LabHistoryPointDto? latest, bool hasEnoughData)
    {
        var name = string.IsNullOrWhiteSpace(def.Name) ? "این آزمایش" : def.Name;
        if (latest is null)
            return $"برای «{name}» تا کنون نتیجه‌ای ثبت نشده است. برای مشاهده تحلیل، ابتدا نتیجه آزمایش را ثبت کنید.";

        var statusPart = latest.Status switch
        {
            "normal" => "این مقدار در محدوده مرجع قرار می‌گیرد",
            "high" => "این مقدار بالاتر از محدوده مرجع است",
            "low" => "این مقدار پایین‌تر از محدوده مرجع است",
            "critical-high" => "این مقدار در محدوده بحرانی و بالاتر از حد خطر قرار دارد",
            "critical-low" => "این مقدار در محدوده بحرانی و پایین‌تر از حد خطر قرار دارد",
            "positive" => "نتیجه «مثبت» ثبت شده است",
            "negative" => "نتیجه «منفی» ثبت شده است",
            "info" => "نتیجه به‌صورت متنی/کیفی ثبت شده است",
            _ => "محدوده مرجع معتبری برای تفسیر این مقدار ثبت نشده است"
        };

        var text = def.DataType switch
        {
            LabDataType.Number => $"{name} در آخرین آزمایش {ValueText(latest)} ثبت شده است؛ {statusPart}.",
            LabDataType.Boolean or LabDataType.PositiveNegative => $"{name} در آخرین آزمایش «{ValueText(latest)}» ثبت شده است؛ {statusPart}.",
            _ => $"{name} در آخرین آزمایش {ValueText(latest)} ثبت شده است؛ {statusPart}."
        };

        if (def.DataType == LabDataType.Number && ReferenceText(def) is { } reference)
            text += $" محدوده مرجع این آزمایش {reference} است.";

        if (!hasEnoughData)
            text += " برای تحلیل روند، ثبت نتایج بعدی لازم است.";
        return text;
    }

    public static string BuildInterpretation(LabDefinitionInfoDto def, LabHistoryPointDto? latest, bool hasData)
    {
        if (!hasData || latest is null)
            return "داده کافی برای تحلیل این آزمایش ثبت نشده است.";

        if (def.DataType == LabDataType.Number)
        {
            return latest.Status switch
            {
                "normal" => "نتیجه در محدوده مرجع تعیین‌شده قرار دارد. برای تفسیر دقیق‌تر، شرایط نمونه‌گیری و سوابق بیمار نیز در نظر گرفته می‌شود.",
                "high" => "مقدار ثبت‌شده بالاتر از محدوده مرجع است. این موضوع لزوماً به معنای بیماری نیست و می‌تواند تحت تأثیر شرایط نمونه‌گیری، داروها یا عوامل موقت باشد.",
                "low" => "مقدار ثبت‌شده پایین‌تر از محدوده مرجع است. این موضوع لزوماً به معنای بیماری نیست و می‌تواند تحت تأثیر شرایط نمونه‌گیری، تغذیه یا داروها باشد.",
                "critical-high" or "critical-low" => "این مقدار در محدوده بحرانی قرار دارد و نیازمند بررسی فوری توسط کادر درمان است.",
                _ => "برای این آزمایش محدوده مرجع معتبری تعریف نشده است؛ بنابراین امکان مقایسه عددی وجود ندارد."
            };
        }

        if (def.DataType is LabDataType.Boolean or LabDataType.PositiveNegative)
            return "آزمایش‌های کیفی مانند این مورد تنها با در نظر گرفتن سوابق بیمار و نظر پزشک قابل تفسیر هستند و یک نتیجه به‌تنهایی معیار قطعی نیست.";

        return "این آزمایش مقدار متنی/کیفی دارد و به‌تنهایی قابل مقایسه عددی نیست؛ تفسیر آن نیازمند نظر کارشناس است.";
    }

    public static string BuildFollowUp(LabHistoryPointDto? latest)
    {
        return latest?.Status switch
        {
            "normal" => "پیگیری طبق برنامه معمول و توصیه پزشک معالج ادامه یابد.",
            "high" or "low" => "تکرار آزمایش در بازه پیشنهادی پزشک و مشورت با پزشک معالج برای بررسی بیشتر توصیه می‌شود.",
            "critical-high" or "critical-low" => "لطفاً در اسرع وقت با پزشک معالج یا نزدیک‌ترین مرکز درمانی تماس بگیرید.",
            "positive" => "مشورت با پزشک معالج برای بررسی بیشتر و تعیین اقدامات بعدی توصیه می‌شود.",
            "negative" => "در صورت ادامه علائم، تکرار آزمایش طبق نظر پزشک معالج توصیه می‌شود.",
            "info" => "پیگیری طبق نظر پزشک معالج انجام شود.",
            _ => "در صورت نیاز، محدوده مرجع این آزمایش را از آزمایشگاه انجام‌دهنده استعلام کنید."
        };
    }

    public static string BuildChangeText(LabHistoryPointDto? latest, LabHistoryPointDto? previous)
    {
        if (latest?.NumericValue is null || previous?.NumericValue is null) return "—";
        var delta = latest.NumericValue.Value - previous.NumericValue.Value;
        if (delta == 0) return "بدون تغییر نسبت به آزمایش قبلی";
        var unit = string.IsNullOrWhiteSpace(latest.Unit) ? "" : $" {latest.Unit}";
        var direction = delta > 0 ? "افزایش" : "کاهش";
        var percent = previous.NumericValue.Value == 0 ? (decimal?)null : Math.Round(delta / previous.NumericValue.Value * 100m, 1);
        var percentText = percent is null ? "" : $" (٪{Fa(Math.Abs(percent.Value).ToString("0.#", CultureInfo.InvariantCulture))})";
        return $"نسبت به آزمایش قبلی {Fa(Math.Abs(delta).ToString("0.##", CultureInfo.InvariantCulture))}{unit} {direction}{percentText}";
    }

    public static LabAnalysisDto Build(LabDefinitionInfoDto def, IReadOnlyList<LabHistoryPointDto> ascendingPoints)
    {
        var latest = ascendingPoints.Count > 0 ? ascendingPoints[^1] : null;
        var previous = ascendingPoints.Count > 1 ? ascendingPoints[^2] : null;
        var numeric = ascendingPoints
            .Where(p => p.DataType == LabDataType.Number && p.NumericValue.HasValue)
            .Select(p => p.NumericValue!.Value)
            .ToList();

        var status = latest?.Status ?? "unknown";
        var isCritical = status is "critical-high" or "critical-low";
        var hasData = latest is not null;
        var hasEnoughData = def.DataType == LabDataType.Number ? numeric.Count >= 2 : ascendingPoints.Count >= 2;
        var trend = def.DataType == LabDataType.Number ? TrendOf(numeric) : (ascendingPoints.Count >= 2 ? "stable" : "unknown");

        LabChangeDto? change = null;
        if (latest?.NumericValue is { } lastVal && previous?.NumericValue is { } prevVal)
        {
            var delta = lastVal - prevVal;
            decimal? percent = prevVal == 0 ? null : Math.Round(delta / prevVal * 100m, 1);
            change = new LabChangeDto(delta, percent);
        }

        return new LabAnalysisDto(
            def.Id, def.Name, def.DataType.ToString(), DataTypeLabel(def.DataType),
            status, StatusLabel(status), hasData, hasEnoughData, isCritical,
            trend, TrendLabel(trend),
            hasData ? ValueText(latest) : null,
            previous is null ? null : ValueText(previous),
            hasData ? BuildChangeText(latest, previous) : null,
            ReferenceText(def),
            CriticalText(def),
            BuildSummary(def, latest, hasEnoughData),
            BuildInterpretation(def, latest, hasData),
            BuildFollowUp(latest),
            DisclaimerText);
    }
}
