using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Marketplace;

// ==================== فاز ۳: یکپارچگی مراقبتی (Care Integration) ====================

/// <summary>نمای ۳۶۰ درجهٔ رزرو از منظر اتصال به زیرساخت مراقبتی موجود.</summary>
public class BookingCareIntegrationDto
{
    public Guid BookingId { get; set; }
    public string BookingCode { get; set; } = string.Empty;
    public string BookingTitle { get; set; } = string.Empty;
    public MarketplaceBookingStatus BookingStatus { get; set; }
    public DateTime? ScheduledStartAt { get; set; }

    public int? CareRecipientId { get; set; }
    public string? CareRecipientName { get; set; }

    public int? LinkedCarePlanId { get; set; }
    public string? LinkedCarePlanTitle { get; set; }
    public CarePlanStatus? LinkedCarePlanStatus { get; set; }

    public string? AssignedNurseUserId { get; set; }
    public string? AssignedNurseName { get; set; }

    public int TaskCount { get; set; }
    public List<CareIntegrationTaskDto> Tasks { get; set; } = new();

    public int NursingReportCount { get; set; }
    public List<CareIntegrationNursingReportDto> NursingReports { get; set; } = new();

    public bool HasSupervisorReview { get; set; }
    public string? SupervisorUserId { get; set; }
    public bool? SupervisorApproved { get; set; }
    public string? SupervisorNote { get; set; }
    public DateTime? SupervisorReviewedAt { get; set; }
}

public class CareIntegrationTaskDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string CategoryTitle { get; set; } = string.Empty;
    public CareTaskPriority Priority { get; set; }
    public CareTaskRecurrenceType RecurrenceType { get; set; }
    public TimeSpan ScheduledTime { get; set; }
    public DateTime TaskStartDate { get; set; }
    public DateTime? TaskEndDate { get; set; }
    public string? AssignedToUserId { get; set; }
    public bool IsActive { get; set; }
    public int PendingOccurrences { get; set; }
    public int CompletedOccurrences { get; set; }
}

public class CareIntegrationNursingReportDto
{
    public int Id { get; set; }
    public string Shift { get; set; } = string.Empty;
    public string AuthorUserId { get; set; } = string.Empty;
    public DateOnly ReportDate { get; set; }
    public string Content { get; set; } = string.Empty;
    public int DetailCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>اتصال رزرو به پروندهٔ بیمار موجود.</summary>
public class LinkBookingCareRecipientDto
{
    [Required]
    public int CareRecipientId { get; set; }

    [MaxLength(1024)]
    public string? Note { get; set; }
}

/// <summary>تخصیص پرستار مسئول به رزرو و ایجاد تخصیص مراقبتی.</summary>
public class AssignBookingNurseDto
{
    [Required]
    public string NurseUserId { get; set; } = string.Empty;

    public ShiftSlot? ShiftSlot { get; set; }

    [MaxLength(1024)]
    public string? Note { get; set; }
}

/// <summary>اتصال رزرو به یک برنامهٔ مراقبتی موجود.</summary>
public class LinkBookingCarePlanDto
{
    [Required]
    public int CarePlanId { get; set; }

    [MaxLength(1024)]
    public string? Note { get; set; }
}

/// <summary>ساخت برنامهٔ مراقبتی پیش‌نویس از روی رزرو و اتصال آن.</summary>
public class CreateBookingCarePlanDto
{
    [Required]
    [MaxLength(256)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? Description { get; set; }

    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
}

/// <summary>تولید یک وظیفهٔ مراقبتی در برنامهٔ متصل به رزرو.</summary>
public class GenerateBookingTaskDto
{
    [Required]
    [MaxLength(256)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(4000)]
    public string? Instructions { get; set; }

    /// <summary>در صورت خالی بودن، اولین دستهٔ فعال سامانه استفاده می‌شود.</summary>
    public int? CategoryId { get; set; }

    public CareTaskPriority Priority { get; set; } = CareTaskPriority.Normal;
    public CareTaskRecurrenceType RecurrenceType { get; set; } = CareTaskRecurrenceType.Once;
    public DateTime? TaskStartDate { get; set; }
    public DateTime? TaskEndDate { get; set; }
    public TimeSpan? ScheduledTime { get; set; }

    public bool RequiresSupervisorApproval { get; set; }
}

/// <summary>ثبت گزارش پرستاری در پروندهٔ بیمار بر اساس گزارش اجرای خدمت.</summary>
public class RecordNursingReportFromBookingDto
{
    [Required]
    [MaxLength(8000)]
    public string Content { get; set; } = string.Empty;

    [MaxLength(32)]
    public string? Shift { get; set; }

    /// <summary>در صورت true، متن گزارش از گزارش اجرای خدمت رزرو ساخته می‌شود (در صورت وجود).</summary>
    public bool UseExecutionReport { get; set; }
}

public class CareIntegrationSupervisionQueryDto
{
    public string? Search { get; set; }
    public MarketplaceBookingStatus? Status { get; set; }
    public bool? PendingOnly { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

public class CareIntegrationSupervisionItemDto
{
    public Guid BookingId { get; set; }
    public string BookingCode { get; set; } = string.Empty;
    public string BookingTitle { get; set; } = string.Empty;
    public MarketplaceBookingStatus BookingStatus { get; set; }
    public int? CareRecipientId { get; set; }
    public string? CareRecipientName { get; set; }
    public int? LinkedCarePlanId { get; set; }
    public string? AssignedNurseUserId { get; set; }
    public string? AssignedNurseName { get; set; }
    public bool HasExecutionReport { get; set; }
    public bool HasSupervisorReview { get; set; }
    public DateTime? ScheduledStartAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>نتیجهٔ بررسی سوپروایزر بر یکپارچگی مراقبتی رزرو.</summary>
public class CareIntegrationSupervisorReviewDto
{
    public bool Approve { get; set; }

    [MaxLength(2000)]
    public string? Note { get; set; }
}

/// <summary>خلاصهٔ مراقبتی قابل مشاهده برای خانواده/بیمار.</summary>
public class FamilyCareSummaryDto
{
    public int CareRecipientId { get; set; }
    public string CareRecipientName { get; set; } = string.Empty;
    public string CareLevel { get; set; } = string.Empty;
    public string CurrentStatus { get; set; } = string.Empty;

    public int ActiveBookingsCount { get; set; }
    public int CompletedBookingsCount { get; set; }

    public int? ActiveCarePlanId { get; set; }
    public string? ActiveCarePlanTitle { get; set; }

    public string? ResponsibleNurseUserId { get; set; }
    public string? ResponsibleNurseName { get; set; }

    public List<FamilyCareBookingDto> RecentBookings { get; set; } = new();
    public List<CareIntegrationNursingReportDto> RecentNursingReports { get; set; } = new();
}

public class FamilyCareBookingDto
{
    public Guid BookingId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public MarketplaceBookingStatus Status { get; set; }
    public DateTime? ScheduledStartAt { get; set; }
    public string? ProviderDisplayName { get; set; }
    public string? AssignedNurseUserId { get; set; }
    public bool HasExecutionReport { get; set; }
}
