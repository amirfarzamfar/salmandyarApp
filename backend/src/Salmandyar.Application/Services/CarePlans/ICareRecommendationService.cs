using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// موتور هوشمند تحلیل وضعیت بیمار و پیشنهاد برنامه مراقبتی (دستیار تصمیم‌یار، نه تصمیم‌گیر مستقل).
/// تمام منطق به‌صورت قواعد قطعی سمت سرور پیاده‌سازی می‌شود، هر پیشنهاد دلیل و مبنای داده دارد
/// و در صورت نیاز برای ممیزی ثبت می‌شود. هیچ پیشنهادی خودکار به برنامه فعال تبدیل نمی‌شود.
/// </summary>
public interface ICareRecommendationService
{
    /// <summary>تولید و (به‌صورت اختیاری) ثبت پیشنهادها برای یک بیمار.</summary>
    Task<CareConsultationResultDto> GenerateAsync(GenerateRecommendationsDto dto, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>خلاصه وضعیت فعلی بیمار برای شروع برنامه‌ریزی.</summary>
    Task<CarePatientSummaryDto> GetSummaryAsync(int careRecipientId, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>لیست پیشنهادهای ذخیره‌شده یک بیمار (یا برنامه).</summary>
    Task<List<CareRecommendationDto>> GetRecommendationsAsync(int careRecipientId, int? carePlanId, CareRecommendationStatus? status, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>ثبت رسیدگی پرستار به پیشنهاد (تأیید/رد) همراه با یادداشت.</summary>
    Task<CareRecommendationDto> HandleRecommendationAsync(long id, HandleRecommendationDto dto, CarePlanActor actor, CancellationToken ct = default);
}
