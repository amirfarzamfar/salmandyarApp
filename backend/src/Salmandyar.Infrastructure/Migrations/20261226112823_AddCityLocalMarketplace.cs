using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddCityLocalMarketplace : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CityDescription",
                table: "CityServices",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CityTitle",
                table: "CityServices",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CoveredAreaNamesJson",
                table: "CityServices",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DisplayOrder",
                table: "CityServices",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "IconName",
                table: "CityServices",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ImageUrl",
                table: "CityServices",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsFeatured",
                table: "CityServices",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "LandingUrl",
                table: "CityServices",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "MaxPrice",
                table: "CityServices",
                type: "numeric",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "MinPrice",
                table: "CityServices",
                type: "numeric",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PriceSource",
                table: "CityServices",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PriceUnit",
                table: "CityServices",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "PriceUpdatedAt",
                table: "CityServices",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RequestUrl",
                table: "CityServices",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ServiceType",
                table: "CityServices",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowPricePublicly",
                table: "CityServices",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "AcceptsAdListings",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "AcceptsNurseRecruitment",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "AcceptsServiceRequests",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "AdOnlyMarket",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "CtaButtonsJson",
                table: "Cities",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GrowthSettingsJson",
                table: "Cities",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroDescription",
                table: "Cities",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroPrimaryButtonText",
                table: "Cities",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroPrimaryButtonUrl",
                table: "Cities",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroSecondaryButtonText",
                table: "Cities",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroSecondaryButtonUrl",
                table: "Cities",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroSubtitle",
                table: "Cities",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroTitle",
                table: "Cities",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsNoFollow",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsNoIndex",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "MarketStatus",
                table: "Cities",
                type: "text",
                nullable: false,
                defaultValue: "Planning");

            migrationBuilder.AddColumn<string>(
                name: "OgDescription",
                table: "Cities",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OgTitle",
                table: "Cities",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PageSectionsJson",
                table: "Cities",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ProvidesDispatchedServices",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "PublishStatus",
                table: "Cities",
                type: "text",
                nullable: false,
                defaultValue: "Published");

            migrationBuilder.AddColumn<DateTime>(
                name: "PublishedAt",
                table: "Cities",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SectionSettingsJson",
                table: "Cities",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowCityAds",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowCityServices",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowHeroPrimaryButton",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowHeroSecondaryButton",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowHeroStats",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowInPublicList",
                table: "Cities",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "TrustSectionJson",
                table: "Cities",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TwitterCardType",
                table: "Cities",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TwitterImageUrl",
                table: "Cities",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CityAreas",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CityId = table.Column<int>(type: "integer", nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Neighborhood = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    Slug = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    Description = table.Column<string>(type: "text", nullable: true),
                    IsCovered = table.Column<bool>(type: "boolean", nullable: false),
                    SupportsDispatch = table.Column<bool>(type: "boolean", nullable: false),
                    ServicesJson = table.Column<string>(type: "text", nullable: true),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CityAreas", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CityAreas_Cities_CityId",
                        column: x => x.CityId,
                        principalTable: "Cities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Cities_PublishStatus",
                table: "Cities",
                column: "PublishStatus");

            migrationBuilder.CreateIndex(
                name: "IX_CityAreas_CityId_Name",
                table: "CityAreas",
                columns: new[] { "CityId", "Name" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CityAreas");

            migrationBuilder.DropIndex(
                name: "IX_Cities_PublishStatus",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "CityDescription",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "CityTitle",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "CoveredAreaNamesJson",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "DisplayOrder",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "IconName",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "ImageUrl",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "IsFeatured",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "LandingUrl",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "MaxPrice",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "MinPrice",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "PriceSource",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "PriceUnit",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "PriceUpdatedAt",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "RequestUrl",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "ServiceType",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "ShowPricePublicly",
                table: "CityServices");

            migrationBuilder.DropColumn(
                name: "AcceptsAdListings",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "AcceptsNurseRecruitment",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "AcceptsServiceRequests",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "AdOnlyMarket",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "CtaButtonsJson",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "GrowthSettingsJson",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "HeroDescription",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "HeroPrimaryButtonText",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "HeroPrimaryButtonUrl",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "HeroSecondaryButtonText",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "HeroSecondaryButtonUrl",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "HeroSubtitle",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "HeroTitle",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "IsNoFollow",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "IsNoIndex",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "MarketStatus",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "OgDescription",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "OgTitle",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "PageSectionsJson",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "ProvidesDispatchedServices",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "PublishStatus",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "PublishedAt",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "SectionSettingsJson",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "ShowCityAds",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "ShowCityServices",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "ShowHeroPrimaryButton",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "ShowHeroSecondaryButton",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "ShowHeroStats",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "ShowInPublicList",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "TrustSectionJson",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "TwitterCardType",
                table: "Cities");

            migrationBuilder.DropColumn(
                name: "TwitterImageUrl",
                table: "Cities");
        }
    }
}
