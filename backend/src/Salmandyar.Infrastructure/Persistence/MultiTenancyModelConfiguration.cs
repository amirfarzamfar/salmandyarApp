using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.MultiTenancy;

namespace Salmandyar.Infrastructure.Persistence;

/// <summary>
/// پیکربندی EF Core برای موجودیت‌های چندسازمانی (Multi-Tenancy / SaaS).
/// تمام Indexها، Foreign Keyها، محدودیت‌های Unique و رفتارهای Cascade در اینجا تعریف می‌شوند.
/// </summary>
internal static class MultiTenancyModelConfiguration
{
    public static void Configure(ModelBuilder builder)
    {
        // ---------- Organization ----------
        var org = builder.Entity<Organization>();
        org.ToTable("Organizations");
        org.HasIndex(x => x.Slug).IsUnique();
        org.HasIndex(x => x.Status);
        org.HasIndex(x => x.Type);
        org.HasIndex(x => x.OwnerUserId);
        org.HasIndex(x => new { x.City, x.Status });
        org.Property(x => x.Name).HasMaxLength(256).IsRequired();
        org.Property(x => x.Slug).HasMaxLength(128).IsRequired();
        org.HasOne(x => x.OwnerUser).WithMany().HasForeignKey(x => x.OwnerUserId).OnDelete(DeleteBehavior.Restrict);
        org.HasOne(x => x.Settings).WithOne(x => x.Organization).HasForeignKey<OrganizationSettings>(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
        org.HasOne(x => x.Branding).WithOne(x => x.Organization).HasForeignKey<OrganizationBranding>(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);

        // ---------- OrganizationSettings ----------
        var settings = builder.Entity<OrganizationSettings>();
        settings.ToTable("OrganizationSettings");
        settings.HasKey(x => x.OrganizationId);
        settings.Property(x => x.DefaultCulture).HasMaxLength(16);

        // ---------- OrganizationBranding ----------
        var branding = builder.Entity<OrganizationBranding>();
        branding.ToTable("OrganizationBrandings");
        branding.HasKey(x => x.OrganizationId);
        branding.Property(x => x.PrimaryColor).HasMaxLength(32);
        branding.Property(x => x.SecondaryColor).HasMaxLength(32);
        branding.Property(x => x.AccentColor).HasMaxLength(32);

        // ---------- OrganizationRole ----------
        var role = builder.Entity<OrganizationRole>();
        role.ToTable("OrganizationRoles");
        role.HasIndex(x => new { x.OrganizationId, x.NormalizedName }).IsUnique();
        role.Property(x => x.Name).HasMaxLength(128).IsRequired();
        role.Property(x => x.NormalizedName).HasMaxLength(128).IsRequired();
        role.HasOne(x => x.Organization).WithMany(x => x.Roles).HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);

        // ---------- OrganizationRolePermission ----------
        var rolePerm = builder.Entity<OrganizationRolePermission>();
        rolePerm.ToTable("OrganizationRolePermissions");
        rolePerm.HasIndex(x => new { x.OrganizationRoleId, x.PermissionKey }).IsUnique();
        rolePerm.Property(x => x.PermissionKey).HasMaxLength(256).IsRequired();
        rolePerm.HasOne(x => x.OrganizationRole).WithMany(x => x.Permissions).HasForeignKey(x => x.OrganizationRoleId).OnDelete(DeleteBehavior.Cascade);

        // ---------- OrganizationMember ----------
        var member = builder.Entity<OrganizationMember>();
        member.ToTable("OrganizationMembers");
        member.HasIndex(x => new { x.OrganizationId, x.UserId }).IsUnique();
        member.HasIndex(x => x.UserId);
        member.Property(x => x.UserId).HasMaxLength(450).IsRequired();
        member.Property(x => x.JobTitle).HasMaxLength(256);
        member.HasOne(x => x.Organization).WithMany(x => x.Members).HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
        member.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        member.HasOne(x => x.OrganizationRole).WithMany(x => x.Members).HasForeignKey(x => x.OrganizationRoleId).OnDelete(DeleteBehavior.SetNull);

        // ---------- OrganizationInvitation ----------
        var invite = builder.Entity<OrganizationInvitation>();
        invite.ToTable("OrganizationInvitations");
        invite.HasIndex(x => x.Token).IsUnique();
        invite.HasIndex(x => new { x.OrganizationId, x.Status });
        invite.Property(x => x.Identifier).HasMaxLength(256).IsRequired();
        invite.Property(x => x.Token).HasMaxLength(128).IsRequired();
        invite.HasOne(x => x.Organization).WithMany(x => x.Invitations).HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
        invite.HasOne(x => x.OrganizationRole).WithMany().HasForeignKey(x => x.OrganizationRoleId).OnDelete(DeleteBehavior.SetNull);

        // ---------- OrganizationSidebarOverride ----------
        var sidebarOverride = builder.Entity<OrganizationSidebarOverride>();
        sidebarOverride.ToTable("OrganizationSidebarOverrides");
        sidebarOverride.HasIndex(x => new { x.OrganizationId, x.ItemKey }).IsUnique();
        sidebarOverride.Property(x => x.ItemKey).HasMaxLength(128).IsRequired();
        sidebarOverride.Property(x => x.UpdatedByUserId).HasMaxLength(450);
        sidebarOverride.HasOne(x => x.Organization).WithMany(x => x.SidebarOverrides).HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);

        // ---------- SubscriptionPlan ----------
        var plan = builder.Entity<SubscriptionPlan>();
        plan.ToTable("SubscriptionPlans");
        plan.HasIndex(x => x.Code).IsUnique();
        plan.Property(x => x.Name).HasMaxLength(256).IsRequired();
        plan.Property(x => x.Code).HasMaxLength(64).IsRequired();
        plan.Property(x => x.Price).HasPrecision(18, 2);

        // ---------- SubscriptionPlanModule ----------
        var planModule = builder.Entity<SubscriptionPlanModule>();
        planModule.ToTable("SubscriptionPlanModules");
        planModule.HasIndex(x => new { x.SubscriptionPlanId, x.ModuleKey }).IsUnique();
        planModule.Property(x => x.ModuleKey).HasMaxLength(128).IsRequired();
        planModule.HasOne(x => x.SubscriptionPlan).WithMany(x => x.Modules).HasForeignKey(x => x.SubscriptionPlanId).OnDelete(DeleteBehavior.Cascade);

        // ---------- OrganizationSubscription ----------
        var subscription = builder.Entity<OrganizationSubscription>();
        subscription.ToTable("OrganizationSubscriptions");
        subscription.HasIndex(x => new { x.OrganizationId, x.Status });
        subscription.HasIndex(x => x.SubscriptionPlanId);
        subscription.Property(x => x.PriceOverride).HasPrecision(18, 2);
        subscription.Property(x => x.DiscountPercent).HasPrecision(5, 2);
        subscription.HasOne(x => x.Organization).WithMany(x => x.Subscriptions).HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
        subscription.HasOne(x => x.SubscriptionPlan).WithMany(x => x.Subscriptions).HasForeignKey(x => x.SubscriptionPlanId).OnDelete(DeleteBehavior.Restrict);

        // ---------- OrganizationSubscriptionRequest ----------
        var request = builder.Entity<OrganizationSubscriptionRequest>();
        request.ToTable("OrganizationSubscriptionRequests");
        request.HasIndex(x => new { x.OrganizationId, x.Status });
        request.HasIndex(x => x.SubscriptionPlanId);
        request.Property(x => x.RequestedByUserId).HasMaxLength(450).IsRequired();
        request.Property(x => x.ReviewedByUserId).HasMaxLength(450);
        request.HasOne(x => x.Organization).WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
        request.HasOne(x => x.SubscriptionPlan).WithMany().HasForeignKey(x => x.SubscriptionPlanId).OnDelete(DeleteBehavior.Restrict);

        // ---------- SubscriptionPayment ----------
        var payment = builder.Entity<SubscriptionPayment>();
        payment.ToTable("SubscriptionPayments");
        payment.HasIndex(x => x.IdempotencyKey).IsUnique();
        payment.HasIndex(x => new { x.OrganizationId, x.Status });
        payment.Property(x => x.Amount).HasPrecision(18, 2);
        payment.Property(x => x.DiscountAmount).HasPrecision(18, 2);
        payment.Property(x => x.NetAmount).HasPrecision(18, 2);
        payment.Property(x => x.Currency).HasMaxLength(8);
        payment.Property(x => x.IdempotencyKey).HasMaxLength(128);
        payment.HasOne(x => x.Organization).WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Restrict);
        payment.HasOne(x => x.OrganizationSubscription).WithMany(x => x.Payments).HasForeignKey(x => x.OrganizationSubscriptionId).OnDelete(DeleteBehavior.SetNull);

        // ---------- OrganizationTransaction ----------
        var txn = builder.Entity<OrganizationTransaction>();
        txn.ToTable("OrganizationTransactions");
        txn.HasIndex(x => x.IdempotencyKey).IsUnique();
        txn.HasIndex(x => new { x.OrganizationId, x.OccurredAt });
        txn.Property(x => x.Amount).HasPrecision(18, 2);
        txn.Property(x => x.Currency).HasMaxLength(8);
        txn.Property(x => x.IdempotencyKey).HasMaxLength(128);
        txn.HasOne(x => x.Organization).WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Restrict);

        // ---------- OrganizationCommission ----------
        var commission = builder.Entity<OrganizationCommission>();
        commission.ToTable("OrganizationCommissions");
        commission.HasIndex(x => new { x.OrganizationId, x.IsActive });
        commission.Property(x => x.Title).HasMaxLength(256);
        commission.Property(x => x.CommissionPercent).HasPrecision(5, 2);
        commission.Property(x => x.AccruedAmount).HasPrecision(18, 2);
        commission.Property(x => x.SettledAmount).HasPrecision(18, 2);
        commission.HasOne(x => x.Organization).WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);

        // ---------- OrganizationUsageRecord ----------
        var usage = builder.Entity<OrganizationUsageRecord>();
        usage.ToTable("OrganizationUsageRecords");
        usage.HasIndex(x => new { x.OrganizationId, x.MetricKey, x.PeriodStart });
        usage.Property(x => x.MetricKey).HasMaxLength(128).IsRequired();
        usage.Property(x => x.Value).HasPrecision(18, 2);
        usage.HasOne(x => x.Organization).WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);

        // ---------- OrganizationStorageUsage ----------
        var storage = builder.Entity<OrganizationStorageUsage>();
        storage.ToTable("OrganizationStorageUsages");
        storage.HasIndex(x => new { x.OrganizationId, x.Category }).IsUnique();
        storage.Property(x => x.Category).HasMaxLength(128).IsRequired();
        storage.HasOne(x => x.Organization).WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);

        // ---------- OrganizationAuditLog ----------
        var audit = builder.Entity<OrganizationAuditLog>();
        audit.ToTable("OrganizationAuditLogs");
        audit.HasKey(x => x.Id);
        audit.HasIndex(x => new { x.OrganizationId, x.OccurredAt });
        audit.HasIndex(x => new { x.UserId, x.OccurredAt });
        audit.Property(x => x.Action).HasMaxLength(128).IsRequired();
        audit.Property(x => x.EntityName).HasMaxLength(128);
        audit.HasOne<Organization>().WithMany().HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.SetNull);

        // ---------- PatientOrganization ----------
        var patientOrg = builder.Entity<PatientOrganization>();
        patientOrg.ToTable("PatientOrganizations");
        patientOrg.HasIndex(x => new { x.OrganizationId, x.CareRecipientId }).IsUnique();
        patientOrg.HasIndex(x => x.CareRecipientId);
        patientOrg.HasIndex(x => new { x.OrganizationId, x.OrganizationPatientCode }).IsUnique().HasFilter("\"OrganizationPatientCode\" IS NOT NULL");
        patientOrg.Property(x => x.OrganizationPatientCode).HasMaxLength(64);
        patientOrg.HasOne(x => x.Organization).WithMany(x => x.PatientLinks).HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
        patientOrg.HasOne(x => x.CareRecipient).WithMany().HasForeignKey(x => x.CareRecipientId).OnDelete(DeleteBehavior.Cascade);

        // ---------- EmployeeOrganization ----------
        var employeeOrg = builder.Entity<EmployeeOrganization>();
        employeeOrg.ToTable("EmployeeOrganizations");
        employeeOrg.HasIndex(x => new { x.OrganizationId, x.UserId }).IsUnique();
        employeeOrg.HasIndex(x => x.UserId);
        employeeOrg.Property(x => x.UserId).HasMaxLength(450).IsRequired();
        employeeOrg.Property(x => x.EmployeeCode).HasMaxLength(64);
        employeeOrg.Property(x => x.JobTitle).HasMaxLength(256);
        employeeOrg.Property(x => x.Department).HasMaxLength(256);
        employeeOrg.HasOne(x => x.Organization).WithMany(x => x.EmployeeLinks).HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
        employeeOrg.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}
