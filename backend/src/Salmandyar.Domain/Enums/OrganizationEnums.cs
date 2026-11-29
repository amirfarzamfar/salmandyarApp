namespace Salmandyar.Domain.Enums;

/// <summary>نوع سازمان‌های چندگانه قابل پشتیبانی در پلتفرم.</summary>
public enum OrganizationType
{
    NursingInstitute = 1,      // مؤسسه خدمات پرستاری
    HomeCareCompany = 2,       // شرکت مراقبت در منزل
    Hospital = 3,              // بیمارستان
    Pharmacy = 4,              // داروخانه
    Laboratory = 5,            // آزمایشگاه
    NursingHome = 6,           // خانه سالمندان
    RehabilitationCenter = 7,  // مرکز توانبخشی
    MedicalCenter = 8,         // مرکز درمانی
    Other = 99                 // سایر
}

/// <summary>وضعیت چرخه عمر سازمان.</summary>
public enum OrganizationStatus
{
    PendingApproval = 0, // در انتظار تأیید
    Active = 1,          // فعال
    Suspended = 2,       // تعلیق‌شده
    Rejected = 3,        // ردشده
    Inactive = 4         // غیرفعال
}

/// <summary>وضعیت عضویت یک کاربر در سازمان.</summary>
public enum OrganizationMemberStatus
{
    Pending = 0,   // در انتظار پذیرش دعوت
    Active = 1,    // فعال
    Suspended = 2, // تعلیق‌شده
    Removed = 3    // حذف‌شده
}

/// <summary>وضعیت دعوت‌نامه عضویت سازمان.</summary>
public enum OrganizationInvitationStatus
{
    Pending = 0,
    Accepted = 1,
    Revoked = 2,
    Expired = 3
}

/// <summary>وضعیت اشتراک سازمان.</summary>
public enum SubscriptionStatus
{
    Trial = 0,           // دوره آزمایشی
    PendingPayment = 1,  // در انتظار پرداخت
    Active = 2,          // فعال
    Expired = 3,         // منقضی‌شده (مهلت تمدید)
    Suspended = 4,       // تعلیق‌شده
    Cancelled = 5        // لغو‌شده
}

/// <summary>دوره پرداخت پلن اشتراک.</summary>
public enum BillingPeriod
{
    Monthly = 1,
    Quarterly = 2,
    SemiAnnual = 3,
    Annual = 4,
    Custom = 9
}

/// <summary>وضعیت تراکنش پرداخت اشتراک.</summary>
public enum SubscriptionPaymentStatus
{
    Pending = 0,
    Paid = 1,
    Failed = 2,
    Refunded = 3
}

/// <summary>وضعیت درخواست اشتراک ثبت‌شده توسط سازمان.</summary>
public enum SubscriptionRequestStatus
{
    Pending = 0,   // در انتظار بررسی
    Approved = 1,  // تأییدشده
    Rejected = 2,  // ردشده
    Cancelled = 3  // لغوشده توسط سازمان
}

/// <summary>وضعیت تسویه کمیسیون سالمندیار.</summary>
public enum CommissionSettlementStatus
{
    Unsettled = 0,
    PartiallySettled = 1,
    Settled = 2
}

/// <summary>نوع تراکنش مالی سازمان.</summary>
public enum OrganizationTransactionType
{
    SubscriptionPayment = 1,
    SubscriptionRefund = 2,
    ModuleAddOn = 3,
    CapacityAddOn = 4,
    CommissionCharge = 5,
    Adjustment = 6
}

/// <summary>جهت تراکنش مالی.</summary>
public enum TransactionDirection
{
    Credit = 1, // واریز به سالمندیار
    Debit = 2   // بدهی/بازگشت
}

/// <summary>وضعیت ارتباط بیمار با یک سازمان.</summary>
public enum PatientOrganizationStatus
{
    Active = 1,     // تحت پوشش فعال
    Pending = 2,    // در انتظار تأیید
    Suspended = 3,  // تعلیق‌شده
    Discharged = 4  // ترخیص‌شده / پایان پوشش
}

/// <summary>سطح دسترسی سازمان به پرونده بیمار.</summary>
public enum PatientRecordAccessLevel
{
    ReadOnly = 1, // فقط مشاهده
    Full = 2      // دسترسی کامل طبق مجوزهای سازمان
}

/// <summary>وضعیت همکاری پرسنل با یک سازمان.</summary>
public enum EmployeeCollaborationStatus
{
    Active = 1,     // فعال
    OnLeave = 2,    // مرخصی
    Suspended = 3,  // تعلیق‌شده
    Terminated = 4  // پایان همکاری
}
