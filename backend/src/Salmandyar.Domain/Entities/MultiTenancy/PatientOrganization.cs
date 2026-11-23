using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// موجودیت واسط ارتباط بیمار (CareRecipient) با سازمان.
/// یک بیمار می‌تواند هم‌زمان تحت پوشش چند سازمان باشد (بیمارستان، مؤسسه پرستاری، آزمایشگاه ...).
/// اطلاعات هویتی پایه در CareRecipient باقی می‌ماند و این جدول فقط ارتباط/وضعیت سازمانی را نگه می‌دارد.
/// </summary>
public class PatientOrganization
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    public int CareRecipientId { get; set; }
    public virtual CareRecipient CareRecipient { get; set; } = null!;

    /// <summary>کد بیمار در محدوده همان سازمان (اختیاری و یکتا در هر سازمان).</summary>
    public string? OrganizationPatientCode { get; set; }

    public PatientOrganizationStatus Status { get; set; } = PatientOrganizationStatus.Active;

    /// <summary>آیا این سازمان، سازمان اصلی/پرونده‌دهنده بیمار است؟</summary>
    public bool IsPrimary { get; set; }

    /// <summary>یادداشت/توضیح داخلی سازمان درباره این بیمار.</summary>
    public string? InternalNotes { get; set; }

    /// <summary>سطح دسترسی سازمان به پرونده بیمار (فقط خواندن یا کامل).</summary>
    public PatientRecordAccessLevel AccessLevel { get; set; } = PatientRecordAccessLevel.Full;

    public string? LinkedByUserId { get; set; }

    public DateTime LinkedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UnlinkedAt { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
