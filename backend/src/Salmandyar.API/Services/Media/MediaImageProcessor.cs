using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats.Webp;
using SixLabors.ImageSharp.PixelFormats;
using SixLabors.ImageSharp.Processing;

namespace Salmandyar.API.Services.Media;

/// <summary>
/// پردازش تصاویر رسانه: چرخش خودکار، محدودسازی ابعاد و انکود به WebP با تضمین سقف حجم.
/// خروجی هرگز از سقف سخت (<paramref name="maxBytes"/>) عبور نمی‌کند؛ در غیر این صورت استثنا پرتاب می‌شود.
/// </summary>
public static class MediaImageProcessor
{
    public sealed record ProcessedImage(byte[] Bytes, int Width, int Height, string MimeType, string Extension);

    private const int DefaultMaxWidth = 2400;
    private const int DefaultMaxHeight = 2400;

    /// <summary>
    /// پردازش تصویر ورودی به WebP بهینه با حفظ سقف حجم.
    /// </summary>
    public static async Task<ProcessedImage> ProcessAsync(
        Stream input,
        long maxBytes,
        int maxWidth = DefaultMaxWidth,
        int maxHeight = DefaultMaxHeight,
        CancellationToken ct = default)
    {
        using var image = await Image.LoadAsync<Rgba32>(input, ct);
        using var normalized = Normalize(image, maxWidth, maxHeight);

        var attempts = new (double Scale, int Quality)[]
        {
            (1.00, 86), (1.00, 78), (0.90, 74), (0.80, 68), (0.70, 62), (0.60, 56), (0.50, 50), (0.40, 45)
        };

        byte[]? best = null;
        foreach (var (scale, quality) in attempts)
        {
            using var working = scale >= 0.999d ? normalized.Clone() : ScaleDown(normalized, scale);
            var bytes = await EncodeWebpAsync(working, quality, ct);
            if (best == null || bytes.Length < best.Length) best = bytes;
            if (bytes.Length <= maxBytes)
            {
                var w = working.Width;
                var h = working.Height;
                return new ProcessedImage(bytes, w, h, "image/webp", ".webp");
            }
        }

        if (best != null && best.Length <= maxBytes)
            return new ProcessedImage(best, normalized.Width, normalized.Height, "image/webp", ".webp");

        throw new MediaValidationException(
            "حجم تصویر پس از بهینه‌سازی همچنان از سقف مجاز بیشتر است. لطفاً تصویر کوچک‌تری انتخاب کنید.");
    }

    /// <summary>استخراج ابعاد تصویر بدون بارگذاری کامل پیکسل‌ها.</summary>
    public static async Task<(int Width, int Height)> IdentifyAsync(Stream input, CancellationToken ct = default)
    {
        var info = await Image.IdentifyAsync(input, ct);
        return (info.Width, info.Height);
    }

    private static Image<Rgba32> Normalize(Image<Rgba32> source, int maxWidth, int maxHeight)
    {
        var normalized = source.Clone(ctx =>
        {
            ctx.AutoOrient();
            if (source.Width > maxWidth || source.Height > maxHeight)
            {
                ctx.Resize(new ResizeOptions
                {
                    Mode = ResizeMode.Max,
                    Size = new Size(maxWidth, maxHeight),
                    Sampler = KnownResamplers.Lanczos3
                });
            }
        });

        var flat = new Image<Rgba32>(normalized.Width, normalized.Height, Color.White);
        flat.Mutate(ctx => ctx.DrawImage(normalized, 1f));
        normalized.Dispose();
        return flat;
    }

    public static Image<Rgba32> ScaleDown(Image<Rgba32> image, double factor) =>
        image.Clone(ctx => ctx.Resize(new ResizeOptions
        {
            Mode = ResizeMode.Max,
            Size = new Size(
                Math.Max(1, (int)Math.Round(image.Width * factor)),
                Math.Max(1, (int)Math.Round(image.Height * factor))),
            Sampler = KnownResamplers.Lanczos3
        }));

    public static async Task<byte[]> EncodeWebpAsync(Image<Rgba32> image, int quality, CancellationToken ct)
    {
        await using var ms = new MemoryStream();
        await image.SaveAsWebpAsync(ms, new WebpEncoder
        {
            Quality = quality,
            Method = WebpEncodingMethod.Default
        }, ct);
        return ms.ToArray();
    }

    /// <summary>تولید Thumbnail مربعی‌شده (Crop) با ابعاد مشخص.</summary>
    public static async Task<byte[]> CreateThumbnailAsync(Stream input, int size, CancellationToken ct = default)
    {
        using var image = await Image.LoadAsync<Rgba32>(input, ct);
        using var clone = image.Clone(ctx => ctx.AutoOrient().Resize(new ResizeOptions
        {
            Mode = ResizeMode.Crop,
            Size = new Size(size, size),
            Sampler = KnownResamplers.Lanczos3
        }));
        var flat = new Image<Rgba32>(clone.Width, clone.Height, Color.White);
        flat.Mutate(ctx => ctx.DrawImage(clone, 1f));
        using (flat)
        {
            return await EncodeWebpAsync(flat, 78, ct);
        }
    }
}

/// <summary>خطای اعتبارسنجی رسانه که به پاسخ ۴۰۰ تبدیل می‌شود.</summary>
public sealed class MediaValidationException : Exception
{
    public MediaValidationException(string message) : base(message) { }
}
