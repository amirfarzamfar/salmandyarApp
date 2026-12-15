namespace Salmandyar.Domain.Enums;

/// <summary>شدت بالینی هشدار. مقادیر با شدت‌های موجود مرتبط هم‌راستا هستند.</summary>
public enum AlertSeverity
{
    Info = 0,
    Low = 1,
    Medium = 2,
    High = 3,
    Critical = 4
}

/// <summary>دستهٔ منبع رویداد هشدار.</summary>
public enum AlertEventSourceType
{
    VitalSign = 0,
    Medication = 1,
    CarePlan = 2,
    Custom = 3
}

/// <summary>شاخص قابل پایش در قواعد هشدار؛ منطبق بر مدل واقعی <c>VitalSign</c>.</summary>
public enum AlertMetric
{
    SystolicBloodPressure = 0,
    DiastolicBloodPressure = 1,
    MeanArterialPressure = 2,
    PulseRate = 3,
    RespiratoryRate = 4,
    BodyTemperature = 5,
    OxygenSaturation = 6,
    BloodSugar = 7,
    Weight = 8,
    GlasgowComaScale = 9
}

/// <summary>عملگر مقایسه در قاعده هشدار.</summary>
public enum AlertComparisonOperator
{
    GreaterThan = 0,
    LessThan = 1,
    GreaterOrEqual = 2,
    LessOrEqual = 3,
    OutsideRange = 4,
    InsideRange = 5,
    ChangeFromBaseline = 6,
    TrendChange = 7
}

/// <summary>وضعیت رضایت/مجوز ارتباطی گیرنده.</summary>
public enum AlertConsentStatus
{
    Unknown = 0,
    Granted = 1,
    Denied = 2,
    Revoked = 3
}

/// <summary>رابطهٔ گیرنده با بیمار.</summary>
public enum AlertRecipientRelationship
{
    Patient = 0,
    FamilyMember = 1,
    ResponsibleNurse = 2,
    Caregiver = 3,
    HeadNurse = 4,
    Physician = 5,
    OrganizationManager = 6,
    Other = 7
}

/// <summary>وضعیت چرخهٔ عمر رویداد هشدار.</summary>
public enum AlertEventStatus
{
    Open = 0,
    Acknowledged = 1,
    Escalated = 2,
    Resolved = 3,
    Expired = 4
}

/// <summary>وضعیت تحویل اعلان در صف Outbox.</summary>
public enum AlertDeliveryStatus
{
    Pending = 0,
    Queued = 1,
    Succeeded = 2,
    Failed = 3,
    Skipped = 4
}

/// <summary>دسته‌بندی الگوی پیام.</summary>
public enum AlertMessageCategory
{
    VitalSignAlert = 0,
    MedicationAlert = 1,
    CarePlanAlert = 2,
    Reminder = 3,
    CareTeamNotice = 4,
    FamilyMessage = 5,
    Custom = 6
}

/// <summary>دسته‌بندی/بیماری هدف الگوی قواعد هشدار.</summary>
public enum AlertRuleTemplateCategory
{
    General = 0,
    Elderly = 1,
    Diabetes = 2,
    Hypertension = 3,
    Respiratory = 4,
    PostOperative = 5,
    Organization = 6,
    Custom = 7
}

/// <summary>وضعیت تأیید الگو/قاعده/پیام.</summary>
public enum AlertApprovalStatus
{
    Draft = 0,
    PendingApproval = 1,
    Approved = 2,
    Retired = 3
}
