using Salmandyar.Application.DTOs.CarePlan;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// مدیریت دسته‌بندی اقدامات مراقبتی: دسته‌های سیستمی سراسری (فقط مدیریت) و دسته اختصاصی هر برنامه.
/// </summary>
public interface ICareActionCategoryService
{
    /// <summary>لیست دسته‌های سراسری فعال + دسته‌های اختصاصی یک برنامه (در صورت ارسال <paramref name="carePlanId"/>).</summary>
    Task<List<CareActionCategoryDto>> GetCategoriesAsync(int? carePlanId, bool includeInactive, CarePlanActor actor, CancellationToken ct = default);

    Task<CareActionCategoryDto> CreateCategoryAsync(CreateCareActionCategoryDto dto, CarePlanActor actor, CancellationToken ct = default);

    Task<CareActionCategoryDto> UpdateCategoryAsync(int id, UpdateCareActionCategoryDto dto, CarePlanActor actor, CancellationToken ct = default);
}
