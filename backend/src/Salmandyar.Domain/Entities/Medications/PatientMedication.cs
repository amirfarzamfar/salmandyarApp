using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Medications;

public class PatientMedication
{
    public int Id { get; set; }

    public int CareRecipientId { get; set; }
    public virtual CareRecipient CareRecipient { get; set; } = null!;

    public string Name { get; set; } = string.Empty;
    public string Form { get; set; } = string.Empty; // Tablet, Syrup, etc.
    public string Dosage { get; set; } = string.Empty; // e.g. "500mg"
    public string? Unit { get; set; } // واحد دوز (میلی‌گرم، میلی‌لیتر، عدد، …)
    public string Route { get; set; } = string.Empty; // e.g. "Oral"
    
    public MedicationFrequencyType FrequencyType { get; set; }
    public string? FrequencyDetail { get; set; } // e.g. "8" for Every 8 hours, or "08:00,20:00"
    
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    
    public bool IsPRN { get; set; }
    public bool HighAlert { get; set; }
    public MedicationCriticality Criticality { get; set; } = MedicationCriticality.Routine;

    public string? Instructions { get; set; }

    /// <summary>
    /// توقف موقت برنامه مصرف دارو. این پرچم صرفاً یک نشانگر بالینی/نمایشی است و
    /// نباید باعث حذف دارو از کاردکس یا تغییر منطق تولید نوبت‌های مصرف شود.
    /// </summary>
    public bool IsPaused { get; set; }
    public DateTime? PausedAt { get; set; }

    public int GracePeriodMinutes { get; set; } = 30;
    
    public bool NotifyPatient { get; set; }
    public bool NotifyNurse { get; set; }
    public bool NotifySupervisor { get; set; }
    public bool NotifyFamily { get; set; }
    public bool EscalationEnabled { get; set; }

    /// <summary>موجودی فعلی دارو؛ اعشاری است تا مقادیری مانند «نصف قرص» نیز قابل کسر باشد.</summary>
    public decimal TotalQuantity { get; set; }
    public int AlertLimit { get; set; }

    /// <summary>دوز پیش‌فرض کسر از موجودی در هر نوبت مصرف (در صورت نبود اسلات اختصاصی).</summary>
    public decimal DoseQuantity { get; set; } = 1;
    public bool AlertLowStockInAppEnabled { get; set; } = true;
    public bool AlertLowStockSmsEnabled { get; set; }
    public bool AlertLowStockEmailEnabled { get; set; }
    public bool AlertLowStockPatient { get; set; }
    public bool AlertLowStockNurse { get; set; }
    public bool AlertLowStockFamily { get; set; }
    public bool AlertLowStockAdmin { get; set; }
    public string? AlertLowStockCustomPhone { get; set; }
    public string? AlertLowStockCustomEmail { get; set; }
    public bool IsLowStockAlertActive { get; set; }
    public DateTime? LowStockAlertActivatedAt { get; set; }

    /// <summary>
    /// JSON-serialized advanced notification definitions (one or more channels,
    /// multiple recipients and immediate/relative/absolute scheduling). Mirrors
    /// the service-notification composer so medications gain the same control.
    /// </summary>
    public string? NotificationsJson { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
    public string? CreatedByUserId { get; set; }

    public virtual ICollection<MedicationDose> Doses { get; set; } = new List<MedicationDose>();
    public virtual ICollection<MedicationScheduleSlot> ScheduleSlots { get; set; } = new List<MedicationScheduleSlot>();
    public virtual ICollection<MedicationInventoryTransaction> InventoryTransactions { get; set; } = new List<MedicationInventoryTransaction>();
    public virtual ICollection<MedicationAlertHistory> AlertHistories { get; set; } = new List<MedicationAlertHistory>();
    public virtual ICollection<MedicationNotificationRecord> NotificationRecords { get; set; } = new List<MedicationNotificationRecord>();
}
