using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddServiceNotificationSchedulingFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "AttemptCount",
                table: "ServiceNotificationRecords",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "EventKey",
                table: "ServiceNotificationRecords",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "IdempotencyKey",
                table: "ServiceNotificationRecords",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastAttemptAtUtc",
                table: "ServiceNotificationRecords",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReminderOffsetMinutes",
                table: "ServiceNotificationRecords",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TemplateId",
                table: "ServiceNotificationRecords",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_ServiceNotificationRecords_IdempotencyKey",
                table: "ServiceNotificationRecords",
                column: "IdempotencyKey");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ServiceNotificationRecords_IdempotencyKey",
                table: "ServiceNotificationRecords");

            migrationBuilder.DropColumn(
                name: "AttemptCount",
                table: "ServiceNotificationRecords");

            migrationBuilder.DropColumn(
                name: "EventKey",
                table: "ServiceNotificationRecords");

            migrationBuilder.DropColumn(
                name: "IdempotencyKey",
                table: "ServiceNotificationRecords");

            migrationBuilder.DropColumn(
                name: "LastAttemptAtUtc",
                table: "ServiceNotificationRecords");

            migrationBuilder.DropColumn(
                name: "ReminderOffsetMinutes",
                table: "ServiceNotificationRecords");

            migrationBuilder.DropColumn(
                name: "TemplateId",
                table: "ServiceNotificationRecords");
        }
    }
}
