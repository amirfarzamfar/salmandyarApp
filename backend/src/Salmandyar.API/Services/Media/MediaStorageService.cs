using Microsoft.AspNetCore.Http;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Services.Media;

public sealed record MediaStoreResult(
    string FileName,
    string StoragePath,
    string? PublicUrl,
    long SizeBytes);

/// <summary>
/// موتور ذخیره‌سازی فیزیکی رسانه. مسیرهای ذخیره‌سازی موجود پروژه را بازاستفاده می‌کند:
/// فایل‌های عمومی زیر <c>wwwroot</c> و فایل‌های خصوصی زیر <c>App_Data/patient-documents</c>.
/// هیچ فایل موجودی جابه‌جا یا حذف نمی‌شود.
/// </summary>
public sealed class MediaStorageService
{
    private readonly IHostEnvironment _env;

    public MediaStorageService(IHostEnvironment env)
    {
        _env = env;
    }

    private string WebRoot =>
        Path.Combine(_env.ContentRootPath, "wwwroot");

    private string AppDataRoot =>
        Path.Combine(_env.ContentRootPath, "App_Data");

    /// <summary>پوشه پیش‌فرض رسانه عمومی.</summary>
    public const string DefaultPublicTarget = "uploads/media";

    /// <summary>پوشه پیش‌فرض رسانه خصوصی.</summary>
    public const string DefaultPrivateTarget = "patient-documents/media";

    public async Task<MediaStoreResult> StoreAsync(
        byte[] content,
        string extension,
        MediaAccessLevel accessLevel,
        string? storageTarget,
        CancellationToken ct = default)
    {
        var ext = string.IsNullOrWhiteSpace(extension) ? ".bin" : extension.ToLowerInvariant();
        if (!ext.StartsWith('.')) ext = "." + ext;

        var target = NormalizeTarget(storageTarget, accessLevel);
        var dateSegment = DateTime.UtcNow.ToString("yyyy/MM");
        var fileName = $"{Guid.NewGuid():N}{ext}";

        var root = accessLevel == MediaAccessLevel.Private ? AppDataRoot : WebRoot;
        var directory = Path.Combine(root, target.Replace('/', Path.DirectorySeparatorChar), dateSegment.Replace('/', Path.DirectorySeparatorChar));
        Directory.CreateDirectory(directory);

        var physicalPath = Path.Combine(directory, fileName);
        await File.WriteAllBytesAsync(physicalPath, content, ct);

        var relativePath = $"{target}/{dateSegment}/{fileName}";
        var publicUrl = accessLevel == MediaAccessLevel.Private ? null : "/" + relativePath;

        return new MediaStoreResult(fileName, relativePath, publicUrl, content.LongLength);
    }

    /// <summary>مسیر فیزیکی مطلق فایل با اعتبارسنجی ضد Path Traversal.</summary>
    public string? ResolvePhysicalPath(MediaFile file, string storagePath)
    {
        var relative = storagePath.Replace('\\', '/').TrimStart('/');
        if (relative.Contains("..", StringComparison.Ordinal)) return null;

        // مدارک خصوصی جدید زیر App_Data ذخیره می‌شوند؛ اما رکوردهای مهاجرت‌شده‌ی قدیمی
        // (مسیرهایی که با uploads/ شروع می‌شوند) هنوز فیزیکاً زیر wwwroot قرار دارند.
        string root;
        if (file.AccessLevel == MediaAccessLevel.Private)
            root = relative.StartsWith("uploads/", StringComparison.OrdinalIgnoreCase) ? WebRoot : AppDataRoot;
        else
            root = WebRoot;

        var full = Path.GetFullPath(Path.Combine(root, relative.Replace('/', Path.DirectorySeparatorChar)));

        var expectedRoot = Path.GetFullPath(root) + Path.DirectorySeparatorChar;
        if (!full.StartsWith(expectedRoot, StringComparison.OrdinalIgnoreCase)) return null;

        return full;
    }

    public bool Exists(MediaFile file, string storagePath)
    {
        var path = ResolvePhysicalPath(file, storagePath);
        return path != null && File.Exists(path);
    }

    public async Task<byte[]?> ReadAllBytesAsync(MediaFile file, string storagePath, CancellationToken ct = default)
    {
        var path = ResolvePhysicalPath(file, storagePath);
        if (path == null || !File.Exists(path)) return null;
        return await File.ReadAllBytesAsync(path, ct);
    }

    public bool TryDeletePhysical(MediaFile file, string storagePath)
    {
        try
        {
            var path = ResolvePhysicalPath(file, storagePath);
            if (path != null && File.Exists(path))
            {
                File.Delete(path);
                return true;
            }
            return false;
        }
        catch
        {
            return false;
        }
    }

    private static string NormalizeTarget(string? storageTarget, MediaAccessLevel accessLevel)
    {
        var fallback = accessLevel == MediaAccessLevel.Private ? DefaultPrivateTarget : DefaultPublicTarget;
        if (string.IsNullOrWhiteSpace(storageTarget)) return fallback;

        var target = storageTarget.Replace('\\', '/').Trim().TrimStart('/').TrimEnd('/');
        if (target.Contains("..", StringComparison.Ordinal)) return fallback;

        // اطمینان از قرار گرفتن در ریشه امن مناسب سطح دسترسی
        if (accessLevel == MediaAccessLevel.Private)
        {
            if (!target.StartsWith("patient-documents", StringComparison.OrdinalIgnoreCase))
                target = $"{DefaultPrivateTarget}/{target}";
        }
        else
        {
            if (!target.StartsWith("uploads", StringComparison.OrdinalIgnoreCase))
                target = $"{DefaultPublicTarget}/{target}";
        }

        return target;
    }
}
