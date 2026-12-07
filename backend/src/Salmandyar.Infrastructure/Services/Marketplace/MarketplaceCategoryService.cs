using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت دسته‌بندی چندسطحی یار بازار.</summary>
public class MarketplaceCategoryService : IMarketplaceCategoryService
{
    private readonly ApplicationDbContext _context;

    public MarketplaceCategoryService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<MarketplaceCategoryDto>> GetTreeAsync(bool includeInactive)
    {
        var query = _context.MarketplaceCategories.AsNoTracking().AsQueryable();
        if (!includeInactive)
        {
            query = query.Where(c => c.IsActive);
        }

        var all = await query
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Id)
            .ToListAsync();

        var counts = await GetPublishedListingCountsAsync();

        var nodes = all.ToDictionary(
            c => c.Id,
            c => MapToDto(c, counts.GetValueOrDefault(c.Id)));

        var roots = new List<MarketplaceCategoryDto>();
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

        return roots;
    }

    public async Task<List<MarketplaceCategoryOptionDto>> GetOptionsAsync()
    {
        return await _context.MarketplaceCategories
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Id)
            .Select(c => new MarketplaceCategoryOptionDto
            {
                Id = c.Id,
                Title = c.Title,
                Slug = c.Slug,
                ParentId = c.ParentId
            })
            .ToListAsync();
    }

    public async Task<MarketplaceCategoryDto?> GetByIdAsync(int id)
    {
        var category = await _context.MarketplaceCategories
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == id);

        if (category == null)
        {
            return null;
        }

        var counts = await GetPublishedListingCountsAsync();
        var dto = MapToDto(category, counts.GetValueOrDefault(category.Id));

        var children = await _context.MarketplaceCategories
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

    public async Task<MarketplaceCategoryDto> CreateAsync(CreateMarketplaceCategoryDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
        {
            throw new InvalidOperationException("عنوان دسته‌بندی الزامی است.");
        }

        if (dto.ParentId.HasValue && !await _context.MarketplaceCategories.AnyAsync(c => c.Id == dto.ParentId.Value))
        {
            throw new InvalidOperationException("دسته والد انتخاب‌شده یافت نشد.");
        }

        if (dto.ServiceDefinitionId.HasValue &&
            !await _context.ServiceDefinitions.AnyAsync(s => s.Id == dto.ServiceDefinitionId.Value))
        {
            throw new InvalidOperationException("خدمت پایه انتخاب‌شده یافت نشد.");
        }

        var slug = await EnsureUniqueSlugAsync(
            string.IsNullOrWhiteSpace(dto.Slug) ? dto.Title : dto.Slug,
            null);

        var now = DateTime.UtcNow;
        var category = new MarketplaceCategory
        {
            Title = dto.Title.Trim(),
            Slug = slug,
            Description = dto.Description,
            IconName = dto.IconName,
            ParentId = dto.ParentId,
            RequiresProfessionalVerification = dto.RequiresProfessionalVerification,
            IsActive = dto.IsActive,
            DisplayOrder = dto.DisplayOrder,
            MetaTitle = dto.MetaTitle,
            MetaDescription = dto.MetaDescription,
            ServiceDefinitionId = dto.ServiceDefinitionId,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.MarketplaceCategories.Add(category);
        await _context.SaveChangesAsync();

        return MapToDto(category, 0);
    }

    public async Task<MarketplaceCategoryDto> UpdateAsync(int id, UpdateMarketplaceCategoryDto dto)
    {
        var category = await _context.MarketplaceCategories.FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new KeyNotFoundException("دسته‌بندی یافت نشد.");

        if (dto.ParentId.HasValue)
        {
            if (dto.ParentId.Value == id)
            {
                throw new InvalidOperationException("یک دسته نمی‌تواند والد خودش باشد.");
            }

            if (!await _context.MarketplaceCategories.AnyAsync(c => c.Id == dto.ParentId.Value))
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

        if (dto.ServiceDefinitionId.HasValue &&
            !await _context.ServiceDefinitions.AnyAsync(s => s.Id == dto.ServiceDefinitionId.Value))
        {
            throw new InvalidOperationException("خدمت پایه انتخاب‌شده یافت نشد.");
        }

        category.Title = dto.Title.Trim();
        category.Slug = await EnsureUniqueSlugAsync(
            string.IsNullOrWhiteSpace(dto.Slug) ? dto.Title : dto.Slug,
            id);
        category.Description = dto.Description;
        category.IconName = dto.IconName;
        category.ParentId = dto.ParentId;
        category.RequiresProfessionalVerification = dto.RequiresProfessionalVerification;
        category.IsActive = dto.IsActive;
        category.DisplayOrder = dto.DisplayOrder;
        category.MetaTitle = dto.MetaTitle;
        category.MetaDescription = dto.MetaDescription;
        category.ServiceDefinitionId = dto.ServiceDefinitionId;
        category.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return MapToDto(category, 0);
    }

    public async Task DeleteAsync(int id)
    {
        var category = await _context.MarketplaceCategories.FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new KeyNotFoundException("دسته‌بندی یافت نشد.");

        if (await _context.MarketplaceCategories.AnyAsync(c => c.ParentId == id))
        {
            throw new InvalidOperationException("ابتدا زیردسته‌های این دسته را حذف یا جابه‌جا کنید.");
        }

        if (await _context.ServiceListings.AnyAsync(l => l.CategoryId == id))
        {
            throw new InvalidOperationException("این دسته به یک یا چند خدمت متصل است و قابل حذف نیست. می‌توانید آن را غیرفعال کنید.");
        }

        _context.MarketplaceCategories.Remove(category);
        await _context.SaveChangesAsync();
    }

    private async Task<Dictionary<int, int>> GetPublishedListingCountsAsync()
    {
        return await _context.ServiceListings
            .AsNoTracking()
            .Where(l => !l.IsDeleted && l.Status == ServiceListingStatus.Published)
            .GroupBy(l => l.CategoryId)
            .Select(g => new { CategoryId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CategoryId, x => x.Count);
    }

    private async Task<bool> IsDescendantAsync(int ancestorId, int candidateDescendantId)
    {
        var current = candidateDescendantId;
        var guard = 0;
        while (guard++ < 50)
        {
            var parentId = await _context.MarketplaceCategories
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
        var baseSlug = MarketplaceHelpers.Slugify(source, "category");
        var slug = baseSlug;
        var suffix = 1;

        while (await _context.MarketplaceCategories.AnyAsync(c =>
                   c.Slug == slug && (!excludeId.HasValue || c.Id != excludeId.Value)))
        {
            suffix++;
            slug = $"{baseSlug}-{suffix}";
        }

        return slug;
    }

    private static MarketplaceCategoryDto MapToDto(MarketplaceCategory category, int publishedListingCount)
    {
        return new MarketplaceCategoryDto
        {
            Id = category.Id,
            ParentId = category.ParentId,
            Title = category.Title,
            Slug = category.Slug,
            Description = category.Description,
            IconName = category.IconName,
            RequiresProfessionalVerification = category.RequiresProfessionalVerification,
            IsActive = category.IsActive,
            DisplayOrder = category.DisplayOrder,
            MetaTitle = category.MetaTitle,
            MetaDescription = category.MetaDescription,
            ServiceDefinitionId = category.ServiceDefinitionId,
            PublishedListingCount = publishedListingCount
        };
    }
}
