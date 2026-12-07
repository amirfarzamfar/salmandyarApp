using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت پروفایل و اعتبارسنجی ارائه‌دهندگان بازار.</summary>
public class MarketplaceProviderService : IMarketplaceProviderService
{
    private readonly ApplicationDbContext _context;
    private readonly IWebHostEnvironment _environment;

    public MarketplaceProviderService(ApplicationDbContext context, IWebHostEnvironment environment)
    {
        _context = context;
        _environment = environment;
    }

    public async Task<MarketplaceProviderDetailDto?> GetMyProviderAsync(string userId)
    {
        var provider = await LoadDetailByUserAsync(userId);
        return provider == null ? null : MapDetail(provider);
    }

    public async Task<MarketplaceProviderDetailDto> UpsertMyProviderAsync(string userId, UpsertMarketplaceProviderDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.DisplayName))
        {
            throw new InvalidOperationException("نام نمایشی ارائه‌دهنده الزامی است.");
        }

        var provider = await _context.MarketplaceProviderProfiles
            .Include(p => p.Verifications).ThenInclude(v => v.Documents)
            .FirstOrDefaultAsync(p => p.UserId == userId);

        var now = DateTime.UtcNow;

        if (provider == null)
        {
            provider = new MarketplaceProviderProfile
            {
                Id = Guid.NewGuid(),
                Kind = MarketplaceProviderKind.Individual,
                UserId = userId,
                Status = MarketplaceProviderStatus.Draft,
                CreatedAt = now,
                UpdatedAt = now
            };
            _context.MarketplaceProviderProfiles.Add(provider);
        }

        provider.DisplayName = dto.DisplayName.Trim();
        provider.Bio = dto.Bio;
        provider.Province = dto.Province;
        provider.City = dto.City;
        provider.ServiceRadiusKm = dto.ServiceRadiusKm;
        provider.ServiceAreasJson = MarketplaceHelpers.SerializeStringList(dto.ServiceAreas);
        provider.ContactPhone = dto.ContactPhone;
        provider.AvatarUrl = dto.AvatarUrl;
        provider.UpdatedAt = now;

        if (string.IsNullOrWhiteSpace(provider.Slug))
        {
            provider.Slug = await EnsureUniqueProviderSlugAsync(provider.DisplayName, provider.Id);
        }

        // ویرایش پروفایل، پروفایل تأییدشده را به بازبینی برمی‌گرداند تا مغایرت ایجاد نشود.
        if (provider.Status == MarketplaceProviderStatus.Verified)
        {
            provider.Status = MarketplaceProviderStatus.PendingReview;
        }

        await _context.SaveChangesAsync();

        return MapDetail(provider);
    }

    public async Task<MarketplaceProviderDetailDto> SubmitMyProviderAsync(string userId)
    {
        var provider = await LoadDetailByUserAsync(userId)
            ?? throw new KeyNotFoundException("پروفایل ارائه‌دهنده یافت نشد. ابتدا پروفایل را تکمیل کنید.");

        if (string.IsNullOrWhiteSpace(provider.DisplayName))
        {
            throw new InvalidOperationException("نام نمایشی ارائه‌دهنده الزامی است.");
        }

        var now = DateTime.UtcNow;
        AddHistory("Provider", provider.Id, provider.Status.ToString(), MarketplaceProviderStatus.PendingReview.ToString(), userId, "ارسال پروفایل برای بازبینی");

        provider.Status = MarketplaceProviderStatus.PendingReview;
        provider.SubmittedAt = now;
        provider.UpdatedAt = now;

        await _context.SaveChangesAsync();
        return MapDetail(provider);
    }

    public async Task<ProviderVerificationDocumentDto> AddVerificationDocumentAsync(
        string userId,
        SubmitVerificationDocumentDto meta,
        string fileName,
        string? contentType,
        long sizeBytes,
        Stream content)
    {
        var provider = await _context.MarketplaceProviderProfiles
            .Include(p => p.Verifications).ThenInclude(v => v.Documents)
            .FirstOrDefaultAsync(p => p.UserId == userId)
            ?? throw new KeyNotFoundException("پروفایل ارائه‌دهنده یافت نشد. ابتدا پروفایل را تکمیل کنید.");

        var verification = provider.Verifications.FirstOrDefault(v => v.Level == meta.Level);
        if (verification == null)
        {
            verification = new ProviderVerification
            {
                Id = Guid.NewGuid(),
                ProviderProfileId = provider.Id,
                Level = meta.Level,
                Status = ProviderVerificationStatus.Pending,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            provider.Verifications.Add(verification);
        }

        if (verification.Status is not ProviderVerificationStatus.Pending and not ProviderVerificationStatus.CorrectionRequired)
        {
            throw new InvalidOperationException("برای این سطح اعتبارسنجی امکان بارگذاری مدرک جدید در وضعیت فعلی وجود ندارد.");
        }

        var safeFileName = SanitizeFileName(fileName);
        var storagePath = await SaveFileAsync(content, safeFileName, verification.Id);

        var document = new ProviderVerificationDocument
        {
            Id = Guid.NewGuid(),
            ProviderVerificationId = verification.Id,
            DocumentType = string.IsNullOrWhiteSpace(meta.DocumentType) ? "سایر" : meta.DocumentType.Trim(),
            FileName = safeFileName,
            StoragePath = storagePath,
            ContentType = contentType,
            SizeBytes = sizeBytes,
            Status = ProviderDocumentStatus.Pending,
            ExpiresAt = meta.ExpiresAt,
            UploadedByUserId = userId,
            CreatedAt = DateTime.UtcNow
        };

        verification.Documents.Add(document);
        verification.Status = ProviderVerificationStatus.Pending;
        verification.UpdatedAt = DateTime.UtcNow;

        // هر بار بارگذاری مدرک، پروفایل آمادهٔ بازبینی می‌شود.
        if (provider.Status == MarketplaceProviderStatus.Draft)
        {
            provider.SubmittedAt = DateTime.UtcNow;
        }

        provider.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return MapDocument(document);
    }

    public async Task<PagedResponse<MarketplaceProviderDto>> GetPagedAsync(MarketplaceProviderQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceProviderProfiles.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(p => p.DisplayName.Contains(term) ||
                             (p.Slug != null && p.Slug.Contains(term)) ||
                             (p.City != null && p.City.Contains(term)));
        }

        if (query.Status.HasValue) q = q.Where(p => p.Status == query.Status.Value);
        if (query.Kind.HasValue) q = q.Where(p => p.Kind == query.Kind.Value);
        if (!string.IsNullOrWhiteSpace(query.City)) q = q.Where(p => p.City == query.City);

        var totalCount = await q.CountAsync();

        var items = await q
            .OrderByDescending(p => p.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        var counts = await GetPublishedListingCountsAsync(items.Select(p => p.Id).ToList());
        var dtos = items.Select(p => Map(p, counts.GetValueOrDefault(p.Id))).ToList();

        return new PagedResponse<MarketplaceProviderDto>
        {
            Items = dtos,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<MarketplaceProviderDetailDto?> GetByIdAsync(Guid id)
    {
        var provider = await LoadDetailAsync(id);
        return provider == null ? null : MapDetail(provider);
    }

    public async Task<MarketplaceProviderDetailDto?> GetDetailForAdminAsync(Guid id)
    {
        var provider = await LoadDetailAsync(id);
        return provider == null ? null : MapDetail(provider);
    }

    public async Task<MarketplaceProviderDto> UpdateStatusAsync(Guid id, UpdateProviderStatusDto dto, string actorUserId)
    {
        var provider = await _context.MarketplaceProviderProfiles
            .Include(p => p.Verifications)
            .FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("ارائه‌دهنده یافت نشد.");

        var from = provider.Status;
        provider.Status = dto.Status;
        provider.ReviewNote = dto.Note;
        provider.ReviewedByUserId = actorUserId;
        provider.ReviewedAt = DateTime.UtcNow;
        provider.UpdatedAt = DateTime.UtcNow;

        AddHistory("Provider", provider.Id, from.ToString(), dto.Status.ToString(), actorUserId, dto.Note);

        await _context.SaveChangesAsync();

        var counts = await GetPublishedListingCountsAsync(new List<Guid> { provider.Id });
        return Map(provider, counts.GetValueOrDefault(provider.Id));
    }

    public async Task<ProviderVerificationDto> ReviewVerificationAsync(
        Guid providerId,
        ProviderVerificationLevel level,
        ReviewVerificationDto dto,
        string actorUserId)
    {
        var provider = await _context.MarketplaceProviderProfiles
            .Include(p => p.Verifications).ThenInclude(v => v.Documents)
            .FirstOrDefaultAsync(p => p.Id == providerId)
            ?? throw new KeyNotFoundException("ارائه‌دهنده یافت نشد.");

        var verification = provider.Verifications.FirstOrDefault(v => v.Level == level);
        if (verification == null)
        {
            verification = new ProviderVerification
            {
                Id = Guid.NewGuid(),
                ProviderProfileId = provider.Id,
                Level = level,
                CreatedAt = DateTime.UtcNow
            };
            provider.Verifications.Add(verification);
        }

        var now = DateTime.UtcNow;
        var fromStatus = verification.Status;

        verification.Status = dto.Status;
        verification.Note = dto.Note;
        verification.ReviewedByUserId = actorUserId;
        verification.ReviewedAt = now;
        verification.ExpiresAt = dto.ExpiresAt;
        verification.UpdatedAt = now;

        var isVerified = dto.Status == ProviderVerificationStatus.Verified;

        switch (level)
        {
            case ProviderVerificationLevel.Identity:
                provider.IdentityVerified = isVerified;
                break;
            case ProviderVerificationLevel.Professional:
                provider.ProfessionalVerified = isVerified;
                break;
        }

        // در صورت تأیید، اسناد مرتبط نیز تأییدشده علامت می‌خورند.
        foreach (var document in verification.Documents)
        {
            document.Status = isVerified
                ? ProviderDocumentStatus.Approved
                : dto.Status switch
                {
                    ProviderVerificationStatus.Rejected => ProviderDocumentStatus.Rejected,
                    ProviderVerificationStatus.CorrectionRequired => ProviderDocumentStatus.CorrectionRequired,
                    _ => document.Status
                };
        }

        // وقتی هر دو سطح هویت و صلاحیت حرفه‌ای تأیید شوند، پروفایل به‌صورت خودکار تأیید می‌شود.
        if (provider.IdentityVerified && provider.ProfessionalVerified && provider.Status == MarketplaceProviderStatus.PendingReview)
        {
            AddHistory("Provider", provider.Id, provider.Status.ToString(), MarketplaceProviderStatus.Verified.ToString(), actorUserId, "تأیید خودکار پس از اعتبارسنجی سطوح");
            provider.Status = MarketplaceProviderStatus.Verified;
            provider.ReviewedAt = now;
            provider.ReviewedByUserId = actorUserId;
        }

        provider.UpdatedAt = now;

        AddHistory("Verification", verification.Id, fromStatus.ToString(), dto.Status.ToString(), actorUserId, dto.Note);

        await _context.SaveChangesAsync();

        return MapVerification(verification);
    }

    public async Task<MarketplaceProviderDetailDto?> GetByOrganizationAsync(int organizationId)
    {
        var provider = await _context.MarketplaceProviderProfiles
            .AsNoTracking()
            .Include(p => p.Verifications).ThenInclude(v => v.Documents)
            .FirstOrDefaultAsync(p => p.OrganizationId == organizationId);

        return provider == null ? null : MapDetail(provider);
    }

    public async Task<MarketplaceProviderDto> SyncFromOrganizationAsync(int organizationId)
    {
        var organization = await _context.Organizations
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == organizationId)
            ?? throw new KeyNotFoundException("سازمان یافت نشد.");

        var provider = await _context.MarketplaceProviderProfiles
            .FirstOrDefaultAsync(p => p.OrganizationId == organizationId);

        var now = DateTime.UtcNow;

        if (provider == null)
        {
            provider = new MarketplaceProviderProfile
            {
                Id = Guid.NewGuid(),
                Kind = MarketplaceProviderKind.Organization,
                OrganizationId = organizationId,
                Status = MarketplaceProviderStatus.Draft,
                CreatedAt = now,
                UpdatedAt = now
            };
            _context.MarketplaceProviderProfiles.Add(provider);
        }

        provider.DisplayName = organization.Name;
        provider.Province = organization.Province;
        provider.City = organization.City;
        provider.ContactPhone = organization.ContactPhone;
        provider.Bio = organization.Description;
        provider.UpdatedAt = now;

        if (string.IsNullOrWhiteSpace(provider.Slug))
        {
            provider.Slug = await EnsureUniqueProviderSlugAsync(
                string.IsNullOrWhiteSpace(organization.Slug) ? organization.Name : organization.Slug,
                provider.Id);
        }

        await _context.SaveChangesAsync();

        var counts = await GetPublishedListingCountsAsync(new List<Guid> { provider.Id });
        return Map(provider, counts.GetValueOrDefault(provider.Id));
    }

    // ================= Helpers =================

    private Task<MarketplaceProviderProfile?> LoadDetailByUserAsync(string userId) =>
        _context.MarketplaceProviderProfiles
            .AsNoTracking()
            .Include(p => p.Verifications).ThenInclude(v => v.Documents)
            .FirstOrDefaultAsync(p => p.UserId == userId);

    private Task<MarketplaceProviderProfile?> LoadDetailAsync(Guid id) =>
        _context.MarketplaceProviderProfiles
            .AsNoTracking()
            .Include(p => p.Verifications).ThenInclude(v => v.Documents)
            .FirstOrDefaultAsync(p => p.Id == id);

    private async Task<Dictionary<Guid, int>> GetPublishedListingCountsAsync(List<Guid> providerIds)
    {
        if (providerIds.Count == 0)
        {
            return new Dictionary<Guid, int>();
        }

        return await _context.ServiceListings
            .AsNoTracking()
            .Where(l => providerIds.Contains(l.ProviderProfileId) &&
                        !l.IsDeleted &&
                        l.Status == ServiceListingStatus.Published)
            .GroupBy(l => l.ProviderProfileId)
            .Select(g => new { ProviderProfileId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.ProviderProfileId, x => x.Count);
    }

    private async Task<string> EnsureUniqueProviderSlugAsync(string source, Guid excludeId)
    {
        var baseSlug = MarketplaceHelpers.Slugify(source, "provider");
        var slug = baseSlug;
        var suffix = 1;

        while (await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Slug == slug && p.Id != excludeId))
        {
            suffix++;
            slug = $"{baseSlug}-{suffix}";
        }

        return slug;
    }

    private async Task<string> SaveFileAsync(Stream content, string fileName, Guid verificationId)
    {
        var relativeFolder = Path.Combine("marketplace", "provider-verifications", verificationId.ToString());
        var absoluteFolder = Path.Combine(
            _environment.ContentRootPath,
            "App_Data",
            "patient-documents",
            relativeFolder);

        Directory.CreateDirectory(absoluteFolder);

        var extension = Path.GetExtension(fileName);
        var storedName = $"{Guid.NewGuid():N}{extension}";
        var absolutePath = Path.Combine(absoluteFolder, storedName);

        await using (var target = File.Create(absolutePath))
        {
            await content.CopyToAsync(target);
        }

        return Path.Combine(relativeFolder, storedName);
    }

    private static string SanitizeFileName(string fileName)
    {
        var name = string.IsNullOrWhiteSpace(fileName) ? "document" : Path.GetFileName(fileName.Trim());
        return string.IsNullOrWhiteSpace(name) ? "document" : name;
    }

    private void AddHistory(string entityType, Guid entityId, string? from, string to, string? actorUserId, string? reason)
    {
        var history = new MarketplaceStatusHistory
        {
            Id = Guid.NewGuid(),
            EntityType = entityType,
            EntityId = entityId,
            FromStatus = from,
            ToStatus = to,
            ActorUserId = actorUserId,
            Reason = reason,
            CreatedAt = DateTime.UtcNow
        };

        // ثبت صریح تا EF به‌دلیل مقدار پیش‌فرض کلید Guid آن را موجود فرض نکند.
        _context.Add(history);
    }

    private static MarketplaceProviderDto Map(MarketplaceProviderProfile provider, int publishedListingCount)
    {
        return new MarketplaceProviderDto
        {
            Id = provider.Id,
            Kind = provider.Kind,
            DisplayName = provider.DisplayName,
            Slug = provider.Slug,
            Bio = provider.Bio,
            Province = provider.Province,
            City = provider.City,
            ServiceRadiusKm = provider.ServiceRadiusKm,
            ServiceAreas = MarketplaceHelpers.DeserializeStringList(provider.ServiceAreasJson),
            ContactPhone = provider.ContactPhone,
            AvatarUrl = provider.AvatarUrl,
            Status = provider.Status,
            IdentityVerified = provider.IdentityVerified,
            ProfessionalVerified = provider.ProfessionalVerified,
            RatingAverage = provider.RatingAverage,
            RatingCount = provider.RatingCount,
            CompletedBookingsCount = provider.CompletedBookingsCount,
            PublishedListingCount = publishedListingCount,
            ReviewNote = provider.ReviewNote,
            UserId = provider.UserId,
            OrganizationId = provider.OrganizationId,
            CreatedAt = provider.CreatedAt,
            SubmittedAt = provider.SubmittedAt
        };
    }

    private static MarketplaceProviderDetailDto MapDetail(MarketplaceProviderProfile provider)
    {
        var dto = new MarketplaceProviderDetailDto
        {
            Id = provider.Id,
            Kind = provider.Kind,
            DisplayName = provider.DisplayName,
            Slug = provider.Slug,
            Bio = provider.Bio,
            Province = provider.Province,
            City = provider.City,
            ServiceRadiusKm = provider.ServiceRadiusKm,
            ServiceAreas = MarketplaceHelpers.DeserializeStringList(provider.ServiceAreasJson),
            ContactPhone = provider.ContactPhone,
            AvatarUrl = provider.AvatarUrl,
            Status = provider.Status,
            IdentityVerified = provider.IdentityVerified,
            ProfessionalVerified = provider.ProfessionalVerified,
            RatingAverage = provider.RatingAverage,
            RatingCount = provider.RatingCount,
            CompletedBookingsCount = provider.CompletedBookingsCount,
            ReviewNote = provider.ReviewNote,
            UserId = provider.UserId,
            OrganizationId = provider.OrganizationId,
            CreatedAt = provider.CreatedAt,
            SubmittedAt = provider.SubmittedAt
        };

        dto.Verifications = provider.Verifications
            .OrderBy(v => v.Level)
            .Select(MapVerification)
            .ToList();

        return dto;
    }

    private static ProviderVerificationDto MapVerification(ProviderVerification verification)
    {
        return new ProviderVerificationDto
        {
            Id = verification.Id,
            Level = verification.Level,
            Status = verification.Status,
            Note = verification.Note,
            ReviewedAt = verification.ReviewedAt,
            ExpiresAt = verification.ExpiresAt,
            Documents = verification.Documents
                .OrderByDescending(d => d.CreatedAt)
                .Select(MapDocument)
                .ToList()
        };
    }

    private static ProviderVerificationDocumentDto MapDocument(ProviderVerificationDocument document)
    {
        return new ProviderVerificationDocumentDto
        {
            Id = document.Id,
            DocumentType = document.DocumentType,
            FileName = document.FileName,
            Status = document.Status,
            ReviewNote = document.ReviewNote,
            ExpiresAt = document.ExpiresAt,
            CreatedAt = document.CreatedAt
        };
    }
}
