using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Entities.MultiTenancy;

namespace Salmandyar.Infrastructure.Persistence;

/// <summary>
/// پیکربندی EF Core برای موجودیت‌های یار بازار (Marketplace).
/// همهٔ Indexها، Foreign Keyها، محدودیت‌های Unique و رفتارهای Cascade در اینجا تعریف می‌شوند.
/// این ماژول کاملاً مستقل از ماژول آگهی (Ads) و منطق موجود بیمار/پرستار/سازمان است.
/// </summary>
internal static class MarketplaceModelConfiguration
{
    public static void Configure(ModelBuilder builder)
    {
        // ---------- MarketplaceCategory ----------
        var category = builder.Entity<MarketplaceCategory>();
        category.ToTable("MarketplaceCategories");
        category.HasIndex(x => x.Slug).IsUnique();
        category.HasIndex(x => x.ParentId);
        category.HasIndex(x => x.IsActive);
        category.Property(x => x.Title).HasMaxLength(256).IsRequired();
        category.Property(x => x.Slug).HasMaxLength(160).IsRequired();
        category.Property(x => x.IconName).HasMaxLength(64);
        category.Property(x => x.MetaTitle).HasMaxLength(256);
        category.Property(x => x.MetaDescription).HasMaxLength(512);
        category.HasOne(x => x.Parent)
            .WithMany(x => x.Children)
            .HasForeignKey(x => x.ParentId)
            .OnDelete(DeleteBehavior.Restrict);
        category.HasOne(x => x.ServiceDefinition)
            .WithMany()
            .HasForeignKey(x => x.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.SetNull);

        // ---------- MarketplaceProviderProfile ----------
        var provider = builder.Entity<MarketplaceProviderProfile>();
        provider.ToTable("MarketplaceProviderProfiles");
        provider.HasIndex(x => x.Slug).IsUnique().HasFilter("\"Slug\" IS NOT NULL");
        provider.HasIndex(x => x.UserId);
        provider.HasIndex(x => x.OrganizationId);
        provider.HasIndex(x => x.Status);
        provider.HasIndex(x => new { x.City, x.Status });
        provider.Property(x => x.UserId).HasMaxLength(450);
        provider.Property(x => x.DisplayName).HasMaxLength(256).IsRequired();
        provider.Property(x => x.Slug).HasMaxLength(160);
        provider.Property(x => x.Bio).HasMaxLength(2000);
        provider.Property(x => x.Province).HasMaxLength(128);
        provider.Property(x => x.City).HasMaxLength(128);
        provider.Property(x => x.ContactPhone).HasMaxLength(32);
        provider.Property(x => x.AvatarUrl).HasMaxLength(512);
        provider.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.SetNull);
        provider.HasOne(x => x.Organization)
            .WithMany()
            .HasForeignKey(x => x.OrganizationId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- ProviderVerification ----------
        var verification = builder.Entity<ProviderVerification>();
        verification.ToTable("ProviderVerifications");
        verification.HasIndex(x => new { x.ProviderProfileId, x.Level }).IsUnique();
        verification.HasIndex(x => x.Status);
        verification.Property(x => x.ReviewedByUserId).HasMaxLength(450);
        verification.HasOne(x => x.ProviderProfile)
            .WithMany(x => x.Verifications)
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- ProviderVerificationDocument ----------
        var verificationDoc = builder.Entity<ProviderVerificationDocument>();
        verificationDoc.ToTable("ProviderVerificationDocuments");
        verificationDoc.HasIndex(x => x.ProviderVerificationId);
        verificationDoc.Property(x => x.DocumentType).HasMaxLength(128).IsRequired();
        verificationDoc.Property(x => x.FileName).HasMaxLength(512).IsRequired();
        verificationDoc.Property(x => x.StoragePath).HasMaxLength(1024).IsRequired();
        verificationDoc.Property(x => x.ContentType).HasMaxLength(128);
        verificationDoc.Property(x => x.UploadedByUserId).HasMaxLength(450);
        verificationDoc.HasOne(x => x.ProviderVerification)
            .WithMany(x => x.Documents)
            .HasForeignKey(x => x.ProviderVerificationId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- ServiceListing ----------
        var listing = builder.Entity<ServiceListing>();
        listing.ToTable("ServiceListings");
        listing.HasIndex(x => x.Code).IsUnique();
        listing.HasIndex(x => x.Slug).IsUnique();
        listing.HasIndex(x => x.ProviderProfileId);
        listing.HasIndex(x => x.CategoryId);
        listing.HasIndex(x => x.Status);
        listing.HasIndex(x => new { x.Status, x.CategoryId });
        listing.HasIndex(x => new { x.Status, x.IsDeleted });
        listing.Property(x => x.Code).HasMaxLength(64).IsRequired();
        listing.Property(x => x.Slug).HasMaxLength(200).IsRequired();
        listing.Property(x => x.Title).HasMaxLength(256).IsRequired();
        listing.Property(x => x.Summary).HasMaxLength(512);
        listing.Property(x => x.PriceUnit).HasMaxLength(64);
        listing.Property(x => x.BaseAmount).HasPrecision(18, 2);
        listing.Property(x => x.OvertimeRate).HasPrecision(18, 2);
        listing.Property(x => x.TravelFee).HasPrecision(18, 2);
        listing.Property(x => x.HolidayFee).HasPrecision(18, 2);
        listing.Property(x => x.ReviewedByUserId).HasMaxLength(450);
        listing.HasOne(x => x.ProviderProfile)
            .WithMany(x => x.Listings)
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Cascade);
        listing.HasOne(x => x.Category)
            .WithMany(x => x.Listings)
            .HasForeignKey(x => x.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);
        listing.HasOne(x => x.ServiceDefinition)
            .WithMany()
            .HasForeignKey(x => x.ServiceDefinitionId)
            .OnDelete(DeleteBehavior.SetNull);

        // ---------- ServiceListingDocument ----------
        var listingDoc = builder.Entity<ServiceListingDocument>();
        listingDoc.ToTable("ServiceListingDocuments");
        listingDoc.HasIndex(x => x.ServiceListingId);
        listingDoc.Property(x => x.DocumentType).HasMaxLength(128).IsRequired();
        listingDoc.Property(x => x.FileName).HasMaxLength(512).IsRequired();
        listingDoc.Property(x => x.StoragePath).HasMaxLength(1024).IsRequired();
        listingDoc.Property(x => x.ContentType).HasMaxLength(128);
        listingDoc.HasOne(x => x.ServiceListing)
            .WithMany(x => x.Documents)
            .HasForeignKey(x => x.ServiceListingId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- MarketplaceServiceRequest ----------
        var request = builder.Entity<MarketplaceServiceRequest>();
        request.ToTable("MarketplaceServiceRequests");
        request.HasIndex(x => x.Code).IsUnique();
        request.HasIndex(x => x.ServiceSeekerUserId);
        request.HasIndex(x => x.CategoryId);
        request.HasIndex(x => x.Status);
        request.HasIndex(x => new { x.Status, x.City });
        request.HasIndex(x => x.CareRecipientId);
        request.Property(x => x.Code).HasMaxLength(64).IsRequired();
        request.Property(x => x.ServiceSeekerUserId).HasMaxLength(450).IsRequired();
        request.Property(x => x.Title).HasMaxLength(256).IsRequired();
        request.Property(x => x.Province).HasMaxLength(128);
        request.Property(x => x.City).HasMaxLength(128);
        request.Property(x => x.Area).HasMaxLength(256);
        request.Property(x => x.Address).HasMaxLength(1024);
        request.Property(x => x.Frequency).HasMaxLength(128);
        request.Property(x => x.BudgetAmount).HasPrecision(18, 2);
        request.Property(x => x.ReviewedByUserId).HasMaxLength(450);
        request.HasOne(x => x.ServiceSeekerUser)
            .WithMany()
            .HasForeignKey(x => x.ServiceSeekerUserId)
            .OnDelete(DeleteBehavior.Restrict);
        request.HasOne(x => x.CareRecipient)
            .WithMany()
            .HasForeignKey(x => x.CareRecipientId)
            .OnDelete(DeleteBehavior.SetNull);
        request.HasOne(x => x.Category)
            .WithMany()
            .HasForeignKey(x => x.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);
        request.HasOne(x => x.ServiceListing)
            .WithMany()
            .HasForeignKey(x => x.ServiceListingId)
            .OnDelete(DeleteBehavior.SetNull);

        // ---------- ServiceRequestAttachment ----------
        var attachment = builder.Entity<ServiceRequestAttachment>();
        attachment.ToTable("ServiceRequestAttachments");
        attachment.HasIndex(x => x.ServiceRequestId);
        attachment.Property(x => x.FileName).HasMaxLength(512).IsRequired();
        attachment.Property(x => x.StoragePath).HasMaxLength(1024).IsRequired();
        attachment.Property(x => x.ContentType).HasMaxLength(128);
        attachment.HasOne(x => x.ServiceRequest)
            .WithMany(x => x.Attachments)
            .HasForeignKey(x => x.ServiceRequestId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- MarketplaceStatusHistory ----------
        var history = builder.Entity<MarketplaceStatusHistory>();
        history.ToTable("MarketplaceStatusHistories");
        history.HasIndex(x => new { x.EntityType, x.EntityId });
        history.HasIndex(x => x.CreatedAt);
        history.Property(x => x.EntityType).HasMaxLength(64).IsRequired();
        history.Property(x => x.FromStatus).HasMaxLength(64);
        history.Property(x => x.ToStatus).HasMaxLength(64).IsRequired();
        history.Property(x => x.ActorUserId).HasMaxLength(450);
        history.Property(x => x.Reason).HasMaxLength(1024);

        // ---------- ServiceProposal ----------
        var proposal = builder.Entity<ServiceProposal>();
        proposal.ToTable("MarketplaceProposals");
        proposal.HasIndex(x => x.Code).IsUnique();
        proposal.HasIndex(x => x.ServiceRequestId);
        proposal.HasIndex(x => x.ProviderProfileId);
        proposal.HasIndex(x => x.Status);
        proposal.Property(x => x.Code).HasMaxLength(64).IsRequired();
        proposal.Property(x => x.ProviderUserId).HasMaxLength(450);
        proposal.Property(x => x.Currency).HasMaxLength(16).IsRequired();
        proposal.Property(x => x.Amount).HasPrecision(18, 2);
        proposal.Property(x => x.AdditionalFees).HasPrecision(18, 2);
        proposal.Property(x => x.Terms).HasMaxLength(2000);
        proposal.Property(x => x.Description).HasMaxLength(2000);
        proposal.Property(x => x.RejectionReason).HasMaxLength(1024);
        proposal.HasOne(x => x.ServiceRequest)
            .WithMany()
            .HasForeignKey(x => x.ServiceRequestId)
            .OnDelete(DeleteBehavior.Cascade);
        proposal.HasOne(x => x.ServiceListing)
            .WithMany()
            .HasForeignKey(x => x.ServiceListingId)
            .OnDelete(DeleteBehavior.SetNull);
        proposal.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- ServiceBooking ----------
        var booking = builder.Entity<ServiceBooking>();
        booking.ToTable("MarketplaceBookings");
        booking.HasIndex(x => x.Code).IsUnique();
        booking.HasIndex(x => x.ServiceRequestId);
        booking.HasIndex(x => x.ProviderProfileId);
        booking.HasIndex(x => x.ServiceSeekerUserId);
        booking.HasIndex(x => x.Status);
        booking.HasIndex(x => new { x.Status, x.ScheduledStartAt });
        booking.Property(x => x.Code).HasMaxLength(64).IsRequired();
        booking.Property(x => x.ProviderUserId).HasMaxLength(450);
        booking.Property(x => x.ServiceSeekerUserId).HasMaxLength(450).IsRequired();
        booking.Property(x => x.AssignedNurseUserId).HasMaxLength(450);
        booking.Property(x => x.CancelledByUserId).HasMaxLength(450);
        booking.Property(x => x.Title).HasMaxLength(256).IsRequired();
        booking.Property(x => x.Province).HasMaxLength(128);
        booking.Property(x => x.City).HasMaxLength(128);
        booking.Property(x => x.Address).HasMaxLength(1024);
        booking.Property(x => x.Currency).HasMaxLength(16).IsRequired();
        booking.Property(x => x.AgreedAmount).HasPrecision(18, 2);
        booking.Property(x => x.AgreementTerms).HasMaxLength(4000);
        booking.Property(x => x.CancellationNote).HasMaxLength(1024);
        booking.HasOne(x => x.ServiceRequest)
            .WithMany()
            .HasForeignKey(x => x.ServiceRequestId)
            .OnDelete(DeleteBehavior.Cascade);
        booking.HasOne(x => x.AcceptedProposal)
            .WithMany()
            .HasForeignKey(x => x.AcceptedProposalId)
            .OnDelete(DeleteBehavior.SetNull);
        booking.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Cascade);
        booking.HasOne(x => x.CareRecipient)
            .WithMany()
            .HasForeignKey(x => x.CareRecipientId)
            .OnDelete(DeleteBehavior.SetNull);
        booking.HasOne(x => x.ServiceSeekerUser)
            .WithMany()
            .HasForeignKey(x => x.ServiceSeekerUserId)
            .OnDelete(DeleteBehavior.Restrict);

        // ---------- ProviderAvailability ----------
        var availability = builder.Entity<ProviderAvailability>();
        availability.ToTable("MarketplaceProviderAvailabilities");
        availability.HasIndex(x => x.ProviderProfileId);
        availability.HasIndex(x => new { x.ProviderProfileId, x.WeekDay });
        availability.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- ProviderTimeOff ----------
        var timeOff = builder.Entity<ProviderTimeOff>();
        timeOff.ToTable("MarketplaceProviderTimeOffs");
        timeOff.HasIndex(x => x.ProviderProfileId);
        timeOff.HasIndex(x => new { x.ProviderProfileId, x.StartAt });
        timeOff.Property(x => x.Reason).HasMaxLength(512);
        timeOff.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- ServiceExecutionReport ----------
        var execution = builder.Entity<ServiceExecutionReport>();
        execution.ToTable("MarketplaceExecutionReports");
        execution.HasIndex(x => x.BookingId);
        execution.HasIndex(x => x.Status);
        execution.Property(x => x.Summary).HasMaxLength(2000);
        execution.Property(x => x.Issues).HasMaxLength(2000);
        execution.Property(x => x.ReportContent).HasMaxLength(8000);
        execution.Property(x => x.SubmittedByUserId).HasMaxLength(450);
        execution.Property(x => x.SupervisorUserId).HasMaxLength(450);
        execution.HasOne(x => x.Booking)
            .WithMany()
            .HasForeignKey(x => x.BookingId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- ServiceReview ----------
        var review = builder.Entity<ServiceReview>();
        review.ToTable("MarketplaceServiceReviews");
        review.HasIndex(x => x.BookingId).IsUnique();
        review.HasIndex(x => x.ProviderProfileId);
        review.HasIndex(x => x.Status);
        review.Property(x => x.ReviewerUserId).HasMaxLength(450).IsRequired();
        review.Property(x => x.ReviewerName).HasMaxLength(256);
        review.Property(x => x.Comment).HasMaxLength(2000);
        review.Property(x => x.ProviderReply).HasMaxLength(2000);
        review.Property(x => x.ModerationNote).HasMaxLength(1024);
        review.HasOne(x => x.Booking)
            .WithMany()
            .HasForeignKey(x => x.BookingId)
            .OnDelete(DeleteBehavior.Cascade);
        review.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- MarketplaceComplaint ----------
        var complaint = builder.Entity<MarketplaceComplaint>();
        complaint.ToTable("MarketplaceComplaints");
        complaint.HasIndex(x => x.Code).IsUnique();
        complaint.HasIndex(x => x.ComplainantUserId);
        complaint.HasIndex(x => x.Status);
        complaint.HasIndex(x => x.BookingId);
        complaint.Property(x => x.Code).HasMaxLength(64).IsRequired();
        complaint.Property(x => x.ComplainantUserId).HasMaxLength(450).IsRequired();
        complaint.Property(x => x.ComplainantName).HasMaxLength(256);
        complaint.Property(x => x.Title).HasMaxLength(256).IsRequired();
        complaint.Property(x => x.Description).HasMaxLength(4000);
        complaint.Property(x => x.ProviderResponse).HasMaxLength(4000);
        complaint.Property(x => x.ResolutionNote).HasMaxLength(4000);
        complaint.Property(x => x.ResolvedByUserId).HasMaxLength(450);
        complaint.HasOne(x => x.Booking)
            .WithMany()
            .HasForeignKey(x => x.BookingId)
            .OnDelete(DeleteBehavior.SetNull);
        complaint.HasOne(x => x.AgainstProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.AgainstProviderProfileId)
            .OnDelete(DeleteBehavior.SetNull);

        // ---------- MarketplaceSupportTicket ----------
        var ticket = builder.Entity<MarketplaceSupportTicket>();
        ticket.ToTable("MarketplaceSupportTickets");
        ticket.HasIndex(x => x.Code).IsUnique();
        ticket.HasIndex(x => x.CreatedByUserId);
        ticket.HasIndex(x => x.Status);
        ticket.HasIndex(x => x.Priority);
        ticket.Property(x => x.Code).HasMaxLength(64).IsRequired();
        ticket.Property(x => x.CreatedByUserId).HasMaxLength(450).IsRequired();
        ticket.Property(x => x.CreatedByName).HasMaxLength(256);
        ticket.Property(x => x.Subject).HasMaxLength(512).IsRequired();
        ticket.Property(x => x.AssignedToUserId).HasMaxLength(450);
        ticket.Property(x => x.ResolutionNote).HasMaxLength(4000);

        // ---------- MarketplaceSupportMessage ----------
        var message = builder.Entity<MarketplaceSupportMessage>();
        message.ToTable("MarketplaceSupportMessages");
        message.HasIndex(x => x.TicketId);
        message.Property(x => x.AuthorUserId).HasMaxLength(450).IsRequired();
        message.Property(x => x.AuthorName).HasMaxLength(256);
        message.Property(x => x.Body).HasMaxLength(8000).IsRequired();
        message.HasOne(x => x.Ticket)
            .WithMany(x => x.Messages)
            .HasForeignKey(x => x.TicketId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- ProviderReplacementRequest ----------
        var replacement = builder.Entity<ProviderReplacementRequest>();
        replacement.ToTable("MarketplaceReplacementRequests");
        replacement.HasIndex(x => x.BookingId);
        replacement.HasIndex(x => x.Status);
        replacement.Property(x => x.RequestedByUserId).HasMaxLength(450).IsRequired();
        replacement.Property(x => x.Reason).HasMaxLength(1024);
        replacement.Property(x => x.DecisionNote).HasMaxLength(1024);
        replacement.Property(x => x.DecidedByUserId).HasMaxLength(450);
        replacement.HasOne(x => x.Booking)
            .WithMany()
            .HasForeignKey(x => x.BookingId)
            .OnDelete(DeleteBehavior.Cascade);
        replacement.HasOne(x => x.ProposedProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProposedProviderProfileId)
            .OnDelete(DeleteBehavior.SetNull);

        // ==================== Business & Monetization (فاز ۴) ====================

        // ---------- MarketplaceCommissionRule ----------
        var commissionRule = builder.Entity<MarketplaceCommissionRule>();
        commissionRule.ToTable("MarketplaceCommissionRules");
        commissionRule.HasIndex(x => x.Scope);
        commissionRule.HasIndex(x => new { x.IsActive, x.Scope });
        commissionRule.Property(x => x.Title).HasMaxLength(256).IsRequired();
        commissionRule.Property(x => x.CommissionPercent).HasPrecision(18, 2);
        commissionRule.Property(x => x.FixedAmount).HasPrecision(18, 2);
        commissionRule.Property(x => x.Notes).HasMaxLength(1024);
        commissionRule.HasOne(x => x.Category)
            .WithMany()
            .HasForeignKey(x => x.CategoryId)
            .OnDelete(DeleteBehavior.Cascade);
        commissionRule.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        // ---------- MarketplacePayment ----------
        var payment = builder.Entity<MarketplacePayment>();
        payment.ToTable("MarketplacePayments");
        payment.HasIndex(x => x.Code).IsUnique();
        payment.HasIndex(x => x.BookingId);
        payment.HasIndex(x => x.ProviderProfileId);
        payment.HasIndex(x => x.PayerUserId);
        payment.HasIndex(x => x.Status);
        payment.HasIndex(x => x.IdempotencyKey).HasFilter("\"IdempotencyKey\" IS NOT NULL");
        payment.Property(x => x.Code).HasMaxLength(64).IsRequired();
        payment.Property(x => x.PayerUserId).HasMaxLength(450).IsRequired();
        payment.Property(x => x.Currency).HasMaxLength(16).IsRequired();
        payment.Property(x => x.Amount).HasPrecision(18, 2);
        payment.Property(x => x.CommissionAmount).HasPrecision(18, 2);
        payment.Property(x => x.NetProviderAmount).HasPrecision(18, 2);
        payment.Property(x => x.RefundedAmount).HasPrecision(18, 2);
        payment.Property(x => x.Reference).HasMaxLength(256);
        payment.Property(x => x.IdempotencyKey).HasMaxLength(128);
        payment.Property(x => x.RecordedByUserId).HasMaxLength(450);
        payment.HasOne(x => x.Booking)
            .WithMany()
            .HasForeignKey(x => x.BookingId)
            .OnDelete(DeleteBehavior.Cascade);
        payment.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Restrict);
        payment.HasOne(x => x.PayerUser)
            .WithMany()
            .HasForeignKey(x => x.PayerUserId)
            .OnDelete(DeleteBehavior.Restrict);

        // ---------- MarketplaceSettlementLedgerEntry ----------
        var ledger = builder.Entity<MarketplaceSettlementLedgerEntry>();
        ledger.ToTable("MarketplaceSettlementLedgerEntries");
        ledger.HasIndex(x => x.ProviderProfileId);
        ledger.HasIndex(x => x.PaymentId).IsUnique();
        ledger.HasIndex(x => x.SettlementId);
        ledger.HasIndex(x => new { x.ProviderProfileId, x.IsSettled });
        ledger.Property(x => x.NetAmount).HasPrecision(18, 2);
        ledger.Property(x => x.Currency).HasMaxLength(16).IsRequired();
        ledger.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Restrict);
        ledger.HasOne(x => x.Payment)
            .WithOne(x => x.SettlementLedger)
            .HasForeignKey<MarketplaceSettlementLedgerEntry>(x => x.PaymentId)
            .OnDelete(DeleteBehavior.Cascade);
        ledger.HasOne(x => x.Settlement)
            .WithMany(x => x.LedgerEntries)
            .HasForeignKey(x => x.SettlementId)
            .OnDelete(DeleteBehavior.SetNull);

        // ---------- MarketplaceProviderSettlement ----------
        var settlement = builder.Entity<MarketplaceProviderSettlement>();
        settlement.ToTable("MarketplaceProviderSettlements");
        settlement.HasIndex(x => x.Code).IsUnique();
        settlement.HasIndex(x => x.ProviderProfileId);
        settlement.HasIndex(x => x.Status);
        settlement.Property(x => x.Code).HasMaxLength(64).IsRequired();
        settlement.Property(x => x.Amount).HasPrecision(18, 2);
        settlement.Property(x => x.Currency).HasMaxLength(16).IsRequired();
        settlement.Property(x => x.Reference).HasMaxLength(256);
        settlement.Property(x => x.Note).HasMaxLength(1024);
        settlement.Property(x => x.RequestedByUserId).HasMaxLength(450);
        settlement.Property(x => x.ProcessedByUserId).HasMaxLength(450);
        settlement.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Restrict);

        // ---------- MarketplaceProviderPlan ----------
        var providerPlan = builder.Entity<MarketplaceProviderPlan>();
        providerPlan.ToTable("MarketplaceProviderPlans");
        providerPlan.HasIndex(x => x.Code).IsUnique();
        providerPlan.HasIndex(x => x.IsActive);
        providerPlan.Property(x => x.Name).HasMaxLength(256).IsRequired();
        providerPlan.Property(x => x.Code).HasMaxLength(64).IsRequired();
        providerPlan.Property(x => x.Description).HasMaxLength(1024);
        providerPlan.Property(x => x.Price).HasPrecision(18, 2);
        providerPlan.Property(x => x.CommissionDiscountPercent).HasPrecision(18, 2);
        providerPlan.Property(x => x.FeatureHighlights).HasMaxLength(2000);

        // ---------- MarketplaceProviderSubscription ----------
        var providerSub = builder.Entity<MarketplaceProviderSubscription>();
        providerSub.ToTable("MarketplaceProviderSubscriptions");
        providerSub.HasIndex(x => x.ProviderProfileId);
        providerSub.HasIndex(x => x.PlanId);
        providerSub.HasIndex(x => x.Status);
        providerSub.Property(x => x.DiscountPercent).HasPrecision(18, 2);
        providerSub.Property(x => x.PriceOverride).HasPrecision(18, 2);
        providerSub.Property(x => x.CancellationReason).HasMaxLength(1024);
        providerSub.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Cascade);
        providerSub.HasOne(x => x.Plan)
            .WithMany(x => x.Subscriptions)
            .HasForeignKey(x => x.PlanId)
            .OnDelete(DeleteBehavior.Restrict);

        // ---------- MarketplaceContract ----------
        var contract = builder.Entity<MarketplaceContract>();
        contract.ToTable("MarketplaceContracts");
        contract.HasIndex(x => x.Code).IsUnique();
        contract.HasIndex(x => x.BookingId).IsUnique();
        contract.HasIndex(x => x.ProviderProfileId);
        contract.HasIndex(x => x.Status);
        contract.Property(x => x.Code).HasMaxLength(64).IsRequired();
        contract.Property(x => x.SeekerUserId).HasMaxLength(450).IsRequired();
        contract.Property(x => x.Title).HasMaxLength(256).IsRequired();
        contract.Property(x => x.Terms).HasMaxLength(8000);
        contract.Property(x => x.Amount).HasPrecision(18, 2);
        contract.Property(x => x.Currency).HasMaxLength(16).IsRequired();
        contract.Property(x => x.SeekerSignatureName).HasMaxLength(256);
        contract.Property(x => x.ProviderSignatureName).HasMaxLength(256);
        contract.Property(x => x.CancelReason).HasMaxLength(1024);
        contract.Property(x => x.CreatedByUserId).HasMaxLength(450);
        contract.HasOne(x => x.Booking)
            .WithMany()
            .HasForeignKey(x => x.BookingId)
            .OnDelete(DeleteBehavior.Cascade);
        contract.HasOne(x => x.ProviderProfile)
            .WithMany()
            .HasForeignKey(x => x.ProviderProfileId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
