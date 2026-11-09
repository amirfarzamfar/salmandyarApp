using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Services.Media;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Controllers;

/// <summary>
/// سرو امن فایل‌های رسانه. فایل‌های عمومی به‌صورت مستقیم از وب‌روت سرو می‌شوند، اما این Endpoint
/// برای فایل‌های خصوصی (نیازمند احراز هویت) و لینک‌های موقت امضاشده استفاده می‌شود.
/// مسیر فیزیکی فایل هرگز افشا نمی‌شود.
/// </summary>
[ApiController]
[Route("api/media")]
public class MediaFilesController : ControllerBase
{
    private const string ViewerRoles =
        Roles.SuperAdmin + "," + Roles.Admin + "," + Roles.Manager + "," + Roles.Supervisor + "," +
        Roles.Nurse + "," + Roles.AssistantNurse + "," + Roles.ElderlyCareAssistant + "," + Roles.Physiotherapist;

    private readonly ApplicationDbContext _db;
    private readonly MediaStorageService _storage;
    private readonly MediaTokenService _tokens;

    public MediaFilesController(ApplicationDbContext db, MediaStorageService storage, MediaTokenService tokens)
    {
        _db = db;
        _storage = storage;
        _tokens = tokens;
    }

    /// <summary>دریافت فایل عمومی یا خصوصی. فایل خصوصی نیازمند احراز هویت نقش‌های مجاز است.</summary>
    [HttpGet("file/{id:guid}")]
    [AllowAnonymous]
    public async Task<IActionResult> Get(Guid id, [FromQuery] string? variant, CancellationToken ct)
    {
        var entity = await _db.MediaFiles
            .AsNoTracking()
            .Include(m => m.Variants)
            .FirstOrDefaultAsync(m => m.Id == id && !m.IsDeleted, ct);

        if (entity == null) return NotFound();

        if (entity.AccessLevel == MediaAccessLevel.Private && !IsAuthorizedViewer())
            return Unauthorized(new { message = "دسترسی به این فایل نیازمند احراز هویت است." });

        return await ServeAsync(entity, variant, ct);
    }

    /// <summary>دریافت فایل با لینک موقت امضاشده (بدون نیاز به ورود).</summary>
    [HttpGet("signed/{token}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetSigned(string token, [FromQuery] string? variant, CancellationToken ct)
    {
        var id = _tokens.ValidateToken(token);
        if (id == null) return Unauthorized(new { message = "لینک موقت نامعتبر یا منقضی شده است." });

        var entity = await _db.MediaFiles
            .AsNoTracking()
            .Include(m => m.Variants)
            .FirstOrDefaultAsync(m => m.Id == id && !m.IsDeleted, ct);
        if (entity == null) return NotFound();

        return await ServeAsync(entity, variant, ct);
    }

    private bool IsAuthorizedViewer()
    {
        if (User.Identity?.IsAuthenticated != true) return false;
        foreach (var role in ViewerRoles.Split(','))
        {
            if (User.IsInRole(role)) return true;
        }
        return false;
    }

    private async Task<IActionResult> ServeAsync(MediaFile entity, string? variant, CancellationToken ct)
    {
        string storagePath = entity.StoragePath;
        string contentType = entity.MimeType;
        string fileName = entity.FileName;

        if (!string.IsNullOrWhiteSpace(variant) &&
            Enum.TryParse<MediaVariantType>(variant, true, out var variantType))
        {
            var match = entity.Variants.FirstOrDefault(v => v.VariantType == variantType);
            if (match != null)
            {
                storagePath = match.StoragePath;
                contentType = "image/webp";
                fileName = Path.GetFileName(match.StoragePath);
            }
        }

        var bytes = await _storage.ReadAllBytesAsync(entity, storagePath, ct);
        if (bytes == null) return NotFound(new { message = "فایل فیزیکی یافت نشد." });

        if (entity.AccessLevel == MediaAccessLevel.Public)
            Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        else
            Response.Headers.CacheControl = "private, no-store";

        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers["Content-Disposition"] = $"inline; filename=\"{fileName}\"";

        return File(bytes, contentType);
    }
}
