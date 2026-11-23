namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// ارسال رویدادهای RealTime ماژول برنامه مراقبتی به گروه بیمار (SignalR).
/// پیاده‌سازی در لایه API انجام می‌شود تا وابستگی به Hub ایجاد نشود.
/// </summary>
public interface ICarePlanRealtimeDispatcher
{
    /// <summary>
    /// ارسال رویداد <c>ReceiveCareTaskUpdate</c> به گروه <c>Patient_{patientId}</c>
    /// پس از تغییر وضعیت یک وظیفه/نمونه اجرا.
    /// </summary>
    Task NotifyCareTaskUpdateAsync(
        int patientId,
        long? occurrenceId = null,
        string? status = null,
        string? message = null,
        string? link = null);

    /// <summary>
    /// ارسال رویداد <c>ReceiveCarePlanUpdate</c> به گروه <c>Patient_{patientId}</c>
    /// پس از انتشار/ویرایش/توقف برنامه.
    /// </summary>
    Task NotifyPlanChangedAsync(int patientId, int carePlanId, string? message = null, string? link = null);
}
