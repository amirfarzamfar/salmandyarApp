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
