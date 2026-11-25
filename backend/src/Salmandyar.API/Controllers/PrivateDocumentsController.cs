using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Services;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Domain.Constants;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>
/// دریافت امن مدارک محرمانه بیمار و پرسنل.
/// مسیر این Endpointها عیناً همان URLهای قبلی است (<c>/uploads/patient-profiles/...</c> و
/// <c>/uploads/caregiver-profiles/...</c>) تا نیازی به تغییر URLها در دیتابیس نباشد، اما
/// به‌جای سرو استاتیک عمومی، فقط با احراز هویت و کنترل دسترسی ارائه می‌شوند.
/// </summary>
[ApiController]
[Authorize]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class PrivateDocumentsController : ControllerBase
{
    private static readonly string[] StaffRoles =
    [
        Roles.SuperAdmin,
        Roles.Admin,
        Roles.Manager,
        Roles.Supervisor
    ];

    private readonly ApplicationDbContext _db;
    private readonly IWebHostEnvironment _env;
    private readonly ITenantContext _tenant;

    public PrivateDocumentsController(ApplicationDbContext db, IWebHostEnvironment env, ITenantContext tenant)
    {
        _db = db;
        _env = env;
        _tenant = tenant;
    }

    private string CurrentUserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? string.Empty;

    private bool IsStaff => StaffRoles.Any(User.IsInRole) || User.IsInRole(Roles.Nurse);

    [HttpGet("/uploads/patient-profiles/{fileName}")]
    public async Task<IActionResult> GetPatientDocument(string fileName, CancellationToken ct)
    {
        var safeName = PrivateDocumentStorage.SafeFileName(fileName);
        if (safeName == null) return NotFound();

        var fileUrl = $"/uploads/patient-profiles/{safeName}";
        var document = await _db.UploadedDocuments
            .AsNoTracking()
            .Include(x => x.PatientProfile)
            .FirstOrDefaultAsync(x => x.FileUrl == fileUrl, ct);

        if (document == null) return NotFound();

        var ownerUserId = document.PatientProfile?.UserId;
        if (IsStaff)
        {
            if (!await _db.IsUserVisibleAsync(_tenant, ownerUserId, ct)) return Forbid();
        }
        else if (string.IsNullOrWhiteSpace(ownerUserId) || ownerUserId != CurrentUserId)
        {
            return Forbid();
        }

        var path = PrivateDocumentStorage.ResolveExistingFile(
            safeName,
            PrivateDocumentStorage.PatientDocumentsFolder(_env),
            PrivateDocumentStorage.LegacyPatientDocumentsFolder(_env));

        return ServeFile(path);
    }

    [HttpGet("/uploads/caregiver-profiles/{fileName}")]
    public async Task<IActionResult> GetCaregiverDocument(string fileName, CancellationToken ct)
    {
        var safeName = PrivateDocumentStorage.SafeFileName(fileName);
        if (safeName == null) return NotFound();

        var fileUrl = $"/uploads/caregiver-profiles/{safeName}";
        var document = await _db.CaregiverProfileDocuments
            .AsNoTracking()
            .Include(x => x.CaregiverProfile)
            .FirstOrDefaultAsync(
                x => x.FileName == safeName || x.FileUrl == fileUrl,
                ct);

        if (document == null) return NotFound();

        var ownerUserId = document.CaregiverProfile?.UserId;
        if (IsStaff)
        {
            if (!await _db.IsUserVisibleAsync(_tenant, ownerUserId, ct)) return Forbid();
        }
        else if (string.IsNullOrWhiteSpace(ownerUserId) || ownerUserId != CurrentUserId)
        {
            return Forbid();
        }

        var path = PrivateDocumentStorage.ResolveExistingFile(
            safeName,
            PrivateDocumentStorage.CaregiverDocumentsFolder(_env),
            PrivateDocumentStorage.LegacyCaregiverDocumentsFolder(_env));

        return ServeFile(path, document.MimeType);
    }

    private IActionResult ServeFile(string? path, string? declaredContentType = null)
    {
        if (string.IsNullOrWhiteSpace(path) || !System.IO.File.Exists(path))
        {
            return NotFound();
        }

        var contentType = string.IsNullOrWhiteSpace(declaredContentType)
            ? ResolveContentType(path)
            : declaredContentType;

        // مدارک محرمانه هرگز کش عمومی نمی‌شوند و مرورگر نباید نوع محتوا را حدس بزند.
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers["Content-Security-Policy"] = "sandbox; default-src 'none'";
        Response.Headers["Cache-Control"] = "private, no-store";

        return PhysicalFile(
            path,
            contentType,
            enableRangeProcessing: true);
    }

    private static string ResolveContentType(string path) =>
        Path.GetExtension(path).ToLowerInvariant() switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".gif" => "image/gif",
            ".bmp" => "image/bmp",
            ".tif" or ".tiff" => "image/tiff",
            ".pdf" => "application/pdf",
            _ => "application/octet-stream"
        };
}
