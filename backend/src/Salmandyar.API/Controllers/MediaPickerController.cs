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
/// انتخابگر رسانه (MediaPicker): جستجوی سریع برای استفاده مجدد از فایل‌های موجود
/// بدون آپلود دوباره، و آپلود سریع در همان جریان انتخاب.
/// </summary>
[ApiController]
[Route("api/media/picker")]
[Authorize(Roles = PickerRoles)]
public class MediaPickerController : ControllerBase
{
    public const string PickerRoles =
        Roles.SuperAdmin + "," + Roles.Admin + "," + Roles.Manager + "," + Roles.Supervisor + "," +
        Roles.Nurse + "," + Roles.AssistantNurse + "," + Roles.ElderlyCareAssistant + "," + Roles.Physiotherapist + "," +
        Roles.Patient + "," + Roles.Elderly + "," + Roles.PatientFamily;

    private readonly ApplicationDbContext _db;
    private readonly MediaService _media;

    public MediaPickerController(ApplicationDbContext db, MediaService media)
    {
        _db = db;
        _media = media;
    }

    private MediaActor Actor => new(
        User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value,
        User.FindFirst("fullName")?.Value ?? User.Identity?.Name,
        HttpContext.Connection.RemoteIpAddress?.ToString(),
        Request.Headers.UserAgent.ToString());

    /// <summary>جستجوی رسانه‌های موجود برای انتخاب.</summary>
    [HttpGet]
    public async Task<IActionResult> Search(
        [FromQuery] string? search,
        [FromQuery] Guid? categoryId,
        [FromQuery] string? accessLevel,
        [FromQuery] string? extensions,
        [FromQuery] bool imagesOnly = true,
        [FromQuery] string? approvalStatus = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 30,
        CancellationToken ct = default)
    {
        page = page < 1 ? 1 : page;
        pageSize = pageSize is < 1 or > 100 ? 30 : pageSize;

        var q = _db.MediaFiles.AsNoTracking()
            .Include(m => m.Category)
            .Include(m => m.Variants)
            .Where(m => !m.IsDeleted)
            .AsQueryable();

        if (imagesOnly) q = q.Where(m => m.MimeType.StartsWith("image/"));
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(m => m.FileName.Contains(s) || (m.Title != null && m.Title.Contains(s)) ||
                             (m.AltText != null && m.AltText.Contains(s)) || m.OriginalFileName.Contains(s));
        }
        if (categoryId.HasValue) q = q.Where(m => m.CategoryId == categoryId);

        if (!string.IsNullOrWhiteSpace(accessLevel) && Enum.TryParse<MediaAccessLevel>(accessLevel, true, out var access))
            q = q.Where(m => m.AccessLevel == access);
        else
            q = q.Where(m => m.AccessLevel == MediaAccessLevel.Public);

        if (!string.IsNullOrWhiteSpace(approvalStatus) && Enum.TryParse<MediaApprovalStatus>(approvalStatus, true, out var approval))
            q = q.Where(m => m.ApprovalStatus == approval);
        else
            q = q.Where(m => m.ApprovalStatus == MediaApprovalStatus.Approved);

        if (!string.IsNullOrWhiteSpace(extensions))
        {
            var exts = MediaFileTypeValidator.ParseExtensionList(extensions);
            if (exts.Count > 0) q = q.Where(m => exts.Contains(m.Extension));
        }

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(m => m.UploadedAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(m => new
            {
                m.Id,
                m.Title,
                m.AltText,
                m.OriginalFileName,
                m.Extension,
                m.MimeType,
                m.SizeBytes,
                sizeKb = Math.Round(m.SizeBytes / 1024.0, 1),
                m.Width,
                m.Height,
                accessLevel = m.AccessLevel.ToString(),
                approvalStatus = m.ApprovalStatus.ToString(),
                categoryName = m.Category != null ? m.Category.Name : null,
                displayUrl = m.AccessLevel == MediaAccessLevel.Private ? $"/api/media/file/{m.Id}" : m.PublicUrl,
                thumbnailUrl = m.AccessLevel == MediaAccessLevel.Private
                    ? $"/api/media/file/{m.Id}?variant=thumb"
                    : (m.Variants.Where(v => v.VariantType == MediaVariantType.Thumbnail).Select(v => v.PublicUrl).FirstOrDefault() ?? m.PublicUrl)
            })
            .ToListAsync(ct);

        return Ok(new { items, total, page, pageSize, totalPages = (int)Math.Ceiling(total / (double)pageSize) });
    }

    /// <summary>آپلود سریع از داخل انتخابگر و برگرداندن فایل جدید برای انتخاب.</summary>
    [HttpPost("upload")]
    [RequestSizeLimit(MediaUploadLimits.MaxSizeBytes)]
    public async Task<IActionResult> Upload(
        IFormFile? file,
        [FromForm] string? policyCode,
        [FromForm] Guid? categoryId,
        [FromForm] string? title,
        [FromForm] string? altText,
        CancellationToken ct)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "فایلی ارسال نشده است." });

        try
        {
            var result = await _media.UploadAsync(new MediaUploadCommand
            {
                File = file,
                PolicyCode = policyCode,
                CategoryId = categoryId,
                Title = title,
                AltText = altText,
                Source = MediaSourceType.AdminUpload
            }, Actor, ct);

            return Ok(new
            {
                result.Id,
                result.Duplicate,
                result.SizeBytes,
                sizeKb = Math.Round(result.SizeBytes / 1024.0, 1),
                result.Width,
                result.Height,
                result.AccessLevel,
                result.ApprovalStatus,
                result.DisplayUrl,
                message = result.Duplicate ? "فایل تکراری بود و از رکورد موجود استفاده شد." : "فایل با موفقیت آپلود شد."
            });
        }
        catch (MediaValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
