using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.PatientProfile;
using System.Security.Claims;
using System.IdentityModel.Tokens.Jwt;
using Salmandyar.Domain.Constants;
using Salmandyar.API.Services;

namespace Salmandyar.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PatientProfileController : ControllerBase
{
    private static readonly HashSet<string> AllowedDocumentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "NationalId",
        "Insurance",
        "LabTest",
        "CT_MRI",
        "Prescription"
    };

    private readonly IPatientProfileService _profileService;
    private readonly IWebHostEnvironment _env;

    public PatientProfileController(IPatientProfileService profileService, IWebHostEnvironment env)
    {
        _profileService = profileService;
        _env = env;
    }

    [HttpGet("me")]
    public async Task<ActionResult<PatientProfileDto>> GetMyProfile()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        var profile = await _profileService.GetProfileByUserIdAsync(userId);
        if (profile == null) return NotFound("Profile not found.");

        return Ok(profile);
    }

    [HttpGet("me/status")]
    public async Task<ActionResult<object>> GetMyProfileStatus()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        var profile = await _profileService.GetProfileByUserIdAsync(userId);
        
        return Ok(new 
        { 
            hasProfile = profile != null,
            isCompleted = profile?.IsCompleted ?? false,
            completionPercentage = profile?.CompletionPercentage ?? 0,
            currentStep = profile?.CurrentStep ?? 0
        });
    }

    [HttpPut("me")]
    public async Task<ActionResult<PatientProfileDto>> UpdateMyProfile([FromBody] UpdatePatientProfileDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        var editorName = $"{User.FindFirstValue(JwtRegisteredClaimNames.GivenName)} {User.FindFirstValue(JwtRegisteredClaimNames.FamilyName)}".Trim();
        var updatedProfile = await _profileService.UpdateProfileAsync(userId, dto, userId, editorName);
        return Ok(updatedProfile);
    }

    [HttpPost("me/documents")]
    [RequestFormLimits(MultipartBodyLengthLimit = PatientProfileDocumentStorage.MaxProfileDocumentRequestBytes)]
    [RequestSizeLimit(PatientProfileDocumentStorage.MaxProfileDocumentRequestBytes)]
    public async Task<ActionResult<UploadedDocumentDto>> UploadMyDocument([FromForm] string? documentType, [FromForm] IFormFile? file)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        return await UploadDocumentForUserAsync(userId, documentType, file);
    }

    [HttpPost("me/profile-image")]
    [RequestFormLimits(MultipartBodyLengthLimit = PatientProfileDocumentStorage.MaxProfileDocumentImageBytes + PatientProfileDocumentStorage.UploadOverheadBytes)]
    [RequestSizeLimit(PatientProfileDocumentStorage.MaxProfileDocumentImageBytes + PatientProfileDocumentStorage.UploadOverheadBytes)]
    public async Task<ActionResult<PatientProfileDto>> UploadMyProfileImage([FromForm] IFormFile? file)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        if (file == null || file.Length == 0)
            return BadRequest(new { error = "فایلی برای بارگذاری انتخاب نشده است." });

        if (file.Length > PatientProfileDocumentStorage.MaxProfileDocumentImageBytes)
            return BadRequest(new { error = "حجم فایل انتخاب‌شده بیشتر از ۹۰۰ کیلوبایت است. لطفاً تصویر کم‌حجم‌تری انتخاب کنید." });

        var extension = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(extension) || !PatientProfileDocumentStorage.AllowedProfileDocumentExtensions.Contains(extension))
            return BadRequest(new { error = "فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، PNG یا WEBP انتخاب کنید." });

        if (!string.IsNullOrWhiteSpace(file.ContentType) && !PatientProfileDocumentStorage.AllowedProfileDocumentMimeTypes.Contains(file.ContentType))
            return BadRequest(new { error = "فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، PNG یا WEBP انتخاب کنید." });

        // عکس پروفایل در پوشه عمومی wwwroot ذخیره می‌شود تا بتوان آن را مستقیماً نمایش داد.
        var uploadsFolder = Path.Combine(_env.WebRootPath, "uploads", "patient-profile-images");
        Directory.CreateDirectory(uploadsFolder);

        var safeUserId = PatientProfileDocumentStorage.SanitizeSegment(userId);
        var storedFileName = $"{safeUserId}_{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var storedFilePath = Path.Combine(uploadsFolder, storedFileName);

        try
        {
            await using (var outputStream = new FileStream(storedFilePath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            await using (var inputStream = file.OpenReadStream())
            {
                await inputStream.CopyToAsync(outputStream, HttpContext.RequestAborted);
            }
        }
        catch
        {
            if (System.IO.File.Exists(storedFilePath))
            {
                System.IO.File.Delete(storedFilePath);
            }
            throw;
        }

        var fileUrl = $"/uploads/patient-profile-images/{storedFileName}";

        // حذف عکس پروفایل قبلی (در صورت وجود) برای جلوگیری از تجمع فایل‌های بی‌استفاده
        var existingProfile = await _profileService.GetProfileByUserIdAsync(userId);
        if (!string.IsNullOrWhiteSpace(existingProfile?.ProfileImageUrl))
        {
            var oldFileName = Path.GetFileName(existingProfile.ProfileImageUrl);
            if (!string.IsNullOrWhiteSpace(oldFileName))
            {
                var oldFilePath = Path.Combine(uploadsFolder, oldFileName);
                if (System.IO.File.Exists(oldFilePath))
                {
                    try { System.IO.File.Delete(oldFilePath); } catch { /* ignore */ }
                }
            }
        }

        var updatedProfile = await _profileService.UpdateProfileAsync(userId, new UpdatePatientProfileDto
        {
            ProfileImageUrl = fileUrl
        }, userId, $"{User.FindFirstValue(JwtRegisteredClaimNames.GivenName)} {User.FindFirstValue(JwtRegisteredClaimNames.FamilyName)}".Trim());

        return Ok(updatedProfile);
    }

    [HttpPost("me/complete")]
    public async Task<ActionResult<PatientProfileDto>> CompleteMyProfile()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        try
        {
            var profile = await _profileService.CompleteProfileAsync(userId);
            return Ok(profile);
        }
        catch (System.Exception ex)
        {
            return BadRequest(ex.Message);
        }
    }

    // Admin Endpoints
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    [HttpGet("user/{userId}")]
    public async Task<ActionResult<PatientProfileDto>> GetUserProfile(string userId)
    {
        var profile = await _profileService.GetProfileByUserIdAsync(userId);
        if (profile == null) return NotFound("Profile not found.");

        return Ok(profile);
    }

    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    [HttpPut("user/{userId}")]
    public async Task<ActionResult<PatientProfileDto>> UpdateUserProfile(string userId, [FromBody] UpdatePatientProfileDto dto)
    {
        var editorUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var editorName = $"{User.FindFirstValue(JwtRegisteredClaimNames.GivenName)} {User.FindFirstValue(JwtRegisteredClaimNames.FamilyName)}".Trim();
        if (string.IsNullOrWhiteSpace(editorName))
        {
            editorName = "Admin";
        }

        var updatedProfile = await _profileService.UpdateProfileAsync(userId, dto, editorUserId, editorName);
        return Ok(updatedProfile);
    }

    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    [HttpPost("user/{userId}/documents")]
    [RequestFormLimits(MultipartBodyLengthLimit = PatientProfileDocumentStorage.MaxProfileDocumentRequestBytes)]
    [RequestSizeLimit(PatientProfileDocumentStorage.MaxProfileDocumentRequestBytes)]
    public async Task<ActionResult<UploadedDocumentDto>> UploadUserDocument(string userId, [FromForm] string? documentType, [FromForm] IFormFile? file)
    {
        return await UploadDocumentForUserAsync(userId, documentType, file);
    }

    private async Task<ActionResult<UploadedDocumentDto>> UploadDocumentForUserAsync(string userId, string? documentType, IFormFile? file)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { error = "فایلی برای بارگذاری انتخاب نشده است." });

        if (string.IsNullOrWhiteSpace(documentType) || !AllowedDocumentTypes.Contains(documentType))
            return BadRequest(new { error = "نوع مدرک معتبر نیست." });

        if (file.Length > PatientProfileDocumentStorage.MaxProfileDocumentImageBytes)
            return BadRequest(new { error = "حجم فایل انتخاب‌شده بیشتر از ۹۰۰ کیلوبایت است. لطفاً تصویر کم‌حجم‌تری انتخاب کنید." });

        var extension = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(extension) || !PatientProfileDocumentStorage.AllowedProfileDocumentExtensions.Contains(extension))
            return BadRequest(new { error = "فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، PNG یا WEBP انتخاب کنید." });

        if (!string.IsNullOrWhiteSpace(file.ContentType) && !PatientProfileDocumentStorage.AllowedProfileDocumentMimeTypes.Contains(file.ContentType))
            return BadRequest(new { error = "فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، PNG یا WEBP انتخاب کنید." });

        // مدارک بیمار محرمانه هستند و در پوشه خصوصی (خارج از wwwroot) ذخیره می‌شوند.
        // URL عمومی قبلی حفظ می‌شود اما از طریق Endpoint احراز هویت‌شده سرو می‌گردد.
        var uploadsFolder = PrivateDocumentStorage.PatientDocumentsFolder(_env);
        var safeUserId = PatientProfileDocumentStorage.SanitizeSegment(userId);
        var safeDocumentType = PatientProfileDocumentStorage.SanitizeSegment(documentType);

        StoredPatientDocument storedFile;
        try
        {
            await using var fileStream = file.OpenReadStream();
            storedFile = await PatientProfileDocumentStorage.SaveProfileDocumentOriginalAsync(
                fileStream,
                file.FileName,
                file.ContentType,
                uploadsFolder,
                file.Length,
                HttpContext.RequestAborted);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { error = ex.Message });
        }

        var fileUrl = $"/uploads/patient-profiles/{storedFile.FileName}";
        PatientProfileDto updatedProfile;
        try
        {
            updatedProfile = await _profileService.UpdateProfileAsync(userId, new UpdatePatientProfileDto
            {
                Documents = new List<UploadedDocumentDto>
                {
                    new UploadedDocumentDto
                    {
                        DocumentType = documentType,
                        FileUrl = fileUrl
                    }
                }
            });
        }
        catch
        {
            if (System.IO.File.Exists(storedFile.FilePath))
            {
                System.IO.File.Delete(storedFile.FilePath);
            }

            throw;
        }

        DeletePreviousDocumentFiles(uploadsFolder, $"{safeUserId}_{safeDocumentType}_", storedFile.FileName);

        var uploadedDocument = updatedProfile.Documents.LastOrDefault(d =>
            string.Equals(d.FileUrl, fileUrl, StringComparison.OrdinalIgnoreCase));

        return Ok(uploadedDocument ?? new UploadedDocumentDto
        {
            DocumentType = documentType,
            FileUrl = fileUrl,
            UploadDate = DateTime.UtcNow
        });
    }

    private static void DeletePreviousDocumentFiles(string uploadsFolder, string fileNamePrefix, string currentFileName)
    {
        if (!Directory.Exists(uploadsFolder))
        {
            return;
        }

        foreach (var filePath in Directory.EnumerateFiles(uploadsFolder, $"{fileNamePrefix}*"))
        {
            if (string.Equals(Path.GetFileName(filePath), currentFileName, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            System.IO.File.Delete(filePath);
        }
    }
}
