using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSmsNotificationModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "RecipientName",
                table: "NotificationDeliveryLogs",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "SmsNotificationRules",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    EventKey = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    DisplayName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    IsEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    SmsTemplate = table.Column<string>(type: "text", nullable: false),
                    RecipientRolesJson = table.Column<string>(type: "text", nullable: false),
                    RecipientUserIdsJson = table.Column<string>(type: "text", nullable: false),
                    ManualRecipientsJson = table.Column<string>(type: "text", nullable: false),
                    TriggerRolesJson = table.Column<string>(type: "text", nullable: false),
                    MaxRecipients = table.Column<int>(type: "integer", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedByUserId = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SmsNotificationRules", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SmsNotificationRules_EventKey",
                table: "SmsNotificationRules",
                column: "EventKey",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SmsNotificationRules");

            migrationBuilder.DropColumn(
                name: "RecipientName",
                table: "NotificationDeliveryLogs");
        }
    }
}
