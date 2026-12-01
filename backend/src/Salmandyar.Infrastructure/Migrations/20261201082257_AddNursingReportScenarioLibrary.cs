using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddNursingReportScenarioLibrary : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Code",
                table: "ReportItem",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "InputType",
                table: "ReportItem",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "ScenarioId",
                table: "ReportItem",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Unit",
                table: "ReportItem",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Code",
                table: "ReportCategory",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "ReportScenario",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Code = table.Column<string>(type: "text", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    GroupKey = table.Column<string>(type: "text", nullable: false),
                    GroupTitle = table.Column<string>(type: "text", nullable: false),
                    Order = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReportScenario", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ReportItem_Code",
                table: "ReportItem",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReportItem_ScenarioId",
                table: "ReportItem",
                column: "ScenarioId");

            migrationBuilder.CreateIndex(
                name: "IX_ReportCategory_Code",
                table: "ReportCategory",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReportScenario_Code",
                table: "ReportScenario",
                column: "Code",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_ReportItem_ReportScenario_ScenarioId",
                table: "ReportItem",
                column: "ScenarioId",
                principalTable: "ReportScenario",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ReportItem_ReportScenario_ScenarioId",
                table: "ReportItem");

            migrationBuilder.DropTable(
                name: "ReportScenario");

            migrationBuilder.DropIndex(
                name: "IX_ReportItem_Code",
                table: "ReportItem");

            migrationBuilder.DropIndex(
                name: "IX_ReportItem_ScenarioId",
                table: "ReportItem");

            migrationBuilder.DropIndex(
                name: "IX_ReportCategory_Code",
                table: "ReportCategory");

            migrationBuilder.DropColumn(
                name: "Code",
                table: "ReportItem");

            migrationBuilder.DropColumn(
                name: "InputType",
                table: "ReportItem");

            migrationBuilder.DropColumn(
                name: "ScenarioId",
                table: "ReportItem");

            migrationBuilder.DropColumn(
                name: "Unit",
                table: "ReportItem");

            migrationBuilder.DropColumn(
                name: "Code",
                table: "ReportCategory");
        }
    }
}
