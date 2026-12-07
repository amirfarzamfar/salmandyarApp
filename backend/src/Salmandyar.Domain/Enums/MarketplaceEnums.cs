namespace Salmandyar.Domain.Enums;

/// <summary>نوع ارائه‌دهنده در یار بازار سالمندیار.</summary>
public enum MarketplaceProviderKind
{
    /// <summary>ارائه‌دهنده حقیقی (پرستار/مراقب) متصل به User.</summary>
    Individual = 1,
    /// <summary>ارائه‌دهنده حقوقی (سازمان) متصل به Organization.</summary>
    Organization = 2
}

/// <summary>وضعیت پروفایل ارائه‌دهنده در بازار.</summary>
public enum MarketplaceProviderStatus
{
    Draft = 0,
    PendingReview = 1,
    Verified = 2,
    Rejected = 3,
    Suspended = 4
}

/// <summary>سطح اعتبارسنجی ارائه‌دهنده.</summary>
public enum ProviderVerificationLevel
{
    /// <summary>احراز هویت</summary>
    Identity = 1,
    /// <summary>صلاحیت حرفه‌ای</summary>
    Professional = 2,
    /// <summary>صلاحیت خدمت</summary>
    Service = 3
}

/// <summary>وضعیت یک رکورد اعتبارسنجی یا مدرک ارائه‌دهنده.</summary>
public enum ProviderVerificationStatus
{
    Pending = 0,
    UnderReview = 1,
    CorrectionRequired = 2,
    Verified = 3,
    Rejected = 4,
    Suspended = 5,
    Expired = 6
}

/// <summary>وضعیت بازبینی یک مدرک بارگذاری‌شده.</summary>
public enum ProviderDocumentStatus
{
    Pending = 0,
    Approved = 1,
    CorrectionRequired = 2,
    Rejected = 3
}

/// <summary>وضعیت خدمت منتشرشده در بازار.</summary>
public enum ServiceListingStatus
{
    Draft = 0,
    PendingReview = 1,
    Published = 2,
    Rejected = 3,
    Suspended = 4
}

/// <summary>مدل قیمت‌گذاری خدمت.</summary>
public enum MarketplacePricingModel
{
    Negotiable = 0,
    Hourly = 1,
    Daily = 2,
    Overnight = 3,
    Shift = 4,
    Session = 5,
    Unit = 6,
    OrganizationTariff = 7
}

/// <summary>وضعیت درخواست خدمت در بازار.</summary>
public enum MarketplaceRequestStatus
{
    Draft = 0,
    Submitted = 1,
    UnderReview = 2,
    Approved = 3,
    Matching = 4,
    WaitingForProvider = 5,
    ProposalReceived = 6,
    NoProviderFound = 7,
    Cancelled = 8,
    Closed = 9
}

/// <summary>وضعیت پیشنهاد قیمت ارائه‌دهنده برای یک درخواست خدمت.</summary>
public enum MarketplaceProposalStatus
{
    Submitted = 0,
    UnderReview = 1,
    Accepted = 2,
    Rejected = 3,
    Expired = 4,
    Withdrawn = 5
}

/// <summary>وضعیت رزرو قطعی خدمت.</summary>
public enum MarketplaceBookingStatus
{
    PendingConfirmation = 0,
    Confirmed = 1,
    Scheduled = 2,
    InProgress = 3,
    Completed = 4,
    Cancelled = 5,
    Disputed = 6,
    NoShow = 7
}

/// <summary>دلیل لغو رزرو یا درخواست.</summary>
public enum MarketplaceCancellationReason
{
    None = 0,
    SeekerWithdrew = 1,
    ProviderWithdrew = 2,
    NoShow = 3,
    ConditionsChanged = 4,
    OrganizationIssue = 5,
    Emergency = 6
}

/// <summary>وضعیت حضور ارائه‌دهنده در اجرای خدمت.</summary>
public enum MarketplaceAttendanceStatus
{
    Unknown = 0,
    OnTime = 1,
    Late = 2,
    Absent = 3
}

/// <summary>وضعیت گزارش اجرای خدمت.</summary>
public enum MarketplaceExecutionReportStatus
{
    Running = 0,
    Submitted = 1,
    Confirmed = 2,
    Disputed = 3
}

/// <summary>وضعیت نظر/امتیاز ثبت‌شده برای خدمت انجام‌شده.</summary>
public enum MarketplaceReviewStatus
{
    Published = 0,
    PendingModeration = 1,
    Hidden = 2,
    Rejected = 3
}

/// <summary>موضوع شکایت / اختلاف در بازار.</summary>
public enum MarketplaceComplaintType
{
    ServiceQuality = 0,
    ProviderDelay = 1,
    NoShow = 2,
    FinancialDispute = 3,
    BookingIssue = 4,
    ReplacementRequest = 5,
    ProviderComplaint = 6,
    Other = 7
}

/// <summary>وضعیت شکایت / اختلاف.</summary>
public enum MarketplaceComplaintStatus
{
    Open = 0,
    UnderReview = 1,
    AwaitingProvider = 2,
    Resolved = 3,
    Rejected = 4,
    Closed = 5
}

/// <summary>دستهٔ موضوع تیکت پشتیبانی.</summary>
public enum MarketplaceSupportCategory
{
    RequestSubmission = 0,
    ProviderDelay = 1,
    NoShow = 2,
    QualityDissatisfaction = 3,
    FinancialIssue = 4,
    BookingProblem = 5,
    ReplacementRequest = 6,
    ProviderComplaint = 7,
    Technical = 8,
    Other = 9
}

/// <summary>وضعیت تیکت پشتیبانی.</summary>
public enum MarketplaceSupportStatus
{
    Open = 0,
    InProgress = 1,
    WaitingForCustomer = 2,
    WaitingForSupport = 3,
    Resolved = 4,
    Closed = 5
}

/// <summary>اولویت تیکت پشتیبانی.</summary>
public enum MarketplaceSupportPriority
{
    Low = 0,
    Normal = 1,
    High = 2,
    Urgent = 3
}

/// <summary>وضعیت فرایند جایگزینی نیرو برای یک رزرو.</summary>
public enum MarketplaceReplacementStatus
{
    Requested = 0,
    Searching = 1,
    Proposed = 2,
    Approved = 3,
    Rejected = 4,
    Cancelled = 5
}

/// <summary>نوع روزهای کاری هفتگی برای تقویم ارائه‌دهنده (0=شنبه ... 6=جمعه).</summary>
public enum MarketplaceWeekDay
{
    Saturday = 0,
    Sunday = 1,
    Monday = 2,
    Tuesday = 3,
    Wednesday = 4,
    Thursday = 5,
    Friday = 6
}

// ==================== Business & Monetization (فاز ۴) ====================

/// <summary>دامنهٔ اعمال قاعدهٔ کمیسیون پلتفرم.</summary>
public enum MarketplaceCommissionScope
{
    /// <summary>قاعدهٔ سراسری پیش‌فرض.</summary>
    Global = 0,
    /// <summary>قاعدهٔ اختصاصی یک دستهٔ خدمت.</summary>
    Category = 1,
    /// <summary>قاعدهٔ اختصاصی یک ارائه‌دهنده.</summary>
    Provider = 2
}

/// <summary>روش پرداخت بازار.</summary>
public enum MarketplacePaymentMethod
{
    Online = 1,
    Cash = 2,
    CardToCard = 3,
    Wallet = 4,
    Installment = 5
}

/// <summary>وضعیت پرداخت یک رزرو.</summary>
public enum MarketplacePaymentStatus
{
    Pending = 0,
    Paid = 1,
    Failed = 2,
    Refunded = 3,
    PartiallyRefunded = 4
}

/// <summary>وضعیت تسویهٔ مالی ارائه‌دهنده (پرداخت به ارائه‌دهنده).</summary>
public enum MarketplaceSettlementStatus
{
    Requested = 0,
    Processing = 1,
    Paid = 2,
    Rejected = 3,
    Cancelled = 4
}

/// <summary>وضعیت قرارداد بازار بین متقاضی و ارائه‌دهنده.</summary>
public enum MarketplaceContractStatus
{
    Draft = 0,
    AwaitingSeekerSignature = 1,
    AwaitingProviderSignature = 2,
    Active = 3,
    Completed = 4,
    Cancelled = 5
}
