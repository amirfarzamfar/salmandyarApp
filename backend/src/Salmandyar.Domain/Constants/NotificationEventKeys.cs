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
    public const string UserRegistered = "user_registered";
    public const string OtpLogin = "otp_login";
    public const string PasswordReset = "password_reset";
    public const string Generic = "generic";
}
