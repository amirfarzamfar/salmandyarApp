using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMedicationScheduleSlotsAndDoseUnit : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<decimal>(
                name: "TotalQuantity",
                table: "PatientMedications",
                type: "numeric(18,3)",
                precision: 18,
                scale: 3,
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AlterColumn<decimal>(
                name: "DoseQuantity",
                table: "PatientMedications",
                type: "numeric(18,3)",
                precision: 18,
                scale: 3,
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AddColumn<string>(
                name: "Unit",
                table: "PatientMedications",
                type: "text",
                nullable: true);

            migrationBuilder.AlterColumn<decimal>(
                name: "QuantityChanged",
                table: "MedicationInventoryTransactions",
                type: "numeric(18,3)",
                precision: 18,
                scale: 3,
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AlterColumn<decimal>(
                name: "QuantityBefore",
                table: "MedicationInventoryTransactions",
                type: "numeric(18,3)",
                precision: 18,
                scale: 3,
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AlterColumn<decimal>(
                name: "QuantityAfter",
                table: "MedicationInventoryTransactions",
                type: "numeric(18,3)",
                precision: 18,
                scale: 3,
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AlterColumn<decimal>(
                name: "AppliedInventoryQuantity",
                table: "MedicationDoses",
                type: "numeric(18,3)",
                precision: 18,
                scale: 3,
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AddColumn<decimal>(
                name: "DoseAmount",
                table: "MedicationDoses",
                type: "numeric(18,3)",
                precision: 18,
                scale: 3,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "DoseUnit",
                table: "MedicationDoses",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "MedicationScheduleSlots",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    PatientMedicationId = table.Column<int>(type: "integer", nullable: false),
                    DayOfWeek = table.Column<int>(type: "integer", nullable: true),
                    TimeOfDay = table.Column<TimeSpan>(type: "interval", nullable: false),
                    DoseAmount = table.Column<decimal>(type: "numeric(18,3)", precision: 18, scale: 3, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MedicationScheduleSlots", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MedicationScheduleSlots_PatientMedications_PatientMedicatio~",
                        column: x => x.PatientMedicationId,
                        principalTable: "PatientMedications",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MedicationScheduleSlots_PatientMedicationId_DayOfWeek_TimeO~",
                table: "MedicationScheduleSlots",
                columns: new[] { "PatientMedicationId", "DayOfWeek", "TimeOfDay" },
                unique: true);

            // بکفیل: برای داروهای موجود که اسلات زمان‌بندی ندارند، از ساعت‌های مصرف فعلی (FrequencyDetail)
            // اسلات ساخته می‌شود تا دوز هر نوبت در کاردکس قابل‌نمایش و ویرایش باشد.
            // دوز پایهٔ هر اسلات = مقدار مصرف فعلی هر نوبت (DoseQuantity).
            migrationBuilder.Sql(@"
                INSERT INTO ""MedicationScheduleSlots""
                    (""PatientMedicationId"", ""DayOfWeek"", ""TimeOfDay"", ""DoseAmount"", ""IsActive"", ""CreatedAt"")
                SELECT m.""Id"", NULL, (t.time_text)::time::interval,
                       COALESCE(NULLIF(m.""DoseQuantity"", 0), 1), TRUE, NOW()
                FROM ""PatientMedications"" m
                CROSS JOIN LATERAL unnest(string_to_array(m.""FrequencyDetail"", ',')) AS t(time_text)
                WHERE m.""FrequencyType"" = 0
                  AND m.""FrequencyDetail"" IS NOT NULL
                  AND t.time_text ~ '^\d{1,2}:\d{2}$'
                ON CONFLICT DO NOTHING;
            ");

            // بکفیل داروهای هفتگی/روزهای مشخص (فرمت «روزها|ساعت‌ها»).
            migrationBuilder.Sql(@"
                INSERT INTO ""MedicationScheduleSlots""
                    (""PatientMedicationId"", ""DayOfWeek"", ""TimeOfDay"", ""DoseAmount"", ""IsActive"", ""CreatedAt"")
                SELECT m.""Id"", d.day_text::int, (t.time_text)::time::interval,
                       COALESCE(NULLIF(m.""DoseQuantity"", 0), 1), TRUE, NOW()
                FROM ""PatientMedications"" m
                CROSS JOIN LATERAL unnest(string_to_array(split_part(m.""FrequencyDetail"", '|', 1), ',')) AS d(day_text)
                CROSS JOIN LATERAL unnest(string_to_array(split_part(m.""FrequencyDetail"", '|', 2), ',')) AS t(time_text)
                WHERE m.""FrequencyType"" IN (1, 4)
                  AND m.""FrequencyDetail"" LIKE '%|%'
                  AND d.day_text ~ '^\d$'
                  AND t.time_text ~ '^\d{1,2}:\d{2}$'
                ON CONFLICT DO NOTHING;
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MedicationScheduleSlots");

            migrationBuilder.DropColumn(
                name: "Unit",
                table: "PatientMedications");

            migrationBuilder.DropColumn(
                name: "DoseAmount",
                table: "MedicationDoses");

            migrationBuilder.DropColumn(
                name: "DoseUnit",
                table: "MedicationDoses");

            migrationBuilder.AlterColumn<int>(
                name: "TotalQuantity",
                table: "PatientMedications",
                type: "integer",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(18,3)",
                oldPrecision: 18,
                oldScale: 3);

            migrationBuilder.AlterColumn<int>(
                name: "DoseQuantity",
                table: "PatientMedications",
                type: "integer",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(18,3)",
                oldPrecision: 18,
                oldScale: 3);

            migrationBuilder.AlterColumn<int>(
                name: "QuantityChanged",
                table: "MedicationInventoryTransactions",
                type: "integer",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(18,3)",
                oldPrecision: 18,
                oldScale: 3);

            migrationBuilder.AlterColumn<int>(
                name: "QuantityBefore",
                table: "MedicationInventoryTransactions",
                type: "integer",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(18,3)",
                oldPrecision: 18,
                oldScale: 3);

            migrationBuilder.AlterColumn<int>(
                name: "QuantityAfter",
                table: "MedicationInventoryTransactions",
                type: "integer",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(18,3)",
                oldPrecision: 18,
                oldScale: 3);

            migrationBuilder.AlterColumn<int>(
                name: "AppliedInventoryQuantity",
                table: "MedicationDoses",
                type: "integer",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "numeric(18,3)",
                oldPrecision: 18,
                oldScale: 3);
        }
    }
}
