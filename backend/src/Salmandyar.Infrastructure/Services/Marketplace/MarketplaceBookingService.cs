using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت رزرو قطعی خدمت و انتقال وضعیت‌های آن بر اساس State Machine.</summary>
public class MarketplaceBookingService : IMarketplaceBookingService
{
    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notifications;

    public MarketplaceBookingService(ApplicationDbContext context, IUserNotificationService notifications)
    {
        _context = context;
        _notifications = notifications;
    }

    public async Task<PagedResponse<ServiceBookingDto>> GetPagedAsync(ServiceBookingQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceBookings.AsNoTracking().Where(b => !b.IsDeleted);
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(b => b.Title.Contains(term) || b.Code.Contains(term));
        }
        if (query.Status.HasValue) q = q.Where(b => b.Status == query.Status.Value);
        if (query.ProviderProfileId.HasValue) q = q.Where(b => b.ProviderProfileId == query.ProviderProfileId.Value);
        if (query.ServiceRequestId.HasValue) q = q.Where(b => b.ServiceRequestId == query.ServiceRequestId.Value);
        if (!string.IsNullOrWhiteSpace(query.City)) q = q.Where(b => b.City == query.City);
        if (query.FromDate.HasValue) q = q.Where(b => b.ScheduledStartAt >= query.FromDate.Value);
        if (query.ToDate.HasValue) q = q.Where(b => b.ScheduledStartAt <= query.ToDate.Value);

        var total = await q.CountAsync();
        var ids = await q.OrderByDescending(b => b.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Select(b => b.Id).ToListAsync();

        var items = await LoadManyAsync(ids);
        return new PagedResponse<ServiceBookingDto>
        {
            Items = await MapListAsync(items),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<ServiceBookingDto?> GetByIdAsync(Guid id)
    {
        var entity = await LoadAsync(id);
        return entity == null ? null : await MapOneAsync(entity);
    }

    public async Task<ServiceBookingDto> GetByIdForUserAsync(string userId, Guid id)
    {
        var booking = await LoadAsync(id) ?? throw new KeyNotFoundException("رزرو یافت نشد.");
        await EnsureAccessAsync(userId, booking, allowAdmin: false);
        return (await MapOneAsync(booking))!;
    }

    public async Task<List<ServiceBookingDto>> GetMyBookingsAsync(string userId)
    {
        var ids = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && b.ServiceSeekerUserId == userId)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => b.Id).ToListAsync();
        var items = await LoadManyAsync(ids);
        return await MapListAsync(items);
    }

    public async Task<List<ServiceBookingDto>> GetProviderBookingsAsync(string userId)
    {
        var profileIds = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .Where(p => p.UserId == userId).Select(p => p.Id).ToListAsync();

        var ids = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && (b.ProviderUserId == userId || profileIds.Contains(b.ProviderProfileId)))
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => b.Id).ToListAsync();
        var items = await LoadManyAsync(ids);
        return await MapListAsync(items);
    }

    public async Task<ServiceBookingDto> CreateFromProposalAsync(string userId, CreateBookingFromProposalDto dto)
    {
        var proposal = await _context.MarketplaceProposals.FirstOrDefaultAsync(p => p.Id == dto.ProposalId)
            ?? throw new KeyNotFoundException("پیشنهاد یافت نشد.");

        var request = await _context.MarketplaceServiceRequests.FirstOrDefaultAsync(r => r.Id == proposal.ServiceRequestId)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        if (!string.Equals(request.ServiceSeekerUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به ایجاد رزرو برای این درخواست نیستید.");
        }

        if (await _context.MarketplaceBookings.AnyAsync(b => !b.IsDeleted && b.ServiceRequestId == request.Id
                && b.Status != MarketplaceBookingStatus.Cancelled))
        {
            throw new InvalidOperationException("برای این درخواست قبلاً رزرو ثبت شده است.");
        }

        var now = DateTime.UtcNow;

        if (proposal.Status != MarketplaceProposalStatus.Accepted)
        {
            if (proposal.Status is not MarketplaceProposalStatus.Submitted and not MarketplaceProposalStatus.UnderReview)
            {
                throw new InvalidOperationException("این پیشنهاد قابل تبدیل به رزرو نیست.");
            }

            AddHistory("Proposal", proposal.Id, proposal.Status.ToString(), MarketplaceProposalStatus.Accepted.ToString(), userId, "ایجاد رزرو");
            proposal.Status = MarketplaceProposalStatus.Accepted;
            proposal.DecidedAt = now;
            proposal.UpdatedAt = now;

            var others = await _context.MarketplaceProposals
                .Where(p => p.ServiceRequestId == request.Id && p.Id != proposal.Id
                    && p.Status != MarketplaceProposalStatus.Rejected
                    && p.Status != MarketplaceProposalStatus.Withdrawn)
                .ToListAsync();
            foreach (var other in others)
            {
                AddHistory("Proposal", other.Id, other.Status.ToString(), MarketplaceProposalStatus.Rejected.ToString(), userId, "پذیرش پیشنهاد دیگر");
                other.Status = MarketplaceProposalStatus.Rejected;
                other.RejectionReason = "پیشنهاد دیگری پذیرفته شد.";
                other.DecidedAt = now;
                other.UpdatedAt = now;
            }
        }

        var booking = new ServiceBooking
        {
            Id = Guid.NewGuid(),
            Code = await GenerateUniqueCodeAsync(),
            ServiceRequestId = request.Id,
            AcceptedProposalId = proposal.Id,
            ProviderProfileId = proposal.ProviderProfileId,
            ProviderUserId = proposal.ProviderUserId,
            ServiceSeekerUserId = request.ServiceSeekerUserId,
            CareRecipientId = request.CareRecipientId,
            CategoryId = request.CategoryId,
            ServiceListingId = proposal.ServiceListingId,
            Title = request.Title,
            Province = request.Province,
            City = request.City,
            Address = request.Address,
            ScheduledStartAt = dto.ScheduledStartAt ?? proposal.ProposedStartAt,
            DurationMinutes = proposal.DurationMinutes ?? request.DurationMinutes,
            AgreedAmount = proposal.Amount,
            Currency = proposal.Currency,
            Status = MarketplaceBookingStatus.PendingConfirmation,
            AgreementTerms = dto.AgreementTerms ?? proposal.Terms,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.MarketplaceBookings.Add(booking);
        AddHistory("Booking", booking.Id, null, booking.Status.ToString(), userId, "ایجاد رزرو از پیشنهاد");

        request.Status = MarketplaceRequestStatus.Closed;
        request.ClosedAt = now;
        request.UpdatedAt = now;

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, booking.ProviderUserId,
            "رزرو جدید ثبت شد",
            $"رزرو «{booking.Title}» ایجاد شد و در انتظار تأیید شماست.",
            booking.Id.ToString());

        var created = await LoadAsync(booking.Id);
        return await MapOneAsync(created!);
    }

    public async Task<ServiceBookingDto> UpdateScheduleAsync(string userId, Guid id, UpdateBookingScheduleDto dto)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == id)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        await EnsureAccessAsync(userId, booking, allowAdmin: false);

        if (booking.Status is MarketplaceBookingStatus.Completed or MarketplaceBookingStatus.Cancelled
            or MarketplaceBookingStatus.NoShow)
        {
            throw new InvalidOperationException("در این وضعیت امکان تغییر زمان وجود ندارد.");
        }

        booking.ScheduledStartAt = dto.ScheduledStartAt;
        if (dto.DurationMinutes.HasValue) booking.DurationMinutes = dto.DurationMinutes;
        if (dto.AgreementTerms != null) booking.AgreementTerms = dto.AgreementTerms;

        if (booking.Status == MarketplaceBookingStatus.Confirmed && booking.ScheduledStartAt.HasValue)
        {
            booking.Status = MarketplaceBookingStatus.Scheduled;
            AddHistory("Booking", booking.Id, MarketplaceBookingStatus.Confirmed.ToString(), booking.Status.ToString(), userId, "زمان‌بندی خدمت");
        }

        booking.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        await NotifyCounterpartAsync(booking, userId, "تغییر زمان رزرو",
            $"زمان رزرو «{booking.Title}» به‌روزرسانی شد.");

        var updated = await LoadAsync(booking.Id);
        return await MapOneAsync(updated!);
    }

    public async Task<ServiceBookingDto> ConfirmAsync(string userId, Guid id)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == id)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        await EnsureProviderAccessAsync(userId, booking);

        if (booking.Status is MarketplaceBookingStatus.Cancelled or MarketplaceBookingStatus.Completed)
        {
            throw new InvalidOperationException("این رزرو در وضعیت قابل تأیید نیست.");
        }

        var from = booking.Status;
        booking.Status = booking.ScheduledStartAt.HasValue
            ? MarketplaceBookingStatus.Scheduled
            : MarketplaceBookingStatus.Confirmed;
        booking.ConfirmedAt ??= DateTime.UtcNow;
        booking.UpdatedAt = DateTime.UtcNow;
        AddHistory("Booking", booking.Id, from.ToString(), booking.Status.ToString(), userId, "تأیید رزرو");

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, booking.ServiceSeekerUserId,
            "رزرو تأیید شد",
            $"ارائه‌دهنده رزرو «{booking.Title}» را تأیید کرد.",
            booking.Id.ToString());

        var updated = await LoadAsync(booking.Id);
        return await MapOneAsync(updated!);
    }

    public async Task<ServiceBookingDto> StartAsync(string userId, Guid id)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == id)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        await EnsureProviderAccessAsync(userId, booking);

        if (booking.Status is not MarketplaceBookingStatus.Confirmed and not MarketplaceBookingStatus.Scheduled)
        {
            throw new InvalidOperationException("تنها رزرو تأییدشده یا زمان‌بندی‌شده قابل شروع است.");
        }

        var from = booking.Status;
        booking.Status = MarketplaceBookingStatus.InProgress;
        booking.StartedAt = DateTime.UtcNow;
        booking.UpdatedAt = DateTime.UtcNow;
        AddHistory("Booking", booking.Id, from.ToString(), booking.Status.ToString(), userId, "شروع خدمت");

        // ایجاد گزارش اجرای خدمت در وضعیت در حال اجرا.
        if (!await _context.MarketplaceExecutionReports.AnyAsync(r => r.BookingId == booking.Id))
        {
            _context.MarketplaceExecutionReports.Add(new ServiceExecutionReport
            {
                Id = Guid.NewGuid(),
                BookingId = booking.Id,
                Status = MarketplaceExecutionReportStatus.Running,
                StartedAt = booking.StartedAt,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });
        }

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, booking.ServiceSeekerUserId,
            "خدمت آغاز شد",
            $"اجرای خدمت «{booking.Title}» آغاز شد.",
            booking.Id.ToString());

        var updated = await LoadAsync(booking.Id);
        return await MapOneAsync(updated!);
    }

    public async Task<ServiceBookingDto> CompleteAsync(string userId, Guid id)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == id)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        await EnsureProviderAccessAsync(userId, booking);

        if (booking.Status is not MarketplaceBookingStatus.InProgress and not MarketplaceBookingStatus.Scheduled
            and not MarketplaceBookingStatus.Confirmed)
        {
            throw new InvalidOperationException("این رزرو در وضعیت قابل تکمیل نیست.");
        }

        var from = booking.Status;
        booking.Status = MarketplaceBookingStatus.Completed;
        booking.CompletedAt = DateTime.UtcNow;
        booking.UpdatedAt = DateTime.UtcNow;
        AddHistory("Booking", booking.Id, from.ToString(), booking.Status.ToString(), userId, "تکمیل خدمت");

        var provider = await _context.MarketplaceProviderProfiles.FirstOrDefaultAsync(p => p.Id == booking.ProviderProfileId);
        if (provider != null)
        {
            provider.CompletedBookingsCount += 1;
            provider.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, booking.ServiceSeekerUserId,
            "خدمت تکمیل شد",
            $"خدمت «{booking.Title}» تکمیل شد. لطفاً نظر خود را ثبت کنید.",
            booking.Id.ToString());

        var updated = await LoadAsync(booking.Id);
        return await MapOneAsync(updated!);
    }

    public async Task<ServiceBookingDto> CancelAsync(string userId, Guid id, CancelBookingDto dto)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == id)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        await EnsureAccessAsync(userId, booking, allowAdmin: false);

        if (booking.Status is MarketplaceBookingStatus.Completed or MarketplaceBookingStatus.Cancelled)
        {
            throw new InvalidOperationException("این رزرو در وضعیت قابل لغو نیست.");
        }

        var from = booking.Status;
        booking.Status = MarketplaceBookingStatus.Cancelled;
        booking.CancellationReason = dto.Reason;
        booking.CancellationNote = dto.Note;
        booking.CancelledByUserId = userId;
        booking.CancelledAt = DateTime.UtcNow;
        booking.UpdatedAt = DateTime.UtcNow;
        AddHistory("Booking", booking.Id, from.ToString(), booking.Status.ToString(), userId, dto.Note ?? dto.Reason.ToString());

        await _context.SaveChangesAsync();

        await NotifyCounterpartAsync(booking, userId, "لغو رزرو",
            $"رزرو «{booking.Title}» لغو شد.", NotificationType.Alert);

        var updated = await LoadAsync(booking.Id);
        return await MapOneAsync(updated!);
    }

    public async Task<ServiceBookingDto> AdminUpdateStatusAsync(Guid id, MarketplaceBookingStatus status, string actorUserId, string? note)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == id)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        var from = booking.Status;
        booking.Status = status;
        booking.UpdatedAt = DateTime.UtcNow;

        if (status == MarketplaceBookingStatus.Completed) booking.CompletedAt = DateTime.UtcNow;
        if (status == MarketplaceBookingStatus.Cancelled)
        {
            booking.CancelledAt = DateTime.UtcNow;
            booking.CancelledByUserId = actorUserId;
        }

        AddHistory("Booking", booking.Id, from.ToString(), status.ToString(), actorUserId, note);
        await _context.SaveChangesAsync();

        var updated = await LoadAsync(booking.Id);
        return await MapOneAsync(updated!);
    }

    // ================= Helpers =================

    private Task<ServiceBooking?> LoadAsync(Guid id) =>
        _context.MarketplaceBookings
            .Include(b => b.ServiceRequest)
            .Include(b => b.ProviderProfile)
            .Include(b => b.ServiceSeekerUser)
            .Include(b => b.CareRecipient)
            .FirstOrDefaultAsync(b => b.Id == id);

    private async Task<List<ServiceBooking>> LoadManyAsync(List<Guid> ids)
    {
        if (ids.Count == 0) return new List<ServiceBooking>();
        return await _context.MarketplaceBookings
            .AsNoTracking()
            .Include(b => b.ServiceRequest)
            .Include(b => b.ProviderProfile)
            .Include(b => b.ServiceSeekerUser)
            .Include(b => b.CareRecipient)
            .Include(b => b.ServiceRequest).ThenInclude(r => r.Category)
            .Where(b => ids.Contains(b.Id))
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync();
    }

    private async Task EnsureAccessAsync(string userId, ServiceBooking booking, bool allowAdmin)
    {
        if (string.Equals(booking.ServiceSeekerUserId, userId, StringComparison.Ordinal)) return;
        if (!string.IsNullOrWhiteSpace(booking.ProviderUserId) &&
            string.Equals(booking.ProviderUserId, userId, StringComparison.Ordinal)) return;

        var isOwner = await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Id == booking.ProviderProfileId && p.UserId == userId);
        if (isOwner) return;

        throw new UnauthorizedAccessException("شما مجاز به دسترسی به این رزرو نیستید.");
    }

    private async Task EnsureProviderAccessAsync(string userId, ServiceBooking booking)
    {
        if (!string.IsNullOrWhiteSpace(booking.ProviderUserId) &&
            string.Equals(booking.ProviderUserId, userId, StringComparison.Ordinal)) return;

        var isOwner = await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Id == booking.ProviderProfileId && p.UserId == userId);
        if (isOwner) return;

        throw new UnauthorizedAccessException("این عملیات تنها توسط ارائه‌دهندهٔ خدمت مجاز است.");
    }

    private async Task NotifyCounterpartAsync(ServiceBooking booking, string actorUserId, string title, string message,
        NotificationType type = NotificationType.System)
    {
        var target = string.Equals(booking.ServiceSeekerUserId, actorUserId, StringComparison.Ordinal)
            ? booking.ProviderUserId
            : booking.ServiceSeekerUserId;
        await MarketplaceNotifier.SendAsync(_notifications, target, title, message, booking.Id.ToString(), type);
    }

    private async Task<string> GenerateUniqueCodeAsync()
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var candidate = MarketplaceHelpers.GenerateCode("BKG");
            if (!await _context.MarketplaceBookings.AnyAsync(b => b.Code == candidate))
            {
                return candidate;
            }
        }
        return DateTime.UtcNow.Ticks.ToString();
    }

    private void AddHistory(string entityType, Guid entityId, string? from, string to, string? actorUserId, string? reason)
    {
        _context.Add(new MarketplaceStatusHistory
        {
            Id = Guid.NewGuid(),
            EntityType = entityType,
            EntityId = entityId,
            FromStatus = from,
            ToStatus = to,
            ActorUserId = actorUserId,
            Reason = reason,
            CreatedAt = DateTime.UtcNow
        });
    }

    private async Task<List<ServiceBookingDto>> MapListAsync(List<ServiceBooking> bookings)
    {
        if (bookings.Count == 0) return new List<ServiceBookingDto>();

        var ids = bookings.Select(b => b.Id).ToList();
        var reviewed = (await _context.MarketplaceServiceReviews.AsNoTracking()
            .Where(r => ids.Contains(r.BookingId)).Select(r => r.BookingId).ToListAsync()).ToHashSet();
        var reported = (await _context.MarketplaceExecutionReports.AsNoTracking()
            .Where(r => ids.Contains(r.BookingId)).Select(r => r.BookingId).ToListAsync()).ToHashSet();

        return bookings.Select(b => Map(b, reviewed.Contains(b.Id), reported.Contains(b.Id))).ToList();
    }

    private async Task<ServiceBookingDto?> MapOneAsync(ServiceBooking booking)
    {
        var list = await MapListAsync(new List<ServiceBooking> { booking });
        return list.FirstOrDefault();
    }

    private static ServiceBookingDto Map(ServiceBooking b, bool hasReview, bool hasExecutionReport) => new()
    {
        Id = b.Id,
        Code = b.Code,
        ServiceRequestId = b.ServiceRequestId,
        RequestCode = b.ServiceRequest?.Code ?? string.Empty,
        AcceptedProposalId = b.AcceptedProposalId,
        ProviderProfileId = b.ProviderProfileId,
        ProviderDisplayName = b.ProviderProfile?.DisplayName ?? string.Empty,
        ProviderUserId = b.ProviderUserId,
        ServiceSeekerUserId = b.ServiceSeekerUserId,
        ServiceSeekerName = b.ServiceSeekerUser == null
            ? null
            : string.Join(" ", new[] { b.ServiceSeekerUser.FirstName, b.ServiceSeekerUser.LastName }
                .Where(x => !string.IsNullOrWhiteSpace(x))),
        CareRecipientId = b.CareRecipientId,
        CareRecipientName = b.CareRecipient == null
            ? null
            : $"{b.CareRecipient.FirstName} {b.CareRecipient.LastName}".Trim(),
        CategoryId = b.CategoryId,
        CategoryTitle = b.ServiceRequest?.Category?.Title ?? string.Empty,
        ServiceListingId = b.ServiceListingId,
        Title = b.Title,
        Province = b.Province,
        City = b.City,
        Address = b.Address,
        ScheduledStartAt = b.ScheduledStartAt,
        DurationMinutes = b.DurationMinutes,
        AgreedAmount = b.AgreedAmount,
        Currency = b.Currency,
        Status = b.Status,
        CancellationReason = b.CancellationReason,
        CancellationNote = b.CancellationNote,
        CancelledByUserId = b.CancelledByUserId,
        ConfirmedAt = b.ConfirmedAt,
        StartedAt = b.StartedAt,
        CompletedAt = b.CompletedAt,
        CancelledAt = b.CancelledAt,
        LinkedCarePlanId = b.LinkedCarePlanId,
        AssignedNurseUserId = b.AssignedNurseUserId,
        AgreementTerms = b.AgreementTerms,
        HasReview = hasReview,
        HasExecutionReport = hasExecutionReport,
        CreatedAt = b.CreatedAt
    };
}
