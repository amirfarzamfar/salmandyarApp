using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;

namespace Salmandyar.Application.Services.Marketplace;

/// <summary>
/// فاز ۳ — یکپارچگی مراقبتی: اتصال رزرو به پروندهٔ بیمار، برنامهٔ مراقبتی و وظایف،
/// تخصیص پرستار، ثبت گزارش در پرونده، نظارت سوپروایزر و دسترسی خانواده.
/// تمام دسترسی‌ها در لایه سرویس (مالکیت/تخصیص) کنترل می‌شوند.
/// </summary>
public interface IMarketplaceCareIntegrationService
{
    /// <summary>نمای ۳۶۰ درجهٔ اتصال رزرو به زیرساخت مراقبتی.</summary>
    Task<BookingCareIntegrationDto> GetBookingIntegrationAsync(string userId, Guid bookingId, bool staffAccess);

    /// <summary>اتصال رزرو به پروندهٔ بیمار (CareRecipient).</summary>
    Task<BookingCareIntegrationDto> LinkCareRecipientAsync(string userId, Guid bookingId, LinkBookingCareRecipientDto dto);

    /// <summary>تخصیص پرستار مسئول به رزرو و ایجاد تخصیص مراقبتی (CareAssignment).</summary>
    Task<BookingCareIntegrationDto> AssignNurseAsync(string userId, Guid bookingId, AssignBookingNurseDto dto);

    /// <summary>اتصال رزرو به یک برنامهٔ مراقبتی موجود.</summary>
    Task<BookingCareIntegrationDto> LinkCarePlanAsync(string userId, Guid bookingId, LinkBookingCarePlanDto dto);

    /// <summary>ساخت برنامهٔ مراقبتی پیش‌نویس از روی رزرو و اتصال آن.</summary>
    Task<BookingCareIntegrationDto> CreateCarePlanFromBookingAsync(string userId, Guid bookingId, CreateBookingCarePlanDto dto);

    /// <summary>تولید یک وظیفهٔ مراقبتی در برنامهٔ متصل به رزرو.</summary>
    Task<BookingCareIntegrationDto> GenerateTaskAsync(string userId, Guid bookingId, GenerateBookingTaskDto dto);

    /// <summary>ثبت گزارش پرستاری در پروندهٔ بیمار بر اساس گزارش اجرای خدمت.</summary>
    Task<CareIntegrationNursingReportDto> RecordNursingReportAsync(string userId, Guid bookingId, RecordNursingReportFromBookingDto dto);

    /// <summary>صف نظارت سوپروایزر بر رزروهای نیازمند بررسی.</summary>
    Task<PagedResponse<CareIntegrationSupervisionItemDto>> GetSupervisionQueueAsync(CareIntegrationSupervisionQueryDto query);

    /// <summary>ثبت نتیجهٔ بررسی سوپروایزر بر یکپارچگی مراقبتی رزرو.</summary>
    Task<BookingCareIntegrationDto> SupervisorReviewAsync(string userId, Guid bookingId, CareIntegrationSupervisorReviewDto dto);

    /// <summary>خلاصهٔ مراقبتی یک بیمار برای خانواده/بیمار.</summary>
    Task<FamilyCareSummaryDto> GetFamilySummaryAsync(string userId, int careRecipientId);

    /// <summary>فهرست رزروهای مرتبط با یک بیمار (برای پرستار/سازمان/خانواده).</summary>
    Task<List<BookingCareIntegrationDto>> GetBookingsForCareRecipientAsync(string userId, int careRecipientId, bool staffAccess);

    /// <summary>فهرست رزروهای منتسب به پرستار تخصیص‌یافتهٔ جاری (پنل پرستار).</summary>
    Task<List<BookingCareIntegrationDto>> GetMyAssignedBookingsAsync(string userId);
}
