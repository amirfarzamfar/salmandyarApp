using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>
/// فاز ۳ — یکپارچگی رزرو بازار با زیرساخت مراقبتی موجود (پروندهٔ بیمار، برنامهٔ مراقبتی، وظایف،
/// گزارش پرستاری، نظارت سوپروایزر و دسترسی خانواده). بدون داده ساختگی؛ تمام مقادیر از پایگاه داده واقعی خوانده می‌شوند.
/// </summary>
public class MarketplaceCareIntegrationService : IMarketplaceCareIntegrationService
{
    private const string SupervisionEntityType = "BookingSupervision";

    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notifications;

    public MarketplaceCareIntegrationService(ApplicationDbContext context, IUserNotificationService notifications)
    {
        _context = context;
        _notifications = notifications;
    }

    // ==================== Views ====================

    public async Task<BookingCareIntegrationDto> GetBookingIntegrationAsync(string userId, Guid bookingId, bool staffAccess)
    {
        var booking = await LoadBookingAsync(bookingId) ?? throw new KeyNotFoundException("رزرو یافت نشد.");
        if (!staffAccess) await EnsureBookingAccessAsync(userId, booking);
        var list = await MapBookingsAsync(new List<ServiceBooking> { booking });
        return list[0];
    }

    public async Task<List<BookingCareIntegrationDto>> GetBookingsForCareRecipientAsync(string userId, int careRecipientId, bool staffAccess)
    {
        if (!staffAccess) await EnsureFamilyOrSelfAccessAsync(userId, careRecipientId);

        var ids = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && b.CareRecipientId == careRecipientId)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => b.Id).ToListAsync();
        return await MapBookingsByIdsAsync(ids);
    }

    public async Task<List<BookingCareIntegrationDto>> GetMyAssignedBookingsAsync(string userId)
    {
        var ids = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && (b.AssignedNurseUserId == userId || b.ProviderUserId == userId))
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => b.Id).ToListAsync();
        return await MapBookingsByIdsAsync(ids);
    }

    // ==================== Mutations ====================

    public async Task<BookingCareIntegrationDto> LinkCareRecipientAsync(string userId, Guid bookingId, LinkBookingCareRecipientDto dto)
    {
        var booking = await LoadBookingAsync(bookingId) ?? throw new KeyNotFoundException("رزرو یافت نشد.");
        await EnsureBookingAccessAsync(userId, booking);

        var recipient = await _context.CareRecipients.FirstOrDefaultAsync(r => r.Id == dto.CareRecipientId)
            ?? throw new KeyNotFoundException("پروندهٔ بیمار یافت نشد.");

        booking.CareRecipientId = recipient.Id;
        booking.UpdatedAt = DateTime.UtcNow;
        AddHistory("Booking", booking.Id, null, "CareRecipientLinked", userId,
            dto.Note ?? $"اتصال به پروندهٔ {recipient.FirstName} {recipient.LastName}".Trim());
        await _context.SaveChangesAsync();

        await NotifyCounterpartAsync(booking, userId, "اتصال پروندهٔ بیمار",
            $"رزرو «{booking.Title}» به پروندهٔ بیمار متصل شد.");

        var list = await MapBookingsAsync(new List<ServiceBooking> { booking });
        return list[0];
    }

    public async Task<BookingCareIntegrationDto> AssignNurseAsync(string userId, Guid bookingId, AssignBookingNurseDto dto)
    {
        var booking = await LoadBookingAsync(bookingId) ?? throw new KeyNotFoundException("رزرو یافت نشد.");
        await EnsureProviderAccessAsync(userId, booking, staffAccess: false);

        var nurse = await _context.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == dto.NurseUserId)
            ?? throw new KeyNotFoundException("پرستار موردنظر یافت نشد.");

        booking.AssignedNurseUserId = nurse.Id;
        booking.UpdatedAt = DateTime.UtcNow;
        AddHistory("Booking", booking.Id, null, "NurseAssigned", userId, dto.Note);

        if (booking.CareRecipientId.HasValue)
        {
            var existing = await _context.CareAssignments
                .Where(a => a.PatientId == booking.CareRecipientId.Value
                    && a.CaregiverId == nurse.Id
                    && a.Status == AssignmentStatus.Active)
                .FirstOrDefaultAsync();

            if (existing == null)
            {
                _context.CareAssignments.Add(new CareAssignment
                {
                    Id = Guid.NewGuid(),
                    PatientId = booking.CareRecipientId.Value,
                    CaregiverId = nurse.Id,
                    AssignmentType = dto.ShiftSlot.HasValue ? AssignmentType.ShiftBased : AssignmentType.Daily,
                    ShiftSlot = dto.ShiftSlot,
                    StartDate = booking.ScheduledStartAt.HasValue
                        ? new DateTimeOffset(booking.ScheduledStartAt.Value, TimeSpan.Zero)
                        : DateTimeOffset.UtcNow,
                    Status = AssignmentStatus.Active,
                    IsPrimaryCaregiver = false,
                    Notes = dto.Note ?? $"تخصیص از رزرو {booking.Code}",
                    CreatedAt = DateTimeOffset.UtcNow,
                    CreatedBy = userId
                });
            }
        }

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, nurse.Id,
            "تخصیص خدمت جدید",
            $"شما به رزرو «{booking.Title}» تخصیص یافتید.",
            booking.Id.ToString());

        var list = await MapBookingsAsync(new List<ServiceBooking> { booking });
        return list[0];
    }

    public async Task<BookingCareIntegrationDto> LinkCarePlanAsync(string userId, Guid bookingId, LinkBookingCarePlanDto dto)
    {
        var booking = await LoadBookingAsync(bookingId) ?? throw new KeyNotFoundException("رزرو یافت نشد.");
        await EnsureBookingAccessAsync(userId, booking);

        var plan = await _context.CarePlans.FirstOrDefaultAsync(p => p.Id == dto.CarePlanId)
            ?? throw new KeyNotFoundException("برنامهٔ مراقبتی یافت نشد.");

        if (booking.CareRecipientId.HasValue && booking.CareRecipientId.Value != plan.CareRecipientId)
        {
            throw new InvalidOperationException("برنامهٔ مراقبتی به بیمار دیگری تعلق دارد.");
        }

        booking.CareRecipientId ??= plan.CareRecipientId;
        booking.LinkedCarePlanId = plan.Id;
        booking.UpdatedAt = DateTime.UtcNow;

        _context.CarePlanChangeLogs.Add(BuildChangeLog(plan.Id, "BookingLink", booking.Id.ToString(),
            "Link", dto.Note ?? $"اتصال رزرو {booking.Code} به برنامه", userId));
        AddHistory("Booking", booking.Id, null, "CarePlanLinked", userId, dto.Note);
        await _context.SaveChangesAsync();

        var list = await MapBookingsAsync(new List<ServiceBooking> { booking });
        return list[0];
    }

    public async Task<BookingCareIntegrationDto> CreateCarePlanFromBookingAsync(string userId, Guid bookingId, CreateBookingCarePlanDto dto)
    {
        var booking = await LoadBookingAsync(bookingId) ?? throw new KeyNotFoundException("رزرو یافت نشد.");
        await EnsureBookingAccessAsync(userId, booking);

        if (!booking.CareRecipientId.HasValue)
        {
            throw new InvalidOperationException("ابتدا پروندهٔ بیمار را به رزرو متصل کنید.");
        }

        var now = DateTime.UtcNow;
        var plan = new CarePlan
        {
            CareRecipientId = booking.CareRecipientId.Value,
            Title = dto.Title,
            Description = dto.Description ?? string.Empty,
            StartDate = dto.StartDate?.Date ?? booking.ScheduledStartAt?.Date ?? now.Date,
            EndDate = dto.EndDate,
            Status = CarePlanStatus.Draft,
            Version = 1,
            CreatedById = userId,
            CreatedAtUtc = now
        };

        _context.CarePlans.Add(plan);
        await _context.SaveChangesAsync();

        booking.LinkedCarePlanId = plan.Id;
        booking.UpdatedAt = now;

        _context.CarePlanChangeLogs.Add(BuildChangeLog(plan.Id, "CarePlan", plan.Id.ToString(),
            "Create", $"ایجاد از روی رزرو {booking.Code}", userId));
        AddHistory("Booking", booking.Id, null, "CarePlanCreated", userId, dto.Title);
        await _context.SaveChangesAsync();

        var list = await MapBookingsAsync(new List<ServiceBooking> { booking });
        return list[0];
    }

    public async Task<BookingCareIntegrationDto> GenerateTaskAsync(string userId, Guid bookingId, GenerateBookingTaskDto dto)
    {
        var booking = await LoadBookingAsync(bookingId) ?? throw new KeyNotFoundException("رزرو یافت نشد.");
        await EnsureProviderAccessAsync(userId, booking, staffAccess: false);

        if (!booking.LinkedCarePlanId.HasValue)
        {
            throw new InvalidOperationException("برای تولید وظیفه ابتدا برنامهٔ مراقبتی را متصل کنید.");
        }

        var plan = await _context.CarePlans.FirstOrDefaultAsync(p => p.Id == booking.LinkedCarePlanId.Value)
            ?? throw new KeyNotFoundException("برنامهٔ مراقبتی یافت نشد.");

        int categoryId;
        if (dto.CategoryId.HasValue)
        {
            categoryId = dto.CategoryId.Value;
            if (!await _context.CareActionCategories.AnyAsync(c => c.Id == categoryId))
            {
                throw new KeyNotFoundException("دستهٔ وظیفه یافت نشد.");
            }
        }
        else
        {
            categoryId = await _context.CareActionCategories.AsNoTracking()
                .Where(c => c.IsActive)
                .OrderBy(c => c.SortOrder)
                .Select(c => c.Id)
                .FirstOrDefaultAsync();
            if (categoryId == 0)
            {
                throw new InvalidOperationException("هیچ دستهٔ وظیفهٔ فعالی ثبت نشده است.");
            }
        }

        var now = DateTime.UtcNow;
        var taskStart = dto.TaskStartDate?.Date ?? plan.StartDate;

        _context.CareTasks.Add(new CareTask
        {
            CarePlanId = plan.Id,
            CategoryId = categoryId,
            Title = dto.Title,
            Instructions = dto.Instructions ?? string.Empty,
            AssignedToUserId = booking.AssignedNurseUserId,
            TaskStartDate = taskStart,
            TaskEndDate = dto.TaskEndDate,
            ScheduledTime = dto.ScheduledTime ?? booking.ScheduledStartAt?.TimeOfDay ?? TimeSpan.Zero,
            RecurrenceType = dto.RecurrenceType,
            Priority = dto.Priority,
            RequiresSupervisorApproval = dto.RequiresSupervisorApproval,
            IsVisibleToPatient = true,
            IsActive = true,
            CreatedById = userId,
            CreatedAtUtc = now
        });

        _context.CarePlanChangeLogs.Add(BuildChangeLog(plan.Id, "CareTask", null,
            "Create", $"تولید وظیفهٔ «{dto.Title}» از روی رزرو {booking.Code}", userId));
        AddHistory("Booking", booking.Id, null, "TaskGenerated", userId, dto.Title);
        await _context.SaveChangesAsync();

        var list = await MapBookingsAsync(new List<ServiceBooking> { booking });
        return list[0];
    }

    public async Task<CareIntegrationNursingReportDto> RecordNursingReportAsync(string userId, Guid bookingId, RecordNursingReportFromBookingDto dto)
    {
        var booking = await LoadBookingAsync(bookingId) ?? throw new KeyNotFoundException("رزرو یافت نشد.");
        await EnsureProviderAccessAsync(userId, booking, staffAccess: false);

        if (!booking.CareRecipientId.HasValue)
        {
            throw new InvalidOperationException("ابتدا پروندهٔ بیمار را به رزرو متصل کنید.");
        }

        var content = dto.Content;
        if (dto.UseExecutionReport)
        {
            var execution = await _context.MarketplaceExecutionReports.AsNoTracking()
                .FirstOrDefaultAsync(r => r.BookingId == booking.Id);
            if (execution != null)
            {
                var parts = new List<string>();
                if (!string.IsNullOrWhiteSpace(execution.Summary)) parts.Add($"خلاصه: {execution.Summary}");
                if (!string.IsNullOrWhiteSpace(execution.ReportContent)) parts.Add(execution.ReportContent!);
                if (!string.IsNullOrWhiteSpace(execution.Issues)) parts.Add($"موارد قابل پیگیری: {execution.Issues}");
                if (parts.Count > 0)
                {
                    content = string.Join("\n", parts);
                }
            }
        }

        var report = new NursingReport
        {
            CareRecipientId = booking.CareRecipientId.Value,
            AuthorId = userId,
            Shift = string.IsNullOrWhiteSpace(dto.Shift) ? DeriveShift(booking.ScheduledStartAt) : dto.Shift!,
            Content = content,
            CreatedAt = DateTime.UtcNow
        };

        _context.NursingReports.Add(report);
        AddHistory("Booking", booking.Id, null, "NursingReportRecorded", userId, null);
        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, booking.ServiceSeekerUserId,
            "ثبت گزارش در پرونده",
            $"گزارش خدمت «{booking.Title}» در پروندهٔ بیمار ثبت شد.",
            booking.Id.ToString());

        var recipient = await _context.CareRecipients.AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == report.CareRecipientId);
        await MarketplaceNotifier.SendAsync(_notifications, recipient?.FamilyMemberId,
            "گزارش جدید در پرونده",
            $"گزارشی جدید برای پروندهٔ بیمار ثبت شد.",
            booking.Id.ToString());

        return new CareIntegrationNursingReportDto
        {
            Id = report.Id,
            Shift = report.Shift,
            AuthorUserId = report.AuthorId ?? string.Empty,
            ReportDate = DateOnly.FromDateTime(report.CreatedAt),
            Content = report.Content,
            DetailCount = 0,
            CreatedAt = report.CreatedAt
        };
    }

    // ==================== Supervisor oversight ====================

    public async Task<PagedResponse<CareIntegrationSupervisionItemDto>> GetSupervisionQueueAsync(CareIntegrationSupervisionQueryDto query)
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

        if (query.PendingOnly == true)
        {
            var reviewed = _context.MarketplaceStatusHistories.AsNoTracking()
                .Where(h => h.EntityType == SupervisionEntityType)
                .Select(h => h.EntityId);
            q = q.Where(b => !reviewed.Contains(b.Id));
        }

        var total = await q.CountAsync();
        var ids = await q.OrderByDescending(b => b.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Select(b => b.Id).ToListAsync();

        var bookings = await LoadBookingsAsync(ids);
        var items = await MapSupervisionItemsAsync(bookings);

        return new PagedResponse<CareIntegrationSupervisionItemDto>
        {
            Items = items,
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<BookingCareIntegrationDto> SupervisorReviewAsync(string userId, Guid bookingId, CareIntegrationSupervisorReviewDto dto)
    {
        var booking = await LoadBookingAsync(bookingId) ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        _context.MarketplaceStatusHistories.Add(new MarketplaceStatusHistory
        {
            Id = Guid.NewGuid(),
            EntityType = SupervisionEntityType,
            EntityId = booking.Id,
            FromStatus = null,
            ToStatus = dto.Approve ? "Approved" : "Rejected",
            ActorUserId = userId,
            Reason = dto.Note,
            CreatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        var title = dto.Approve ? "تأیید نظارت سوپروایزر" : "رد نظارت سوپروایزر";
        await MarketplaceNotifier.SendManyAsync(
            _notifications,
            new[] { booking.ProviderUserId, booking.ServiceSeekerUserId },
            title,
            $"نتیجهٔ بررسی سوپروایزر برای رزرو «{booking.Title}» ثبت شد.",
            booking.Id.ToString(),
            dto.Approve ? NotificationType.System : NotificationType.Alert);

        var list = await MapBookingsAsync(new List<ServiceBooking> { booking });
        return list[0];
    }

    // ==================== Family access ====================

    public async Task<FamilyCareSummaryDto> GetFamilySummaryAsync(string userId, int careRecipientId)
    {
        var recipient = await _context.CareRecipients.AsNoTracking()
            .Include(r => r.ResponsibleNurse)
            .FirstOrDefaultAsync(r => r.Id == careRecipientId)
            ?? throw new KeyNotFoundException("پروندهٔ بیمار یافت نشد.");

        await EnsureFamilyOrSelfAccessAsync(userId, careRecipientId);

        var bookingIds = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && b.CareRecipientId == careRecipientId)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => b.Id).ToListAsync();
        var bookings = await LoadBookingsAsync(bookingIds);

        var activePlan = await _context.CarePlans.AsNoTracking()
            .Where(p => p.CareRecipientId == careRecipientId && p.Status == CarePlanStatus.Active)
            .OrderByDescending(p => p.StartDate)
            .FirstOrDefaultAsync();

        var reports = await LoadNursingReportsAsync(careRecipientId, 10);

        var executionBookingIds = (await _context.MarketplaceExecutionReports.AsNoTracking()
            .Where(r => bookingIds.Contains(r.BookingId))
            .Select(r => r.BookingId).ToListAsync()).ToHashSet();

        return new FamilyCareSummaryDto
        {
            CareRecipientId = recipient.Id,
            CareRecipientName = $"{recipient.FirstName} {recipient.LastName}".Trim(),
            CareLevel = recipient.CareLevel.ToString(),
            CurrentStatus = recipient.CurrentStatus,
            ActiveBookingsCount = bookings.Count(b => b.Status is MarketplaceBookingStatus.Confirmed
                or MarketplaceBookingStatus.Scheduled or MarketplaceBookingStatus.InProgress),
            CompletedBookingsCount = bookings.Count(b => b.Status == MarketplaceBookingStatus.Completed),
            ActiveCarePlanId = activePlan?.Id,
            ActiveCarePlanTitle = activePlan?.Title,
            ResponsibleNurseUserId = recipient.ResponsibleNurseId,
            ResponsibleNurseName = recipient.ResponsibleNurse == null
                ? null
                : $"{recipient.ResponsibleNurse.FirstName} {recipient.ResponsibleNurse.LastName}".Trim(),
            RecentBookings = bookings.Take(10).Select(b => new FamilyCareBookingDto
            {
                BookingId = b.Id,
                Code = b.Code,
                Title = b.Title,
                Status = b.Status,
                ScheduledStartAt = b.ScheduledStartAt,
                ProviderDisplayName = b.ProviderProfile?.DisplayName,
                AssignedNurseUserId = b.AssignedNurseUserId,
                HasExecutionReport = executionBookingIds.Contains(b.Id)
            }).ToList(),
            RecentNursingReports = reports
        };
    }

    // ==================== Helpers: loading ====================

    private Task<ServiceBooking?> LoadBookingAsync(Guid id) =>
        _context.MarketplaceBookings
            .Include(b => b.ProviderProfile)
            .Include(b => b.CareRecipient)
            .FirstOrDefaultAsync(b => b.Id == id);

    private Task<List<ServiceBooking>> LoadBookingsAsync(List<Guid> ids)
    {
        if (ids.Count == 0) return Task.FromResult(new List<ServiceBooking>());
        return _context.MarketplaceBookings.AsNoTracking()
            .Include(b => b.ProviderProfile)
            .Include(b => b.CareRecipient)
            .Where(b => ids.Contains(b.Id))
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync();
    }

    private async Task<List<BookingCareIntegrationDto>> MapBookingsByIdsAsync(List<Guid> ids)
    {
        var bookings = await LoadBookingsAsync(ids);
        return await MapBookingsAsync(bookings);
    }

    private async Task<List<CareIntegrationNursingReportDto>> LoadNursingReportsAsync(int careRecipientId, int take)
    {
        var reports = await _context.NursingReports.AsNoTracking()
            .Include(r => r.Details)
            .Where(r => r.CareRecipientId == careRecipientId)
            .OrderByDescending(r => r.CreatedAt)
            .Take(take)
            .ToListAsync();

        return reports.Select(r => new CareIntegrationNursingReportDto
        {
            Id = r.Id,
            Shift = r.Shift,
            AuthorUserId = r.AuthorId ?? string.Empty,
            ReportDate = DateOnly.FromDateTime(r.CreatedAt),
            Content = r.Content,
            DetailCount = r.Details?.Count ?? 0,
            CreatedAt = r.CreatedAt
        }).ToList();
    }

    private async Task<List<BookingCareIntegrationDto>> MapBookingsAsync(List<ServiceBooking> bookings)
    {
        if (bookings.Count == 0) return new List<BookingCareIntegrationDto>();

        var bookingIds = bookings.Select(b => b.Id).ToList();

        // supervisor reviews
        var supervision = await _context.MarketplaceStatusHistories.AsNoTracking()
            .Where(h => h.EntityType == SupervisionEntityType && bookingIds.Contains(h.EntityId))
            .OrderByDescending(h => h.CreatedAt)
            .ToListAsync();
        var supervisionLatest = supervision
            .GroupBy(h => h.EntityId)
            .ToDictionary(g => g.Key, g => g.First());

        // plan info
        var planIds = bookings.Where(b => b.LinkedCarePlanId.HasValue)
            .Select(b => b.LinkedCarePlanId!.Value).Distinct().ToList();
        var plans = planIds.Count == 0
            ? new Dictionary<int, CarePlan>()
            : await _context.CarePlans.AsNoTracking().Include(p => p.Tasks)
                .Where(p => planIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id);

        // nurse names
        var nurseIds = bookings.Where(b => !string.IsNullOrWhiteSpace(b.AssignedNurseUserId))
            .Select(b => b.AssignedNurseUserId!).Distinct().ToList();
        var nurses = nurseIds.Count == 0
            ? new Dictionary<string, string>()
            : await _context.Users.AsNoTracking().Where(u => nurseIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => (u.FirstName + " " + u.LastName).Trim());

        // task occurrences counts per plan
        var planTaskCounts = new Dictionary<int, (int Pending, int Completed)>();
        if (planIds.Count > 0)
        {
            var occ = await _context.CareTaskOccurrences.AsNoTracking()
                .Where(o => o.Task != null && planIds.Contains(o.Task.CarePlanId))
                .Select(o => new { o.Task.CarePlanId, o.Status })
                .ToListAsync();
            foreach (var group in occ.GroupBy(o => o.CarePlanId))
            {
                var pending = group.Count(x => x.Status is CareTaskStatus.Pending or CareTaskStatus.InProgress);
                var completed = group.Count(x => x.Status == CareTaskStatus.Completed);
                planTaskCounts[group.Key] = (pending, completed);
            }
        }

        // nursing report counts per recipient
        var recipientIds = bookings.Where(b => b.CareRecipientId.HasValue)
            .Select(b => b.CareRecipientId!.Value).Distinct().ToList();
        var reportCounts = recipientIds.Count == 0
            ? new Dictionary<int, int>()
            : await _context.NursingReports.AsNoTracking()
                .Where(r => recipientIds.Contains(r.CareRecipientId))
                .GroupBy(r => r.CareRecipientId)
                .Select(g => new { Id = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Id, x => x.Count);

        var recentReportsByRecipient = new Dictionary<int, List<CareIntegrationNursingReportDto>>();
        foreach (var rid in recipientIds)
        {
            recentReportsByRecipient[rid] = await LoadNursingReportsAsync(rid, 10);
        }

        var result = new List<BookingCareIntegrationDto>(bookings.Count);
        foreach (var b in bookings)
        {
            plans.TryGetValue(b.LinkedCarePlanId ?? 0, out var plan);

            var tasks = plan == null
                ? new List<CareIntegrationTaskDto>()
                : plan.Tasks.OrderBy(t => t.OrderIndex).Take(50).Select(t =>
                {
                    var counts = planTaskCounts.TryGetValue(plan.Id, out var c) ? c : (Pending: 0, Completed: 0);
                    return new CareIntegrationTaskDto
                    {
                        Id = t.Id,
                        Title = t.Title,
                        CategoryTitle = string.Empty,
                        Priority = t.Priority,
                        RecurrenceType = t.RecurrenceType,
                        ScheduledTime = t.ScheduledTime,
                        TaskStartDate = t.TaskStartDate,
                        TaskEndDate = t.TaskEndDate,
                        AssignedToUserId = t.AssignedToUserId,
                        IsActive = t.IsActive,
                        PendingOccurrences = counts.Pending,
                        CompletedOccurrences = counts.Completed
                    };
                }).ToList();

            supervisionLatest.TryGetValue(b.Id, out var review);
            var hasReview = review != null;

            result.Add(new BookingCareIntegrationDto
            {
                BookingId = b.Id,
                BookingCode = b.Code,
                BookingTitle = b.Title,
                BookingStatus = b.Status,
                ScheduledStartAt = b.ScheduledStartAt,
                CareRecipientId = b.CareRecipientId,
                CareRecipientName = b.CareRecipient == null
                    ? null
                    : $"{b.CareRecipient.FirstName} {b.CareRecipient.LastName}".Trim(),
                LinkedCarePlanId = b.LinkedCarePlanId,
                LinkedCarePlanTitle = plan?.Title,
                LinkedCarePlanStatus = plan?.Status,
                AssignedNurseUserId = b.AssignedNurseUserId,
                AssignedNurseName = string.IsNullOrWhiteSpace(b.AssignedNurseUserId)
                    ? null
                    : nurses.TryGetValue(b.AssignedNurseUserId!, out var n) ? n : null,
                TaskCount = plan?.Tasks.Count(t => t.IsActive) ?? 0,
                Tasks = tasks,
                NursingReportCount = b.CareRecipientId.HasValue
                    ? reportCounts.TryGetValue(b.CareRecipientId.Value, out var rc) ? rc : 0
                    : 0,
                NursingReports = b.CareRecipientId.HasValue && recentReportsByRecipient.TryGetValue(b.CareRecipientId.Value, out var rr)
                    ? rr
                    : new List<CareIntegrationNursingReportDto>(),
                HasSupervisorReview = hasReview,
                SupervisorUserId = review?.ActorUserId,
                SupervisorApproved = review == null ? null : review.ToStatus == "Approved",
                SupervisorNote = review?.Reason,
                SupervisorReviewedAt = review?.CreatedAt
            });
        }

        return result;
    }

    private async Task<List<CareIntegrationSupervisionItemDto>> MapSupervisionItemsAsync(List<ServiceBooking> bookings)
    {
        if (bookings.Count == 0) return new List<CareIntegrationSupervisionItemDto>();

        var bookingIds = bookings.Select(b => b.Id).ToList();
        var reviewed = (await _context.MarketplaceStatusHistories.AsNoTracking()
            .Where(h => h.EntityType == SupervisionEntityType && bookingIds.Contains(h.EntityId))
            .Select(h => h.EntityId).ToListAsync()).ToHashSet();
        var withExecution = (await _context.MarketplaceExecutionReports.AsNoTracking()
            .Where(r => bookingIds.Contains(r.BookingId))
            .Select(r => r.BookingId).ToListAsync()).ToHashSet();

        var nurseIds = bookings.Where(b => !string.IsNullOrWhiteSpace(b.AssignedNurseUserId))
            .Select(b => b.AssignedNurseUserId!).Distinct().ToList();
        var nurses = nurseIds.Count == 0
            ? new Dictionary<string, string>()
            : await _context.Users.AsNoTracking().Where(u => nurseIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => (u.FirstName + " " + u.LastName).Trim());

        return bookings.Select(b => new CareIntegrationSupervisionItemDto
        {
            BookingId = b.Id,
            BookingCode = b.Code,
            BookingTitle = b.Title,
            BookingStatus = b.Status,
            CareRecipientId = b.CareRecipientId,
            CareRecipientName = b.CareRecipient == null
                ? null
                : $"{b.CareRecipient.FirstName} {b.CareRecipient.LastName}".Trim(),
            LinkedCarePlanId = b.LinkedCarePlanId,
            AssignedNurseUserId = b.AssignedNurseUserId,
            AssignedNurseName = string.IsNullOrWhiteSpace(b.AssignedNurseUserId)
                ? null
                : nurses.TryGetValue(b.AssignedNurseUserId!, out var n) ? n : null,
            HasExecutionReport = withExecution.Contains(b.Id),
            HasSupervisorReview = reviewed.Contains(b.Id),
            ScheduledStartAt = b.ScheduledStartAt,
            CreatedAt = b.CreatedAt
        }).ToList();
    }

    // ==================== Helpers: access ====================

    private async Task EnsureBookingAccessAsync(string userId, ServiceBooking booking)
    {
        if (string.Equals(booking.ServiceSeekerUserId, userId, StringComparison.Ordinal)) return;
        if (!string.IsNullOrWhiteSpace(booking.ProviderUserId) &&
            string.Equals(booking.ProviderUserId, userId, StringComparison.Ordinal)) return;
        if (await IsProviderOwnerAsync(userId, booking.ProviderProfileId)) return;
        if (!string.IsNullOrWhiteSpace(booking.AssignedNurseUserId) &&
            string.Equals(booking.AssignedNurseUserId, userId, StringComparison.Ordinal)) return;
        if (booking.CareRecipientId.HasValue && await IsFamilyOrSelfAsync(userId, booking.CareRecipientId.Value)) return;

        throw new UnauthorizedAccessException("شما مجاز به دسترسی به این رزرو نیستید.");
    }

    private async Task EnsureProviderAccessAsync(string userId, ServiceBooking booking, bool staffAccess)
    {
        if (staffAccess) return;
        if (!string.IsNullOrWhiteSpace(booking.ProviderUserId) &&
            string.Equals(booking.ProviderUserId, userId, StringComparison.Ordinal)) return;
        if (await IsProviderOwnerAsync(userId, booking.ProviderProfileId)) return;

        throw new UnauthorizedAccessException("این عملیات تنها توسط ارائه‌دهندهٔ خدمت مجاز است.");
    }

    private async Task EnsureFamilyOrSelfAccessAsync(string userId, int careRecipientId)
    {
        if (await IsFamilyOrSelfAsync(userId, careRecipientId)) return;
        throw new UnauthorizedAccessException("دسترسی به این پروندهٔ بیمار مجاز نیست.");
    }

    private async Task<bool> IsProviderOwnerAsync(string userId, Guid providerProfileId) =>
        await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Id == providerProfileId && p.UserId == userId);

    private async Task<bool> IsFamilyOrSelfAsync(string userId, int careRecipientId) =>
        await _context.CareRecipients.AnyAsync(r => r.Id == careRecipientId
            && (r.UserId == userId || r.FamilyMemberId == userId));

    private async Task NotifyCounterpartAsync(ServiceBooking booking, string actorUserId, string title, string message,
        NotificationType type = NotificationType.System)
    {
        var target = string.Equals(booking.ServiceSeekerUserId, actorUserId, StringComparison.Ordinal)
            ? booking.ProviderUserId
            : booking.ServiceSeekerUserId;
        await MarketplaceNotifier.SendAsync(_notifications, target, title, message, booking.Id.ToString(), type);
    }

    private static string DeriveShift(DateTime? scheduledStartAt)
    {
        var hour = scheduledStartAt?.Hour ?? DateTime.UtcNow.Hour;
        return hour switch
        {
            >= 6 and < 14 => "Morning",
            >= 14 and < 20 => "Evening",
            _ => "Night"
        };
    }

    private static CarePlanChangeLog BuildChangeLog(int planId, string entityName, string? entityId,
        string action, string? reason, string actorUserId) => new()
    {
        CarePlanId = planId,
        EntityName = entityName,
        EntityId = entityId,
        Action = action,
        Reason = reason,
        ActorUserId = actorUserId,
        ActorName = string.Empty,
        ActorRole = string.Empty,
        CreatedAtUtc = DateTime.UtcNow
    };

    private void AddHistory(string entityType, Guid entityId, string? from, string to, string? actorUserId, string? reason)
    {
        _context.MarketplaceStatusHistories.Add(new MarketplaceStatusHistory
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
}
