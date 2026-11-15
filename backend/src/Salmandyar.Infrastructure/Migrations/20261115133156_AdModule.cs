using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AdModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AdBaleSettings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    BotToken = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    ChannelId = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    GroupId = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    ChannelEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    GroupEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    Signature = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    ShowPhoneNumber = table.Column<bool>(type: "boolean", nullable: false),
                    ShowAdCode = table.Column<bool>(type: "boolean", nullable: false),
                    ShowDetailsLink = table.Column<bool>(type: "boolean", nullable: false),
                    SendFeaturedImage = table.Column<bool>(type: "boolean", nullable: false),
                    PublicSiteBaseUrl = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    DryRun = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdBaleSettings", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "AdCategories",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Slug = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Description = table.Column<string>(type: "text", nullable: true),
                    IconName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    ParentId = table.Column<int>(type: "integer", nullable: true),
                    AdType = table.Column<int>(type: "integer", nullable: true),
                    IsPrimary = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false),
                    MetaTitle = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    MetaDescription = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdCategories", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdCategories_AdCategories_ParentId",
                        column: x => x.ParentId,
                        principalTable: "AdCategories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "AdBaleTemplates",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    CategoryId = table.Column<int>(type: "integer", nullable: true),
                    AdType = table.Column<int>(type: "integer", nullable: true),
                    Body = table.Column<string>(type: "text", nullable: false),
                    IsDefault = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdBaleTemplates", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdBaleTemplates_AdCategories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "AdCategories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "AdListings",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Slug = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    Title = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    CategoryId = table.Column<int>(type: "integer", nullable: false),
                    SubCategoryId = table.Column<int>(type: "integer", nullable: true),
                    Type = table.Column<int>(type: "integer", nullable: false),
                    ServiceDefinitionId = table.Column<int>(type: "integer", nullable: true),
                    Summary = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    Description = table.Column<string>(type: "text", nullable: false),
                    FeaturedImageUrl = table.Column<string>(type: "text", nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    IsFeatured = table.Column<bool>(type: "boolean", nullable: false),
                    IsContactPhonePublic = table.Column<bool>(type: "boolean", nullable: false),
                    RejectionReason = table.Column<string>(type: "text", nullable: true),
                    ValidFrom = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ExpiresAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ApprovedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    PublishedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    LastRenewedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    RenewCount = table.Column<int>(type: "integer", nullable: false),
                    Province = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    CityId = table.Column<int>(type: "integer", nullable: true),
                    Region = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    Neighborhood = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    ApproximateAddress = table.Column<string>(type: "text", nullable: true),
                    AdvertiserName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    PublicPhone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    InternalContactName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    InternalPhone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    InternalFollowUpName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    InternalExtension = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    InternalNotes = table.Column<string>(type: "text", nullable: true),
                    ViewCount = table.Column<int>(type: "integer", nullable: false),
                    ContactRequestCount = table.Column<int>(type: "integer", nullable: false),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedByUserId = table.Column<string>(type: "text", nullable: true),
                    UpdatedByUserId = table.Column<string>(type: "text", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdListings", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdListings_AdCategories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "AdCategories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_AdListings_AdCategories_SubCategoryId",
                        column: x => x.SubCategoryId,
                        principalTable: "AdCategories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_AdListings_AspNetUsers_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_AdListings_AspNetUsers_UpdatedByUserId",
                        column: x => x.UpdatedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_AdListings_Cities_CityId",
                        column: x => x.CityId,
                        principalTable: "Cities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_AdListings_ServiceDefinitions_ServiceDefinitionId",
                        column: x => x.ServiceDefinitionId,
                        principalTable: "ServiceDefinitions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "AdCareRecipientDetails",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    RecipientType = table.Column<int>(type: "integer", nullable: false),
                    Gender = table.Column<int>(type: "integer", nullable: false),
                    ApproximateAge = table.Column<int>(type: "integer", nullable: true),
                    ConsciousnessLevel = table.Column<int>(type: "integer", nullable: true),
                    MobilityStatus = table.Column<int>(type: "integer", nullable: true),
                    CanWalk = table.Column<bool>(type: "boolean", nullable: false),
                    NeedsWheelchair = table.Column<bool>(type: "boolean", nullable: false),
                    NeedsBedCare = table.Column<bool>(type: "boolean", nullable: false),
                    NeedsDiaper = table.Column<bool>(type: "boolean", nullable: false),
                    NutritionStatus = table.Column<string>(type: "text", nullable: true),
                    CognitiveStatus = table.Column<string>(type: "text", nullable: true),
                    HasAlzheimerOrDementia = table.Column<bool>(type: "boolean", nullable: false),
                    NeedsNightCare = table.Column<bool>(type: "boolean", nullable: false),
                    NeedsSpecializedCare = table.Column<bool>(type: "boolean", nullable: false),
                    RecipientCount = table.Column<int>(type: "integer", nullable: true),
                    ExtraNotes = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdCareRecipientDetails", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdCareRecipientDetails_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AdContactRequests",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    FullName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    PhoneNumber = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Message = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    InternalNote = table.Column<string>(type: "text", nullable: true),
                    AssignedToUserId = table.Column<string>(type: "text", nullable: true),
                    FollowedUpAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    IpAddress = table.Column<string>(type: "text", nullable: true),
                    UserAgent = table.Column<string>(type: "text", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdContactRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdContactRequests_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdContactRequests_AspNetUsers_AssignedToUserId",
                        column: x => x.AssignedToUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "AdCooperationDetails",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    CenterName = table.Column<string>(type: "text", nullable: true),
                    CenterType = table.Column<string>(type: "text", nullable: true),
                    LicenseNumber = table.Column<string>(type: "text", nullable: true),
                    CooperationKind = table.Column<string>(type: "text", nullable: true),
                    ActivityScope = table.Column<string>(type: "text", nullable: true),
                    ServicesOffered = table.Column<string>(type: "text", nullable: true),
                    Capacity = table.Column<int>(type: "integer", nullable: true),
                    ContactPhone = table.Column<string>(type: "text", nullable: true),
                    Website = table.Column<string>(type: "text", nullable: true),
                    ExtraNotes = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdCooperationDetails", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdCooperationDetails_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AdDuties",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    DutyType = table.Column<int>(type: "integer", nullable: false),
                    CustomText = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdDuties", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdDuties_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AdEmploymentDetails",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    JobTitle = table.Column<string>(type: "text", nullable: true),
                    RequiredCount = table.Column<int>(type: "integer", nullable: true),
                    GenderRequirement = table.Column<int>(type: "integer", nullable: false),
                    MinAge = table.Column<int>(type: "integer", nullable: true),
                    MaxAge = table.Column<int>(type: "integer", nullable: true),
                    EducationLevel = table.Column<string>(type: "text", nullable: true),
                    FieldOfStudy = table.Column<string>(type: "text", nullable: true),
                    ProfessionalCertificate = table.Column<string>(type: "text", nullable: true),
                    WorkExperience = table.Column<string>(type: "text", nullable: true),
                    Skills = table.Column<string>(type: "text", nullable: true),
                    CooperationType = table.Column<int>(type: "integer", nullable: true),
                    WorkingDays = table.Column<string>(type: "text", nullable: true),
                    ShiftStartTime = table.Column<string>(type: "text", nullable: true),
                    ShiftEndTime = table.Column<string>(type: "text", nullable: true),
                    AccommodationProvided = table.Column<bool>(type: "boolean", nullable: false),
                    InsuranceProvided = table.Column<bool>(type: "boolean", nullable: false),
                    Benefits = table.Column<string>(type: "text", nullable: true),
                    SalaryType = table.Column<int>(type: "integer", nullable: false),
                    MinSalary = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    MaxSalary = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    SalaryUnit = table.Column<int>(type: "integer", nullable: true),
                    ExtraNotes = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdEmploymentDetails", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdEmploymentDetails_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AdEquipmentDetails",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProductName = table.Column<string>(type: "text", nullable: true),
                    Brand = table.Column<string>(type: "text", nullable: true),
                    Model = table.Column<string>(type: "text", nullable: true),
                    Condition = table.Column<int>(type: "integer", nullable: false),
                    TransactionType = table.Column<int>(type: "integer", nullable: false),
                    Price = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    IsRentable = table.Column<bool>(type: "boolean", nullable: false),
                    RentDuration = table.Column<string>(type: "text", nullable: true),
                    DeliveryTerms = table.Column<string>(type: "text", nullable: true),
                    ExtraNotes = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdEquipmentDetails", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdEquipmentDetails_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AdImages",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    Url = table.Column<string>(type: "text", nullable: false),
                    Alt = table.Column<string>(type: "text", nullable: true),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false),
                    IsPrimary = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdImages", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdImages_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AdPublications",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    Destination = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    TargetChatId = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    MessageText = table.Column<string>(type: "text", nullable: true),
                    ScheduledAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    SentAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    NextAttemptAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    AttemptCount = table.Column<int>(type: "integer", nullable: false),
                    MaxAttempts = table.Column<int>(type: "integer", nullable: false),
                    LastError = table.Column<string>(type: "text", nullable: true),
                    ExternalMessageId = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    IdempotencyKey = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    CreatedByUserId = table.Column<string>(type: "text", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdPublications", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdPublications_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdPublications_AspNetUsers_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "AdServiceDetails",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    ServiceType = table.Column<string>(type: "text", nullable: true),
                    ServicePlace = table.Column<int>(type: "integer", nullable: true),
                    RequiredDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    RequiredTime = table.Column<string>(type: "text", nullable: true),
                    SessionCount = table.Column<int>(type: "integer", nullable: true),
                    PatientStatus = table.Column<string>(type: "text", nullable: true),
                    RequiredEquipment = table.Column<string>(type: "text", nullable: true),
                    PaymentType = table.Column<int>(type: "integer", nullable: true),
                    ExtraNotes = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdServiceDetails", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdServiceDetails_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AdStatusHistories",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AdListingId = table.Column<Guid>(type: "uuid", nullable: false),
                    FromStatus = table.Column<int>(type: "integer", nullable: true),
                    ToStatus = table.Column<int>(type: "integer", nullable: false),
                    Reason = table.Column<string>(type: "text", nullable: true),
                    ActorUserId = table.Column<string>(type: "text", nullable: true),
                    ChangedBy = table.Column<int>(type: "integer", nullable: false),
                    ChangedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdStatusHistories", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdStatusHistories_AdListings_AdListingId",
                        column: x => x.AdListingId,
                        principalTable: "AdListings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdStatusHistories_AspNetUsers_ActorUserId",
                        column: x => x.ActorUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AdBaleTemplates_AdType_IsDefault",
                table: "AdBaleTemplates",
                columns: new[] { "AdType", "IsDefault" });

            migrationBuilder.CreateIndex(
                name: "IX_AdBaleTemplates_CategoryId",
                table: "AdBaleTemplates",
                column: "CategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_AdCareRecipientDetails_AdListingId",
                table: "AdCareRecipientDetails",
                column: "AdListingId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdCategories_IsPrimary",
                table: "AdCategories",
                column: "IsPrimary");

            migrationBuilder.CreateIndex(
                name: "IX_AdCategories_ParentId_DisplayOrder",
                table: "AdCategories",
                columns: new[] { "ParentId", "DisplayOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_AdCategories_Slug",
                table: "AdCategories",
                column: "Slug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdContactRequests_AdListingId_Status",
                table: "AdContactRequests",
                columns: new[] { "AdListingId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_AdContactRequests_AssignedToUserId",
                table: "AdContactRequests",
                column: "AssignedToUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdContactRequests_CreatedAt",
                table: "AdContactRequests",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_AdCooperationDetails_AdListingId",
                table: "AdCooperationDetails",
                column: "AdListingId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdDuties_AdListingId_DutyType",
                table: "AdDuties",
                columns: new[] { "AdListingId", "DutyType" });

            migrationBuilder.CreateIndex(
                name: "IX_AdEmploymentDetails_AdListingId",
                table: "AdEmploymentDetails",
                column: "AdListingId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdEquipmentDetails_AdListingId",
                table: "AdEquipmentDetails",
                column: "AdListingId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdImages_AdListingId_DisplayOrder",
                table: "AdImages",
                columns: new[] { "AdListingId", "DisplayOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_CategoryId_Status",
                table: "AdListings",
                columns: new[] { "CategoryId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_CityId",
                table: "AdListings",
                column: "CityId");

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_Code",
                table: "AdListings",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_CreatedByUserId",
                table: "AdListings",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_IsDeleted",
                table: "AdListings",
                column: "IsDeleted");

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_IsFeatured",
                table: "AdListings",
                column: "IsFeatured");

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_PublishedAt",
                table: "AdListings",
                column: "PublishedAt");

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_ServiceDefinitionId",
                table: "AdListings",
                column: "ServiceDefinitionId");

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_Slug",
                table: "AdListings",
                column: "Slug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_Status_ExpiresAt",
                table: "AdListings",
                columns: new[] { "Status", "ExpiresAt" });

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_SubCategoryId",
                table: "AdListings",
                column: "SubCategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_Type_Status",
                table: "AdListings",
                columns: new[] { "Type", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_AdListings_UpdatedByUserId",
                table: "AdListings",
                column: "UpdatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdPublications_AdListingId",
                table: "AdPublications",
                column: "AdListingId");

            migrationBuilder.CreateIndex(
                name: "IX_AdPublications_CreatedByUserId",
                table: "AdPublications",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdPublications_IdempotencyKey",
                table: "AdPublications",
                column: "IdempotencyKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdPublications_Status_ScheduledAtUtc",
                table: "AdPublications",
                columns: new[] { "Status", "ScheduledAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_AdServiceDetails_AdListingId",
                table: "AdServiceDetails",
                column: "AdListingId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdStatusHistories_ActorUserId",
                table: "AdStatusHistories",
                column: "ActorUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AdStatusHistories_AdListingId_ChangedAt",
                table: "AdStatusHistories",
                columns: new[] { "AdListingId", "ChangedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AdBaleSettings");

            migrationBuilder.DropTable(
                name: "AdBaleTemplates");

            migrationBuilder.DropTable(
                name: "AdCareRecipientDetails");

            migrationBuilder.DropTable(
                name: "AdContactRequests");

            migrationBuilder.DropTable(
                name: "AdCooperationDetails");

            migrationBuilder.DropTable(
                name: "AdDuties");

            migrationBuilder.DropTable(
                name: "AdEmploymentDetails");

            migrationBuilder.DropTable(
                name: "AdEquipmentDetails");

            migrationBuilder.DropTable(
                name: "AdImages");

            migrationBuilder.DropTable(
                name: "AdPublications");

            migrationBuilder.DropTable(
                name: "AdServiceDetails");

            migrationBuilder.DropTable(
                name: "AdStatusHistories");

            migrationBuilder.DropTable(
                name: "AdListings");

            migrationBuilder.DropTable(
                name: "AdCategories");
        }
    }
}
