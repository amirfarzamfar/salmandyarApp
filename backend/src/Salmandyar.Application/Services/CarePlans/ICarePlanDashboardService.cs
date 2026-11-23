using Salmandyar.Application.DTOs.CarePlan;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// سرویس داشبورد اجرایی: شش شاخص، تایم‌لاین روزانه و گزارش پیشرفت با فیلترها.
/// </summary>
public interface ICarePlanDashboardService
{
    Task<CarePlanDashboardSummaryDto> GetSummaryAsync(CarePlanDashboardQueryDto query, CarePlanActor actor, CancellationToken ct = default);

    Task<List<CareTaskTimelineItemDto>> GetTimelineAsync(CarePlanTimelineQueryDto query, CarePlanActor actor, CancellationToken ct = default);

    Task<CarePlanProgressReportDto> GetProgressAsync(int carePlanId, DateTime from, DateTime to, CarePlanActor actor, CancellationToken ct = default);
}
