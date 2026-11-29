using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>تبدیل مقادیر شمارشی و وضعیت‌ها به عنوان‌های نمایشی فارسی.</summary>
internal static class MultiTenancyMappings
{
    public static string TypeTitle(OrganizationType type) => type switch
    {
        OrganizationType.NursingInstitute => "مؤسسه خدمات پرستاری",
        OrganizationType.HomeCareCompany => "شرکت مراقبت در منزل",
        OrganizationType.Hospital => "بیمارستان",
        OrganizationType.Pharmacy => "داروخانه",
        OrganizationType.Laboratory => "آزمایشگاه",
        OrganizationType.NursingHome => "خانه سالمندان",
        OrganizationType.RehabilitationCenter => "مرکز توان‌بخشی",
        OrganizationType.MedicalCenter => "مرکز درمانی",
        _ => "سایر"
    };

    public static string StatusTitle(OrganizationStatus status) => status switch
    {
        OrganizationStatus.PendingApproval => "در انتظار تأیید",
        OrganizationStatus.Active => "فعال",
        OrganizationStatus.Suspended => "تعلیق‌شده",
        OrganizationStatus.Rejected => "ردشده",
        OrganizationStatus.Inactive => "غیرفعال",
        _ => "نامشخص"
    };

    public static string MemberStatusTitle(OrganizationMemberStatus status) => status switch
    {
        OrganizationMemberStatus.Pending => "در انتظار پذیرش",
        OrganizationMemberStatus.Active => "فعال",
        OrganizationMemberStatus.Suspended => "تعلیق‌شده",
        OrganizationMemberStatus.Removed => "حذف‌شده",
        _ => "نامشخص"
    };

    public static string InvitationStatusTitle(OrganizationInvitationStatus status) => status switch
    {
        OrganizationInvitationStatus.Pending => "در انتظار پذیرش",
        OrganizationInvitationStatus.Accepted => "پذیرفته‌شده",
        OrganizationInvitationStatus.Revoked => "لغو‌شده",
        OrganizationInvitationStatus.Expired => "منقضی‌شده",
        _ => "نامشخص"
    };

    public static string SubscriptionStatusTitle(SubscriptionStatus status) => status switch
    {
        SubscriptionStatus.Trial => "دوره آزمایشی",
        SubscriptionStatus.PendingPayment => "در انتظار پرداخت",
        SubscriptionStatus.Active => "فعال",
        SubscriptionStatus.Expired => "منقضی‌شده (مهلت تمدید)",
        SubscriptionStatus.Suspended => "تعلیق‌شده",
        SubscriptionStatus.Cancelled => "لغو‌شده",
        _ => "نامشخص"
    };

    public static string PaymentStatusTitle(SubscriptionPaymentStatus status) => status switch
    {
        SubscriptionPaymentStatus.Pending => "در انتظار پرداخت",
        SubscriptionPaymentStatus.Paid => "پرداخت‌شده",
        SubscriptionPaymentStatus.Failed => "ناموفق",
        SubscriptionPaymentStatus.Refunded => "بازگشت‌داده‌شده",
        _ => "نامشخص"
    };

    public static string BillingPeriodTitle(BillingPeriod period) => period switch
    {
        BillingPeriod.Monthly => "ماهانه",
        BillingPeriod.Quarterly => "سه‌ماهه",
        BillingPeriod.SemiAnnual => "شش‌ماهه",
        BillingPeriod.Annual => "سالانه",
        BillingPeriod.Custom => "سفارشی",
        _ => "نامشخص"
    };

    public static string SubscriptionRequestStatusTitle(SubscriptionRequestStatus status) => status switch
    {
        SubscriptionRequestStatus.Pending => "در انتظار بررسی",
        SubscriptionRequestStatus.Approved => "تأییدشده",
        SubscriptionRequestStatus.Rejected => "ردشده",
        SubscriptionRequestStatus.Cancelled => "لغوشده",
        _ => "نامشخص"
    };

    public static string TransactionTypeTitle(OrganizationTransactionType type) => type switch
    {
        OrganizationTransactionType.SubscriptionPayment => "پرداخت اشتراک",
        OrganizationTransactionType.SubscriptionRefund => "بازگشت پرداخت اشتراک",
        OrganizationTransactionType.ModuleAddOn => "خرید ماژول اضافه",
        OrganizationTransactionType.CapacityAddOn => "خرید ظرفیت اضافه",
        OrganizationTransactionType.CommissionCharge => "کارمزد خدمات",
        OrganizationTransactionType.Adjustment => "تعدیل",
        _ => "نامشخص"
    };

    public static string SettlementStatusTitle(CommissionSettlementStatus status) => status switch
    {
        CommissionSettlementStatus.Unsettled => "تسویه‌نشده",
        CommissionSettlementStatus.PartiallySettled => "تسویه جزئی",
        CommissionSettlementStatus.Settled => "تسویه‌شده",
        _ => "نامشخص"
    };

    public static string CollaborationStatusTitle(EmployeeCollaborationStatus status) => status switch
    {
        EmployeeCollaborationStatus.Active => "فعال",
        EmployeeCollaborationStatus.OnLeave => "مرخصی",
        EmployeeCollaborationStatus.Suspended => "تعلیق‌شده",
        EmployeeCollaborationStatus.Terminated => "پایان همکاری",
        _ => "نامشخص"
    };

    public static string PatientLinkStatusTitle(PatientOrganizationStatus status) => status switch
    {
        PatientOrganizationStatus.Active => "تحت پوشش",
        PatientOrganizationStatus.Pending => "در انتظار تأیید",
        PatientOrganizationStatus.Suspended => "تعلیق‌شده",
        PatientOrganizationStatus.Discharged => "ترخیص‌شده",
        _ => "نامشخص"
    };

    public static int AddBillingPeriod(DateTime from, BillingPeriod period) => period switch
    {
        BillingPeriod.Monthly => 1,
        BillingPeriod.Quarterly => 3,
        BillingPeriod.SemiAnnual => 6,
        BillingPeriod.Annual => 12,
        _ => 1
    };
}
