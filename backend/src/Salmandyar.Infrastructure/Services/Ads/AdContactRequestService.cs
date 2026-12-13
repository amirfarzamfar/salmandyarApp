using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// مدیریت درخواست‌های ارتباط کاربران با آگهی‌دهنده.
/// اطلاعات این فرم هرگز به‌صورت عمومی نمایش داده نمی‌شود.
/// </summary>
public class AdContactRequestService : IAdContactRequestService
{
    private readonly ApplicationDbContext _context;
    private readonly INotificationService _notificationService;
    private readonly ISmsNotificationDispatcher _smsNotificationDispatcher;

    public AdContactRequestService(
        ApplicationDbContext context,
        INotificationService notificationService,
        ISmsNotificationDispatcher smsNotificationDispatcher)
    {
        _context = context;
        _notificationService = notificationService;
        _smsNotificationDispatcher = smsNotificationDispatcher;
    }

    public async Task<AdContactRequestCreatedDto> SubmitAsync(CreateAdContactRequestDto dto, string? ipAddress, string? userAgent)
    {
        // تله ضد اسپم: در صورت پر بودن این فیلد، درخواست بی‌سر و صدا رد می‌شود.
        if (!string.IsNullOrWhiteSpace(dto.Honeypot))
        {
            throw new InvalidOperationException("درخواست نامعتبر است.");
        }

        var fullName = (dto.FullName ?? string.Empty).Trim();
        if (fullName.Length < 3)
        {
            throw new InvalidOperationException("نام و نام خانوادگی را کامل وارد کنید.");
        }

        var phone = NormalizePhone(dto.PhoneNumber);
        if (phone.Length < 10)
        {
            throw new InvalidOperationException("شماره تماس معتبر وارد کنید.");
        }

        var now = DateTime.UtcNow;

        var listing = await _context.AdListings
            .FirstOrDefaultAsync(l => l.Id == dto.AdListingId &&
                                      !l.IsDeleted &&
                                      l.Status == AdStatus.Published &&
                                      (l.ExpiresAt == null || l.ExpiresAt > now));

        if (listing == null)
        {
            throw new InvalidOperationException("آگهی موردنظر یافت نشد یا منقضی شده است.");
        }

        var recentCutoff = now.AddMinutes(-2);
        var duplicate = await _context.AdContactRequests.AnyAsync(r =>
            r.AdListingId == listing.Id &&
            r.PhoneNumber == phone &&
            r.CreatedAt >= recentCutoff);

        if (duplicate)
        {
            throw new InvalidOperationException("درخواست شما پیش‌تر ثبت شده است. لطفاً کمی بعد تلاش کنید.");
        }

        var request = new AdContactRequest
        {
            Id = Guid.NewGuid(),
            AdListingId = listing.Id,
            FullName = fullName,
            PhoneNumber = phone,
            Message = string.IsNullOrWhiteSpace(dto.Message) ? null : dto.Message!.Trim(),
            Status = AdContactRequestStatus.New,
            IpAddress = ipAddress,
            UserAgent = userAgent,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.AdContactRequests.Add(request);
        listing.ContactRequestCount += 1;

        await _context.SaveChangesAsync();

        await SafeNotifyInternalAsync(listing, request);

        await SafeDispatchContactRequestSmsAsync(listing, request);

        return new AdContactRequestCreatedDto
        {
            Id = request.Id,
            TrackingCode = BuildTrackingCode(request.Id)
        };
    }

    public async Task<PagedResponse<AdContactRequestDto>> GetPagedAsync(AdContactRequestQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.AdContactRequests
            .AsNoTracking()
            .AsQueryable();

        if (query.AdListingId.HasValue) q = q.Where(r => r.AdListingId == query.AdListingId.Value);
        if (query.Status.HasValue) q = q.Where(r => r.Status == query.Status.Value);
        if (query.CreatedFrom.HasValue) q = q.Where(r => r.CreatedAt >= query.CreatedFrom.Value);
        if (query.CreatedTo.HasValue) q = q.Where(r => r.CreatedAt <= query.CreatedTo.Value);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(r => r.FullName.Contains(term) ||
                             r.PhoneNumber.Contains(term) ||
                             r.AdListing.Code.Contains(term) ||
                             r.AdListing.Title.Contains(term));
        }

        q = (query.SortBy?.ToLowerInvariant()) switch
        {
            "status" => query.SortDescending ? q.OrderByDescending(r => r.Status) : q.OrderBy(r => r.Status),
            _ => query.SortDescending ? q.OrderByDescending(r => r.CreatedAt) : q.OrderBy(r => r.CreatedAt)
        };

        var totalCount = await q.CountAsync();

        var items = await q
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(r => new AdContactRequestDto
            {
                Id = r.Id,
                AdListingId = r.AdListingId,
                AdCode = r.AdListing.Code,
                AdTitle = r.AdListing.Title,
                FullName = r.FullName,
                PhoneNumber = r.PhoneNumber,
                Message = r.Message,
                Status = r.Status,
                InternalNote = r.InternalNote,
                AssignedToUserId = r.AssignedToUserId,
                AssignedToUserName = r.AssignedToUser == null
                    ? null
                    : (r.AssignedToUser.FirstName + " " + r.AssignedToUser.LastName),
                FollowedUpAt = r.FollowedUpAt,
                CreatedAt = r.CreatedAt,
                UpdatedAt = r.UpdatedAt
            })
            .ToListAsync();

        return new PagedResponse<AdContactRequestDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<AdContactRequestDto?> GetByIdAsync(Guid id)
    {
        return await _context.AdContactRequests
            .AsNoTracking()
            .Where(r => r.Id == id)
            .Select(r => new AdContactRequestDto
            {
                Id = r.Id,
                AdListingId = r.AdListingId,
                AdCode = r.AdListing.Code,
                AdTitle = r.AdListing.Title,
                FullName = r.FullName,
                PhoneNumber = r.PhoneNumber,
                Message = r.Message,
                Status = r.Status,
                InternalNote = r.InternalNote,
                AssignedToUserId = r.AssignedToUserId,
                AssignedToUserName = r.AssignedToUser == null
                    ? null
                    : (r.AssignedToUser.FirstName + " " + r.AssignedToUser.LastName),
                FollowedUpAt = r.FollowedUpAt,
                CreatedAt = r.CreatedAt,
                UpdatedAt = r.UpdatedAt
            })
            .FirstOrDefaultAsync();
    }

    public async Task<List<AdContactRequestDto>> GetForListingAsync(Guid adListingId)
    {
        return await _context.AdContactRequests
            .AsNoTracking()
            .Where(r => r.AdListingId == adListingId)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new AdContactRequestDto
            {
                Id = r.Id,
                AdListingId = r.AdListingId,
                AdCode = r.AdListing.Code,
                AdTitle = r.AdListing.Title,
                FullName = r.FullName,
                PhoneNumber = r.PhoneNumber,
                Message = r.Message,
                Status = r.Status,
                InternalNote = r.InternalNote,
                AssignedToUserId = r.AssignedToUserId,
                FollowedUpAt = r.FollowedUpAt,
                CreatedAt = r.CreatedAt,
                UpdatedAt = r.UpdatedAt
            })
            .ToListAsync();
    }

    public async Task<AdContactRequestDto> UpdateAsync(Guid id, UpdateAdContactRequestDto dto, string? actorUserId)
    {
        var request = await _context.AdContactRequests.FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("درخواست ارتباط یافت نشد.");

        if (dto.Status.HasValue)
        {
            request.Status = dto.Status.Value;
            if (dto.Status.Value is AdContactRequestStatus.Called or AdContactRequestStatus.Completed)
            {
                request.FollowedUpAt = DateTime.UtcNow;
            }
        }

        if (dto.InternalNote != null)
        {
            request.InternalNote = string.IsNullOrWhiteSpace(dto.InternalNote) ? null : dto.InternalNote.Trim();
        }

        if (dto.AssignedToUserId != null)
        {
            request.AssignedToUserId = string.IsNullOrWhiteSpace(dto.AssignedToUserId) ? null : dto.AssignedToUserId;
        }

        request.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return (await GetByIdAsync(request.Id))!;
    }

    public async Task DeleteAsync(Guid id, string? actorUserId)
    {
        var request = await _context.AdContactRequests.FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("درخواست ارتباط یافت نشد.");

        _context.AdContactRequests.Remove(request);
        await _context.SaveChangesAsync();
    }

    // ================= Helpers =================

    private async Task SafeNotifyInternalAsync(AdListing listing, AdContactRequest request)
    {
        var targetPhone = !string.IsNullOrWhiteSpace(listing.InternalPhone) ? listing.InternalPhone : listing.PublicPhone;
        if (string.IsNullOrWhiteSpace(targetPhone))
        {
            return;
        }

        var message =
            $"سالمندیار | درخواست ارتباط جدید\n" +
            $"کد آگهی: {listing.Code}\n" +
            $"عنوان: {listing.Title}\n" +
            $"متقاضی: {request.FullName}\n" +
            $"تماس: {request.PhoneNumber}";

        try
        {
            await _notificationService.SendSmsAsync(
                NormalizePhone(targetPhone),
                message,
                new NotificationSendContext
                {
                    EventKey = NotificationEventKeys.Generic,
                    ReferenceId = request.Id.ToString()
                });
        }
        catch
        {
            // خطای پیامک نباید ثبت درخواست را با شکست مواجه کند.
        }
    }

    /// <summary>
    /// ارسال اعلان پیامکی/بله «ثبت درخواست ارتباط» به گیرندگان تنظیم‌شده در ماژول مدیریت اعلان‌های پیامکی.
    /// خطای ارسال هرگز باعث شکست ثبت درخواست ارتباط نمی‌شود.
    /// </summary>
    private async Task SafeDispatchContactRequestSmsAsync(AdListing listing, AdContactRequest request)
    {
        try
        {
            var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                ["FullName"] = request.FullName ?? string.Empty,
                ["PhoneNumber"] = request.PhoneNumber ?? string.Empty,
                ["AdTitle"] = listing.Title ?? string.Empty,
                ["AdCode"] = listing.Code ?? string.Empty,
                ["Message"] = request.Message ?? string.Empty,
                ["RequestDate"] = ServiceNotificationFormatting.FormatJalaliDateTime(request.CreatedAt),
                ["RequestId"] = BuildTrackingCode(request.Id)
            };

            await _smsNotificationDispatcher.DispatchAsync(new SmsDispatchContext
            {
                EventKey = NotificationEventKeys.AdContactRequestAdminAlert,
                ReferenceId = request.Id.ToString(),
                TemplateValues = values
            });
        }
        catch
        {
            // ماژول اعلان پیامکی جانبی است و نباید ثبت درخواست ارتباط را متوقف کند.
        }
    }

    private static string BuildTrackingCode(Guid id) =>
        "AR-" + id.ToString("N")[..10].ToUpperInvariant();

    private static string NormalizePhone(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        var sb = new System.Text.StringBuilder(value.Length);
        foreach (var ch in value)
        {
            var digit = ch switch
            {
                >= '0' and <= '9' => ch,
                '۰' or '٠' => '0',
                '۱' or '١' => '1',
                '۲' or '٢' => '2',
                '۳' or '٣' => '3',
                '۴' or '٤' => '4',
                '۵' or '٥' => '5',
                '۶' or '٦' => '6',
                '۷' or '٧' => '7',
                '۸' or '٨' => '8',
                '۹' or '٩' => '9',
                _ => '\0'
            };

            if (digit != '\0')
            {
                sb.Append(digit);
            }
        }

        return sb.ToString();
    }
}
