using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Marketplace;

// ==================== Proposal (پیشنهاد قیمت) ====================

/// <summary>نمایش پیشنهاد قیمت ارائه‌دهنده برای یک درخواست خدمت.</summary>
public class ServiceProposalDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;

    public Guid ServiceRequestId { get; set; }
    public string RequestCode { get; set; } = string.Empty;
    public string RequestTitle { get; set; } = string.Empty;

    public Guid? ServiceListingId { get; set; }
    public string? ListingTitle { get; set; }

    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public bool ProviderVerified { get; set; }
    public int ProviderRatingAverage { get; set; }

    public string? ProviderUserId { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "IRT";
    public int? DurationMinutes { get; set; }
    public DateTime? ProposedStartAt { get; set; }
    public string? Terms { get; set; }
    public string? Description { get; set; }
    public List<string> IncludedServices { get; set; } = new();
    public decimal? AdditionalFees { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public MarketplaceProposalStatus Status { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime? DecidedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateServiceProposalDto
{
    [Required]
    public Guid ServiceRequestId { get; set; }

    public Guid? ServiceListingId { get; set; }
    public Guid? ProviderProfileId { get; set; }

    [Range(0, 1_000_000_000)]
    public decimal Amount { get; set; }

    public int? DurationMinutes { get; set; }
    public DateTime? ProposedStartAt { get; set; }

    [MaxLength(2000)]
    public string? Terms { get; set; }

    [MaxLength(2000)]
    public string? Description { get; set; }

    public List<string> IncludedServices { get; set; } = new();
    public decimal? AdditionalFees { get; set; }
    public DateTime? ExpiresAt { get; set; }
}

public class UpdateServiceProposalDto
{
    [Range(0, 1_000_000_000)]
    public decimal Amount { get; set; }

    public int? DurationMinutes { get; set; }
    public DateTime? ProposedStartAt { get; set; }

    [MaxLength(2000)]
    public string? Terms { get; set; }

    [MaxLength(2000)]
    public string? Description { get; set; }

    public List<string> IncludedServices { get; set; } = new();
    public decimal? AdditionalFees { get; set; }
    public DateTime? ExpiresAt { get; set; }
}

/// <summary>تصمیم متقاضی روی یک پیشنهاد (پذیرش یا رد).</summary>
public class ProposalDecisionDto
{
    public bool Accept { get; set; }

    [MaxLength(1024)]
    public string? Reason { get; set; }
}

public class ServiceProposalQueryDto
{
    public Guid? ServiceRequestId { get; set; }
    public Guid? ProviderProfileId { get; set; }
    public MarketplaceProposalStatus? Status { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

// ==================== Booking (رزرو) ====================

public class ServiceBookingDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;

    public Guid ServiceRequestId { get; set; }
    public string RequestCode { get; set; } = string.Empty;
    public Guid? AcceptedProposalId { get; set; }

    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public string? ProviderUserId { get; set; }
    public string ServiceSeekerUserId { get; set; } = string.Empty;
    public string? ServiceSeekerName { get; set; }

    public int? CareRecipientId { get; set; }
    public string? CareRecipientName { get; set; }

    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public Guid? ServiceListingId { get; set; }

    public string Title { get; set; } = string.Empty;
    public string? Province { get; set; }
    public string? City { get; set; }
    public string? Address { get; set; }

    public DateTime? ScheduledStartAt { get; set; }
    public int? DurationMinutes { get; set; }
    public decimal? AgreedAmount { get; set; }
    public string Currency { get; set; } = "IRT";

    public MarketplaceBookingStatus Status { get; set; }
    public MarketplaceCancellationReason CancellationReason { get; set; }
    public string? CancellationNote { get; set; }
    public string? CancelledByUserId { get; set; }

    public DateTime? ConfirmedAt { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime? CancelledAt { get; set; }

    public int? LinkedCarePlanId { get; set; }
    public string? AssignedNurseUserId { get; set; }
    public string? AgreementTerms { get; set; }

    public bool HasReview { get; set; }
    public bool HasExecutionReport { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>ایجاد رزرو از یک پیشنهاد پذیرفته‌شده.</summary>
public class CreateBookingFromProposalDto
{
    [Required]
    public Guid ProposalId { get; set; }

    public DateTime? ScheduledStartAt { get; set; }

    [MaxLength(4000)]
    public string? AgreementTerms { get; set; }
}

/// <summary>به‌روزرسانی زمان/شرایط رزرو.</summary>
public class UpdateBookingScheduleDto
{
    public DateTime? ScheduledStartAt { get; set; }
    public int? DurationMinutes { get; set; }

    [MaxLength(4000)]
    public string? AgreementTerms { get; set; }
}

public class CancelBookingDto
{
    public MarketplaceCancellationReason Reason { get; set; } = MarketplaceCancellationReason.ConditionsChanged;

    [MaxLength(1024)]
    public string? Note { get; set; }
}

public class ServiceBookingQueryDto
{
    public string? Search { get; set; }
    public MarketplaceBookingStatus? Status { get; set; }
    public Guid? ProviderProfileId { get; set; }
    public Guid? ServiceRequestId { get; set; }
    public string? City { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

// ==================== Availability & Calendar (تقویم) ====================

public class ProviderAvailabilityDto
{
    public Guid Id { get; set; }
    public Guid ProviderProfileId { get; set; }
    public MarketplaceWeekDay WeekDay { get; set; }
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public int Capacity { get; set; }
    public bool IsActive { get; set; }
}

public class CreateProviderAvailabilityDto
{
    public MarketplaceWeekDay WeekDay { get; set; }
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }

    [Range(1, 100)]
    public int Capacity { get; set; } = 1;

    public bool IsActive { get; set; } = true;
}

public class UpdateProviderAvailabilityDto : CreateProviderAvailabilityDto
{
}

public class ProviderTimeOffDto
{
    public Guid Id { get; set; }
    public Guid ProviderProfileId { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public string? Reason { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateProviderTimeOffDto
{
    [Required]
    public DateTime StartAt { get; set; }

    [Required]
    public DateTime EndAt { get; set; }

    [MaxLength(512)]
    public string? Reason { get; set; }
}

/// <summary>تقویم کاری ارائه‌دهنده: الگوی هفتگی، مرخصی‌ها و رزروهای فعال.</summary>
public class ProviderCalendarDto
{
    public Guid ProviderProfileId { get; set; }
    public List<ProviderAvailabilityDto> WeeklySlots { get; set; } = new();
    public List<ProviderTimeOffDto> TimeOffs { get; set; } = new();
    public List<ProviderCalendarBookingDto> UpcomingBookings { get; set; } = new();
}

public class ProviderCalendarBookingDto
{
    public Guid BookingId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public DateTime? ScheduledStartAt { get; set; }
    public int? DurationMinutes { get; set; }
    public MarketplaceBookingStatus Status { get; set; }
}

/// <summary>بررسی در دسترس بودن یک ارائه‌دهنده در بازهٔ زمانی مشخص.</summary>
public class ProviderSlotCheckDto
{
    [Required]
    public DateTime StartAt { get; set; }

    public int DurationMinutes { get; set; } = 60;
}

public class ProviderSlotCheckResultDto
{
    public bool IsAvailable { get; set; }
    public string? Reason { get; set; }
    public List<ProviderSlotDto> SuggestedSlots { get; set; } = new();
}

public class ProviderSlotDto
{
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
}

// ==================== Execution Report (اجرای خدمت) ====================

public class ServiceExecutionReportDto
{
    public Guid Id { get; set; }
    public Guid BookingId { get; set; }
    public string BookingCode { get; set; } = string.Empty;
    public MarketplaceExecutionReportStatus Status { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public MarketplaceAttendanceStatus Attendance { get; set; }
    public string? Summary { get; set; }
    public string? Issues { get; set; }
    public string? ReportContent { get; set; }
    public string? VitalSignsJson { get; set; }
    public string? SubmittedByUserId { get; set; }
    public string? SupervisorUserId { get; set; }
    public DateTime? SupervisorConfirmedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class SaveExecutionReportDto
{
    public MarketplaceAttendanceStatus Attendance { get; set; } = MarketplaceAttendanceStatus.Unknown;
    public DateTime? StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }

    [MaxLength(2000)]
    public string? Summary { get; set; }

    [MaxLength(2000)]
    public string? Issues { get; set; }

    [MaxLength(8000)]
    public string? ReportContent { get; set; }

    /// <summary>علائم حیاتی ثبت‌شده به‌صورت JSON (اختیاری).</summary>
    public string? VitalSignsJson { get; set; }

    /// <summary>ثبت نهایی گزارش (previously Running).</summary>
    public bool Submit { get; set; }
}

public class ExecutionSupervisorReviewDto
{
    public bool Confirm { get; set; }

    [MaxLength(2000)]
    public string? Note { get; set; }
}

// ==================== Review (ارزیابی) ====================

public class ServiceReviewDto
{
    public Guid Id { get; set; }
    public Guid BookingId { get; set; }
    public string BookingCode { get; set; } = string.Empty;
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public string ReviewerUserId { get; set; } = string.Empty;
    public string? ReviewerName { get; set; }
    public int PunctualityRating { get; set; }
    public int ProfessionalismRating { get; set; }
    public int QualityRating { get; set; }
    public int CommitmentRating { get; set; }
    public int CommunicationRating { get; set; }
    public int OverallRating { get; set; }
    public string? Comment { get; set; }
    public string? ProviderReply { get; set; }
    public DateTime? ProviderRepliedAt { get; set; }
    public MarketplaceReviewStatus Status { get; set; }
    public bool IsReported { get; set; }
    public string? ModerationNote { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateServiceReviewDto
{
    [Required]
    public Guid BookingId { get; set; }

    [Range(1, 5)]
    public int PunctualityRating { get; set; } = 5;

    [Range(1, 5)]
    public int ProfessionalismRating { get; set; } = 5;

    [Range(1, 5)]
    public int QualityRating { get; set; } = 5;

    [Range(1, 5)]
    public int CommitmentRating { get; set; } = 5;

    [Range(1, 5)]
    public int CommunicationRating { get; set; } = 5;

    [Range(1, 5)]
    public int OverallRating { get; set; } = 5;

    [MaxLength(2000)]
    public string? Comment { get; set; }
}

public class ProviderReplyDto
{
    [Required]
    [MaxLength(2000)]
    public string Reply { get; set; } = string.Empty;
}

public class ReviewModerationDto
{
    [Required]
    public MarketplaceReviewStatus Status { get; set; }

    [MaxLength(1024)]
    public string? Note { get; set; }
}

public class ServiceReviewQueryDto
{
    public Guid? ProviderProfileId { get; set; }
    public MarketplaceReviewStatus? Status { get; set; }
    public bool? ReportedOnly { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

/// <summary>خلاصهٔ امتیاز یک ارائه‌دهنده بر اساس نظرات واقعی منتشرشده.</summary>
public class ProviderRatingSummaryDto
{
    public Guid ProviderProfileId { get; set; }
    public int ReviewCount { get; set; }
    public int OverallAverage { get; set; }
    public int PunctualityAverage { get; set; }
    public int ProfessionalismAverage { get; set; }
    public int QualityAverage { get; set; }
    public int CommitmentAverage { get; set; }
    public int CommunicationAverage { get; set; }
    public Dictionary<int, int> Distribution { get; set; } = new();
}

// ==================== Complaint (شکایت) ====================

public class MarketplaceComplaintDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string ComplainantUserId { get; set; } = string.Empty;
    public string? ComplainantName { get; set; }
    public Guid? BookingId { get; set; }
    public string? BookingCode { get; set; }
    public Guid? ServiceRequestId { get; set; }
    public Guid? AgainstProviderProfileId { get; set; }
    public string? AgainstProviderDisplayName { get; set; }
    public MarketplaceComplaintType Type { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public List<string> Attachments { get; set; } = new();
    public MarketplaceComplaintStatus Status { get; set; }
    public string? ProviderResponse { get; set; }
    public DateTime? ProviderRespondedAt { get; set; }
    public string? ResolutionNote { get; set; }
    public string? ResolvedByUserId { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class CreateComplaintDto
{
    public Guid? BookingId { get; set; }
    public Guid? ServiceRequestId { get; set; }
    public Guid? AgainstProviderProfileId { get; set; }

    [Required]
    public MarketplaceComplaintType Type { get; set; }

    [Required]
    [MaxLength(256)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(4000)]
    public string? Description { get; set; }

    public List<string> AttachmentPaths { get; set; } = new();
}

public class ProviderComplaintResponseDto
{
    [Required]
    [MaxLength(4000)]
    public string Response { get; set; } = string.Empty;
}

public class ResolveComplaintDto
{
    [Required]
    public MarketplaceComplaintStatus Status { get; set; }

    [MaxLength(4000)]
    public string? ResolutionNote { get; set; }
}

public class ComplaintQueryDto
{
    public string? Search { get; set; }
    public MarketplaceComplaintStatus? Status { get; set; }
    public MarketplaceComplaintType? Type { get; set; }
    public Guid? AgainstProviderProfileId { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

// ==================== Support (پشتیبانی) ====================

public class SupportMessageDto
{
    public Guid Id { get; set; }
    public string AuthorUserId { get; set; } = string.Empty;
    public string? AuthorName { get; set; }
    public bool IsStaff { get; set; }
    public string Body { get; set; } = string.Empty;
    public List<string> Attachments { get; set; } = new();
    public DateTime CreatedAt { get; set; }
}

public class SupportTicketDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string CreatedByUserId { get; set; } = string.Empty;
    public string? CreatedByName { get; set; }
    public Guid? BookingId { get; set; }
    public Guid? ServiceRequestId { get; set; }
    public MarketplaceSupportCategory Category { get; set; }
    public MarketplaceSupportStatus Status { get; set; }
    public MarketplaceSupportPriority Priority { get; set; }
    public string Subject { get; set; } = string.Empty;
    public string? AssignedToUserId { get; set; }
    public string? ResolutionNote { get; set; }
    public DateTime? FirstRespondedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public int? SatisfactionRating { get; set; }
    public int MessageCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<SupportMessageDto> Messages { get; set; } = new();
}

public class CreateSupportTicketDto
{
    public Guid? BookingId { get; set; }
    public Guid? ServiceRequestId { get; set; }

    [Required]
    public MarketplaceSupportCategory Category { get; set; }

    public MarketplaceSupportPriority Priority { get; set; } = MarketplaceSupportPriority.Normal;

    [Required]
    [MaxLength(512)]
    public string Subject { get; set; } = string.Empty;

    [MaxLength(8000)]
    public string? FirstMessage { get; set; }
}

public class AddSupportMessageDto
{
    [Required]
    [MaxLength(8000)]
    public string Body { get; set; } = string.Empty;

    public List<string> AttachmentPaths { get; set; } = new();
}

public class UpdateSupportTicketDto
{
    public MarketplaceSupportStatus? Status { get; set; }
    public MarketplaceSupportPriority? Priority { get; set; }
    public string? AssignedToUserId { get; set; }

    [MaxLength(4000)]
    public string? ResolutionNote { get; set; }
}

public class RateSupportTicketDto
{
    [Range(1, 5)]
    public int SatisfactionRating { get; set; }
}

public class SupportTicketQueryDto
{
    public string? Search { get; set; }
    public MarketplaceSupportStatus? Status { get; set; }
    public MarketplaceSupportCategory? Category { get; set; }
    public MarketplaceSupportPriority? Priority { get; set; }
    public string? AssignedToUserId { get; set; }
    public bool? MineOnly { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

// ==================== Replacement (جایگزینی نیرو) ====================

public class ProviderReplacementRequestDto
{
    public Guid Id { get; set; }
    public Guid BookingId { get; set; }
    public string BookingCode { get; set; } = string.Empty;
    public string RequestedByUserId { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public MarketplaceReplacementStatus Status { get; set; }
    public Guid? ProposedProviderProfileId { get; set; }
    public string? ProposedProviderDisplayName { get; set; }
    public string? DecisionNote { get; set; }
    public string? DecidedByUserId { get; set; }
    public DateTime? DecidedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<ProviderReplacementCandidateDto> Candidates { get; set; } = new();
}

public class ProviderReplacementCandidateDto
{
    public Guid ProviderProfileId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public bool Verified { get; set; }
    public int RatingAverage { get; set; }
    public bool Available { get; set; }
    public string? Reason { get; set; }
}

public class CreateReplacementRequestDto
{
    [Required]
    public Guid BookingId { get; set; }

    [MaxLength(1024)]
    public string? Reason { get; set; }
}

public class ResolveReplacementDto
{
    public bool Approve { get; set; }
    public Guid? ProposedProviderProfileId { get; set; }

    [MaxLength(1024)]
    public string? Note { get; set; }
}

public class ReplacementQueryDto
{
    public Guid? BookingId { get; set; }
    public MarketplaceReplacementStatus? Status { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}
