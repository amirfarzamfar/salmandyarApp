using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Models.Media;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Services.Media;

/// <summary>گزارش یک گروه (پوشه) در فرآیند مهاجرت.</summary>
public sealed record MediaMigrationGroupReport(
    string Label,
    string AccessLevel,
    int Found,
    int Imported,
    int Skipped,
    int Failed);

/// <summary>خروجی نهایی فرآیند مهاجرت فایل‌های موجود به کتابخانه رسانه.</summary>
public sealed record MediaMigrationReport(
    bool DryRun,
    int Scanned,
    int Imported,
    int Skipped,
    int Failed,
    long ImportedBytes,
    IReadOnlyList<string> Errors,
    IReadOnlyList<MediaMigrationGroupReport> Groups);

/// <summary>
/// سرویس مهاجرت فایل‌های موجود (تصاویر محتوا، کاور آکادمی، مدارک بیماران و پرسنل) به کتابخانه رسانه.
/// این سرویس «فقط می‌خواند» و صرفاً متادیتا را در جدول <c>MediaFiles</c> ثبت می‌کند؛
/// هیچ فایلی حذف، جابه‌جا یا بازنویسی نمی‌شود و اجرای مکرر آن Idempotent است.
/// </summary>
public sealed class MediaMigrationService
{
    /// <summary>تعریف یک ریشه اسکن؛ مسیر نسبی و سطح دسترسی و دسته‌بندی مرتبط.</summary>
    private sealed record MigrationRoot(
        string RelativeFolder,
        bool IsPrivate,
        string CategorySlug,
        bool ClinicalSensitive,
        string Label);

    // ---- ریشه‌های عمومی زیر wwwroot ----
    private static readonly MigrationRoot[] PublicRoots =
    [
        new("uploads/content/featured", false, "articles", false, "تصاویر شاخص مقالات"),
        new("uploads/content/inline", false, "articles", false, "تصاویر درون‌متن مقالات"),
        new("uploads/academy/covers", false, "articles", false, "کاورهای آکادمی"),
        new("uploads/services", false, "services", false, "تصاویر خدمات"),
        new("uploads/profiles", false, "profiles", false, "تصاویر پروفایل"),
        new("uploads/media", false, "general", false, "رسانه عمومی"),
    ];

    // ---- ریشه‌های خصوصی زیر App_Data/patient-documents ----
    private static readonly MigrationRoot[] PrivateRoots =
    [
        new("patient-documents/patient-profiles", true, "documents", true, "مدارک بیماران"),
        new("patient-documents/caregiver-profiles", true, "documents", true, "مدارک پرسنل"),
        new("patient-documents/labs", true, "care", true, "فایل‌های آزمایش"),
        new("patient-documents/care-reports", true, "care", true, "گزارش‌های مراقبت"),
        new("patient-documents/media", true, "documents", false, "رسانه خصوصی"),
    ];

    // ---- مدارک قدیمی که فیزیکاً زیر wwwroot باقی مانده‌اند (فقط خواندن) ----
    private static readonly MigrationRoot[] LegacyPrivateRoots =
    [
        new("uploads/patient-profiles", true, "documents", true, "مدارک بیماران (قدیمی)"),
        new("uploads/caregiver-profiles", true, "documents", true, "مدارک پرسنل (قدیمی)"),
    ];

    private const int MaxReportedErrors = 50;

    private readonly IHostEnvironment _env;
    private readonly ApplicationDbContext _db;
    private readonly ILogger<MediaMigrationService> _logger;

    public MediaMigrationService(IHostEnvironment env, ApplicationDbContext db, ILogger<MediaMigrationService> logger)
    {
        _env = env;
        _db = db;
        _logger = logger;
    }

    /// <summary>اجرای مهاجرت. در حالت <paramref name="dryRun"/> تنها شمارش انجام می‌شود و چیزی ثبت نمی‌گردد.</summary>
    public async Task<MediaMigrationReport> RunAsync(MediaActor actor, bool dryRun, CancellationToken ct = default)
    {
        var webRoot = Path.Combine(_env.ContentRootPath, "wwwroot");
        var appDataRoot = Path.Combine(_env.ContentRootPath, "App_Data");

        // دسته‌بندی‌ها بر اساس Slug (بدون هاردکد کردن شناسه).
        var slugs = PublicRoots.Concat(PrivateRoots).Concat(LegacyPrivateRoots)
            .Select(r => r.CategorySlug).Distinct().ToList();

        var categoryIds = await _db.MediaCategories.AsNoTracking()
            .Where(c => slugs.Contains(c.Slug))
            .ToDictionaryAsync(c => c.Slug, c => c.Id, ct);

        // شناسه‌های مسیرهای ثبت‌شده برای اجرای Idempotent.
        var known = new HashSet<string>(
            await _db.MediaFiles.AsNoTracking().Where(m => m.StoragePath != "").Select(m => m.StoragePath).ToListAsync(ct),
            StringComparer.OrdinalIgnoreCase);

        var errors = new List<string>();
        var groups = new List<MediaMigrationGroupReport>();
        int scanned = 0, imported = 0, skipped = 0, failed = 0;
        long importedBytes = 0;

        var batches = new List<(MigrationRoot Root, string PhysicalRoot)>();
        foreach (var r in PublicRoots) batches.Add((r, webRoot));
        foreach (var r in PrivateRoots) batches.Add((r, appDataRoot));
        foreach (var r in LegacyPrivateRoots) batches.Add((r, webRoot));

        foreach (var (root, physicalRoot) in batches)
        {
            ct.ThrowIfCancellationRequested();

            var folder = Path.Combine(physicalRoot, root.RelativeFolder.Replace('/', Path.DirectorySeparatorChar));
            int gFound = 0, gImported = 0, gSkipped = 0, gFailed = 0;

            if (!Directory.Exists(folder))
            {
                groups.Add(new(root.Label, root.IsPrivate ? "Private" : "Public", 0, 0, 0, 0));
                continue;
            }

            categoryIds.TryGetValue(root.CategorySlug, out var categoryId);
            Guid? resolvedCategoryId = categoryId == Guid.Empty ? null : categoryId;

            foreach (var filePath in Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories))
            {
                ct.ThrowIfCancellationRequested();
                gFound++;
                scanned++;

                try
                {
                    var relativePath = Path.GetRelativePath(physicalRoot, filePath).Replace('\\', '/');
                    if (known.Contains(relativePath)) { gSkipped++; skipped++; continue; }

                    var info = new FileInfo(filePath);
                    var extension = Path.GetExtension(filePath).ToLowerInvariant();
                    if (info.Length == 0 || extension is ".tmp" or ".bak" or ".filepart")
                    {
                        gSkipped++; skipped++;
                        continue;
                    }

                    var (mime, width, height) = await ProbeAsync(filePath, extension, ct);
                    var hash = await ComputeSha256Async(filePath, ct);

                    if (!dryRun)
                    {
                        _db.MediaFiles.Add(new MediaFile
                        {
                            FileName = info.Name,
                            OriginalFileName = info.Name,
                            Extension = extension,
                            MimeType = mime,
                            SizeBytes = info.Length,
                            Sha256Hash = hash,
                            Width = width,
                            Height = height,
                            AccessLevel = root.IsPrivate ? MediaAccessLevel.Private : MediaAccessLevel.Public,
                            ApprovalStatus = MediaApprovalStatus.Approved,
                            CategoryId = resolvedCategoryId,
                            UploadedByUserId = actor.UserId,
                            UploadedByName = "مهاجرت خودکار",
                            UploadedAt = DateTime.SpecifyKind(info.LastWriteTimeUtc, DateTimeKind.Utc),
                            StorageProvider = "Local",
                            StoragePath = relativePath,
                            PublicUrl = root.IsPrivate ? null : "/" + relativePath,
                            Source = MediaSourceType.Migration,
                            IsClinicalSensitive = root.ClinicalSensitive,
                            RetentionPolicy = MediaRetentionPolicy.Permanent,
                            Version = 1
                        });
                        await _db.SaveChangesAsync(ct);
                    }

                    known.Add(relativePath);
                    gImported++; imported++; importedBytes += info.Length;
                }
                catch (Exception ex)
                {
                    gFailed++; failed++;
                    _logger.LogWarning(ex, "مهاجرت فایل {File} ناموفق بود.", filePath);
                    if (errors.Count < MaxReportedErrors)
                        errors.Add($"{root.Label} › {Path.GetFileName(filePath)}: {ex.Message}");
                }
            }

            groups.Add(new(root.Label, root.IsPrivate ? "Private" : "Public", gFound, gImported, gSkipped, gFailed));
        }

        if (!dryRun && imported > 0)
        {
            try
            {
                _db.MediaActivityLogs.Add(new MediaActivityLog
                {
                    Action = MediaActivityAction.Upload,
                    Result = MediaActivityResult.Success,
                    UserId = actor.UserId,
                    UserName = string.IsNullOrWhiteSpace(actor.Name) ? "مهاجرت خودکار" : actor.Name,
                    IpAddress = actor.Ip is { Length: > 64 } ? actor.Ip[..64] : actor.Ip,
                    UserAgent = actor.UserAgent is { Length: > 400 } ? actor.UserAgent[..400] : actor.UserAgent,
                    NewValueJson = $"{{\"migration\":true,\"imported\":{imported},\"skipped\":{skipped},\"failed\":{failed}}}",
                    Reason = "مهاجرت فایل‌های موجود به کتابخانه رسانه"
                });
                await _db.SaveChangesAsync(ct);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "ثبت لاگ مهاجرت رسانه ناموفق بود.");
            }
        }

        return new MediaMigrationReport(dryRun, scanned, imported, skipped, failed, importedBytes, errors, groups);
    }

    /// <summary>تشخیص MIME و ابعاد تصویر با خواندن هدر فایل (بدون بارگذاری کامل در حافظه).</summary>
    private static async Task<(string Mime, int? Width, int? Height)> ProbeAsync(
        string filePath, string extension, CancellationToken ct)
    {
        MediaFileTypeValidator.DetectedType detected;
        await using (var headerStream = File.OpenRead(filePath))
        {
            detected = await MediaFileTypeValidator.DetectAsync(headerStream, ct);
        }

        var mime = detected.IsValid ? detected.MimeType : GuessMime(extension);

        int? width = null, height = null;
        if (detected.IsImage || IsImageExtension(extension))
        {
            try
            {
                await using var stream = File.OpenRead(filePath);
                var (w, h) = await MediaImageProcessor.IdentifyAsync(stream, ct);
                width = w;
                height = h;
            }
            catch
            {
                // استخراج ابعاد اختیاری است؛ در صورت ناموفق بودن نادیده گرفته می‌شود.
            }
        }

        return (mime, width, height);
    }

    private static async Task<string> ComputeSha256Async(string filePath, CancellationToken ct)
    {
        await using var stream = File.OpenRead(filePath);
        using var sha = SHA256.Create();
        var hash = await sha.ComputeHashAsync(stream, ct);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static bool IsImageExtension(string ext) =>
        ext is ".jpg" or ".jpeg" or ".png" or ".webp" or ".gif" or ".bmp";

    private static string GuessMime(string extension) => extension switch
    {
        ".jpg" or ".jpeg" => "image/jpeg",
        ".png" => "image/png",
        ".webp" => "image/webp",
        ".gif" => "image/gif",
        ".bmp" => "image/bmp",
        ".pdf" => "application/pdf",
        ".svg" => "image/svg+xml",
        ".txt" => "text/plain",
        _ => "application/octet-stream"
    };
}
