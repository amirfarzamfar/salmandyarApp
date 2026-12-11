using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddCarePlanningEngine : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "CareActionDefinitions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Code = table.Column<string>(type: "text", nullable: false),
                    CategoryId = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: true),
                    Goal = table.Column<string>(type: "text", nullable: true),
                    DefaultScheduledTime = table.Column<TimeSpan>(type: "interval", nullable: true),
                    DefaultFrequencyPerDay = table.Column<int>(type: "integer", nullable: true),
                    DefaultRecurrenceType = table.Column<int>(type: "integer", nullable: false),
                    DefaultPriority = table.Column<int>(type: "integer", nullable: false),
                    DefaultAssignedRole = table.Column<string>(type: "text", nullable: true),
                    RecordingCriteria = table.Column<string>(type: "text", nullable: true),
                    AlertCondition = table.Column<string>(type: "text", nullable: true),
                    RecommendedOutputType = table.Column<int>(type: "integer", nullable: false),
                    RequiresEvidence = table.Column<bool>(type: "boolean", nullable: false),
                    IsVisibleToPatient = table.Column<bool>(type: "boolean", nullable: false),
                    IsSystem = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedById = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedById = table.Column<string>(type: "text", nullable: true),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CareActionDefinitions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CareActionDefinitions_CareActionCategories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "CareActionCategories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "CarePlanTemplates",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Code = table.Column<string>(type: "text", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: true),
                    ConditionTagsJson = table.Column<string>(type: "text", nullable: true),
                    TargetAgeMin = table.Column<int>(type: "integer", nullable: true),
                    TargetAgeMax = table.Column<int>(type: "integer", nullable: true),
                    TargetCareLevel = table.Column<int>(type: "integer", nullable: true),
                    IsSystem = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    Version = table.Column<int>(type: "integer", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedById = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedById = table.Column<string>(type: "text", nullable: true),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CarePlanTemplates", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CarePlanTemplateItems",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TemplateId = table.Column<int>(type: "integer", nullable: false),
                    ActionDefinitionId = table.Column<int>(type: "integer", nullable: true),
                    CategoryId = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Instructions = table.Column<string>(type: "text", nullable: true),
                    Goal = table.Column<string>(type: "text", nullable: true),
                    DefaultScheduledTime = table.Column<TimeSpan>(type: "interval", nullable: true),
                    DefaultFrequencyPerDay = table.Column<int>(type: "integer", nullable: true),
                    DefaultRecurrenceType = table.Column<int>(type: "integer", nullable: false),
                    DefaultPriority = table.Column<int>(type: "integer", nullable: false),
                    DefaultAssignedRole = table.Column<string>(type: "text", nullable: true),
                    RecordingCriteria = table.Column<string>(type: "text", nullable: true),
                    AlertCondition = table.Column<string>(type: "text", nullable: true),
                    OutputType = table.Column<int>(type: "integer", nullable: false),
                    RequiresEvidence = table.Column<bool>(type: "boolean", nullable: false),
                    IsVisibleToPatient = table.Column<bool>(type: "boolean", nullable: false),
                    OrderIndex = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CarePlanTemplateItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CarePlanTemplateItems_CareActionCategories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "CareActionCategories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CarePlanTemplateItems_CareActionDefinitions_ActionDefinitio~",
                        column: x => x.ActionDefinitionId,
                        principalTable: "CareActionDefinitions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CarePlanTemplateItems_CarePlanTemplates_TemplateId",
                        column: x => x.TemplateId,
                        principalTable: "CarePlanTemplates",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CareRecommendations",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CareRecipientId = table.Column<int>(type: "integer", nullable: false),
                    CarePlanId = table.Column<int>(type: "integer", nullable: true),
                    Type = table.Column<int>(type: "integer", nullable: false),
                    Severity = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    Source = table.Column<int>(type: "integer", nullable: false),
                    RuleKey = table.Column<string>(type: "text", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Reason = table.Column<string>(type: "text", nullable: false),
                    EvidenceJson = table.Column<string>(type: "text", nullable: true),
                    SuggestedAction = table.Column<string>(type: "text", nullable: true),
                    DataLimitation = table.Column<string>(type: "text", nullable: true),
                    RelatedActionDefinitionId = table.Column<int>(type: "integer", nullable: true),
                    RelatedTemplateId = table.Column<int>(type: "integer", nullable: true),
                    RelatedMetric = table.Column<string>(type: "text", nullable: true),
                    GeneratedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    HandledById = table.Column<string>(type: "text", nullable: true),
                    HandledAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    HandleNote = table.Column<string>(type: "text", nullable: true),
                    DedupKey = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CareRecommendations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CareRecommendations_CareActionDefinitions_RelatedActionDefi~",
                        column: x => x.RelatedActionDefinitionId,
                        principalTable: "CareActionDefinitions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CareRecommendations_CarePlanTemplates_RelatedTemplateId",
                        column: x => x.RelatedTemplateId,
                        principalTable: "CarePlanTemplates",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CareRecommendations_CarePlans_CarePlanId",
                        column: x => x.CarePlanId,
                        principalTable: "CarePlans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CareRecommendations_CareRecipients_CareRecipientId",
                        column: x => x.CareRecipientId,
                        principalTable: "CareRecipients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CareActionDefinitions_CategoryId_SortOrder",
                table: "CareActionDefinitions",
                columns: new[] { "CategoryId", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_CareActionDefinitions_Code",
                table: "CareActionDefinitions",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CareActionDefinitions_IsSystem_IsActive",
                table: "CareActionDefinitions",
                columns: new[] { "IsSystem", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanTemplateItems_ActionDefinitionId",
                table: "CarePlanTemplateItems",
                column: "ActionDefinitionId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanTemplateItems_CategoryId",
                table: "CarePlanTemplateItems",
                column: "CategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanTemplateItems_TemplateId_OrderIndex",
                table: "CarePlanTemplateItems",
                columns: new[] { "TemplateId", "OrderIndex" });

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanTemplates_Code",
                table: "CarePlanTemplates",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CarePlanTemplates_IsSystem_IsActive",
                table: "CarePlanTemplates",
                columns: new[] { "IsSystem", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_CareRecommendations_CarePlanId_Status",
                table: "CareRecommendations",
                columns: new[] { "CarePlanId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_CareRecommendations_CareRecipientId",
                table: "CareRecommendations",
                column: "CareRecipientId");

            migrationBuilder.CreateIndex(
                name: "IX_CareRecommendations_CareRecipientId_GeneratedAtUtc",
                table: "CareRecommendations",
                columns: new[] { "CareRecipientId", "GeneratedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_CareRecommendations_DedupKey",
                table: "CareRecommendations",
                column: "DedupKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CareRecommendations_RelatedActionDefinitionId",
                table: "CareRecommendations",
                column: "RelatedActionDefinitionId");

            migrationBuilder.CreateIndex(
                name: "IX_CareRecommendations_RelatedTemplateId",
                table: "CareRecommendations",
                column: "RelatedTemplateId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CarePlanTemplateItems");

            migrationBuilder.DropTable(
                name: "CareRecommendations");

            migrationBuilder.DropTable(
                name: "CareActionDefinitions");

            migrationBuilder.DropTable(
                name: "CarePlanTemplates");
        }
    }
}
