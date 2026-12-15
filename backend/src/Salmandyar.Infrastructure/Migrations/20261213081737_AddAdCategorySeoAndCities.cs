﻿using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddAdCategorySeoAndCities : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CanonicalUrl",
                table: "AdCategories",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CoverImageAlt",
                table: "AdCategories",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CoverImageUrl",
                table: "AdCategories",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "H1",
                table: "AdCategories",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsIndexable",
                table: "AdCategories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsPublished",
                table: "AdCategories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "LandingLayoutJson",
                table: "AdCategories",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastReviewedAt",
                table: "AdCategories",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameEn",
                table: "AdCategories",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PrimaryKeyword",
                table: "AdCategories",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "PublishedAt",
                table: "AdCategories",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReviewerName",
                table: "AdCategories",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SchemaType",
                table: "AdCategories",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SecondaryKeywordsJson",
                table: "AdCategories",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowInSitemap",
                table: "AdCategories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            // دسته‌های موجود باید به‌صورت پیش‌فرض منتشرشده/ایندکس‌شدنی باقی بمانند.
            migrationBuilder.Sql(
                "UPDATE \"AdCategories\" SET \"IsIndexable\" = true, \"IsPublished\" = true, \"ShowInSitemap\" = true, \"PublishedAt\" = COALESCE(\"PublishedAt\", \"CreatedAt\");");

            migrationBuilder.CreateTable(
                name: "AdCategoryCities",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    AdCategoryId = table.Column<int>(type: "integer", nullable: false),
                    CityId = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AdCategoryCities", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AdCategoryCities_AdCategories_AdCategoryId",
                        column: x => x.AdCategoryId,
                        principalTable: "AdCategories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AdCategoryCities_Cities_CityId",
                        column: x => x.CityId,
                        principalTable: "Cities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AdCategoryCities_AdCategoryId_CityId",
                table: "AdCategoryCities",
                columns: new[] { "AdCategoryId", "CityId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AdCategoryCities_CityId",
                table: "AdCategoryCities",
                column: "CityId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AdCategoryCities");

            migrationBuilder.DropColumn(
                name: "CanonicalUrl",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "CoverImageAlt",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "CoverImageUrl",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "H1",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "IsIndexable",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "IsPublished",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "LandingLayoutJson",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "LastReviewedAt",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "NameEn",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "PrimaryKeyword",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "PublishedAt",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "ReviewerName",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "SchemaType",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "SecondaryKeywordsJson",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "ShowInSitemap",
                table: "AdCategories");
        }
    }
}
