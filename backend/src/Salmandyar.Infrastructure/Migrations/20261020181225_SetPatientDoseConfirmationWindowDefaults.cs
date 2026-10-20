using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class SetPatientDoseConfirmationWindowDefaults : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // The patient confirmation window is now one hour before and one hour
            // after the scheduled dose time (this table holds a single settings row).
            migrationBuilder.Sql(
                """
                UPDATE "MedicationAlertSettings"
                SET "AllowEarlyConfirmationMinutes" = 60,
                    "AllowLateConfirmationMinutes" = 60;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
                UPDATE "MedicationAlertSettings"
                SET "AllowEarlyConfirmationMinutes" = 30,
                    "AllowLateConfirmationMinutes" = 120;
                """);
        }
    }
}
