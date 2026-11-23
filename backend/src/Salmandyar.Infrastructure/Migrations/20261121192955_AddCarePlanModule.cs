using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddCarePlanModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "CarePlanChangeLogs",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CarePlanId = table.Column<int>(type: "integer", nullable: false),
                    EntityName = table.Column<string>(type: "text", nullable: false),
                    EntityId = table.Column<string>(type: "text", nullable: true),
                    Action = table.Column<string>(type: "text", nullable: false),
                    OldValueJson = table.Column<string>(type: "text", nullable: true),
                    NewValueJson = table.Column<string>(type: "text", nullable: true),
                    Reason = table.Column<string>(type: "text", nullable: true),
                    ActorUserId = table.Column<string>(type: "text", nullable: false),
                    ActorName = table.Column<string>(type: "text", nullable: false),
                    ActorRole = table.Column<string>(type: "text", nullable: false),
                    IpAddress = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CarePlanChangeLogs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CarePlans",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CareRecipientId = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: false),
                    StartDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EndDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    Version = table.Column<int>(type: "integer", nullable: false),
                    BasedOnPlanId = table.Column<int>(type: "integer", nullable: true),
                    PrimaryCaregiverId = table.Column<string>(type: "text", nullable: true),
                    SupervisorId = table.Column<string>(type: "text", nullable: true),
                    CreatedById = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedById = table.Column<string>(type: "text", nullable: true),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    PublishedById = table.Column<string>(type: "text", nullable: true),
                    PublishedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ArchivedReason = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CarePlans", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CarePlans_AspNetUsers_PrimaryCaregiverId",
                        column: x => x.PrimaryCaregiverId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CarePlans_AspNetUsers_SupervisorId",
                        column: x => x.SupervisorId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CarePlans_CarePlans_BasedOnPlanId",
                        column: x => x.BasedOnPlanId,
                        principalTable: "CarePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CarePlans_CareRecipients_CareRecipientId",
                        column: x => x.CareRecipientId,
                        principalTable: "CareRecipients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "CareTaskNotificationRecords",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    OccurrenceId = table.Column<long>(type: "bigint", nullable: false),
                    CarePlanId = table.Column<int>(type: "integer", nullable: false),
                    EventKey = table.Column<string>(type: "text", nullable: false),
                    Channel = table.Column<int>(type: "integer", nullable: false),
                    RecipientUserId = table.Column<string>(type: "text", nullable: true),
                    IdempotencyKey = table.Column<string>(type: "text", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    AttemptCount = table.Column<int>(type: "integer", nullable: false),
                    SentAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ErrorMessage = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CareTaskNotificationRecords", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CareActionCategories",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Code = table.Column<string>(type: "text", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: true),
                    IconKey = table.Column<string>(type: "text", nullable: true),
                    IsSystem = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    CarePlanId = table.Column<int>(type: "integer", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CareActionCategories", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CareActionCategories_CarePlans_CarePlanId",
                        column: x => x.CarePlanId,
                        principalTable: "CarePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CarePlanAssessments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CarePlanId = table.Column<int>(type: "integer", nullable: false),
                    GeneralCondition = table.Column<string>(type: "text", nullable: false),
                    Consciousness = table.Column<int>(type: "integer", nullable: false),
                    Mobility = table.Column<int>(type: "integer", nullable: false),
                    FallRisk = table.Column<int>(type: "integer", nullable: false),
                    Nutrition = table.Column<int>(type: "integer", nullable: false),
                    SkinAndBedSore = table.Column<int>(type: "integer", nullable: false),
                    CognitiveAndPsych = table.Column<int>(type: "integer", nullable: false),
                    SpecialNeeds = table.Column<string>(type: "text", nullable: false),
                    Notes = table.Column<string>(type: "text", nullable: false),
                    PlanVersion = table.Column<int>(type: "integer", nullable: false),
                    RecordedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    RecordedById = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CarePlanAssessments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CarePlanAssessments_CarePlans_CarePlanId",
                        column: x => x.CarePlanId,
                        principalTable: "CarePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CarePlanMedicationItems",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CarePlanId = table.Column<int>(type: "integer", nullable: false),
                    PatientMedicationId = table.Column<int>(type: "integer", nullable: true),
                    Name = table.Column<string>(type: "text", nullable: false),
                    Dosage = table.Column<string>(type: "text", nullable: false),
                    Unit = table.Column<string>(type: "text", nullable: false),
                    Route = table.Column<string>(type: "text", nullable: false),
                    FrequencyType = table.Column<int>(type: "integer", nullable: false),
                    FrequencyDetail = table.Column<string>(type: "text", nullable: true),
                    TimesPerDayJson = table.Column<string>(type: "text", nullable: true),
                    StartDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EndDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Instructions = table.Column<string>(type: "text", nullable: true),
                    Source = table.Column<int>(type: "integer", nullable: false),
                    OrderSourceText = table.Column<string>(type: "text", nullable: true),
                    SourceDocumentPath = table.Column<string>(type: "text", nullable: true),
                    IsConfirmed = table.Column<bool>(type: "boolean", nullable: false),
                    ConfirmedByUserId = table.Column<string>(type: "text", nullable: true),
                    ConfirmedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    CreatedById = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CarePlanMedicationItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CarePlanMedicationItems_CarePlans_CarePlanId",
                        column: x => x.CarePlanId,
                        principalTable: "CarePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CarePlanMedicationItems_PatientMedications_PatientMedicatio~",
                        column: x => x.PatientMedicationId,
                        principalTable: "PatientMedications",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "CarePlanVersions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CarePlanId = table.Column<int>(type: "integer", nullable: false),
                    VersionNumber = table.Column<int>(type: "integer", nullable: false),
                    SnapshotJson = table.Column<string>(type: "text", nullable: false),
                    ContentHash = table.Column<string>(type: "text", nullable: false),
                    ChangeSummary = table.Column<string>(type: "text", nullable: true),
                    ChangedById = table.Column<string>(type: "text", nullable: false),
                    ChangedByName = table.Column<string>(type: "text", nullable: false),
                    ChangedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CarePlanVersions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CarePlanVersions_CarePlans_CarePlanId",
                        column: x => x.CarePlanId,
                        principalTable: "CarePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CarePlanVitalMonitors",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CarePlanId = table.Column<int>(type: "integer", nullable: false),
                    Metric = table.Column<int>(type: "integer", nullable: false),
                    IsEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    FrequencyPerDay = table.Column<int>(type: "integer", nullable: true),
                    AlertLowerBound = table.Column<double>(type: "double precision", nullable: true),
                    AlertUpperBound = table.Column<double>(type: "double precision", nullable: true),
                    AlertInstruction = table.Column<string>(type: "text", nullable: true),
                    OrderSourceText = table.Column<string>(type: "text", nullable: true),
                    OrderedByUserId = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CarePlanVitalMonitors", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CarePlanVitalMonitors_CarePlans_CarePlanId",
                        column: x => x.CarePlanId,
                        principalTable: "CarePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CareGoals",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CarePlanId = table.Column<int>(type: "integer", nullable: false),
                    CarePlanAssessmentId = table.Column<int>(type: "integer", nullable: true),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: false),
                    Type = table.Column<int>(type: "integer", nullable: false),
                    MetricName = table.Column<string>(type: "text", nullable: true),
                    MetricUnit = table.Column<string>(type: "text", nullable: true),
                    BaselineValue = table.Column<string>(type: "text", nullable: true),
                    TargetValue = table.Column<string>(type: "text", nullable: true),
                    DueDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    OrderIndex = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CareGoals", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CareGoals_CarePlanAssessments_CarePlanAssessmentId",
                        column: x => x.CarePlanAssessmentId,
                        principalTable: "CarePlanAssessments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CareGoals_CarePlans_CarePlanId",
                        column: x => x.CarePlanId,
                        principalTable: "CarePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CareTasks",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CarePlanId = table.Column<int>(type: "integer", nullable: false),
                    CategoryId = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Instructions = table.Column<string>(type: "text", nullable: false),
                    AssignedToUserId = table.Column<string>(type: "text", nullable: true),
                    AssignedRole = table.Column<string>(type: "text", nullable: true),
                    TaskStartDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    TaskEndDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ScheduledTime = table.Column<TimeSpan>(type: "interval", nullable: false),
                    WindowMinutes = table.Column<int>(type: "integer", nullable: true),
                    RecurrenceType = table.Column<int>(type: "integer", nullable: false),
                    RecurrenceInterval = table.Column<int>(type: "integer", nullable: true),
                    WeekDaysJson = table.Column<string>(type: "text", nullable: true),
                    DayOfMonth = table.Column<int>(type: "integer", nullable: true),
                    Priority = table.Column<int>(type: "integer", nullable: false),
                    RequiresSupervisorApproval = table.Column<bool>(type: "boolean", nullable: false),
                    OutputType = table.Column<int>(type: "integer", nullable: false),
                    RequiresEvidence = table.Column<bool>(type: "boolean", nullable: false),
                    WarnIfNotExecuted = table.Column<bool>(type: "boolean", nullable: false),
                    IsMedicationTask = table.Column<bool>(type: "boolean", nullable: false),
                    MedicationItemId = table.Column<int>(type: "integer", nullable: true),
                    VitalMetric = table.Column<int>(type: "integer", nullable: true),
                    IsVisibleToPatient = table.Column<bool>(type: "boolean", nullable: false),
                    OrderIndex = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedById = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedById = table.Column<string>(type: "text", nullable: true),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CareTasks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CareTasks_AspNetUsers_AssignedToUserId",
                        column: x => x.AssignedToUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CareTasks_CareActionCategories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "CareActionCategories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CareTasks_CarePlanMedicationItems_MedicationItemId",
                        column: x => x.MedicationItemId,
                        principalTable: "CarePlanMedicationItems",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CareTasks_CarePlans_CarePlanId",
                        column: x => x.CarePlanId,
                        principalTable: "CarePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CareTaskOccurrences",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CareTaskId = table.Column<int>(type: "integer", nullable: false),
                    ScheduledForUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    WindowStartUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    WindowEndUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    AssignedToUserId = table.Column<string>(type: "text", nullable: true),
                    CompletedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CompletedByUserId = table.Column<string>(type: "text", nullable: true),
                    Notes = table.Column<string>(type: "text", nullable: true),
                    SkipReason = table.Column<string>(type: "text", nullable: true),
                    LateReason = table.Column<string>(type: "text", nullable: true),
                    ApprovalStatus = table.Column<int>(type: "integer", nullable: false),
                    ApprovedByUserId = table.Column<string>(type: "text", nullable: true),
                    ApprovedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    RejectionReason = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CareTaskOccurrences", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CareTaskOccurrences_CareTasks_CareTaskId",
                        column: x => x.CareTaskId,
                        principalTable: "CareTasks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CareTaskResults",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    OccurrenceId = table.Column<long>(type: "bigint", nullable: false),
                    ResultType = table.Column<int>(type: "integer", nullable: false),
                    NumericValue = table.Column<double>(type: "double precision", nullable: true),
                    Unit = table.Column<string>(type: "text", nullable: true),
                    TextValue = table.Column<string>(type: "text", nullable: true),
                    FilePath = table.Column<string>(type: "text", nullable: true),
                    FileName = table.Column<string>(type: "text", nullable: true),
                    MimeType = table.Column<string>(type: "text", nullable: true),
                    RecordedByUserId = table.Column<string>(type: "text", nullable: false),
                    RecordedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CareTaskResults", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CareTaskResults_CareTaskOccurrences_OccurrenceId",
                        column: x => x.OccurrenceId,
                        principalTable: "CareTaskOccurrences",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CareActionCategories_CarePlanId_SortOrder",
                table: "CareActionCategories",
                columns: new[] { "CarePlanId", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_CareActionCategories_Code",
                table: "CareActionCategories",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CareActionCategories_IsSystem_IsActive",
                table: "CareActionCategories",
                columns: new[] { "IsSystem", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_CareGoals_CarePlanAssessmentId",
                table: "CareGoals",
                column: "CarePlanAssessmentId");

            migrationBuilder.CreateIndex(
                name: "IX_CareGoals_CarePlanId_OrderIndex",
                table: "CareGoals",
                columns: new[] { "CarePlanId", "OrderIndex" });

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanAssessments_CarePlanId",
                table: "CarePlanAssessments",
                column: "CarePlanId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanChangeLogs_CarePlanId",
                table: "CarePlanChangeLogs",
                column: "CarePlanId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanChangeLogs_CarePlanId_CreatedAtUtc",
                table: "CarePlanChangeLogs",
                columns: new[] { "CarePlanId", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanMedicationItems_CarePlanId",
                table: "CarePlanMedicationItems",
                column: "CarePlanId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanMedicationItems_PatientMedicationId",
                table: "CarePlanMedicationItems",
                column: "PatientMedicationId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlans_BasedOnPlanId",
                table: "CarePlans",
                column: "BasedOnPlanId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlans_CareRecipientId",
                table: "CarePlans",
                column: "CareRecipientId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlans_PrimaryCaregiverId",
                table: "CarePlans",
                column: "PrimaryCaregiverId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlans_Status_StartDate",
                table: "CarePlans",
                columns: new[] { "Status", "StartDate" });

            migrationBuilder.CreateIndex(
                name: "IX_CarePlans_SupervisorId",
                table: "CarePlans",
                column: "SupervisorId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanVersions_CarePlanId_VersionNumber",
                table: "CarePlanVersions",
                columns: new[] { "CarePlanId", "VersionNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanVitalMonitors_CarePlanId_Metric",
                table: "CarePlanVitalMonitors",
                columns: new[] { "CarePlanId", "Metric" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CareTaskNotificationRecords_CarePlanId",
                table: "CareTaskNotificationRecords",
                column: "CarePlanId");

            migrationBuilder.CreateIndex(
                name: "IX_CareTaskNotificationRecords_IdempotencyKey",
                table: "CareTaskNotificationRecords",
                column: "IdempotencyKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CareTaskNotificationRecords_OccurrenceId",
                table: "CareTaskNotificationRecords",
                column: "OccurrenceId");

            migrationBuilder.CreateIndex(
                name: "IX_CareTaskOccurrences_AssignedToUserId",
                table: "CareTaskOccurrences",
                column: "AssignedToUserId");

            migrationBuilder.CreateIndex(
                name: "IX_CareTaskOccurrences_CareTaskId_ScheduledForUtc",
                table: "CareTaskOccurrences",
                columns: new[] { "CareTaskId", "ScheduledForUtc" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CareTaskOccurrences_ScheduledForUtc",
                table: "CareTaskOccurrences",
                column: "ScheduledForUtc");

            migrationBuilder.CreateIndex(
                name: "IX_CareTaskOccurrences_Status_ScheduledForUtc",
                table: "CareTaskOccurrences",
                columns: new[] { "Status", "ScheduledForUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_CareTaskResults_OccurrenceId",
                table: "CareTaskResults",
                column: "OccurrenceId");

            migrationBuilder.CreateIndex(
                name: "IX_CareTasks_AssignedToUserId",
                table: "CareTasks",
                column: "AssignedToUserId");

            migrationBuilder.CreateIndex(
                name: "IX_CareTasks_CarePlanId",
                table: "CareTasks",
                column: "CarePlanId");

            migrationBuilder.CreateIndex(
                name: "IX_CareTasks_CategoryId",
                table: "CareTasks",
                column: "CategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_CareTasks_IsActive_TaskStartDate",
                table: "CareTasks",
                columns: new[] { "IsActive", "TaskStartDate" });

            migrationBuilder.CreateIndex(
                name: "IX_CareTasks_MedicationItemId",
                table: "CareTasks",
                column: "MedicationItemId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CareGoals");

            migrationBuilder.DropTable(
                name: "CarePlanChangeLogs");

            migrationBuilder.DropTable(
                name: "CarePlanVersions");

            migrationBuilder.DropTable(
                name: "CarePlanVitalMonitors");

            migrationBuilder.DropTable(
                name: "CareTaskNotificationRecords");

            migrationBuilder.DropTable(
                name: "CareTaskResults");

            migrationBuilder.DropTable(
                name: "CarePlanAssessments");

            migrationBuilder.DropTable(
                name: "CareTaskOccurrences");

            migrationBuilder.DropTable(
                name: "CareTasks");

            migrationBuilder.DropTable(
                name: "CareActionCategories");

            migrationBuilder.DropTable(
                name: "CarePlanMedicationItems");

            migrationBuilder.DropTable(
                name: "CarePlans");
        }
    }
}
