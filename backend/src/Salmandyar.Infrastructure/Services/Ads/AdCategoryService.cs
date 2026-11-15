using System.Text;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>مدیریت دسته‌بندی چندسطحی نیازمندی‌ها (پنج دسته اصلی + زیردسته‌ها).</summary>
public class AdCategoryService : IAdCategoryService
{
    private readonly ApplicationDbContext _context;

    public AdCategoryService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<AdCategoryDto>> GetTreeAsync(bool includeInactive, string? adTypeFilter)
    {
        var query = _context.AdCategories.AsNoTracking().AsQueryable();

        if (!includeInactive)
        {
            query = query.Where(c => c.IsActive);
        }

        AdType? typeFilter = null;
        if (!string.IsNullOrWhiteSpace(adTypeFilter) &&
            Enum.TryParse<AdType>(adTypeFilter, ignoreCase: true, out var parsedType))
        {
            typeFilter = parsedType;
        }

        var all = await query
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Id)
            .ToListAsync();

        var counts = await GetActiveListingCountsAsync();

        var nodes = all.ToDictionary(
            c => c.Id,
            c => MapToDto(c, counts.GetValueOrDefault(c.Id)));

        var roots = new List<AdCategoryDto>();
        foreach (var category in all)
        {
            var dto = nodes[category.Id];
            if (category.ParentId.HasValue && nodes.TryGetValue(category.ParentId.Value, out var parent))
            {
                parent.Children.Add(dto);
            }
            else
            {
                roots.Add(dto);
            }
        }

        if (typeFilter.HasValue)
        {
            roots = roots
                .Where(r => r.AdType == typeFilter.Value || r.Children.Any(c => c.AdType == typeFilter.Value))
                .ToList();
        }

        return roots;
    }

    public async Task<List<AdCategoryOptionDto>> GetOptionsAsync()
    {
        return await _context.AdCategories
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Id)
            .Select(c => new AdCategoryOptionDto
            {
                Id = c.Id,
                Title = c.Title,
                Slug = c.Slug,
                ParentId = c.ParentId,
                AdType = c.AdType
            })
            .ToListAsync();
    }

    public async Task<AdCategoryDto?> GetByIdAsync(int id)
    {
        var category = await _context.AdCategories
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == id);

        if (category == null)
        {
            return null;
        }

        var counts = await GetActiveListingCountsAsync();
        var dto = MapToDto(category, counts.GetValueOrDefault(category.Id));

        var children = await _context.AdCategories
            .AsNoTracking()
            .Where(c => c.ParentId == id)
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Id)
            .ToListAsync();

        foreach (var child in children)
        {
            dto.Children.Add(MapToDto(child, counts.GetValueOrDefault(child.Id)));
        }

        return dto;
    }

    public async Task<AdCategoryDto> CreateAsync(CreateAdCategoryDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
        {
            throw new InvalidOperationException("عنوان دسته‌بندی الزامی است.");
        }

        if (dto.ParentId.HasValue && !await _context.AdCategories.AnyAsync(c => c.Id == dto.ParentId.Value))
        {
            throw new InvalidOperationException("دسته والد انتخاب‌شده یافت نشد.");
        }

        var slug = await EnsureUniqueSlugAsync(string.IsNullOrWhiteSpace(dto.Slug) ? dto.Title : dto.Slug, null);

        var category = new AdCategory
        {
            Title = dto.Title.Trim(),
            Slug = slug,
            Description = dto.Description,
            IconName = dto.IconName,
            ParentId = dto.ParentId,
            AdType = dto.AdType,
            IsPrimary = dto.ParentId is null || dto.IsPrimary,
            IsActive = dto.IsActive,
            DisplayOrder = dto.DisplayOrder,
            MetaTitle = dto.MetaTitle,
            MetaDescription = dto.MetaDescription,
            CreatedAt = DateTime.UtcNow
        };

        _context.AdCategories.Add(category);
        await _context.SaveChangesAsync();

        return MapToDto(category, 0);
    }

    public async Task<AdCategoryDto> UpdateAsync(int id, UpdateAdCategoryDto dto)
    {
        var category = await _context.AdCategories.FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new KeyNotFoundException("دسته‌بندی یافت نشد.");

        if (dto.ParentId.HasValue)
        {
            if (dto.ParentId.Value == id)
            {
                throw new InvalidOperationException("یک دسته نمی‌تواند والد خودش باشد.");
            }

            if (!await _context.AdCategories.AnyAsync(c => c.Id == dto.ParentId.Value))
            {
                throw new InvalidOperationException("دسته والد انتخاب‌شده یافت نشد.");
            }

            if (await IsDescendantAsync(id, dto.ParentId.Value))
            {
                throw new InvalidOperationException("انتقال دسته به یکی از زیرمجموعه‌های خودش مجاز نیست.");
            }
        }

        if (string.IsNullOrWhiteSpace(dto.Title))
        {
            throw new InvalidOperationException("عنوان دسته‌بندی الزامی است.");
        }

        category.Title = dto.Title.Trim();
        category.Slug = await EnsureUniqueSlugAsync(
            string.IsNullOrWhiteSpace(dto.Slug) ? dto.Title : dto.Slug,
            id);
        category.Description = dto.Description;
        category.IconName = dto.IconName;
        category.ParentId = dto.ParentId;
        category.AdType = dto.AdType;
        category.IsPrimary = dto.ParentId is null || dto.IsPrimary;
        category.IsActive = dto.IsActive;
        category.DisplayOrder = dto.DisplayOrder;
        category.MetaTitle = dto.MetaTitle;
        category.MetaDescription = dto.MetaDescription;
        category.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return MapToDto(category, 0);
    }

    public async Task DeleteAsync(int id)
    {
        var category = await _context.AdCategories.FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new KeyNotFoundException("دسته‌بندی یافت نشد.");

        if (await _context.AdCategories.AnyAsync(c => c.ParentId == id))
        {
            throw new InvalidOperationException("ابتدا زیردسته‌های این دسته را حذف یا جابه‌جا کنید.");
        }

        if (await _context.AdListings.AnyAsync(l => l.CategoryId == id || l.SubCategoryId == id))
        {
            throw new InvalidOperationException("این دسته به یک یا چند آگهی متصل است و قابل حذف نیست. می‌توانید آن را غیرفعال کنید.");
        }

        if (await _context.AdBaleTemplates.AnyAsync(t => t.CategoryId == id))
        {
            throw new InvalidOperationException("این دسته به یک قالب پیام بله متصل است و قابل حذف نیست.");
        }

        _context.AdCategories.Remove(category);
        await _context.SaveChangesAsync();
    }

    public async Task<AdCategoryDto> ReorderAsync(ReorderAdCategoryDto dto)
    {
        var category = await _context.AdCategories.FirstOrDefaultAsync(c => c.Id == dto.Id)
            ?? throw new KeyNotFoundException("دسته‌بندی یافت نشد.");

        if (dto.ParentId.HasValue)
        {
            if (dto.ParentId.Value == dto.Id)
            {
                throw new InvalidOperationException("یک دسته نمی‌تواند والد خودش باشد.");
            }

            if (!await _context.AdCategories.AnyAsync(c => c.Id == dto.ParentId.Value))
            {
                throw new InvalidOperationException("دسته والد انتخاب‌شده یافت نشد.");
            }

            if (await IsDescendantAsync(dto.Id, dto.ParentId.Value))
            {
                throw new InvalidOperationException("انتقال دسته به یکی از زیرمجموعه‌های خودش مجاز نیست.");
            }
        }

        category.ParentId = dto.ParentId;
        category.IsPrimary = dto.ParentId is null || category.IsPrimary;
        category.DisplayOrder = dto.DisplayOrder;
        category.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return MapToDto(category, 0);
    }

    private async Task<Dictionary<int, int>> GetActiveListingCountsAsync()
    {
        var now = DateTime.UtcNow;
        var rows = await _context.AdListings
            .AsNoTracking()
            .Where(l => !l.IsDeleted &&
                        l.Status == AdStatus.Published &&
                        (l.ExpiresAt == null || l.ExpiresAt > now))
            .GroupBy(l => new { l.CategoryId, l.SubCategoryId })
            .Select(g => new { g.Key.CategoryId, g.Key.SubCategoryId, Count = g.Count() })
            .ToListAsync();

        var result = new Dictionary<int, int>();
        foreach (var row in rows)
        {
            result[row.CategoryId] = result.GetValueOrDefault(row.CategoryId) + row.Count;
            if (row.SubCategoryId.HasValue)
            {
                result[row.SubCategoryId.Value] = result.GetValueOrDefault(row.SubCategoryId.Value) + row.Count;
            }
        }

        return result;
    }

    private async Task<bool> IsDescendantAsync(int ancestorId, int candidateDescendantId)
    {
        var current = candidateDescendantId;
        var guard = 0;
        while (guard++ < 50)
        {
            var parentId = await _context.AdCategories
                .AsNoTracking()
                .Where(c => c.Id == current)
                .Select(c => c.ParentId)
                .FirstOrDefaultAsync();

            if (!parentId.HasValue)
            {
                return false;
            }

            if (parentId.Value == ancestorId)
            {
                return true;
            }

            current = parentId.Value;
        }

        return false;
    }

    private async Task<string> EnsureUniqueSlugAsync(string source, int? excludeId)
    {
        var baseSlug = Slugify(source);
        var slug = baseSlug;
        var suffix = 1;

        while (await _context.AdCategories.AnyAsync(c =>
                   c.Slug == slug && (!excludeId.HasValue || c.Id != excludeId.Value)))
        {
            suffix++;
            slug = $"{baseSlug}-{suffix}";
        }

        return slug;
    }

    private static string Slugify(string value)
    {
        var normalized = AdHelpers.NormalizePersian(value);
        var sb = new StringBuilder();
        var lastDash = false;

        foreach (var ch in normalized)
        {
            if (char.IsLetterOrDigit(ch))
            {
                sb.Append(char.ToLowerInvariant(ch));
                lastDash = false;
            }
            else if (ch is ' ' or '-' or '_' or '.')
            {
                if (!lastDash && sb.Length > 0)
                {
                    sb.Append('-');
                    lastDash = true;
                }
            }
        }

        var slug = sb.ToString().Trim('-');
        return string.IsNullOrWhiteSpace(slug) ? "category" : slug;
    }

    private static AdCategoryDto MapToDto(AdCategory category, int activeListingCount)
    {
        return new AdCategoryDto
        {
            Id = category.Id,
            Title = category.Title,
            Slug = category.Slug,
            Description = category.Description,
            IconName = category.IconName,
            ParentId = category.ParentId,
            AdType = category.AdType,
            IsPrimary = category.IsPrimary,
            IsActive = category.IsActive,
            DisplayOrder = category.DisplayOrder,
            MetaTitle = category.MetaTitle,
            MetaDescription = category.MetaDescription,
            ActiveListingCount = activeListingCount
        };
    }
}
