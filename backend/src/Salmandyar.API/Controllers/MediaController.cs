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

/// <summary>
/// API کتابخانه رسانه: فهرست، جزئیات، آپلود، ویرایش، حذف/بازیابی، جایگزینی، ردیابی استفاده و لینک امضاشده.
/// </summary>
[ApiController]
[Route("api/media")]
[Authorize]
public class MediaController : ControllerBase
{
    private const string AdminRoles = Roles.SuperAdmin + "," + Roles.Admin + "," + Roles.Manager;
    private const string StaffRoles = AdminRoles + "," + Roles.Supervisor;
    private const string CareRoles = StaffRoles + "," + Roles.Nurse + "," + Roles.AssistantNurse + "," + Roles.ElderlyCareAssistant + "," + Roles.Physiotherapist;

    private readonly ApplicationDbContext _db;
    private readonly MediaService _media;
    private readonly MediaUsageService _usage;
    private readonly MediaStorageService _storage;
    private readonly MediaTokenService _tokens;

    public MediaController(
        ApplicationDbContext db,
        MediaService media,
        MediaUsageService usage,
        MediaStorageService storage,
        MediaTokenService tokens)
    {
        _db = db;
        _media = media;
        _usage = usage;
        _storage = storage;
        _tokens = tokens;
    }

    private MediaActor Actor => new(
        User.FindFirstValue(ClaimTypes.NameIdentifier),
        User.FindFirstValue("fullName") ?? User.FindFirstValue(ClaimTypes.Name) ?? User.Identity?.Name,
        HttpContext.Connection.RemoteIpAddress?.ToString(),
        Request.Headers.UserAgent.ToString());

    // ============================ List / Detail ============================

    [HttpGet]
    [Authorize(Roles = CareRoles)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> List([FromQuery] MediaQuery query, CancellationToken ct)
    {
        var page = query.Page < 1 ? 1 : query.Page;
        var pageSize = query.PageSize is < 1 or > 100 ? 24 : query.PageSize;

        var q = _db.MediaFiles.AsNoTracking()
            .Include(m => m.Category)
            .Include(m => m.Variants)
            .Include(m => m.FileTags).ThenInclude(t => t.MediaTag)
            .AsQueryable();

        if (!query.IncludeDeleted) q = q.Where(m => !m.IsDeleted);
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            q = q.Where(m => m.FileName.Contains(s) || m.OriginalFileName.Contains(s) ||
                             (m.Title != null && m.Title.Contains(s)) ||
                             (m.AltText != null && m.AltText.Contains(s)) ||
                             m.Sha256Hash.Contains(s));
        }
        if (query.CategoryId.HasValue) q = q.Where(m => m.CategoryId == query.CategoryId);
        if (!string.IsNullOrWhiteSpace(query.Extension))
        {
            var ext = query.Extension.StartsWith('.') ? query.Extension.ToLowerInvariant() : "." + query.Extension.ToLowerInvariant();
            q = q.Where(m => m.Extension == ext);
        }
        if (query.TagId.HasValue) q = q.Where(m => m.FileTags.Any(t => t.MediaTagId == query.TagId));
        if (query.UnusedOnly == true) q = q.Where(m => m.UsageCount == 0);
        if (query.DuplicatesOnly == true) q = q.Where(m => m.IsDuplicateOfMediaId != null ||
            _db.MediaFiles.Any(o => o.Id != m.Id && o.Sha256Hash == m.Sha256Hash && !o.IsDeleted));

        if (!string.IsNullOrWhiteSpace(query.AccessLevel) && Enum.TryParse<MediaAccessLevel>(query.AccessLevel, true, out var access))
            q = q.Where(m => m.AccessLevel == access);
        if (!string.IsNullOrWhiteSpace(query.ApprovalStatus) && Enum.TryParse<MediaApprovalStatus>(query.ApprovalStatus, true, out var approval))
            q = q.Where(m => m.ApprovalStatus == approval);
        if (!string.IsNullOrWhiteSpace(query.Source) && Enum.TryParse<MediaSourceType>(query.Source, true, out var source))
            q = q.Where(m => m.Source == source);

        q = query.Sort switch
        {
            "size_asc" => q.OrderBy(m => m.SizeBytes),
            "size_desc" => q.OrderByDescending(m => m.SizeBytes),
            "name" => q.OrderBy(m => m.OriginalFileName),
            "usage" => q.OrderByDescending(m => m.UsageCount),
            _ => q.OrderByDescending(m => m.UploadedAt)
        };

        var total = await q.CountAsync(ct);
        var items = await q.Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);

        var totalSize = await _db.MediaFiles.Where(m => !m.IsDeleted).SumAsync(m => (long?)m.SizeBytes, ct) ?? 0;

        return Ok(new
        {
            items = items.Select(ToListItem).ToList(),
            total,
            page,
            pageSize,
            totalPages = (int)Math.Ceiling(total / (double)pageSize),
            stats = new { totalSizeBytes = totalSize, totalSizeKb = Math.Round(totalSize / 1024.0, 1) }
        });
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = CareRoles)]
    public async Task<IActionResult> Detail(Guid id, CancellationToken ct)
    {
        var entity = await _media.GetByIdAsync(id, includeDeleted: true, ct);
        if (entity == null) return NotFound(new { message = "رسانه یافت نشد." });

        var usages = await _media.GetUsagesAsync(id, ct);
        var signedUrl = entity.AccessLevel == MediaAccessLevel.Private
            ? $"/api/media/signed/{_tokens.CreateToken(entity.Id, 600)}"
            : null;

        return Ok(new
        {
            entity.Id,
            entity.FileName,
            entity.OriginalFileName,
            entity.Extension,
            entity.MimeType,
            entity.SizeBytes,
            sizeKb = Math.Round(entity.SizeBytes / 1024.0, 1),
            entity.Sha256Hash,
            entity.Width,
            entity.Height,
            entity.Title,
            entity.AltText,
            entity.Description,
            accessLevel = entity.AccessLevel.ToString(),
            approvalStatus = entity.ApprovalStatus.ToString(),
            source = entity.Source.ToString(),
            retentionPolicy = entity.RetentionPolicy.ToString(),
            entity.RetentionUntil,
            entity.CategoryId,
            categoryName = entity.Category?.Name,
            entity.UploadedByUserId,
            entity.UploadedByName,
            entity.UploadedAt,
            entity.UpdatedAt,
            entity.Version,
            entity.UsageCount,
            entity.IsClinicalSensitive,
            entity.IsDeleted,
            entity.DeletedAt,
            entity.PublicUrl,
            displayUrl = DisplayUrl(entity),
            thumbnailUrl = ThumbnailUrl(entity),
            signedUrl,
            tags = entity.FileTags.Select(t => new { id = t.MediaTagId, name = t.MediaTag.Name, slug = t.MediaTag.Slug }).ToList(),
            variants = entity.Variants.Select(v => new { type = v.VariantType.ToString(), v.Width, v.Height, v.SizeBytes, url = VariantUrl(entity, v) }).ToList(),
            usages = usages.Select(u => new { u.Id, u.EntityType, u.EntityId, u.FieldName, u.ContextLabel, u.ContextUrl, u.ContextRoute, u.CreatedAt }).ToList()
        });
    }

    // ============================ Upload ============================

    [HttpPost("upload")]
    [Authorize(Roles = CareRoles)]
    [RequestSizeLimit(MediaUploadLimits.MaxSizeBytes)]
    public async Task<IActionResult> Upload(
        IFormFile? file,
        [FromForm] string? policyCode,
        [FromForm] Guid? categoryId,
        [FromForm] string? title,
        [FromForm] string? altText,
        [FromForm] string? description,
        [FromForm] string? tags,
        [FromForm] string? accessLevel,
        [FromForm] string? source,
        [FromForm] bool? isClinicalSensitive,
        CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "فایلی ارسال نشده است." });

        MediaAccessLevel? access = null;
        if (!string.IsNullOrWhiteSpace(accessLevel) && Enum.TryParse<MediaAccessLevel>(accessLevel, true, out var parsedAccess))
            access = parsedAccess;

        MediaSourceType src = MediaSourceType.AdminUpload;
        if (!string.IsNullOrWhiteSpace(source) && Enum.TryParse<MediaSourceType>(source, true, out var parsedSource))
            src = parsedSource;

        try
        {
            var result = await _media.UploadAsync(new MediaUploadCommand
            {
                File = file,
                PolicyCode = policyCode,
                CategoryId = categoryId,
                Title = title,
                AltText = altText,
                Description = description,
                TagNames = tags,
                AccessLevel = access,
                Source = src,
                IsClinicalSensitive = isClinicalSensitive ?? false
            }, Actor, ct);

            return Ok(new
            {
                result.Id,
                result.Duplicate,
                result.FileName,
                result.SizeBytes,
                sizeKb = Math.Round(result.SizeBytes / 1024.0, 1),
                result.Width,
                result.Height,
                result.MimeType,
                result.AccessLevel,
                result.ApprovalStatus,
                result.PublicUrl,
                result.DisplayUrl,
                message = result.Duplicate ? "فایل تکراری بود و از رکورد موجود استفاده شد." : "فایل با موفقیت ذخیره شد."
            });
        }
        catch (MediaValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // ============================ Update ============================

    [HttpPut("{id:guid}")]
    [Authorize(Roles = CareRoles)]
    public async Task<IActionResult> Update(Guid id, [FromBody] MediaUpdateRequest request, CancellationToken ct)
    {
        MediaRetentionPolicy? retention = null;
        if (!string.IsNullOrWhiteSpace(request.RetentionPolicy) &&
            Enum.TryParse<MediaRetentionPolicy>(request.RetentionPolicy, true, out var parsedRetention))
            retention = parsedRetention;

        var updated = await _media.UpdateAsync(id, new MediaUpdateCommand
        {
            Title = request.Title,
            AltText = request.AltText,
            Description = request.Description,
            CategoryId = request.CategoryId,
            ClearCategory = request.ClearCategory,
            TagNames = request.TagNames,
            RetentionPolicy = retention,
            IsClinicalSensitive = request.IsClinicalSensitive
        }, Actor, ct);

        if (updated == null) return NotFound(new { message = "رسانه یافت نشد." });
        return Ok(new { message = "متادیتای رسانه به‌روزرسانی شد." });
    }

    // ============================ Lifecycle ============================

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = AdminRoles)]
    public async Task<IActionResult> Delete(Guid id, [FromQuery] bool archive = false, [FromQuery] string? reason = null, CancellationToken ct = default)
    {
        var (ok, error, usage) = await _media.SoftDeleteAsync(id, archive, Actor, reason, ct);
        if (!ok) return BadRequest(new { message = error, usageCount = usage });
        return Ok(new { message = archive ? "رسانه آرشیو شد." : "رسانه به سبد حذف منتقل شد." });
    }

    [HttpPost("{id:guid}/restore")]
    [Authorize(Roles = AdminRoles)]
    public async Task<IActionResult> Restore(Guid id, CancellationToken ct)
    {
        var ok = await _media.RestoreAsync(id, Actor, ct);
        if (!ok) return NotFound(new { message = "رسانه حذف‌شده یافت نشد." });
        return Ok(new { message = "رسانه بازیابی شد." });
    }

    // حذف کامل و بازگشت‌ناپذیر فقط در اختیار سوپرادمین است.
    [HttpDelete("{id:guid}/permanent")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<IActionResult> PermanentDelete(Guid id, CancellationToken ct)
    {
        var (ok, error, usage) = await _media.HardDeleteAsync(id, Actor, ct);
        if (!ok) return BadRequest(new { message = error, usageCount = usage });
        return Ok(new { message = "رسانه به‌طور کامل حذف شد." });
    }

    [HttpPost("{id:guid}/replace")]
    [Authorize(Roles = CareRoles)]
    [RequestSizeLimit(MediaUploadLimits.MaxSizeBytes)]
    public async Task<IActionResult> Replace(Guid id, IFormFile? file, [FromForm] string? title, [FromForm] string? altText, CancellationToken ct)
    {
        if (file == null || file.Length == 0) return BadRequest(new { message = "فایلی ارسال نشده است." });
        try
        {
            var result = await _media.ReplaceAsync(id, new MediaUploadCommand
            {
                File = file,
                Title = title,
                AltText = altText
            }, Actor, ct);
            return Ok(new { result.Id, result.DisplayUrl, message = "رسانه جایگزین شد." });
        }
        catch (MediaValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // ============================ Dependencies / Usage ============================

    [HttpGet("{id:guid}/dependencies")]
    [Authorize(Roles = CareRoles)]
    public async Task<IActionResult> Dependencies(Guid id, CancellationToken ct)
    {
        var usages = await _media.GetUsagesAsync(id, ct);
        return Ok(new
        {
            canDelete = usages.Count == 0,
            usageCount = usages.Count,
            usages = usages.Select(u => new { u.EntityType, u.EntityId, u.FieldName, u.ContextLabel })
        });
    }

    [HttpPost("usage/link")]
    [Authorize(Roles = CareRoles)]
    public async Task<IActionResult> LinkUsage([FromBody] MediaUsageLinkRequest request, CancellationToken ct)
    {
        await _usage.LinkAsync(request.MediaFileId, request.EntityType, request.EntityId, request.FieldName,
            request.ContextLabel, request.ContextUrl, request.ContextRoute, ct);
        return Ok(new { message = "ارتباط استفاده ثبت شد." });
    }

    [HttpPost("usage/set")]
    [Authorize(Roles = CareRoles)]
    public async Task<IActionResult> SetUsage([FromBody] MediaUsageLinkRequest request, CancellationToken ct)
    {
        await _usage.SetEntityLinkAsync(request.EntityType, request.EntityId, request.FieldName,
            request.MediaFileId == Guid.Empty ? null : request.MediaFileId,
            request.ContextLabel, request.ContextUrl, request.ContextRoute, ct);
        return Ok(new { message = "ارتباط استفاده به‌روزرسانی شد." });
    }

    [HttpPost("usage/unlink")]
    [Authorize(Roles = CareRoles)]
    public async Task<IActionResult> UnlinkUsage([FromBody] MediaUsageLinkRequest request, CancellationToken ct)
    {
        await _usage.UnlinkAsync(request.MediaFileId, request.EntityType, request.EntityId, request.FieldName, ct);
        return Ok(new { message = "ارتباط استفاده حذف شد." });
    }

    // ============================ Signed URLs ============================

    [HttpPost("{id:guid}/signed-url")]
    [Authorize(Roles = CareRoles)]
    public async Task<IActionResult> CreateSignedUrl(Guid id, [FromQuery] int expiresInSeconds = 300, CancellationToken ct = default)
    {
        var exists = await _db.MediaFiles.AnyAsync(m => m.Id == id && !m.IsDeleted, ct);
        if (!exists) return NotFound(new { message = "رسانه یافت نشد." });

        var token = _tokens.CreateToken(id, expiresInSeconds);
        return Ok(new { url = $"/api/media/signed/{token}", expiresInSeconds });
    }

    // ============================ Helpers ============================

    private object ToListItem(MediaFile m) => new
    {
        m.Id,
        m.FileName,
        m.OriginalFileName,
        m.Extension,
        m.MimeType,
        m.SizeBytes,
        sizeKb = Math.Round(m.SizeBytes / 1024.0, 1),
        m.Width,
        m.Height,
        m.Title,
        m.AltText,
        accessLevel = m.AccessLevel.ToString(),
        approvalStatus = m.ApprovalStatus.ToString(),
        source = m.Source.ToString(),
        m.CategoryId,
        categoryName = m.Category?.Name,
        m.UploadedByName,
        m.UploadedAt,
        m.UsageCount,
        m.IsDeleted,
        m.IsClinicalSensitive,
        displayUrl = DisplayUrl(m),
        thumbnailUrl = ThumbnailUrl(m),
        tags = m.FileTags.Select(t => new { id = t.MediaTagId, name = t.MediaTag.Name }).ToList()
    };

    private static string? DisplayUrl(MediaFile m) =>
        m.AccessLevel == MediaAccessLevel.Private ? $"/api/media/file/{m.Id}" : m.PublicUrl;

    private static string? ThumbnailUrl(MediaFile m)
    {
        if (m.AccessLevel == MediaAccessLevel.Private) return $"/api/media/file/{m.Id}?variant=thumb";
        var thumb = m.Variants.FirstOrDefault(v => v.VariantType == MediaVariantType.Thumbnail);
        return thumb?.PublicUrl ?? m.PublicUrl;
    }

    private static string? VariantUrl(MediaFile m, MediaVariant v) =>
        m.AccessLevel == MediaAccessLevel.Private
            ? $"/api/media/file/{m.Id}?variant={v.VariantType.ToString().ToLowerInvariant()}"
            : v.PublicUrl;
}

/// <summary>بدنه به‌روزرسانی متادیتای رسانه.</summary>
public sealed record MediaUpdateRequest(
    string? Title,
    string? AltText,
    string? Description,
    Guid? CategoryId,
    bool ClearCategory,
    string? TagNames,
    string? RetentionPolicy,
    bool? IsClinicalSensitive);

/// <summary>درخواست ثبت/حذف ارتباط استفاده.</summary>
public sealed record MediaUsageLinkRequest(
    Guid MediaFileId,
    string EntityType,
    string EntityId,
    string FieldName,
    string? ContextLabel,
    string? ContextUrl,
    string? ContextRoute);
