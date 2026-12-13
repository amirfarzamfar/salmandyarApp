using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Entities.Seo;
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
        var cityMap = await GetCategoryCitiesAsync();

        var nodes = all.ToDictionary(
            c => c.Id,
            c => MapToDto(c, counts.GetValueOrDefault(c.Id), cityMap.GetValueOrDefault(c.Id)));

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
        var cityMap = await GetCategoryCitiesAsync();
        var dto = MapToDto(category, counts.GetValueOrDefault(category.Id), cityMap.GetValueOrDefault(category.Id));

        var children = await _context.AdCategories
            .AsNoTracking()
            .Where(c => c.ParentId == id)
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Id)
            .ToListAsync();

        foreach (var child in children)
        {
            dto.Children.Add(MapToDto(child, counts.GetValueOrDefault(child.Id), cityMap.GetValueOrDefault(child.Id)));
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

        var slug = await EnsureUniqueSlugAsync(
            string.IsNullOrWhiteSpace(dto.Slug) ? dto.Title : dto.Slug,
            excludeId: null,
            parentId: dto.ParentId);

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
            H1 = dto.H1,
            NameEn = dto.NameEn,
            CoverImageUrl = dto.CoverImageUrl,
            CoverImageAlt = dto.CoverImageAlt,
            CanonicalUrl = dto.CanonicalUrl,
            PrimaryKeyword = dto.PrimaryKeyword,
            SecondaryKeywordsJson = SerializeKeywords(dto.SecondaryKeywords),
            SchemaType = dto.SchemaType,
            IsIndexable = dto.IsIndexable,
            IsPublished = dto.IsPublished,
            PublishedAt = dto.IsPublished ? DateTime.UtcNow : null,
            ReviewerName = dto.ReviewerName,
            LastReviewedAt = dto.LastReviewedAt,
            ShowInSitemap = dto.ShowInSitemap,
            LandingLayoutJson = AdHelpers.SerializeLandingBlocks(dto.LandingBlocks),
            IntroHtml = dto.IntroHtml,
            ContentHtml = dto.ContentHtml,
            OutroHtml = dto.OutroHtml,
            FaqSectionTitle = dto.FaqSectionTitle,
            OgTitle = dto.OgTitle,
            OgDescription = dto.OgDescription,
            OgImageUrl = dto.OgImageUrl,
            ColorHex = dto.ColorHex,
            IsFeatured = dto.IsFeatured,
            ShowInMenu = dto.ShowInMenu,
            ShowSubCategories = dto.ShowSubCategories,
            ShowListingCount = dto.ShowListingCount,
            ShowFilters = dto.ShowFilters,
            PageTemplate = dto.PageTemplate,
            CreatedAt = DateTime.UtcNow
        };

        _context.AdCategories.Add(category);
        await _context.SaveChangesAsync();

        await SyncCitiesAsync(category.Id, dto.CityIds);
        await _context.SaveChangesAsync();

        var cityMap = await GetCategoryCitiesAsync();
        return MapToDto(category, 0, cityMap.GetValueOrDefault(category.Id));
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

        // مسیرهای عمومی پیش از تغییر (برای ثبت ریدایرکت ۳۰۱ در صورت تغییر اسلاگ/والد).
        var oldNodes = await LoadAllNodesAsync();
        var oldMap = oldNodes.ToDictionary(n => n.Id);
        var subtreeIds = CollectSubtreeIds(id, oldNodes);
        var oldPaths = subtreeIds.ToDictionary(x => x, x => BuildPathFromMap(x, oldMap));

        category.Title = dto.Title.Trim();
        category.Slug = await EnsureUniqueSlugAsync(
            string.IsNullOrWhiteSpace(dto.Slug) ? dto.Title : dto.Slug,
            excludeId: id,
            parentId: dto.ParentId);
        category.Description = dto.Description;
        category.IconName = dto.IconName;
        category.ParentId = dto.ParentId;
        category.AdType = dto.AdType;
        category.IsPrimary = dto.ParentId is null || dto.IsPrimary;
        category.IsActive = dto.IsActive;
        category.DisplayOrder = dto.DisplayOrder;
        category.MetaTitle = dto.MetaTitle;
        category.MetaDescription = dto.MetaDescription;
        category.H1 = dto.H1;
        category.NameEn = dto.NameEn;
        category.CoverImageUrl = dto.CoverImageUrl;
        category.CoverImageAlt = dto.CoverImageAlt;
        category.CanonicalUrl = dto.CanonicalUrl;
        category.PrimaryKeyword = dto.PrimaryKeyword;
        category.SecondaryKeywordsJson = SerializeKeywords(dto.SecondaryKeywords);
        category.SchemaType = dto.SchemaType;
        category.IsIndexable = dto.IsIndexable;
        if (dto.IsPublished && category.PublishedAt == null)
        {
            category.PublishedAt = DateTime.UtcNow;
        }
        else if (!dto.IsPublished)
        {
            category.PublishedAt = null;
        }
        category.IsPublished = dto.IsPublished;
        category.ReviewerName = dto.ReviewerName;
        category.LastReviewedAt = dto.LastReviewedAt;
        category.ShowInSitemap = dto.ShowInSitemap;
        category.LandingLayoutJson = AdHelpers.SerializeLandingBlocks(dto.LandingBlocks);
        category.IntroHtml = dto.IntroHtml;
        category.ContentHtml = dto.ContentHtml;
        category.OutroHtml = dto.OutroHtml;
        category.FaqSectionTitle = dto.FaqSectionTitle;
        category.OgTitle = dto.OgTitle;
        category.OgDescription = dto.OgDescription;
        category.OgImageUrl = dto.OgImageUrl;
        category.ColorHex = dto.ColorHex;
        category.IsFeatured = dto.IsFeatured;
        category.ShowInMenu = dto.ShowInMenu;
        category.ShowSubCategories = dto.ShowSubCategories;
        category.ShowListingCount = dto.ShowListingCount;
        category.ShowFilters = dto.ShowFilters;
        category.PageTemplate = dto.PageTemplate;
        category.UpdatedAt = DateTime.UtcNow;

        await SyncCitiesAsync(id, dto.CityIds);
        await _context.SaveChangesAsync();

        // اگر اسلاگ یا والد تغییر کرده باشد، برای خود دسته و همهٔ زیرمجموعه‌ها ریدایرکت ۳۰۱ ثبت می‌شود.
        var newNodes = await LoadAllNodesAsync();
        var newMap = newNodes.ToDictionary(n => n.Id);
        var redirectRecorded = false;
        foreach (var nodeId in subtreeIds)
        {
            if (!oldPaths.TryGetValue(nodeId, out var oldPath) || !newMap.ContainsKey(nodeId)) continue;

            var newPath = BuildPathFromMap(nodeId, newMap);
            if (!string.Equals(oldPath, newPath, StringComparison.OrdinalIgnoreCase))
            {
                await UpsertRedirectAsync(oldPath, newPath, "تغییر خودکار اسلاگ/والد دسته‌بندی");
                redirectRecorded = true;
            }
        }

        if (redirectRecorded)
        {
            await _context.SaveChangesAsync();
        }

        var cityMap = await GetCategoryCitiesAsync();
        return MapToDto(category, 0, cityMap.GetValueOrDefault(category.Id));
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

        var oldNodes = await LoadAllNodesAsync();
        var oldMap = oldNodes.ToDictionary(n => n.Id);
        var subtreeIds = CollectSubtreeIds(dto.Id, oldNodes);
        var oldPaths = subtreeIds.ToDictionary(x => x, x => BuildPathFromMap(x, oldMap));

        category.ParentId = dto.ParentId;
        category.IsPrimary = dto.ParentId is null || category.IsPrimary;
        category.DisplayOrder = dto.DisplayOrder;
        category.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        // انتقال به والد دیگر، مسیر عمومی دسته و زیرمجموعه‌هایش را تغییر می‌دهد؛ ریدایرکت ۳۰۱ ثبت می‌شود.
        var newNodes = await LoadAllNodesAsync();
        var newMap = newNodes.ToDictionary(n => n.Id);
        var redirectRecorded = false;
        foreach (var nodeId in subtreeIds)
        {
            if (!oldPaths.TryGetValue(nodeId, out var oldPath) || !newMap.ContainsKey(nodeId)) continue;

            var newPath = BuildPathFromMap(nodeId, newMap);
            if (!string.Equals(oldPath, newPath, StringComparison.OrdinalIgnoreCase))
            {
                await UpsertRedirectAsync(oldPath, newPath, "جابه‌جایی دسته‌بندی به والد دیگر");
                redirectRecorded = true;
            }
        }

        if (redirectRecorded)
        {
            await _context.SaveChangesAsync();
        }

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

    /// <summary>
    /// یکتایی اسلاگ «در هر سطح»: اسلاگ فقط در ریشه یا میان زیرمجموعه‌های یک والد باید یکتا باشد.
    /// </summary>
    private async Task<string> EnsureUniqueSlugAsync(string source, int? excludeId, int? parentId)
    {
        var baseSlug = Slugify(source);
        var slug = baseSlug;
        var suffix = 1;

        while (await _context.AdCategories.AnyAsync(c =>
                   c.Slug == slug &&
                   c.ParentId == parentId &&
                   (!excludeId.HasValue || c.Id != excludeId.Value)))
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
        // واژهٔ ثابت «category» در URL استفاده نمی‌شود؛ در موارد بدون حرف/عدد از یک پیشوند بی‌طرف استفاده می‌کنیم.
        return string.IsNullOrWhiteSpace(slug) ? "dasteh" : slug;
    }

    /// <summary>گرهٔ سبک دسته‌بندی برای محاسبهٔ مسیر عمومی.</summary>
    private sealed record CategoryNode(int Id, int? ParentId, string Slug);

    private async Task<List<CategoryNode>> LoadAllNodesAsync()
    {
        return await _context.AdCategories
            .AsNoTracking()
            .Select(c => new CategoryNode(c.Id, c.ParentId, c.Slug))
            .ToListAsync();
    }

    private static List<int> CollectSubtreeIds(int rootId, IReadOnlyList<CategoryNode> all)
    {
        var result = new List<int> { rootId };
        var queue = new Queue<int>();
        queue.Enqueue(rootId);

        while (queue.Count > 0)
        {
            var current = queue.Dequeue();
            foreach (var child in all.Where(n => n.ParentId == current))
            {
                if (result.Contains(child.Id)) continue;
                result.Add(child.Id);
                queue.Enqueue(child.Id);
            }
        }

        return result;
    }

    /// <summary>ساخت مسیر عمومی دسته بر اساس زنجیرهٔ والدها: ‎/ads/parent/child‎</summary>
    private static string BuildPathFromMap(int id, IReadOnlyDictionary<int, CategoryNode> map)
    {
        var chain = new List<string>();
        var current = id;
        var guard = 0;

        while (map.TryGetValue(current, out var node) && guard++ < 50)
        {
            chain.Insert(0, node.Slug);
            if (!node.ParentId.HasValue) break;
            current = node.ParentId.Value;
        }

        return "/ads/" + string.Join('/', chain);
    }

    /// <summary>ثبت/به‌روزرسانی ریدایرکت ۳۰۱ داخلی (بدون شکستن قواعد موجود در جدول SeoRedirects).</summary>
    private async Task UpsertRedirectAsync(string fromPath, string toPath, string? note)
    {
        fromPath = NormalizeRedirectPath(fromPath);
        toPath = NormalizeRedirectPath(toPath);

        if (string.IsNullOrWhiteSpace(fromPath) || string.IsNullOrWhiteSpace(toPath)) return;
        if (string.Equals(fromPath, toPath, StringComparison.OrdinalIgnoreCase)) return;

        var existing = await _context.SeoRedirects.FirstOrDefaultAsync(r => r.FromPath == fromPath);
        if (existing != null)
        {
            existing.ToPath = toPath;
            existing.StatusCode = 301;
            existing.IsActive = true;
            if (!string.IsNullOrWhiteSpace(note)) existing.Notes = note;
            existing.UpdatedAt = DateTime.UtcNow;
        }
        else
        {
            _context.SeoRedirects.Add(new SeoRedirect
            {
                FromPath = fromPath,
                ToPath = toPath,
                StatusCode = 301,
                IsActive = true,
                Notes = note,
                CreatedAt = DateTime.UtcNow
            });
        }
    }

    private static string NormalizeRedirectPath(string value)
    {
        var raw = (value ?? string.Empty).Trim();
        if (raw.Length == 0) return string.Empty;
        if (!raw.StartsWith('/')) raw = "/" + raw;
        raw = "/" + raw.Trim('/');
        return raw;
    }

    private async Task<Dictionary<int, List<AdCategoryCityDto>>> GetCategoryCitiesAsync()
    {
        var links = await _context.AdCategoryCities
            .AsNoTracking()
            .Include(cc => cc.City)
            .OrderBy(cc => cc.DisplayOrder)
            .ToListAsync();

        return links
            .GroupBy(cc => cc.AdCategoryId)
            .ToDictionary(
                g => g.Key,
                g => g.Select(cc => new AdCategoryCityDto
                {
                    CityId = cc.CityId,
                    CityName = cc.City != null ? cc.City.Name : string.Empty,
                    CitySlug = cc.City != null ? cc.City.Slug : string.Empty,
                    IsActive = cc.IsActive,
                    DisplayOrder = cc.DisplayOrder
                }).ToList());
    }

    private async Task SyncCitiesAsync(int categoryId, List<int>? cityIds)
    {
        var desired = (cityIds ?? new List<int>()).Distinct().ToList();
        if (desired.Count > 0)
        {
            var validIds = await _context.Cities
                .Where(c => desired.Contains(c.Id))
                .Select(c => c.Id)
                .ToListAsync();
            desired = desired.Where(validIds.Contains).ToList();
        }

        var existing = await _context.AdCategoryCities
            .Where(cc => cc.AdCategoryId == categoryId)
            .ToListAsync();

        foreach (var link in existing.Where(cc => !desired.Contains(cc.CityId)))
        {
            _context.AdCategoryCities.Remove(link);
        }

        var order = 0;
        foreach (var cityId in desired)
        {
            var existingLink = existing.FirstOrDefault(cc => cc.CityId == cityId);
            if (existingLink == null)
            {
                _context.AdCategoryCities.Add(new AdCategoryCity
                {
                    AdCategoryId = categoryId,
                    CityId = cityId,
                    DisplayOrder = order
                });
            }
            else
            {
                existingLink.DisplayOrder = order;
            }

            order++;
        }
    }

    private static string? SerializeKeywords(List<string>? keywords)
    {
        if (keywords == null) return null;
        var cleaned = keywords
            .Where(k => !string.IsNullOrWhiteSpace(k))
            .Select(k => k.Trim())
            .Distinct()
            .ToList();
        return cleaned.Count == 0 ? null : JsonSerializer.Serialize(cleaned);
    }

    private static List<string> ParseKeywords(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<string>();
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();
        }
        catch (JsonException)
        {
            return new List<string>();
        }
    }

    private static AdCategoryDto MapToDto(
        AdCategory category,
        int activeListingCount,
        List<AdCategoryCityDto>? cities = null)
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
            H1 = category.H1,
            NameEn = category.NameEn,
            CoverImageUrl = category.CoverImageUrl,
            CoverImageAlt = category.CoverImageAlt,
            CanonicalUrl = category.CanonicalUrl,
            PrimaryKeyword = category.PrimaryKeyword,
            SecondaryKeywords = ParseKeywords(category.SecondaryKeywordsJson),
            SchemaType = category.SchemaType,
            IsIndexable = category.IsIndexable,
            IsPublished = category.IsPublished,
            PublishedAt = category.PublishedAt,
            ReviewerName = category.ReviewerName,
            LastReviewedAt = category.LastReviewedAt,
            ShowInSitemap = category.ShowInSitemap,
            ActiveListingCount = activeListingCount,
            Cities = cities ?? new List<AdCategoryCityDto>(),
            IntroHtml = category.IntroHtml,
            ContentHtml = category.ContentHtml,
            OutroHtml = category.OutroHtml,
            FaqSectionTitle = category.FaqSectionTitle,
            OgTitle = category.OgTitle,
            OgDescription = category.OgDescription,
            OgImageUrl = category.OgImageUrl,
            ColorHex = category.ColorHex,
            IsFeatured = category.IsFeatured,
            ShowInMenu = category.ShowInMenu,
            ShowSubCategories = category.ShowSubCategories,
            ShowListingCount = category.ShowListingCount,
            ShowFilters = category.ShowFilters,
            PageTemplate = category.PageTemplate,
            LandingBlocks = AdHelpers.ParseLandingBlocks(category.LandingLayoutJson)
        };
    }
}
