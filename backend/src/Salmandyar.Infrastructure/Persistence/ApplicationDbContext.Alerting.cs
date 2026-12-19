using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Entities.Alerting;

namespace Salmandyar.Infrastructure.Persistence;

/// <summary>
/// پیکربندی موجودیت‌های «مرکز مدیریت هشدار و ارتباطات بیمار».
/// این فایل جدا نگه داشته شده تا از بزرگ‌شدن بیش از حد OnModelCreating جلوگیری شود.
/// </summary>
public partial class ApplicationDbContext
{
    private static void ApplyUtc(Microsoft.EntityFrameworkCore.Metadata.Builders.PropertyBuilder<DateTime> p) =>
        p.HasConversion(v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    private static void ApplyUtc(Microsoft.EntityFrameworkCore.Metadata.Builders.PropertyBuilder<DateTime?> p) =>
        p.HasConversion(
            v => v.HasValue ? v.Value.ToUniversalTime() : (DateTime?)null,
            v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : (DateTime?)null);

    private void ConfigureAlertingModel(ModelBuilder builder)
    {
        // ---------- Alert Rule Template Library ----------
        builder.Entity<AlertRuleTemplate>().ToTable("AlertRuleTemplates");
        builder.Entity<AlertRuleTemplate>().Property(x => x.Code).HasMaxLength(64);
        builder.Entity<AlertRuleTemplate>().Property(x => x.Name).HasMaxLength(200);
        builder.Entity<AlertRuleTemplate>().Property(x => x.DiseaseTag).HasMaxLength(100);
        builder.Entity<AlertRuleTemplate>().Property(x => x.OwnerUserId).HasMaxLength(450);
        builder.Entity<AlertRuleTemplate>().Property(x => x.CreatedByUserId).HasMaxLength(450);
        builder.Entity<AlertRuleTemplate>().Property(x => x.ApprovedByUserId).HasMaxLength(450);
        ApplyUtc(builder.Entity<AlertRuleTemplate>().Property(x => x.CreatedAtUtc));
        ApplyUtc(builder.Entity<AlertRuleTemplate>().Property(x => x.UpdatedAtUtc));
        ApplyUtc(builder.Entity<AlertRuleTemplate>().Property(x => x.ApprovedAtUtc));
        builder.Entity<AlertRuleTemplate>()
            .HasIndex(x => new { x.OrganizationId, x.Code, x.Version });
        builder.Entity<AlertRuleTemplate>()
            .HasIndex(x => x.TemplateGroupKey);

        builder.Entity<AlertRuleTemplateItem>().ToTable("AlertRuleTemplateItems");
        builder.Entity<AlertRuleTemplateItem>().Property(x => x.EventKey).HasMaxLength(100);
        builder.Entity<AlertRuleTemplateItem>().Property(x => x.MeasurementType).HasMaxLength(50);
        builder.Entity<AlertRuleTemplateItem>().Property(x => x.Unit).HasMaxLength(30);
        builder.Entity<AlertRuleTemplateItem>().Property(x => x.AlertInstruction).HasMaxLength(1000);
        ApplyUtc(builder.Entity<AlertRuleTemplateItem>().Property(x => x.CreatedAtUtc));
        builder.Entity<AlertRuleTemplateItem>()
            .HasOne(x => x.Template)
            .WithMany(t => t.Items)
            .HasForeignKey(x => x.TemplateId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<AlertRuleTemplateItem>()
            .HasIndex(x => new { x.TemplateId, x.Metric });

        // ---------- Patient Notification Profile ----------
        builder.Entity<PatientNotificationProfile>().ToTable("PatientNotificationProfiles");
        builder.Entity<PatientNotificationProfile>().Property(x => x.CreatedByUserId).HasMaxLength(450);
        builder.Entity<PatientNotificationProfile>().Property(x => x.UpdatedByUserId).HasMaxLength(450);
        builder.Entity<PatientNotificationProfile>().Property(x => x.Notes).HasMaxLength(1000);
        builder.Entity<PatientNotificationProfile>().Property(x => x.GlobalMedicationNotificationsJson).HasMaxLength(8000);
        builder.Entity<PatientNotificationProfile>().Property(x => x.MedicationBatchingTemplate).HasMaxLength(1000);
        // کلیدهای کلی کانال برای بیماران موجود به‌صورت پیش‌فرض روشن می‌شوند.
        builder.Entity<PatientNotificationProfile>().Property(x => x.InAppEnabled).HasDefaultValue(true);
        builder.Entity<PatientNotificationProfile>().Property(x => x.SmsEnabled).HasDefaultValue(true);
        builder.Entity<PatientNotificationProfile>().Property(x => x.EmailEnabled).HasDefaultValue(true);
        ApplyUtc(builder.Entity<PatientNotificationProfile>().Property(x => x.CreatedAtUtc));
        ApplyUtc(builder.Entity<PatientNotificationProfile>().Property(x => x.UpdatedAtUtc));
        builder.Entity<PatientNotificationProfile>()
            .HasOne(x => x.CareRecipient)
            .WithMany()
            .HasForeignKey(x => x.CareRecipientId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<PatientNotificationProfile>()
            .HasIndex(x => x.CareRecipientId)
            .IsUnique();

        builder.Entity<PatientAlertTemplateAssignment>().ToTable("PatientAlertTemplateAssignments");
        builder.Entity<PatientAlertTemplateAssignment>().Property(x => x.AssignedByUserId).HasMaxLength(450);
        ApplyUtc(builder.Entity<PatientAlertTemplateAssignment>().Property(x => x.CreatedAtUtc));
        builder.Entity<PatientAlertTemplateAssignment>()
            .HasOne(x => x.Profile)
            .WithMany(p => p.TemplateAssignments)
            .HasForeignKey(x => x.ProfileId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<PatientAlertTemplateAssignment>()
            .HasOne(x => x.Template)
            .WithMany()
            .HasForeignKey(x => x.TemplateId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.Entity<PatientAlertTemplateAssignment>()
            .HasIndex(x => new { x.ProfileId, x.TemplateId });

        // ---------- Patient Alert Rules ----------
        builder.Entity<PatientAlertRule>().ToTable("PatientAlertRules");
        builder.Entity<PatientAlertRule>().Property(x => x.Title).HasMaxLength(200);
        builder.Entity<PatientAlertRule>().Property(x => x.EventKey).HasMaxLength(100);
        builder.Entity<PatientAlertRule>().Property(x => x.MeasurementType).HasMaxLength(50);
        builder.Entity<PatientAlertRule>().Property(x => x.Unit).HasMaxLength(30);
        builder.Entity<PatientAlertRule>().Property(x => x.ChannelsCsv).HasMaxLength(100);
        builder.Entity<PatientAlertRule>().Property(x => x.CreatedByUserId).HasMaxLength(450);
        builder.Entity<PatientAlertRule>().Property(x => x.ApprovedByUserId).HasMaxLength(450);
        ApplyUtc(builder.Entity<PatientAlertRule>().Property(x => x.CreatedAtUtc));
        ApplyUtc(builder.Entity<PatientAlertRule>().Property(x => x.UpdatedAtUtc));
        ApplyUtc(builder.Entity<PatientAlertRule>().Property(x => x.ApprovedAtUtc));
        builder.Entity<PatientAlertRule>()
            .HasOne(x => x.Profile)
            .WithMany(p => p.Rules)
            .HasForeignKey(x => x.ProfileId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<PatientAlertRule>()
            .HasOne(x => x.MessageTemplate)
            .WithMany()
            .HasForeignKey(x => x.MessageTemplateId)
            .OnDelete(DeleteBehavior.SetNull);
        builder.Entity<PatientAlertRule>()
            .HasIndex(x => new { x.CareRecipientId, x.IsActive });
        builder.Entity<PatientAlertRule>()
            .HasIndex(x => x.ProfileId);

        // ---------- Recipients ----------
        builder.Entity<PatientAlertRecipient>().ToTable("PatientAlertRecipients");
        builder.Entity<PatientAlertRecipient>().Property(x => x.UserId).HasMaxLength(450);
        builder.Entity<PatientAlertRecipient>().Property(x => x.DisplayName).HasMaxLength(200);
        builder.Entity<PatientAlertRecipient>().Property(x => x.PhoneNumber).HasMaxLength(30);
        builder.Entity<PatientAlertRecipient>().Property(x => x.Email).HasMaxLength(256);
        builder.Entity<PatientAlertRecipient>().Property(x => x.AllowedChannelsCsv).HasMaxLength(100);
        builder.Entity<PatientAlertRecipient>().Property(x => x.AllowedSeveritiesCsv).HasMaxLength(100);
        builder.Entity<PatientAlertRecipient>().Property(x => x.Notes).HasMaxLength(1000);
        ApplyUtc(builder.Entity<PatientAlertRecipient>().Property(x => x.CreatedAtUtc));
        ApplyUtc(builder.Entity<PatientAlertRecipient>().Property(x => x.UpdatedAtUtc));
        builder.Entity<PatientAlertRecipient>()
            .HasOne(x => x.Profile)
            .WithMany(p => p.Recipients)
            .HasForeignKey(x => x.ProfileId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<PatientAlertRecipient>()
            .HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.SetNull);
        builder.Entity<PatientAlertRecipient>()
            .HasIndex(x => x.ProfileId);

        // ---------- Baseline / Critical ranges ----------
        builder.Entity<PatientBaselineRange>().ToTable("PatientBaselineRanges");
        builder.Entity<PatientBaselineRange>().Property(x => x.MeasurementType).HasMaxLength(50);
        builder.Entity<PatientBaselineRange>().Property(x => x.Unit).HasMaxLength(30);
        builder.Entity<PatientBaselineRange>().Property(x => x.ApprovedByUserId).HasMaxLength(450);
        builder.Entity<PatientBaselineRange>().Property(x => x.Notes).HasMaxLength(1000);
        ApplyUtc(builder.Entity<PatientBaselineRange>().Property(x => x.CreatedAtUtc));
        ApplyUtc(builder.Entity<PatientBaselineRange>().Property(x => x.UpdatedAtUtc));
        ApplyUtc(builder.Entity<PatientBaselineRange>().Property(x => x.ApprovedAtUtc));
        builder.Entity<PatientBaselineRange>()
            .HasOne(x => x.Profile)
            .WithMany(p => p.BaselineRanges)
            .HasForeignKey(x => x.ProfileId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<PatientBaselineRange>()
            .HasIndex(x => new { x.ProfileId, x.Metric });

        // ---------- Message template bank ----------
        builder.Entity<NotificationMessageTemplate>().ToTable("NotificationMessageTemplates");
        builder.Entity<NotificationMessageTemplate>().Property(x => x.Code).HasMaxLength(64);
        builder.Entity<NotificationMessageTemplate>().Property(x => x.Name).HasMaxLength(200);
        builder.Entity<NotificationMessageTemplate>().Property(x => x.EventKey).HasMaxLength(100);
        builder.Entity<NotificationMessageTemplate>().Property(x => x.TargetRolesCsv).HasMaxLength(300);
        builder.Entity<NotificationMessageTemplate>().Property(x => x.Title).HasMaxLength(300);
        builder.Entity<NotificationMessageTemplate>().Property(x => x.Body).HasMaxLength(4000);
        builder.Entity<NotificationMessageTemplate>().Property(x => x.CreatedByUserId).HasMaxLength(450);
        builder.Entity<NotificationMessageTemplate>().Property(x => x.ApprovedByUserId).HasMaxLength(450);
        ApplyUtc(builder.Entity<NotificationMessageTemplate>().Property(x => x.CreatedAtUtc));
        ApplyUtc(builder.Entity<NotificationMessageTemplate>().Property(x => x.UpdatedAtUtc));
        ApplyUtc(builder.Entity<NotificationMessageTemplate>().Property(x => x.ApprovedAtUtc));
        builder.Entity<NotificationMessageTemplate>()
            .HasIndex(x => new { x.OrganizationId, x.Code, x.Version });
        builder.Entity<NotificationMessageTemplate>()
            .HasIndex(x => x.EventKey);

        // ---------- Alert events ----------
        builder.Entity<AlertEvent>().ToTable("AlertEvents");
        builder.Entity<AlertEvent>().Property(x => x.EventKey).HasMaxLength(100);
        builder.Entity<AlertEvent>().Property(x => x.Unit).HasMaxLength(30);
        builder.Entity<AlertEvent>().Property(x => x.Title).HasMaxLength(300);
        builder.Entity<AlertEvent>().Property(x => x.Message).HasMaxLength(2000);
        builder.Entity<AlertEvent>().Property(x => x.AcknowledgedByUserId).HasMaxLength(450);
        builder.Entity<AlertEvent>().Property(x => x.ReferenceId).HasMaxLength(100);
        builder.Entity<AlertEvent>().Property(x => x.Link).HasMaxLength(500);
        builder.Entity<AlertEvent>().Property(x => x.IdempotencyKey).HasMaxLength(400);
        ApplyUtc(builder.Entity<AlertEvent>().Property(x => x.TriggeredAtUtc));
        ApplyUtc(builder.Entity<AlertEvent>().Property(x => x.AcknowledgedAtUtc));
        ApplyUtc(builder.Entity<AlertEvent>().Property(x => x.EscalatedAtUtc));
        ApplyUtc(builder.Entity<AlertEvent>().Property(x => x.ResolvedAtUtc));
        ApplyUtc(builder.Entity<AlertEvent>().Property(x => x.CreatedAtUtc));
        builder.Entity<AlertEvent>()
            .HasOne(x => x.CareRecipient)
            .WithMany()
            .HasForeignKey(x => x.CareRecipientId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<AlertEvent>()
            .HasIndex(x => new { x.CareRecipientId, x.Status });
        builder.Entity<AlertEvent>()
            .HasIndex(x => x.IdempotencyKey);
        builder.Entity<AlertEvent>()
            .HasIndex(x => new { x.OrganizationId, x.TriggeredAtUtc });

        builder.Entity<AlertAcknowledgement>().ToTable("AlertAcknowledgements");
        builder.Entity<AlertAcknowledgement>().Property(x => x.UserId).HasMaxLength(450);
        builder.Entity<AlertAcknowledgement>().Property(x => x.UserName).HasMaxLength(200);
        builder.Entity<AlertAcknowledgement>().Property(x => x.Note).HasMaxLength(1000);
        ApplyUtc(builder.Entity<AlertAcknowledgement>().Property(x => x.AcknowledgedAtUtc));
        builder.Entity<AlertAcknowledgement>()
            .HasOne(x => x.AlertEvent)
            .WithMany(e => e.Acknowledgements)
            .HasForeignKey(x => x.AlertEventId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<AlertAcknowledgement>()
            .HasIndex(x => x.AlertEventId);

        // ---------- Outbox deliveries ----------
        builder.Entity<NotificationDelivery>().ToTable("NotificationDeliveries");
        builder.Entity<NotificationDelivery>().Property(x => x.EventKey).HasMaxLength(100);
        builder.Entity<NotificationDelivery>().Property(x => x.Recipient).HasMaxLength(256);
        builder.Entity<NotificationDelivery>().Property(x => x.RecipientName).HasMaxLength(200);
        builder.Entity<NotificationDelivery>().Property(x => x.RecipientUserId).HasMaxLength(450);
        builder.Entity<NotificationDelivery>().Property(x => x.Subject).HasMaxLength(300);
        builder.Entity<NotificationDelivery>().Property(x => x.Message).HasMaxLength(4000);
        builder.Entity<NotificationDelivery>().Property(x => x.Severity).HasMaxLength(30);
        builder.Entity<NotificationDelivery>().Property(x => x.Link).HasMaxLength(500);
        builder.Entity<NotificationDelivery>().Property(x => x.ReferenceId).HasMaxLength(100);
        builder.Entity<NotificationDelivery>().Property(x => x.Provider).HasMaxLength(100);
        builder.Entity<NotificationDelivery>().Property(x => x.ProviderMessageId).HasMaxLength(200);
        builder.Entity<NotificationDelivery>().Property(x => x.ErrorMessage).HasMaxLength(2000);
        builder.Entity<NotificationDelivery>().Property(x => x.IdempotencyKey).HasMaxLength(400);
        ApplyUtc(builder.Entity<NotificationDelivery>().Property(x => x.ScheduledAtUtc));
        ApplyUtc(builder.Entity<NotificationDelivery>().Property(x => x.NextAttemptAtUtc));
        ApplyUtc(builder.Entity<NotificationDelivery>().Property(x => x.SentAtUtc));
        ApplyUtc(builder.Entity<NotificationDelivery>().Property(x => x.DeliveredAtUtc));
        ApplyUtc(builder.Entity<NotificationDelivery>().Property(x => x.FailedAtUtc));
        ApplyUtc(builder.Entity<NotificationDelivery>().Property(x => x.CreatedAtUtc));
        builder.Entity<NotificationDelivery>()
            .HasOne(x => x.AlertEvent)
            .WithMany(e => e.Deliveries)
            .HasForeignKey(x => x.AlertEventId)
            .OnDelete(DeleteBehavior.SetNull);
        builder.Entity<NotificationDelivery>()
            .HasIndex(x => x.IdempotencyKey)
            .IsUnique();
        builder.Entity<NotificationDelivery>()
            .HasIndex(x => new { x.Status, x.NextAttemptAtUtc });
        builder.Entity<NotificationDelivery>()
            .HasIndex(x => x.AlertEventId);

        builder.Entity<NotificationDeliveryAttempt>().ToTable("NotificationDeliveryAttempts");
        builder.Entity<NotificationDeliveryAttempt>().Property(x => x.Provider).HasMaxLength(100);
        builder.Entity<NotificationDeliveryAttempt>().Property(x => x.ProviderMessageId).HasMaxLength(200);
        builder.Entity<NotificationDeliveryAttempt>().Property(x => x.ErrorMessage).HasMaxLength(2000);
        ApplyUtc(builder.Entity<NotificationDeliveryAttempt>().Property(x => x.AttemptedAtUtc));
        builder.Entity<NotificationDeliveryAttempt>()
            .HasOne(x => x.Delivery)
            .WithMany(d => d.Attempts)
            .HasForeignKey(x => x.DeliveryId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<NotificationDeliveryAttempt>()
            .HasIndex(x => x.DeliveryId);

        // ---------- Family messages ----------
        builder.Entity<PatientFamilyMessage>().ToTable("PatientFamilyMessages");
        builder.Entity<PatientFamilyMessage>().Property(x => x.SenderUserId).HasMaxLength(450);
        builder.Entity<PatientFamilyMessage>().Property(x => x.SenderName).HasMaxLength(200);
        builder.Entity<PatientFamilyMessage>().Property(x => x.Subject).HasMaxLength(300);
        builder.Entity<PatientFamilyMessage>().Property(x => x.Body).HasMaxLength(4000);
        builder.Entity<PatientFamilyMessage>().Property(x => x.ErrorMessage).HasMaxLength(2000);
        ApplyUtc(builder.Entity<PatientFamilyMessage>().Property(x => x.ScheduledAtUtc));
        ApplyUtc(builder.Entity<PatientFamilyMessage>().Property(x => x.SentAtUtc));
        ApplyUtc(builder.Entity<PatientFamilyMessage>().Property(x => x.CreatedAtUtc));
        builder.Entity<PatientFamilyMessage>()
            .HasOne(x => x.CareRecipient)
            .WithMany()
            .HasForeignKey(x => x.CareRecipientId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<PatientFamilyMessage>()
            .HasIndex(x => new { x.CareRecipientId, x.CreatedAtUtc });

        builder.Entity<PatientFamilyMessageRecipient>().ToTable("PatientFamilyMessageRecipients");
        builder.Entity<PatientFamilyMessageRecipient>().Property(x => x.UserId).HasMaxLength(450);
        builder.Entity<PatientFamilyMessageRecipient>().Property(x => x.DisplayName).HasMaxLength(200);
        builder.Entity<PatientFamilyMessageRecipient>().Property(x => x.PhoneNumber).HasMaxLength(30);
        builder.Entity<PatientFamilyMessageRecipient>().Property(x => x.Email).HasMaxLength(256);
        builder.Entity<PatientFamilyMessageRecipient>().Property(x => x.ProviderMessageId).HasMaxLength(200);
        builder.Entity<PatientFamilyMessageRecipient>().Property(x => x.ErrorMessage).HasMaxLength(2000);
        builder.Entity<PatientFamilyMessageRecipient>().Property(x => x.IdempotencyKey).HasMaxLength(400);
        ApplyUtc(builder.Entity<PatientFamilyMessageRecipient>().Property(x => x.SentAtUtc));
        builder.Entity<PatientFamilyMessageRecipient>()
            .HasOne(x => x.FamilyMessage)
            .WithMany(m => m.Recipients)
            .HasForeignKey(x => x.FamilyMessageId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Entity<PatientFamilyMessageRecipient>()
            .HasIndex(x => x.FamilyMessageId);
    }
}
