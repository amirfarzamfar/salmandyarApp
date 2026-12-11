namespace Salmandyar.Domain.Enums;

public enum CarePlanStatus
{
    Draft = 0,
    Active = 1,
    Suspended = 2,
    Completed = 3,
    Archived = 4
}

public enum CareGoalType
{
    ShortTerm = 0,
    LongTerm = 1
}

public enum CareGoalStatus
{
    NotStarted = 0,
    InProgress = 1,
    Achieved = 2,
    NotAchieved = 3,
    Cancelled = 4
}

public enum CareTaskStatus
{
    Pending = 0,
    InProgress = 1,
    Completed = 2,
    Skipped = 3,
    Cancelled = 4
}

public enum CareTaskPriority
{
    Low = 0,
    Normal = 1,
    High = 2,
    Urgent = 3
}

public enum CareTaskRecurrenceType
{
    Once = 0,
    Daily = 1,
    Weekly = 2,
    Monthly = 3,
    SelectedWeekDays = 4
}

public enum CareTaskOutputType
{
    None = 0,
    Number = 1,
    Text = 2,
    Image = 3,
    File = 4,
    Multiple = 5
}

public enum CareApprovalStatus
{
    NotRequired = 0,
    Pending = 1,
    Approved = 2,
    Rejected = 3
}

public enum CareVitalMetric
{
    BloodPressure = 0,
    PulseRate = 1,
    BodyTemperature = 2,
    RespiratoryRate = 3,
    SpO2 = 4,
    BloodSugar = 5,
    Weight = 6,
    FluidIntake = 7
}

public enum CareMedicationSourceType
{
    DoctorOrder = 0,
    PlanAdjustment = 1
}

public enum CareMedicationStatus
{
    Active = 0,
    Discontinued = 1,
    Completed = 2
}

public enum CareNotificationChannel
{
    InApp = 0,
    Sms = 1,
    Realtime = 2
}

public enum CareNotificationStatus
{
    Pending = 0,
    Sent = 1,
    Failed = 2,
    Skipped = 3
}

public enum ConsciousnessLevel
{
    Alert = 0,
    Drowsy = 1,
    Confused = 2,
    Stuporous = 3,
    Comatose = 4
}

public enum MobilityStatus
{
    Independent = 0,
    NeedsAssistance = 1,
    WheelchairBound = 2,
    BedBound = 3
}

public enum FallRiskLevel
{
    Low = 0,
    Moderate = 1,
    High = 2
}

public enum NutritionStatus
{
    Normal = 0,
    AtRisk = 1,
    Malnourished = 2,
    NPO = 3
}

public enum SkinRiskLevel
{
    Low = 0,
    Moderate = 1,
    High = 2,
    HasWound = 3
}

public enum CognitiveStatus
{
    Normal = 0,
    MildImpairment = 1,
    ModerateImpairment = 2,
    SevereImpairment = 3,
    Delirium = 4
}

/// <summary>نوع پیشنهاد موتور هوشمند مراقبت.</summary>
public enum CareRecommendationType
{
    /// <summary>پیشنهاد تمپلیت مراقبتی مناسب.</summary>
    TemplateSuggestion = 0,
    /// <summary>پیشنهاد افزودن اقدام مراقبتی.</summary>
    ActionSuggestion = 1,
    /// <summary>نیاز به پایش بیشتر.</summary>
    MonitoringNeed = 2,
    /// <summary>اقدامی که در برنامه قبلی بوده ولی مدتی ثبت نشده.</summary>
    MissingAction = 3,
    /// <summary>روند غیرطبیعی یا قابل توجه در علائم حیاتی.</summary>
    VitalTrend = 4,
    /// <summary>تغییر قابل توجه آزمایش‌ها.</summary>
    LabChange = 5,
    /// <summary>نیاز احتمالی به ارزیابی مجدد وضعیت تحرک.</summary>
    MobilityReview = 6,
    /// <summary>نیاز احتمالی به ارزیابی خطر سقوط.</summary>
    FallRiskReview = 7,
    /// <summary>نیاز به بررسی وضعیت پوست و زخم.</summary>
    SkinWoundReview = 8,
    /// <summary>پیشنهاد بازبینی برنامه مراقبتی قبلی.</summary>
    PlanReview = 9,
    /// <summary>تناقض احتمالی بین برنامه فعلی و اطلاعات جدید پرونده.</summary>
    DataConflict = 10
}

/// <summary>اولویت بررسی پیشنهاد (نه شدت بالینی).</summary>
public enum CareRecommendationSeverity
{
    Info = 0,
    Low = 1,
    Medium = 2,
    High = 3,
    Critical = 4
}

/// <summary>وضعیت رسیدگی پرستار به پیشنهاد.</summary>
public enum CareRecommendationStatus
{
    New = 0,
    Acknowledged = 1,
    Accepted = 2,
    Dismissed = 3
}

/// <summary>مبنای تولید پیشنهاد؛ برای تفکیک منطق قطعی از سایر منابع.</summary>
public enum CareRecommendationSource
{
    /// <summary>قاعده قطعی سمت سرور (Deterministic Rule).</summary>
    Rule = 0,
    /// <summary>نگاشت تمپلیت.</summary>
    Template = 1
}
