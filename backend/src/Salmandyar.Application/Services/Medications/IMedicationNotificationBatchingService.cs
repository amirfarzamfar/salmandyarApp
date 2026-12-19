namespace Salmandyar.Application.Services.Medications;

/// <summary>
/// تجمیع پیامک‌های هشدار دارو (Medication Notification Batching).
/// همهٔ پیامک‌های هشدار دارویی بیمار (یادآور مصرف، عدم مصرف، عدم ثبت دارودهی و هر هشدار
/// دارویی دیگر) که زمان‌بندی آن‌ها در یک بازهٔ زمانی مشترک قرار می‌گیرد، برای هر
/// (بیمار، نوبت مصرف، نوع هشدار، گیرنده) در یک پیامک واحد تجمیع می‌شوند تا از ارسال چندین
/// پیامک مستقل برای یک بیمار در یک ساعت جلوگیری شود.
/// </summary>
public interface IMedicationNotificationBatchingService
{
    /// <summary>
    /// پیامک‌های تجمیعی سررسیدشده را می‌سازد و ارسال می‌کند. برای هر
    /// (بیمار، نوبت مصرف، نوع هشدار، گیرنده) تنها یک پیامک ارسال می‌شود و اجرای مجدد
    /// یا اجرای هم‌زمان چند Worker باعث ارسال تکراری نمی‌گردد.
    /// </summary>
    /// <returns>تعداد پیامک‌های تجمیعی که در این اجرا ارسال شد.</returns>
    Task<int> ProcessDueBatchesAsync(CancellationToken cancellationToken = default);
}
