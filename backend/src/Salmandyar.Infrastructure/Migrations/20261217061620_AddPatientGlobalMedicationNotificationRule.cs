using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddPatientGlobalMedicationNotificationRule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "GlobalMedicationNotificationsEnabled",
                table: "PatientNotificationProfiles",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "GlobalMedicationNotificationsJson",
                table: "PatientNotificationProfiles",
                type: "character varying(8000)",
                maxLength: 8000,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "GlobalMedicationNotificationsEnabled",
                table: "PatientNotificationProfiles");

            migrationBuilder.DropColumn(
                name: "GlobalMedicationNotificationsJson",
                table: "PatientNotificationProfiles");
        }
    }
}
