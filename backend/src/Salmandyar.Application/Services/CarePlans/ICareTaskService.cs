using Salmandyar.Application.DTOs.CarePlan;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// سرویس وظایف مراقبتی و اجرای آن‌ها (Occurrence) شامل تولید تکرار،
/// ثبت نتیجه/شواهد، skip/cancel و تأیید/رد سوپروایزر.
/// </summary>
public interface ICareTaskService
{
    // ---- تعریف وظیفه ----
    Task<List<CareTaskDto>> GetTasksAsync(CareTaskListQueryDto query, CarePlanActor actor, CancellationToken ct = default);
    Task<CareTaskDto> GetTaskByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default);
    Task<CareTaskDto> CreateTaskAsync(CreateCareTaskDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task<CareTaskDto> UpdateTaskAsync(int id, UpdateCareTaskDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task DeactivateTaskAsync(int id, CarePlanActor actor, CancellationToken ct = default);

    // ---- Occurrenceها (واحد اجرا) ----
    Task<List<CareTaskOccurrenceDto>> GetOccurrencesAsync(CareTaskOccurrenceQueryDto query, CarePlanActor actor, CancellationToken ct = default);
    Task<CareTaskOccurrenceDto> GetOccurrenceByIdAsync(long id, CarePlanActor actor, CancellationToken ct = default);

    Task<CareTaskOccurrenceDto> StartOccurrenceAsync(long id, CarePlanActor actor, CancellationToken ct = default);
    Task<CareTaskOccurrenceDto> CompleteOccurrenceAsync(long id, CompleteCareTaskOccurrenceDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task<CareTaskOccurrenceDto> SkipOccurrenceAsync(long id, SkipCareTaskOccurrenceDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task<CareTaskOccurrenceDto> CancelOccurrenceAsync(long id, CancelCareTaskOccurrenceDto dto, CarePlanActor actor, CancellationToken ct = default);

    Task<CareTaskOccurrenceDto> ApproveOccurrenceAsync(long id, CarePlanActor actor, CancellationToken ct = default);
    Task<CareTaskOccurrenceDto> RejectOccurrenceAsync(long id, RejectCareTaskOccurrenceDto dto, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>تولید Occurrenceها برای بازه مشخص (idempotent بر اساس قید یکتا).</summary>
    Task<int> GenerateOccurrencesAsync(int carePlanId, DateTime fromUtc, DateTime toUtc, CarePlanActor actor, CancellationToken ct = default);
}
