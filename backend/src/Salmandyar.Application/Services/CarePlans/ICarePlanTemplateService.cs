using Salmandyar.Application.DTOs.CarePlan;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// کتابخانه تمپلیت‌های هوشمند مراقبتی: مدیریت تمپلیت‌ها، اعمال آن‌ها روی برنامه فعال
/// و ذخیره برنامه به‌عنوان تمپلیت شخصی.
/// </summary>
public interface ICarePlanTemplateService
{
    Task<List<CarePlanTemplateSummaryDto>> GetTemplatesAsync(CarePlanTemplateQueryDto query, CarePlanActor actor, CancellationToken ct = default);
    Task<CarePlanTemplateDto> GetTemplateByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default);
    Task<CarePlanTemplateDto> CreateTemplateAsync(CreateCarePlanTemplateDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task<CarePlanTemplateDto> UpdateTemplateAsync(int id, UpdateCarePlanTemplateDto dto, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>اعمال تمپلیت روی برنامه به‌عنوان وظایف واقعی (با جلوگیری از تکرار).</summary>
    Task<ApplyTemplateResultDto> ApplyTemplateAsync(int carePlanId, ApplyTemplateRequestDto dto, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>ذخیره برنامه فعلی به‌عنوان تمپلیت (شخصی یا سیستمی).</summary>
    Task<CarePlanTemplateDto> SavePlanAsTemplateAsync(int carePlanId, SavePlanAsTemplateDto dto, CarePlanActor actor, CancellationToken ct = default);
}
