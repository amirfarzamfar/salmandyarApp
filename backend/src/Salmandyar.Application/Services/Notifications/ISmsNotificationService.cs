using Salmandyar.Application.DTOs.Notifications;
using Salmandyar.Application.DTOs.Users;

namespace Salmandyar.Application.Services.Notifications;

/// <summary>
/// ماژول مدیریت اعلان‌های پیامکی: خواندن/ذخیره تنظیمات هر رویداد،
/// پیش‌نمایش گیرندگان، جست‌وجوی کاربران و گزارش ارسال.
/// ارسال واقعی پیامک توسط <see cref="ISmsNotificationDispatcher"/> و سرویس پیامک موجود پروژه انجام می‌شود.
/// </summary>
public interface ISmsNotificationService
{
    Task<SmsNotificationMetadataDto> GetMetadataAsync();

    Task<List<SmsNotificationRuleDto>> GetRulesAsync();

    Task<SmsNotificationRuleDto> GetRuleAsync(string eventKey);

    Task<SmsNotificationRuleDto> UpdateRuleAsync(string eventKey, UpdateSmsNotificationRuleDto dto, string? updatedByUserId);

    /// <summary>پیش‌نمایش گیرندگان نهایی برای یک رویداد (پس از تجمیع و حذف تکراری‌ها).</summary>
    Task<List<SmsResolvedRecipientDto>> GetResolvedRecipientsAsync(string eventKey);

    /// <summary>جست‌وجوی کاربران سیستم بر اساس نام، نام خانوادگی یا شماره موبایل.</summary>
    Task<List<SmsRecipientCandidateDto>> SearchUsersAsync(string? query, int take = 20);

    /// <summary>دریافت اطلاعات کاربران انتخاب‌شده بر اساس شناسه (برای نمایش نام‌ها در رابط کاربری).</summary>
    Task<List<SmsRecipientCandidateDto>> GetUsersByIdsAsync(IEnumerable<string> ids);

    /// <summary>دریافت اعضای نقش‌های انتخابی (برای نمایش اینکه هر گروه شامل چه کاربرانی است).</summary>
    Task<List<SmsRecipientCandidateDto>> GetUsersByRolesAsync(IEnumerable<string> roles);

    Task<PaginatedResult<SmsDeliveryLogDto>> GetLogsAsync(SmsDeliveryLogFilterDto filter);
}
