using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// سرویس مدیریت «برنامه مراقبتی»: CRUD، چرخه وضعیت، نسخه‌بندی، تاریخچه، ارزیابی و اهداف.
/// بررسی مالکیت/تخصیص در لایه سرویس و بررسی مجوز نقش در کنترلر انجام می‌شود.
/// </summary>
public interface ICarePlanService
{
    Task<PagedResponse<CarePlanListItemDto>> GetPagedAsync(CarePlanListQueryDto query, CarePlanActor actor, CancellationToken ct = default);

    Task<CarePlanDetailDto> GetByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default);

    Task<CarePlanDetailDto> CreateAsync(CreateCarePlanDto dto, CarePlanActor actor, CancellationToken ct = default);

    Task<CarePlanDetailDto> UpdateAsync(int id, UpdateCarePlanDto dto, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>تغییر وضعیت برنامه (Draft/Active/Suspended/Completed/Archived) با ثبت نسخه و تاریخچه.</summary>
    Task<CarePlanDetailDto> ChangeStatusAsync(int id, CarePlanStatus targetStatus, CarePlanStatusChangeDto dto, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>کپی/تمدید برنامه (پیش‌نویس جدید با <c>BasedOnPlanId</c>).</summary>
    Task<CarePlanDetailDto> CopyAsync(int id, CopyCarePlanDto dto, CarePlanActor actor, CancellationToken ct = default);

    Task<List<CarePlanVersionDto>> GetVersionsAsync(int id, CarePlanActor actor, CancellationToken ct = default);

    Task<List<CarePlanChangeLogDto>> GetHistoryAsync(int id, CarePlanActor actor, CancellationToken ct = default);

    // ---- ارزیابی بالینی ----
    Task<CarePlanAssessmentDto> UpsertAssessmentAsync(int planId, UpdateCarePlanAssessmentDto dto, CarePlanActor actor, CancellationToken ct = default);

    // ---- اهداف مراقبتی ----
    Task<List<CareGoalDto>> GetGoalsAsync(int planId, CarePlanActor actor, CancellationToken ct = default);
    Task<CareGoalDto> CreateGoalAsync(int planId, CreateCareGoalDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task<CareGoalDto> UpdateGoalAsync(int planId, int goalId, UpdateCareGoalDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task DeleteGoalAsync(int planId, int goalId, CarePlanActor actor, CancellationToken ct = default);
}
