using System.Security.Claims;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.API.Services;
using Salmandyar.Application.DTOs.Academy;
using Salmandyar.Application.DTOs.Assessments;
using Salmandyar.Application.Services.Academy;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Controllers;

[ApiController]
[Route("api/academy")]
[Authorize]
public class AcademyController : ControllerBase
{
    private readonly IAcademyService _academyService;
    private readonly IAcademyProgressService _progressService;
    private readonly IAcademyReportService _reportService;
    private readonly IWebHostEnvironment _env;
    private readonly IValidator<CreateTrainingDto> _createTrainingValidator;
    private readonly IValidator<UpdateTrainingDto> _updateTrainingValidator;

    public AcademyController(
        IAcademyService academyService,
        IAcademyProgressService progressService,
        IAcademyReportService reportService,
        IWebHostEnvironment env,
        IValidator<CreateTrainingDto> createTrainingValidator,
        IValidator<UpdateTrainingDto> updateTrainingValidator)
    {
        _academyService = academyService;
        _progressService = progressService;
        _reportService = reportService;
        _env = env;
        _createTrainingValidator = createTrainingValidator;
        _updateTrainingValidator = updateTrainingValidator;
    }

    private string GetCurrentUserId() =>
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? string.Empty;

    private List<string> GetCurrentUserRoles()
    {
        var roles = User.FindAll(ClaimTypes.Role).Select(r => r.Value).Distinct().ToList();
        return roles;
    }

    private static bool IsAllowedFormat(string fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName)) return false;
        var ext = Path.GetExtension(fileName).TrimStart('.').ToLowerInvariant();
        return new[] { "jpg", "jpeg", "png", "webp" }.Contains(ext);
    }

    #region Categories

    [HttpGet("categories")]
    [Authorize]
    public async Task<IActionResult> GetCategories([FromQuery] bool includeInactive = false, CancellationToken ct = default)
    {
        var isAdmin = User.IsInRole(Roles.SuperAdmin) || User.IsInRole(Roles.Admin) ||
                      User.IsInRole(Roles.Manager) || User.IsInRole(Roles.Supervisor);
        var list = await _academyService.GetAllCategoriesAsync(onlyActive: !includeInactive || !isAdmin, ct: ct);
        return Ok(list);
    }

    [HttpGet("categories/{id:int}")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> GetCategory(int id, CancellationToken ct = default)
    {
        try { return Ok(await _academyService.GetCategoryByIdAsync(id, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpPost("categories")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> CreateCategory([FromBody] CreateTrainingCategoryDto dto, CancellationToken ct = default)
    {
        var result = await _academyService.CreateCategoryAsync(dto, ct);
        return CreatedAtAction(nameof(GetCategory), new { id = result.Id }, result);
    }

    [HttpPut("categories/{id:int}")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> UpdateCategory(int id, [FromBody] UpdateTrainingCategoryDto dto, CancellationToken ct = default)
    {
        try { return Ok(await _academyService.UpdateCategoryAsync(id, dto, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpDelete("categories/{id:int}")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> DeleteCategory(int id, CancellationToken ct = default)
    {
        try
        {
            await _academyService.DeleteCategoryAsync(id, ct);
            return Ok(new { message = "دسته‌بندی با موفقیت حذف شد" });
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    #endregion

    #region Trainings (Admin)

    [HttpGet("trainings/admin")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> GetAdminTrainings(
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] int? categoryId = null,
        [FromQuery] TrainingStatus? status = null,
        [FromQuery] bool? isMandatory = null,
        [FromQuery] string? allowedRole = null,
        CancellationToken ct = default)
    {
        var page = await _academyService.GetAdminTrainingsPagedAsync(pageNumber, pageSize, search, categoryId, status, isMandatory, allowedRole, ct);
        return Ok(page);
    }

    [HttpGet("trainings/admin/{id:int}")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> GetAdminTrainingDetail(int id, CancellationToken ct = default)
    {
        var t = await _academyService.GetTrainingByIdForAdminAsync(id, ct);
        if (t == null) return NotFound(new { message = "آموزش یافت نشد" });
        return Ok(t);
    }

    [HttpPost("trainings")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> CreateTraining([FromBody] CreateTrainingDto dto, CancellationToken ct = default)
    {
        var validation = await _createTrainingValidator.ValidateAsync(dto, ct);
        if (!validation.IsValid)
            return BadRequest(new { message = "اطلاعات ارسال شده معتبر نیست", errors = validation.ToDictionary() });

        var userId = GetCurrentUserId();
        var created = await _academyService.CreateTrainingAsync(dto, userId, ct);
        return CreatedAtAction(nameof(GetAdminTrainingDetail), new { id = created.Id }, created);
    }

    [HttpPut("trainings/{id:int}")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> UpdateTraining(int id, [FromBody] UpdateTrainingDto dto, CancellationToken ct = default)
    {
        var validation = await _updateTrainingValidator.ValidateAsync(dto, ct);
        if (!validation.IsValid)
            return BadRequest(new { message = "اطلاعات ارسال شده معتبر نیست", errors = validation.ToDictionary() });

        try { return Ok(await _academyService.UpdateTrainingAsync(id, dto, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpPatch("trainings/{id:int}/status")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> ChangeTrainingStatus(int id, [FromBody] ChangeTrainingStatusDto dto, CancellationToken ct = default)
    {
        try
        {
            await _academyService.ChangeTrainingStatusAsync(id, dto.Status, ct);
            return Ok(new { message = "وضعیت آموزش با موفقیت تغییر کرد" });
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpPost("trainings/cover-upload")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    [RequestSizeLimit(900 * 1024)]
    public async Task<IActionResult> UploadCover(IFormFile? file, CancellationToken ct = default)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "فایل تصویر کاور ارسال نشده است" });

        if (!IsAllowedFormat(file.FileName))
            return BadRequest(new { message = "فرمت فایل مجاز نیست. فرمت‌های مجاز: JPG, JPEG, PNG, WEBP" });

        if (file.Length > 900 * 1024)
            return BadRequest(new { message = "حجم فایل تصویر نباید بیشتر از ۹۰۰ کیلوبایت باشد" });

        try
        {
            // کاور آکادمی از همان خط لوله بهینه‌سازی تصاویر محتوا استفاده می‌کند (خروجی WebP)
            // و مسیر عمومی قبلی /uploads/academy/covers را حفظ می‌کند.
            var stored = await ContentImageStorage.SaveAcademyCoverAsync(file, _env, ct);

            var baseUrl = $"{Request.Scheme}://{Request.Host}{Request.PathBase}";
            var fullUrl = baseUrl + stored.RelativeUrl;

            return Ok(new
            {
                url = stored.RelativeUrl,
                fullUrl,
                fileName = stored.FileName,
                sizeBytes = stored.SizeBytes,
                sizeKB = Math.Round(stored.SizeBytes / 1024.0, 1)
            });
        }
        catch (SixLabors.ImageSharp.UnknownImageFormatException)
        {
            return BadRequest(new { message = "فایل تصویر معتبر نیست" });
        }
        catch (SixLabors.ImageSharp.InvalidImageContentException)
        {
            return BadRequest(new { message = "فایل تصویر آسیب دیده است" });
        }
        catch (Exception ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError,
                new { message = "خطا در ذخیره تصویر کاور: " + ex.Message });
        }
    }

    #endregion

    #region Trainings (User)

    [HttpGet("trainings/my")]
    [Authorize(Roles = Roles.AcademyCaregiverRoles)]
    public async Task<IActionResult> GetMyTrainings(
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] int? categoryId = null,
        [FromQuery] TrainingProgressStatus? progressStatus = null,
        CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        var roles = GetCurrentUserRoles();
        var page = await _academyService.GetUserAllowedTrainingsPagedAsync(userId, roles, pageNumber, pageSize, search, categoryId, progressStatus, ct);
        return Ok(page);
    }

    [HttpGet("trainings/my/progress-dashboard")]
    [Authorize(Roles = Roles.AcademyCaregiverRoles)]
    public async Task<IActionResult> GetMyProgressDashboard(CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        var summary = await _progressService.GetUserProgressDashboardAsync(userId, ct);
        return Ok(summary);
    }

    [HttpGet("trainings/my/{id:int}")]
    [Authorize(Roles = Roles.AcademyCaregiverRoles)]
    public async Task<IActionResult> GetMyTrainingDetail(int id, CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        var roles = GetCurrentUserRoles();
        var detail = await _academyService.GetTrainingByIdForUserAsync(id, userId, roles, ct);
        if (detail == null)
            return NotFound(new { message = "آموزش یافت نشد یا مجاز به مشاهده آن نیستید" });
        return Ok(detail);
    }

    [HttpPost("trainings/my/{id:int}/start")]
    [Authorize(Roles = Roles.AcademyCaregiverRoles)]
    public async Task<IActionResult> StartTraining(int id, CancellationToken ct = default)
    {
        try
        {
            var userId = GetCurrentUserId();
            await _progressService.StartProgressAsync(userId, id, ct);
            return Ok(new { message = "آموزش با موفقیت شروع شد" });
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("trainings/my/{id:int}/progress")]
    [Authorize(Roles = Roles.AcademyCaregiverRoles)]
    public async Task<IActionResult> UpdateProgress(int id, [FromBody] UpdateProgressDto dto, CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        await _progressService.UpdateProgressAsync(userId, id, dto, ct);
        return Ok(new { message = "پیشرفت با موفقیت ثبت شد" });
    }

    [HttpPost("trainings/my/{id:int}/complete-study")]
    [Authorize(Roles = Roles.AcademyCaregiverRoles)]
    public async Task<IActionResult> CompleteStudy(int id, CancellationToken ct = default)
    {
        try
        {
            var userId = GetCurrentUserId();
            var result = await _progressService.CompleteStudyAsync(userId, id, ct);
            return Ok(result);
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpGet("trainings/my/{id:int}/exam-eligibility")]
    [Authorize(Roles = Roles.AcademyCaregiverRoles)]
    public async Task<IActionResult> GetExamEligibility(int id, CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        var eligibility = await _progressService.GetExamEligibilityAsync(userId, id, ct);
        return Ok(eligibility);
    }

    [HttpPost("trainings/my/{id:int}/exam-result")]
    [Authorize(Roles = Roles.AcademyCaregiverRoles)]
    public async Task<IActionResult> SaveExamResult(int id, [FromBody] SaveExamResultDto dto, CancellationToken ct = default)
    {
        try
        {
            var userId = GetCurrentUserId();
            var attempt = await _progressService.SaveExamResultAsync(userId, id, dto, ct);
            return Ok(attempt);
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("trainings/my/{id:int}/submit-exam")]
    [Authorize(Roles = Roles.AcademyCaregiverRoles)]
    public async Task<IActionResult> SubmitExamForTraining(
        int id,
        [FromBody] SubmitAssessmentDto dto,
        CancellationToken ct = default)
    {
        try
        {
            var userId = GetCurrentUserId();
            var result = await _progressService.SubmitExamForTrainingAsync(userId, id, dto, ct);
            return Ok(result);
        }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    #endregion

    #region Reports (Admin)

    [HttpGet("reports/dashboard")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> GetDashboardStats(CancellationToken ct = default)
    {
        var stats = await _reportService.GetDashboardStatsAsync(ct);
        return Ok(stats);
    }

    [HttpGet("reports/trainings")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> GetTrainingStats(
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] int? categoryId = null,
        [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        var page = await _reportService.GetTrainingStatsPagedAsync(pageNumber, pageSize, categoryId, search, ct);
        return Ok(page);
    }

    [HttpGet("reports/progress")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> GetAdminProgress(
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] int? trainingId = null,
        [FromQuery] int? categoryId = null,
        [FromQuery] string? role = null,
        [FromQuery] string? userId = null,
        CancellationToken ct = default)
    {
        var page = await _reportService.GetAdminProgressPagedAsync(pageNumber, pageSize, trainingId, categoryId, role, userId, ct);
        return Ok(page);
    }

    [HttpGet("reports/trainings/{trainingId:int}/progress")]
    [Authorize(Roles = Roles.AcademyManagementRoles)]
    public async Task<IActionResult> GetTrainingProgressDetail(int trainingId, CancellationToken ct = default)
    {
        var rows = await _reportService.GetTrainingProgressDetailAsync(trainingId, ct);
        return Ok(rows);
    }

    #endregion
}
