using Salmandyar.Application.DTOs.CarePlan;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// سرویس پیکربندی پایش علائم حیاتی. داده‌های واقعی از <c>VitalSign</c> موجود خوانده می‌شوند
/// و این سرویس هیچ رکوردی در آن جدول نمی‌نویسد.
/// </summary>
public interface ICarePlanVitalMonitorService
{
    Task<List<CarePlanVitalMonitorDto>> GetMonitorsAsync(int carePlanId, CarePlanActor actor, CancellationToken ct = default);

    Task<CarePlanVitalMonitorDto> UpsertMonitorAsync(int carePlanId, UpsertCarePlanVitalMonitorDto dto, CarePlanActor actor, CancellationToken ct = default);

    Task DeleteMonitorAsync(int id, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>خواندن فقط-خواندنی مقادیر ثبت‌شده از <c>VitalSign</c> برای یک شاخص.</summary>
    Task<List<CareVitalReadingDto>> GetReadingsAsync(int carePlanId, int metric, DateTime? from, DateTime? to, int take, CarePlanActor actor, CancellationToken ct = default);
}
