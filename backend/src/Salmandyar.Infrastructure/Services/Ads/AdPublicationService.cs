using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// مدیریت Outbox انتشار آگهی در بله.
/// وضعیت سایت و وضعیت انتشار بله کاملاً مستقل هستند و برای هر مقصد یک رکورد جدا نگهداری می‌شود.
/// </summary>
public class AdPublicationService : IAdPublicationService
{
    private const int MaxBatchSize = 50;
    private static readonly TimeSpan MinSendInterval = TimeSpan.FromSeconds(2);

    private readonly ApplicationDbContext _context;
    private readonly IAdBaleClient _baleClient;
    private readonly IAdBaleMessageComposer _composer;
    private readonly ILogger<AdPublicationService> _logger;

    public AdPublicationService(
        ApplicationDbContext context,
        IAdBaleClient baleClient,
        IAdBaleMessageComposer composer,
        ILogger<AdPublicationService> logger)
    {
        _context = context;
        _baleClient = baleClient;
        _composer = composer;
        _logger = logger;
    }

    public async Task<List<AdPublicationDto>> GetForListingAsync(Guid adListingId)
    {
        return await _context.AdPublications
            .AsNoTracking()
            .Where(p => p.AdListingId == adListingId)
            .OrderByDescending(p => p.CreatedAt)
            .Select(MapExpression)
            .ToListAsync();
    }

    public async Task<PagedResponse<AdPublicationDto>> GetPagedAsync(AdPublicationQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.AdPublications.AsNoTracking().AsQueryable();

        if (query.AdListingId.HasValue) q = q.Where(p => p.AdListingId == query.AdListingId.Value);
        if (query.Destination.HasValue) q = q.Where(p => p.Destination == query.Destination.Value);
        if (query.Status.HasValue) q = q.Where(p => p.Status == query.Status.Value);
        if (query.ScheduledFrom.HasValue) q = q.Where(p => p.ScheduledAtUtc >= query.ScheduledFrom.Value);
        if (query.ScheduledTo.HasValue) q = q.Where(p => p.ScheduledAtUtc <= query.ScheduledTo.Value);

        q = query.SortDescending ? q.OrderByDescending(p => p.CreatedAt) : q.OrderBy(p => p.CreatedAt);

        var totalCount = await q.CountAsync();

        var items = await q
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(MapExpression)
            .ToListAsync();

        return new PagedResponse<AdPublicationDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<List<AdPublicationDto>> ScheduleAsync(Guid adListingId, ScheduleAdPublicationDto dto, string? actorUserId)
    {
        if (!dto.PublishToChannel && !dto.PublishToGroup)
        {
            throw new InvalidOperationException("حداقل یک مقصد انتشار (کانال یا گروه) را انتخاب کنید.");
        }

        var listing = await LoadListingForComposeAsync(adListingId)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        if (listing.IsDeleted || (listing.Status != AdStatus.Approved && listing.Status != AdStatus.Published))
        {
            throw new InvalidOperationException("فقط آگهی تأییدشده یا منتشرشده قابل زمان‌بندی انتشار در بله است.");
        }

        var settings = await GetSettingsAsync();

        var scheduledAtUtc = ConvertIranLocalToUtc(dto.ScheduledAtLocal);
        if (scheduledAtUtc <= DateTime.UtcNow.AddMinutes(-1))
        {
            throw new InvalidOperationException("زمان انتشار باید در آینده باشد.");
        }

        var messageText = string.IsNullOrWhiteSpace(dto.MessageText)
            ? _composer.Compose(listing, settings, await ResolveTemplateAsync(listing), settings.PublicSiteBaseUrl)
            : dto.MessageText!.Trim();

        var results = new List<AdPublication>();

        if (dto.PublishToChannel)
        {
            results.Add(await UpsertPublicationAsync(listing, settings, AdPublicationDestination.Channel, settings.ChannelId, messageText, scheduledAtUtc, AdBaleDeliveryStatus.Scheduled, actorUserId));
        }

        if (dto.PublishToGroup)
        {
            results.Add(await UpsertPublicationAsync(listing, settings, AdPublicationDestination.Group, settings.GroupId, messageText, scheduledAtUtc, AdBaleDeliveryStatus.Scheduled, actorUserId));
        }

        await _context.SaveChangesAsync();

        return results.Select(MapToDto).ToList();
    }

    public async Task<List<AdPublicationDto>> PublishNowAsync(Guid adListingId, PublishAdPublicationNowDto dto, string? actorUserId)
    {
        if (!dto.PublishToChannel && !dto.PublishToGroup)
        {
            throw new InvalidOperationException("حداقل یک مقصد انتشار (کانال یا گروه) را انتخاب کنید.");
        }

        var listing = await LoadListingForComposeAsync(adListingId)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        if (listing.IsDeleted || (listing.Status != AdStatus.Approved && listing.Status != AdStatus.Published))
        {
            throw new InvalidOperationException("فقط آگهی تأییدشده یا منتشرشده قابل انتشار در بله است.");
        }

        var settings = await GetSettingsAsync();

        var template = dto.TemplateId.HasValue
            ? await _context.AdBaleTemplates.AsNoTracking().FirstOrDefaultAsync(t => t.Id == dto.TemplateId.Value)
            : await ResolveTemplateAsync(listing);

        var messageText = string.IsNullOrWhiteSpace(dto.MessageText)
            ? _composer.Compose(listing, settings, template, settings.PublicSiteBaseUrl)
            : dto.MessageText!.Trim();

        var now = DateTime.UtcNow;
        var results = new List<AdPublication>();

        if (dto.PublishToChannel)
        {
            results.Add(await UpsertPublicationAsync(listing, settings, AdPublicationDestination.Channel, settings.ChannelId, messageText, now, AdBaleDeliveryStatus.Queued, actorUserId));
        }

        if (dto.PublishToGroup)
        {
            results.Add(await UpsertPublicationAsync(listing, settings, AdPublicationDestination.Group, settings.GroupId, messageText, now, AdBaleDeliveryStatus.Queued, actorUserId));
        }

        await _context.SaveChangesAsync();

        // ارسال آنی: بدون انتظار برای Worker، همان لحظه اقدام به ارسال می‌شود.
        foreach (var publication in results)
        {
            await SendSingleAsync(publication, settings, CancellationToken.None);
        }

        return results.Select(MapToDto).ToList();
    }

    public async Task<AdPublicationDto> UpdateScheduleAsync(Guid publicationId, UpdateAdPublicationScheduleDto dto, string? actorUserId)
    {
        var publication = await _context.AdPublications.FirstOrDefaultAsync(p => p.Id == publicationId)
            ?? throw new KeyNotFoundException("رکورد انتشار یافت نشد.");

        if (publication.Status == AdBaleDeliveryStatus.Sent)
        {
            throw new InvalidOperationException("این انتشار قبلاً ارسال شده است و قابل ویرایش نیست.");
        }

        if (dto.ScheduledAtLocal.HasValue)
        {
            var utc = ConvertIranLocalToUtc(dto.ScheduledAtLocal.Value);
            if (utc <= DateTime.UtcNow.AddMinutes(-1))
            {
                throw new InvalidOperationException("زمان انتشار باید در آینده باشد.");
            }

            publication.ScheduledAtUtc = utc;
        }

        if (dto.MessageText != null)
        {
            publication.MessageText = string.IsNullOrWhiteSpace(dto.MessageText) ? null : dto.MessageText.Trim();
        }

        publication.Status = AdBaleDeliveryStatus.Scheduled;
        publication.NextAttemptAtUtc = null;
        publication.LastError = null;
        publication.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return MapToDto(publication);
    }

    public async Task<AdPublicationDto> CancelAsync(Guid publicationId, string? reason, string? actorUserId)
    {
        var publication = await _context.AdPublications.FirstOrDefaultAsync(p => p.Id == publicationId)
            ?? throw new KeyNotFoundException("رکورد انتشار یافت نشد.");

        if (publication.Status == AdBaleDeliveryStatus.Sent)
        {
            throw new InvalidOperationException("انتشار ارسال‌شده قابل لغو نیست.");
        }

        publication.Status = AdBaleDeliveryStatus.Cancelled;
        publication.NextAttemptAtUtc = null;
        publication.LastError = string.IsNullOrWhiteSpace(reason) ? publication.LastError : reason;
        publication.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return MapToDto(publication);
    }

    public async Task<AdPublicationDto> RetryAsync(Guid publicationId, string? actorUserId)
    {
        var publication = await _context.AdPublications.FirstOrDefaultAsync(p => p.Id == publicationId)
            ?? throw new KeyNotFoundException("رکورد انتشار یافت نشد.");

        if (publication.Status == AdBaleDeliveryStatus.Sent)
        {
            throw new InvalidOperationException("این انتشار قبلاً با موفقیت ارسال شده است.");
        }

        var now = DateTime.UtcNow;
        publication.Status = AdBaleDeliveryStatus.Scheduled;
        publication.AttemptCount = 0;
        publication.ScheduledAtUtc = now;
        publication.NextAttemptAtUtc = null;
        publication.LastError = null;
        publication.UpdatedAt = now;

        await _context.SaveChangesAsync();
        return MapToDto(publication);
    }

    public async Task<AdPublicationDto> SendNowAsync(Guid publicationId, string? actorUserId)
    {
        var publication = await _context.AdPublications.FirstOrDefaultAsync(p => p.Id == publicationId)
            ?? throw new KeyNotFoundException("رکورد انتشار یافت نشد.");

        if (publication.Status == AdBaleDeliveryStatus.Sent)
        {
            throw new InvalidOperationException("این انتشار قبلاً با موفقیت ارسال شده است.");
        }

        var now = DateTime.UtcNow;
        publication.Status = AdBaleDeliveryStatus.Queued;
        publication.ScheduledAtUtc = now;
        publication.NextAttemptAtUtc = null;
        publication.LastError = null;
        publication.UpdatedAt = now;

        await _context.SaveChangesAsync();
        return MapToDto(publication);
    }

    public async Task<AdPublicationPreviewDto> PreviewAsync(AdPublicationPreviewRequestDto dto)
    {
        var listing = await LoadListingForComposeAsync(dto.AdListingId)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        var settings = await GetSettingsAsync();

        AdBaleTemplate? template = null;
        if (dto.TemplateId.HasValue)
        {
            template = await _context.AdBaleTemplates
                .AsNoTracking()
                .FirstOrDefaultAsync(t => t.Id == dto.TemplateId.Value);
        }
        else
        {
            template = await ResolveTemplateAsync(listing);
        }

        var text = !string.IsNullOrWhiteSpace(dto.MessageTextOverride)
            ? dto.MessageTextOverride!.Trim()
            : _composer.Compose(listing, settings, template, settings.PublicSiteBaseUrl);

        return new AdPublicationPreviewDto
        {
            MessageText = text,
            TemplateId = template?.Id,
            TemplateTitle = template?.Title
        };
    }

    public async Task<int> ProcessDuePublicationsAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var due = await _context.AdPublications
            .Include(p => p.AdListing)
            .Where(p => (p.Status == AdBaleDeliveryStatus.Scheduled || p.Status == AdBaleDeliveryStatus.Queued) &&
                        p.ScheduledAtUtc != null &&
                        p.ScheduledAtUtc <= now &&
                        (p.NextAttemptAtUtc == null || p.NextAttemptAtUtc <= now))
            .OrderBy(p => p.ScheduledAtUtc)
            .Take(MaxBatchSize)
            .ToListAsync(cancellationToken);

        if (due.Count == 0)
        {
            return 0;
        }

        var settings = await GetSettingsAsync();
        var processed = 0;

        foreach (var publication in due)
        {
            if (cancellationToken.IsCancellationRequested)
            {
                break;
            }

            await SendSingleAsync(publication, settings, cancellationToken);
            processed++;

            if (processed < due.Count)
            {
                try
                {
                    await Task.Delay(MinSendInterval, cancellationToken);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
            }
        }

        return processed;
    }

    // ================= Sending =================

    private async Task SendSingleAsync(AdPublication publication, AdBaleSettings settings, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        publication.Status = AdBaleDeliveryStatus.Sending;
        publication.UpdatedAt = now;
        publication.AttemptCount += 1;
        await _context.SaveChangesAsync(cancellationToken);

        AdBaleSendResult result;

        if (settings.DryRun || string.IsNullOrWhiteSpace(settings.BotToken) || string.IsNullOrWhiteSpace(publication.TargetChatId))
        {
            result = new AdBaleSendResult
            {
                Success = true,
                ExternalMessageId = "dry-run",
                Error = null
            };
        }
        else
        {
            var text = publication.MessageText ?? string.Empty;
            var listing = publication.AdListing;

            if (settings.SendFeaturedImage && !string.IsNullOrWhiteSpace(listing.FeaturedImageUrl) && text.Length <= 1000)
            {
                result = await _baleClient.SendPhotoAsync(settings.BotToken!, publication.TargetChatId!, listing.FeaturedImageUrl!, text, cancellationToken);
            }
            else
            {
                result = await _baleClient.SendMessageAsync(settings.BotToken!, publication.TargetChatId!, text, cancellationToken);
            }
        }

        var updatedAt = DateTime.UtcNow;
        publication.UpdatedAt = updatedAt;

        if (result.Success)
        {
            publication.Status = AdBaleDeliveryStatus.Sent;
            publication.SentAtUtc = updatedAt;
            publication.NextAttemptAtUtc = null;
            publication.LastError = null;
            publication.ExternalMessageId = result.ExternalMessageId;
        }
        else if (result.IsTransient && publication.AttemptCount < publication.MaxAttempts)
        {
            publication.Status = AdBaleDeliveryStatus.Scheduled;
            publication.LastError = result.Error;
            var backoff = TimeSpan.FromMinutes(Math.Pow(2, publication.AttemptCount));
            publication.NextAttemptAtUtc = updatedAt.Add(backoff);
        }
        else
        {
            publication.Status = AdBaleDeliveryStatus.Failed;
            publication.NextAttemptAtUtc = null;
            publication.LastError = result.Error ?? "ارسال ناموفق بود";
        }

        await _context.SaveChangesAsync(cancellationToken);

        if (!result.Success)
        {
            _logger.LogWarning("Bale publication {PublicationId} failed: {Error}", publication.Id, publication.LastError);
        }
    }

    private async Task<AdPublication> UpsertPublicationAsync(
        AdListing listing,
        AdBaleSettings settings,
        AdPublicationDestination destination,
        string? targetChatId,
        string messageText,
        DateTime scheduledAtUtc,
        AdBaleDeliveryStatus status,
        string? actorUserId)
    {
        var existing = await _context.AdPublications
            .Where(p => p.AdListingId == listing.Id &&
                        p.Destination == destination &&
                        p.Status != AdBaleDeliveryStatus.Sent &&
                        p.Status != AdBaleDeliveryStatus.Sending)
            .OrderByDescending(p => p.CreatedAt)
            .FirstOrDefaultAsync();

        var key = $"{listing.Id:N}:{(int)destination}:{scheduledAtUtc:yyyyMMddHHmmss}";

        if (existing != null)
        {
            existing.TargetChatId = targetChatId;
            existing.MessageText = messageText;
            existing.ScheduledAtUtc = scheduledAtUtc;
            existing.Status = status;
            existing.NextAttemptAtUtc = null;
            existing.LastError = null;
            existing.AttemptCount = 0;
            existing.IdempotencyKey = key;
            existing.UpdatedAt = DateTime.UtcNow;
            existing.AdListing = listing;
            return existing;
        }

        var publication = new AdPublication
        {
            Id = Guid.NewGuid(),
            AdListingId = listing.Id,
            AdListing = listing,
            Destination = destination,
            Status = status,
            TargetChatId = targetChatId,
            MessageText = messageText,
            ScheduledAtUtc = scheduledAtUtc,
            AttemptCount = 0,
            MaxAttempts = 3,
            IdempotencyKey = key,
            CreatedByUserId = actorUserId,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.AdPublications.Add(publication);
        return publication;
    }

    // ================= Helpers =================

    private async Task<AdListing?> LoadListingForComposeAsync(Guid id)
    {
        return await _context.AdListings
            .Include(l => l.Category)
            .Include(l => l.SubCategory)
            .Include(l => l.City)
            .Include(l => l.EmploymentDetail)
            .Include(l => l.CareRecipientDetail)
            .Include(l => l.ServiceDetail)
            .Include(l => l.EquipmentDetail)
            .Include(l => l.CooperationDetail)
            .Include(l => l.Duties)
            .FirstOrDefaultAsync(l => l.Id == id);
    }

    private async Task<AdBaleTemplate?> ResolveTemplateAsync(AdListing listing)
    {
        return await _context.AdBaleTemplates
            .AsNoTracking()
            .Where(t => t.IsActive &&
                        (t.CategoryId == listing.CategoryId || t.AdType == listing.Type))
            .OrderByDescending(t => t.CategoryId == listing.CategoryId)
            .ThenByDescending(t => t.AdType == listing.Type)
            .ThenByDescending(t => t.IsDefault)
            .FirstOrDefaultAsync();
    }

    private async Task<AdBaleSettings> GetSettingsAsync()
    {
        var settings = await _context.AdBaleSettings.FirstOrDefaultAsync();
        if (settings == null)
        {
            settings = new AdBaleSettings { Id = 1, CreatedAt = DateTime.UtcNow };
            _context.AdBaleSettings.Add(settings);
            await _context.SaveChangesAsync();
        }

        return settings;
    }

    private static DateTime ConvertIranLocalToUtc(DateTime local)
    {
        var unspecified = DateTime.SpecifyKind(local, DateTimeKind.Unspecified);
        return TimeZoneInfo.ConvertTimeToUtc(unspecified, IranTimeZone.Value);
    }

    private static readonly Lazy<TimeZoneInfo> IranTimeZone = new(() =>
    {
        foreach (var id in new[] { "Asia/Tehran", "Iran Standard Time" })
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(id);
            }
            catch (TimeZoneNotFoundException)
            {
                // تلاش با شناسه بعدی
            }
            catch (InvalidTimeZoneException)
            {
                // تلاش با شناسه بعدی
            }
        }

        return TimeZoneInfo.CreateCustomTimeZone("Iran", TimeSpan.FromMinutes(210), "Iran", "Iran");
    });

    private static System.Linq.Expressions.Expression<Func<AdPublication, AdPublicationDto>> MapExpression =>
        p => new AdPublicationDto
        {
            Id = p.Id,
            AdListingId = p.AdListingId,
            AdCode = p.AdListing.Code,
            AdTitle = p.AdListing.Title,
            Destination = p.Destination,
            Status = p.Status,
            TargetChatId = p.TargetChatId,
            MessageText = p.MessageText,
            ScheduledAtUtc = p.ScheduledAtUtc,
            SentAtUtc = p.SentAtUtc,
            NextAttemptAtUtc = p.NextAttemptAtUtc,
            AttemptCount = p.AttemptCount,
            MaxAttempts = p.MaxAttempts,
            LastError = p.LastError,
            ExternalMessageId = p.ExternalMessageId,
            CreatedAt = p.CreatedAt,
            UpdatedAt = p.UpdatedAt
        };

    private static AdPublicationDto MapToDto(AdPublication p) => new()
    {
        Id = p.Id,
        AdListingId = p.AdListingId,
        AdCode = p.AdListing?.Code ?? string.Empty,
        AdTitle = p.AdListing?.Title ?? string.Empty,
        Destination = p.Destination,
        Status = p.Status,
        TargetChatId = p.TargetChatId,
        MessageText = p.MessageText,
        ScheduledAtUtc = p.ScheduledAtUtc,
        SentAtUtc = p.SentAtUtc,
        NextAttemptAtUtc = p.NextAttemptAtUtc,
        AttemptCount = p.AttemptCount,
        MaxAttempts = p.MaxAttempts,
        LastError = p.LastError,
        ExternalMessageId = p.ExternalMessageId,
        CreatedAt = p.CreatedAt,
        UpdatedAt = p.UpdatedAt
    };
}
