using Microsoft.AspNetCore.Http;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats.Webp;
using SixLabors.ImageSharp.PixelFormats;
using SixLabors.ImageSharp.Processing;

namespace Salmandyar.API.Services;

/// <summary>
/// ذخیره‌سازی یکپارچه تصاویر عمومی (شاخص مقاله، تصاویر درون متن، کاور آکادمی).
/// خروجی همیشه WebP بهینه است و فایل‌ها با نام GUID (تغییرناپذیر) ذخیره می‌شوند.
/// </summary>
public static class ContentImageStorage
{
    public const long MaxImageUploadBytes = 10L * 1024 * 1024;
    private const int FeaturedImageMaxWidth = 2400;
    private const int FeaturedImageMaxHeight = 1600;
    private const int InlineImageMaxWidth = 1800;
    private const int InlineImageMaxHeight = 1800;

    /// <summary>سقف حجم هدف خروجی؛ اولین تلاش انکود که به این محدوده برسد پذیرفته می‌شود.</summary>
    private const int PreferredMaxBytes = 600 * 1024;

    /// <summary>
    /// ترتیب تلاش‌های انکود از بیشترین کیفیت به کمترین. در حالت معمول اولین تلاش کافی است
    /// و تلاش‌های بعدی فقط زمانی اجرا می‌شوند که حجم خروجی از سقف هدف عبور کند.
    /// </summary>
    private static readonly (double Scale, int Quality)[] EncodeAttempts =
    [
        (1.00d, 84),
        (0.90d, 78),
        (0.80d, 72),
        (0.70d, 66),
    ];

    private static readonly HashSet<string> AllowedImageExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"
    };

    public static bool IsAllowedImage(string fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName)) return false;
        var ext = Path.GetExtension(fileName);
        return AllowedImageExtensions.Contains(ext);
    }

    /// <summary>پوشه ذخیره تصویر شاخص مقاله (عمومی و تغییرناپذیر).</summary>
    private const string FeaturedFolder = "uploads/content/featured";

    /// <summary>پوشه ذخیره تصاویر درون‌متن مقاله.</summary>
    private const string InlineFolder = "uploads/content/inline";

    /// <summary>
    /// پوشه کاور آکادمی. عمداً همان مسیر قدیمی حفظ شده تا URL تصاویر موجود تغییر نکند.
    /// </summary>
    private const string AcademyCoverFolder = "uploads/academy/covers";

    /// <summary>تصویر شاخص مقاله (عمومی و بهینه).</summary>
    public static async Task<StoredContentImage> SaveFeaturedImageAsync(
        IFormFile file,
        IHostEnvironment env,
        CancellationToken ct = default)
    {
        return await SaveOptimizedImageAsync(
            file,
            env,
            FeaturedFolder,
            FeaturedImageMaxWidth,
            FeaturedImageMaxHeight,
            ct);
    }

    /// <summary>تصویر درون‌متن مقاله (عمومی و بهینه).</summary>
    public static async Task<StoredContentImage> SaveInlineImageAsync(
        IFormFile file,
        IHostEnvironment env,
        CancellationToken ct = default)
    {
        return await SaveOptimizedImageAsync(
            file,
            env,
            InlineFolder,
            InlineImageMaxWidth,
            InlineImageMaxHeight,
            ct);
    }

    /// <summary>
    /// کاور آکادمی؛ از همان خط لوله بهینه‌سازی تصاویر محتوا استفاده می‌کند اما مسیر عمومی
    /// قبلی (<c>/uploads/academy/covers</c>) را حفظ می‌کند تا URLهای فعلی دست‌نخورده بمانند.
    /// </summary>
    public static async Task<StoredContentImage> SaveAcademyCoverAsync(
        IFormFile file,
        IHostEnvironment env,
        CancellationToken ct = default)
    {
        return await SaveOptimizedImageAsync(
            file,
            env,
            AcademyCoverFolder,
            FeaturedImageMaxWidth,
            FeaturedImageMaxHeight,
            ct);
    }

    public static bool TryDeleteImage(IHostEnvironment env, string? relativeUrl)
    {
        if (string.IsNullOrWhiteSpace(relativeUrl)) return false;
        try
        {
            var cleanPath = relativeUrl.TrimStart('/');
            if (cleanPath.StartsWith("uploads/", StringComparison.OrdinalIgnoreCase))
            {
                cleanPath = cleanPath["uploads/".Length..];
            }
            var webRootPath = Path.Combine(env.ContentRootPath, "wwwroot");
            var filePath = Path.Combine(webRootPath, "uploads", cleanPath);
            if (File.Exists(filePath))
            {
                File.Delete(filePath);
                return true;
            }
            return false;
        }
        catch
        {
            return false;
        }
    }

    private static async Task<StoredContentImage> SaveOptimizedImageAsync(
        IFormFile file,
        IHostEnvironment env,
        string relativeFolder,
        int maxWidth,
        int maxHeight,
        CancellationToken ct)
    {
        var webRootPath = Path.Combine(env.ContentRootPath, "wwwroot");
        var uploadsRoot = Path.Combine(
            webRootPath,
            relativeFolder.Replace('/', Path.DirectorySeparatorChar));
        Directory.CreateDirectory(uploadsRoot);

        var dateSegment = DateTime.UtcNow.ToString("yyyy/MM");
        var datePath = Path.Combine(uploadsRoot, dateSegment);
        Directory.CreateDirectory(datePath);

        var baseName = $"{Guid.NewGuid():N}_{DateTime.UtcNow:HHmmss}";

        await using var inputStream = file.OpenReadStream();
        using var image = await Image.LoadAsync<Rgba32>(inputStream, ct);
        using var normalized = NormalizeImage(image, maxWidth, maxHeight);

        var webpBytes = await EncodeOptimizedAsync(normalized, ct);
        var finalName = $"{baseName}.webp";
        var finalPath = Path.Combine(datePath, finalName);
        await File.WriteAllBytesAsync(finalPath, webpBytes, ct);

        var relativeUrl = $"/{relativeFolder}/{dateSegment}/{finalName}";
        return new StoredContentImage(finalName, finalPath, relativeUrl, webpBytes.Length);
    }

    private static Image<Rgba32> NormalizeImage(Image<Rgba32> source, int maxWidth, int maxHeight)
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

    private static async Task<byte[]> EncodeOptimizedAsync(Image<Rgba32> image, CancellationToken ct)
    {
        byte[]? smallest = null;

        foreach (var (scale, quality) in EncodeAttempts)
        {
            using var working = scale >= 0.999d ? image.Clone() : ScaleDown(image, scale);
            var bytes = await EncodeWebpAsync(working, quality, ct);

            if (smallest == null || bytes.Length < smallest.Length)
            {
                smallest = bytes;
            }

            if (bytes.Length <= PreferredMaxBytes)
            {
                return bytes;
            }
        }

        return smallest ?? await EncodeWebpAsync(image, 76, ct);
    }

    private static Image<Rgba32> ScaleDown(Image<Rgba32> image, double factor) =>
        image.Clone(ctx => ctx.Resize(new ResizeOptions
        {
            Mode = ResizeMode.Max,
            Size = new Size(
                Math.Max(1, (int)Math.Round(image.Width * factor)),
                Math.Max(1, (int)Math.Round(image.Height * factor))),
            Sampler = KnownResamplers.Lanczos3
        }));

    private static async Task<byte[]> EncodeWebpAsync(Image<Rgba32> image, int quality, CancellationToken ct)
    {
        await using var ms = new MemoryStream();
        await image.SaveAsWebpAsync(ms, new WebpEncoder
        {
            Quality = quality,
            Method = WebpEncodingMethod.Default
        }, ct);
        return ms.ToArray();
    }
}

public sealed record StoredContentImage(
    string FileName,
    string FilePath,
    string RelativeUrl,
    long SizeBytes);
