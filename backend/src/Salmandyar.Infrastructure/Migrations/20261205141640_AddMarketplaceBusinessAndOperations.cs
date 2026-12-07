using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMarketplaceBusinessAndOperations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "MarketplaceCommissionRules",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Title = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    Scope = table.Column<int>(type: "integer", nullable: false),
                    CategoryId = table.Column<int>(type: "integer", nullable: true),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: true),
                    CommissionPercent = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    FixedAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Priority = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    StartDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EndDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Notes = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceCommissionRules", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceCommissionRules_MarketplaceCategories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "MarketplaceCategories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MarketplaceCommissionRules_MarketplaceProviderProfiles_Prov~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceProposals",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    ServiceRequestId = table.Column<Guid>(type: "uuid", nullable: false),
                    ServiceListingId = table.Column<Guid>(type: "uuid", nullable: true),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProviderUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    Amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Currency = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    DurationMinutes = table.Column<int>(type: "integer", nullable: true),
                    ProposedStartAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Terms = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    Description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    IncludedServicesJson = table.Column<string>(type: "text", nullable: true),
                    AdditionalFees = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    ExpiresAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    RejectionReason = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    DecidedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceProposals", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceProposals_MarketplaceProviderProfiles_ProviderPr~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MarketplaceProposals_MarketplaceServiceRequests_ServiceRequ~",
                        column: x => x.ServiceRequestId,
                        principalTable: "MarketplaceServiceRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MarketplaceProposals_ServiceListings_ServiceListingId",
                        column: x => x.ServiceListingId,
                        principalTable: "ServiceListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceProviderAvailabilities",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    WeekDay = table.Column<int>(type: "integer", nullable: false),
                    StartTime = table.Column<TimeSpan>(type: "interval", nullable: false),
                    EndTime = table.Column<TimeSpan>(type: "interval", nullable: false),
                    Capacity = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceProviderAvailabilities", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceProviderAvailabilities_MarketplaceProviderProfil~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceProviderPlans",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Description = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    Price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    BillingPeriod = table.Column<int>(type: "integer", nullable: false),
                    CommissionDiscountPercent = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    TrialDays = table.Column<int>(type: "integer", nullable: false),
                    FeatureHighlights = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    IsFeatured = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceProviderPlans", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceProviderSettlements",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    Amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Currency = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    Method = table.Column<int>(type: "integer", nullable: true),
                    Reference = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    Note = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    PeriodStart = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    PeriodEnd = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    RequestedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    ProcessedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    RequestedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ProcessedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceProviderSettlements", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceProviderSettlements_MarketplaceProviderProfiles_~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceProviderTimeOffs",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    StartAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EndAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Reason = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceProviderTimeOffs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceProviderTimeOffs_MarketplaceProviderProfiles_Pro~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceSupportTickets",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    CreatedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: false),
                    CreatedByName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    BookingId = table.Column<Guid>(type: "uuid", nullable: true),
                    ServiceRequestId = table.Column<Guid>(type: "uuid", nullable: true),
                    Category = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    Priority = table.Column<int>(type: "integer", nullable: false),
                    Subject = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    AssignedToUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    ResolutionNote = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    FirstRespondedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ResolvedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ClosedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    SatisfactionRating = table.Column<int>(type: "integer", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceSupportTickets", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceBookings",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    ServiceRequestId = table.Column<Guid>(type: "uuid", nullable: false),
                    AcceptedProposalId = table.Column<Guid>(type: "uuid", nullable: true),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProviderUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    ServiceSeekerUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: false),
                    CareRecipientId = table.Column<int>(type: "integer", nullable: true),
                    CategoryId = table.Column<int>(type: "integer", nullable: false),
                    ServiceListingId = table.Column<Guid>(type: "uuid", nullable: true),
                    Title = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    Province = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    City = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    Address = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    ScheduledStartAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DurationMinutes = table.Column<int>(type: "integer", nullable: true),
                    AgreedAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    Currency = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    CancellationReason = table.Column<int>(type: "integer", nullable: false),
                    CancellationNote = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    CancelledByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    ConfirmedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    StartedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CompletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CancelledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    LinkedCarePlanId = table.Column<int>(type: "integer", nullable: true),
                    AssignedNurseUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    AgreementTerms = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceBookings", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceBookings_AspNetUsers_ServiceSeekerUserId",
                        column: x => x.ServiceSeekerUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_MarketplaceBookings_CareRecipients_CareRecipientId",
                        column: x => x.CareRecipientId,
                        principalTable: "CareRecipients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_MarketplaceBookings_MarketplaceProposals_AcceptedProposalId",
                        column: x => x.AcceptedProposalId,
                        principalTable: "MarketplaceProposals",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_MarketplaceBookings_MarketplaceProviderProfiles_ProviderPro~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MarketplaceBookings_MarketplaceServiceRequests_ServiceReque~",
                        column: x => x.ServiceRequestId,
                        principalTable: "MarketplaceServiceRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceProviderSubscriptions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    PlanId = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    StartDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EndDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    TrialEndDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    GraceEndDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    AutoRenew = table.Column<bool>(type: "boolean", nullable: false),
                    DiscountPercent = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    PriceOverride = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    CancelledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CancellationReason = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceProviderSubscriptions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceProviderSubscriptions_MarketplaceProviderPlans_P~",
                        column: x => x.PlanId,
                        principalTable: "MarketplaceProviderPlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_MarketplaceProviderSubscriptions_MarketplaceProviderProfile~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceSupportMessages",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TicketId = table.Column<Guid>(type: "uuid", nullable: false),
                    AuthorUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: false),
                    AuthorName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    IsStaff = table.Column<bool>(type: "boolean", nullable: false),
                    Body = table.Column<string>(type: "character varying(8000)", maxLength: 8000, nullable: false),
                    AttachmentPathsJson = table.Column<string>(type: "text", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceSupportMessages", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceSupportMessages_MarketplaceSupportTickets_Ticket~",
                        column: x => x.TicketId,
                        principalTable: "MarketplaceSupportTickets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceComplaints",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    ComplainantUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: false),
                    ComplainantName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    BookingId = table.Column<Guid>(type: "uuid", nullable: true),
                    ServiceRequestId = table.Column<Guid>(type: "uuid", nullable: true),
                    AgainstProviderProfileId = table.Column<Guid>(type: "uuid", nullable: true),
                    Type = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    Description = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    AttachmentPathsJson = table.Column<string>(type: "text", nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    ProviderResponse = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    ProviderRespondedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ResolutionNote = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    ResolvedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    ResolvedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceComplaints", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceComplaints_MarketplaceBookings_BookingId",
                        column: x => x.BookingId,
                        principalTable: "MarketplaceBookings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_MarketplaceComplaints_MarketplaceProviderProfiles_AgainstPr~",
                        column: x => x.AgainstProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceContracts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    BookingId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    SeekerUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: false),
                    Title = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    Terms = table.Column<string>(type: "character varying(8000)", maxLength: 8000, nullable: false),
                    Amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Currency = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    SeekerSignedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    SeekerSignatureName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    ProviderSignedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ProviderSignatureName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    CancelledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CancelReason = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    CreatedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceContracts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceContracts_MarketplaceBookings_BookingId",
                        column: x => x.BookingId,
                        principalTable: "MarketplaceBookings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MarketplaceContracts_MarketplaceProviderProfiles_ProviderPr~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceExecutionReports",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BookingId = table.Column<Guid>(type: "uuid", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    StartedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    EndedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Attendance = table.Column<int>(type: "integer", nullable: false),
                    Summary = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    Issues = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    ReportContent = table.Column<string>(type: "character varying(8000)", maxLength: 8000, nullable: true),
                    VitalSignsJson = table.Column<string>(type: "text", nullable: true),
                    SubmittedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    SupervisorUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    SupervisorConfirmedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceExecutionReports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceExecutionReports_MarketplaceBookings_BookingId",
                        column: x => x.BookingId,
                        principalTable: "MarketplaceBookings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MarketplacePayments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    BookingId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    PayerUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: false),
                    Amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    CommissionAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    NetProviderAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Currency = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Method = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    Reference = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    RefundedAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    PaidAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    RefundedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IdempotencyKey = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    RecordedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplacePayments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplacePayments_AspNetUsers_PayerUserId",
                        column: x => x.PayerUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_MarketplacePayments_MarketplaceBookings_BookingId",
                        column: x => x.BookingId,
                        principalTable: "MarketplaceBookings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MarketplacePayments_MarketplaceProviderProfiles_ProviderPro~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceReplacementRequests",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BookingId = table.Column<Guid>(type: "uuid", nullable: false),
                    RequestedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: false),
                    Reason = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    ProposedProviderProfileId = table.Column<Guid>(type: "uuid", nullable: true),
                    DecisionNote = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    DecidedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    DecidedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceReplacementRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceReplacementRequests_MarketplaceBookings_BookingId",
                        column: x => x.BookingId,
                        principalTable: "MarketplaceBookings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MarketplaceReplacementRequests_MarketplaceProviderProfiles_~",
                        column: x => x.ProposedProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceServiceReviews",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BookingId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewerUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: false),
                    ReviewerName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    PunctualityRating = table.Column<int>(type: "integer", nullable: false),
                    ProfessionalismRating = table.Column<int>(type: "integer", nullable: false),
                    QualityRating = table.Column<int>(type: "integer", nullable: false),
                    CommitmentRating = table.Column<int>(type: "integer", nullable: false),
                    CommunicationRating = table.Column<int>(type: "integer", nullable: false),
                    OverallRating = table.Column<int>(type: "integer", nullable: false),
                    Comment = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    ProviderReply = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    ProviderRepliedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    IsReported = table.Column<bool>(type: "boolean", nullable: false),
                    ModerationNote = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceServiceReviews", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceServiceReviews_MarketplaceBookings_BookingId",
                        column: x => x.BookingId,
                        principalTable: "MarketplaceBookings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MarketplaceServiceReviews_MarketplaceProviderProfiles_Provi~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MarketplaceSettlementLedgerEntries",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProviderProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                    PaymentId = table.Column<Guid>(type: "uuid", nullable: false),
                    BookingId = table.Column<Guid>(type: "uuid", nullable: false),
                    NetAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Currency = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    IsSettled = table.Column<bool>(type: "boolean", nullable: false),
                    SettlementId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    SettledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarketplaceSettlementLedgerEntries", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MarketplaceSettlementLedgerEntries_MarketplacePayments_Paym~",
                        column: x => x.PaymentId,
                        principalTable: "MarketplacePayments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MarketplaceSettlementLedgerEntries_MarketplaceProviderProfi~",
                        column: x => x.ProviderProfileId,
                        principalTable: "MarketplaceProviderProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_MarketplaceSettlementLedgerEntries_MarketplaceProviderSettl~",
                        column: x => x.SettlementId,
                        principalTable: "MarketplaceProviderSettlements",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceBookings_AcceptedProposalId",
                table: "MarketplaceBookings",
                column: "AcceptedProposalId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceBookings_CareRecipientId",
                table: "MarketplaceBookings",
                column: "CareRecipientId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceBookings_Code",
                table: "MarketplaceBookings",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceBookings_ProviderProfileId",
                table: "MarketplaceBookings",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceBookings_ServiceRequestId",
                table: "MarketplaceBookings",
                column: "ServiceRequestId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceBookings_ServiceSeekerUserId",
                table: "MarketplaceBookings",
                column: "ServiceSeekerUserId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceBookings_Status",
                table: "MarketplaceBookings",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceBookings_Status_ScheduledStartAt",
                table: "MarketplaceBookings",
                columns: new[] { "Status", "ScheduledStartAt" });

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceCommissionRules_CategoryId",
                table: "MarketplaceCommissionRules",
                column: "CategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceCommissionRules_IsActive_Scope",
                table: "MarketplaceCommissionRules",
                columns: new[] { "IsActive", "Scope" });

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceCommissionRules_ProviderProfileId",
                table: "MarketplaceCommissionRules",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceCommissionRules_Scope",
                table: "MarketplaceCommissionRules",
                column: "Scope");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceComplaints_AgainstProviderProfileId",
                table: "MarketplaceComplaints",
                column: "AgainstProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceComplaints_BookingId",
                table: "MarketplaceComplaints",
                column: "BookingId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceComplaints_Code",
                table: "MarketplaceComplaints",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceComplaints_ComplainantUserId",
                table: "MarketplaceComplaints",
                column: "ComplainantUserId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceComplaints_Status",
                table: "MarketplaceComplaints",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceContracts_BookingId",
                table: "MarketplaceContracts",
                column: "BookingId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceContracts_Code",
                table: "MarketplaceContracts",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceContracts_ProviderProfileId",
                table: "MarketplaceContracts",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceContracts_Status",
                table: "MarketplaceContracts",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceExecutionReports_BookingId",
                table: "MarketplaceExecutionReports",
                column: "BookingId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceExecutionReports_Status",
                table: "MarketplaceExecutionReports",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplacePayments_BookingId",
                table: "MarketplacePayments",
                column: "BookingId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplacePayments_Code",
                table: "MarketplacePayments",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplacePayments_IdempotencyKey",
                table: "MarketplacePayments",
                column: "IdempotencyKey",
                filter: "\"IdempotencyKey\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplacePayments_PayerUserId",
                table: "MarketplacePayments",
                column: "PayerUserId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplacePayments_ProviderProfileId",
                table: "MarketplacePayments",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplacePayments_Status",
                table: "MarketplacePayments",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProposals_Code",
                table: "MarketplaceProposals",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProposals_ProviderProfileId",
                table: "MarketplaceProposals",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProposals_ServiceListingId",
                table: "MarketplaceProposals",
                column: "ServiceListingId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProposals_ServiceRequestId",
                table: "MarketplaceProposals",
                column: "ServiceRequestId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProposals_Status",
                table: "MarketplaceProposals",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderAvailabilities_ProviderProfileId",
                table: "MarketplaceProviderAvailabilities",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderAvailabilities_ProviderProfileId_WeekDay",
                table: "MarketplaceProviderAvailabilities",
                columns: new[] { "ProviderProfileId", "WeekDay" });

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderPlans_Code",
                table: "MarketplaceProviderPlans",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderPlans_IsActive",
                table: "MarketplaceProviderPlans",
                column: "IsActive");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderSettlements_Code",
                table: "MarketplaceProviderSettlements",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderSettlements_ProviderProfileId",
                table: "MarketplaceProviderSettlements",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderSettlements_Status",
                table: "MarketplaceProviderSettlements",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderSubscriptions_PlanId",
                table: "MarketplaceProviderSubscriptions",
                column: "PlanId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderSubscriptions_ProviderProfileId",
                table: "MarketplaceProviderSubscriptions",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderSubscriptions_Status",
                table: "MarketplaceProviderSubscriptions",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderTimeOffs_ProviderProfileId",
                table: "MarketplaceProviderTimeOffs",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceProviderTimeOffs_ProviderProfileId_StartAt",
                table: "MarketplaceProviderTimeOffs",
                columns: new[] { "ProviderProfileId", "StartAt" });

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceReplacementRequests_BookingId",
                table: "MarketplaceReplacementRequests",
                column: "BookingId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceReplacementRequests_ProposedProviderProfileId",
                table: "MarketplaceReplacementRequests",
                column: "ProposedProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceReplacementRequests_Status",
                table: "MarketplaceReplacementRequests",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceServiceReviews_BookingId",
                table: "MarketplaceServiceReviews",
                column: "BookingId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceServiceReviews_ProviderProfileId",
                table: "MarketplaceServiceReviews",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceServiceReviews_Status",
                table: "MarketplaceServiceReviews",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceSettlementLedgerEntries_PaymentId",
                table: "MarketplaceSettlementLedgerEntries",
                column: "PaymentId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceSettlementLedgerEntries_ProviderProfileId",
                table: "MarketplaceSettlementLedgerEntries",
                column: "ProviderProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceSettlementLedgerEntries_ProviderProfileId_IsSett~",
                table: "MarketplaceSettlementLedgerEntries",
                columns: new[] { "ProviderProfileId", "IsSettled" });

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceSettlementLedgerEntries_SettlementId",
                table: "MarketplaceSettlementLedgerEntries",
                column: "SettlementId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceSupportMessages_TicketId",
                table: "MarketplaceSupportMessages",
                column: "TicketId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceSupportTickets_Code",
                table: "MarketplaceSupportTickets",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceSupportTickets_CreatedByUserId",
                table: "MarketplaceSupportTickets",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceSupportTickets_Priority",
                table: "MarketplaceSupportTickets",
                column: "Priority");

            migrationBuilder.CreateIndex(
                name: "IX_MarketplaceSupportTickets_Status",
                table: "MarketplaceSupportTickets",
                column: "Status");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MarketplaceCommissionRules");

            migrationBuilder.DropTable(
                name: "MarketplaceComplaints");

            migrationBuilder.DropTable(
                name: "MarketplaceContracts");

            migrationBuilder.DropTable(
                name: "MarketplaceExecutionReports");

            migrationBuilder.DropTable(
                name: "MarketplaceProviderAvailabilities");

            migrationBuilder.DropTable(
                name: "MarketplaceProviderSubscriptions");

            migrationBuilder.DropTable(
                name: "MarketplaceProviderTimeOffs");

            migrationBuilder.DropTable(
                name: "MarketplaceReplacementRequests");

            migrationBuilder.DropTable(
                name: "MarketplaceServiceReviews");

            migrationBuilder.DropTable(
                name: "MarketplaceSettlementLedgerEntries");

            migrationBuilder.DropTable(
                name: "MarketplaceSupportMessages");

            migrationBuilder.DropTable(
                name: "MarketplaceProviderPlans");

            migrationBuilder.DropTable(
                name: "MarketplacePayments");

            migrationBuilder.DropTable(
                name: "MarketplaceProviderSettlements");

            migrationBuilder.DropTable(
                name: "MarketplaceSupportTickets");

            migrationBuilder.DropTable(
                name: "MarketplaceBookings");

            migrationBuilder.DropTable(
                name: "MarketplaceProposals");
        }
    }
}
