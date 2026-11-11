using System.Security.Cryptography;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Models.Media;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Services.Media;

/// <summary>
/// سرویس هسته‌ای مدیریت رسانه: اعتبارسنجی، بهینه‌سازی، هش، تشخیص تکرار، ذخیره‌سازی متادیتا،
/// تولید نسخه‌های مشتق، ثبت لاگ و مدیریت چرخه عمر فایل.
/// </summary>
public sealed class MediaService
{
    private const int ThumbnailSize = 320;

    private readonly ApplicationDbContext _db;
    private readonly MediaStorageService _storage;
    private readonly ILogger<MediaService> _logger;

    public MediaService(ApplicationDbContext db, MediaStorageService storage, ILogger<MediaService> logger)
    {
        _db = db;
        _storage = storage;
        _logger = logger;
    }

    // ============================ Upload ============================

    public async Task<MediaUploadResult> UploadAsync(MediaUploadCommand command, MediaActor actor, CancellationToken ct = default)
    {
        var file = command.File;
        if (file == null || file.Length == 0)
            throw new MediaValidationException("فایلی ارسال نشده است.");

        // ---- سقف سخت سراسری (۸۰۰KB) ----
        if (file.Length > MediaUploadLimits.MaxSizeBytes)
            throw new MediaValidationException($"حجم فایل نباید بیشتر از {MediaUploadLimits.MaxSizeKb} کیلوبایت باشد.");

        var policy = await ResolvePolicyAsync(command.PolicyCode, ct);

        byte[] originalBytes;
        await using (var stream = file.OpenReadStream())
        {
            using var buffer = new MemoryStream();
            await stream.CopyToAsync(buffer, ct);
            originalBytes = buffer.ToArray();
        }

        if (originalBytes.LongLength > MediaUploadLimits.MaxSizeBytes)
            throw new MediaValidationException($"حجم فایل نباید بیشتر از {MediaUploadLimits.MaxSizeKb} کیلوبایت باشد.");

        var headerLength = Math.Min(originalBytes.Length, 16);
        var detected = MediaFileTypeValidator.Detect(originalBytes.AsSpan(0, headerLength));
        if (!detected.IsValid)
            throw new MediaValidationException("نوع فایل قابل تشخیص نیست یا پشتیبانی نمی‌شود.");

        await ValidateAgainstPolicyAsync(policy, detected, originalBytes, file.FileName, ct);

        // ---- پردازش/تبدیل ----
        byte[] finalBytes;
        string extension;
        string mimeType;
        int? width = null;
        int? height = null;

        if (detected.IsImage)
        {
            using var input = new MemoryStream(originalBytes);
            var processed = await MediaImageProcessor.ProcessAsync(input, MediaUploadLimits.MaxSizeBytes, ct: ct);
            finalBytes = processed.Bytes;
            extension = processed.Extension;
            mimeType = processed.MimeType;
            width = processed.Width;
            height = processed.Height;
        }
        else
        {
            finalBytes = originalBytes;
            extension = detected.Extension;
            mimeType = detected.MimeType;
        }

        if (finalBytes.LongLength > MediaUploadLimits.MaxSizeBytes)
            throw new MediaValidationException($"حجم فایل نباید بیشتر از {MediaUploadLimits.MaxSizeKb} کیلوبایت باشد.");

        var accessLevel = command.AccessLevel ?? policy?.DefaultAccessLevel ?? MediaAccessLevel.Public;
        var hash = Convert.ToHexString(SHA256.HashData(finalBytes)).ToLowerInvariant();

        // ---- تشخیص تکرار (Dedup بر اساس SHA-256 و سطح دسترسی) ----
        var duplicate = await _db.MediaFiles
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.Sha256Hash == hash && m.AccessLevel == accessLevel && !m.IsDeleted, ct);

        if (duplicate != null)
        {
            await LogAsync(MediaActivityAction.Upload, MediaActivityResult.Success, actor, duplicate.Id,
                reason: "فایل تکراری شناسایی شد و از رکورد موجود استفاده شد.", ct: ct);
            return ToResult(duplicate, duplicate: true);
        }

        // ---- ذخیره فیزیکی ----
        var storageTarget = command.StorageTarget ?? policy?.StorageTarget;
        var stored = await _storage.StoreAsync(finalBytes, extension, accessLevel, storageTarget, ct);

        var requiresApproval = policy?.RequireApproval ?? false;

        var entity = new MediaFile
        {
            FileName = stored.FileName,
            OriginalFileName = Truncate(file.FileName, 260) ?? stored.FileName,
            Extension = extension,
            MimeType = mimeType,
            SizeBytes = stored.SizeBytes,
            Sha256Hash = hash,
            Width = width,
            Height = height,
            Title = Truncate(command.Title, 200),
            AltText = Truncate(command.AltText, 300),
            Description = Truncate(command.Description, 1000),
            AccessLevel = accessLevel,
            ApprovalStatus = requiresApproval ? MediaApprovalStatus.Pending : MediaApprovalStatus.Approved,
            CategoryId = command.CategoryId ?? policy?.DefaultCategoryId,
            UploadedByUserId = actor.UserId,
            UploadedByName = Truncate(actor.Name, 200),
            UploadedAt = DateTime.UtcNow,
            StorageProvider = "Local",
            StoragePath = stored.StoragePath,
            PublicUrl = stored.PublicUrl,
            Source = command.Source,
            IsClinicalSensitive = command.IsClinicalSensitive,
            RetentionPolicy = policy?.RetentionPolicy ?? MediaRetentionPolicy.None,
            Version = 1
        };

        ApplyRetention(entity);
        await ApplyTagsAsync(entity, command.TagNames, ct);

        _db.MediaFiles.Add(entity);
        await _db.SaveChangesAsync(ct);

        // ---- نسخه مشتق (Thumbnail) ----
        if (detected.IsImage)
        {
            await CreateThumbnailAsync(entity, finalBytes, ct);
        }

        if (requiresApproval)
        {
            _db.MediaUploadRequests.Add(new MediaUploadRequest
            {
                MediaFileId = entity.Id,
                PolicyId = policy?.Id,
                RequestedByUserId = actor.UserId,
                RequestedByName = Truncate(actor.Name, 200),
                Status = MediaApprovalStatus.Pending
            });
            await _db.SaveChangesAsync(ct);
        }

        await LogAsync(MediaActivityAction.Upload, MediaActivityResult.Success, actor, entity.Id,
            newValueJson: $"{{\"fileName\":\"{entity.FileName}\",\"sizeBytes\":{entity.SizeBytes}}}", ct: ct);

        return ToResult(entity, duplicate: false);
    }

    // ============================ Read ============================

    public Task<MediaFile?> GetByIdAsync(Guid id, bool includeDeleted = false, CancellationToken ct = default) =>
        _db.MediaFiles
            .Include(m => m.Category)
            .Include(m => m.FileTags).ThenInclude(t => t.MediaTag)
            .Include(m => m.Variants)
            .FirstOrDefaultAsync(m => m.Id == id && (includeDeleted || !m.IsDeleted), ct);

    public Task<List<MediaUsage>> GetUsagesAsync(Guid id, CancellationToken ct = default) =>
        _db.MediaUsages.AsNoTracking().Where(u => u.MediaFileId == id)
            .OrderByDescending(u => u.CreatedAt).ToListAsync(ct);

    // ============================ Update ============================

    public async Task<MediaFile?> UpdateAsync(Guid id, MediaUpdateCommand command, MediaActor actor, CancellationToken ct = default)
    {
        var entity = await _db.MediaFiles
            .Include(m => m.FileTags)
            .FirstOrDefaultAsync(m => m.Id == id && !m.IsDeleted, ct);
        if (entity == null) return null;

        var oldValue = $"{{\"title\":\"{entity.Title}\",\"altText\":\"{entity.AltText}\"}}";

        entity.Title = Truncate(command.Title, 200) ?? entity.Title;
        if (command.Title != null) entity.Title = Truncate(command.Title, 200);
        entity.AltText = Truncate(command.AltText, 300) ?? entity.AltText;
        if (command.AltText != null) entity.AltText = Truncate(command.AltText, 300);
        entity.Description = Truncate(command.Description, 1000) ?? entity.Description;
        if (command.Description != null) entity.Description = Truncate(command.Description, 1000);

        if (command.ClearCategory) entity.CategoryId = null;
        else if (command.CategoryId.HasValue) entity.CategoryId = command.CategoryId;

        if (command.AccessLevel.HasValue && command.AccessLevel.Value != entity.AccessLevel)
        {
            // تغییر سطح دسترسی بدون جابه‌جایی فایل مجاز نیست تا لینک‌های فعلی نشکند.
            _logger.LogInformation("درخواست تغییر سطح دسترسی برای رسانه {MediaId} نادیده گرفته شد (حفظ سازگاری).", id);
        }

        if (command.RetentionPolicy.HasValue)
        {
            entity.RetentionPolicy = command.RetentionPolicy.Value;
            ApplyRetention(entity);
        }

        if (command.IsClinicalSensitive.HasValue)
            entity.IsClinicalSensitive = command.IsClinicalSensitive.Value;

        if (command.TagNames != null)
        {
            _db.MediaFileTags.RemoveRange(entity.FileTags);
            entity.FileTags.Clear();
            await _db.SaveChangesAsync(ct);
            await ApplyTagsAsync(entity, command.TagNames, ct);
            await LogAsync(MediaActivityAction.TagChange, MediaActivityResult.Success, actor, entity.Id, ct: ct);
        }

        entity.UpdatedAt = DateTime.UtcNow;
        entity.UpdatedByUserId = actor.UserId;
        await _db.SaveChangesAsync(ct);

        await LogAsync(MediaActivityAction.Update, MediaActivityResult.Success, actor, entity.Id, oldValueJson: oldValue, ct: ct);
        return entity;
    }

    // ============================ Lifecycle ============================

    public async Task<(bool ok, string? error, int usageCount)> SoftDeleteAsync(Guid id, bool archive, MediaActor actor, string? reason, CancellationToken ct = default)
    {
        var entity = await _db.MediaFiles.FirstOrDefaultAsync(m => m.Id == id && !m.IsDeleted, ct);
        if (entity == null) return (false, "رسانه یافت نشد.", 0);

        var usageCount = await _db.MediaUsages.CountAsync(u => u.MediaFileId == id, ct);
        if (usageCount > 0)
            return (false, "این رسانه در حال استفاده است و قابل حذف/آرشیو نیست. ابتدا محل‌های استفاده را جایگزین یا حذف کنید.", usageCount);

        entity.IsDeleted = true;
        entity.DeletedAt = DateTime.UtcNow;
        entity.DeletedByUserId = actor.UserId;
        entity.UsageCount = 0;
        if (archive) entity.ApprovalStatus = MediaApprovalStatus.Archived;

        await _db.SaveChangesAsync(ct);
        await LogAsync(archive ? MediaActivityAction.Archive : MediaActivityAction.Delete, MediaActivityResult.Success, actor, entity.Id, reason: reason, ct: ct);
        return (true, null, 0);
    }

    public async Task<bool> RestoreAsync(Guid id, MediaActor actor, CancellationToken ct = default)
    {
        var entity = await _db.MediaFiles.FirstOrDefaultAsync(m => m.Id == id && m.IsDeleted, ct);
        if (entity == null) return false;

        entity.IsDeleted = false;
        entity.DeletedAt = null;
        entity.DeletedByUserId = null;
        await _db.SaveChangesAsync(ct);

        await LogAsync(MediaActivityAction.Restore, MediaActivityResult.Success, actor, entity.Id, ct: ct);
        return true;
    }

    /// <summary>حذف فیزیکی فقط زمانی مجاز است که هیچ محل استفاده‌ای نداشته باشد.</summary>
    public async Task<(bool ok, string? error, int usageCount)> HardDeleteAsync(Guid id, MediaActor actor, CancellationToken ct = default)
    {
        var entity = await _db.MediaFiles
            .Include(m => m.FileTags)
            .Include(m => m.Variants)
            .FirstOrDefaultAsync(m => m.Id == id, ct);
        if (entity == null) return (false, "رسانه یافت نشد.", 0);

        var usageCount = await _db.MediaUsages.CountAsync(u => u.MediaFileId == id, ct);
        if (usageCount > 0)
            return (false, "این رسانه در حال استفاده است و قابل حذف نیست.", usageCount);

        await RemoveEntityAsync(entity, actor, "حذف کامل فایل.", ct);
        return (true, null, 0);
    }

    /// <summary>
    /// حذف کامل و بازگشت‌ناپذیر رسانه‌ای که قبلاً soft-delete شده است (ویژهٔ سوپرادمین).
    /// </summary>
    public async Task<(bool ok, string? error, int usageCount)> PurgeDeletedAsync(Guid id, MediaActor actor, CancellationToken ct = default)
    {
        var entity = await _db.MediaFiles
            .Include(m => m.FileTags)
            .Include(m => m.Variants)
            .FirstOrDefaultAsync(m => m.Id == id && m.IsDeleted, ct);
        if (entity == null) return (false, "رسانه حذف‌شده یافت نشد.", 0);

        var usageCount = await _db.MediaUsages.CountAsync(u => u.MediaFileId == id, ct);
        if (usageCount > 0)
            return (false, "این رسانه هنوز در حال استفاده است و قابل حذف کامل نیست.", usageCount);

        await RemoveEntityAsync(entity, actor, "حذف کامل از سبد بازیافت.", ct);
        return (true, null, 0);
    }

    /// <summary>حذف فیزیکی و رکورد یک رسانه به‌همراه آزادسازی ارجاع‌های وابسته (بدون بررسی استفاده).</summary>
    private async Task RemoveEntityAsync(MediaFile entity, MediaActor actor, string reason, CancellationToken ct)
    {
        var id = entity.Id;

        // آزادسازی ارجاع «تکراری از» تا کلید خارجی (Restrict) مانع حذف نشود.
        var referencing = await _db.MediaFiles
            .Where(m => m.IsDuplicateOfMediaId == id)
            .ToListAsync(ct);
        foreach (var ref1 in referencing) ref1.IsDuplicateOfMediaId = null;

        // پاک‌سازی درخواست‌های آپلود وابسته.
        var requests = await _db.MediaUploadRequests.Where(r => r.MediaFileId == id).ToListAsync(ct);
        if (requests.Count > 0) _db.MediaUploadRequests.RemoveRange(requests);

        _storage.TryDeletePhysical(entity, entity.StoragePath);
        foreach (var variant in entity.Variants)
        {
            var variantFile = new MediaFile { AccessLevel = entity.AccessLevel };
            _storage.TryDeletePhysical(variantFile, variant.StoragePath);
        }

        _db.MediaVariants.RemoveRange(entity.Variants);
        _db.MediaFileTags.RemoveRange(entity.FileTags);
        _db.MediaFiles.Remove(entity);
        await _db.SaveChangesAsync(ct);

        await LogAsync(MediaActivityAction.Delete, MediaActivityResult.Success, actor, null, reason: reason, ct: ct);
    }

    // ============================ Variants / Tags ============================

    private async Task CreateThumbnailAsync(MediaFile entity, byte[] imageBytes, CancellationToken ct)
    {
        try
        {
            using var input = new MemoryStream(imageBytes);
            var thumbBytes = await MediaImageProcessor.CreateThumbnailAsync(input, ThumbnailSize, ct);

            var stored = await _storage.StoreAsync(thumbBytes, ".webp", entity.AccessLevel, DeriveVariantTarget(entity), ct);

            _db.MediaVariants.Add(new MediaVariant
            {
                MediaFileId = entity.Id,
                VariantType = MediaVariantType.Thumbnail,
                Format = "webp",
                Width = ThumbnailSize,
                Height = ThumbnailSize,
                SizeBytes = stored.SizeBytes,
                StoragePath = stored.StoragePath,
                PublicUrl = stored.PublicUrl
            });
            await _db.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "تولید Thumbnail برای رسانه {MediaId} ناموفق بود.", entity.Id);
        }
    }

    private static string DeriveVariantTarget(MediaFile entity)
    {
        var dir = Path.GetDirectoryName(entity.StoragePath.Replace('\\', '/'));
        return string.IsNullOrEmpty(dir) ? MediaStorageService.DefaultPublicTarget : dir;
    }

    private async Task ApplyTagsAsync(MediaFile entity, string? tagNames, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(tagNames)) return;

        var names = tagNames.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(n => n.Trim())
            .Where(n => n.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(20)
            .ToList();
        if (names.Count == 0) return;

        foreach (var name in names)
        {
            var slug = Slugify(name);
            var tag = await _db.MediaTags.FirstOrDefaultAsync(t => t.Slug == slug, ct);
            if (tag == null)
            {
                tag = new MediaTag { Name = Truncate(name, 100)!, Slug = slug };
                _db.MediaTags.Add(tag);
                await _db.SaveChangesAsync(ct);
            }

            if (!entity.FileTags.Any(ft => ft.MediaTagId == tag.Id))
            {
                entity.FileTags.Add(new MediaFileTag { MediaFileId = entity.Id, MediaTagId = tag.Id });
            }
        }
        await _db.SaveChangesAsync(ct);
    }

    /// <summary>جایگزینی فایل یک رسانه با نسخه جدید (تنظیم ReplacedBy و انتقال متادیتا).</summary>
    public async Task<MediaUploadResult> ReplaceAsync(Guid oldId, MediaUploadCommand command, MediaActor actor, CancellationToken ct = default)
    {
        var oldEntity = await _db.MediaFiles.FirstOrDefaultAsync(m => m.Id == oldId && !m.IsDeleted, ct)
            ?? throw new MediaValidationException("رسانه مبدأ یافت نشد.");

        if (oldEntity.UsageCount > 0)
            throw new MediaValidationException("ابتدا محل‌های استفاده را جابه‌جا کنید؛ سپس فایل را جایگزین نمایید.");

        var result = await UploadAsync(command, actor, ct);
        var newEntity = await _db.MediaFiles.FirstAsync(m => m.Id == result.Id, ct);

        newEntity.Version = oldEntity.Version + 1;
        newEntity.ReplacedFromMediaId = oldEntity.Id;
        oldEntity.ReplacedByMediaId = newEntity.Id;
        oldEntity.IsDeleted = true;
        oldEntity.DeletedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        await LogAsync(MediaActivityAction.Replace, MediaActivityResult.Success, actor, newEntity.Id, reason: $"جایگزینی رسانه {oldEntity.Id}", ct: ct);
        return result;
    }

    // ============================ Helpers ============================

    private async Task<MediaUploadPolicy?> ResolvePolicyAsync(string? policyCode, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(policyCode)) return null;
        return await _db.MediaUploadPolicies.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Code == policyCode && p.IsActive, ct);
    }

    private static async Task ValidateAgainstPolicyAsync(
        MediaUploadPolicy? policy,
        MediaFileTypeValidator.DetectedType detected,
        byte[] bytes,
        string originalFileName,
        CancellationToken ct)
    {
        if (policy == null) return;

        var allowedExtensions = MediaFileTypeValidator.ParseExtensionList(policy.AllowedExtensions);
        if (allowedExtensions.Count > 0)
        {
            var declared = Path.GetExtension(originalFileName).ToLowerInvariant();
            if (!allowedExtensions.Contains(declared) && !allowedExtensions.Contains(detected.Extension))
                throw new MediaValidationException("پسوند فایل با قوانین آپلود مجاز نیست.");
        }

        var allowedMimes = MediaFileTypeValidator.ParseMimeList(policy.AllowedMimeTypes);
        if (allowedMimes.Count > 0 && !allowedMimes.Contains(detected.MimeType))
            throw new MediaValidationException("نوع فایل با قوانین آپلود مجاز نیست.");

        var effectiveMax = Math.Min(policy.MaxSizeBytes, MediaUploadLimits.MaxSizeBytes);
        if (bytes.LongLength > effectiveMax)
            throw new MediaValidationException($"حجم فایل نباید بیشتر از {effectiveMax / 1024} کیلوبایت باشد.");

        await Task.CompletedTask;
    }

    private void ApplyRetention(MediaFile entity)
    {
        entity.RetentionUntil = entity.RetentionPolicy switch
        {
            MediaRetentionPolicy.Days30 => DateTime.UtcNow.AddDays(30),
            MediaRetentionPolicy.Days90 => DateTime.UtcNow.AddDays(90),
            MediaRetentionPolicy.Years1 => DateTime.UtcNow.AddYears(1),
            _ => null
        };
    }

    private async Task LogAsync(
        MediaActivityAction action,
        MediaActivityResult result,
        MediaActor actor,
        Guid? mediaFileId,
        string? oldValueJson = null,
        string? newValueJson = null,
        string? reason = null,
        CancellationToken ct = default)
    {
        try
        {
            _db.MediaActivityLogs.Add(new MediaActivityLog
            {
                MediaFileId = mediaFileId,
                Action = action,
                Result = result,
                UserId = actor.UserId,
                UserName = Truncate(actor.Name, 200),
                IpAddress = Truncate(actor.Ip, 64),
                UserAgent = Truncate(actor.UserAgent, 400),
                OldValueJson = oldValueJson,
                NewValueJson = newValueJson,
                Reason = Truncate(reason, 500)
            });
            await _db.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "ثبت لاگ فعالیت رسانه ناموفق بود.");
        }
    }

    public static string Slugify(string value)
    {
        var trimmed = value.Trim().ToLowerInvariant();
        var chars = trimmed.Select(c => char.IsLetterOrDigit(c) || c == '-' || c == '_' ? c : '-').ToArray();
        var slug = new string(chars);
        while (slug.Contains("--")) slug = slug.Replace("--", "-");
        slug = slug.Trim('-');
        return string.IsNullOrEmpty(slug) ? Guid.NewGuid().ToString("N")[..8] : slug[..Math.Min(slug.Length, 100)];
    }

    private static string? Truncate(string? value, int max) =>
        string.IsNullOrWhiteSpace(value) ? null : (value.Length > max ? value[..max] : value);

    public static MediaUploadResult ToResult(MediaFile entity, bool duplicate)
    {
        var displayUrl = entity.AccessLevel == MediaAccessLevel.Private
            ? $"/api/media/file/{entity.Id}"
            : entity.PublicUrl;

        return new MediaUploadResult(
            entity.Id,
            duplicate,
            entity.FileName,
            entity.SizeBytes,
            entity.Width,
            entity.Height,
            entity.MimeType,
            entity.AccessLevel.ToString(),
            entity.ApprovalStatus.ToString(),
            entity.PublicUrl,
            null,
            displayUrl ?? string.Empty);
    }
}
