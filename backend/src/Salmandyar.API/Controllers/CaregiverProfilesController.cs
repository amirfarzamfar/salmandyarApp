using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.API.Services;
using Salmandyar.Application.DTOs.CaregiverProfiles;
using Salmandyar.Application.Services.CaregiverProfiles;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CaregiverProfilesController : ControllerBase
{
    private static readonly HashSet<string> AllowedDocumentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "NationalCardFront",
        "NationalCardBack",
        "BirthCertificate",
        "ProfilePhoto",
        "EducationDegree",
        "Resume",
        "WorkHistory",
        "CPR",
        "HealthCertificate",
        "NoCriminalRecord",
        "NoAddiction",
        "Insurance",
        "ReferralLetter",
        "DigitalSignature"
    };

    private readonly ICaregiverProfileService _caregiverProfileService;
    private readonly IWebHostEnvironment _env;

    public CaregiverProfilesController(ICaregiverProfileService caregiverProfileService, IWebHostEnvironment env)
    {
        _caregiverProfileService = caregiverProfileService;
        _env = env;
    }

    [HttpGet("me")]
    [Authorize(Roles = Roles.CaregiverPanelRoles)]
    public async Task<ActionResult<CaregiverProfileDto>> GetMyProfile()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null)
        {
            return Unauthorized();
        }

        var profile = await _caregiverProfileService.GetProfileByUserIdAsync(userId);
        if (profile == null)
        {
            return NotFound("پروفایل استخدامی یافت نشد.");
        }

        return Ok(profile);
    }

    [HttpGet("me/status")]
    [Authorize(Roles = Roles.CaregiverPanelRoles)]
    public async Task<ActionResult<CaregiverProfileStatusDto>> GetMyProfileStatus()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null)
        {
            return Unauthorized();
        }

        return Ok(await _caregiverProfileService.GetProfileStatusAsync(userId));
    }

    [HttpGet("me/dashboard")]
    [Authorize(Roles = Roles.CaregiverPanelRoles)]
    public async Task<ActionResult<CaregiverDashboardDto>> GetMyDashboard()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null)
        {
            return Unauthorized();
        }

        return Ok(await _caregiverProfileService.GetDashboardAsync(userId));
    }

    [HttpPut("me")]
    [Authorize(Roles = Roles.CaregiverPanelRoles)]
    public async Task<ActionResult<CaregiverProfileDto>> UpdateMyProfile([FromBody] UpdateCaregiverProfileDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null)
        {
            return Unauthorized();
        }

        var editorName = GetActorName();
        var updated = await _caregiverProfileService.UpdateProfileAsync(userId, dto, userId, editorName, false);
        return Ok(updated);
    }

    [HttpPost("me/complete")]
    [Authorize(Roles = Roles.CaregiverPanelRoles)]
    public async Task<ActionResult<CaregiverProfileDto>> CompleteMyProfile()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null)
        {
            return Unauthorized();
        }

        try
        {
            return Ok(await _caregiverProfileService.CompleteProfileAsync(userId, userId, GetActorName(), false));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("me/documents")]
    [Authorize(Roles = Roles.CaregiverPanelRoles)]
    [RequestFormLimits(MultipartBodyLengthLimit = PatientProfileDocumentStorage.MaxProfileDocumentRequestBytes)]
    [RequestSizeLimit(PatientProfileDocumentStorage.MaxProfileDocumentRequestBytes)]
    public async Task<ActionResult<CaregiverProfileDocumentDto>> UploadMyDocument([FromForm] string? documentType, [FromForm] IFormFile? file)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null)
        {
            return Unauthorized();
        }

        return await UploadDocumentForUserAsync(userId, documentType, file, false);
    }

    [HttpGet("user/{userId}")]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    public async Task<ActionResult<CaregiverProfileDto>> GetUserProfile(string userId)
    {
        var profile = await _caregiverProfileService.GetProfileByUserIdAsync(userId);
        if (profile == null)
        {
            return NotFound("پروفایل استخدامی یافت نشد.");
        }

        return Ok(profile);
    }

    [HttpGet("user/{userId}/status")]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    public async Task<ActionResult<CaregiverProfileStatusDto>> GetUserProfileStatus(string userId)
    {
        return Ok(await _caregiverProfileService.GetProfileStatusAsync(userId));
    }

    [HttpPut("user/{userId}")]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    public async Task<ActionResult<CaregiverProfileDto>> UpdateUserProfile(string userId, [FromBody] UpdateCaregiverProfileDto dto)
    {
        var updated = await _caregiverProfileService.UpdateProfileAsync(userId, dto, User.FindFirstValue(ClaimTypes.NameIdentifier), GetActorName(), true);
        return Ok(updated);
    }

    [HttpPost("user/{userId}/complete")]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    public async Task<ActionResult<CaregiverProfileDto>> ForceCompleteUserProfile(string userId)
    {
        return Ok(await _caregiverProfileService.CompleteProfileAsync(userId, User.FindFirstValue(ClaimTypes.NameIdentifier), GetActorName(), true));
    }

    [HttpPost("user/{userId}/documents")]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    [RequestFormLimits(MultipartBodyLengthLimit = PatientProfileDocumentStorage.MaxProfileDocumentRequestBytes)]
    [RequestSizeLimit(PatientProfileDocumentStorage.MaxProfileDocumentRequestBytes)]
    public async Task<ActionResult<CaregiverProfileDocumentDto>> UploadUserDocument(string userId, [FromForm] string? documentType, [FromForm] IFormFile? file)
    {
        return await UploadDocumentForUserAsync(userId, documentType, file, true);
    }

    [HttpPatch("user/{userId}/documents/{documentId}/status")]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    public async Task<ActionResult<CaregiverProfileDocumentDto>> UpdateDocumentStatus(string userId, int documentId, [FromBody] UpdateCaregiverDocumentStatusDto dto)
    {
        try
        {
            var document = await _caregiverProfileService.UpdateDocumentStatusAsync(
                userId,
                documentId,
                dto,
                User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty,
                GetActorName());
            return Ok(document);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("user/{userId}/reopen")]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
    public async Task<ActionResult<CaregiverProfileDto>> ReopenUserProfile(string userId, [FromBody] ReopenCaregiverProfileDto dto)
    {
        try
        {
            var profile = await _caregiverProfileService.ReopenProfileForEditAsync(
                userId,
                dto?.Reason ?? string.Empty,
                User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty,
                GetActorName());
            return Ok(profile);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    private async Task<ActionResult<CaregiverProfileDocumentDto>> UploadDocumentForUserAsync(string userId, string? documentType, IFormFile? file, bool isAdmin)
    {
        if (file == null || file.Length == 0)
        {
            return BadRequest(new { error = "فایلی برای بارگذاری انتخاب نشده است." });
        }

        if (string.IsNullOrWhiteSpace(documentType) || !AllowedDocumentTypes.Contains(documentType))
        {
            return BadRequest(new { error = "نوع مدرک معتبر نیست." });
        }

        if (file.Length > PatientProfileDocumentStorage.MaxProfileDocumentImageBytes)
        {
            return BadRequest(new { error = "حجم فایل انتخاب‌شده بیشتر از ۹۰۰ کیلوبایت است. لطفاً تصویر کم‌حجم‌تری انتخاب کنید." });
        }

        var extension = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(extension) || !PatientProfileDocumentStorage.AllowedProfileDocumentExtensions.Contains(extension))
        {
            return BadRequest(new { error = "فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، PNG یا WEBP انتخاب کنید." });
        }

        if (!string.IsNullOrWhiteSpace(file.ContentType) && !PatientProfileDocumentStorage.AllowedProfileDocumentMimeTypes.Contains(file.ContentType))
        {
            return BadRequest(new { error = "فرمت فایل مجاز نیست. لطفاً تصویر را با فرمت JPG، PNG یا WEBP انتخاب کنید." });
        }

        // مدارک پرسنل محرمانه هستند و در پوشه خصوصی (خارج از wwwroot) ذخیره می‌شوند.
        // URL عمومی قبلی حفظ می‌شود اما از طریق Endpoint احراز هویت‌شده سرو می‌گردد.
        var uploadsFolder = PrivateDocumentStorage.CaregiverDocumentsFolder(_env);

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

        var fileUrl = $"/uploads/caregiver-profiles/{storedFile.FileName}";
        try
        {
            var document = await _caregiverProfileService.UploadDocumentAsync(
                userId,
                documentType,
                fileUrl,
                storedFile.FileName,
                file.ContentType,
                User.FindFirstValue(ClaimTypes.NameIdentifier),
                GetActorName(),
                isAdmin);
            return Ok(document);
        }
        catch
        {
            if (System.IO.File.Exists(storedFile.FilePath))
            {
                System.IO.File.Delete(storedFile.FilePath);
            }

            throw;
        }
    }

    private string GetActorName()
    {
        var fullName = $"{User.FindFirstValue(JwtRegisteredClaimNames.GivenName)} {User.FindFirstValue(JwtRegisteredClaimNames.FamilyName)}".Trim();
        return string.IsNullOrWhiteSpace(fullName) ? "کاربر سیستم" : fullName;
    }
}
