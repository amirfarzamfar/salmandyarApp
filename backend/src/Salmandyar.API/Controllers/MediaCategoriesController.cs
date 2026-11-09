using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Services.Media;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Controllers;

/// <summary>مدیریت درخت دسته‌بندی رسانه.</summary>
[ApiController]
[Route("api/media/categories")]
[Authorize(Roles = Roles.SuperAdmin + "," + Roles.Admin + "," + Roles.Manager + "," + Roles.Supervisor)]
public class MediaCategoriesController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public MediaCategoriesController(ApplicationDbContext db) => _db = db;

    [HttpGet]
    [Authorize(Roles = Roles.SuperAdmin + "," + Roles.Admin + "," + Roles.Manager + "," + Roles.Supervisor + "," + Roles.Nurse + "," + Roles.AssistantNurse + "," + Roles.ElderlyCareAssistant + "," + Roles.Physiotherapist)]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var categories = await _db.MediaCategories.AsNoTracking()
            .OrderBy(c => c.SortOrder).ThenBy(c => c.Name)
            .Select(c => new
            {
                c.Id,
                c.Name,
                c.Slug,
                c.ParentId,
                c.SortOrder,
                c.Description,
                c.Icon,
                defaultAccessLevel = c.DefaultAccessLevel.ToString(),
                c.IsSystem,
                c.IsActive,
                c.CreatedAt,
                c.UpdatedAt,
                fileCount = _db.MediaFiles.Count(m => m.CategoryId == c.Id && !m.IsDeleted),
                childrenCount = _db.MediaCategories.Count(x => x.ParentId == c.Id)
            })
            .ToListAsync(ct);

        return Ok(categories);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] MediaCategoryRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return BadRequest(new { message = "نام دسته‌بندی الزامی است." });

        var slug = string.IsNullOrWhiteSpace(request.Slug) ? MediaService.Slugify(request.Name) : MediaService.Slugify(request.Slug);
        if (await _db.MediaCategories.AnyAsync(c => c.Slug == slug, ct))
            slug = $"{slug}-{Guid.NewGuid().ToString("N")[..4]}";

        var entity = new MediaCategory
        {
            Name = request.Name.Trim(),
            Slug = slug,
            ParentId = request.ParentId,
            SortOrder = request.SortOrder,
            Description = request.Description,
            Icon = request.Icon,
            DefaultAccessLevel = ParseAccess(request.DefaultAccessLevel),
            IsSystem = false,
            IsActive = request.IsActive ?? true
        };

        _db.MediaCategories.Add(entity);
        await _db.SaveChangesAsync(ct);
        return Ok(new { entity.Id, entity.Slug, message = "دسته‌بندی ایجاد شد." });
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] MediaCategoryRequest request, CancellationToken ct)
    {
        var entity = await _db.MediaCategories.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (entity == null) return NotFound(new { message = "دسته‌بندی یافت نشد." });

        if (!string.IsNullOrWhiteSpace(request.Name)) entity.Name = request.Name.Trim();
        if (!string.IsNullOrWhiteSpace(request.Slug)) entity.Slug = MediaService.Slugify(request.Slug);
        entity.ParentId = request.ParentId;
        entity.SortOrder = request.SortOrder;
        entity.Description = request.Description ?? entity.Description;
        entity.Icon = request.Icon ?? entity.Icon;
        entity.DefaultAccessLevel = ParseAccess(request.DefaultAccessLevel);
        if (request.IsActive.HasValue) entity.IsActive = request.IsActive.Value;
        entity.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return Ok(new { message = "دسته‌بندی به‌روزرسانی شد." });
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.SuperAdmin + "," + Roles.Admin + "," + Roles.Manager)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var entity = await _db.MediaCategories.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (entity == null) return NotFound(new { message = "دسته‌بندی یافت نشد." });

        if (entity.IsSystem)
            return BadRequest(new { message = "دسته‌بندی‌های سیستمی قابل حذف نیستند." });

        var hasChildren = await _db.MediaCategories.AnyAsync(c => c.ParentId == id, ct);
        if (hasChildren)
            return BadRequest(new { message = "ابتدا زیرمجموعه‌های این دسته را جابه‌جا یا حذف کنید." });

        var fileCount = await _db.MediaFiles.CountAsync(m => m.CategoryId == id, ct);
        if (fileCount > 0)
            return BadRequest(new { message = $"این دسته {fileCount} فایل دارد و قابل حذف نیست. ابتدا فایل‌ها را جابه‌جا کنید." });

        _db.MediaCategories.Remove(entity);
        await _db.SaveChangesAsync(ct);
        return Ok(new { message = "دسته‌بندی حذف شد." });
    }

    private static MediaAccessLevel ParseAccess(string? value) =>
        Enum.TryParse<MediaAccessLevel>(value, true, out var parsed) ? parsed : MediaAccessLevel.Public;
}

public sealed record MediaCategoryRequest(
    string? Name,
    string? Slug,
    Guid? ParentId,
    int SortOrder,
    string? Description,
    string? Icon,
    string? DefaultAccessLevel,
    bool? IsActive);
