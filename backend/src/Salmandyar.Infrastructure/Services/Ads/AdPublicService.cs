using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// سرویس عمومی نمایش آگهی‌های منتشرشده.
/// اطلاعات تماس داخلی هرگز در این سرویس بازگردانده نمی‌شود.
/// </summary>
public class AdPublicService : IAdPublicService
{
    private readonly ApplicationDbContext _context;

    public AdPublicService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<PagedResponse<AdListingListItemDto>> GetPublishedPagedAsync(AdPublicQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 60 ? 20 : query.PageSize;
        var now = DateTime.UtcNow;

        var q = PublishedListings(now);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            // جست‌وجو روی عنوان، کد، خلاصه، توضیحات و عنوان دسته/زیردسته.
            // این گسترش «افزایشی» است و قرارداد فعلی API را نمی‌شکند؛ فقط دامنهٔ تطبیق را بازتر می‌کند.
            var term = query.Search.Trim();
            q = q.Where(l => l.Title.Contains(term) ||
                             l.Code.Contains(term) ||
                             (l.Summary != null && l.Summary.Contains(term)) ||
                             (l.Description != null && l.Description.Contains(term)) ||
                             (l.Category != null && l.Category.Title.Contains(term)) ||
                             (l.SubCategory != null && l.SubCategory.Title.Contains(term)));
        }

        if (query.CategoryId.HasValue) q = q.Where(l => l.CategoryId == query.CategoryId.Value);
        if (query.SubCategoryId.HasValue) q = q.Where(l => l.SubCategoryId == query.SubCategoryId.Value);
        if (query.Type.HasValue) q = q.Where(l => l.Type == query.Type.Value);
        if (!string.IsNullOrWhiteSpace(query.Province)) q = q.Where(l => l.Province == query.Province);
        if (query.CityId.HasValue) q = q.Where(l => l.CityId == query.CityId.Value);
        if (!string.IsNullOrWhiteSpace(query.Region)) q = q.Where(l => l.Region == query.Region);
        if (query.IsFeatured.HasValue) q = q.Where(l => l.IsFeatured == query.IsFeatured.Value);
        if (query.PublishedFrom.HasValue) q = q.Where(l => l.PublishedAt >= query.PublishedFrom.Value);

        if (query.MinSalary.HasValue)
        {
            var min = query.MinSalary.Value;
            q = q.Where(l => l.EmploymentDetail != null && l.EmploymentDetail.MinSalary >= min);
        }

        if (query.MaxSalary.HasValue)
        {
            var max = query.MaxSalary.Value;
            q = q.Where(l => l.EmploymentDetail != null && l.EmploymentDetail.MaxSalary <= max);
        }

        if (query.CooperationType.HasValue)
        {
            var ct = query.CooperationType.Value;
            q = q.Where(l => l.EmploymentDetail != null && l.EmploymentDetail.CooperationType == ct);
        }

        if (query.GenderRequirement.HasValue)
        {
            var gr = query.GenderRequirement.Value;
            q = q.Where(l => l.EmploymentDetail != null && l.EmploymentDetail.GenderRequirement == gr);
        }

        if (!string.IsNullOrWhiteSpace(query.WorkExperience))
        {
            var exp = query.WorkExperience.Trim();
            q = q.Where(l => l.EmploymentDetail != null && l.EmploymentDetail.WorkExperience != null && l.EmploymentDetail.WorkExperience.Contains(exp));
        }

        q = ApplySorting(q, query.SortBy, query.SortDescending, query.Search);

        var totalCount = await q.CountAsync();

        var items = await q
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(AdProjections.ListItem)
            .ToListAsync();

        return new PagedResponse<AdListingListItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<AdPublicListingDetailDto?> GetBySlugAsync(string slug, bool includeContact = false)
    {
        if (string.IsNullOrWhiteSpace(slug))
        {
            return null;
        }

        var now = DateTime.UtcNow;

        var listing = await PublishedListings(now)
            .Include(l => l.Category)
            .Include(l => l.SubCategory)
            .Include(l => l.City)
            .Include(l => l.EmploymentDetail)
            .Include(l => l.CareRecipientDetail)
            .Include(l => l.ServiceDetail)
            .Include(l => l.EquipmentDetail)
            .Include(l => l.CooperationDetail)
            .Include(l => l.Duties)
            .Include(l => l.Images)
            .FirstOrDefaultAsync(l => l.Slug == slug);

        if (listing == null)
        {
            return null;
        }

        var dto = MapPublicDetail(listing, includeContact);
        dto.RelatedListings = await GetRelatedAsync(listing, now);
        return dto;
    }

    public async Task<AdPublicListingDetailDto?> GetByIdAsync(Guid id, bool includeContact = false)
    {
        var now = DateTime.UtcNow;

        var listing = await PublishedListings(now)
            .Include(l => l.Category)
            .Include(l => l.SubCategory)
            .Include(l => l.City)
            .Include(l => l.EmploymentDetail)
            .Include(l => l.CareRecipientDetail)
            .Include(l => l.ServiceDetail)
            .Include(l => l.EquipmentDetail)
            .Include(l => l.CooperationDetail)
            .Include(l => l.Duties)
            .Include(l => l.Images)
            .FirstOrDefaultAsync(l => l.Id == id);

        if (listing == null)
        {
            return null;
        }

        var dto = MapPublicDetail(listing, includeContact);
        dto.RelatedListings = await GetRelatedAsync(listing, now);
        return dto;
    }

    public async Task<List<AdCategoryDto>> GetPublicCategoriesAsync()
    {
        var now = DateTime.UtcNow;

        var categories = await _context.AdCategories
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Id)
            .ToListAsync();

        var rows = await PublishedListings(now)
            .GroupBy(l => new { l.CategoryId, l.SubCategoryId })
            .Select(g => new { g.Key.CategoryId, g.Key.SubCategoryId, Count = g.Count() })
            .ToListAsync();

        var counts = new Dictionary<int, int>();
        foreach (var row in rows)
        {
            counts[row.CategoryId] = counts.GetValueOrDefault(row.CategoryId) + row.Count;
            if (row.SubCategoryId.HasValue)
            {
                counts[row.SubCategoryId.Value] = counts.GetValueOrDefault(row.SubCategoryId.Value) + row.Count;
            }
        }

        var cityLinks = await _context.AdCategoryCities
            .AsNoTracking()
            .Include(cc => cc.City)
            .OrderBy(cc => cc.DisplayOrder)
            .ToListAsync();

        var cityMap = cityLinks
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

        var nodes = categories.ToDictionary(
            c => c.Id,
            c => new AdCategoryDto
            {
                Id = c.Id,
                Title = c.Title,
                Slug = c.Slug,
                Description = c.Description,
                IconName = c.IconName,
                ParentId = c.ParentId,
                AdType = c.AdType,
                IsPrimary = c.IsPrimary,
                IsActive = c.IsActive,
                DisplayOrder = c.DisplayOrder,
                MetaTitle = c.MetaTitle,
                MetaDescription = c.MetaDescription,
                H1 = c.H1,
                NameEn = c.NameEn,
                CoverImageUrl = c.CoverImageUrl,
                CoverImageAlt = c.CoverImageAlt,
                CanonicalUrl = c.CanonicalUrl,
                PrimaryKeyword = c.PrimaryKeyword,
                SecondaryKeywords = ParseKeywords(c.SecondaryKeywordsJson),
                SchemaType = c.SchemaType,
                IsIndexable = c.IsIndexable,
                IsPublished = c.IsPublished,
                PublishedAt = c.PublishedAt,
                ReviewerName = c.ReviewerName,
                LastReviewedAt = c.LastReviewedAt,
                ShowInSitemap = c.ShowInSitemap,
                ActiveListingCount = counts.GetValueOrDefault(c.Id),
                Cities = cityMap.GetValueOrDefault(c.Id) ?? new List<AdCategoryCityDto>(),
                IntroHtml = c.IntroHtml,
                ContentHtml = c.ContentHtml,
                OutroHtml = c.OutroHtml,
                FaqSectionTitle = c.FaqSectionTitle,
                OgTitle = c.OgTitle,
                OgDescription = c.OgDescription,
                OgImageUrl = c.OgImageUrl,
                ColorHex = c.ColorHex,
                IsFeatured = c.IsFeatured,
                ShowInMenu = c.ShowInMenu,
                ShowSubCategories = c.ShowSubCategories,
                ShowListingCount = c.ShowListingCount,
                ShowFilters = c.ShowFilters,
                PageTemplate = c.PageTemplate,
                LandingBlocks = AdHelpers.ParseLandingBlocks(c.LandingLayoutJson)
            });

        var roots = new List<AdCategoryDto>();
        foreach (var category in categories)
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

    public async Task RegisterViewAsync(Guid id)
    {
        await _context.AdListings
            .Where(l => l.Id == id && l.Status == AdStatus.Published && !l.IsDeleted)
            .ExecuteUpdateAsync(setters => setters.SetProperty(l => l.ViewCount, l => l.ViewCount + 1));
    }

    public async Task<bool> IsSlugExpiredAsync(string slug)
    {
        if (string.IsNullOrWhiteSpace(slug)) return false;
        var now = DateTime.UtcNow;

        // فقط آگهی‌هایی که واقعاً وجود داشته‌اند اما منقضی شده‌اند؛ نه حذف‌شده‌ها و نه ناموجودها.
        return await _context.AdListings
            .AsNoTracking()
            .AnyAsync(l => l.Slug == slug &&
                           !l.IsDeleted &&
                           (l.Status == AdStatus.Expired ||
                            (l.Status == AdStatus.Published && l.ExpiresAt != null && l.ExpiresAt <= now)));
    }

    public async Task<List<AdSitemapItemDto>> GetSitemapItemsAsync(int maxItems = 5000)
    {
        var now = DateTime.UtcNow;
        var limit = maxItems is < 1 or > 50000 ? 5000 : maxItems;

        return await PublishedListings(now)
            .OrderByDescending(l => l.PublishedAt)
            .Take(limit)
            .Select(l => new AdSitemapItemDto
            {
                Slug = l.Slug,
                CityEnglishSlug = l.City != null ? l.City.EnglishSlug : null,
                UpdatedAt = l.UpdatedAt,
                PublishedAt = l.PublishedAt,
                IsFeatured = l.IsFeatured,
                Type = l.Type
            })
            .ToListAsync();
    }

    // ================= Helpers =================

    private IQueryable<AdListing> PublishedListings(DateTime now) =>
        _context.AdListings
            .AsNoTracking()
            .Where(l => !l.IsDeleted &&
                        l.Status == AdStatus.Published &&
                        (l.ExpiresAt == null || l.ExpiresAt > now));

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

    private async Task<List<AdListingListItemDto>> GetRelatedAsync(AdListing listing, DateTime now)
    {
        return await PublishedListings(now)
            .Where(l => l.Id != listing.Id && l.Type == listing.Type)
            .OrderByDescending(l => l.IsFeatured)
            .ThenByDescending(l => l.PublishedAt)
            .Take(6)
            .Select(AdProjections.ListItem)
            .ToListAsync();
    }

    private static IQueryable<AdListing> ApplySorting(IQueryable<AdListing> query, string? sortBy, bool descending, string? searchTerm)
    {
        var key = sortBy?.ToLowerInvariant();

        // وقتی عبارت جست‌وجو وجود دارد و کاربر مرتب‌سازی صریحی انتخاب نکرده،
        // نتایج بر اساس «میزان ارتباط» مرتب می‌شوند: تطابق دقیق عنوان، سپس شروع‌عنوان، سپس عنوان، سپس ویژه و تازگی.
        if (!string.IsNullOrWhiteSpace(searchTerm) && (key is null or "" or "relevance"))
        {
            var term = searchTerm.Trim();
            return query
                .OrderByDescending(l => l.Title == term)
                .ThenByDescending(l => l.Title.StartsWith(term))
                .ThenByDescending(l => l.Title.Contains(term))
                .ThenByDescending(l => l.IsFeatured)
                .ThenByDescending(l => l.PublishedAt);
        }

        return key switch
        {
            "title" => descending ? query.OrderByDescending(l => l.Title) : query.OrderBy(l => l.Title),
            "salary" => descending
                ? query.OrderByDescending(l => l.EmploymentDetail != null ? l.EmploymentDetail.MinSalary : null)
                : query.OrderBy(l => l.EmploymentDetail != null ? l.EmploymentDetail.MinSalary : null),
            "price" => descending
                ? query.OrderByDescending(l => l.EquipmentDetail != null ? l.EquipmentDetail.Price : null)
                : query.OrderBy(l => l.EquipmentDetail != null ? l.EquipmentDetail.Price : null),
            "viewcount" or "views" => descending ? query.OrderByDescending(l => l.ViewCount) : query.OrderBy(l => l.ViewCount),
            _ => query.OrderByDescending(l => l.IsFeatured).ThenByDescending(l => l.PublishedAt)
        };
    }

    private static AdPublicListingDetailDto MapPublicDetail(AdListing l, bool includeContact)
    {
        var dto = new AdPublicListingDetailDto
        {
            Id = l.Id,
            Code = l.Code,
            Slug = l.Slug,
            Title = l.Title,
            Summary = l.Summary,
            Description = l.Description,
            Type = l.Type,
            CategoryId = l.CategoryId,
            CategoryTitle = l.Category?.Title ?? string.Empty,
            CategorySlug = l.Category?.Slug ?? string.Empty,
            SubCategoryId = l.SubCategoryId,
            SubCategoryTitle = l.SubCategory?.Title,
            FeaturedImageUrl = l.FeaturedImageUrl,
            IsFeatured = l.IsFeatured,
            IsContactPhonePublic = l.IsContactPhonePublic,
            // وجود راه تماس به‌صورت بولین اعلام می‌شود اما مقدار آن افشا نمی‌گردد؛
            // حالت مهمان فقط می‌فهمد «تماس دارد/ندارد» تا دعوت به ورود نمایش دهد.
            HasDirectContact = !string.IsNullOrWhiteSpace(l.BaleUsername) ||
                               (l.IsContactPhonePublic && !string.IsNullOrWhiteSpace(l.PublicPhone)),
            // مقدار واقعی تماس تنها برای درخواست‌های احراز‌شده بازگردانده می‌شود.
            PublicPhone = l.IsContactPhonePublic && includeContact ? l.PublicPhone : null,
            BaleUsername = includeContact ? l.BaleUsername : null,
            AdvertiserName = l.AdvertiserName,
            Province = l.Province,
            CityId = l.CityId,
            CityName = l.City?.Name,
            CityEnglishSlug = l.City?.EnglishSlug,
            Region = l.Region,
            Neighborhood = l.Neighborhood,
            PublishedAt = l.PublishedAt,
            ExpiresAt = l.ExpiresAt,
            ViewCount = l.ViewCount
        };

        if (l.EmploymentDetail != null)
        {
            var d = l.EmploymentDetail;
            dto.EmploymentDetail = new AdEmploymentDetailDto
            {
                JobTitle = d.JobTitle,
                RequiredCount = d.RequiredCount,
                GenderRequirement = d.GenderRequirement,
                MinAge = d.MinAge,
                MaxAge = d.MaxAge,
                EducationLevel = d.EducationLevel,
                FieldOfStudy = d.FieldOfStudy,
                ProfessionalCertificate = d.ProfessionalCertificate,
                WorkExperience = d.WorkExperience,
                Skills = d.Skills,
                CooperationType = d.CooperationType,
                WorkingDays = d.WorkingDays,
                ShiftStartTime = d.ShiftStartTime,
                ShiftEndTime = d.ShiftEndTime,
                AccommodationProvided = d.AccommodationProvided,
                InsuranceProvided = d.InsuranceProvided,
                Benefits = d.Benefits,
                SalaryType = d.SalaryType,
                MinSalary = d.MinSalary,
                MaxSalary = d.MaxSalary,
                SalaryUnit = d.SalaryUnit,
                ExtraNotes = d.ExtraNotes
            };
        }

        if (l.CareRecipientDetail != null)
        {
            var d = l.CareRecipientDetail;
            dto.CareRecipientDetail = new AdCareRecipientDetailDto
            {
                RecipientType = d.RecipientType,
                Gender = d.Gender,
                ApproximateAge = d.ApproximateAge,
                ConsciousnessLevel = d.ConsciousnessLevel,
                MobilityStatus = d.MobilityStatus,
                CanWalk = d.CanWalk,
                NeedsWheelchair = d.NeedsWheelchair,
                NeedsBedCare = d.NeedsBedCare,
                NeedsDiaper = d.NeedsDiaper,
                NutritionStatus = d.NutritionStatus,
                CognitiveStatus = d.CognitiveStatus,
                HasAlzheimerOrDementia = d.HasAlzheimerOrDementia,
                NeedsNightCare = d.NeedsNightCare,
                NeedsSpecializedCare = d.NeedsSpecializedCare,
                RecipientCount = d.RecipientCount,
                ExtraNotes = d.ExtraNotes
            };
        }

        if (l.ServiceDetail != null)
        {
            var d = l.ServiceDetail;
            dto.ServiceDetail = new AdServiceDetailDto
            {
                ServiceType = d.ServiceType,
                ServicePlace = d.ServicePlace,
                RequiredDate = d.RequiredDate,
                RequiredTime = d.RequiredTime,
                SessionCount = d.SessionCount,
                PatientStatus = d.PatientStatus,
                RequiredEquipment = d.RequiredEquipment,
                PaymentType = d.PaymentType,
                ExtraNotes = d.ExtraNotes
            };
        }

        if (l.EquipmentDetail != null)
        {
            var d = l.EquipmentDetail;
            dto.EquipmentDetail = new AdEquipmentDetailDto
            {
                ProductName = d.ProductName,
                Brand = d.Brand,
                Model = d.Model,
                Condition = d.Condition,
                TransactionType = d.TransactionType,
                Price = d.Price,
                IsRentable = d.IsRentable,
                RentDuration = d.RentDuration,
                DeliveryTerms = d.DeliveryTerms,
                ExtraNotes = d.ExtraNotes
            };
        }

        if (l.CooperationDetail != null)
        {
            var d = l.CooperationDetail;
            dto.CooperationDetail = new AdCooperationDetailDto
            {
                CenterName = d.CenterName,
                CenterType = d.CenterType,
                LicenseNumber = d.LicenseNumber,
                CooperationKind = d.CooperationKind,
                ActivityScope = d.ActivityScope,
                ServicesOffered = d.ServicesOffered,
                Capacity = d.Capacity,
                ContactPhone = d.ContactPhone,
                Website = d.Website,
                ExtraNotes = d.ExtraNotes
            };
        }

        dto.Duties = l.Duties
            .Select(d => new AdDutyDto { Id = d.Id, DutyType = d.DutyType, CustomText = d.CustomText })
            .ToList();

        dto.Images = l.Images
            .OrderBy(i => i.DisplayOrder)
            .Select(i => new AdImageDto { Id = i.Id, Url = i.Url, Alt = i.Alt, DisplayOrder = i.DisplayOrder, IsPrimary = i.IsPrimary })
            .ToList();

        return dto;
    }
}
