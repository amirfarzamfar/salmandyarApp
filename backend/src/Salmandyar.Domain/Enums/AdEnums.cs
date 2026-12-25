namespace Salmandyar.Domain.Enums;

/// <summary>
/// وضعیت نمایش آگهی در سایت. این وضعیت کاملاً از وضعیت انتشار در پیام‌رسان بله جدا نگهداری می‌شود.
/// </summary>
public enum AdStatus
{
    Draft = 0,
    PendingApproval = 1,
    Approved = 2,
    Published = 3,
    Rejected = 4,
    Expired = 5,
    Archived = 6,
    Cancelled = 7
}

/// <summary>
/// وضعیت انتشار آگهی در پیام‌رسان بله (Outbox). مستقل از وضعیت سایت است.
/// </summary>
public enum AdBaleDeliveryStatus
{
    /// <summary>بدون برنامه انتشار</summary>
    None = 0,
    /// <summary>آماده زمان‌بندی</summary>
    ReadyForSchedule = 1,
    /// <summary>زمان‌بندی‌شده</summary>
    Scheduled = 2,
    /// <summary>در صف ارسال</summary>
    Queued = 3,
    /// <summary>در حال ارسال</summary>
    Sending = 4,
    /// <summary>ارسال‌شده</summary>
    Sent = 5,
    /// <summary>ارسال ناموفق</summary>
    Failed = 6,
    /// <summary>لغوشده</summary>
    Cancelled = 7
}

/// <summary>
/// نوع آگهی؛ معادل پنج دسته اصلی سامانه نیازمندی‌ها.
/// </summary>
public enum AdType
{
    /// <summary>استخدام و فرصت‌های شغلی</summary>
    Employment = 0,
    /// <summary>مراقبت و درخواست نیروی درمانی</summary>
    Care = 1,
    /// <summary>خدمات پزشکی و پرستاری</summary>
    MedicalService = 2,
    /// <summary>تجهیزات و ملزومات پزشکی</summary>
    Equipment = 3,
    /// <summary>همکاری و مشارکت</summary>
    Cooperation = 4
}

/// <summary>
/// مقصد انتشار در بله. برای هر مقصد یک رکورد انتشار مستقل ایجاد می‌شود.
/// </summary>
public enum AdPublicationDestination
{
    Channel = 0,
    Group = 1
}

/// <summary>
/// وضعیت پیگیری درخواست ارتباط ثبت‌شده توسط کاربران روی آگهی.
/// </summary>
public enum AdContactRequestStatus
{
    New = 0,
    InProgress = 1,
    Called = 2,
    Completed = 3,
    Cancelled = 4
}

public enum AdGenderRequirement
{
    Any = 0,
    Male = 1,
    Female = 2
}

public enum AdSalaryType
{
    Negotiable = 0,
    Fixed = 1,
    Range = 2
}

public enum AdSalaryUnit
{
    Monthly = 0,
    Daily = 1,
    Hourly = 2,
    PerSession = 3,
    PerShift = 4,
    Yearly = 5
}

public enum AdCooperationType
{
    FullTime = 0,
    PartTime = 1,
    ShiftWork = 2,
    NightShift = 3,
    FullDayNight = 4,
    Hourly = 5,
    DailyWage = 6,
    Shift12Hours = 7,
    Shift24Hours = 8,
    Contract = 9,
    Project = 10
}

public enum AdCareRecipientType
{
    Elderly = 0,
    Patient = 1,
    Child = 2,
    Disabled = 3,
    PostSurgery = 4,
    Other = 5
}

public enum AdConsciousnessLevel
{
    Alert = 0,
    Drowsy = 1,
    Confused = 2,
    Unconscious = 3
}

public enum AdMobilityStatus
{
    Independent = 0,
    NeedsAssistance = 1,
    Wheelchair = 2,
    Bedridden = 3
}

public enum AdServicePlace
{
    Home = 0,
    Center = 1,
    Clinic = 2,
    Hospital = 3,
    Online = 4
}

public enum AdPaymentType
{
    Negotiable = 0,
    Cash = 1,
    Card = 2,
    Online = 3,
    Installment = 4,
    Insurance = 5
}

public enum AdEquipmentCondition
{
    New = 0,
    Used = 1,
    Refurbished = 2
}

public enum AdEquipmentTransactionType
{
    Sale = 0,
    Purchase = 1,
    Rent = 2
}

public enum AdDutyType
{
    GeneralCare = 0,
    VitalSignsMonitoring = 1,
    BloodSugarMonitoring = 2,
    Injections = 3,
    WoundDressing = 4,
    Catheterization = 5,
    BathingAssistance = 6,
    FeedingAssistance = 7,
    MobilityAssistance = 8,
    PatientTransfer = 9,
    MedicationManagement = 10,
    Housekeeping = 11,
    Cooking = 12,
    ElderlyCompanionship = 13,
    Companionship = 14,
    NightCare = 15,
    DailyStatusReport = 16,
    Other = 17
}

public enum AdStatusChangedBy
{
    Admin = 0,
    System = 1,

    /// <summary>تغییر وضعیت توسط خودِ کاربر (صاحب آگهی) — مثلاً ثبت آگهی و ارسال برای بررسی.</summary>
    User = 2
}
