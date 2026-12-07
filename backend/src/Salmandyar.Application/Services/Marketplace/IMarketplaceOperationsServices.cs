using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Marketplace;

/// <summary>مدیریت پیشنهاد قیمت ارائه‌دهندگان برای درخواست‌های خدمت.</summary>
public interface IMarketplaceProposalService
{
    Task<PagedResponse<ServiceProposalDto>> GetPagedAsync(ServiceProposalQueryDto query);
    Task<ServiceProposalDto?> GetByIdAsync(Guid id);
    Task<List<ServiceProposalDto>> GetForRequestAsync(Guid requestId);
    Task<List<ServiceProposalDto>> GetMyProposalsAsync(string userId);
    Task<List<ServiceProposalDto>> GetProposalsForMyRequestAsync(string userId, Guid requestId);
    Task<ServiceProposalDto> CreateAsync(string userId, CreateServiceProposalDto dto);
    Task<ServiceProposalDto> UpdateAsync(string userId, Guid id, UpdateServiceProposalDto dto);
    Task<ServiceProposalDto> WithdrawAsync(string userId, Guid id);
    Task<ServiceProposalDto> DecideAsync(string userId, Guid id, ProposalDecisionDto dto);
    Task<int> ExpireStaleAsync();
}

/// <summary>مدیریت رزرو قطعی خدمت و انتقال وضعیت‌های آن.</summary>
public interface IMarketplaceBookingService
{
    Task<PagedResponse<ServiceBookingDto>> GetPagedAsync(ServiceBookingQueryDto query);
    Task<ServiceBookingDto?> GetByIdAsync(Guid id);
    Task<ServiceBookingDto> GetByIdForUserAsync(string userId, Guid id);
    Task<List<ServiceBookingDto>> GetMyBookingsAsync(string userId);
    Task<List<ServiceBookingDto>> GetProviderBookingsAsync(string userId);
    Task<ServiceBookingDto> CreateFromProposalAsync(string userId, CreateBookingFromProposalDto dto);
    Task<ServiceBookingDto> UpdateScheduleAsync(string userId, Guid id, UpdateBookingScheduleDto dto);
    Task<ServiceBookingDto> ConfirmAsync(string userId, Guid id);
    Task<ServiceBookingDto> StartAsync(string userId, Guid id);
    Task<ServiceBookingDto> CompleteAsync(string userId, Guid id);
    Task<ServiceBookingDto> CancelAsync(string userId, Guid id, CancelBookingDto dto);
    Task<ServiceBookingDto> AdminUpdateStatusAsync(Guid id, MarketplaceBookingStatus status, string actorUserId, string? note);
}

/// <summary>مدیریت تقویم کاری و ظرفیت ارائه‌دهنده.</summary>
public interface IProviderAvailabilityService
{
    Task<List<ProviderAvailabilityDto>> GetMyAvailabilityAsync(string userId);
    Task<ProviderAvailabilityDto> AddAvailabilityAsync(string userId, CreateProviderAvailabilityDto dto);
    Task<ProviderAvailabilityDto> UpdateAvailabilityAsync(string userId, Guid id, UpdateProviderAvailabilityDto dto);
    Task DeleteAvailabilityAsync(string userId, Guid id);

    Task<List<ProviderTimeOffDto>> GetMyTimeOffsAsync(string userId);
    Task<ProviderTimeOffDto> AddTimeOffAsync(string userId, CreateProviderTimeOffDto dto);
    Task DeleteTimeOffAsync(string userId, Guid id);

    Task<ProviderCalendarDto> GetMyCalendarAsync(string userId);
    Task<ProviderSlotCheckResultDto> CheckSlotAsync(Guid providerProfileId, ProviderSlotCheckDto dto);
}

/// <summary>ثبت و نظارت گزارش اجرای خدمت برای رزروها.</summary>
public interface IServiceExecutionService
{
    Task<ServiceExecutionReportDto?> GetByBookingAsync(Guid bookingId);
    Task<ServiceExecutionReportDto> SaveAsync(string userId, Guid bookingId, SaveExecutionReportDto dto);
    Task<ServiceExecutionReportDto> SupervisorReviewAsync(string userId, Guid bookingId, ExecutionSupervisorReviewDto dto);
}

/// <summary>مدیریت امتیازدهی و کیفیت خدمات.</summary>
public interface IServiceReviewService
{
    Task<PagedResponse<ServiceReviewDto>> GetPagedAsync(ServiceReviewQueryDto query);
    Task<List<ServiceReviewDto>> GetForProviderAsync(Guid providerProfileId);
    Task<List<ServiceReviewDto>> GetMineAsync(string userId);
    Task<ServiceReviewDto?> GetByBookingAsync(Guid bookingId);
    Task<ServiceReviewDto> CreateAsync(string userId, CreateServiceReviewDto dto);
    Task<ServiceReviewDto> ReplyAsync(string userId, Guid id, ProviderReplyDto dto);
    Task<ServiceReviewDto> ReportAsync(string userId, Guid id);
    Task<ServiceReviewDto> ModerateAsync(Guid id, ReviewModerationDto dto, string actorUserId);
    Task<ProviderRatingSummaryDto> GetProviderRatingSummaryAsync(Guid providerProfileId);
    Task RecalculateProviderRatingAsync(Guid providerProfileId);
}

/// <summary>مدیریت شکایت‌ها و اختلافات بازار.</summary>
public interface IMarketplaceComplaintService
{
    Task<PagedResponse<MarketplaceComplaintDto>> GetPagedAsync(ComplaintQueryDto query);
    Task<List<MarketplaceComplaintDto>> GetMineAsync(string userId);
    Task<MarketplaceComplaintDto?> GetByIdAsync(Guid id);
    Task<MarketplaceComplaintDto> CreateAsync(string userId, CreateComplaintDto dto);
    Task<MarketplaceComplaintDto> ProviderRespondAsync(string userId, Guid id, ProviderComplaintResponseDto dto);
    Task<MarketplaceComplaintDto> ResolveAsync(Guid id, ResolveComplaintDto dto, string actorUserId);
    Task DeleteAsync(string userId, Guid id);
}

/// <summary>مرکز ارتباط با مشتری و تیکت‌های پشتیبانی بازار.</summary>
public interface IMarketplaceSupportService
{
    Task<PagedResponse<SupportTicketDto>> GetPagedAsync(SupportTicketQueryDto query, string? requesterUserId);
    Task<List<SupportTicketDto>> GetMineAsync(string userId);
    Task<SupportTicketDto?> GetByIdAsync(Guid id, string? requesterUserId, bool staffView);
    Task<SupportTicketDto> CreateAsync(string userId, CreateSupportTicketDto dto);
    Task<SupportTicketDto> AddMessageAsync(string userId, Guid id, AddSupportMessageDto dto, bool isStaff);
    Task<SupportTicketDto> UpdateAsync(Guid id, UpdateSupportTicketDto dto, string actorUserId, bool isStaff);
    Task<SupportTicketDto> RateAsync(string userId, Guid id, RateSupportTicketDto dto);
    Task DeleteAsync(string userId, Guid id);
}

/// <summary>مدیریت جایگزینی نیرو برای رزروها.</summary>
public interface IProviderReplacementService
{
    Task<PagedResponse<ProviderReplacementRequestDto>> GetPagedAsync(ReplacementQueryDto query);
    Task<ProviderReplacementRequestDto?> GetByBookingAsync(Guid bookingId);
    Task<ProviderReplacementRequestDto?> GetByIdAsync(Guid id);
    Task<ProviderReplacementRequestDto> CreateAsync(string userId, CreateReplacementRequestDto dto);
    Task<ProviderReplacementRequestDto> ResolveAsync(Guid id, ResolveReplacementDto dto, string actorUserId);
}
