using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddServiceNotificationTemplatesAndCustomRecipients : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "EmailSubject",
                table: "ServiceNotificationRecords",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RecipientEmail",
                table: "ServiceNotificationRecords",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RecipientPhoneNumber",
                table: "ServiceNotificationRecords",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RecipientRole",
                table: "ServiceNotificationRecords",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "ServiceNotificationTemplates",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Name = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: true),
                    Channel = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Message = table.Column<string>(type: "text", nullable: false),
                    EmailSubject = table.Column<string>(type: "text", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedById = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ServiceNotificationTemplates", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ServiceNotificationTemplates_AspNetUsers_CreatedById",
                        column: x => x.CreatedById,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "ServiceNotificationTemplateRecipients",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TemplateId = table.Column<int>(type: "integer", nullable: false),
                    DisplayName = table.Column<string>(type: "text", nullable: false),
                    Role = table.Column<string>(type: "text", nullable: true),
                    PhoneNumber = table.Column<string>(type: "text", nullable: true),
                    Email = table.Column<string>(type: "text", nullable: true),
                    UserId = table.Column<string>(type: "text", nullable: true),
                    RecipientType = table.Column<int>(type: "integer", nullable: false),
                    OrderIndex = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ServiceNotificationTemplateRecipients", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ServiceNotificationTemplateRecipients_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_ServiceNotificationTemplateRecipients_ServiceNotificationTe~",
                        column: x => x.TemplateId,
                        principalTable: "ServiceNotificationTemplates",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ServiceNotificationTemplateRecipients_TemplateId",
                table: "ServiceNotificationTemplateRecipients",
                column: "TemplateId");

            migrationBuilder.CreateIndex(
                name: "IX_ServiceNotificationTemplateRecipients_UserId",
                table: "ServiceNotificationTemplateRecipients",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_ServiceNotificationTemplates_CreatedById",
                table: "ServiceNotificationTemplates",
                column: "CreatedById");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ServiceNotificationTemplateRecipients");

            migrationBuilder.DropTable(
                name: "ServiceNotificationTemplates");

            migrationBuilder.DropColumn(
                name: "EmailSubject",
                table: "ServiceNotificationRecords");

            migrationBuilder.DropColumn(
                name: "RecipientEmail",
                table: "ServiceNotificationRecords");

            migrationBuilder.DropColumn(
                name: "RecipientPhoneNumber",
                table: "ServiceNotificationRecords");

            migrationBuilder.DropColumn(
                name: "RecipientRole",
                table: "ServiceNotificationRecords");
        }
    }
}
