namespace Salmandyar.Domain.Constants;

public static class NotificationEventKeys
{
    public const string ServiceReminder = "service_reminder";
    public const string ServiceNotification = "service_notification";
    public const string VitalSignDanger = "vital_sign_danger";
    public const string MedicationLowStock = "medication_low_stock";
    public const string MedicationMissedDose = "medication_missed_dose";
    public const string MedicationNotification = "medication_notification";
    public const string AssessmentAssigned = "assessment_assigned";
    public const string EvaluationAssigned = "evaluation_assigned";
    public const string GuestServiceRequestCreated = "guest_service_request_created";
    public const string GuestServiceRequestAdminAlert = "guest_service_request_admin_alert";
    public const string AdContactRequestAdminAlert = "ad_contact_request_admin_alert";

    // ---- ماژول گفت‌وگوی آگهی (Ad Marketplace) ----
    public const string AdMarketplaceRequestCreated = "ad_marketplace_request_created";
    public const string AdMarketplaceAdminAlert = "ad_marketplace_admin_alert";
    public const string AdMarketplaceNewMessage = "ad_marketplace_new_message";
    public const string UserRegistered = "user_registered";
    public const string OtpLogin = "otp_login";
    public const string PasswordReset = "password_reset";
    public const string Generic = "generic";

    // ---- ماژول برنامه مراقبتی (Care Plan) ----
    public const string CarePlanTaskReminder = "care_plan_task_reminder";
    public const string CarePlanTaskOverdue = "care_plan_task_overdue";
    public const string CarePlanTaskSkipped = "care_plan_task_skipped";
    public const string CarePlanApprovalRequired = "care_plan_approval_required";
    public const string CarePlanChanged = "care_plan_changed";
    public const string CarePlanDailyReport = "care_plan_daily_report";
}
