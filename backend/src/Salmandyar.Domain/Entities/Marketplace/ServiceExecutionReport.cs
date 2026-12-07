using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// گزارش اجرای خدمت برای یک رزرو (شروع/پایان/حضور/گزارش/نظارت سوپروایزر).
/// </summary>
public class ServiceExecutionReport
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid BookingId { get; set; }
    public virtual ServiceBooking Booking { get; set; } = null!;

    public MarketplaceExecutionReportStatus Status { get; set; } = MarketplaceExecutionReportStatus.Running;

    public DateTime? StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public MarketplaceAttendanceStatus Attendance { get; set; } = MarketplaceAttendanceStatus.Unknown;

    public string? Summary { get; set; }
    public string? Issues { get; set; }
    public string? ReportContent { get; set; }
    public string? VitalSignsJson { get; set; }

    public string? SubmittedByUserId { get; set; }
    public string? SupervisorUserId { get; set; }
    public DateTime? SupervisorConfirmedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
