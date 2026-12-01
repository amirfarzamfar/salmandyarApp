using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Medications;

/// <summary>
/// تاریخچه تغییرات نسخه/برنامه دارویی بیمار (Audit Trail).
///
/// این جدول کاملاً مستقل از رکورد جاری دارو است: <see cref="MedicationId"/> به‌صورت
/// یک شناسه ساده (بدون کلید خارجی و بدون Cascade) نگهداری می‌شود تا در صورت حذف
/// فیزیکی دارو، تاریخچه آن جداگانه و ماندگار باقی بماند. این تاریخچه با تاریخچه
/// اجرای نوبت‌های مصرف (MedicationDoseStatusHistory) متفاوت است و صرفاً تغییرات
/// برنامه/نسخه دارویی را ثبت می‌کند.
/// </summary>
public class MedicationChangeLog
{
    public long Id { get; set; }

    /// <summary>بیمار (CareRecipient) مرتبط با این رویداد.</summary>
    public int PatientId { get; set; }

    /// <summary>شناسه دارو — بدون کلید خارجی تا با حذف دارو از بین نرود.</summary>
    public int MedicationId { get; set; }

    /// <summary>نام دارو در لحظه وقوع رویداد (Snapshot).</summary>
    public string MedicationName { get; set; } = string.Empty;

    public MedicationChangeEventType EventType { get; set; }

    /// <summary>مقدار پیش از تغییر (نمایشی).</summary>
    public string? PreviousValue { get; set; }

    /// <summary>مقدار پس از تغییر (نمایشی).</summary>
    public string? NewValue { get; set; }

    /// <summary>توضیح رویداد.</summary>
    public string? Description { get; set; }

    /// <summary>علت تغییر (در صورت ثبت).</summary>
    public string? Reason { get; set; }

    public string? ChangedByUserId { get; set; }

    /// <summary>نام فرد انجام‌دهنده تغییر در لحظه ثبت.</summary>
    public string? ChangedByName { get; set; }

    /// <summary>نقش فرد انجام‌دهنده تغییر.</summary>
    public string? ChangedByRole { get; set; }

    /// <summary>توضیحات تکمیلی (مثلاً یادداشت مدیریتی).</summary>
    public string? Notes { get; set; }

    /// <summary>داده ساختاریافته تکمیلی به‌صورت JSON (مثلاً جزئیات ساعت‌های مصرف).</summary>
    public string? MetadataJson { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
