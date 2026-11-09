using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Services.Media;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Controllers;

/// <summary>مدیریت قوانین آپلود و سیاست‌های دسترسی رسانه. سقف حجم هر قانون هرگز از ۸۰۰KB فراتر نمی‌رود.</summary>
[ApiController]
[Route("api/media/policies")]
[Authorize(Roles = Roles.SuperAdmin + "," + Roles.Admin)]
public class MediaPoliciesController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public MediaPoliciesController(ApplicationDbContext db) => _db = db;

    // ============================ Upload Policies ============================

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var policies = await _db.MediaUploadPolicies.AsNoTracking()
            .OrderBy(p => p.Code)
            .Select(p => new
            {
                p.Id,
                p.Code,
                p.Name,
                p.Scope,
                p.AllowedRoles,
                p.AllowedExtensions,
                p.AllowedMimeTypes,
                p.MaxSizeBytes,
                maxSizeKb = p.MaxSizeBytes / 1024,
                p.MinWidth,
                p.MaxWidth,
                p.MinHeight,
                p.MaxHeight,
                p.MaxFilesPerRequest,
                p.AllowMultiple,
                p.RequireApproval,
                p.DefaultCategoryId,
                defaultAccessLevel = p.DefaultAccessLevel.ToString(),
                p.StorageTarget,
                retentionPolicy = p.RetentionPolicy.ToString(),
                p.IsActive,
                p.CreatedAt,
                p.UpdatedAt
            })
            .ToListAsync(ct);

        return Ok(new { items = policies, hardCapKb = MediaUploadLimits.MaxSizeKb });
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] MediaUploadPolicyRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Code)) return BadRequest(new { message = "کد قانون الزامی است." });
        var code = MediaService.Slugify(request.Code);
        if (await _db.MediaUploadPolicies.AnyAsync(p => p.Code == code, ct))
            return BadRequest(new { message = "قانونی با این کد از قبل وجود دارد." });

        var entity = new MediaUploadPolicy { Code = code };
        Apply(entity, request);
        _db.MediaUploadPolicies.Add(entity);
        await _db.SaveChangesAsync(ct);
        return Ok(new { entity.Id, entity.Code, message = "قانون آپلود ایجاد شد." });
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] MediaUploadPolicyRequest request, CancellationToken ct)
    {
        var entity = await _db.MediaUploadPolicies.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (entity == null) return NotFound(new { message = "قانون یافت نشد." });

        Apply(entity, request);
        entity.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return Ok(new { message = "قانون آپلود به‌روزرسانی شد." });
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var entity = await _db.MediaUploadPolicies.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (entity == null) return NotFound(new { message = "قانون یافت نشد." });

        _db.MediaUploadPolicies.Remove(entity);
        await _db.SaveChangesAsync(ct);
        return Ok(new { message = "قانون آپلود حذف شد." });
    }

    // ============================ Access Policies ============================

    [HttpGet("access")]
    public async Task<IActionResult> GetAccessPolicies(CancellationToken ct)
    {
        var policies = await _db.MediaAccessPolicies.AsNoTracking()
            .OrderBy(p => p.RoleName)
            .Select(p => new
            {
                p.Id,
                p.RoleName,
                p.CanView,
                p.CanUpload,
                p.CanEdit,
                p.CanDelete,
                p.CanApprove,
                p.CanManagePolicies,
                p.CanManageCategories,
                p.CanViewLogs,
                p.CanViewStorage,
                scope = p.Scope.ToString(),
                p.IsActive
            })
            .ToListAsync(ct);
        return Ok(policies);
    }

    [HttpPut("access/{id:guid}")]
    public async Task<IActionResult> UpdateAccessPolicy(Guid id, [FromBody] MediaAccessPolicyRequest request, CancellationToken ct)
    {
        var entity = await _db.MediaAccessPolicies.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (entity == null) return NotFound(new { message = "سیاست دسترسی یافت نشد." });

        entity.CanView = request.CanView;
        entity.CanUpload = request.CanUpload;
        entity.CanEdit = request.CanEdit;
        entity.CanDelete = request.CanDelete;
        entity.CanApprove = request.CanApprove;
        entity.CanManagePolicies = request.CanManagePolicies;
        entity.CanManageCategories = request.CanManageCategories;
        entity.CanViewLogs = request.CanViewLogs;
        entity.CanViewStorage = request.CanViewStorage;
        if (!string.IsNullOrWhiteSpace(request.Scope) && Enum.TryParse<MediaAccessScope>(request.Scope, true, out var scope))
            entity.Scope = scope;
        entity.IsActive = request.IsActive;
        entity.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return Ok(new { message = "سیاست دسترسی به‌روزرسانی شد." });
    }

    // ============================ Helpers ============================

    private static void Apply(MediaUploadPolicy entity, MediaUploadPolicyRequest r)
    {
        if (!string.IsNullOrWhiteSpace(r.Name)) entity.Name = r.Name.Trim();
        if (r.Scope != null) entity.Scope = r.Scope;
        if (r.AllowedRoles != null) entity.AllowedRoles = r.AllowedRoles;
        if (r.AllowedExtensions != null) entity.AllowedExtensions = r.AllowedExtensions;
        if (r.AllowedMimeTypes != null) entity.AllowedMimeTypes = r.AllowedMimeTypes;

        if (r.MaxSizeBytes.HasValue)
        {
            // اعمال سقف سخت سراسری ۸۰۰KB — هیچ قانونی نمی‌تواند بالاتر تنظیم شود.
            entity.MaxSizeBytes = Math.Clamp(r.MaxSizeBytes.Value, 1024, MediaUploadLimits.MaxSizeBytes);
        }

        entity.MinWidth = r.MinWidth;
        entity.MaxWidth = r.MaxWidth;
        entity.MinHeight = r.MinHeight;
        entity.MaxHeight = r.MaxHeight;
        if (r.MaxFilesPerRequest.HasValue) entity.MaxFilesPerRequest = Math.Max(1, r.MaxFilesPerRequest.Value);
        if (r.AllowMultiple.HasValue) entity.AllowMultiple = r.AllowMultiple.Value;
        if (r.RequireApproval.HasValue) entity.RequireApproval = r.RequireApproval.Value;
        entity.DefaultCategoryId = r.DefaultCategoryId;
        if (!string.IsNullOrWhiteSpace(r.DefaultAccessLevel) && Enum.TryParse<MediaAccessLevel>(r.DefaultAccessLevel, true, out var access))
            entity.DefaultAccessLevel = access;
        if (r.StorageTarget != null) entity.StorageTarget = r.StorageTarget;
        if (!string.IsNullOrWhiteSpace(r.RetentionPolicy) && Enum.TryParse<MediaRetentionPolicy>(r.RetentionPolicy, true, out var retention))
            entity.RetentionPolicy = retention;
        if (r.IsActive.HasValue) entity.IsActive = r.IsActive.Value;
    }
}

public sealed record MediaUploadPolicyRequest(
    string? Code,
    string? Name,
    string? Scope,
    string? AllowedRoles,
    string? AllowedExtensions,
    string? AllowedMimeTypes,
    long? MaxSizeBytes,
    int? MinWidth,
    int? MaxWidth,
    int? MinHeight,
    int? MaxHeight,
    int? MaxFilesPerRequest,
    bool? AllowMultiple,
    bool? RequireApproval,
    Guid? DefaultCategoryId,
    string? DefaultAccessLevel,
    string? StorageTarget,
    string? RetentionPolicy,
    bool? IsActive);

public sealed record MediaAccessPolicyRequest(
    bool CanView,
    bool CanUpload,
    bool CanEdit,
    bool CanDelete,
    bool CanApprove,
    bool CanManagePolicies,
    bool CanManageCategories,
    bool CanViewLogs,
    bool CanViewStorage,
    string? Scope,
    bool IsActive);
