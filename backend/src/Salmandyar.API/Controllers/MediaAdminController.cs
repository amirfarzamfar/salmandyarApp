using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Models.Media;
using Salmandyar.API.Services.Media;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Controllers;

/// <summary>داشبورد مدیریت رسانه: آمار واقعی دیتابیس، گردش کار تأیید، لاگ فعالیت و وضعیت فضای ذخیره‌سازی.</summary>
[ApiController]
[Route("api/media/admin")]
[Authorize(Roles = Roles.SuperAdmin + "," + Roles.Admin + "," + Roles.Manager)]
public class MediaAdminController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly MediaStorageService _storage;
    private readonly MediaMigrationService _migration;
    private readonly MediaService _media;
    private readonly MediaDeduplicationService _dedup;

    public MediaAdminController(
        ApplicationDbContext db,
        MediaStorageService storage,
        MediaMigrationService migration,
        MediaService media,
        MediaDeduplicationService dedup)
    {
        _db = db;
        _storage = storage;
        _migration = migration;
        _media = media;
        _dedup = dedup;
    }

    private MediaActor Actor => new(
        User.FindFirstValue(ClaimTypes.NameIdentifier),
        User.FindFirstValue("fullName") ?? User.Identity?.Name,
        HttpContext.Connection.RemoteIpAddress?.ToString(),
        Request.Headers.UserAgent.ToString());

    // ============================ Stats ============================

    [HttpGet("stats")]
    public async Task<IActionResult> Stats(CancellationToken ct)
    {
        var active = _db.MediaFiles.Where(m => !m.IsDeleted);

        var totalFiles = await active.CountAsync(ct);
        var totalSize = await active.SumAsync(m => (long?)m.SizeBytes, ct) ?? 0;
        var publicCount = await active.CountAsync(m => m.AccessLevel == MediaAccessLevel.Public, ct);
        var privateCount = await active.CountAsync(m => m.AccessLevel == MediaAccessLevel.Private, ct);
        var pending = await active.CountAsync(m => m.ApprovalStatus == MediaApprovalStatus.Pending, ct);
        var approved = await active.CountAsync(m => m.ApprovalStatus == MediaApprovalStatus.Approved, ct);
        var rejected = await active.CountAsync(m => m.ApprovalStatus == MediaApprovalStatus.Rejected, ct);
        var unused = await active.CountAsync(m => m.UsageCount == 0, ct);
        var clinical = await active.CountAsync(m => m.IsClinicalSensitive, ct);
        var deletedCount = await _db.MediaFiles.CountAsync(m => m.IsDeleted, ct);

        var duplicateGroups = await active
            .Where(m => m.Sha256Hash != "")
            .GroupBy(m => m.Sha256Hash)
            .Where(g => g.Count() > 1)
            .Select(g => new { Hash = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        var bySource = await active
            .GroupBy(m => m.Source)
            .Select(g => new { Source = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        var byCategory = await _db.MediaCategories.AsNoTracking()
            .Select(c => new
            {
                c.Id,
                c.Name,
                fileCount = _db.MediaFiles.Count(m => m.CategoryId == c.Id && !m.IsDeleted),
                sizeBytes = _db.MediaFiles.Where(m => m.CategoryId == c.Id && !m.IsDeleted).Sum(m => (long?)m.SizeBytes) ?? 0
            })
            .OrderByDescending(x => x.sizeBytes)
            .Take(20)
            .ToListAsync(ct);

        var config = await _db.MediaStorageConfigurations.AsNoTracking().FirstOrDefaultAsync(c => c.IsActive, ct);
        var maxTotal = config?.MaxTotalBytes;

        return Ok(new
        {
            totalFiles,
            totalSizeBytes = totalSize,
            totalSizeKb = Math.Round(totalSize / 1024.0, 1),
            totalSizeMb = Math.Round(totalSize / 1024.0 / 1024.0, 2),
            publicCount,
            privateCount,
            pending,
            approved,
            rejected,
            unused,
            clinical,
            deletedCount,
            duplicates = new { groupCount = duplicateGroups.Count, fileCount = duplicateGroups.Sum(g => g.Count) },
            bySource = bySource.Select(s => new { source = s.Source.ToString(), s.Count }),
            byCategory,
            storage = new
            {
                maxTotalBytes = maxTotal,
                usedBytes = totalSize,
                usagePercent = maxTotal.HasValue && maxTotal.Value > 0
                    ? Math.Round(totalSize * 100.0 / maxTotal.Value, 1)
                    : (double?)null
            },
            hardCapKb = MediaUploadLimits.MaxSizeKb
        });
    }

    // ============================ Approvals ============================

    [HttpGet("approvals")]
    public async Task<IActionResult> Approvals([FromQuery] string? status = "Pending", [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        page = page < 1 ? 1 : page;
        pageSize = pageSize is < 1 or > 100 ? 20 : pageSize;

        var q = _db.MediaUploadRequests.AsNoTracking()
            .Include(r => r.MediaFile)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<MediaApprovalStatus>(status, true, out var parsed))
            q = q.Where(r => r.Status == parsed);

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(r => r.RequestedAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(r => new
            {
                r.Id,
                r.MediaFileId,
                fileName = r.MediaFile.OriginalFileName,
                sizeKb = Math.Round(r.MediaFile.SizeBytes / 1024.0, 1),
                accessLevel = r.MediaFile.AccessLevel.ToString(),
                displayUrl = r.MediaFile.AccessLevel == MediaAccessLevel.Private ? $"/api/media/file/{r.MediaFileId}" : r.MediaFile.PublicUrl,
                r.RequestedByName,
                r.RequestedAt,
                status = r.Status.ToString(),
                r.ReviewedByName,
                r.ReviewedAt,
                r.ReviewNote,
                r.RejectReason
            })
            .ToListAsync(ct);

        return Ok(new { items, total, page, pageSize, totalPages = (int)Math.Ceiling(total / (double)pageSize) });
    }

    [HttpPost("approvals/{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, [FromBody] MediaReviewRequest? request, CancellationToken ct)
    {
        var (ok, error) = await ReviewAsync(id, true, request?.Note, null, ct);
        if (!ok) return BadRequest(new { message = error });
        return Ok(new { message = "رسانه تأیید شد." });
    }

    [HttpPost("approvals/{id:guid}/reject")]
    public async Task<IActionResult> Reject(Guid id, [FromBody] MediaReviewRequest? request, CancellationToken ct)
    {
        var (ok, error) = await ReviewAsync(id, false, request?.Note, request?.Reason, ct);
        if (!ok) return BadRequest(new { message = error });
        return Ok(new { message = "رسانه رد شد." });
    }

    private async Task<(bool ok, string? error)> ReviewAsync(Guid requestId, bool approve, string? note, string? reason, CancellationToken ct)
    {
        var request = await _db.MediaUploadRequests
            .Include(r => r.MediaFile)
            .FirstOrDefaultAsync(r => r.Id == requestId, ct);
        if (request == null) return (false, "درخواست تأیید یافت نشد.");
        if (request.Status != MediaApprovalStatus.Pending) return (false, "این درخواست قبلاً بررسی شده است.");

        var actor = Actor;
        request.Status = approve ? MediaApprovalStatus.Approved : MediaApprovalStatus.Rejected;
        request.ReviewedAt = DateTime.UtcNow;
        request.ReviewedByUserId = actor.UserId;
        request.ReviewedByName = actor.Name;
        request.ReviewNote = note;
        request.RejectReason = approve ? null : reason;

        request.MediaFile.ApprovalStatus = request.Status;
        request.MediaFile.ReviewedAt = DateTime.UtcNow;
        request.MediaFile.ReviewedByUserId = actor.UserId;
        request.MediaFile.ReviewedByName = actor.Name;
        request.MediaFile.ReviewNote = note;
        request.MediaFile.RejectReason = approve ? null : reason;

        _db.MediaActivityLogs.Add(new MediaActivityLog
        {
            MediaFileId = request.MediaFileId,
            Action = approve ? MediaActivityAction.Approve : MediaActivityAction.Reject,
            Result = MediaActivityResult.Success,
            UserId = actor.UserId,
            UserName = actor.Name,
            Reason = reason ?? note
        });

        await _db.SaveChangesAsync(ct);
        return (true, null);
    }

    // ============================ Logs ============================

    [HttpGet("logs")]
    public async Task<IActionResult> Logs(
        [FromQuery] Guid? mediaId = null,
        [FromQuery] string? action = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 30,
        CancellationToken ct = default)
    {
        page = page < 1 ? 1 : page;
        pageSize = pageSize is < 1 or > 200 ? 30 : pageSize;

        var q = _db.MediaActivityLogs.AsNoTracking().AsQueryable();
        if (mediaId.HasValue) q = q.Where(l => l.MediaFileId == mediaId);
        if (!string.IsNullOrWhiteSpace(action) && Enum.TryParse<MediaActivityAction>(action, true, out var parsedAction))
            q = q.Where(l => l.Action == parsedAction);

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(l => l.OccurredAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(l => new
            {
                l.Id,
                l.MediaFileId,
                action = l.Action.ToString(),
                result = l.Result.ToString(),
                l.UserId,
                l.UserName,
                l.OccurredAt,
                l.IpAddress,
                l.OldValueJson,
                l.NewValueJson,
                l.Reason
            })
            .ToListAsync(ct);

        return Ok(new { items, total, page, pageSize, totalPages = (int)Math.Ceiling(total / (double)pageSize) });
    }

    // ============================ Storage ============================

    [HttpGet("storage")]
    public async Task<IActionResult> Storage(CancellationToken ct)
    {
        var active = _db.MediaFiles.Where(m => !m.IsDeleted);
        var totalSize = await active.SumAsync(m => (long?)m.SizeBytes, ct) ?? 0;
        var config = await _db.MediaStorageConfigurations.AsNoTracking().FirstOrDefaultAsync(c => c.IsActive, ct);

        var largest = await active
            .OrderByDescending(m => m.SizeBytes)
            .Take(10)
            .Select(m => new { m.Id, m.OriginalFileName, m.SizeBytes, sizeKb = Math.Round(m.SizeBytes / 1024.0, 1), m.Extension })
            .ToListAsync(ct);

        var byExtension = await active
            .GroupBy(m => m.Extension)
            .Select(g => new { extension = g.Key, count = g.Count(), sizeBytes = g.Sum(m => (long?)m.SizeBytes) ?? 0 })
            .OrderByDescending(x => x.sizeBytes)
            .ToListAsync(ct);

        return Ok(new
        {
            provider = config?.Provider ?? "Local",
            basePath = config?.BasePath,
            maxTotalBytes = config?.MaxTotalBytes,
            usedBytes = totalSize,
            usedKb = Math.Round(totalSize / 1024.0, 1),
            usedMb = Math.Round(totalSize / 1024.0 / 1024.0, 2),
            usagePercent = config?.MaxTotalBytes is > 0
                ? Math.Round(totalSize * 100.0 / config!.MaxTotalBytes!.Value, 1)
                : (double?)null,
            largest,
            byExtension
        });
    }

    // ============================ Tags ============================

    [HttpGet("tags")]
    public async Task<IActionResult> Tags(CancellationToken ct)
    {
        var tags = await _db.MediaTags.AsNoTracking()
            .OrderBy(t => t.Name)
            .Select(t => new { t.Id, t.Name, t.Slug, t.Color, usageCount = _db.MediaFileTags.Count(ft => ft.MediaTagId == t.Id) })
            .ToListAsync(ct);
        return Ok(tags);
    }

    [HttpDelete("tags/{id:guid}")]
    public async Task<IActionResult> DeleteTag(Guid id, CancellationToken ct)
    {
        var tag = await _db.MediaTags.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (tag == null) return NotFound(new { message = "برچسب یافت نشد." });

        var links = await _db.MediaFileTags.Where(ft => ft.MediaTagId == id).ToListAsync(ct);
        _db.MediaFileTags.RemoveRange(links);
        _db.MediaTags.Remove(tag);
        await _db.SaveChangesAsync(ct);
        return Ok(new { message = "برچسب حذف شد." });
    }

    // ============================ Duplicates ============================

    [HttpGet("duplicates")]
    public async Task<IActionResult> Duplicates(CancellationToken ct)
    {
        var dupHashes = await _db.MediaFiles.AsNoTracking()
            .Where(m => !m.IsDeleted && m.Sha256Hash != "")
            .GroupBy(m => m.Sha256Hash)
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToListAsync(ct);

        var files = await _db.MediaFiles.AsNoTracking()
            .Where(m => !m.IsDeleted && dupHashes.Contains(m.Sha256Hash))
            .ToListAsync(ct);

        var groups = files
            .GroupBy(m => m.Sha256Hash)
            .Select(g =>
            {
                var ordered = g
                    .OrderByDescending(m => m.UsageCount)
                    .ThenBy(m => m.UploadedAt)
                    .ThenBy(m => m.Id)
                    .ToList();
                return new
                {
                    hash = g.Key,
                    count = ordered.Count,
                    totalSizeBytes = ordered.Sum(m => m.SizeBytes),
                    suggestedKeepId = ordered[0].Id,
                    files = ordered.Select(m => new
                    {
                        m.Id,
                        m.OriginalFileName,
                        m.SizeBytes,
                        accessLevel = m.AccessLevel.ToString(),
                        m.UploadedAt,
                        m.UsageCount,
                        displayUrl = m.AccessLevel == MediaAccessLevel.Private ? $"/api/media/file/{m.Id}" : m.PublicUrl
                    }).ToList()
                };
            })
            .OrderByDescending(g => g.totalSizeBytes)
            .ToList();

        return Ok(groups);
    }

    /// <summary>ادغام یک گروه تکراری (حذف نسخه‌های اضافی و انتقال ارجاع‌ها) — ویژهٔ سوپرادمین.</summary>
    [HttpPost("duplicates/merge")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<IActionResult> MergeDuplicate([FromBody] MediaMergeRequest request, CancellationToken ct)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.Hash))
            return BadRequest(new { message = "هش گروه الزامی است." });

        var (ok, error, result) = await _dedup.MergeGroupAsync(request.Hash, request.KeepId, Actor, ct);
        if (!ok || result == null)
            return BadRequest(new { message = error ?? "ادغام انجام نشد." });

        return Ok(new
        {
            message = $"{result.RemovedCount} نسخهٔ تکراری حذف و {result.RewrittenReferences} ارجاع در محتوا به‌روزرسانی شد.",
            keptId = result.KeptId,
            removedCount = result.RemovedCount,
            freedBytes = result.FreedBytes,
            freedKb = Math.Round(result.FreedBytes / 1024.0, 1),
            rewrittenReferences = result.RewrittenReferences
        });
    }

    /// <summary>ادغام همهٔ گروه‌های تکراری — ویژهٔ سوپرادمین.</summary>
    [HttpPost("duplicates/merge-all")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<IActionResult> MergeAllDuplicates(CancellationToken ct)
    {
        var result = await _dedup.MergeAllAsync(Actor, ct);
        if (result.GroupCount == 0)
            return Ok(new
            {
                message = "هیچ تصویر تکراری برای ادغام یافت نشد.",
                groupCount = 0,
                removedCount = 0,
                freedBytes = 0L,
                freedKb = 0.0,
                rewrittenReferences = 0
            });

        return Ok(new
        {
            message = $"{result.GroupCount} گروه ادغام شد؛ {result.RemovedCount} نسخهٔ تکراری حذف و {result.RewrittenReferences} ارجاع به‌روزرسانی شد.",
            groupCount = result.GroupCount,
            removedCount = result.RemovedCount,
            freedBytes = result.FreedBytes,
            freedKb = Math.Round(result.FreedBytes / 1024.0, 1),
            rewrittenReferences = result.RewrittenReferences
        });
    }

    // ============================ Trash (سوپرادمین) ============================

    /// <summary>فهرست رسانه‌های soft-delete شده («سبد بازیافت») — فقط سوپرادمین.</summary>
    [HttpGet("trash")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<IActionResult> Trash(
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 24,
        CancellationToken ct = default)
    {
        page = page < 1 ? 1 : page;
        pageSize = pageSize is < 1 or > 100 ? 24 : pageSize;

        var q = _db.MediaFiles.AsNoTracking().Where(m => m.IsDeleted);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(m => m.OriginalFileName.Contains(s)
                || (m.Title != null && m.Title.Contains(s))
                || (m.UploadedByName != null && m.UploadedByName.Contains(s)));
        }

        var total = await q.CountAsync(ct);
        var totalSize = await q.SumAsync(m => (long?)m.SizeBytes, ct) ?? 0;

        var items = await q
            .OrderByDescending(m => m.DeletedAt ?? m.UploadedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(m => new
            {
                m.Id,
                m.OriginalFileName,
                m.Extension,
                m.MimeType,
                m.SizeBytes,
                sizeKb = Math.Round(m.SizeBytes / 1024.0, 1),
                accessLevel = m.AccessLevel.ToString(),
                m.Title,
                m.UploadedByName,
                m.UploadedAt,
                m.DeletedAt,
                displayUrl = m.AccessLevel == MediaAccessLevel.Private ? $"/api/media/file/{m.Id}" : m.PublicUrl
            })
            .ToListAsync(ct);

        return Ok(new
        {
            items,
            total,
            page,
            pageSize,
            totalPages = (int)Math.Ceiling(total / (double)pageSize),
            totalSizeBytes = totalSize,
            totalSizeKb = Math.Round(totalSize / 1024.0, 1)
        });
    }

    /// <summary>حذف کامل و بازگشت‌ناپذیر یک رسانهٔ حذف‌شده — فقط سوپرادمین.</summary>
    [HttpDelete("trash/{id:guid}")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<IActionResult> Purge(Guid id, CancellationToken ct)
    {
        var (ok, error, usage) = await _media.PurgeDeletedAsync(id, Actor, ct);
        if (!ok) return BadRequest(new { message = error, usageCount = usage });
        return Ok(new { message = "رسانه به‌طور کامل حذف شد." });
    }

    /// <summary>بازیابی یک رسانهٔ حذف‌شده از سبد بازیافت — فقط سوپرادمین.</summary>
    [HttpPost("trash/{id:guid}/restore")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<IActionResult> RestoreDeleted(Guid id, CancellationToken ct)
    {
        var restored = await _media.RestoreAsync(id, Actor, ct);
        if (!restored) return NotFound(new { message = "رسانه حذف‌شده یافت نشد." });
        return Ok(new { message = "رسانه بازیابی شد." });
    }

    // ============================ Migration ============================

    /// <summary>
    /// مهاجرت فایل‌های موجود (تصاویر محتوا، کاور آکادمی، مدارک بیماران و پرسنل) به کتابخانه رسانه.
    /// این عملیات فقط متادیتا ثبت می‌کند، فایلی حذف/جابه‌جا نمی‌شود و اجرای مکرر آن بی‌اثر (Idempotent) است.
    /// در حالت <c>dryRun=true</c> تنها شمارش انجام می‌شود.
    /// </summary>
    [HttpPost("migration/run")]
    public async Task<IActionResult> RunMigration([FromQuery] bool dryRun = false, CancellationToken ct = default)
    {
        var report = await _migration.RunAsync(Actor, dryRun, ct);
        return Ok(new
        {
            report.DryRun,
            report.Scanned,
            report.Imported,
            report.Skipped,
            report.Failed,
            report.ImportedBytes,
            importedKb = Math.Round(report.ImportedBytes / 1024.0, 1),
            importedMb = Math.Round(report.ImportedBytes / 1024.0 / 1024.0, 2),
            report.Errors,
            groups = report.Groups.Select(g => new
            {
                g.Label,
                g.AccessLevel,
                g.Found,
                g.Imported,
                g.Skipped,
                g.Failed
            }),
            message = report.DryRun
                ? "پیش‌بررسی مهاجرت انجام شد (بدون ثبت)."
                : $"مهاجرت انجام شد: {report.Imported} فایل ثبت شد."
        });
    }
}

public sealed record MediaReviewRequest(string? Note, string? Reason);

/// <summary>درخواست ادغام یک گروه رسانهٔ تکراری. در صورت نبود <c>KeepId</c> نسخهٔ پیشنهادی نگه داشته می‌شود.</summary>
public sealed record MediaMergeRequest(string Hash, Guid? KeepId);
