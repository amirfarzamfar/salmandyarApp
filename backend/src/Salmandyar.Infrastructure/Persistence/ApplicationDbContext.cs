using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Assessments;
using Salmandyar.Domain.Entities.GuestRequests;
using Salmandyar.Domain.Entities.HomeCare;
using Salmandyar.Domain.Entities.UserEvaluations;
using Salmandyar.Domain.Entities.Medications;
using Salmandyar.Domain.Entities.PatientProfile;
using Salmandyar.Domain.Entities.Content;
using Salmandyar.Domain.Entities.Contracts;
using Salmandyar.Domain.Entities.Academy;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Entities.Seo;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Persistence;

public partial class ApplicationDbContext : IdentityDbContext<User>
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
    {
    }

    public DbSet<CareRecipient> CareRecipients { get; set; }
    public DbSet<LabTestCategory> LabTestCategories { get; set; }
    public DbSet<LabTestDefinition> LabTestDefinitions { get; set; }
    public DbSet<PatientLabReport> PatientLabReports { get; set; }
    public DbSet<PatientLabResult> PatientLabResults { get; set; }
    public DbSet<CaregiverProfile> CaregiverProfiles { get; set; }
    public DbSet<CaregiverProfileDocument> CaregiverProfileDocuments { get; set; }
    public DbSet<VitalSign> VitalSigns { get; set; }
    public DbSet<CareService> CareServices { get; set; }
    public DbSet<ServiceDefinition> ServiceDefinitions { get; set; }
    public DbSet<ServiceActivityLog> ServiceActivityLogs { get; set; }
    public DbSet<ServiceAssignmentHistory> ServiceAssignmentHistories { get; set; }
    public DbSet<ServiceNotificationRecord> ServiceNotificationRecords { get; set; }
    public DbSet<ServiceNotificationTemplate> ServiceNotificationTemplates { get; set; }
    public DbSet<ServiceNotificationTemplateRecipient> ServiceNotificationTemplateRecipients { get; set; }
    public DbSet<ServiceSchedule> ServiceSchedules { get; set; }
    public DbSet<NursingReport> NursingReports { get; set; }
    public DbSet<ReportCategory> ReportCategories { get; set; }
    public DbSet<ReportScenario> ReportScenarios { get; set; }
    public DbSet<ReportItem> ReportItems { get; set; }
    public DbSet<NursingReportDetail> NursingReportDetails { get; set; }
    public DbSet<ServiceReminder> ServiceReminders { get; set; }
    public DbSet<NotificationSettings> NotificationSettings { get; set; }
    public DbSet<NotificationDeliveryLog> NotificationDeliveryLogs { get; set; }
    public DbSet<SmsNotificationRule> SmsNotificationRules { get; set; }
    public DbSet<BaleNotificationSettings> BaleNotificationSettings { get; set; }
    public DbSet<BaleNotificationDestination> BaleNotificationDestinations { get; set; }
    public DbSet<OtpLoginSettings> OtpLoginSettings { get; set; }
    public DbSet<OtpLoginChallenge> OtpLoginChallenges { get; set; }
    public DbSet<PasswordResetSettings> PasswordResetSettings { get; set; }
    public DbSet<PasswordResetChallenge> PasswordResetChallenges { get; set; }
    public DbSet<MedicationAlertSettings> MedicationAlertSettings { get; set; }
    public DbSet<SocialLinksSettings> SocialLinksSettings { get; set; }
    public DbSet<MarketplaceSettings> MarketplaceSettings { get; set; }
    public DbSet<CareAssignment> CareAssignments { get; set; }
    public DbSet<AuditLog> AuditLogs { get; set; }
    public DbSet<PatientSelfServiceAccessPolicy> PatientSelfServiceAccessPolicies { get; set; }
    public DbSet<PatientSelfServiceFeatureGrant> PatientSelfServiceFeatureGrants { get; set; }

    // Assessment Module
    public DbSet<AssessmentForm> AssessmentForms { get; set; }
    public DbSet<AssessmentQuestion> AssessmentQuestions { get; set; }
    public DbSet<AssessmentOption> AssessmentOptions { get; set; }
    public DbSet<AssessmentSubmission> AssessmentSubmissions { get; set; }
    public DbSet<QuestionAnswer> QuestionAnswers { get; set; }
    public DbSet<AssessmentAssignment> AssessmentAssignments { get; set; }
    public DbSet<UserNotification> UserNotifications { get; set; }

    // User Evaluation Module
    public DbSet<UserEvaluationForm> UserEvaluationForms { get; set; }
    public DbSet<UserEvaluationQuestion> UserEvaluationQuestions { get; set; }
    public DbSet<UserEvaluationOption> UserEvaluationOptions { get; set; }
    public DbSet<UserEvaluationSubmission> UserEvaluationSubmissions { get; set; }
    public DbSet<UserEvaluationAnswer> UserEvaluationAnswers { get; set; }
    public DbSet<UserEvaluationAssignment> UserEvaluationAssignments { get; set; }

    // Collaboration Contracts Module
    public DbSet<ContractTemplate> ContractTemplates { get; set; }
    public DbSet<ContractField> ContractFields { get; set; }
    public DbSet<ContractAssignment> ContractAssignments { get; set; }
    public DbSet<ContractFieldValue> ContractFieldValues { get; set; }
    public DbSet<ContractSigningAuditLog> ContractSigningAuditLogs { get; set; }

    // Medication Module
    public DbSet<PatientMedication> PatientMedications { get; set; }
    public DbSet<MedicationScheduleSlot> MedicationScheduleSlots { get; set; }
    public DbSet<MedicationDose> MedicationDoses { get; set; }
    public DbSet<MedicationDoseStatusHistory> MedicationDoseStatusHistories { get; set; }
    public DbSet<MedicationInventoryTransaction> MedicationInventoryTransactions { get; set; }
    public DbSet<MedicationAlertHistory> MedicationAlertHistories { get; set; }
    public DbSet<MedicationNotificationRecord> MedicationNotificationRecords { get; set; }
    public DbSet<MedicationNotificationBatch> MedicationNotificationBatches { get; set; }
    public DbSet<MedicationChangeLog> MedicationChangeLogs { get; set; }

    // Patient Profile Module
    public DbSet<PatientProfile> PatientProfiles { get; set; }
    public DbSet<Address> Addresses { get; set; }
    public DbSet<EmergencyContact> EmergencyContacts { get; set; }
    public DbSet<MedicalHistory> MedicalHistories { get; set; }
    public DbSet<Allergy> Allergies { get; set; }
    public DbSet<ElderlyAssessment> ElderlyAssessments { get; set; }
    public DbSet<UploadedDocument> UploadedDocuments { get; set; }

    // Home Care Request Module
    public DbSet<HomeCareRequest> HomeCareRequests { get; set; }
    public DbSet<HomeCareRequestAttachment> HomeCareRequestAttachments { get; set; }
    public DbSet<HomeCareRequestTimelineEvent> HomeCareRequestTimelineEvents { get; set; }
    public DbSet<HomeCareConversation> HomeCareConversations { get; set; }
    public DbSet<HomeCareConversationParticipant> HomeCareConversationParticipants { get; set; }
    public DbSet<HomeCareMessage> HomeCareMessages { get; set; }
    public DbSet<HomeCareMessageAttachment> HomeCareMessageAttachments { get; set; }

    // Guest Service Request Module
    public DbSet<GuestServiceRequest> GuestServiceRequests { get; set; }
    public DbSet<GuestServiceRequestTimelineEvent> GuestServiceRequestTimelineEvents { get; set; }
    public DbSet<GuestContactLog> GuestContactLogs { get; set; }
    public DbSet<GuestFollowUp> GuestFollowUps { get; set; }

    // Content Platform Module (SEO / Article / Blog / Medical Content)
    public DbSet<Author> Authors { get; set; }
    public DbSet<ContentCategory> ContentCategories { get; set; }
    public DbSet<ContentTag> ContentTags { get; set; }
    public DbSet<Article> Articles { get; set; }
    public DbSet<ArticleTag> ArticleTags { get; set; }
    public DbSet<ArticleMedicalReview> ArticleMedicalReviews { get; set; }
    public DbSet<ArticleSource> ArticleSources { get; set; }
    public DbSet<FAQ> FAQs { get; set; }
    public DbSet<InternalLink> InternalLinks { get; set; }
    public DbSet<Disease> Diseases { get; set; }
    public DbSet<Guide> Guides { get; set; }
    public DbSet<HealthTool> HealthTools { get; set; }
    public DbSet<City> Cities { get; set; }
    public DbSet<CityService> CityServices { get; set; }
    public DbSet<CityArea> CityAreas { get; set; }
    public DbSet<ServiceSeoProfile> ServiceSeoProfiles { get; set; }
    public DbSet<ServiceBenefit> ServiceBenefits { get; set; }
    public DbSet<ServiceTargetPatient> ServiceTargetPatients { get; set; }
    public DbSet<ServiceCoverageArea> ServiceCoverageAreas { get; set; }
    public DbSet<ServiceTestimonial> ServiceTestimonials { get; set; }
    public DbSet<ServiceLandingOverride> ServiceLandingOverrides { get; set; }
    public DbSet<WebMenu> WebMenus { get; set; }
    public DbSet<WebMenuItem> WebMenuItems { get; set; }

    // Salmandyar Academy Module
    public DbSet<TrainingCategory> TrainingCategories { get; set; }
    public DbSet<Training> Trainings { get; set; }
    public DbSet<TrainingProgress> TrainingProgresses { get; set; }
    public DbSet<TrainingExamAttempt> TrainingExamAttempts { get; set; }

    // Media Management Module
    public DbSet<MediaFile> MediaFiles { get; set; }
    public DbSet<MediaCategory> MediaCategories { get; set; }
    public DbSet<MediaTag> MediaTags { get; set; }
    public DbSet<MediaFileTag> MediaFileTags { get; set; }
    public DbSet<MediaUsage> MediaUsages { get; set; }
    public DbSet<MediaUploadPolicy> MediaUploadPolicies { get; set; }
    public DbSet<MediaAccessPolicy> MediaAccessPolicies { get; set; }
    public DbSet<MediaUploadRequest> MediaUploadRequests { get; set; }
    public DbSet<MediaActivityLog> MediaActivityLogs { get; set; }
    public DbSet<MediaStorageConfiguration> MediaStorageConfigurations { get; set; }
    public DbSet<MediaVariant> MediaVariants { get; set; }

    // Ads / Requirements Module (سامانه نیازمندی‌ها)
    public DbSet<AdCategory> AdCategories { get; set; }
    public DbSet<AdCategoryCity> AdCategoryCities { get; set; }
    public DbSet<SeoRedirect> SeoRedirects { get; set; }
    public DbSet<AdListing> AdListings { get; set; }
    public DbSet<AdEmploymentDetail> AdEmploymentDetails { get; set; }
    public DbSet<AdCareRecipientDetail> AdCareRecipientDetails { get; set; }
    public DbSet<AdServiceDetail> AdServiceDetails { get; set; }
    public DbSet<AdEquipmentDetail> AdEquipmentDetails { get; set; }
    public DbSet<AdCooperationDetail> AdCooperationDetails { get; set; }
    public DbSet<AdDuty> AdDuties { get; set; }
    public DbSet<AdImage> AdImages { get; set; }
    public DbSet<AdStatusHistory> AdStatusHistories { get; set; }
    public DbSet<AdContactRequest> AdContactRequests { get; set; }
    public DbSet<AdPublication> AdPublications { get; set; }
    public DbSet<AdBaleSettings> AdBaleSettings { get; set; }
    public DbSet<AdBaleTemplate> AdBaleTemplates { get; set; }

    // Ad Marketplace (درخواست و گفت‌وگوی داخلی آگهی — مستقل از AdContactRequest)
    public DbSet<AdMarketplaceRequest> AdMarketplaceRequests { get; set; }
    public DbSet<AdMarketplaceTimelineEvent> AdMarketplaceTimelineEvents { get; set; }
    public DbSet<AdMarketplaceAdminNote> AdMarketplaceAdminNotes { get; set; }
    public DbSet<AdMarketplaceConversation> AdMarketplaceConversations { get; set; }
    public DbSet<AdMarketplaceConversationParticipant> AdMarketplaceConversationParticipants { get; set; }
    public DbSet<AdMarketplaceMessage> AdMarketplaceMessages { get; set; }
    public DbSet<AdMarketplaceMessageAttachment> AdMarketplaceMessageAttachments { get; set; }
    public DbSet<AdMarketplaceReport> AdMarketplaceReports { get; set; }
    public DbSet<AdMarketplaceListingSetting> AdMarketplaceListingSettings { get; set; }
    public DbSet<AdMarketplaceChatSettings> AdMarketplaceChatSettings { get; set; }

    // Care Plan Module (ماژول برنامه مراقبتی)
    public DbSet<CarePlan> CarePlans { get; set; }
    public DbSet<CarePlanAssessment> CarePlanAssessments { get; set; }
    public DbSet<CareGoal> CareGoals { get; set; }
    public DbSet<CareActionCategory> CareActionCategories { get; set; }
    public DbSet<CareTask> CareTasks { get; set; }
    public DbSet<CareTaskOccurrence> CareTaskOccurrences { get; set; }
    public DbSet<CareTaskResult> CareTaskResults { get; set; }
    public DbSet<CarePlanMedicationItem> CarePlanMedicationItems { get; set; }
    public DbSet<CarePlanVitalMonitor> CarePlanVitalMonitors { get; set; }
    public DbSet<CarePlanVersion> CarePlanVersions { get; set; }
    public DbSet<CarePlanChangeLog> CarePlanChangeLogs { get; set; }
    public DbSet<CareTaskNotificationRecord> CareTaskNotificationRecords { get; set; }
    public DbSet<CareActionDefinition> CareActionDefinitions { get; set; }
    public DbSet<CarePlanTemplate> CarePlanTemplates { get; set; }
    public DbSet<CarePlanTemplateItem> CarePlanTemplateItems { get; set; }
    public DbSet<CareRecommendation> CareRecommendations { get; set; }

    // ===== Patient Alert & Notification Center (مرکز مدیریت هشدار و ارتباطات بیمار) =====
    public DbSet<AlertRuleTemplate> AlertRuleTemplates { get; set; }
    public DbSet<AlertRuleTemplateItem> AlertRuleTemplateItems { get; set; }
    public DbSet<PatientNotificationProfile> PatientNotificationProfiles { get; set; }
    public DbSet<PatientAlertTemplateAssignment> PatientAlertTemplateAssignments { get; set; }
    public DbSet<PatientAlertRule> PatientAlertRules { get; set; }
    public DbSet<PatientAlertRecipient> PatientAlertRecipients { get; set; }
    public DbSet<PatientBaselineRange> PatientBaselineRanges { get; set; }
    public DbSet<NotificationMessageTemplate> NotificationMessageTemplates { get; set; }
    public DbSet<AlertEvent> AlertEvents { get; set; }
    public DbSet<AlertAcknowledgement> AlertAcknowledgements { get; set; }
    public DbSet<NotificationDelivery> NotificationDeliveries { get; set; }
    public DbSet<NotificationDeliveryAttempt> NotificationDeliveryAttempts { get; set; }
    public DbSet<PatientFamilyMessage> PatientFamilyMessages { get; set; }
    public DbSet<PatientFamilyMessageRecipient> PatientFamilyMessageRecipients { get; set; }

    // ===== Multi-Tenancy / SaaS =====
    public DbSet<Organization> Organizations { get; set; }
    public DbSet<OrganizationSettings> OrganizationSettings { get; set; }
    public DbSet<OrganizationBranding> OrganizationBrandings { get; set; }
    public DbSet<OrganizationMember> OrganizationMembers { get; set; }
    public DbSet<OrganizationRole> OrganizationRoles { get; set; }
    public DbSet<OrganizationRolePermission> OrganizationRolePermissions { get; set; }
    public DbSet<OrganizationInvitation> OrganizationInvitations { get; set; }
    public DbSet<OrganizationSidebarOverride> OrganizationSidebarOverrides { get; set; }
    public DbSet<SubscriptionPlan> SubscriptionPlans { get; set; }
    public DbSet<SubscriptionPlanModule> SubscriptionPlanModules { get; set; }
    public DbSet<OrganizationSubscription> OrganizationSubscriptions { get; set; }
    public DbSet<OrganizationSubscriptionRequest> OrganizationSubscriptionRequests { get; set; }
    public DbSet<SubscriptionPayment> SubscriptionPayments { get; set; }
    public DbSet<OrganizationTransaction> OrganizationTransactions { get; set; }
    public DbSet<OrganizationCommission> OrganizationCommissions { get; set; }
    public DbSet<OrganizationUsageRecord> OrganizationUsageRecords { get; set; }
    public DbSet<OrganizationStorageUsage> OrganizationStorageUsages { get; set; }
    public DbSet<OrganizationAuditLog> OrganizationAuditLogs { get; set; }
    public DbSet<PatientOrganization> PatientOrganizations { get; set; }
    public DbSet<EmployeeOrganization> EmployeeOrganizations { get; set; }

    // ===== Healthcare Marketplace =====
    public DbSet<MarketplaceCategory> MarketplaceCategories { get; set; }
    public DbSet<MarketplaceProviderProfile> MarketplaceProviderProfiles { get; set; }
    public DbSet<ProviderVerification> ProviderVerifications { get; set; }
    public DbSet<ProviderVerificationDocument> ProviderVerificationDocuments { get; set; }
    public DbSet<ServiceListing> ServiceListings { get; set; }
    public DbSet<ServiceListingDocument> ServiceListingDocuments { get; set; }
    public DbSet<MarketplaceServiceRequest> MarketplaceServiceRequests { get; set; }
    public DbSet<ServiceRequestAttachment> ServiceRequestAttachments { get; set; }
    public DbSet<MarketplaceStatusHistory> MarketplaceStatusHistories { get; set; }
    public DbSet<ServiceProposal> MarketplaceProposals { get; set; }
    public DbSet<ServiceBooking> MarketplaceBookings { get; set; }
    public DbSet<ProviderAvailability> MarketplaceProviderAvailabilities { get; set; }
    public DbSet<ProviderTimeOff> MarketplaceProviderTimeOffs { get; set; }
    public DbSet<ServiceExecutionReport> MarketplaceExecutionReports { get; set; }
    public DbSet<ServiceReview> MarketplaceServiceReviews { get; set; }
    public DbSet<MarketplaceComplaint> MarketplaceComplaints { get; set; }
    public DbSet<MarketplaceSupportTicket> MarketplaceSupportTickets { get; set; }
    public DbSet<MarketplaceSupportMessage> MarketplaceSupportMessages { get; set; }
    public DbSet<ProviderReplacementRequest> MarketplaceReplacementRequests { get; set; }

    // ===== Marketplace Business & Monetization (فاز ۴) =====
    public DbSet<MarketplaceCommissionRule> MarketplaceCommissionRules { get; set; }
    public DbSet<MarketplacePayment> MarketplacePayments { get; set; }
    public DbSet<MarketplaceSettlementLedgerEntry> MarketplaceSettlementLedgerEntries { get; set; }
    public DbSet<MarketplaceProviderSettlement> MarketplaceProviderSettlements { get; set; }
    public DbSet<MarketplaceProviderPlan> MarketplaceProviderPlans { get; set; }
    public DbSet<MarketplaceProviderSubscription> MarketplaceProviderSubscriptions { get; set; }
    public DbSet<MarketplaceContract> MarketplaceContracts { get; set; }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        ConfigureAlertingModel(builder);
        LabModelConfiguration.Configure(builder);
        MultiTenancyModelConfiguration.Configure(builder);
        MarketplaceModelConfiguration.Configure(builder);
        
        // Explicit table names to avoid naming mismatches
        builder.Entity<CareAssignment>().ToTable("CareAssignments");
        builder.Entity<AuditLog>().ToTable("AuditLogs");

        
        // Explicit Value Conversions for DateTimeOffset to ensure compatibility
        // This is crucial because SQL Server's datetimeoffset type handling in EF Core 8 might have strict validation
        // especially when mixing local/unspecified kinds.
        
        builder.Entity<CareAssignment>()
            .Property(c => c.StartDate)
            .HasConversion(
                v => v.ToUniversalTime(), // Always save as UTC
                v => v.ToUniversalTime()  // Always read as UTC
            );

        builder.Entity<CareAssignment>()
            .Property(c => c.EndDate)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTimeOffset?)null,
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTimeOffset?)null
            );

        builder.Entity<ReportCategory>().ToTable("ReportCategory");
        builder.Entity<ReportScenario>().ToTable("ReportScenario");
        builder.Entity<ReportItem>().ToTable("ReportItem");
        builder.Entity<NursingReport>().ToTable("NursingReports");
        builder.Entity<NursingReportDetail>().ToTable("NursingReportDetail");
        builder.Entity<CareRecipient>().ToTable("CareRecipients");
        builder.Entity<CaregiverProfile>().ToTable("CaregiverProfiles");
        builder.Entity<CaregiverProfileDocument>().ToTable("CaregiverProfileDocuments");
        builder.Entity<CareService>().ToTable("CareServices");
        builder.Entity<ServiceDefinition>().ToTable("ServiceDefinitions");
        builder.Entity<ServiceActivityLog>().ToTable("ServiceActivityLogs");
        builder.Entity<ServiceAssignmentHistory>().ToTable("ServiceAssignmentHistories");
        builder.Entity<ServiceNotificationRecord>().ToTable("ServiceNotificationRecords");
        builder.Entity<ServiceNotificationTemplate>().ToTable("ServiceNotificationTemplates");
        builder.Entity<ServiceNotificationTemplateRecipient>().ToTable("ServiceNotificationTemplateRecipients");
        builder.Entity<ServiceSchedule>().ToTable("ServiceSchedules");
        builder.Entity<VitalSign>().ToTable("VitalSigns");
        builder.Entity<PatientSelfServiceAccessPolicy>().ToTable("PatientSelfServiceAccessPolicies");
        builder.Entity<PatientSelfServiceFeatureGrant>().ToTable("PatientSelfServiceFeatureGrants");

        // VitalSign DateTime Conversion
        builder.Entity<VitalSign>()
            .Property(v => v.RecordedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<VitalSign>()
            .Property(v => v.MeasuredAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<VitalSign>()
            .Property(v => v.PatientAcknowledgedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<VitalSign>()
            .Property(v => v.BloodSugarMeasurementType)
            .HasConversion<string>();

        builder.Entity<PatientSelfServiceAccessPolicy>()
            .Property(v => v.AccessStartAtUtc)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<PatientSelfServiceAccessPolicy>()
            .Property(v => v.AccessEndAtUtc)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<PatientSelfServiceAccessPolicy>()
            .Property(v => v.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<PatientSelfServiceAccessPolicy>()
            .Property(v => v.UpdatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<PatientSelfServiceAccessPolicy>()
            .Property(v => v.RevokedAtUtc)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<PatientSelfServiceFeatureGrant>()
            .Property(v => v.UpdatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ServiceReminder>()
            .Property(r => r.ScheduledTime)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ServiceReminder>().ToTable("ServiceReminders");
        builder.Entity<NotificationSettings>().ToTable("NotificationSettings");
        builder.Entity<NotificationDeliveryLog>().ToTable("NotificationDeliveryLogs");
        builder.Entity<OtpLoginSettings>().ToTable("OtpLoginSettings");
        builder.Entity<OtpLoginChallenge>().ToTable("OtpLoginChallenges");
        builder.Entity<PasswordResetSettings>().ToTable("PasswordResetSettings");
        builder.Entity<PasswordResetChallenge>().ToTable("PasswordResetChallenges");
        builder.Entity<MedicationAlertSettings>().ToTable("MedicationAlertSettings");
        builder.Entity<SocialLinksSettings>().ToTable("SocialLinksSettings");
        builder.Entity<MarketplaceSettings>().ToTable("MarketplaceSettings");

        builder.Entity<OtpLoginChallenge>()
            .HasIndex(challenge => new { challenge.UserId, challenge.DeliveryChannel, challenge.CreatedAtUtc });

        builder.Entity<PasswordResetChallenge>()
            .HasIndex(challenge => new { challenge.UserId, challenge.DeliveryChannel, challenge.CreatedAtUtc });

        builder.Entity<PasswordResetChallenge>()
            .HasIndex(challenge => challenge.ResetTokenHash);
        
        // Configurations
        builder.Entity<CaregiverProfile>()
            .HasOne(c => c.User)
            .WithOne(u => u.CaregiverProfile)
            .HasForeignKey<CaregiverProfile>(c => c.UserId);

        builder.Entity<CaregiverProfile>()
            .HasIndex(c => c.UserId)
            .IsUnique();

        builder.Entity<CaregiverProfile>()
            .HasIndex(c => c.NationalCode)
            .IsUnique();

        builder.Entity<CaregiverProfile>()
            .Property(c => c.EmploymentStatus)
            .HasConversion<string>();

        builder.Entity<CaregiverProfile>()
            .Property(c => c.GPA)
            .HasPrecision(4, 2);

        builder.Entity<CaregiverProfileDocument>()
            .HasOne(d => d.CaregiverProfile)
            .WithMany(p => p.Documents)
            .HasForeignKey(d => d.CaregiverProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CaregiverProfileDocument>()
            .HasIndex(d => new { d.CaregiverProfileId, d.DocumentType })
            .IsUnique();

        builder.Entity<CaregiverProfileDocument>()
            .Property(d => d.Status)
            .HasConversion<string>();

        builder.Entity<CareRecipient>()
            .HasOne(c => c.FamilyMember)
            .WithMany(u => u.CareRecipients)
            .HasForeignKey(c => c.FamilyMemberId)
            .OnDelete(DeleteBehavior.Restrict);
            
        builder.Entity<CareRecipient>()
            .HasOne(c => c.User)
            .WithOne()
            .HasForeignKey<CareRecipient>(c => c.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<CareRecipient>()
            .HasOne(c => c.SelfServiceAccessPolicy)
            .WithOne(p => p.CareRecipient)
            .HasForeignKey<PatientSelfServiceAccessPolicy>(p => p.CareRecipientId)
            .OnDelete(DeleteBehavior.Cascade);

        // New Configurations
        builder.Entity<CareRecipient>()
            .HasOne(c => c.ResponsibleNurse)
            .WithMany()
            .HasForeignKey(c => c.ResponsibleNurseId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<VitalSign>()
            .HasOne(v => v.Recorder)
            .WithMany()
            .HasForeignKey(v => v.RecorderId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<VitalSign>()
            .HasOne(v => v.PatientAcknowledgedBy)
            .WithMany()
            .HasForeignKey(v => v.PatientAcknowledgedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<PatientSelfServiceAccessPolicy>()
            .HasOne(p => p.CreatedBy)
            .WithMany()
            .HasForeignKey(p => p.CreatedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<PatientSelfServiceAccessPolicy>()
            .HasOne(p => p.UpdatedBy)
            .WithMany()
            .HasForeignKey(p => p.UpdatedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<PatientSelfServiceAccessPolicy>()
            .HasOne(p => p.RevokedBy)
            .WithMany()
            .HasForeignKey(p => p.RevokedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<PatientSelfServiceFeatureGrant>()
            .HasOne(p => p.Policy)
            .WithMany(p => p.FeatureGrants)
            .HasForeignKey(p => p.PolicyId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<PatientSelfServiceFeatureGrant>()
            .HasOne(p => p.UpdatedBy)
            .WithMany()
            .HasForeignKey(p => p.UpdatedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<CareService>()
            .HasOne(s => s.Performer)
            .WithMany()
            .HasForeignKey(s => s.PerformerId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CareService>()
            .HasOne(s => s.ServiceDefinition)
            .WithMany()
            .HasForeignKey(s => s.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ServiceDefinition>()
            .HasIndex(s => s.Code)
            .IsUnique();

        builder.Entity<ServiceDefinition>()
            .HasOne(s => s.DefaultForm)
            .WithMany()
            .HasForeignKey(s => s.DefaultFormId)
            .OnDelete(DeleteBehavior.SetNull);

        // ===== Patient Service Management Configs =====
        builder.Entity<CareService>()
            .Property(s => s.Status)
            .HasConversion<int>();

        builder.Entity<CareService>()
            .Property(s => s.Priority)
            .HasConversion<int>();

        builder.Entity<CareService>()
            .Property(s => s.LocationType)
            .HasConversion<int>();

        builder.Entity<CareService>()
            .Property(s => s.AssignmentStatus)
            .HasConversion<int>();

        builder.Entity<CareService>()
            .Property(s => s.NotificationStatus)
            .HasConversion<int>();

        builder.Entity<CareService>()
            .Property(s => s.ScheduledDate)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CareService>()
            .Property(s => s.ActualStartTime)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CareService>()
            .Property(s => s.ActualEndTime)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CareService>()
            .Property(s => s.AssignedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CareService>()
            .Property(s => s.NotificationSentAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CareService>()
            .Property(s => s.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CareService>()
            .Property(s => s.UpdatedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CareService>()
            .HasOne(s => s.ParentSchedule)
            .WithMany(sc => sc.GeneratedServices)
            .HasForeignKey(s => s.ParentScheduleId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CareService>()
            .HasOne(s => s.CreatedBy)
            .WithMany()
            .HasForeignKey(s => s.CreatedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CareService>()
            .HasOne(s => s.UpdatedBy)
            .WithMany()
            .HasForeignKey(s => s.UpdatedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CareService>()
            .HasOne(s => s.AssignedBy)
            .WithMany()
            .HasForeignKey(s => s.AssignedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CareService>()
            .HasIndex(s => s.CareRecipientId);
        builder.Entity<CareService>()
            .HasIndex(s => s.ScheduledDate);
        builder.Entity<CareService>()
            .HasIndex(s => s.Status);
        builder.Entity<CareService>()
            .HasIndex(s => s.PerformerId);
        builder.Entity<CareService>()
            .HasIndex(s => new { s.ScheduledDate, s.Status });

        // Service Activity Log
        builder.Entity<ServiceActivityLog>()
            .Property(a => a.ActivityType)
            .HasConversion<int>();

        builder.Entity<ServiceActivityLog>()
            .Property(a => a.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ServiceActivityLog>()
            .HasOne(a => a.CareService)
            .WithMany(s => s.ActivityLogs)
            .HasForeignKey(a => a.CareServiceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ServiceActivityLog>()
            .HasOne(a => a.ActorUser)
            .WithMany()
            .HasForeignKey(a => a.ActorUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ServiceActivityLog>()
            .HasIndex(a => new { a.CareServiceId, a.CreatedAtUtc });

        // Service Assignment History
        builder.Entity<ServiceAssignmentHistory>()
            .Property(h => h.ChangedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ServiceAssignmentHistory>()
            .HasOne(h => h.CareService)
            .WithMany(s => s.AssignmentHistories)
            .HasForeignKey(h => h.CareServiceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ServiceAssignmentHistory>()
            .HasOne(h => h.PreviousProvider)
            .WithMany()
            .HasForeignKey(h => h.PreviousProviderId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ServiceAssignmentHistory>()
            .HasOne(h => h.NewProvider)
            .WithMany()
            .HasForeignKey(h => h.NewProviderId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ServiceAssignmentHistory>()
            .HasOne(h => h.ChangedBy)
            .WithMany()
            .HasForeignKey(h => h.ChangedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ServiceAssignmentHistory>()
            .HasIndex(h => new { h.CareServiceId, h.ChangedAtUtc });

        // Service Notification Record
        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.RecipientType)
            .HasConversion<int>();

        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.Channel)
            .HasConversion<int>();

        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.Status)
            .HasConversion<int>();

        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.ScheduledSendAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.SentAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.DeliveredAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.ReadAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.FailedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.LastAttemptAtUtc)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ServiceNotificationRecord>()
            .Property(n => n.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ServiceNotificationRecord>()
            .HasOne(n => n.CareService)
            .WithMany(s => s.Notifications)
            .HasForeignKey(n => n.CareServiceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ServiceNotificationRecord>()
            .HasOne(n => n.RecipientUser)
            .WithMany()
            .HasForeignKey(n => n.RecipientUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ServiceNotificationRecord>()
            .HasOne(n => n.CreatedBy)
            .WithMany()
            .HasForeignKey(n => n.CreatedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ServiceNotificationRecord>()
            .HasIndex(n => new { n.CareServiceId, n.Status });
        builder.Entity<ServiceNotificationRecord>()
            .HasIndex(n => n.RecipientUserId);
        builder.Entity<ServiceNotificationRecord>()
            .HasIndex(n => n.IdempotencyKey);

        // Service Notification Templates
        builder.Entity<ServiceNotificationTemplate>()
            .Property(t => t.Channel)
            .HasConversion<int>();

        builder.Entity<ServiceNotificationTemplate>()
            .Property(t => t.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ServiceNotificationTemplate>()
            .Property(t => t.UpdatedAtUtc)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ServiceNotificationTemplate>()
            .HasOne(t => t.CreatedBy)
            .WithMany()
            .HasForeignKey(t => t.CreatedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ServiceNotificationTemplateRecipient>()
            .Property(r => r.RecipientType)
            .HasConversion<int>();

        builder.Entity<ServiceNotificationTemplateRecipient>()
            .HasOne(r => r.Template)
            .WithMany(t => t.Recipients)
            .HasForeignKey(r => r.TemplateId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ServiceNotificationTemplateRecipient>()
            .HasOne(r => r.User)
            .WithMany()
            .HasForeignKey(r => r.UserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ServiceNotificationTemplateRecipient>()
            .HasIndex(r => r.TemplateId);

        // Service Schedule
        builder.Entity<ServiceSchedule>()
            .Property(s => s.StartDate)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ServiceSchedule>()
            .Property(s => s.EndDate)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ServiceSchedule>()
            .Property(s => s.RecurrenceType)
            .HasConversion<int>();

        builder.Entity<ServiceSchedule>()
            .Property(s => s.Priority)
            .HasConversion<int>();

        builder.Entity<ServiceSchedule>()
            .Property(s => s.LocationType)
            .HasConversion<int>();

        builder.Entity<ServiceSchedule>()
            .Property(s => s.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ServiceSchedule>()
            .Property(s => s.UpdatedAtUtc)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ServiceSchedule>()
            .Property(s => s.WeekDays)
            .HasConversion(
                v => v == null ? null : string.Join(',', v),
                v => string.IsNullOrWhiteSpace(v) ? null : v.Split(',', StringSplitOptions.RemoveEmptyEntries).ToList());

        builder.Entity<ServiceSchedule>()
            .HasOne(s => s.CareRecipient)
            .WithMany()
            .HasForeignKey(s => s.CareRecipientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ServiceSchedule>()
            .HasOne(s => s.ServiceDefinition)
            .WithMany()
            .HasForeignKey(s => s.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ServiceSchedule>()
            .HasOne(s => s.CreatedBy)
            .WithMany()
            .HasForeignKey(s => s.CreatedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ServiceSchedule>()
            .HasOne(s => s.UpdatedBy)
            .WithMany()
            .HasForeignKey(s => s.UpdatedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ServiceSchedule>()
            .HasIndex(s => s.CareRecipientId);
        builder.Entity<ServiceSchedule>()
            .HasIndex(s => new { s.StartDate, s.IsActive });

        builder.Entity<NursingReport>()
            .HasOne(r => r.Author)
            .WithMany()
            .HasForeignKey(r => r.AuthorId)
            .OnDelete(DeleteBehavior.SetNull);

        // Report Module Configurations
        builder.Entity<ReportItem>()
            .HasOne(i => i.Category)
            .WithMany(c => c.Items)
            .HasForeignKey(i => i.CategoryId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ReportItem>()
            .HasOne(i => i.Parent)
            .WithMany(p => p.SubItems)
            .HasForeignKey(i => i.ParentId)
            .OnDelete(DeleteBehavior.Restrict);

        // کتابخانه سناریوهای مراقبتی: هر آیتم می‌تواند به یک سناریو تعلق داشته باشد.
        builder.Entity<ReportItem>()
            .HasOne(i => i.Scenario)
            .WithMany(s => s.Items)
            .HasForeignKey(i => i.ScenarioId)
            .OnDelete(DeleteBehavior.Cascade);

        // کلیدهای پایدار برای Seed های Idempotent (چند NULL مجاز است).
        builder.Entity<ReportCategory>().HasIndex(c => c.Code).IsUnique();
        builder.Entity<ReportScenario>().HasIndex(s => s.Code).IsUnique();
        builder.Entity<ReportItem>().HasIndex(i => i.Code).IsUnique();

        builder.Entity<NursingReportDetail>()
            .HasOne(d => d.Report)
            .WithMany(r => r.Details)
            .HasForeignKey(d => d.ReportId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<NursingReportDetail>()
            .HasOne(d => d.Item)
            .WithMany()
            .HasForeignKey(d => d.ItemId)
            .OnDelete(DeleteBehavior.Restrict);

        // Service Reminder Configurations
        builder.Entity<ServiceReminder>()
            .HasOne(r => r.CareRecipient)
            .WithMany()
            .HasForeignKey(r => r.CareRecipientId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ServiceReminder>()
            .HasOne(r => r.ServiceDefinition)
            .WithMany()
            .HasForeignKey(r => r.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ServiceReminder>()
            .HasOne(r => r.CareService)
            .WithMany()
            .HasForeignKey(r => r.CareServiceId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.Entity<ServiceReminder>()
            .HasOne(r => r.TargetUser)
            .WithMany()
            .HasForeignKey(r => r.TargetUserId)
            .OnDelete(DeleteBehavior.SetNull);

        // CareAssignment Configurations
        builder.Entity<CareAssignment>()
            .HasOne(a => a.Patient)
            .WithMany()
            .HasForeignKey(a => a.PatientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<CareAssignment>()
            .HasOne(a => a.Caregiver)
            .WithMany()
            .HasForeignKey(a => a.CaregiverId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<CareAssignment>()
            .HasIndex(a => a.PatientId);

        builder.Entity<CareAssignment>()
            .HasIndex(a => a.CaregiverId);

        builder.Entity<CareAssignment>()
            .HasIndex(a => a.StartDate);

        builder.Entity<PatientSelfServiceAccessPolicy>()
            .HasIndex(x => x.CareRecipientId)
            .IsUnique();

        builder.Entity<PatientSelfServiceFeatureGrant>()
            .HasIndex(x => new { x.PolicyId, x.FeatureKey })
            .IsUnique();

        // Assessment Module Configurations
        builder.Entity<AssessmentForm>().ToTable("AssessmentForms");
        builder.Entity<AssessmentQuestion>().ToTable("AssessmentQuestions");
        builder.Entity<AssessmentOption>().ToTable("AssessmentOptions");
        builder.Entity<AssessmentSubmission>().ToTable("AssessmentSubmissions");
        builder.Entity<QuestionAnswer>().ToTable("QuestionAnswers");
        builder.Entity<AssessmentAssignment>().ToTable("AssessmentAssignments");
        builder.Entity<UserNotification>().ToTable("UserNotifications");

        builder.Entity<UserNotification>()
            .HasOne(n => n.User)
            .WithMany()
            .HasForeignKey(n => n.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<NotificationDeliveryLog>()
            .Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<NotificationDeliveryLog>()
            .HasIndex(x => new { x.EventKey, x.CreatedAtUtc });

        builder.Entity<NotificationDeliveryLog>()
            .HasIndex(x => new { x.Channel, x.Status, x.CreatedAtUtc });

        // ماژول مدیریت اعلان‌های پیامکی: تنظیمات هر رویداد.
        builder.Entity<SmsNotificationRule>()
            .HasIndex(x => x.EventKey)
            .IsUnique();

        builder.Entity<SmsNotificationRule>()
            .Property(x => x.EventKey).HasMaxLength(100);
        builder.Entity<SmsNotificationRule>()
            .Property(x => x.DisplayName).HasMaxLength(200);
        builder.Entity<SmsNotificationRule>()
            .Property(x => x.UpdatedByUserId).HasMaxLength(450);

        // ماژول مدیریت اعلان‌های پیامکی: تنظیمات ربات بله و مقاصد ارسال.
        builder.Entity<BaleNotificationSettings>()
            .Property(x => x.BotToken).HasMaxLength(500);

        builder.Entity<BaleNotificationDestination>()
            .Property(x => x.Title).HasMaxLength(200);
        builder.Entity<BaleNotificationDestination>()
            .Property(x => x.ChatId).HasMaxLength(200);

        builder.Entity<AssessmentAssignment>()
            .HasOne(a => a.User)
            .WithMany()
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AssessmentAssignment>()
            .HasOne(a => a.Form)
            .WithMany()
            .HasForeignKey(a => a.FormId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<AssessmentAssignment>()
            .HasOne(a => a.Submission)
            .WithOne()
            .HasForeignKey<AssessmentAssignment>(a => a.SubmissionId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AssessmentQuestion>()
            .Property(q => q.Tags)
            .HasConversion(
                v => string.Join(',', v),
                v => v.Split(',', StringSplitOptions.RemoveEmptyEntries).ToList()
            );

        builder.Entity<AssessmentForm>()
            .Property(f => f.Workflow)
            .HasConversion<string>();

        builder.Entity<AssessmentForm>()
            .HasIndex(f => f.Code)
            .IsUnique();

        builder.Entity<AssessmentForm>()
            .HasIndex(f => new { f.Workflow, f.Type, f.IsActive });

        builder.Entity<AssessmentForm>()
            .HasOne(f => f.ServiceDefinition)
            .WithMany()
            .HasForeignKey(f => f.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AssessmentQuestion>()
            .HasOne(q => q.Form)
            .WithMany(f => f.Questions)
            .HasForeignKey(q => q.FormId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AssessmentOption>()
            .HasOne(o => o.Question)
            .WithMany(q => q.Options)
            .HasForeignKey(o => o.QuestionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AssessmentSubmission>()
            .HasOne(s => s.Form)
            .WithMany(f => f.Submissions)
            .HasForeignKey(s => s.FormId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<AssessmentSubmission>()
            .Property(s => s.Status)
            .HasConversion<string>();

        builder.Entity<QuestionAnswer>()
            .HasOne(a => a.Submission)
            .WithMany(s => s.Answers)
            .HasForeignKey(a => a.SubmissionId)
            .OnDelete(DeleteBehavior.Cascade);

        // Home Care Request Module Configurations
        builder.Entity<HomeCareRequest>().ToTable("HomeCareRequests");
        builder.Entity<HomeCareRequestAttachment>().ToTable("HomeCareRequestAttachments");
        builder.Entity<HomeCareRequestTimelineEvent>().ToTable("HomeCareRequestTimelineEvents");
        builder.Entity<HomeCareConversation>().ToTable("HomeCareConversations");
        builder.Entity<HomeCareConversationParticipant>().ToTable("HomeCareConversationParticipants");
        builder.Entity<HomeCareMessage>().ToTable("HomeCareMessages");
        builder.Entity<HomeCareMessageAttachment>().ToTable("HomeCareMessageAttachments");

        builder.Entity<HomeCareRequest>()
            .Property(r => r.Status)
            .HasConversion<string>();

        builder.Entity<HomeCareRequest>()
            .Property(r => r.Priority)
            .HasConversion<string>();

        builder.Entity<HomeCareRequest>()
            .Property(r => r.PreferredContactMethod)
            .HasConversion<string>();

        builder.Entity<HomeCareRequest>()
            .HasIndex(r => r.TrackingCode)
            .IsUnique();

        builder.Entity<HomeCareRequest>()
            .HasOne(r => r.ServiceDefinition)
            .WithMany()
            .HasForeignKey(r => r.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<HomeCareRequest>()
            .HasOne(r => r.Form)
            .WithMany()
            .HasForeignKey(r => r.FormId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<HomeCareRequest>()
            .HasOne(r => r.Submission)
            .WithMany()
            .HasForeignKey(r => r.SubmissionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<HomeCareRequest>()
            .HasOne(r => r.RequesterUser)
            .WithMany()
            .HasForeignKey(r => r.RequesterUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<HomeCareRequest>()
            .HasOne(r => r.AssignedSupervisor)
            .WithMany()
            .HasForeignKey(r => r.AssignedSupervisorId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<HomeCareRequest>()
            .HasOne(r => r.AssignedCaregiver)
            .WithMany()
            .HasForeignKey(r => r.AssignedCaregiverId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<HomeCareRequest>()
            .HasOne(r => r.CareRecipient)
            .WithMany()
            .HasForeignKey(r => r.CareRecipientId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<HomeCareRequestAttachment>()
            .HasOne(a => a.Request)
            .WithMany(r => r.Attachments)
            .HasForeignKey(a => a.RequestId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<HomeCareRequestAttachment>()
            .HasOne(a => a.UploadedByUser)
            .WithMany()
            .HasForeignKey(a => a.UploadedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<HomeCareRequestTimelineEvent>()
            .Property(e => e.EventType)
            .HasConversion<string>();

        builder.Entity<HomeCareRequestTimelineEvent>()
            .HasOne(e => e.Request)
            .WithMany(r => r.TimelineEvents)
            .HasForeignKey(e => e.RequestId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<HomeCareRequestTimelineEvent>()
            .HasOne(e => e.ActorUser)
            .WithMany()
            .HasForeignKey(e => e.ActorUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<HomeCareConversation>()
            .HasOne(c => c.Request)
            .WithMany(r => r.Conversations)
            .HasForeignKey(c => c.RequestId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<HomeCareConversationParticipant>()
            .HasOne(p => p.Conversation)
            .WithMany(c => c.Participants)
            .HasForeignKey(p => p.ConversationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<HomeCareConversationParticipant>()
            .HasOne(p => p.User)
            .WithMany()
            .HasForeignKey(p => p.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<HomeCareConversationParticipant>()
            .HasIndex(p => new { p.ConversationId, p.UserId })
            .IsUnique();

        builder.Entity<HomeCareMessage>()
            .Property(m => m.MessageType)
            .HasConversion<string>();

        builder.Entity<HomeCareMessage>()
            .HasOne(m => m.Conversation)
            .WithMany(c => c.Messages)
            .HasForeignKey(m => m.ConversationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<HomeCareMessage>()
            .HasOne(m => m.SenderUser)
            .WithMany()
            .HasForeignKey(m => m.SenderUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<HomeCareMessageAttachment>()
            .HasOne(a => a.Message)
            .WithMany(m => m.Attachments)
            .HasForeignKey(a => a.MessageId)
            .OnDelete(DeleteBehavior.Cascade);

        // Guest Service Request Module Configurations
        builder.Entity<GuestServiceRequest>().ToTable("GuestServiceRequests");
        builder.Entity<GuestServiceRequestTimelineEvent>().ToTable("GuestServiceRequestTimelineEvents");
        builder.Entity<GuestContactLog>().ToTable("GuestContactLogs");
        builder.Entity<GuestFollowUp>().ToTable("GuestFollowUps");

        builder.Entity<GuestServiceRequest>()
            .Property(r => r.Status)
            .HasConversion<string>();

        builder.Entity<GuestServiceRequest>()
            .Property(r => r.Priority)
            .HasConversion<int>();

        builder.Entity<GuestServiceRequest>()
            .Property(r => r.Source)
            .HasConversion<int>();

        builder.Entity<GuestServiceRequest>()
            .Property(r => r.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<GuestServiceRequest>()
            .Property(r => r.UpdatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<GuestServiceRequest>()
            .Property(r => r.ClosedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<GuestServiceRequest>()
            .Property(r => r.LastContactAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<GuestServiceRequest>()
            .Property(r => r.NextFollowUpAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<GuestServiceRequest>()
            .Property(r => r.ConvertedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<GuestServiceRequest>()
            .HasIndex(r => r.TrackingCode)
            .IsUnique();

        builder.Entity<GuestServiceRequest>()
            .HasIndex(r => r.Status);

        builder.Entity<GuestServiceRequest>()
            .HasIndex(r => r.Priority);

        builder.Entity<GuestServiceRequest>()
            .HasIndex(r => r.CreatedAt);

        builder.Entity<GuestServiceRequest>()
            .HasIndex(r => r.AssignedSupervisorId);

        builder.Entity<GuestServiceRequest>()
            .HasIndex(r => r.AssignedCaregiverId);

        builder.Entity<GuestServiceRequest>()
            .HasIndex(r => r.NextFollowUpAt);

        builder.Entity<GuestServiceRequest>()
            .HasIndex(r => r.ContactMobile);

        builder.Entity<GuestServiceRequest>()
            .HasIndex(r => new { r.Status, r.Priority, r.CreatedAt });

        builder.Entity<GuestServiceRequest>()
            .HasOne(r => r.Form)
            .WithMany()
            .HasForeignKey(r => r.FormId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<GuestServiceRequest>()
            .HasOne(r => r.Submission)
            .WithMany()
            .HasForeignKey(r => r.SubmissionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<GuestServiceRequest>()
            .HasOne(r => r.ServiceDefinition)
            .WithMany()
            .HasForeignKey(r => r.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<GuestServiceRequest>()
            .HasOne(r => r.AssignedSupervisor)
            .WithMany()
            .HasForeignKey(r => r.AssignedSupervisorId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<GuestServiceRequest>()
            .HasOne(r => r.AssignedCaregiver)
            .WithMany()
            .HasForeignKey(r => r.AssignedCaregiverId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<GuestServiceRequest>()
            .HasOne(r => r.ConvertedCareRecipient)
            .WithMany()
            .HasForeignKey(r => r.ConvertedCareRecipientId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<GuestServiceRequestTimelineEvent>()
            .Property(e => e.EventType)
            .HasConversion<string>();

        builder.Entity<GuestServiceRequestTimelineEvent>()
            .Property(e => e.OccurredAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<GuestServiceRequestTimelineEvent>()
            .HasOne(e => e.Request)
            .WithMany(r => r.TimelineEvents)
            .HasForeignKey(e => e.RequestId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<GuestServiceRequestTimelineEvent>()
            .HasOne(e => e.ActorUser)
            .WithMany()
            .HasForeignKey(e => e.ActorUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<GuestServiceRequestTimelineEvent>()
            .HasIndex(e => new { e.RequestId, e.OccurredAt });

        // ===== GuestContactLog Configs =====
        builder.Entity<GuestContactLog>()
            .Property(c => c.ContactedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<GuestContactLog>()
            .Property(c => c.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<GuestContactLog>()
            .Property(c => c.NextFollowUpSuggestedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<GuestContactLog>()
            .Property(c => c.Channel)
            .HasConversion<int>();

        builder.Entity<GuestContactLog>()
            .Property(c => c.Result)
            .HasConversion<int>();

        builder.Entity<GuestContactLog>()
            .HasOne(c => c.Request)
            .WithMany(r => r.ContactLogs)
            .HasForeignKey(c => c.RequestId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<GuestContactLog>()
            .HasOne(c => c.ActorUser)
            .WithMany()
            .HasForeignKey(c => c.ActorUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<GuestContactLog>()
            .HasIndex(c => new { c.RequestId, c.ContactedAt });

        // ===== GuestFollowUp Configs =====
        builder.Entity<GuestFollowUp>()
            .Property(f => f.ScheduledAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<GuestFollowUp>()
            .Property(f => f.Status)
            .HasConversion<int>();

        builder.Entity<GuestFollowUp>()
            .Property(f => f.CompletedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<GuestFollowUp>()
            .Property(f => f.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<GuestFollowUp>()
            .Property(f => f.UpdatedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<GuestFollowUp>()
            .HasOne(f => f.Request)
            .WithMany(r => r.FollowUps)
            .HasForeignKey(f => f.RequestId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<GuestFollowUp>()
            .HasOne(f => f.AssignedToUser)
            .WithMany()
            .HasForeignKey(f => f.AssignedToUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<GuestFollowUp>()
            .HasOne(f => f.CreatedByUser)
            .WithMany()
            .HasForeignKey(f => f.CreatedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<GuestFollowUp>()
            .HasIndex(f => new { f.RequestId, f.ScheduledAt });

        builder.Entity<GuestFollowUp>()
            .HasIndex(f => new { f.Status, f.ScheduledAt });

        builder.Entity<GuestFollowUp>()
            .HasIndex(f => f.AssignedToUserId);

        // User Evaluation Module Configurations
        builder.Entity<UserEvaluationForm>().ToTable("UserEvaluationForms");
        builder.Entity<UserEvaluationQuestion>().ToTable("UserEvaluationQuestions");
        builder.Entity<UserEvaluationOption>().ToTable("UserEvaluationOptions");
        builder.Entity<UserEvaluationSubmission>().ToTable("UserEvaluationSubmissions");
        builder.Entity<UserEvaluationAnswer>().ToTable("UserEvaluationAnswers");
        builder.Entity<UserEvaluationAssignment>().ToTable("UserEvaluationAssignments");

        builder.Entity<UserEvaluationAssignment>()
            .HasOne(a => a.User)
            .WithMany()
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<UserEvaluationAssignment>()
            .HasOne(a => a.Form)
            .WithMany()
            .HasForeignKey(a => a.FormId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<UserEvaluationAssignment>()
            .HasOne(a => a.Submission)
            .WithOne()
            .HasForeignKey<UserEvaluationAssignment>(a => a.SubmissionId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<UserEvaluationQuestion>()
            .Property(q => q.Tags)
            .HasConversion(
                v => string.Join(',', v),
                v => v.Split(',', StringSplitOptions.RemoveEmptyEntries).ToList()
            );

        builder.Entity<UserEvaluationQuestion>()
            .HasOne(q => q.Form)
            .WithMany(f => f.Questions)
            .HasForeignKey(q => q.FormId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<UserEvaluationOption>()
            .HasOne(o => o.Question)
            .WithMany(q => q.Options)
            .HasForeignKey(o => o.QuestionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<UserEvaluationSubmission>()
            .HasOne(s => s.Form)
            .WithMany()
            .HasForeignKey(s => s.FormId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<UserEvaluationAnswer>()
            .HasOne(a => a.Submission)
            .WithMany(s => s.Answers)
            .HasForeignKey(a => a.SubmissionId)
            .OnDelete(DeleteBehavior.Cascade);

        // Medication Module Configurations
        builder.Entity<PatientMedication>().ToTable("PatientMedications");
        builder.Entity<PatientMedication>()
            .Property(m => m.TotalQuantity)
            .HasPrecision(18, 3);
        builder.Entity<PatientMedication>()
            .Property(m => m.DoseQuantity)
            .HasPrecision(18, 3);

        // اسلات‌های زمان‌بندی: منبع تولید نوبت‌ها با دوز اختصاصی هر (روز هفته، ساعت).
        builder.Entity<MedicationScheduleSlot>().ToTable("MedicationScheduleSlots");
        builder.Entity<MedicationScheduleSlot>()
            .Property(s => s.DoseAmount)
            .HasPrecision(18, 3);
        builder.Entity<MedicationScheduleSlot>()
            .HasOne(s => s.PatientMedication)
            .WithMany(m => m.ScheduleSlots)
            .HasForeignKey(s => s.PatientMedicationId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<MedicationScheduleSlot>()
            .HasIndex(s => new { s.PatientMedicationId, s.DayOfWeek, s.TimeOfDay })
            .IsUnique();

        builder.Entity<MedicationDose>().ToTable("MedicationDoses");
        builder.Entity<MedicationDose>()
            .Property(d => d.DoseAmount)
            .HasPrecision(18, 3);
        builder.Entity<MedicationDose>()
            .Property(d => d.AppliedInventoryQuantity)
            .HasPrecision(18, 3);

        builder.Entity<MedicationDose>()
            .Property(d => d.ScheduledTime)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<MedicationDose>()
            .Property(d => d.TakenAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MedicationDose>()
            .Property(d => d.AllowedConfirmationUntil)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MedicationDose>()
            .Property(d => d.ActualAdministrationAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<PatientMedication>()
            .HasOne(m => m.CareRecipient)
            .WithMany()
            .HasForeignKey(m => m.CareRecipientId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<MedicationDose>()
            .HasOne(d => d.PatientMedication)
            .WithMany(m => m.Doses)
            .HasForeignKey(d => d.PatientMedicationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<MedicationDose>()
            .HasOne(d => d.TakenByUser)
            .WithMany()
            .HasForeignKey(d => d.TakenByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<MedicationDose>()
            .HasOne(d => d.RecordedByUser)
            .WithMany()
            .HasForeignKey(d => d.RecordedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<MedicationDose>()
            .HasOne(d => d.VerifiedByUser)
            .WithMany()
            .HasForeignKey(d => d.VerifiedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<MedicationDose>()
            .HasOne(d => d.CorrectedByUser)
            .WithMany()
            .HasForeignKey(d => d.CorrectedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<MedicationDose>()
            .HasIndex(d => new { d.PatientMedicationId, d.ScheduledTime })
            .IsUnique();

        builder.Entity<MedicationDoseStatusHistory>().ToTable("MedicationDoseStatusHistories");

        builder.Entity<MedicationDoseStatusHistory>()
            .Property(h => h.ChangedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<MedicationDoseStatusHistory>()
            .HasOne(h => h.MedicationDose)
            .WithMany(d => d.StatusHistories)
            .HasForeignKey(h => h.MedicationDoseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<MedicationDoseStatusHistory>()
            .HasOne(h => h.ChangedByUser)
            .WithMany()
            .HasForeignKey(h => h.ChangedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<MedicationDoseStatusHistory>()
            .HasIndex(h => new { h.MedicationDoseId, h.ChangedAtUtc });

        builder.Entity<MedicationInventoryTransaction>().ToTable("MedicationInventoryTransactions");
        builder.Entity<MedicationInventoryTransaction>()
            .Property(t => t.QuantityChanged)
            .HasPrecision(18, 3);
        builder.Entity<MedicationInventoryTransaction>()
            .Property(t => t.QuantityBefore)
            .HasPrecision(18, 3);
        builder.Entity<MedicationInventoryTransaction>()
            .Property(t => t.QuantityAfter)
            .HasPrecision(18, 3);
        builder.Entity<MedicationInventoryTransaction>()
            .HasOne(t => t.PatientMedication)
            .WithMany(m => m.InventoryTransactions)
            .HasForeignKey(t => t.PatientMedicationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<MedicationInventoryTransaction>()
            .HasOne(t => t.PerformedByUser)
            .WithMany()
            .HasForeignKey(t => t.PerformedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<MedicationAlertHistory>().ToTable("MedicationAlertHistories");
        builder.Entity<MedicationAlertHistory>()
            .Property(h => h.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<MedicationAlertHistory>()
            .HasOne(h => h.PatientMedication)
            .WithMany(m => m.AlertHistories)
            .HasForeignKey(h => h.PatientMedicationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<MedicationAlertHistory>()
            .HasOne(h => h.CareRecipient)
            .WithMany()
            .HasForeignKey(h => h.CareRecipientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<MedicationAlertHistory>()
            .HasOne(h => h.RecipientUser)
            .WithMany()
            .HasForeignKey(h => h.RecipientUserId)
            .OnDelete(DeleteBehavior.SetNull);

        // Medication Notification Records (advanced, multi-channel notifications)
        builder.Entity<MedicationNotificationRecord>().ToTable("MedicationNotificationRecords");

        builder.Entity<MedicationNotificationRecord>()
            .Property(n => n.RecipientType)
            .HasConversion<int>();

        builder.Entity<MedicationNotificationRecord>()
            .Property(n => n.Channel)
            .HasConversion<int>();

        builder.Entity<MedicationNotificationRecord>()
            .Property(n => n.Status)
            .HasConversion<int>();

        builder.Entity<MedicationNotificationRecord>()
            .Property(n => n.ScheduledSendAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MedicationNotificationRecord>()
            .Property(n => n.SentAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MedicationNotificationRecord>()
            .Property(n => n.DeliveredAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MedicationNotificationRecord>()
            .Property(n => n.FailedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MedicationNotificationRecord>()
            .Property(n => n.LastAttemptAtUtc)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MedicationNotificationRecord>()
            .Property(n => n.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<MedicationNotificationRecord>()
            .HasOne(n => n.PatientMedication)
            .WithMany(m => m.NotificationRecords)
            .HasForeignKey(n => n.PatientMedicationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<MedicationNotificationRecord>()
            .HasOne(n => n.RecipientUser)
            .WithMany()
            .HasForeignKey(n => n.RecipientUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<MedicationNotificationRecord>()
            .HasOne(n => n.CreatedBy)
            .WithMany()
            .HasForeignKey(n => n.CreatedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<MedicationNotificationRecord>()
            .HasIndex(n => new { n.PatientMedicationId, n.Status });
        builder.Entity<MedicationNotificationRecord>()
            .HasIndex(n => n.IdempotencyKey);

        // Medication Notification Batches (تجمیع پیامک‌های هشدار دارو)
        builder.Entity<MedicationNotificationBatch>().ToTable("MedicationNotificationBatches");
        builder.Entity<MedicationNotificationBatch>().Property(b => b.EventKey).HasMaxLength(100);
        builder.Entity<MedicationNotificationBatch>().Property(b => b.BatchKey).HasMaxLength(400);
        builder.Entity<MedicationNotificationBatch>().Property(b => b.RecipientUserId).HasMaxLength(450);
        builder.Entity<MedicationNotificationBatch>().Property(b => b.RecipientDisplayName).HasMaxLength(200);
        builder.Entity<MedicationNotificationBatch>().Property(b => b.RecipientPhoneNumber).HasMaxLength(30);
        builder.Entity<MedicationNotificationBatch>().Property(b => b.RecipientEmail).HasMaxLength(256);
        builder.Entity<MedicationNotificationBatch>().Property(b => b.Channel).HasConversion<int>();
        builder.Entity<MedicationNotificationBatch>().Property(b => b.RecipientType).HasConversion<int>();
        builder.Entity<MedicationNotificationBatch>().Property(b => b.Status).HasConversion<int>();
        builder.Entity<MedicationNotificationBatch>()
            .Property(b => b.SlotStartUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<MedicationNotificationBatch>()
            .Property(b => b.ScheduledSendAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<MedicationNotificationBatch>()
            .Property(b => b.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<MedicationNotificationBatch>()
            .Property(b => b.SentAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<MedicationNotificationBatch>()
            .Property(b => b.FailedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<MedicationNotificationBatch>()
            .HasOne(b => b.CareRecipient)
            .WithMany()
            .HasForeignKey(b => b.CareRecipientId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<MedicationNotificationBatch>()
            .HasOne(b => b.RecipientUser)
            .WithMany()
            .HasForeignKey(b => b.RecipientUserId)
            .OnDelete(DeleteBehavior.SetNull);
        builder.Entity<MedicationNotificationBatch>()
            .HasIndex(b => b.BatchKey)
            .IsUnique();
        builder.Entity<MedicationNotificationBatch>()
            .HasIndex(b => new { b.Status, b.ScheduledSendAt });

        builder.Entity<MedicationNotificationRecord>()
            .HasOne(n => n.Batch)
            .WithMany(b => b.Records)
            .HasForeignKey(n => n.BatchId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<PatientMedication>()
            .Property(m => m.PausedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        // Medication Change History (Audit Trail).
        // مستقل از رکورد دارو: MedicationId بدون کلید خارجی نگهداری می‌شود تا با حذف
        // دارو، تاریخچه آن حذف نشود.
        builder.Entity<MedicationChangeLog>().ToTable("MedicationChangeLogs");

        builder.Entity<MedicationChangeLog>()
            .Property(l => l.EventType)
            .HasConversion<int>();

        builder.Entity<MedicationChangeLog>()
            .Property(l => l.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<MedicationChangeLog>()
            .HasIndex(l => l.MedicationId);

        builder.Entity<MedicationChangeLog>()
            .HasIndex(l => new { l.PatientId, l.CreatedAtUtc });

        builder.Entity<MedicationChangeLog>()
            .HasIndex(l => l.EventType);

        // Patient Profile Configurations
        builder.Entity<PatientProfile>().ToTable("PatientProfiles");
        builder.Entity<Address>().ToTable("Addresses");
        builder.Entity<EmergencyContact>().ToTable("EmergencyContacts");
        builder.Entity<MedicalHistory>().ToTable("MedicalHistories");
        builder.Entity<Allergy>().ToTable("Allergies");
        builder.Entity<ElderlyAssessment>().ToTable("ElderlyAssessments");
        builder.Entity<UploadedDocument>().ToTable("UploadedDocuments");

        builder.Entity<PatientProfile>()
            .HasOne(p => p.User)
            .WithOne(u => u.PatientProfile)
            .HasForeignKey<PatientProfile>(p => p.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<PatientProfile>()
            .HasOne(p => p.Address)
            .WithOne(a => a.PatientProfile)
            .HasForeignKey<Address>(a => a.PatientProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<PatientProfile>()
            .HasOne(p => p.EmergencyContact)
            .WithOne(e => e.PatientProfile)
            .HasForeignKey<EmergencyContact>(e => e.PatientProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<PatientProfile>()
            .HasOne(p => p.MedicalHistory)
            .WithOne(m => m.PatientProfile)
            .HasForeignKey<MedicalHistory>(m => m.PatientProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<PatientProfile>()
            .HasOne(p => p.ElderlyAssessment)
            .WithOne(e => e.PatientProfile)
            .HasForeignKey<ElderlyAssessment>(e => e.PatientProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<Allergy>()
            .HasOne(a => a.PatientProfile)
            .WithMany(p => p.Allergies)
            .HasForeignKey(a => a.PatientProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<UploadedDocument>()
            .HasOne(d => d.PatientProfile)
            .WithMany(p => p.Documents)
            .HasForeignKey(d => d.PatientProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<UploadedDocument>()
            .Property(d => d.DocumentType)
            .HasMaxLength(100);

        builder.Entity<UploadedDocument>()
            .HasIndex(d => new { d.PatientProfileId, d.DocumentType })
            .IsUnique()
            .HasFilter("\"DocumentType\" IS NOT NULL");

        // ============================================================
        // Content Platform Module (SEO / Medical Content) Configurations
        // ============================================================

        // Authors Table
        builder.Entity<Author>().ToTable("Authors");
        builder.Entity<Author>()
            .HasIndex(a => a.Slug)
            .IsUnique()
            .HasFilter("\"Slug\" IS NOT NULL");
        builder.Entity<Author>()
            .HasIndex(a => a.UserId)
            .IsUnique()
            .HasFilter("\"UserId\" IS NOT NULL");

        // Content Categories (Hierarchical)
        builder.Entity<ContentCategory>().ToTable("ContentCategories");
        builder.Entity<ContentCategory>()
            .HasIndex(c => c.Slug)
            .IsUnique();
        builder.Entity<ContentCategory>()
            .HasOne(c => c.Parent)
            .WithMany(c => c.Children)
            .HasForeignKey(c => c.ParentId)
            .OnDelete(DeleteBehavior.Restrict);

        // Content Tags
        builder.Entity<ContentTag>().ToTable("ContentTags");
        builder.Entity<ContentTag>()
            .HasIndex(t => t.Slug)
            .IsUnique();

        // Articles
        builder.Entity<Article>().ToTable("Articles");
        builder.Entity<Article>()
            .Property(a => a.Status)
            .HasConversion<string>();
        builder.Entity<Article>()
            .HasIndex(a => a.Slug)
            .IsUnique();
        builder.Entity<Article>()
            .HasIndex(a => new { a.Status, a.PublishedAt });
        builder.Entity<Article>()
            .HasIndex(a => a.CategoryId);
        builder.Entity<Article>()
            .HasOne(a => a.Author)
            .WithMany(a => a.AuthoredArticles)
            .HasForeignKey(a => a.AuthorId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.Entity<Article>()
            .HasOne(a => a.Category)
            .WithMany(c => c.Articles)
            .HasForeignKey(a => a.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.Entity<Article>()
            .HasOne(a => a.RelatedService)
            .WithMany()
            .HasForeignKey(a => a.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.SetNull);
        builder.Entity<Article>()
            .HasOne(a => a.RelatedDisease)
            .WithMany(d => d.RelatedArticles)
            .HasForeignKey(a => a.DiseaseId)
            .OnDelete(DeleteBehavior.SetNull);

        // ArticleTags (Many-to-Many join)
        builder.Entity<ArticleTag>().ToTable("ArticleTags");
        builder.Entity<ArticleTag>()
            .HasKey(at => new { at.ArticleId, at.ContentTagId });
        builder.Entity<ArticleTag>()
            .HasOne(at => at.Article)
            .WithMany(a => a.ArticleTags)
            .HasForeignKey(at => at.ArticleId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<ArticleTag>()
            .HasOne(at => at.ContentTag)
            .WithMany(t => t.ArticleTags)
            .HasForeignKey(at => at.ContentTagId)
            .OnDelete(DeleteBehavior.Cascade);

        // Article Medical Reviews (E-E-A-T)
        builder.Entity<ArticleMedicalReview>().ToTable("ArticleMedicalReviews");
        builder.Entity<ArticleMedicalReview>()
            .HasOne(r => r.Article)
            .WithMany(a => a.MedicalReviews)
            .HasForeignKey(r => r.ArticleId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<ArticleMedicalReview>()
            .HasOne(r => r.MedicalReviewer)
            .WithMany(a => a.MedicalReviews)
            .HasForeignKey(r => r.MedicalReviewerId)
            .OnDelete(DeleteBehavior.Restrict);

        // Article Sources (Citations)
        builder.Entity<ArticleSource>().ToTable("ArticleSources");
        builder.Entity<ArticleSource>()
            .HasOne(s => s.Article)
            .WithMany(a => a.Sources)
            .HasForeignKey(s => s.ArticleId)
            .OnDelete(DeleteBehavior.Cascade);

        // FAQ
        builder.Entity<FAQ>().ToTable("FAQs");
        builder.Entity<FAQ>()
            .Property(f => f.EntityType)
            .HasConversion<string>();
        builder.Entity<FAQ>()
            .HasIndex(f => new { f.EntityType, f.EntityId });

        // Internal Links
        builder.Entity<InternalLink>().ToTable("InternalLinks");
        builder.Entity<InternalLink>()
            .Property(l => l.SourceType)
            .HasConversion<string>();
        builder.Entity<InternalLink>()
            .Property(l => l.TargetType)
            .HasConversion<string>();
        builder.Entity<InternalLink>()
            .HasOne(l => l.SourceArticle)
            .WithMany(a => a.InternalLinksFrom)
            .HasForeignKey(l => l.SourceArticleId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<InternalLink>()
            .HasOne(l => l.TargetArticle)
            .WithMany(a => a.InternalLinksTo)
            .HasForeignKey(l => l.TargetArticleId)
            .OnDelete(DeleteBehavior.Restrict);

        // Diseases / Medical Conditions
        builder.Entity<Disease>().ToTable("Diseases");
        builder.Entity<Disease>()
            .HasIndex(d => d.Slug)
            .IsUnique();
        builder.Entity<Disease>()
            .HasIndex(d => d.Icd10Code)
            .HasFilter("\"Icd10Code\" IS NOT NULL");
        builder.Entity<Disease>()
            .HasOne(d => d.MedicalReviewer)
            .WithMany()
            .HasForeignKey(d => d.MedicalReviewerId)
            .OnDelete(DeleteBehavior.SetNull);

        // Guides (How-to / Care Guides)
        builder.Entity<Guide>().ToTable("Guides");
        builder.Entity<Guide>()
            .HasIndex(g => g.Slug)
            .IsUnique();
        builder.Entity<Guide>()
            .HasOne(g => g.Category)
            .WithMany()
            .HasForeignKey(g => g.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.Entity<Guide>()
            .HasOne(g => g.Author)
            .WithMany()
            .HasForeignKey(g => g.AuthorId)
            .OnDelete(DeleteBehavior.SetNull);

        // Health Tools
        builder.Entity<HealthTool>().ToTable("HealthTools");
        builder.Entity<HealthTool>()
            .Property(t => t.ToolType)
            .HasConversion<string>();
        builder.Entity<HealthTool>()
            .HasIndex(t => t.Slug)
            .IsUnique();

        // Cities (Local SEO Pages)
        builder.Entity<City>().ToTable("Cities");
        builder.Entity<City>()
            .HasIndex(c => c.Slug)
            .IsUnique();
        builder.Entity<City>()
            .HasIndex(c => new { c.Province, c.Name });
        builder.Entity<City>()
            .Property(c => c.MarketStatus)
            .HasConversion<string>();
        builder.Entity<City>()
            .Property(c => c.PublishStatus)
            .HasConversion<string>();
        builder.Entity<City>()
            .HasIndex(c => c.PublishStatus);

        // City Areas (مناطق و محله‌های تحت پوشش هر شهر)
        builder.Entity<CityArea>().ToTable("CityAreas");
        builder.Entity<CityArea>()
            .HasIndex(a => new { a.CityId, a.Name });
        builder.Entity<CityArea>()
            .HasOne(a => a.City)
            .WithMany(c => c.Areas)
            .HasForeignKey(a => a.CityId)
            .OnDelete(DeleteBehavior.Cascade);

        // City Services (Which services are available in each city)
        builder.Entity<CityService>().ToTable("CityServices");
        builder.Entity<CityService>()
            .HasIndex(cs => new { cs.CityId, cs.ServiceDefinitionId })
            .IsUnique();
        builder.Entity<CityService>()
            .HasOne(cs => cs.City)
            .WithMany(c => c.CityServices)
            .HasForeignKey(cs => cs.CityId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<CityService>()
            .HasOne(cs => cs.ServiceDefinition)
            .WithMany()
            .HasForeignKey(cs => cs.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.Restrict);

        // Service SEO Profiles (Landing Page data for services)
        builder.Entity<ServiceSeoProfile>().ToTable("ServiceSeoProfiles");
        builder.Entity<ServiceSeoProfile>()
            .HasIndex(s => s.Slug)
            .IsUnique();
        builder.Entity<ServiceSeoProfile>()
            .HasIndex(s => s.ServiceDefinitionId)
            .IsUnique();
        builder.Entity<ServiceSeoProfile>()
            .HasOne(s => s.ServiceDefinition)
            .WithOne()
            .HasForeignKey<ServiceSeoProfile>(s => s.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.Cascade);

        // Service Benefits
        builder.Entity<ServiceBenefit>().ToTable("ServiceBenefits");
        builder.Entity<ServiceBenefit>()
            .HasOne(b => b.ServiceSeoProfile)
            .WithMany(s => s.Benefits)
            .HasForeignKey(b => b.ServiceSeoProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        // Service Target Patients
        builder.Entity<ServiceTargetPatient>().ToTable("ServiceTargetPatients");
        builder.Entity<ServiceTargetPatient>()
            .HasOne(tp => tp.ServiceSeoProfile)
            .WithMany(s => s.TargetPatients)
            .HasForeignKey(tp => tp.ServiceSeoProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        // Service Coverage Areas
        builder.Entity<ServiceCoverageArea>().ToTable("ServiceCoverageAreas");
        builder.Entity<ServiceCoverageArea>()
            .HasOne(ca => ca.ServiceSeoProfile)
            .WithMany(s => s.CoverageAreas)
            .HasForeignKey(ca => ca.ServiceSeoProfileId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<ServiceCoverageArea>()
            .HasOne(ca => ca.City)
            .WithMany()
            .HasForeignKey(ca => ca.CityId)
            .OnDelete(DeleteBehavior.SetNull);

        // Service Testimonials
        builder.Entity<ServiceTestimonial>().ToTable("ServiceTestimonials");
        builder.Entity<ServiceTestimonial>()
            .HasOne(t => t.ServiceSeoProfile)
            .WithMany(s => s.Testimonials)
            .HasForeignKey(t => t.ServiceSeoProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        // Service Landing Overrides (بازنویسی محتوای مقالات لندینگ خدمات - مستقل از ServiceDefinition)
        builder.Entity<ServiceLandingOverride>().ToTable("ServiceLandingOverrides");
        builder.Entity<ServiceLandingOverride>()
            .HasIndex(o => o.Slug)
            .IsUnique();

        // ============================================================
        // Navigation Menus (مدیریت منوهای سایت از پنل ادمین)
        // ============================================================

        builder.Entity<WebMenu>().ToTable("WebMenus");
        builder.Entity<WebMenu>()
            .Property(m => m.Location)
            .HasConversion<string>();
        builder.Entity<WebMenu>()
            .HasIndex(m => m.Key)
            .IsUnique();
        builder.Entity<WebMenu>()
            .HasIndex(m => new { m.Location, m.IsActive, m.DisplayOrder });

        builder.Entity<WebMenuItem>().ToTable("WebMenuItems");
        builder.Entity<WebMenuItem>()
            .Property(i => i.LinkType)
            .HasConversion<string>();
        builder.Entity<WebMenuItem>()
            .HasIndex(i => new { i.MenuId, i.ParentId, i.DisplayOrder });
        builder.Entity<WebMenuItem>()
            .HasOne(i => i.Menu)
            .WithMany(m => m.Items)
            .HasForeignKey(i => i.MenuId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<WebMenuItem>()
            .HasOne(i => i.Parent)
            .WithMany(i => i.Children)
            .HasForeignKey(i => i.ParentId)
            .OnDelete(DeleteBehavior.Cascade);

        // ============================================================
        // Collaboration Contracts Module Configurations
        // ============================================================

        builder.Entity<ContractTemplate>().ToTable("ContractTemplates");

        builder.Entity<ContractTemplate>()
            .Property(t => t.Title)
            .IsRequired()
            .HasMaxLength(400);

        builder.Entity<ContractTemplate>()
            .Property(t => t.Code)
            .IsRequired()
            .HasMaxLength(128);

        builder.Entity<ContractTemplate>()
            .Property(t => t.CooperationType)
            .HasMaxLength(128);

        builder.Entity<ContractTemplate>()
            .Property(t => t.ContractText)
            .IsRequired();

        builder.Entity<ContractTemplate>()
            .HasIndex(t => new { t.Code, t.Version })
            .IsUnique();

        builder.Entity<ContractTemplate>()
            .HasIndex(t => new { t.IsActive, t.EffectiveStartDate });

        builder.Entity<ContractTemplate>()
            .Property(t => t.EffectiveStartDate)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractTemplate>()
            .Property(t => t.EffectiveEndDate)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractTemplate>()
            .Property(t => t.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ContractTemplate>()
            .Property(t => t.UpdatedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractTemplate>()
            .Property(t => t.PublishedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractTemplate>()
            .HasOne(t => t.CreatedByUser)
            .WithMany()
            .HasForeignKey(t => t.CreatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ContractTemplate>()
            .HasOne(t => t.UpdatedByUser)
            .WithMany()
            .HasForeignKey(t => t.UpdatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<ContractTemplate>()
            .Navigation(t => t.Fields)
            .UsePropertyAccessMode(PropertyAccessMode.PreferFieldDuringConstruction);

        builder.Entity<ContractTemplate>()
            .Navigation(t => t.Assignments)
            .UsePropertyAccessMode(PropertyAccessMode.PreferFieldDuringConstruction);

        // ContractField
        builder.Entity<ContractField>().ToTable("ContractFields");

        builder.Entity<ContractField>()
            .Property(f => f.FieldKey)
            .IsRequired()
            .HasMaxLength(128);

        builder.Entity<ContractField>()
            .Property(f => f.Label)
            .IsRequired()
            .HasMaxLength(256);

        builder.Entity<ContractField>()
            .Property(f => f.Placeholder)
            .HasMaxLength(256);

        builder.Entity<ContractField>()
            .Property(f => f.DefaultValueFromProfile)
            .HasMaxLength(256);

        builder.Entity<ContractField>()
            .Property(f => f.FieldType)
            .HasConversion<int>();

        builder.Entity<ContractField>()
            .HasIndex(f => new { f.ContractTemplateId, f.FieldKey })
            .IsUnique();

        builder.Entity<ContractField>()
            .HasOne(f => f.ContractTemplate)
            .WithMany(t => t.Fields)
            .HasForeignKey(f => f.ContractTemplateId)
            .OnDelete(DeleteBehavior.Cascade);

        // ContractAssignment
        builder.Entity<ContractAssignment>().ToTable("ContractAssignments");

        builder.Entity<ContractAssignment>()
            .Property(a => a.UserId)
            .IsRequired();

        builder.Entity<ContractAssignment>()
            .Property(a => a.ContractNumber)
            .HasMaxLength(64);

        builder.Entity<ContractAssignment>()
            .HasIndex(a => a.ContractNumber)
            .IsUnique()
            .HasFilter("\"ContractNumber\" IS NOT NULL");

        builder.Entity<ContractAssignment>()
            .Property(a => a.Status)
            .HasConversion<int>();

        builder.Entity<ContractAssignment>()
            .HasIndex(a => new { a.UserId, a.Status });

        builder.Entity<ContractAssignment>()
            .HasIndex(a => new { a.ContractTemplateId, a.Status });

        builder.Entity<ContractAssignment>()
            .Property(a => a.AssignedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ContractAssignment>()
            .Property(a => a.SubmittedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractAssignment>()
            .Property(a => a.SignedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractAssignment>()
            .Property(a => a.EmployerSignedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractAssignment>()
            .Property(a => a.StartDate)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractAssignment>()
            .Property(a => a.EndDate)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractAssignment>()
            .Property(a => a.CancellationRequestedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractAssignment>()
            .HasOne(a => a.ContractTemplate)
            .WithMany(t => t.Assignments)
            .HasForeignKey(a => a.ContractTemplateId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ContractAssignment>()
            .HasOne(a => a.User)
            .WithMany()
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ContractAssignment>()
            .HasOne(a => a.EmployerUser)
            .WithMany()
            .HasForeignKey(a => a.EmployerUserId)
            .OnDelete(DeleteBehavior.SetNull);

        // ContractFieldValue
        builder.Entity<ContractFieldValue>().ToTable("ContractFieldValues");

        builder.Entity<ContractFieldValue>()
            .Property(v => v.FieldKey)
            .IsRequired()
            .HasMaxLength(128);

        builder.Entity<ContractFieldValue>()
            .HasIndex(v => new { v.AssignmentId, v.FieldKey })
            .IsUnique();

        builder.Entity<ContractFieldValue>()
            .Property(v => v.DateValue)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<ContractFieldValue>()
            .Property(v => v.NumberValue)
            .HasPrecision(18, 4);

        builder.Entity<ContractFieldValue>()
            .HasOne(v => v.Assignment)
            .WithMany(a => a.FieldValues)
            .HasForeignKey(v => v.AssignmentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ContractFieldValue>()
            .HasOne(v => v.ContractField)
            .WithMany()
            .HasForeignKey(v => v.ContractFieldId)
            .OnDelete(DeleteBehavior.SetNull);

        // ContractSigningAuditLog
        builder.Entity<ContractSigningAuditLog>().ToTable("ContractSigningAuditLogs");

        builder.Entity<ContractSigningAuditLog>()
            .Property(l => l.UserId)
            .IsRequired();

        builder.Entity<ContractSigningAuditLog>()
            .Property(l => l.ActionType)
            .HasConversion<int>();

        builder.Entity<ContractSigningAuditLog>()
            .Property(l => l.PerformedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<ContractSigningAuditLog>()
            .Property(l => l.TransactionId)
            .IsRequired();

        builder.Entity<ContractSigningAuditLog>()
            .HasIndex(l => l.TransactionId)
            .IsUnique();

        builder.Entity<ContractSigningAuditLog>()
            .HasIndex(l => new { l.AssignmentId, l.PerformedAt });

        builder.Entity<ContractSigningAuditLog>()
            .HasOne(l => l.Assignment)
            .WithMany(a => a.AuditLogs)
            .HasForeignKey(l => l.AssignmentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ContractSigningAuditLog>()
            .HasOne(l => l.User)
            .WithMany()
            .HasForeignKey(l => l.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        // ============================================================
        // Salmandyar Academy Module Configurations
        // ============================================================

        builder.Entity<TrainingCategory>().ToTable("TrainingCategories");
        builder.Entity<Training>().ToTable("Trainings");
        builder.Entity<TrainingProgress>().ToTable("TrainingProgresses");
        builder.Entity<TrainingExamAttempt>().ToTable("TrainingExamAttempts");

        // ---------- TrainingCategory ----------
        builder.Entity<TrainingCategory>()
            .Property(c => c.Name)
            .IsRequired()
            .HasMaxLength(200);

        builder.Entity<TrainingCategory>()
            .Property(c => c.Slug)
            .HasMaxLength(250);

        builder.Entity<TrainingCategory>()
            .HasIndex(c => c.Slug)
            .IsUnique();

        builder.Entity<TrainingCategory>()
            .Property(c => c.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<TrainingCategory>()
            .Property(c => c.UpdatedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        // ---------- Training ----------
        builder.Entity<Training>()
            .Property(t => t.Title)
            .IsRequired()
            .HasMaxLength(300);

        builder.Entity<Training>()
            .Property(t => t.Slug)
            .HasMaxLength(350);

        builder.Entity<Training>()
            .HasIndex(t => t.Slug);

        builder.Entity<Training>()
            .Property(t => t.Status)
            .HasConversion<int>();

        builder.Entity<Training>()
            .Property(t => t.MandatoryKind)
            .HasConversion<int>();

        builder.Entity<Training>()
            .Property(t => t.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<Training>()
            .Property(t => t.UpdatedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<Training>()
            .Property(t => t.PublishedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<Training>()
            .Property(t => t.LastReviewedDate)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<Training>()
            .HasIndex(t => new { t.Status, t.CategoryId });

        builder.Entity<Training>()
            .HasOne(t => t.Category)
            .WithMany(c => c.Trainings)
            .HasForeignKey(t => t.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<Training>()
            .HasOne(t => t.CreatedBy)
            .WithMany()
            .HasForeignKey(t => t.CreatedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<Training>()
            .HasOne(typeof(AssessmentForm))
            .WithMany()
            .HasForeignKey("AssessmentFormId")
            .OnDelete(DeleteBehavior.Restrict);

        // ---------- TrainingProgress ----------
        builder.Entity<TrainingProgress>()
            .Property(p => p.Status)
            .HasConversion<int>();

        builder.Entity<TrainingProgress>()
            .HasIndex(p => new { p.UserId, p.TrainingId })
            .IsUnique();

        builder.Entity<TrainingProgress>()
            .Property(p => p.LastReadAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<TrainingProgress>()
            .Property(p => p.StartedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<TrainingProgress>()
            .Property(p => p.StudyCompletedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<TrainingProgress>()
            .HasOne(p => p.User)
            .WithMany()
            .HasForeignKey(p => p.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<TrainingProgress>()
            .HasOne(p => p.Training)
            .WithMany()
            .HasForeignKey(p => p.TrainingId)
            .OnDelete(DeleteBehavior.Restrict);

        // ---------- TrainingExamAttempt ----------
        builder.Entity<TrainingExamAttempt>()
            .Property(a => a.MandatoryKindSnapshot)
            .HasConversion<int>();

        builder.Entity<TrainingExamAttempt>()
            .Property(a => a.AttemptedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<TrainingExamAttempt>()
            .HasIndex(a => new { a.UserId, a.TrainingId });

        builder.Entity<TrainingExamAttempt>()
            .HasIndex(a => new { a.TrainingId, a.AttemptNumber });

        builder.Entity<TrainingExamAttempt>()
            .HasOne(a => a.User)
            .WithMany()
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<TrainingExamAttempt>()
            .HasOne(a => a.Training)
            .WithMany()
            .HasForeignKey(a => a.TrainingId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<TrainingExamAttempt>()
            .Property(a => a.AssessmentSubmissionId)
            .IsRequired(false);

        builder.Entity<TrainingExamAttempt>()
            .HasIndex(a => a.AssessmentSubmissionId)
            .HasFilter("[AssessmentSubmissionId] IS NOT NULL")
            .IsUnique(false);

        // ===== Media Management Module Configs =====
        ConfigureMediaModule(builder);

        // ===== Care Plan Module Configs =====
        ConfigureCarePlanModule(builder);

        // Seed default contract template (elderly care cooperation contract)
        SeedDefaultContract(builder);
    }

    private static void ConfigureCarePlanModule(ModelBuilder builder)
    {
        builder.Entity<CarePlan>().ToTable("CarePlans");
        builder.Entity<CarePlanAssessment>().ToTable("CarePlanAssessments");
        builder.Entity<CareGoal>().ToTable("CareGoals");
        builder.Entity<CareActionCategory>().ToTable("CareActionCategories");
        builder.Entity<CareTask>().ToTable("CareTasks");
        builder.Entity<CareTaskOccurrence>().ToTable("CareTaskOccurrences");
        builder.Entity<CareTaskResult>().ToTable("CareTaskResults");
        builder.Entity<CarePlanMedicationItem>().ToTable("CarePlanMedicationItems");
        builder.Entity<CarePlanVitalMonitor>().ToTable("CarePlanVitalMonitors");
        builder.Entity<CarePlanVersion>().ToTable("CarePlanVersions");
        builder.Entity<CarePlanChangeLog>().ToTable("CarePlanChangeLogs");
        builder.Entity<CareTaskNotificationRecord>().ToTable("CareTaskNotificationRecords");
        builder.Entity<CareActionDefinition>().ToTable("CareActionDefinitions");
        builder.Entity<CarePlanTemplate>().ToTable("CarePlanTemplates");
        builder.Entity<CarePlanTemplateItem>().ToTable("CarePlanTemplateItems");
        builder.Entity<CareRecommendation>().ToTable("CareRecommendations");

        // ---- UTC DateTime conversions (PostgreSQL timestamptz safety) ----
        builder.Entity<CarePlan>().Property(x => x.StartDate)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CarePlan>().Property(x => x.EndDate)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<CarePlan>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CarePlan>().Property(x => x.UpdatedAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<CarePlan>().Property(x => x.PublishedAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CarePlanAssessment>().Property(x => x.RecordedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CareGoal>().Property(x => x.DueDate)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CareActionCategory>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CareTask>().Property(x => x.TaskStartDate)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CareTask>().Property(x => x.TaskEndDate)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<CareTask>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CareTask>().Property(x => x.UpdatedAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CareTaskOccurrence>().Property(x => x.ScheduledForUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CareTaskOccurrence>().Property(x => x.WindowStartUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CareTaskOccurrence>().Property(x => x.WindowEndUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<CareTaskOccurrence>().Property(x => x.CompletedAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<CareTaskOccurrence>().Property(x => x.ApprovedAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<CareTaskOccurrence>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CareTaskResult>().Property(x => x.RecordedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CarePlanMedicationItem>().Property(x => x.StartDate)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CarePlanMedicationItem>().Property(x => x.EndDate)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<CarePlanMedicationItem>().Property(x => x.ConfirmedAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<CarePlanMedicationItem>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CarePlanVitalMonitor>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CarePlanVersion>().Property(x => x.ChangedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CarePlanChangeLog>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CareTaskNotificationRecord>().Property(x => x.SentAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<CareTaskNotificationRecord>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<CareActionDefinition>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CareActionDefinition>().Property(x => x.UpdatedAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CarePlanTemplate>().Property(x => x.CreatedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CarePlanTemplate>().Property(x => x.UpdatedAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<CareRecommendation>().Property(x => x.GeneratedAtUtc)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<CareRecommendation>().Property(x => x.HandledAtUtc)
            .HasConversion(v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                           v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        // ---- Relationships ----
        builder.Entity<CarePlan>()
            .HasOne(p => p.CareRecipient)
            .WithMany()
            .HasForeignKey(p => p.CareRecipientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<CarePlan>()
            .HasOne(p => p.BasedOnPlan)
            .WithMany()
            .HasForeignKey(p => p.BasedOnPlanId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<CarePlan>()
            .HasOne(p => p.PrimaryCaregiver)
            .WithMany()
            .HasForeignKey(p => p.PrimaryCaregiverId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CarePlan>()
            .HasOne(p => p.Supervisor)
            .WithMany()
            .HasForeignKey(p => p.SupervisorId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CarePlanAssessment>()
            .HasOne(a => a.CarePlan)
            .WithMany(p => p.Assessments)
            .HasForeignKey(a => a.CarePlanId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CareGoal>()
            .HasOne(g => g.CarePlan)
            .WithMany(p => p.Goals)
            .HasForeignKey(g => g.CarePlanId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CareGoal>()
            .HasOne(g => g.CarePlanAssessment)
            .WithMany()
            .HasForeignKey(g => g.CarePlanAssessmentId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CareActionCategory>()
            .HasOne(c => c.CarePlan)
            .WithMany()
            .HasForeignKey(c => c.CarePlanId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CareTask>()
            .HasOne(t => t.CarePlan)
            .WithMany(p => p.Tasks)
            .HasForeignKey(t => t.CarePlanId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CareTask>()
            .HasOne(t => t.Category)
            .WithMany()
            .HasForeignKey(t => t.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<CareTask>()
            .HasOne(t => t.AssignedToUser)
            .WithMany()
            .HasForeignKey(t => t.AssignedToUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CareTask>()
            .HasOne(t => t.MedicationItem)
            .WithMany()
            .HasForeignKey(t => t.MedicationItemId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CareTaskOccurrence>()
            .HasOne(o => o.Task)
            .WithMany(t => t.Occurrences)
            .HasForeignKey(o => o.CareTaskId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CareTaskResult>()
            .HasOne(r => r.Occurrence)
            .WithMany(o => o.Results)
            .HasForeignKey(r => r.OccurrenceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CarePlanMedicationItem>()
            .HasOne(m => m.CarePlan)
            .WithMany(p => p.Medications)
            .HasForeignKey(m => m.CarePlanId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CarePlanMedicationItem>()
            .HasOne(m => m.PatientMedication)
            .WithMany()
            .HasForeignKey(m => m.PatientMedicationId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CarePlanVitalMonitor>()
            .HasOne(v => v.CarePlan)
            .WithMany(p => p.VitalMonitors)
            .HasForeignKey(v => v.CarePlanId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CarePlanVersion>()
            .HasOne(v => v.CarePlan)
            .WithMany(p => p.Versions)
            .HasForeignKey(v => v.CarePlanId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---- بانک اقدامات و کتابخانه تمپلیت ----
        builder.Entity<CareActionDefinition>()
            .HasOne(d => d.Category)
            .WithMany()
            .HasForeignKey(d => d.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<CarePlanTemplateItem>()
            .HasOne(i => i.Template)
            .WithMany(t => t.Items)
            .HasForeignKey(i => i.TemplateId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CarePlanTemplateItem>()
            .HasOne(i => i.ActionDefinition)
            .WithMany()
            .HasForeignKey(i => i.ActionDefinitionId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CarePlanTemplateItem>()
            .HasOne(i => i.Category)
            .WithMany()
            .HasForeignKey(i => i.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        // ---- موتور پیشنهاددهنده (Audit) ----
        builder.Entity<CareRecommendation>()
            .HasOne(r => r.CareRecipient)
            .WithMany()
            .HasForeignKey(r => r.CareRecipientId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CareRecommendation>()
            .HasOne(r => r.CarePlan)
            .WithMany()
            .HasForeignKey(r => r.CarePlanId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CareRecommendation>()
            .HasOne(r => r.RelatedActionDefinition)
            .WithMany()
            .HasForeignKey(r => r.RelatedActionDefinitionId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<CareRecommendation>()
            .HasOne(r => r.RelatedTemplate)
            .WithMany()
            .HasForeignKey(r => r.RelatedTemplateId)
            .OnDelete(DeleteBehavior.SetNull);

        // ---- Indexes ----
        builder.Entity<CareActionCategory>().HasIndex(c => c.Code).IsUnique();
        builder.Entity<CareActionCategory>().HasIndex(c => new { c.CarePlanId, c.SortOrder });
        builder.Entity<CareActionCategory>().HasIndex(c => new { c.IsSystem, c.IsActive });

        builder.Entity<CarePlan>().HasIndex(p => p.CareRecipientId);
        builder.Entity<CarePlan>().HasIndex(p => new { p.Status, p.StartDate });
        builder.Entity<CarePlan>().HasIndex(p => p.PrimaryCaregiverId);
        builder.Entity<CarePlan>().HasIndex(p => p.SupervisorId);

        builder.Entity<CareGoal>().HasIndex(g => new { g.CarePlanId, g.OrderIndex });

        builder.Entity<CareTask>().HasIndex(t => t.CarePlanId);
        builder.Entity<CareTask>().HasIndex(t => t.AssignedToUserId);
        builder.Entity<CareTask>().HasIndex(t => new { t.IsActive, t.TaskStartDate });

        // قید یکتای جلوگیری از ثبت اجرای تکراری برای یک وظیفه در یک زمان‌بندی
        builder.Entity<CareTaskOccurrence>()
            .HasIndex(o => new { o.CareTaskId, o.ScheduledForUtc })
            .IsUnique();
        builder.Entity<CareTaskOccurrence>().HasIndex(o => o.ScheduledForUtc);
        builder.Entity<CareTaskOccurrence>().HasIndex(o => new { o.Status, o.ScheduledForUtc });
        builder.Entity<CareTaskOccurrence>().HasIndex(o => o.AssignedToUserId);

        builder.Entity<CareTaskResult>().HasIndex(r => r.OccurrenceId);

        builder.Entity<CarePlanMedicationItem>().HasIndex(m => m.CarePlanId);
        builder.Entity<CarePlanMedicationItem>().HasIndex(m => m.PatientMedicationId);

        // یک پیکربندی پایش برای هر شاخص در هر برنامه
        builder.Entity<CarePlanVitalMonitor>()
            .HasIndex(v => new { v.CarePlanId, v.Metric })
            .IsUnique();

        // یک رکورد نسخه برای هر شماره نسخه در هر برنامه
        builder.Entity<CarePlanVersion>()
            .HasIndex(v => new { v.CarePlanId, v.VersionNumber })
            .IsUnique();

        builder.Entity<CarePlanChangeLog>().HasIndex(l => l.CarePlanId);
        builder.Entity<CarePlanChangeLog>().HasIndex(l => new { l.CarePlanId, l.CreatedAtUtc });

        // کلید یکتای idempotency برای جلوگیری از ارسال اعلان تکراری
        builder.Entity<CareTaskNotificationRecord>().HasIndex(n => n.IdempotencyKey).IsUnique();
        builder.Entity<CareTaskNotificationRecord>().HasIndex(n => n.OccurrenceId);
        builder.Entity<CareTaskNotificationRecord>().HasIndex(n => n.CarePlanId);

        // ---- Indexes: بانک اقدامات و تمپلیت ----
        builder.Entity<CareActionDefinition>().HasIndex(d => d.Code).IsUnique();
        builder.Entity<CareActionDefinition>().HasIndex(d => new { d.CategoryId, d.SortOrder });
        builder.Entity<CareActionDefinition>().HasIndex(d => new { d.IsSystem, d.IsActive });

        builder.Entity<CarePlanTemplate>().HasIndex(t => t.Code).IsUnique();
        builder.Entity<CarePlanTemplate>().HasIndex(t => new { t.IsSystem, t.IsActive });

        builder.Entity<CarePlanTemplateItem>().HasIndex(i => new { i.TemplateId, i.OrderIndex });
        builder.Entity<CarePlanTemplateItem>().HasIndex(i => i.ActionDefinitionId);

        // جلوگیری از ثبت پیشنهاد تکراری برای یک بیمار/برنامه با کلید قاعده یکسان
        builder.Entity<CareRecommendation>().HasIndex(r => r.DedupKey).IsUnique();
        builder.Entity<CareRecommendation>().HasIndex(r => r.CareRecipientId);
        builder.Entity<CareRecommendation>().HasIndex(r => new { r.CarePlanId, r.Status });
        builder.Entity<CareRecommendation>().HasIndex(r => new { r.CareRecipientId, r.GeneratedAtUtc });
    }

    private static void ConfigureMediaModule(ModelBuilder builder)
    {
        builder.Entity<MediaCategory>().ToTable("MediaCategories");
        builder.Entity<MediaTag>().ToTable("MediaTags");
        builder.Entity<MediaFileTag>().ToTable("MediaFileTags");
        builder.Entity<MediaFile>().ToTable("MediaFiles");
        builder.Entity<MediaUsage>().ToTable("MediaUsages");
        builder.Entity<MediaUploadPolicy>().ToTable("MediaUploadPolicies");
        builder.Entity<MediaAccessPolicy>().ToTable("MediaAccessPolicies");
        builder.Entity<MediaUploadRequest>().ToTable("MediaUploadRequests");
        builder.Entity<MediaActivityLog>().ToTable("MediaActivityLogs");
        builder.Entity<MediaStorageConfiguration>().ToTable("MediaStorageConfigurations");
        builder.Entity<MediaVariant>().ToTable("MediaVariants");

        // ---- Enum value conversions (smallint) ----
        builder.Entity<MediaFile>().Property(x => x.AccessLevel).HasConversion<short>();
        builder.Entity<MediaFile>().Property(x => x.ApprovalStatus).HasConversion<short>();
        builder.Entity<MediaFile>().Property(x => x.Source).HasConversion<short>();
        builder.Entity<MediaFile>().Property(x => x.RetentionPolicy).HasConversion<short>();
        builder.Entity<MediaCategory>().Property(x => x.DefaultAccessLevel).HasConversion<short>();
        builder.Entity<MediaUploadPolicy>().Property(x => x.DefaultAccessLevel).HasConversion<short>();
        builder.Entity<MediaUploadPolicy>().Property(x => x.RetentionPolicy).HasConversion<short>();
        builder.Entity<MediaAccessPolicy>().Property(x => x.Scope).HasConversion<short>();
        builder.Entity<MediaUploadRequest>().Property(x => x.Status).HasConversion<short>();
        builder.Entity<MediaActivityLog>().Property(x => x.Action).HasConversion<short>();
        builder.Entity<MediaActivityLog>().Property(x => x.Result).HasConversion<short>();
        builder.Entity<MediaVariant>().Property(x => x.VariantType).HasConversion<short>();

        // ---- UTC normalization for timestamptz ----
        builder.Entity<MediaFile>().Property(x => x.UploadedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<MediaFile>().Property(x => x.UpdatedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<MediaFile>().Property(x => x.ReviewedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<MediaFile>().Property(x => x.RetentionUntil)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);
        builder.Entity<MediaFile>().Property(x => x.DeletedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MediaCategory>().Property(x => x.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<MediaCategory>().Property(x => x.UpdatedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MediaTag>().Property(x => x.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<MediaUsage>().Property(x => x.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<MediaUploadPolicy>().Property(x => x.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<MediaUploadPolicy>().Property(x => x.UpdatedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MediaAccessPolicy>().Property(x => x.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<MediaAccessPolicy>().Property(x => x.UpdatedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MediaUploadRequest>().Property(x => x.RequestedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        builder.Entity<MediaUploadRequest>().Property(x => x.ReviewedAt)
            .HasConversion(
                v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

        builder.Entity<MediaActivityLog>().Property(x => x.OccurredAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<MediaStorageConfiguration>().Property(x => x.UpdatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        builder.Entity<MediaVariant>().Property(x => x.CreatedAt)
            .HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

        // ---- Unique indexes ----
        builder.Entity<MediaCategory>().HasIndex(x => x.Slug).IsUnique();
        builder.Entity<MediaTag>().HasIndex(x => x.Slug).IsUnique();
        builder.Entity<MediaUploadPolicy>().HasIndex(x => x.Code).IsUnique();
        builder.Entity<MediaAccessPolicy>().HasIndex(x => x.RoleName).IsUnique();

        // ---- MediaFile indexes ----
        builder.Entity<MediaFile>().HasIndex(x => x.Sha256Hash);
        builder.Entity<MediaFile>().HasIndex(x => new { x.AccessLevel, x.ApprovalStatus });
        builder.Entity<MediaFile>().HasIndex(x => x.CategoryId);
        builder.Entity<MediaFile>().HasIndex(x => x.UploadedByUserId);
        builder.Entity<MediaFile>().HasIndex(x => x.UploadedAt);
        builder.Entity<MediaFile>().HasIndex(x => x.UsageCount);
        builder.Entity<MediaFile>().HasIndex(x => x.IsDeleted);

        // ---- MediaFile relationships ----
        builder.Entity<MediaFile>()
            .HasOne(x => x.Category)
            .WithMany()
            .HasForeignKey(x => x.CategoryId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<MediaFile>()
            .HasOne(x => x.IsDuplicateOf)
            .WithMany()
            .HasForeignKey(x => x.IsDuplicateOfMediaId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<MediaFile>()
            .HasOne<User>()
            .WithMany()
            .HasForeignKey(x => x.UploadedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        // ---- MediaCategory self-reference ----
        builder.Entity<MediaCategory>()
            .HasOne(x => x.Parent)
            .WithMany(x => x.Children)
            .HasForeignKey(x => x.ParentId)
            .OnDelete(DeleteBehavior.Restrict);

        // ---- MediaFileTag (composite PK) ----
        builder.Entity<MediaFileTag>().HasKey(x => new { x.MediaFileId, x.MediaTagId });
        builder.Entity<MediaFileTag>()
            .HasOne(x => x.MediaFile)
            .WithMany(x => x.FileTags)
            .HasForeignKey(x => x.MediaFileId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<MediaFileTag>()
            .HasOne(x => x.MediaTag)
            .WithMany()
            .HasForeignKey(x => x.MediaTagId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---- MediaUsage ----
        builder.Entity<MediaUsage>()
            .HasOne(x => x.MediaFile)
            .WithMany(x => x.Usages)
            .HasForeignKey(x => x.MediaFileId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<MediaUsage>()
            .HasIndex(x => new { x.MediaFileId, x.EntityType, x.EntityId, x.FieldName })
            .IsUnique();

        // ---- MediaVariant ----
        builder.Entity<MediaVariant>()
            .HasOne(x => x.MediaFile)
            .WithMany(x => x.Variants)
            .HasForeignKey(x => x.MediaFileId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---- MediaUploadRequest ----
        builder.Entity<MediaUploadRequest>()
            .HasOne(x => x.MediaFile)
            .WithMany()
            .HasForeignKey(x => x.MediaFileId)
            .OnDelete(DeleteBehavior.Cascade);
    }

    private static void SeedDefaultContract(ModelBuilder builder)
    {
        var now = new DateTime(2025, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var templateId = 1;

        builder.Entity<ContractTemplate>().HasData(new ContractTemplate
        {
            Id = templateId,
            Title = "قرارداد الکترونیکی ارائه خدمات مراقبت از سالمند",
            Code = "ELDERLY_CARE_CONTRACT",
            CooperationType = "مراقبت از سالمند",
            Version = 1,
            IsActive = true,
            EffectiveStartDate = now,
            CreatedAt = now,
            PublishedAt = now,
            ContractText = DefaultContractText
        });

        var fields = new List<ContractField>
        {
            new() { Id = 1, ContractTemplateId = templateId, Order = 1, FieldKey = "fullName", Label = "نام و نام خانوادگی", FieldType = ContractFieldType.Text, IsRequired = true, DefaultValueFromProfile = "User.FirstName+LastName" },
            new() { Id = 2, ContractTemplateId = templateId, Order = 2, FieldKey = "nationalCode", Label = "کد ملی", FieldType = ContractFieldType.Text, IsRequired = true, DefaultValueFromProfile = "CaregiverProfile.NationalCode" },
            new() { Id = 3, ContractTemplateId = templateId, Order = 3, FieldKey = "phoneNumber", Label = "شماره تماس", FieldType = ContractFieldType.Text, IsRequired = true, DefaultValueFromProfile = "User.PhoneNumber" },
            new() { Id = 4, ContractTemplateId = templateId, Order = 4, FieldKey = "address", Label = "آدرس سکونت", FieldType = ContractFieldType.TextArea, IsRequired = false, DefaultValueFromProfile = "CaregiverProfile.Address" },
            new() { Id = 5, ContractTemplateId = templateId, Order = 5, FieldKey = "iban", Label = "شماره شبا (IR)", FieldType = ContractFieldType.Text, IsRequired = false, DefaultValueFromProfile = "CaregiverProfile.Iban" },
            new() { Id = 6, ContractTemplateId = templateId, Order = 6, FieldKey = "cooperationType", Label = "نوع همکاری", FieldType = ContractFieldType.Select, IsRequired = true, DefaultValueFromProfile = "CaregiverProfile.CooperationType",
                OptionsJson = "[\"تمام‌وقت\",\"نیمه‌وقت\",\"شیفتی\",\"فوق‌العاده\",\"حضوری ماهانه\"]" },
            new() { Id = 7, ContractTemplateId = templateId, Order = 7, FieldKey = "startDate", Label = "تاریخ شروع همکاری", FieldType = ContractFieldType.Date, IsRequired = true, DefaultValueFromProfile = "CaregiverProfile.EmploymentStartDate" },
            new() { Id = 8, ContractTemplateId = templateId, Order = 8, FieldKey = "endDate", Label = "تاریخ پایان همکاری (اختیاری)", FieldType = ContractFieldType.Date, IsRequired = false },
            new() { Id = 9, ContractTemplateId = templateId, Order = 9, FieldKey = "monthlySalary", Label = "حقوق ماهانه (تومان)", FieldType = ContractFieldType.Number, IsRequired = false },
            new() { Id = 10, ContractTemplateId = templateId, Order = 10, FieldKey = "workShift", Label = "شیفت کاری", FieldType = ContractFieldType.Select, IsRequired = false,
                OptionsJson = "[\"صبح\",\"عصر\",\"شب\",\"24 ساعته\",\"طبق برنامه هفتگی\"]" },
            new() { Id = 11, ContractTemplateId = templateId, Order = 11, FieldKey = "elderlyFullName", Label = "نام و نام خانوادگی سالمند تحت پوشش", FieldType = ContractFieldType.Text, IsRequired = false },
            new() { Id = 12, ContractTemplateId = templateId, Order = 12, FieldKey = "serviceCity", Label = "شهر محل خدمت", FieldType = ContractFieldType.Text, IsRequired = false },
            new() { Id = 13, ContractTemplateId = templateId, Order = 13, FieldKey = "emergencyContact", Label = "شماره تماس اضطراری", FieldType = ContractFieldType.Text, IsRequired = false, DefaultValueFromProfile = "CaregiverProfile.EmergencyPhone" },
            new() { Id = 14, ContractTemplateId = templateId, Order = 14, FieldKey = "bankAccountOwner", Label = "نام صاحب حساب", FieldType = ContractFieldType.Text, IsRequired = false, DefaultValueFromProfile = "User.FirstName+LastName" },
        };

        builder.Entity<ContractField>().HasData(fields);

        ConfigureAdsModule(builder);
        ConfigureSeoModule(builder);
    }

    /// <summary>پیکربندی ماژول سئو: ریدایرکت‌های داخلی سایت.</summary>
    private static void ConfigureSeoModule(ModelBuilder builder)
    {
        builder.Entity<SeoRedirect>().ToTable("SeoRedirects");

        builder.Entity<SeoRedirect>()
            .HasIndex(r => r.FromPath)
            .IsUnique();

        builder.Entity<SeoRedirect>()
            .Property(r => r.FromPath)
            .HasMaxLength(1000);

        builder.Entity<SeoRedirect>()
            .Property(r => r.ToPath)
            .HasMaxLength(1000);

        builder.Entity<SeoRedirect>()
            .Property(r => r.Notes)
            .HasMaxLength(500);
    }

    private static void ConfigureAdsModule(ModelBuilder builder)
    {
        builder.Entity<AdCategory>().ToTable("AdCategories");
        builder.Entity<AdCategoryCity>().ToTable("AdCategoryCities");
        builder.Entity<AdListing>().ToTable("AdListings");
        builder.Entity<AdEmploymentDetail>().ToTable("AdEmploymentDetails");
        builder.Entity<AdCareRecipientDetail>().ToTable("AdCareRecipientDetails");
        builder.Entity<AdServiceDetail>().ToTable("AdServiceDetails");
        builder.Entity<AdEquipmentDetail>().ToTable("AdEquipmentDetails");
        builder.Entity<AdCooperationDetail>().ToTable("AdCooperationDetails");
        builder.Entity<AdDuty>().ToTable("AdDuties");
        builder.Entity<AdImage>().ToTable("AdImages");
        builder.Entity<AdStatusHistory>().ToTable("AdStatusHistories");
        builder.Entity<AdContactRequest>().ToTable("AdContactRequests");
        builder.Entity<AdPublication>().ToTable("AdPublications");
        builder.Entity<AdBaleSettings>().ToTable("AdBaleSettings");
        builder.Entity<AdBaleTemplate>().ToTable("AdBaleTemplates");

        // ===== AdCategory =====
        // یکتایی اسلاگ «در هر سطح» (نه سراسری): اسلاگ در ریشه و میان زیرمجموعه‌های یک والد یکتاست.
        // PostgreSQL در ایندکس یکتای مرکب، NULL را متمایز می‌شمارد؛ پس برای ریشه‌ها از ایندکس شرطی استفاده می‌شود.
        builder.Entity<AdCategory>()
            .HasIndex(c => c.Slug)
            .IsUnique()
            .HasFilter("\"ParentId\" IS NULL");

        builder.Entity<AdCategory>()
            .HasIndex(c => new { c.ParentId, c.Slug })
            .IsUnique()
            .HasFilter("\"ParentId\" IS NOT NULL");

        builder.Entity<AdCategory>()
            .Property(c => c.Title)
            .HasMaxLength(200);

        builder.Entity<AdCategory>()
            .Property(c => c.Slug)
            .HasMaxLength(200);

        builder.Entity<AdCategory>()
            .Property(c => c.IconName)
            .HasMaxLength(100);

        builder.Entity<AdCategory>()
            .Property(c => c.MetaTitle)
            .HasMaxLength(200);

        builder.Entity<AdCategory>()
            .Property(c => c.MetaDescription)
            .HasMaxLength(500);

        builder.Entity<AdCategory>()
            .Property(c => c.H1)
            .HasMaxLength(300);

        builder.Entity<AdCategory>()
            .Property(c => c.NameEn)
            .HasMaxLength(200);

        builder.Entity<AdCategory>()
            .Property(c => c.CoverImageUrl)
            .HasMaxLength(1000);

        builder.Entity<AdCategory>()
            .Property(c => c.CoverImageAlt)
            .HasMaxLength(300);

        builder.Entity<AdCategory>()
            .Property(c => c.CanonicalUrl)
            .HasMaxLength(1000);

        builder.Entity<AdCategory>()
            .Property(c => c.PrimaryKeyword)
            .HasMaxLength(200);

        builder.Entity<AdCategory>()
            .Property(c => c.SchemaType)
            .HasMaxLength(100);

        builder.Entity<AdCategory>()
            .Property(c => c.ReviewerName)
            .HasMaxLength(200);

        builder.Entity<AdCategory>()
            .Property(c => c.FaqSectionTitle)
            .HasMaxLength(300);

        builder.Entity<AdCategory>()
            .Property(c => c.OgTitle)
            .HasMaxLength(200);

        builder.Entity<AdCategory>()
            .Property(c => c.OgDescription)
            .HasMaxLength(500);

        builder.Entity<AdCategory>()
            .Property(c => c.OgImageUrl)
            .HasMaxLength(1000);

        builder.Entity<AdCategory>()
            .Property(c => c.ColorHex)
            .HasMaxLength(9);

        builder.Entity<AdCategory>()
            .Property(c => c.PageTemplate)
            .HasMaxLength(50);

        // فیلدهای HTML محتوا بدون محدودیت طول (نوع text) نگه‌داری می‌شوند.

        builder.Entity<AdCategory>()
            .HasOne(c => c.Parent)
            .WithMany(c => c.Children)
            .HasForeignKey(c => c.ParentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<AdCategory>()
            .HasIndex(c => new { c.ParentId, c.DisplayOrder });

        builder.Entity<AdCategory>()
            .HasIndex(c => c.IsPrimary);

        // ===== AdCategoryCity (ارتباط دسته آگهی با شهر) =====
        builder.Entity<AdCategoryCity>()
            .HasOne(cc => cc.AdCategory)
            .WithMany(c => c.Cities)
            .HasForeignKey(cc => cc.AdCategoryId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdCategoryCity>()
            .HasOne(cc => cc.City)
            .WithMany()
            .HasForeignKey(cc => cc.CityId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdCategoryCity>()
            .HasIndex(cc => new { cc.AdCategoryId, cc.CityId })
            .IsUnique();

        // ===== AdListing =====
        builder.Entity<AdListing>()
            .HasIndex(l => l.Code)
            .IsUnique();

        builder.Entity<AdListing>()
            .HasIndex(l => l.Slug)
            .IsUnique();

        builder.Entity<AdListing>()
            .Property(l => l.Code)
            .HasMaxLength(20);

        builder.Entity<AdListing>()
            .Property(l => l.Slug)
            .HasMaxLength(250);

        builder.Entity<AdListing>()
            .Property(l => l.Title)
            .HasMaxLength(300);

        builder.Entity<AdListing>()
            .Property(l => l.Summary)
            .HasMaxLength(1000);

        builder.Entity<AdListing>()
            .Property(l => l.Province)
            .HasMaxLength(100);

        builder.Entity<AdListing>()
            .Property(l => l.Region)
            .HasMaxLength(150);

        builder.Entity<AdListing>()
            .Property(l => l.Neighborhood)
            .HasMaxLength(150);

        builder.Entity<AdListing>()
            .Property(l => l.AdvertiserName)
            .HasMaxLength(200);

        builder.Entity<AdListing>()
            .Property(l => l.PublicPhone)
            .HasMaxLength(20);

        builder.Entity<AdListing>()
            .Property(l => l.BaleUsername)
            .HasMaxLength(100);

        builder.Entity<AdListing>()
            .Property(l => l.InternalContactName)
            .HasMaxLength(200);

        builder.Entity<AdListing>()
            .Property(l => l.InternalPhone)
            .HasMaxLength(20);

        builder.Entity<AdListing>()
            .Property(l => l.InternalFollowUpName)
            .HasMaxLength(200);

        builder.Entity<AdListing>()
            .Property(l => l.InternalExtension)
            .HasMaxLength(50);

        builder.Entity<AdListing>()
            .HasOne(l => l.Category)
            .WithMany(c => c.Listings)
            .HasForeignKey(l => l.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<AdListing>()
            .HasOne(l => l.SubCategory)
            .WithMany()
            .HasForeignKey(l => l.SubCategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<AdListing>()
            .HasOne(l => l.ServiceDefinition)
            .WithMany()
            .HasForeignKey(l => l.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdListing>()
            .HasOne(l => l.City)
            .WithMany()
            .HasForeignKey(l => l.CityId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdListing>()
            .HasOne(l => l.CreatedByUser)
            .WithMany()
            .HasForeignKey(l => l.CreatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdListing>()
            .HasOne(l => l.UpdatedByUser)
            .WithMany()
            .HasForeignKey(l => l.UpdatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdListing>()
            .HasIndex(l => new { l.Status, l.ExpiresAt });

        builder.Entity<AdListing>()
            .HasIndex(l => new { l.Type, l.Status });

        builder.Entity<AdListing>()
            .HasIndex(l => new { l.CategoryId, l.Status });

        builder.Entity<AdListing>()
            .HasIndex(l => l.CityId);

        builder.Entity<AdListing>()
            .HasIndex(l => l.IsDeleted);

        builder.Entity<AdListing>()
            .HasIndex(l => l.PublishedAt);

        builder.Entity<AdListing>()
            .HasIndex(l => l.IsFeatured);

        // ===== 1:1 Detail tables =====
        builder.Entity<AdEmploymentDetail>()
            .HasOne(d => d.AdListing)
            .WithOne(l => l.EmploymentDetail)
            .HasForeignKey<AdEmploymentDetail>(d => d.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdEmploymentDetail>()
            .Property(d => d.MinSalary)
            .HasPrecision(18, 2);

        builder.Entity<AdEmploymentDetail>()
            .Property(d => d.MaxSalary)
            .HasPrecision(18, 2);

        builder.Entity<AdCareRecipientDetail>()
            .HasOne(d => d.AdListing)
            .WithOne(l => l.CareRecipientDetail)
            .HasForeignKey<AdCareRecipientDetail>(d => d.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdServiceDetail>()
            .HasOne(d => d.AdListing)
            .WithOne(l => l.ServiceDetail)
            .HasForeignKey<AdServiceDetail>(d => d.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdEquipmentDetail>()
            .HasOne(d => d.AdListing)
            .WithOne(l => l.EquipmentDetail)
            .HasForeignKey<AdEquipmentDetail>(d => d.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdEquipmentDetail>()
            .Property(d => d.Price)
            .HasPrecision(18, 2);

        builder.Entity<AdCooperationDetail>()
            .HasOne(d => d.AdListing)
            .WithOne(l => l.CooperationDetail)
            .HasForeignKey<AdCooperationDetail>(d => d.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        // ===== Child collections =====
        builder.Entity<AdDuty>()
            .HasOne(d => d.AdListing)
            .WithMany(l => l.Duties)
            .HasForeignKey(d => d.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdDuty>()
            .HasIndex(d => new { d.AdListingId, d.DutyType });

        builder.Entity<AdImage>()
            .HasOne(i => i.AdListing)
            .WithMany(l => l.Images)
            .HasForeignKey(i => i.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdImage>()
            .HasIndex(i => new { i.AdListingId, i.DisplayOrder });

        builder.Entity<AdStatusHistory>()
            .HasOne(h => h.AdListing)
            .WithMany(l => l.StatusHistory)
            .HasForeignKey(h => h.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdStatusHistory>()
            .HasOne(h => h.ActorUser)
            .WithMany()
            .HasForeignKey(h => h.ActorUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdStatusHistory>()
            .HasIndex(h => new { h.AdListingId, h.ChangedAt });

        builder.Entity<AdContactRequest>()
            .HasOne(r => r.AdListing)
            .WithMany(l => l.ContactRequests)
            .HasForeignKey(r => r.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdContactRequest>()
            .HasOne(r => r.AssignedToUser)
            .WithMany()
            .HasForeignKey(r => r.AssignedToUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdContactRequest>()
            .Property(r => r.FullName)
            .HasMaxLength(200);

        builder.Entity<AdContactRequest>()
            .Property(r => r.PhoneNumber)
            .HasMaxLength(20);

        builder.Entity<AdContactRequest>()
            .Property(r => r.Message)
            .HasMaxLength(2000);

        builder.Entity<AdContactRequest>()
            .HasIndex(r => new { r.AdListingId, r.Status });

        builder.Entity<AdContactRequest>()
            .HasIndex(r => r.CreatedAt);

        // ===== AdPublication (Outbox) =====
        builder.Entity<AdPublication>()
            .HasOne(p => p.AdListing)
            .WithMany(l => l.Publications)
            .HasForeignKey(p => p.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdPublication>()
            .HasOne(p => p.CreatedByUser)
            .WithMany()
            .HasForeignKey(p => p.CreatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdPublication>()
            .HasIndex(p => p.IdempotencyKey)
            .IsUnique();

        builder.Entity<AdPublication>()
            .Property(p => p.IdempotencyKey)
            .HasMaxLength(200);

        builder.Entity<AdPublication>()
            .Property(p => p.TargetChatId)
            .HasMaxLength(200);

        builder.Entity<AdPublication>()
            .Property(p => p.ExternalMessageId)
            .HasMaxLength(200);

        builder.Entity<AdPublication>()
            .HasIndex(p => new { p.Status, p.ScheduledAtUtc });

        // ===== AdBaleSettings =====
        builder.Entity<AdBaleSettings>()
            .Property(s => s.BotToken)
            .HasMaxLength(500);

        builder.Entity<AdBaleSettings>()
            .Property(s => s.ChannelId)
            .HasMaxLength(200);

        builder.Entity<AdBaleSettings>()
            .Property(s => s.GroupId)
            .HasMaxLength(200);

        builder.Entity<AdBaleSettings>()
            .Property(s => s.Signature)
            .HasMaxLength(500);

        builder.Entity<AdBaleSettings>()
            .Property(s => s.PublicSiteBaseUrl)
            .HasMaxLength(500);

        // ===== AdBaleTemplate =====
        builder.Entity<AdBaleTemplate>()
            .HasOne(t => t.Category)
            .WithMany()
            .HasForeignKey(t => t.CategoryId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdBaleTemplate>()
            .Property(t => t.Title)
            .HasMaxLength(200);

        builder.Entity<AdBaleTemplate>()
            .HasIndex(t => new { t.AdType, t.IsDefault });

        // ===== Ad Marketplace (درخواست و گفت‌وگوی داخلی آگهی) =====
        builder.Entity<AdMarketplaceRequest>().ToTable("AdMarketplaceRequests");
        builder.Entity<AdMarketplaceTimelineEvent>().ToTable("AdMarketplaceTimelineEvents");
        builder.Entity<AdMarketplaceAdminNote>().ToTable("AdMarketplaceAdminNotes");
        builder.Entity<AdMarketplaceConversation>().ToTable("AdMarketplaceConversations");
        builder.Entity<AdMarketplaceConversationParticipant>().ToTable("AdMarketplaceConversationParticipants");
        builder.Entity<AdMarketplaceMessage>().ToTable("AdMarketplaceMessages");
        builder.Entity<AdMarketplaceMessageAttachment>().ToTable("AdMarketplaceMessageAttachments");
        builder.Entity<AdMarketplaceReport>().ToTable("AdMarketplaceReports");
        builder.Entity<AdMarketplaceListingSetting>().ToTable("AdMarketplaceListingSettings");
        builder.Entity<AdMarketplaceChatSettings>().ToTable("AdMarketplaceChatSettings");

        builder.Entity<AdMarketplaceRequest>()
            .Property(r => r.RequestType)
            .HasConversion<string>();

        builder.Entity<AdMarketplaceRequest>()
            .Property(r => r.Status)
            .HasConversion<string>();

        builder.Entity<AdMarketplaceRequest>()
            .Property(r => r.Code)
            .HasMaxLength(30);

        builder.Entity<AdMarketplaceRequest>()
            .Property(r => r.Subject)
            .HasMaxLength(300);

        builder.Entity<AdMarketplaceRequest>()
            .Property(r => r.Message)
            .HasMaxLength(4000);

        builder.Entity<AdMarketplaceRequest>()
            .Property(r => r.ContactPhone)
            .HasMaxLength(20);

        builder.Entity<AdMarketplaceRequest>()
            .HasIndex(r => r.Code)
            .IsUnique();

        builder.Entity<AdMarketplaceRequest>()
            .HasOne(r => r.AdListing)
            .WithMany()
            .HasForeignKey(r => r.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdMarketplaceRequest>()
            .HasOne(r => r.SenderUser)
            .WithMany()
            .HasForeignKey(r => r.SenderUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<AdMarketplaceRequest>()
            .HasOne(r => r.AssignedResponderUser)
            .WithMany()
            .HasForeignKey(r => r.AssignedResponderUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdMarketplaceRequest>()
            .HasIndex(r => new { r.AdListingId, r.Status });

        builder.Entity<AdMarketplaceRequest>()
            .HasIndex(r => r.SenderUserId);

        builder.Entity<AdMarketplaceRequest>()
            .HasIndex(r => new { r.AssignedResponderUserId, r.Status });

        builder.Entity<AdMarketplaceRequest>()
            .HasIndex(r => r.CreatedAt);

        builder.Entity<AdMarketplaceTimelineEvent>()
            .Property(e => e.EventType)
            .HasConversion<string>();

        builder.Entity<AdMarketplaceTimelineEvent>()
            .Property(e => e.Title)
            .HasMaxLength(200);

        builder.Entity<AdMarketplaceTimelineEvent>()
            .HasOne(e => e.Request)
            .WithMany(r => r.TimelineEvents)
            .HasForeignKey(e => e.RequestId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdMarketplaceTimelineEvent>()
            .HasOne(e => e.ActorUser)
            .WithMany()
            .HasForeignKey(e => e.ActorUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdMarketplaceAdminNote>()
            .Property(n => n.Note)
            .HasMaxLength(4000);

        builder.Entity<AdMarketplaceAdminNote>()
            .HasOne(n => n.Request)
            .WithMany(r => r.AdminNotes)
            .HasForeignKey(n => n.RequestId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdMarketplaceAdminNote>()
            .HasOne(n => n.AuthorUser)
            .WithMany()
            .HasForeignKey(n => n.AuthorUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<AdMarketplaceConversation>()
            .Property(c => c.Status)
            .HasConversion<string>();

        builder.Entity<AdMarketplaceConversation>()
            .HasOne(c => c.Request)
            .WithMany(r => r.Conversations)
            .HasForeignKey(c => c.RequestId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdMarketplaceConversation>()
            .HasIndex(c => c.RequestId);

        builder.Entity<AdMarketplaceConversationParticipant>()
            .HasOne(p => p.Conversation)
            .WithMany(c => c.Participants)
            .HasForeignKey(p => p.ConversationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdMarketplaceConversationParticipant>()
            .HasOne(p => p.User)
            .WithMany()
            .HasForeignKey(p => p.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<AdMarketplaceConversationParticipant>()
            .HasIndex(p => new { p.ConversationId, p.UserId })
            .IsUnique();

        builder.Entity<AdMarketplaceConversationParticipant>()
            .HasIndex(p => p.UserId);

        builder.Entity<AdMarketplaceMessage>()
            .Property(m => m.MessageType)
            .HasConversion<string>();

        builder.Entity<AdMarketplaceMessage>()
            .Property(m => m.Body)
            .HasMaxLength(4000);

        builder.Entity<AdMarketplaceMessage>()
            .HasOne(m => m.Conversation)
            .WithMany(c => c.Messages)
            .HasForeignKey(m => m.ConversationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdMarketplaceMessage>()
            .HasOne(m => m.SenderUser)
            .WithMany()
            .HasForeignKey(m => m.SenderUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdMarketplaceMessage>()
            .HasIndex(m => new { m.ConversationId, m.SentAt });

        builder.Entity<AdMarketplaceMessageAttachment>()
            .HasOne(a => a.Message)
            .WithMany(m => m.Attachments)
            .HasForeignKey(a => a.MessageId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdMarketplaceReport>()
            .Property(r => r.Status)
            .HasConversion<string>();

        builder.Entity<AdMarketplaceReport>()
            .Property(r => r.Reason)
            .HasMaxLength(200);

        builder.Entity<AdMarketplaceReport>()
            .Property(r => r.Description)
            .HasMaxLength(2000);

        builder.Entity<AdMarketplaceReport>()
            .HasOne(r => r.Conversation)
            .WithMany(c => c.Reports)
            .HasForeignKey(r => r.ConversationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdMarketplaceReport>()
            .HasOne(r => r.ReporterUser)
            .WithMany()
            .HasForeignKey(r => r.ReporterUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<AdMarketplaceReport>()
            .HasOne(r => r.ReviewedByUser)
            .WithMany()
            .HasForeignKey(r => r.ReviewedByUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdMarketplaceReport>()
            .HasIndex(r => r.Status);

        builder.Entity<AdMarketplaceListingSetting>()
            .HasKey(s => s.AdListingId);

        builder.Entity<AdMarketplaceListingSetting>()
            .Property(s => s.AutoReplyMessage)
            .HasMaxLength(1000);

        builder.Entity<AdMarketplaceListingSetting>()
            .HasOne(s => s.AdListing)
            .WithMany()
            .HasForeignKey(s => s.AdListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<AdMarketplaceListingSetting>()
            .HasOne(s => s.ResponderUser)
            .WithMany()
            .HasForeignKey(s => s.ResponderUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<AdMarketplaceChatSettings>()
            .Property(s => s.MaxMessageLength)
            .HasDefaultValue(2000);

        builder.Entity<AdMarketplaceChatSettings>()
            .Property(s => s.SmsNotificationsEnabled)
            .HasDefaultValue(false);

        builder.Entity<AdMarketplaceChatSettings>()
            .Property(s => s.ChatEnabled)
            .HasDefaultValue(true);

        builder.Entity<AdMarketplaceChatSettings>()
            .Property(s => s.AllowAttachments)
            .HasDefaultValue(true);
    }

    private const string DefaultContractText = @"
<h2 class=""contract-title"">قرارداد الکترونیکی ارائه خدمات مراقبت از سالمند</h2>
<p class=""contract-meta""><strong>شماره قرارداد:</strong> {{contractNumber}} &nbsp;|&nbsp; <strong>نسخه قرارداد:</strong> {{templateVersion}} &nbsp;|&nbsp; <strong>تاریخ انعقاد:</strong> {{signDate}}</p>

<h3 class=""contract-clause-title"">ماده ۱ – طرفین قرارداد</h3>
<p>این قرارداد در تاریخ {{startDate}} بین دو طرف زیر منعقد گردیده است:</p>
<p><strong>۱-۱ کارفرما (طرف اول):</strong> سازمان یا مجموعه ارائه‌دهنده خدمات در منزل سالمندیار، که در ادامه با عنوان «کارفرما» نامیده خواهد شد.</p>
<p><strong>۱-۲ پرستار / مراقب سالمند (طرف دوم):</strong> آقای/خانم <strong>{{fullName}}</strong> دارای کد ملی <strong>{{nationalCode}}</strong> و شماره تماس <strong>{{phoneNumber}}</strong> که در ادامه با عنوان «مراقب» نامیده خواهد شد و ساکن {{address}} می‌باشد.</p>

<h3 class=""contract-clause-title"">ماده ۲ – موضوع قرارداد</h3>
<p>طرف اول به موجب این قرارداد، انجام خدمات مراقبت و نگهداری از سالمند «{{elderlyFullName}}» در شهر «{{serviceCity}}» را به طرف دوم محول می‌نماید و طرف دوم نیز تعهد می‌نماید مطابق با مهارت‌ها و مدارک ارائه شده از سوی خود، به نحو احسن خدمات مقرر در این قرارداد را از تاریخ {{startDate}} ارائه نماید. نوع همکاری طرفین به شکل <strong>{{cooperationType}}</strong> و در شیفت کاری «{{workShift}}» می‌باشد.</p>

<h3 class=""contract-clause-title"">ماده ۳ – مدت قرارداد</h3>
<p>۳-۱ مدت این قرارداد از تاریخ {{startDate}} شروع شده و در تاریخ {{endDate}} به پایان می‌رسد؛ در صورتی که تاریخ پایان قرارداد ذکر نشده باشد، مدت قرارداد نامحدود در نظر گرفته شده و هر یک از طرفین می‌توانند با رعایت ماده ۱۳ قرارداد، آن را فسخ نمایند.</p>
<p>۳-۲ تمدید قرارداد به صورت ضمنی در صورتی که هیچ‌یک از طرفین تا ۱۵ روز قبل از تاریخ پایان، إلغای قرارداد را کتباً به طرف دیگر اعلام ننماید، به مدت مشابه تمدید خواهد شد.</p>

<h3 class=""contract-clause-title"">ماده ۴ – ساعات کاری و تعطیلات</h3>
<p>۴-۱ ساعت کاری روزانه مراقب طبق شیفت «{{workShift}}» و بر اساس برنامه ارائه شده از سوی کارفرما به طول انجامید خواهد شد.</p>
<p>۴-۲ مراقب دارای یک روز مرخصی هفتگی در طول هفته خواهد بود و تعیین روز مرخصی با تنبیع به نیاز سالمند و هماهنگی با کارفرما انجام خواهد شد.</p>
<p>۴-۳ ساعات اضافه و کار در روزهای تعطیل رسمی طبق قانون کار مصوب جمهوری اسلامی ایران محاسبه و تسویه خواهد شد.</p>

<h3 class=""contract-clause-title"">ماده ۵ – مبلغ و نحوه پرداخت حق‌الزحمه</h3>
<p>۵-۱ حق‌الزحمه ماهانه طرف دوم به مبلغ <strong>{{monthlySalary}}</strong> تومان به توافق طرفین می‌رسد و کارفرما متعهد می‌گردد مبلغ مقرر را حداکثر تا پایان روز پنجم هر ماه شمسی به شماره شبا «{{iban}}» به نام «{{bankAccountOwner}}» واریز نماید.</p>
<p>۵-۲ در صورت همکاری شیفتی یا ساعت‌ای، مبلغ مورد توافق طبق شیفت‌ها و در پایان هر هفته با طرف دوم تسویه خواهد شد.</p>
<p>۵-۳ حق مسکن، حق خواروبار، سهم بیمه، و مزایای جانبی طبق ضمائم قرارداد و قوانین کشور الزامی خواهد بود.</p>

<h3 class=""contract-clause-title"">ماده ۶ – وظایف و تعهدات مراقب سالمند</h3>
<p>مراقب متعهد است طی مدت اعتبار قرارداد:</p>
<p>۶-۱ به نحوه‌ای صادقانه و مطابق با قوانین اخلاقی حرفه‌ای و استانداردهای روز جهانی مراقبت از سالمند، کلیه امور مراقبتی سالمند را از خوراک، دارو، بهداشت شخصی، پیاده‌روی، پزشکی و تماس‌های پزشکی، همراهی در مراجعه و… به نحو احسن انجام دهد.</p>
<p>۶-۲ ساعات حضور خود را مطابق برنامه‌ریزی اعلامی رعایت کرده و در موارد غیبت یا تأخیر، حداقل ۲۴ ساعت زودتر آن را به کارفرما و جانشین تعیین‌شده اطلاع دهد.</p>
<p>۶-۳ در تمامی ساعات کاری از وسایل ارتباطی (تلفن همراه) فقط برای موارد ضروری مرتبط با وظیفه استفاده نموده و موبایل را در زمان‌های استراحت استفاده کند.</p>
<p>۶-۴ هرگونه مشکل جسمی، روانی یا رفتاری سالمند را بلافاصله به خانواده و در موارد حاد به مرکز درمانی و اورژانس اطلاع دهد.</p>
<p>۶-۵ هیچگونه مواد مخدر، نوشیدنی الکلی، دخانیات را در محوطه خانه مصرف ننماید و از افرادی که تأییدیه کارفرما را ندارند در محیط حضور ندهد.</p>
<p>۶-۶ اموال سالمند و خانواده را به دقت حفظ نماید و از ورود به قسمت‌های خصوصی خانه که مرتبط با وظیفه خود نمی‌باشد، خودداری نماید.</p>
<p>۶-۷ از ارائه هرگونه توصیه دارویی، تشخیص پزشکی و یا اقدام درمانی فراتر از توان و مدرک رسمی خود، خودداری نماید.</p>

<h3 class=""contract-clause-title"">ماده ۷ – وظایف و تعهدات کارفرما</h3>
<p>کارفرما متعهد است:</p>
<p>۷-۱ مبلغ قراردادی را در زمان مقرر و به‌موقع به حساب مراقب واریز نماید.</p>
<p>۷-۲ محیط کار سالم، امن و بهداشتی را برای مراقب فراهم نماید و در صورت اقامت در محل، تسهیلات مورد نیاز شامل اتاق مناسب و غذا را تأمین کند.</p>
<p>۷-۳ وسایل و ملزومات مراقبت شامل پوشاک یکبارمصرف، دستکش، ماسک، ملزومات بهداشت فردی سالمند و داروهای روزانه را به‌موقع تأمین نماید.</p>
<p>۷-۴ در مواقع اضطراری و بحرانی شامل تشدید بیماری، تصادف و… همکاری لازم با مراقب را نموده و شماره تماس‌های اضطراری و نزدیکان سالمند را در دسترس همیشه قرار دهد.</p>
<p>۷-۵ حقوق کارگری، بیمه خدمات درمانی، بیمه اجتماعی و سایر مزایای قانونی طبق قوانین مصوب کشور برای مراقب را رعایت نماید.</p>

<h3 class=""contract-clause-title"">ماده ۸ – تعهد محرمانگی اطلاعات</h3>
<p>مراقب با قبول این قرارداد متعهد می‌گردد کلیه اطلاعات فردی، پزشکی، مالی و خانوادگی سالمند و خانواده که در حین انجام وظیفه به دست می‌آورد را کاملاً محرمانه تلقی کند و بدون تأیید کتبی کارفرما در اختیار هیچ شخص ثالثی قرار ندهد. این تعهد پس از پایان قرارداد نیز دارای اعتبار کامل خواهد بود.</p>

<h3 class=""contract-clause-title"">ماده ۹ – بیمه و مسئولیت‌ها</h3>
<p>۹-۱ در صورت بروز هرگونه حادثه یا آسیب جسمی یا مالی برای سالمند ناشی از قصور و غفلت اثبات‌شده مراقب، مراقب مسئول جبران خسارت می‌باشد.</p>
<p>۹-۲ کارفرما می‌تواند به اختیار خود بیمه مسئولیت مدنی حرفه‌ای برای مراقب تهیه نماید و در صورت بروز هرگونه خسارت، شرکت بیمه واسطه خواهد بود.</p>

<h3 class=""contract-clause-title"">ماده ۱۰ – شرایط اضطراری و تماس‌های فوری</h3>
<p>۱۰-۱ شماره تماس اضطراری مراقب: «{{emergencyContact}}» و سایر شماره‌های نزدیکان در پرونده سالمند ثبت خواهد شد.</p>
<p>۱۰-۲ در موارد سکته، ایست قلبی، سقوط از پله، خونریزی شدید و… مراقب موظف است بلافاصله با شماره ۱۱۵ تماس گرفته و در همان زمان خانواده سالمند را در جریان قرار دهد و اقدامات احیای اولیه را طبق استاندارد انجام دهد.</p>

<h3 class=""contract-clause-title"">ماده ۱۱ – عدم واگذاری خدمات</h3>
<p>مراقب متعهد است که خدمات موضوع این قرارداد را به شخص ثالثی واگذار نکند و در موارد غیبت یا بیماری فرد جانشین تأییدشده از سوی کارفرما را معرفی نماید. واگذاری غیرمجاز خدمات موجب فسخ فوری قرارداد از سوی کارفرما خواهد بود.</p>

<h3 class=""contract-clause-title"">ماده ۱۲ – حل اختلاف‌ها</h3>
<p>۱۲-۱ هرگونه اختلاف و یا مغایرت در مورد تفسیر مواد قرارداد، در مرحله اول با توافق و مذاکره دو طرف حل خواهد شد.</p>
<p>۱۲-۲ در صورت عدم توافق، موضوع به داور دبیرخانه داوران صلح قضائیه شهرستان ارجاع داده خواهد شد و در صورت ناموفق بودن، مراجع قضایی صلاحیت‌دار صالح رسیدگی خواهند بود.</p>

<h3 class=""contract-clause-title"">ماده ۱۳ – شرایط فسخ قرارداد</h3>
<p>۱۳-۱ هر یک از طرفین می‌توانند با ارسال پیامک رسمی یا ایمیل تاییدشده، حداقل ۱۵ روز قبل از تاریخ مطلوب، فسخ قرارداد را اعلام نمایند.</p>
<p>۱۳-۲ در موارد نقض فاحش تعهدات شامل نقض مواد ۶، ۸، ۱۱ قرارداد، کارفرما حق فسخ فوری قرارداد را بدون پرداخت خسارت خواهد داشت.</p>
<p>۱۳-۳ در صورت فسخ قرارداد از سوی کارفرما بدون دلیل مشروع، حقوق یک ماه کامل به عنوان خسارت تاخیر به مراقب پرداخت می‌شود.</p>

<h3 class=""contract-clause-title"">ماده ۱۴ – توافق و ضمائم</h3>
<p>۱۴-۱ کلیه ضمائم قرارداد اعم از برنامه‌ریزی روزانه، فهرست داروها، مشخصات کامل سالمند، لیست تماس‌ها و … جزء لاینفک این قرارداد محسوب می‌گردند.</p>
<p>۱۴-۲ هرگونه تغییر و اصلاح در مواد قرارداد تنها به صورت کتبی و با امضای الکترونیکی یا کتبی طرفین معتبر خواهد بود.</p>
<p>۱۴-۳ طرفین اعلام می‌دارند که صلاحیت کامل جهت انعقاد این قرارداد را دارند و کلیه موارد فوق را مطالعه نموده و مورد تأیید قرار داده‌اند.</p>

<h3 class=""contract-clause-title"">ماده ۱۵ – امضا</h3>
<p>با توجه به اینکه طرفین کلیه مواد ۱ تا ۱۴ را مطالعه و تأیید نموده‌اند، لذا این قرارداد با حفظ تمام مصادیق در نسخه الکترونیکی در پرونده طرفین و سامانه سالمندیار ذخیره شده و دارای اعتبار قانونی برابر با نسخه کتبی می‌باشد.</p>
<div class=""contract-signatures"">
    <div class=""sig-block"">
        <p><strong>امضای الکترونیکی کارفرما:</strong></p>
        <p>در صورت امضای الکترونیکی در آینده در این قسمت ثبت خواهد شد.</p>
        <p>تاریخ: {{employerSignDate}}</p>
    </div>
    <div class=""sig-block"">
        <p><strong>امضای الکترونیکی مراقب:</strong> {{fullName}}</p>
        <p>کد ملی: {{nationalCode}}</p>
        <p>شماره تماس: {{phoneNumber}}</p>
        <p>تاریخ امضا: {{signDate}}</p>
        <p>شناسه تراکنش: {{transactionId}}</p>
        <p>امضای دیجیتال (هش): {{contentHash}}</p>
    </div>
</div>
";
}
