namespace Salmandyar.API.Services.Media;

/// <summary>
/// اعتبارسنجی نوع فایل بر اساس «Magic Bytes» (امضا بایتی) — نه صرفاً پسوند.
/// این کلاس امنیت آپلود را در سطح محتوا تضمین می‌کند.
/// </summary>
public static class MediaFileTypeValidator
{
    public sealed record DetectedType(bool IsValid, string MimeType, string Extension, bool IsImage, bool IsPdf);

    private static readonly DetectedType Invalid = new(false, string.Empty, string.Empty, false, false);

    /// <summary>کلید تشخیص بر اساس بایت‌های ابتدای فایل.</summary>
    public static DetectedType Detect(ReadOnlySpan<byte> header)
    {
        if (header.Length < 4) return Invalid;

        // JPEG: FF D8 FF
        if (header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
            return new DetectedType(true, "image/jpeg", ".jpg", true, false);

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (header.Length >= 8 &&
            header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
            header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A)
            return new DetectedType(true, "image/png", ".png", true, false);

        // GIF: "GIF8"
        if (header[0] == 0x47 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x38)
            return new DetectedType(true, "image/gif", ".gif", true, false);

        // WEBP: "RIFF" .... "WEBP"
        if (header.Length >= 12 &&
            header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46 &&
            header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
            return new DetectedType(true, "image/webp", ".webp", true, false);

        // BMP: "BM"
        if (header[0] == 0x42 && header[1] == 0x4D)
            return new DetectedType(true, "image/bmp", ".bmp", true, false);

        // PDF: "%PDF"
        if (header[0] == 0x25 && header[1] == 0x50 && header[2] == 0x44 && header[3] == 0x46)
            return new DetectedType(true, "application/pdf", ".pdf", false, true);

        return Invalid;
    }

    /// <summary>تشخیص نوع با خواندن چند بایت ابتدای استریم (بدون تغییر موقعیت استریم).</summary>
    public static async Task<DetectedType> DetectAsync(Stream stream, CancellationToken ct = default)
    {
        var header = new byte[16];
        var originalPosition = stream.CanSeek ? stream.Position : 0;
        var read = await stream.ReadAsync(header.AsMemory(0, header.Length), ct);
        if (stream.CanSeek) stream.Position = originalPosition;
        return Detect(header.AsSpan(0, read));
    }

    /// <summary>نرمال‌سازی فهرست پسوندهای مجاز (CSV ورودی پالیسی) به مجموعه مقایسه‌پذیر.</summary>
    public static HashSet<string> ParseExtensionList(string? csv)
    {
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(csv)) return set;
        foreach (var part in csv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var ext = part.StartsWith('.') ? part : "." + part;
            set.Add(ext);
        }
        return set;
    }

    /// <summary>نرمال‌سازی فهرست MIMEهای مجاز (CSV ورودی پالیسی).</summary>
    public static HashSet<string> ParseMimeList(string? csv)
    {
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(csv)) return set;
        foreach (var part in csv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            set.Add(part);
        }
        return set;
    }
}
