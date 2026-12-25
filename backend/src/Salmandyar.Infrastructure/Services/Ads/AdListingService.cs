using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Entities.Seo;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// مدیریت کامل آگهی‌ها (ثبت، ویرایش، گردش وضعیت سایت، تمدید، کپی و انقضا).
/// ثبت آگهی از پنل ادمین و همچنین توسط کاربران عادی (درمانگر/متقاضی) با ورودی محدود انجام می‌شود؛
/// آگهی‌های کاربران عادی پس از ثبت وارد وضعیت «در انتظار تأیید» شده و انتشار آن‌ها فقط از مسیر ادمین است.
/// </summary>
public class AdListingService : IAdListingService
{
    private readonly ApplicationDbContext _context;

    public AdListingService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<PagedResponse<AdListingListItemDto>> GetPagedAsync(AdListingQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.AdListings
            .AsNoTracking()
            .Where(l => !l.IsDeleted);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(l => l.Title.Contains(term) ||
                             l.Code.Contains(term) ||
                             (l.Summary != null && l.Summary.Contains(term)));
        }

        if (query.CategoryId.HasValue) q = q.Where(l => l.CategoryId == query.CategoryId.Value);
        if (query.SubCategoryId.HasValue) q = q.Where(l => l.SubCategoryId == query.SubCategoryId.Value);
        if (query.Type.HasValue) q = q.Where(l => l.Type == query.Type.Value);
        if (query.Status.HasValue) q = q.Where(l => l.Status == query.Status.Value);
        if (!string.IsNullOrWhiteSpace(query.Province)) q = q.Where(l => l.Province == query.Province);
        if (query.CityId.HasValue) q = q.Where(l => l.CityId == query.CityId.Value);
        if (!string.IsNullOrWhiteSpace(query.Region)) q = q.Where(l => l.Region == query.Region);
        if (query.IsFeatured.HasValue) q = q.Where(l => l.IsFeatured == query.IsFeatured.Value);
        if (query.ServiceDefinitionId.HasValue) q = q.Where(l => l.ServiceDefinitionId == query.ServiceDefinitionId.Value);
        if (query.CreatedFrom.HasValue) q = q.Where(l => l.CreatedAt >= query.CreatedFrom.Value);
        if (query.CreatedTo.HasValue) q = q.Where(l => l.CreatedAt <= query.CreatedTo.Value);
        if (query.BaleStatus.HasValue)
        {
            var baleStatus = query.BaleStatus.Value;
            q = q.Where(l => l.Publications.Any(p => p.Status == baleStatus));
        }

        q = ApplySorting(q, query.SortBy, query.SortDescending);

        var totalCount = await q.CountAsync();

        var items = await q
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(AdProjections.ListItem)
            .ToListAsync();

        await FillBaleAggregatesAsync(items);

        return new PagedResponse<AdListingListItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<AdListingDetailsDto?> GetByIdAsync(Guid id)
    {
        var listing = await LoadForDetailsAsync(id);
        return listing == null ? null : MapDetails(listing);
    }

    public async Task<AdListingDetailsDto> CreateAsync(CreateAdListingDto dto, string? actorUserId, AdStatusChangedBy changedBy = AdStatusChangedBy.Admin)
    {
        await ValidateReferencesAsync(dto);

        var code = await GenerateUniqueCodeAsync();
        var slug = await EnsureUniqueSlugAsync(BuildListingSlug(dto.Title, code), null);

        var listing = new AdListing
        {
            Id = Guid.NewGuid(),
            Code = code,
            Slug = slug,
            Title = dto.Title.Trim(),
            CategoryId = dto.CategoryId,
            SubCategoryId = dto.SubCategoryId,
            Type = dto.Type,
            ServiceDefinitionId = dto.ServiceDefinitionId,
            Summary = dto.Summary,
            Description = dto.Description ?? string.Empty,
            FeaturedImageUrl = dto.FeaturedImageUrl,
            Status = AdStatus.Draft,
            IsFeatured = dto.IsFeatured,
            IsContactPhonePublic = dto.IsContactPhonePublic,
            ValidFrom = ToUtc(dto.ValidFrom),
            ExpiresAt = ToUtc(dto.ExpiresAt),
            Province = dto.Province,
            CityId = dto.CityId,
            Region = dto.Region,
            Neighborhood = dto.Neighborhood,
            ApproximateAddress = dto.ApproximateAddress,
            AdvertiserName = dto.AdvertiserName,
            PublicPhone = dto.PublicPhone,
            BaleUsername = NormalizeBaleUsername(dto.BaleUsername),
            InternalContactName = dto.InternalContactName,
            InternalPhone = dto.InternalPhone,
            InternalFollowUpName = dto.InternalFollowUpName,
            InternalExtension = dto.InternalExtension,
            InternalNotes = dto.InternalNotes,
            CreatedByUserId = actorUserId,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.AdListings.Add(listing);
        ApplyDetails(listing, dto);
        ApplyDuties(listing, dto.Duties);
        ApplyImages(listing, dto.Images);

        AddStatusHistory(listing, null, AdStatus.Draft, null, actorUserId, changedBy);

        await _context.SaveChangesAsync();

        var created = await LoadForDetailsAsync(listing.Id);
        return MapDetails(created!);
    }

    /// <summary>
    /// ثبت آگهی توسط کاربر عادی. فقط فیلدهای عمومی از ورودی پذیرفته می‌شوند و
    /// تمام فیلدهای مدیریتی (وضعیت، ویژه، SEO، نامک، اطلاعات تماس داخلی) توسط سرور تعیین می‌گردند.
    /// مالک آگهی از کاربر احرازشده گرفته می‌شود و آگهی پس از ثبت به وضعیت «در انتظار تأیید» می‌رود.
    /// </summary>
    public async Task<AdMyListingItemDto> CreateMyListingAsync(
        CreateMyAdListingDto dto,
        string actorUserId,
        IReadOnlyCollection<AdType> allowedTypes)
    {
        if (string.IsNullOrWhiteSpace(actorUserId))
        {
            throw new InvalidOperationException("برای ثبت آگهی باید وارد حساب کاربری خود شوید.");
        }

        if (allowedTypes == null || !allowedTypes.Contains(dto.Type))
        {
            throw new InvalidOperationException("این نوع آگهی برای نقش کاربری شما مجاز نیست.");
        }

        // اعتبارسنجی سمت سرور دسته‌بندی: دستهٔ انتخابی باید متعلق به یکی از انواع آگهی مجازِ نقش کاربر باشد
        // و با نوع آگهی ارسالی مطابقت داشته باشد؛ زیردسته هم باید فرزند همان دسته باشد.
        var category = await _context.AdCategories
            .AsNoTracking()
            .Where(c => c.Id == dto.CategoryId)
            .Select(c => new { c.Id, c.AdType })
            .FirstOrDefaultAsync();

        if (category == null)
        {
            throw new InvalidOperationException("دسته‌بندی انتخاب‌شده یافت نشد.");
        }

        if (category.AdType == null || !allowedTypes.Contains(category.AdType.Value) || category.AdType.Value != dto.Type)
        {
            throw new InvalidOperationException("دسته‌بندی انتخاب‌شده برای نقش کاربری شما مجاز نیست.");
        }

        if (dto.SubCategoryId.HasValue)
        {
            var subCategory = await _context.AdCategories
                .AsNoTracking()
                .Where(c => c.Id == dto.SubCategoryId.Value)
                .Select(c => new { c.Id, c.ParentId })
                .FirstOrDefaultAsync();

            if (subCategory == null || subCategory.ParentId != category.Id)
            {
                throw new InvalidOperationException("زیردسته انتخاب‌شده معتبر نیست.");
            }
        }

        // نگاشت به DTO کامل با مقادیر مدیریتیِ امن؛ هیچ فیلد حساسی از کاربر پذیرفته نمی‌شود.
        var createDto = new CreateAdListingDto
        {
            Title = dto.Title,
            Slug = null,
            CategoryId = dto.CategoryId,
            SubCategoryId = dto.SubCategoryId,
            Type = dto.Type,
            Summary = dto.Summary,
            Description = dto.Description ?? string.Empty,
            FeaturedImageUrl = null,
            IsFeatured = false,
            IsContactPhonePublic = dto.IsContactPhonePublic,
            ValidFrom = null,
            ExpiresAt = null,
            Province = dto.Province,
            CityId = dto.CityId,
            Region = dto.Region,
            AdvertiserName = dto.AdvertiserName,
            PublicPhone = dto.PublicPhone,
            BaleUsername = dto.BaleUsername,
            EmploymentDetail = dto.EmploymentDetail,
            CareRecipientDetail = dto.CareRecipientDetail,
            ServiceDetail = dto.ServiceDetail
        };

        var created = await CreateAsync(createDto, actorUserId, AdStatusChangedBy.User);

        // بدون انتشار خودکار؛ ورود به صف بررسی ادمین با همان منطق فعلی.
        var submitted = await SubmitForApprovalAsync(created.Id, actorUserId, AdStatusChangedBy.User);

        return new AdMyListingItemDto
        {
            Id = submitted.Id,
            Code = submitted.Code,
            Slug = submitted.Slug,
            Title = submitted.Title,
            Type = submitted.Type,
            CategoryId = submitted.CategoryId,
            CategoryTitle = submitted.CategoryTitle,
            SubCategoryId = submitted.SubCategoryId,
            SubCategoryTitle = submitted.SubCategoryTitle,
            Status = submitted.Status,
            RejectionReason = submitted.RejectionReason,
            CreatedAt = submitted.CreatedAt,
            PublishedAt = submitted.PublishedAt,
            ExpiresAt = submitted.ExpiresAt
        };
    }

    public async Task<PagedResponse<AdMyListingItemDto>> GetMyListingsAsync(string userId, AdMyListingQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.AdListings
            .AsNoTracking()
            .Where(l => !l.IsDeleted && l.CreatedByUserId == userId);

        if (query.Status.HasValue) q = q.Where(l => l.Status == query.Status.Value);

        var totalCount = await q.CountAsync();

        var items = await q
            .OrderByDescending(l => l.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(AdProjections.MyListItem)
            .ToListAsync();

        return new PagedResponse<AdMyListingItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<AdListingDetailsDto> UpdateAsync(Guid id, UpdateAdListingDto dto, string? actorUserId)
    {
        var listing = await LoadForDetailsAsync(id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        if (listing.IsDeleted)
        {
            throw new InvalidOperationException("این آگهی حذف شده است.");
        }

        await ValidateReferencesAsync(dto);

        listing.Title = dto.Title.Trim();
        listing.CategoryId = dto.CategoryId;
        listing.SubCategoryId = dto.SubCategoryId;
        listing.Type = dto.Type;
        listing.ServiceDefinitionId = dto.ServiceDefinitionId;
        listing.Summary = dto.Summary;
        listing.Description = dto.Description ?? string.Empty;
        listing.FeaturedImageUrl = dto.FeaturedImageUrl;
        listing.IsFeatured = dto.IsFeatured;
        listing.IsContactPhonePublic = dto.IsContactPhonePublic;
        listing.ValidFrom = ToUtc(dto.ValidFrom);
        listing.ExpiresAt = ToUtc(dto.ExpiresAt);
        listing.Province = dto.Province;
        listing.CityId = dto.CityId;
        listing.Region = dto.Region;
        listing.Neighborhood = dto.Neighborhood;
        listing.ApproximateAddress = dto.ApproximateAddress;
        listing.AdvertiserName = dto.AdvertiserName;
        listing.PublicPhone = dto.PublicPhone;
        listing.BaleUsername = NormalizeBaleUsername(dto.BaleUsername);
        listing.InternalContactName = dto.InternalContactName;
        listing.InternalPhone = dto.InternalPhone;
        listing.InternalFollowUpName = dto.InternalFollowUpName;
        listing.InternalExtension = dto.InternalExtension;
        listing.InternalNotes = dto.InternalNotes;
        listing.UpdatedByUserId = actorUserId;
        listing.UpdatedAt = DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(dto.Slug) && dto.Slug != listing.Slug)
        {
            var previousSlug = listing.Slug;
            var newSlug = await EnsureUniqueSlugAsync(AdHelpers.BuildSlug(dto.Slug, listing.Code), listing.Id);
            if (!string.Equals(newSlug, previousSlug, StringComparison.OrdinalIgnoreCase))
            {
                listing.Slug = newSlug;

                // اگر آگهی قبلاً منتشر شده، آدرس قدیمی نباید ۴۰۴ شود؛ ریدایرکت ۳۰۱ به نامک جدید ثبت می‌شود.
                if (listing.PublishedAt != null)
                {
                    await RecordSlugRedirectAsync(previousSlug, listing.CityId, newSlug);
                }
            }
        }

        ApplyDetails(listing, dto);
        ReplaceDuties(listing, dto.Duties);
        ReplaceImages(listing, dto.Images);

        await _context.SaveChangesAsync();

        return MapDetails(listing);
    }

    public async Task DeleteAsync(Guid id, string? actorUserId)
    {
        var listing = await _context.AdListings.FirstOrDefaultAsync(l => l.Id == id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        listing.IsDeleted = true;
        listing.Status = AdStatus.Archived;
        listing.UpdatedByUserId = actorUserId;
        listing.UpdatedAt = DateTime.UtcNow;

        await CancelPendingPublicationsAsync(id);

        AddStatusHistory(listing, listing.Status, AdStatus.Archived, "حذف توسط مدیر", actorUserId, AdStatusChangedBy.Admin);

        await _context.SaveChangesAsync();
    }

    public Task<AdListingDetailsDto> SubmitForApprovalAsync(Guid id, string? actorUserId, AdStatusChangedBy changedBy = AdStatusChangedBy.Admin) =>
        TransitionAsync(id, AdStatus.PendingApproval, null, actorUserId, changedBy);

    public async Task<AdListingDetailsDto> ApproveAsync(Guid id, string? actorUserId)
    {
        var listing = await LoadForDetailsAsync(id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        var from = listing.Status;
        listing.Status = AdStatus.Approved;
        listing.RejectionReason = null;
        listing.ApprovedAt = DateTime.UtcNow;
        listing.UpdatedByUserId = actorUserId;
        listing.UpdatedAt = DateTime.UtcNow;

        AddStatusHistory(listing, from, AdStatus.Approved, null, actorUserId, AdStatusChangedBy.Admin);

        await _context.SaveChangesAsync();
        return MapDetails(listing);
    }

    public async Task<AdListingDetailsDto> RejectAsync(Guid id, string reason, string? actorUserId)
    {
        var listing = await LoadForDetailsAsync(id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        var from = listing.Status;
        listing.Status = AdStatus.Rejected;
        listing.RejectionReason = reason;
        listing.UpdatedByUserId = actorUserId;
        listing.UpdatedAt = DateTime.UtcNow;

        AddStatusHistory(listing, from, AdStatus.Rejected, reason, actorUserId, AdStatusChangedBy.Admin);

        await _context.SaveChangesAsync();
        return MapDetails(listing);
    }

    public Task<AdListingDetailsDto> ChangeStatusAsync(Guid id, AdStatus status, string? reason, string? actorUserId) =>
        TransitionAsync(id, status, reason, actorUserId, AdStatusChangedBy.Admin);

    public async Task<AdListingDetailsDto> PublishAsync(Guid id, string? actorUserId)
    {
        var listing = await LoadForDetailsAsync(id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        if (listing.IsDeleted)
        {
            throw new InvalidOperationException("آگهی حذف‌شده قابل انتشار نیست.");
        }

        if (listing.Status != AdStatus.Approved && listing.Status != AdStatus.Published)
        {
            throw new InvalidOperationException("فقط آگهی تأییدشده قابل انتشار در سایت است.");
        }

        var from = listing.Status;
        var now = DateTime.UtcNow;

        listing.Status = AdStatus.Published;
        listing.PublishedAt ??= now;
        listing.ValidFrom ??= now;
        listing.ExpiresAt ??= now.AddDays(30);
        listing.UpdatedByUserId = actorUserId;
        listing.UpdatedAt = now;

        AddStatusHistory(listing, from, AdStatus.Published, null, actorUserId, AdStatusChangedBy.Admin);

        await _context.SaveChangesAsync();
        return MapDetails(listing);
    }

    public async Task<AdListingDetailsDto> UnpublishAsync(Guid id, string? actorUserId)
    {
        var listing = await LoadForDetailsAsync(id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        if (listing.Status != AdStatus.Published)
        {
            throw new InvalidOperationException("فقط آگهی منتشرشده قابل لغو انتشار است.");
        }

        listing.Status = AdStatus.Approved;
        listing.UpdatedByUserId = actorUserId;
        listing.UpdatedAt = DateTime.UtcNow;

        AddStatusHistory(listing, AdStatus.Published, AdStatus.Approved, "لغو انتشار در سایت", actorUserId, AdStatusChangedBy.Admin);

        await _context.SaveChangesAsync();
        return MapDetails(listing);
    }

    public async Task<AdListingDetailsDto> RenewAsync(Guid id, RenewAdListingDto dto, string? actorUserId)
    {
        var listing = await LoadForDetailsAsync(id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        var now = DateTime.UtcNow;
        DateTime newExpiry;

        if (dto.NewExpiresAt.HasValue)
        {
            newExpiry = ToUtc(dto.NewExpiresAt.Value)!.Value;
        }
        else if (dto.ExtendDays.HasValue && dto.ExtendDays.Value > 0)
        {
            var basis = listing.ExpiresAt.HasValue && listing.ExpiresAt.Value > now ? listing.ExpiresAt.Value : now;
            newExpiry = basis.AddDays(dto.ExtendDays.Value);
        }
        else
        {
            var basis = listing.ExpiresAt.HasValue && listing.ExpiresAt.Value > now ? listing.ExpiresAt.Value : now;
            newExpiry = basis.AddDays(30);
        }

        var from = listing.Status;
        listing.ExpiresAt = newExpiry;
        listing.LastRenewedAt = now;
        listing.RenewCount += 1;
        listing.UpdatedByUserId = actorUserId;
        listing.UpdatedAt = now;

        if (listing.Status == AdStatus.Expired)
        {
            listing.Status = AdStatus.Published;
            listing.PublishedAt ??= now;
        }

        if (from != listing.Status)
        {
            AddStatusHistory(listing, from, listing.Status, "تمدید اعتبار آگهی", actorUserId, AdStatusChangedBy.Admin);
        }

        await _context.SaveChangesAsync();
        return MapDetails(listing);
    }

    public async Task<AdListingDetailsDto> DuplicateAsync(Guid id, string? newTitle, string? actorUserId)
    {
        var source = await LoadForDetailsAsync(id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        var code = await GenerateUniqueCodeAsync();
        var title = string.IsNullOrWhiteSpace(newTitle) ? $"{source.Title} (کپی)" : newTitle!.Trim();
        var slug = await EnsureUniqueSlugAsync(BuildListingSlug(title, code), null);

        var copy = new AdListing
        {
            Id = Guid.NewGuid(),
            Code = code,
            Slug = slug,
            Title = title,
            CategoryId = source.CategoryId,
            SubCategoryId = source.SubCategoryId,
            Type = source.Type,
            ServiceDefinitionId = source.ServiceDefinitionId,
            Summary = source.Summary,
            Description = source.Description,
            FeaturedImageUrl = source.FeaturedImageUrl,
            Status = AdStatus.Draft,
            IsFeatured = false,
            IsContactPhonePublic = source.IsContactPhonePublic,
            ValidFrom = null,
            ExpiresAt = null,
            Province = source.Province,
            CityId = source.CityId,
            Region = source.Region,
            Neighborhood = source.Neighborhood,
            ApproximateAddress = source.ApproximateAddress,
            AdvertiserName = source.AdvertiserName,
            PublicPhone = source.PublicPhone,
            BaleUsername = source.BaleUsername,
            InternalContactName = source.InternalContactName,
            InternalPhone = source.InternalPhone,
            InternalFollowUpName = source.InternalFollowUpName,
            InternalExtension = source.InternalExtension,
            InternalNotes = source.InternalNotes,
            CreatedByUserId = actorUserId,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.AdListings.Add(copy);

        CopyDetails(source, copy);

        foreach (var duty in source.Duties)
        {
            copy.Duties.Add(new AdDuty { DutyType = duty.DutyType, CustomText = duty.CustomText });
        }

        foreach (var image in source.Images)
        {
            copy.Images.Add(new AdImage
            {
                Url = image.Url,
                Alt = image.Alt,
                DisplayOrder = image.DisplayOrder,
                IsPrimary = image.IsPrimary,
                CreatedAt = DateTime.UtcNow
            });
        }

        AddStatusHistory(copy, null, AdStatus.Draft, "کپی از آگهی " + source.Code, actorUserId, AdStatusChangedBy.Admin);

        await _context.SaveChangesAsync();

        var created = await LoadForDetailsAsync(copy.Id);
        return MapDetails(created!);
    }

    public async Task<AdListingDetailsDto> DisableImmediatelyAsync(Guid id, string? reason, string? actorUserId)
    {
        var listing = await LoadForDetailsAsync(id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        var from = listing.Status;
        listing.Status = AdStatus.Archived;
        listing.UpdatedByUserId = actorUserId;
        listing.UpdatedAt = DateTime.UtcNow;

        await CancelPendingPublicationsAsync(id);

        AddStatusHistory(listing, from, AdStatus.Archived, reason ?? "غیرفعال‌سازی فوری", actorUserId, AdStatusChangedBy.Admin);

        await _context.SaveChangesAsync();
        return MapDetails(listing);
    }

    public async Task<int> ExpireDueListingsAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var due = await _context.AdListings
            .Where(l => !l.IsDeleted &&
                        l.Status == AdStatus.Published &&
                        l.ExpiresAt != null &&
                        l.ExpiresAt <= now)
            .ToListAsync(cancellationToken);

        if (due.Count == 0)
        {
            return 0;
        }

        foreach (var listing in due)
        {
            listing.Status = AdStatus.Expired;
            listing.UpdatedAt = now;
            AddStatusHistory(listing, AdStatus.Published, AdStatus.Expired, "انقضای خودکار اعتبار", null, AdStatusChangedBy.System);
        }

        await _context.SaveChangesAsync(cancellationToken);
        return due.Count;
    }

    // ================= Helpers =================

    private async Task<AdListingDetailsDto> TransitionAsync(
        Guid id,
        AdStatus status,
        string? reason,
        string? actorUserId,
        AdStatusChangedBy changedBy)
    {
        var listing = await LoadForDetailsAsync(id)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        var from = listing.Status;
        listing.Status = status;
        listing.UpdatedByUserId = actorUserId;
        listing.UpdatedAt = DateTime.UtcNow;

        if (status == AdStatus.Approved)
        {
            listing.ApprovedAt = DateTime.UtcNow;
        }

        if (status == AdStatus.Rejected)
        {
            listing.RejectionReason = reason;
        }

        AddStatusHistory(listing, from, status, reason, actorUserId, changedBy);

        await _context.SaveChangesAsync();
        return MapDetails(listing);
    }

    private async Task<AdListing?> LoadForDetailsAsync(Guid id)
    {
        return await _context.AdListings
            .Include(l => l.Category)
            .Include(l => l.SubCategory)
            .Include(l => l.ServiceDefinition)
            .Include(l => l.City)
            .Include(l => l.EmploymentDetail)
            .Include(l => l.CareRecipientDetail)
            .Include(l => l.ServiceDetail)
            .Include(l => l.EquipmentDetail)
            .Include(l => l.CooperationDetail)
            .Include(l => l.Duties)
            .Include(l => l.Images)
            .Include(l => l.StatusHistory).ThenInclude(h => h.ActorUser)
            .FirstOrDefaultAsync(l => l.Id == id);
    }

    private async Task ValidateReferencesAsync(CreateAdListingDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
        {
            throw new InvalidOperationException("عنوان آگهی الزامی است.");
        }

        if (!await _context.AdCategories.AnyAsync(c => c.Id == dto.CategoryId))
        {
            throw new InvalidOperationException("دسته‌بندی انتخاب‌شده یافت نشد.");
        }

        if (dto.SubCategoryId.HasValue && !await _context.AdCategories.AnyAsync(c => c.Id == dto.SubCategoryId.Value))
        {
            throw new InvalidOperationException("زیردسته انتخاب‌شده یافت نشد.");
        }

        if (dto.ServiceDefinitionId.HasValue &&
            !await _context.ServiceDefinitions.AnyAsync(s => s.Id == dto.ServiceDefinitionId.Value))
        {
            throw new InvalidOperationException("خدمت انتخاب‌شده یافت نشد.");
        }

        if (dto.CityId.HasValue)
        {
            var city = await _context.Cities
                .AsNoTracking()
                .Where(c => c.Id == dto.CityId.Value)
                .Select(c => new { c.Province })
                .FirstOrDefaultAsync();

            if (city == null)
            {
                throw new InvalidOperationException("شهر انتخاب‌شده یافت نشد.");
            }

            // اعتبارسنجی تعلق شهر به استان: در صورت ارسال هر دو مقدار، باید با استان واقعی شهر مطابقت داشته باشد.
            if (!string.IsNullOrWhiteSpace(dto.Province) &&
                !string.IsNullOrWhiteSpace(city.Province) &&
                !string.Equals(city.Province.Trim(), dto.Province.Trim(), StringComparison.Ordinal))
            {
                throw new InvalidOperationException("شهر انتخاب‌شده متعلق به استان انتخاب‌شده نیست.");
            }
        }

        if (dto.ValidFrom.HasValue && dto.ExpiresAt.HasValue && dto.ExpiresAt.Value <= dto.ValidFrom.Value)
        {
            throw new InvalidOperationException("تاریخ پایان اعتبار باید بعد از تاریخ شروع باشد.");
        }
    }

    private async Task<string> GenerateUniqueCodeAsync()
    {
        for (var attempt = 0; attempt < 60; attempt++)
        {
            var candidate = Random.Shared.Next(10000, 999999).ToString(CultureInfo.InvariantCulture);
            if (!await _context.AdListings.AnyAsync(l => l.Code == candidate))
            {
                return candidate;
            }
        }

        return DateTime.UtcNow.Ticks.ToString(CultureInfo.InvariantCulture);
    }

    /// <summary>
    /// ساخت نامک آگهی بر پایهٔ عنوان آگهی به‌همراه کد یکتای آگهی.
    /// نام شهر در نامک نمی‌آید؛ چون شهر به‌صورت سگمنت جداگانه و انگلیسی در آدرس ظاهر
    /// می‌شود (‎/ads/{شهر-انگلیسی}/{نامک}) و نامک دوم باید فقط عنوان و کد را داشته باشد.
    /// </summary>
    private static string BuildListingSlug(string title, string code) =>
        AdHelpers.BuildSlug(title, code);

    /// <summary>
    /// سگمنت انگلیسی شهر برای ساختار آدرس دوسگمنتی آگهی.
    /// در نبود شهر از مقدار پیش‌فرض «iran» استفاده می‌شود تا ساختار دوسگمنتی همیشه حفظ شود.
    /// </summary>
    private async Task<string> ResolveCitySegmentAsync(int? cityId)
    {
        if (!cityId.HasValue) return "iran";

        var englishSlug = await _context.Cities
            .Where(c => c.Id == cityId.Value)
            .Select(c => c.EnglishSlug)
            .FirstOrDefaultAsync();

        return string.IsNullOrWhiteSpace(englishSlug) ? "iran" : englishSlug!.Trim();
    }

    /// <summary>
    /// ثبت/به‌روزرسانی ریدایرکت ۳۰۱ داخلی از آدرس قدیمی آگهی به نامک جدید.
    /// هم آدرس تک‌سگمنتی قدیمی (‎/ads/{نامک}) و هم آدرس دوسگمنتی پیشین
    /// (‎/ads/{شهر}/{نامک}) به مقصد جدید هدایت می‌شوند تا هیچ لینک ایندکس‌شده‌ای ۴۰۴ نشود.
    /// </summary>
    private async Task RecordSlugRedirectAsync(string oldSlug, int? cityId, string newSlug)
    {
        var citySegment = await ResolveCitySegmentAsync(cityId);
        var toPath = NormalizeRedirectPath($"/ads/{citySegment}/{newSlug}");
        if (string.IsNullOrWhiteSpace(toPath)) return;

        var fromPaths = new[]
        {
            NormalizeRedirectPath($"/ads/{oldSlug}"),
            NormalizeRedirectPath($"/ads/{citySegment}/{oldSlug}")
        };

        foreach (var fromPath in fromPaths)
        {
            if (string.IsNullOrWhiteSpace(fromPath)) continue;
            if (string.Equals(fromPath, toPath, StringComparison.OrdinalIgnoreCase)) continue;
            await UpsertSlugRedirectAsync(fromPath, toPath);
        }
    }

    /// <summary>
    /// درج/به‌روزرسانی یک ریدایرکت ۳۰۱ با تضمین زنده بودن مقصد و جلوگیری از حلقه و زنجیرهٔ چندمرحله‌ای.
    /// </summary>
    private async Task UpsertSlugRedirectAsync(string fromPath, string toPath)
    {
        // نامک جدید اکنون آدرس زندهٔ همین آگهی است؛ اگر خودش مبدأ ریدایرکت فعال بوده، غیرفعال می‌شود.
        var liveSource = await _context.SeoRedirects.FirstOrDefaultAsync(r => r.FromPath == toPath && r.IsActive);
        if (liveSource != null)
        {
            liveSource.IsActive = false;
            liveSource.UpdatedAt = DateTime.UtcNow;
        }

        // بررسی حلقه: با دنبال کردن زنجیرهٔ فعال از مقصد، اگر به مبدأ برسیم ریدایرکت ثبت نمی‌شود.
        var visited = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { fromPath, toPath };
        var cursor = toPath;
        for (var hop = 0; hop < 20; hop++)
        {
            var next = await _context.SeoRedirects
                .AsNoTracking()
                .Where(r => r.FromPath == cursor && r.IsActive && r.FromPath != toPath)
                .Select(r => r.ToPath)
                .FirstOrDefaultAsync();

            if (string.IsNullOrWhiteSpace(next) || string.Equals(next, cursor, StringComparison.OrdinalIgnoreCase)) break;
            if (string.Equals(next, fromPath, StringComparison.OrdinalIgnoreCase)) return; // حلقه → ثبت نکن
            if (!visited.Add(next)) break; // حلقه در بخش دیگری از زنجیره
            cursor = next;
        }

        toPath = cursor;

        // جمع‌کردن زنجیره: هر ریدایرکتی که مقصدش «مبدأ» است مستقیماً به مقصد نهایی هدایت می‌شود
        // تا هیچ زنجیرهٔ چندمرحله‌ای یا ریدایرکت میانی باقی نماند.
        var chainedSources = await _context.SeoRedirects
            .Where(r => r.ToPath == fromPath && r.IsActive && r.FromPath != fromPath && r.FromPath != toPath)
            .ToListAsync();
        foreach (var chainedSource in chainedSources)
        {
            chainedSource.ToPath = toPath;
            chainedSource.UpdatedAt = DateTime.UtcNow;
        }

        var existing = await _context.SeoRedirects.FirstOrDefaultAsync(r => r.FromPath == fromPath);
        if (existing != null)
        {
            existing.ToPath = toPath;
            existing.StatusCode = 301;
            existing.IsActive = true;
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
                Notes = "تغییر خودکار نامک آگهی",
                CreatedAt = DateTime.UtcNow
            });
        }
    }

    private static string NormalizeRedirectPath(string value)
    {
        var raw = (value ?? string.Empty).Trim();
        if (raw.Length == 0) return string.Empty;
        if (!raw.StartsWith('/')) raw = "/" + raw;
        return "/" + raw.Trim('/');
    }

    private async Task<string> EnsureUniqueSlugAsync(string baseSlug, Guid? excludeId)
    {
        var slug = baseSlug;
        var suffix = 1;

        while (await _context.AdListings.AnyAsync(l =>
                   l.Slug == slug && (!excludeId.HasValue || l.Id != excludeId.Value)))
        {
            suffix++;
            slug = $"{baseSlug}-{suffix}";
        }

        return slug;
    }

    private async Task CancelPendingPublicationsAsync(Guid adListingId)
    {
        var pending = await _context.AdPublications
            .Where(p => p.AdListingId == adListingId &&
                        (p.Status == AdBaleDeliveryStatus.Scheduled ||
                         p.Status == AdBaleDeliveryStatus.Queued ||
                         p.Status == AdBaleDeliveryStatus.ReadyForSchedule))
            .ToListAsync();

        foreach (var publication in pending)
        {
            publication.Status = AdBaleDeliveryStatus.Cancelled;
            publication.UpdatedAt = DateTime.UtcNow;
            publication.NextAttemptAtUtc = null;
        }
    }

    private async Task FillBaleAggregatesAsync(List<AdListingListItemDto> items)
    {
        if (items.Count == 0)
        {
            return;
        }

        var ids = items.Select(i => i.Id).ToList();

        var publications = await _context.AdPublications
            .AsNoTracking()
            .Where(p => ids.Contains(p.AdListingId))
            .Select(p => new { p.AdListingId, p.Status })
            .ToListAsync();

        var grouped = publications.GroupBy(p => p.AdListingId).ToDictionary(g => g.Key, g => g.ToList());

        foreach (var item in items)
        {
            if (grouped.TryGetValue(item.Id, out var list))
            {
                item.PublicationCount = list.Count;
                item.BaleStatus = ResolveAggregateStatus(list.Select(x => x.Status));
            }
            else
            {
                item.PublicationCount = 0;
                item.BaleStatus = AdBaleDeliveryStatus.None;
            }
        }
    }

    private static AdBaleDeliveryStatus ResolveAggregateStatus(IEnumerable<AdBaleDeliveryStatus> statuses)
    {
        var set = statuses.ToHashSet();
        if (set.Count == 0) return AdBaleDeliveryStatus.None;
        if (set.Contains(AdBaleDeliveryStatus.Sending)) return AdBaleDeliveryStatus.Sending;
        if (set.Contains(AdBaleDeliveryStatus.Queued)) return AdBaleDeliveryStatus.Queued;
        if (set.Contains(AdBaleDeliveryStatus.Scheduled)) return AdBaleDeliveryStatus.Scheduled;
        if (set.Contains(AdBaleDeliveryStatus.Sent)) return AdBaleDeliveryStatus.Sent;
        if (set.Contains(AdBaleDeliveryStatus.Failed)) return AdBaleDeliveryStatus.Failed;
        if (set.Contains(AdBaleDeliveryStatus.ReadyForSchedule)) return AdBaleDeliveryStatus.ReadyForSchedule;
        return AdBaleDeliveryStatus.Cancelled;
    }

    private static IQueryable<AdListing> ApplySorting(IQueryable<AdListing> query, string? sortBy, bool descending)
    {
        return (sortBy?.ToLowerInvariant()) switch
        {
            "title" => descending ? query.OrderByDescending(l => l.Title) : query.OrderBy(l => l.Title),
            "code" => descending ? query.OrderByDescending(l => l.Code) : query.OrderBy(l => l.Code),
            "publishedat" => descending ? query.OrderByDescending(l => l.PublishedAt) : query.OrderBy(l => l.PublishedAt),
            "expiresat" => descending ? query.OrderByDescending(l => l.ExpiresAt) : query.OrderBy(l => l.ExpiresAt),
            "viewcount" or "views" => descending ? query.OrderByDescending(l => l.ViewCount) : query.OrderBy(l => l.ViewCount),
            "updatedat" => descending ? query.OrderByDescending(l => l.UpdatedAt) : query.OrderBy(l => l.UpdatedAt),
            _ => descending ? query.OrderByDescending(l => l.CreatedAt) : query.OrderBy(l => l.CreatedAt)
        };
    }

    private static DateTime? ToUtc(DateTime? value)
    {
        if (!value.HasValue) return null;
        return value.Value.Kind == DateTimeKind.Utc
            ? value.Value
            : DateTime.SpecifyKind(value.Value, DateTimeKind.Utc);
    }

    /// <summary>نام کاربری بله را نرمال می‌کند (حذف @ ابتدایی و لینک‌های احتمالی) و در صورت خالی بودن مقدار null برمی‌گرداند.</summary>
    private static string? NormalizeBaleUsername(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        var atIndex = trimmed.LastIndexOf('@');
        if (atIndex >= 0) trimmed = trimmed[(atIndex + 1)..];
        trimmed = trimmed.Trim('/');
        var slashIndex = trimmed.LastIndexOf('/');
        if (slashIndex >= 0) trimmed = trimmed[(slashIndex + 1)..];
        return string.IsNullOrWhiteSpace(trimmed) ? null : trimmed.TrimStart('@');
    }

    private void AddStatusHistory(
        AdListing listing,
        AdStatus? from,
        AdStatus to,
        string? reason,
        string? actorUserId,
        AdStatusChangedBy changedBy)
    {
        var history = new AdStatusHistory
        {
            AdListingId = listing.Id,
            FromStatus = from,
            ToStatus = to,
            Reason = reason,
            ActorUserId = actorUserId,
            ChangedBy = changedBy,
            ChangedAt = DateTime.UtcNow
        };

        listing.StatusHistory.Add(history);

        // ثبت صریح به‌عنوان Added تا EF به‌دلیل مقدار پیش‌فرض کلید Guid آن را موجود فرض نکند.
        _context.Add(history);
    }

    private void ApplyDetails(AdListing listing, CreateAdListingDto dto)
    {
        // Employment
        if (dto.EmploymentDetail == null)
        {
            if (listing.EmploymentDetail != null)
            {
                _context.AdEmploymentDetails.Remove(listing.EmploymentDetail);
                listing.EmploymentDetail = null;
            }
        }
        else
        {
            var d = listing.EmploymentDetail ??= new AdEmploymentDetail { AdListingId = listing.Id };
            d.JobTitle = dto.EmploymentDetail.JobTitle;
            d.RequiredCount = dto.EmploymentDetail.RequiredCount;
            d.GenderRequirement = dto.EmploymentDetail.GenderRequirement;
            d.MinAge = dto.EmploymentDetail.MinAge;
            d.MaxAge = dto.EmploymentDetail.MaxAge;
            d.EducationLevel = dto.EmploymentDetail.EducationLevel;
            d.FieldOfStudy = dto.EmploymentDetail.FieldOfStudy;
            d.ProfessionalCertificate = dto.EmploymentDetail.ProfessionalCertificate;
            d.WorkExperience = dto.EmploymentDetail.WorkExperience;
            d.Skills = dto.EmploymentDetail.Skills;
            d.CooperationType = dto.EmploymentDetail.CooperationType;
            d.WorkingDays = dto.EmploymentDetail.WorkingDays;
            d.ShiftStartTime = dto.EmploymentDetail.ShiftStartTime;
            d.ShiftEndTime = dto.EmploymentDetail.ShiftEndTime;
            d.AccommodationProvided = dto.EmploymentDetail.AccommodationProvided;
            d.InsuranceProvided = dto.EmploymentDetail.InsuranceProvided;
            d.Benefits = dto.EmploymentDetail.Benefits;
            d.SalaryType = dto.EmploymentDetail.SalaryType;
            d.MinSalary = dto.EmploymentDetail.MinSalary;
            d.MaxSalary = dto.EmploymentDetail.MaxSalary;
            d.SalaryUnit = dto.EmploymentDetail.SalaryUnit;
            d.ExtraNotes = dto.EmploymentDetail.ExtraNotes;
        }

        // CareRecipient
        if (dto.CareRecipientDetail == null)
        {
            if (listing.CareRecipientDetail != null)
            {
                _context.AdCareRecipientDetails.Remove(listing.CareRecipientDetail);
                listing.CareRecipientDetail = null;
            }
        }
        else
        {
            var d = listing.CareRecipientDetail ??= new AdCareRecipientDetail { AdListingId = listing.Id };
            d.RecipientType = dto.CareRecipientDetail.RecipientType;
            d.Gender = dto.CareRecipientDetail.Gender;
            d.ApproximateAge = dto.CareRecipientDetail.ApproximateAge;
            d.ConsciousnessLevel = dto.CareRecipientDetail.ConsciousnessLevel;
            d.MobilityStatus = dto.CareRecipientDetail.MobilityStatus;
            d.CanWalk = dto.CareRecipientDetail.CanWalk;
            d.NeedsWheelchair = dto.CareRecipientDetail.NeedsWheelchair;
            d.NeedsBedCare = dto.CareRecipientDetail.NeedsBedCare;
            d.NeedsDiaper = dto.CareRecipientDetail.NeedsDiaper;
            d.NutritionStatus = dto.CareRecipientDetail.NutritionStatus;
            d.CognitiveStatus = dto.CareRecipientDetail.CognitiveStatus;
            d.HasAlzheimerOrDementia = dto.CareRecipientDetail.HasAlzheimerOrDementia;
            d.NeedsNightCare = dto.CareRecipientDetail.NeedsNightCare;
            d.NeedsSpecializedCare = dto.CareRecipientDetail.NeedsSpecializedCare;
            d.RecipientCount = dto.CareRecipientDetail.RecipientCount;
            d.ExtraNotes = dto.CareRecipientDetail.ExtraNotes;
        }

        // Service
        if (dto.ServiceDetail == null)
        {
            if (listing.ServiceDetail != null)
            {
                _context.AdServiceDetails.Remove(listing.ServiceDetail);
                listing.ServiceDetail = null;
            }
        }
        else
        {
            var d = listing.ServiceDetail ??= new AdServiceDetail { AdListingId = listing.Id };
            d.ServiceType = dto.ServiceDetail.ServiceType;
            d.ServicePlace = dto.ServiceDetail.ServicePlace;
            d.RequiredDate = ToUtc(dto.ServiceDetail.RequiredDate);
            d.RequiredTime = dto.ServiceDetail.RequiredTime;
            d.SessionCount = dto.ServiceDetail.SessionCount;
            d.PatientStatus = dto.ServiceDetail.PatientStatus;
            d.RequiredEquipment = dto.ServiceDetail.RequiredEquipment;
            d.PaymentType = dto.ServiceDetail.PaymentType;
            d.ExtraNotes = dto.ServiceDetail.ExtraNotes;
        }

        // Equipment
        if (dto.EquipmentDetail == null)
        {
            if (listing.EquipmentDetail != null)
            {
                _context.AdEquipmentDetails.Remove(listing.EquipmentDetail);
                listing.EquipmentDetail = null;
            }
        }
        else
        {
            var d = listing.EquipmentDetail ??= new AdEquipmentDetail { AdListingId = listing.Id };
            d.ProductName = dto.EquipmentDetail.ProductName;
            d.Brand = dto.EquipmentDetail.Brand;
            d.Model = dto.EquipmentDetail.Model;
            d.Condition = dto.EquipmentDetail.Condition;
            d.TransactionType = dto.EquipmentDetail.TransactionType;
            d.Price = dto.EquipmentDetail.Price;
            d.IsRentable = dto.EquipmentDetail.IsRentable;
            d.RentDuration = dto.EquipmentDetail.RentDuration;
            d.DeliveryTerms = dto.EquipmentDetail.DeliveryTerms;
            d.ExtraNotes = dto.EquipmentDetail.ExtraNotes;
        }

        // Cooperation
        if (dto.CooperationDetail == null)
        {
            if (listing.CooperationDetail != null)
            {
                _context.AdCooperationDetails.Remove(listing.CooperationDetail);
                listing.CooperationDetail = null;
            }
        }
        else
        {
            var d = listing.CooperationDetail ??= new AdCooperationDetail { AdListingId = listing.Id };
            d.CenterName = dto.CooperationDetail.CenterName;
            d.CenterType = dto.CooperationDetail.CenterType;
            d.LicenseNumber = dto.CooperationDetail.LicenseNumber;
            d.CooperationKind = dto.CooperationDetail.CooperationKind;
            d.ActivityScope = dto.CooperationDetail.ActivityScope;
            d.ServicesOffered = dto.CooperationDetail.ServicesOffered;
            d.Capacity = dto.CooperationDetail.Capacity;
            d.ContactPhone = dto.CooperationDetail.ContactPhone;
            d.Website = dto.CooperationDetail.Website;
            d.ExtraNotes = dto.CooperationDetail.ExtraNotes;
        }
    }

    private static void CopyDetails(AdListing source, AdListing target)
    {
        if (source.EmploymentDetail != null)
        {
            var s = source.EmploymentDetail;
            target.EmploymentDetail = new AdEmploymentDetail
            {
                AdListingId = target.Id,
                JobTitle = s.JobTitle,
                RequiredCount = s.RequiredCount,
                GenderRequirement = s.GenderRequirement,
                MinAge = s.MinAge,
                MaxAge = s.MaxAge,
                EducationLevel = s.EducationLevel,
                FieldOfStudy = s.FieldOfStudy,
                ProfessionalCertificate = s.ProfessionalCertificate,
                WorkExperience = s.WorkExperience,
                Skills = s.Skills,
                CooperationType = s.CooperationType,
                WorkingDays = s.WorkingDays,
                ShiftStartTime = s.ShiftStartTime,
                ShiftEndTime = s.ShiftEndTime,
                AccommodationProvided = s.AccommodationProvided,
                InsuranceProvided = s.InsuranceProvided,
                Benefits = s.Benefits,
                SalaryType = s.SalaryType,
                MinSalary = s.MinSalary,
                MaxSalary = s.MaxSalary,
                SalaryUnit = s.SalaryUnit,
                ExtraNotes = s.ExtraNotes
            };
        }

        if (source.CareRecipientDetail != null)
        {
            var s = source.CareRecipientDetail;
            target.CareRecipientDetail = new AdCareRecipientDetail
            {
                AdListingId = target.Id,
                RecipientType = s.RecipientType,
                Gender = s.Gender,
                ApproximateAge = s.ApproximateAge,
                ConsciousnessLevel = s.ConsciousnessLevel,
                MobilityStatus = s.MobilityStatus,
                CanWalk = s.CanWalk,
                NeedsWheelchair = s.NeedsWheelchair,
                NeedsBedCare = s.NeedsBedCare,
                NeedsDiaper = s.NeedsDiaper,
                NutritionStatus = s.NutritionStatus,
                CognitiveStatus = s.CognitiveStatus,
                HasAlzheimerOrDementia = s.HasAlzheimerOrDementia,
                NeedsNightCare = s.NeedsNightCare,
                NeedsSpecializedCare = s.NeedsSpecializedCare,
                RecipientCount = s.RecipientCount,
                ExtraNotes = s.ExtraNotes
            };
        }

        if (source.ServiceDetail != null)
        {
            var s = source.ServiceDetail;
            target.ServiceDetail = new AdServiceDetail
            {
                AdListingId = target.Id,
                ServiceType = s.ServiceType,
                ServicePlace = s.ServicePlace,
                RequiredDate = s.RequiredDate,
                RequiredTime = s.RequiredTime,
                SessionCount = s.SessionCount,
                PatientStatus = s.PatientStatus,
                RequiredEquipment = s.RequiredEquipment,
                PaymentType = s.PaymentType,
                ExtraNotes = s.ExtraNotes
            };
        }

        if (source.EquipmentDetail != null)
        {
            var s = source.EquipmentDetail;
            target.EquipmentDetail = new AdEquipmentDetail
            {
                AdListingId = target.Id,
                ProductName = s.ProductName,
                Brand = s.Brand,
                Model = s.Model,
                Condition = s.Condition,
                TransactionType = s.TransactionType,
                Price = s.Price,
                IsRentable = s.IsRentable,
                RentDuration = s.RentDuration,
                DeliveryTerms = s.DeliveryTerms,
                ExtraNotes = s.ExtraNotes
            };
        }

        if (source.CooperationDetail != null)
        {
            var s = source.CooperationDetail;
            target.CooperationDetail = new AdCooperationDetail
            {
                AdListingId = target.Id,
                CenterName = s.CenterName,
                CenterType = s.CenterType,
                LicenseNumber = s.LicenseNumber,
                CooperationKind = s.CooperationKind,
                ActivityScope = s.ActivityScope,
                ServicesOffered = s.ServicesOffered,
                Capacity = s.Capacity,
                ContactPhone = s.ContactPhone,
                Website = s.Website,
                ExtraNotes = s.ExtraNotes
            };
        }
    }

    private void ApplyDuties(AdListing listing, List<AdDutyInputDto> duties)
    {
        foreach (var duty in duties)
        {
            var entity = new AdDuty
            {
                AdListingId = listing.Id,
                DutyType = duty.DutyType,
                CustomText = duty.CustomText
            };

            listing.Duties.Add(entity);
            _context.Add(entity);
        }
    }

    private void ReplaceDuties(AdListing listing, List<AdDutyInputDto> duties)
    {
        _context.AdDuties.RemoveRange(listing.Duties);
        listing.Duties.Clear();
        ApplyDuties(listing, duties);
    }

    private void ApplyImages(AdListing listing, List<AdImageInputDto> images)
    {
        foreach (var image in images)
        {
            var entity = new AdImage
            {
                AdListingId = listing.Id,
                Url = image.Url,
                Alt = image.Alt,
                DisplayOrder = image.DisplayOrder,
                IsPrimary = image.IsPrimary,
                CreatedAt = DateTime.UtcNow
            };

            listing.Images.Add(entity);
            _context.Add(entity);
        }
    }

    private void ReplaceImages(AdListing listing, List<AdImageInputDto> images)
    {
        _context.AdImages.RemoveRange(listing.Images);
        listing.Images.Clear();
        ApplyImages(listing, images);
    }

    private static AdListingDetailsDto MapDetails(AdListing l)
    {
        var dto = new AdListingDetailsDto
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
            SubCategoryId = l.SubCategoryId,
            SubCategoryTitle = l.SubCategory?.Title,
            ServiceDefinitionId = l.ServiceDefinitionId,
            ServiceDefinitionTitle = l.ServiceDefinition?.Title,
            FeaturedImageUrl = l.FeaturedImageUrl,
            Status = l.Status,
            IsFeatured = l.IsFeatured,
            IsContactPhonePublic = l.IsContactPhonePublic,
            RejectionReason = l.RejectionReason,
            ValidFrom = l.ValidFrom,
            ExpiresAt = l.ExpiresAt,
            ApprovedAt = l.ApprovedAt,
            PublishedAt = l.PublishedAt,
            LastRenewedAt = l.LastRenewedAt,
            RenewCount = l.RenewCount,
            Province = l.Province,
            CityId = l.CityId,
            CityName = l.City?.Name,
            Region = l.Region,
            Neighborhood = l.Neighborhood,
            ApproximateAddress = l.ApproximateAddress,
            AdvertiserName = l.AdvertiserName,
            PublicPhone = l.PublicPhone,
            BaleUsername = l.BaleUsername,
            InternalContactName = l.InternalContactName,
            InternalPhone = l.InternalPhone,
            InternalFollowUpName = l.InternalFollowUpName,
            InternalExtension = l.InternalExtension,
            InternalNotes = l.InternalNotes,
            ViewCount = l.ViewCount,
            ContactRequestCount = l.ContactRequestCount,
            IsDeleted = l.IsDeleted,
            CreatedAt = l.CreatedAt,
            UpdatedAt = l.UpdatedAt,
            CreatedByUserId = l.CreatedByUserId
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

        dto.StatusHistory = l.StatusHistory
            .OrderByDescending(h => h.ChangedAt)
            .Select(h => new AdStatusHistoryDto
            {
                Id = h.Id,
                FromStatus = h.FromStatus,
                ToStatus = h.ToStatus,
                Reason = h.Reason,
                ActorUserId = h.ActorUserId,
                ActorName = h.ActorUser == null
                    ? null
                    : string.Join(" ", new[] { h.ActorUser.FirstName, h.ActorUser.LastName }.Where(x => !string.IsNullOrWhiteSpace(x))),
                ChangedBy = h.ChangedBy,
                ChangedAt = h.ChangedAt
            })
            .ToList();

        return dto;
    }
}
