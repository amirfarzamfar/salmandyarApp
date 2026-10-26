using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddServiceLandingOverrides : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ServiceLandingOverrides",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Slug = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    LongDescription = table.Column<string>(type: "text", nullable: true),
                    HeroImageUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    OgImageUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    TwitterImageUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    MetaTitle = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    MetaDescription = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    PrimaryKeyword = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    SecondaryKeywordsJson = table.Column<string>(type: "text", nullable: true),
                    CanonicalUrl = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    VideoPresentationUrl = table.Column<string>(type: "text", nullable: true),
                    PrimaryCtaText = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    PrimaryCtaLink = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    StartingPrice = table.Column<decimal>(type: "numeric", nullable: true),
                    PriceRangeText = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    IsFeatured = table.Column<bool>(type: "boolean", nullable: true),
                    ShowInHomePage = table.Column<bool>(type: "boolean", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: true),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: true),
                    BenefitsJson = table.Column<string>(type: "text", nullable: true),
                    TargetPatientsJson = table.Column<string>(type: "text", nullable: true),
                    CoverageAreasJson = table.Column<string>(type: "text", nullable: true),
                    TestimonialsJson = table.Column<string>(type: "text", nullable: true),
                    SeoSectionsJson = table.Column<string>(type: "text", nullable: true),
                    FaqsJson = table.Column<string>(type: "text", nullable: true),
                    RelatedServicesSlugsJson = table.Column<string>(type: "text", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ServiceLandingOverrides", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ServiceLandingOverrides_Slug",
                table: "ServiceLandingOverrides",
                column: "Slug",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ServiceLandingOverrides");
        }
    }
}
