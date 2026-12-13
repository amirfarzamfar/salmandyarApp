using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Content;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Controllers;

/// <summary>
/// مدیریت سوالات متداول صفحات فرود دسته‌بندی آگهی.
/// از همان جدول «FAQ» ماژول محتوا (CMS موجود) استفاده می‌کند؛ با نوع موجودیت AdCategory.
/// </summary>
[Authorize]
[ApiController]
[Route("api/admin/ads/categories/{categoryId:int}/faqs")]
public class AdCategoryFaqsController : ControllerBase
{
    private readonly ApplicationDbContext _db;

    public AdCategoryFaqsController(ApplicationDbContext db)
    {
        _db = db;
    }

    private bool HasPermission(string permission) =>
        User.HasClaim(Permissions.ClaimType, permission) ||
        User.IsInRole(Roles.SuperAdmin) ||
        User.IsInRole(Roles.Admin);

    public class AdCategoryFaqDto
    {
        public int Id { get; set; }
        public string Question { get; set; } = string.Empty;
        public string Answer { get; set; } = string.Empty;
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; } = true;
    }

    [HttpGet]
    [ProducesResponseType(typeof(List<AdCategoryFaqDto>), 200)]
    public async Task<IActionResult> Get(int categoryId)
    {
        if (!HasPermission(Permissions.Ads.View)) return Forbid();

        var items = await _db.FAQs.AsNoTracking()
            .Where(f => f.EntityType == FAQEntityType.AdCategory && f.EntityId == categoryId)
            .OrderBy(f => f.DisplayOrder)
            .ThenBy(f => f.Id)
            .Select(f => new AdCategoryFaqDto
            {
                Id = f.Id,
                Question = f.Question,
                Answer = f.Answer,
                DisplayOrder = f.DisplayOrder,
                IsActive = f.IsActive
            })
            .ToListAsync();

        return Ok(items);
    }

    [HttpPut]
    public async Task<IActionResult> Save(int categoryId, [FromBody] List<AdCategoryFaqDto> items)
    {
        if (!HasPermission(Permissions.Ads.ManageCategories)) return Forbid();

        if (!await _db.AdCategories.AnyAsync(c => c.Id == categoryId))
        {
            return NotFound();
        }

        items ??= new List<AdCategoryFaqDto>();
        if (items.Any(i => string.IsNullOrWhiteSpace(i.Question)))
        {
            return BadRequest("متن سوال الزامی است.");
        }

        var existing = await _db.FAQs
            .Where(f => f.EntityType == FAQEntityType.AdCategory && f.EntityId == categoryId)
            .ToListAsync();

        _db.FAQs.RemoveRange(existing);

        var order = 0;
        foreach (var item in items)
        {
            _db.FAQs.Add(new FAQ
            {
                EntityType = FAQEntityType.AdCategory,
                EntityId = categoryId,
                Question = item.Question.Trim(),
                Answer = item.Answer ?? string.Empty,
                DisplayOrder = order,
                IsActive = item.IsActive,
                CreatedAt = DateTime.UtcNow
            });
            order++;
        }

        await _db.SaveChangesAsync();
        return NoContent();
    }
}
