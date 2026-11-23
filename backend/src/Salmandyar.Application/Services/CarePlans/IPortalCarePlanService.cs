using Salmandyar.Application.DTOs.CarePlan;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// سرویس فقط-خواندنی پورتال بیمار/خانواده. اطلاعات حساس و اقدامات تخصصی فیلتر می‌شوند.
/// </summary>
public interface IPortalCarePlanService
{
    /// <summary>برنامه فعال بیمار جاری (رزولوشن بیمار از روی هویت کاربر).</summary>
    Task<PortalCarePlanDto?> GetActiveAsync(CarePlanActor actor, CancellationToken ct = default);

    Task<PortalCarePlanDailyDto?> GetDailyAsync(DateTime? date, CarePlanActor actor, CancellationToken ct = default);

    Task<List<PortalAdviceDto>> GetAdviceAsync(CarePlanActor actor, CancellationToken ct = default);
}
