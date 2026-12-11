using Salmandyar.Application.DTOs.CarePlan;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// بانک اقدامات مراقبتی: کتابخانه ساختاریافته و قابل جست‌وجوی اقدامات.
/// اقدامات سیستمی فقط توسط نقش‌های مدیریتی ویرایش می‌شوند و اقدامات اختصاصی توسط پرستاران.
/// </summary>
public interface ICareActionDefinitionService
{
    Task<List<CareActionDefinitionDto>> GetDefinitionsAsync(CareActionDefinitionQueryDto query, CarePlanActor actor, CancellationToken ct = default);
    Task<CareActionDefinitionDto> GetDefinitionByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default);
    Task<CareActionDefinitionDto> CreateDefinitionAsync(CreateCareActionDefinitionDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task<CareActionDefinitionDto> UpdateDefinitionAsync(int id, UpdateCareActionDefinitionDto dto, CarePlanActor actor, CancellationToken ct = default);
}
