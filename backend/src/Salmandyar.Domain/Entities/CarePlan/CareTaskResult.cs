using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>نتیجه یا شواهد ثبت‌شده برای یک اجرای وظیفه</summary>
public class CareTaskResult
{
    public int Id { get; set; }

    public long OccurrenceId { get; set; }
    public virtual CareTaskOccurrence Occurrence { get; set; } = null!;

    public CareTaskOutputType ResultType { get; set; } = CareTaskOutputType.Text;

    public double? NumericValue { get; set; }
    public string? Unit { get; set; }
    public string? TextValue { get; set; }

    /// <summary>مسیر فایل در PrivateDocumentStorage (برای تصویر/فایل)</summary>
    public string? FilePath { get; set; }
    public string? FileName { get; set; }
    public string? MimeType { get; set; }

    public string RecordedByUserId { get; set; } = string.Empty;
    public DateTime RecordedAtUtc { get; set; } = DateTime.UtcNow;
}
