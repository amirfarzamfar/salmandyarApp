using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMedicationNotificationBatching : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "MedicationBatchingDelayMinutes",
                table: "PatientNotificationProfiles",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "MedicationBatchingEnabled",
                table: "PatientNotificationProfiles",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "MedicationBatchingTemplate",
                table: "PatientNotificationProfiles",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "MedicationBatchingWindowMinutes",
                table: "PatientNotificationProfiles",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "BatchId",
                table: "MedicationNotificationRecords",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsGlobalRule",
                table: "MedicationNotificationRecords",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "MedicationNotificationBatches",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CareRecipientId = table.Column<int>(type: "integer", nullable: false),
                    EventKey = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Channel = table.Column<int>(type: "integer", nullable: false),
                    RecipientType = table.Column<int>(type: "integer", nullable: false),
                    RecipientUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true),
                    RecipientDisplayName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    RecipientPhoneNumber = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    RecipientEmail = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    Message = table.Column<string>(type: "text", nullable: false),
                    SlotStartUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ScheduledSendAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    MedicationCount = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    BatchKey = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: false),
                    AttemptCount = table.Column<int>(type: "integer", nullable: false),
                    SentAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    FailedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ErrorMessage = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MedicationNotificationBatches", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MedicationNotificationBatches_AspNetUsers_RecipientUserId",
                        column: x => x.RecipientUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_MedicationNotificationBatches_CareRecipients_CareRecipientId",
                        column: x => x.CareRecipientId,
                        principalTable: "CareRecipients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MedicationNotificationRecords_BatchId",
                table: "MedicationNotificationRecords",
                column: "BatchId");

            migrationBuilder.CreateIndex(
                name: "IX_MedicationNotificationBatches_BatchKey",
                table: "MedicationNotificationBatches",
                column: "BatchKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MedicationNotificationBatches_CareRecipientId",
                table: "MedicationNotificationBatches",
                column: "CareRecipientId");

            migrationBuilder.CreateIndex(
                name: "IX_MedicationNotificationBatches_RecipientUserId",
                table: "MedicationNotificationBatches",
                column: "RecipientUserId");

            migrationBuilder.CreateIndex(
                name: "IX_MedicationNotificationBatches_Status_ScheduledSendAt",
                table: "MedicationNotificationBatches",
                columns: new[] { "Status", "ScheduledSendAt" });

            migrationBuilder.AddForeignKey(
                name: "FK_MedicationNotificationRecords_MedicationNotificationBatches~",
                table: "MedicationNotificationRecords",
                column: "BatchId",
                principalTable: "MedicationNotificationBatches",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MedicationNotificationRecords_MedicationNotificationBatches~",
                table: "MedicationNotificationRecords");

            migrationBuilder.DropTable(
                name: "MedicationNotificationBatches");

            migrationBuilder.DropIndex(
                name: "IX_MedicationNotificationRecords_BatchId",
                table: "MedicationNotificationRecords");

            migrationBuilder.DropColumn(
                name: "MedicationBatchingDelayMinutes",
                table: "PatientNotificationProfiles");

            migrationBuilder.DropColumn(
                name: "MedicationBatchingEnabled",
                table: "PatientNotificationProfiles");

            migrationBuilder.DropColumn(
                name: "MedicationBatchingTemplate",
                table: "PatientNotificationProfiles");

            migrationBuilder.DropColumn(
                name: "MedicationBatchingWindowMinutes",
                table: "PatientNotificationProfiles");

            migrationBuilder.DropColumn(
                name: "BatchId",
                table: "MedicationNotificationRecords");

            migrationBuilder.DropColumn(
                name: "IsGlobalRule",
                table: "MedicationNotificationRecords");
        }
    }
}
