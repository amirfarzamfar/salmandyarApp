using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>ثبت و نظارت گزارش اجرای خدمت برای رزروها.</summary>
public class ServiceExecutionService : IServiceExecutionService
{
    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notifications;

    public ServiceExecutionService(ApplicationDbContext context, IUserNotificationService notifications)
    {
        _context = context;
        _notifications = notifications;
    }

    public async Task<ServiceExecutionReportDto?> GetByBookingAsync(Guid bookingId)
    {
        var report = await _context.MarketplaceExecutionReports.AsNoTracking()
            .Include(r => r.Booking)
            .FirstOrDefaultAsync(r => r.BookingId == bookingId);
        return report == null ? null : Map(report);
    }

    public async Task<ServiceExecutionReportDto> SaveAsync(string userId, Guid bookingId, SaveExecutionReportDto dto)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == bookingId)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        var isProvider = !string.IsNullOrWhiteSpace(booking.ProviderUserId) && booking.ProviderUserId == userId;
        if (!isProvider)
        {
            isProvider = await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Id == booking.ProviderProfileId && p.UserId == userId);
        }

        if (!isProvider)
        {
            throw new UnauthorizedAccessException("تنها ارائه‌دهندهٔ خدمت می‌تواند گزارش اجرا ثبت کند.");
        }

        if (booking.Status is MarketplaceBookingStatus.Cancelled or MarketplaceBookingStatus.NoShow)
        {
            throw new InvalidOperationException("برای رزرو لغوشده امکان ثبت گزارش وجود ندارد.");
        }

        var report = await _context.MarketplaceExecutionReports.FirstOrDefaultAsync(r => r.BookingId == bookingId);
        var now = DateTime.UtcNow;

        if (report == null)
        {
            report = new ServiceExecutionReport
            {
                Id = Guid.NewGuid(),
                BookingId = bookingId,
                Status = MarketplaceExecutionReportStatus.Running,
                CreatedAt = now,
                UpdatedAt = now
            };
            _context.MarketplaceExecutionReports.Add(report);
        }

        if (report.Status == MarketplaceExecutionReportStatus.Confirmed)
        {
            throw new InvalidOperationException("گزارش تأییدشدهٔ ناظر قابل ویرایش نیست.");
        }

        report.Attendance = dto.Attendance;
        report.StartedAt = dto.StartedAt ?? report.StartedAt;
        report.EndedAt = dto.EndedAt;
        report.Summary = dto.Summary;
        report.Issues = dto.Issues;
        report.ReportContent = dto.ReportContent;
        report.VitalSignsJson = dto.VitalSignsJson;
        report.SubmittedByUserId = userId;
        report.Status = dto.Submit ? MarketplaceExecutionReportStatus.Submitted : MarketplaceExecutionReportStatus.Running;
        report.UpdatedAt = now;

        await _context.SaveChangesAsync();

        if (dto.Submit)
        {
            await MarketplaceNotifier.SendAsync(_notifications, booking.ServiceSeekerUserId,
                "گزارش خدمت ثبت شد",
                $"گزارش اجرای خدمت «{booking.Title}» ثبت شد.",
                booking.Id.ToString());
        }

        var saved = await _context.MarketplaceExecutionReports.AsNoTracking()
            .Include(r => r.Booking).FirstAsync(r => r.Id == report.Id);
        return Map(saved);
    }

    public async Task<ServiceExecutionReportDto> SupervisorReviewAsync(string userId, Guid bookingId, ExecutionSupervisorReviewDto dto)
    {
        var report = await _context.MarketplaceExecutionReports
            .Include(r => r.Booking)
            .FirstOrDefaultAsync(r => r.BookingId == bookingId)
            ?? throw new KeyNotFoundException("گزارشی برای این رزرو ثبت نشده است.");

        if (report.Status != MarketplaceExecutionReportStatus.Submitted)
        {
            throw new InvalidOperationException("تنها گزارش ثبت‌شده قابل بررسی ناظر است.");
        }

        report.Status = dto.Confirm
            ? MarketplaceExecutionReportStatus.Confirmed
            : MarketplaceExecutionReportStatus.Disputed;
        report.SupervisorUserId = userId;
        report.SupervisorConfirmedAt = DateTime.UtcNow;
        report.UpdatedAt = DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(dto.Note))
        {
            report.Issues = string.IsNullOrWhiteSpace(report.Issues) ? dto.Note : $"{report.Issues}\n[ناظر] {dto.Note}";
        }

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, report.Booking?.ServiceSeekerUserId,
            dto.Confirm ? "گزارش خدمت تأیید شد" : "گزارش خدمت نیازمند بررسی است",
            $"نتیجهٔ بررسی ناظر برای رزرو «{report.Booking?.Title}» ثبت شد.",
            bookingId.ToString(),
            dto.Confirm ? NotificationType.System : NotificationType.Alert);

        return Map(report);
    }

    private static ServiceExecutionReportDto Map(ServiceExecutionReport r) => new()
    {
        Id = r.Id,
        BookingId = r.BookingId,
        BookingCode = r.Booking?.Code ?? string.Empty,
        Status = r.Status,
        StartedAt = r.StartedAt,
        EndedAt = r.EndedAt,
        Attendance = r.Attendance,
        Summary = r.Summary,
        Issues = r.Issues,
        ReportContent = r.ReportContent,
        VitalSignsJson = r.VitalSignsJson,
        SubmittedByUserId = r.SubmittedByUserId,
        SupervisorUserId = r.SupervisorUserId,
        SupervisorConfirmedAt = r.SupervisorConfirmedAt,
        CreatedAt = r.CreatedAt,
        UpdatedAt = r.UpdatedAt
    };
}
