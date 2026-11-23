using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Services;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Controllers;

/// <summary>
/// مدیریت وظایف مراقبتی و اجرای آن‌ها (Occurrence): شروع، ثبت نتیجه/شواهد، رد کردن،
/// لغو، تأیید/رد سوپروایزر و تولید تکرارها.
/// </summary>
[Route("api/CareTasks")]
public class CareTasksController : CarePlanControllerBase
{
    private const long MaxEvidenceBytes = 5 * 1024 * 1024;

    private static readonly string[] AllowedEvidenceExtensions =
        [".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf"];

    private readonly ICareTaskService _service;
    private readonly ApplicationDbContext _db;
    private readonly IWebHostEnvironment _env;

    public CareTasksController(ICareTaskService service, ApplicationDbContext db, IWebHostEnvironment env)
    {
        _service = service;
        _db = db;
        _env = env;
    }

    // ---------- تعریف وظیفه ----------

    [HttpGet]
    public async Task<IActionResult> GetTasks([FromQuery] CareTaskListQueryDto query, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetTasksAsync(query, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetTaskById(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetTaskByIdAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost]
    public async Task<IActionResult> CreateTask([FromBody] CreateCareTaskDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return StatusCode(StatusCodes.Status201Created, await _service.CreateTaskAsync(dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateTask(int id, [FromBody] UpdateCareTaskDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.UpdateTaskAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>غیرفعال‌سازی منطقی وظیفه (بدون حذف فیزیکی سوابق اجرا).</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeactivateTask(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        try { await _service.DeactivateTaskAsync(id, Actor, ct); return NoContent(); }
        catch (Exception ex) { return HandleError(ex); }
    }

    // ---------- Occurrenceها ----------

    [HttpGet("occurrences")]
    public async Task<IActionResult> GetOccurrences([FromQuery] CareTaskOccurrenceQueryDto query, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetOccurrencesAsync(query, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("occurrences/{id:long}")]
    public async Task<IActionResult> GetOccurrenceById(long id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetOccurrenceByIdAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost("occurrences/{id:long}/start")]
    public async Task<IActionResult> Start(long id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Execute)) return Forbid();
        try { return Ok(await _service.StartOccurrenceAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost("occurrences/{id:long}/complete")]
    public async Task<IActionResult> Complete(long id, [FromBody] CompleteCareTaskOccurrenceDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Execute)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.CompleteOccurrenceAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost("occurrences/{id:long}/skip")]
    public async Task<IActionResult> Skip(long id, [FromBody] SkipCareTaskOccurrenceDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Execute)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.SkipOccurrenceAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost("occurrences/{id:long}/cancel")]
    public async Task<IActionResult> Cancel(long id, [FromBody] CancelCareTaskOccurrenceDto? dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        try { return Ok(await _service.CancelOccurrenceAsync(id, dto ?? new CancelCareTaskOccurrenceDto(), Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost("occurrences/{id:long}/approve")]
    public async Task<IActionResult> Approve(long id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Approve)) return Forbid();
        try { return Ok(await _service.ApproveOccurrenceAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost("occurrences/{id:long}/reject")]
    public async Task<IActionResult> Reject(long id, [FromBody] RejectCareTaskOccurrenceDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Approve)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.RejectOccurrenceAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>
    /// بارگذاری شواهد (تصویر/فایل) در مسیر خصوصی. خروجی در بدنه <c>complete</c> به‌عنوان
    /// <c>Results[].FilePath</c> استفاده می‌شود.
    /// </summary>
    [HttpPost("occurrences/{id:long}/evidence")]
    [RequestSizeLimit(MaxEvidenceBytes)]
    public async Task<IActionResult> UploadEvidence(long id, [FromForm] IFormFile? file, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Execute)) return Forbid();
        if (file is null || file.Length == 0)
            return BadRequest(new { error = "فایلی برای بارگذاری انتخاب نشده است." });
        if (file.Length > MaxEvidenceBytes)
            return BadRequest(new { error = "حجم فایل شواهد بیشتر از حد مجاز است." });

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(extension) || !AllowedEvidenceExtensions.Contains(extension))
            return BadRequest(new { error = "فرمت فایل شواهد مجاز نیست. فرمت‌های مجاز: JPG، PNG، WEBP، GIF و PDF." });

        // بررسی دسترسی به Occurrence از طریق سرویس (مالکیت/تخصیص/مجوز).
        try { await _service.GetOccurrenceByIdAsync(id, Actor, ct); }
        catch (Exception ex) { return HandleError(ex); }

        var folder = PrivateDocumentStorage.CareTaskEvidenceFolder(_env);
        Directory.CreateDirectory(folder);

        var storedName = $"occ{id}_{Guid.NewGuid():N}{extension}";
        var fullPath = Path.Combine(folder, storedName);

        await using (var stream = System.IO.File.Create(fullPath))
        {
            await file.CopyToAsync(stream, ct);
        }

        return Ok(new
        {
            filePath = storedName,
            fileName = Path.GetFileName(file.FileName),
            mimeType = string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType
        });
    }

    /// <summary>دانلود امن فایل شواهد یک نتیجه با کنترل دسترسی.</summary>
    [HttpGet("results/{resultId:int}/file")]
    public async Task<IActionResult> GetResultFile(int resultId, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();

        var result = await _db.CareTaskResults.AsNoTracking()
            .Where(x => x.Id == resultId)
            .Select(x => new { x.OccurrenceId, x.FilePath, x.MimeType })
            .FirstOrDefaultAsync(ct);

        if (result is null || string.IsNullOrWhiteSpace(result.FilePath)) return NotFound();

        try { await _service.GetOccurrenceByIdAsync(result.OccurrenceId, Actor, ct); }
        catch (Exception ex) { return HandleError(ex); }

        var safeName = PrivateDocumentStorage.SafeFileName(result.FilePath);
        if (safeName is null) return NotFound();

        var path = Path.Combine(PrivateDocumentStorage.CareTaskEvidenceFolder(_env), safeName);
        if (!System.IO.File.Exists(path)) return NotFound();

        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers["Cache-Control"] = "private, no-store";

        return PhysicalFile(
            path,
            string.IsNullOrWhiteSpace(result.MimeType) ? "application/octet-stream" : result.MimeType);
    }

    /// <summary>تولید Occurrenceهای بازه (idempotent).</summary>
    [HttpPost("generate")]
    public async Task<IActionResult> Generate(
        [FromQuery] int planId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        try
        {
            var fromUtc = (from ?? DateTime.UtcNow).Date;
            var toUtc = (to ?? fromUtc.AddDays(7)).Date.AddDays(1);
            var created = await _service.GenerateOccurrencesAsync(planId, fromUtc, toUtc, Actor, ct);
            return Ok(new { created });
        }
        catch (Exception ex) { return HandleError(ex); }
    }
}
