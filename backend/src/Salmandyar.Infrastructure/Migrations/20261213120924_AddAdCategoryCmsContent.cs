﻿using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Salmandyar.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddAdCategoryCmsContent : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_AdCategories_Slug",
                table: "AdCategories");

            migrationBuilder.AddColumn<string>(
                name: "ColorHex",
                table: "AdCategories",
                type: "character varying(9)",
                maxLength: 9,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ContentHtml",
                table: "AdCategories",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FaqSectionTitle",
                table: "AdCategories",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "IntroHtml",
                table: "AdCategories",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsFeatured",
                table: "AdCategories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "OgDescription",
                table: "AdCategories",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OgImageUrl",
                table: "AdCategories",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OgTitle",
                table: "AdCategories",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OutroHtml",
                table: "AdCategories",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PageTemplate",
                table: "AdCategories",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ShowFilters",
                table: "AdCategories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "ShowInMenu",
                table: "AdCategories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "ShowListingCount",
                table: "AdCategories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "ShowSubCategories",
                table: "AdCategories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            // دسته‌های موجود باید به‌صورت پیش‌فرض نمایش داده شوند (منطبق با مقدار پیش‌فرض موجودیت).
            migrationBuilder.Sql(
                "UPDATE \"AdCategories\" SET \"ShowInMenu\" = true, \"ShowSubCategories\" = true, \"ShowListingCount\" = true, \"ShowFilters\" = true;");

            migrationBuilder.CreateIndex(
                name: "IX_AdCategories_ParentId_Slug",
                table: "AdCategories",
                columns: new[] { "ParentId", "Slug" },
                unique: true,
                filter: "\"ParentId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_AdCategories_Slug",
                table: "AdCategories",
                column: "Slug",
                unique: true,
                filter: "\"ParentId\" IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_AdCategories_ParentId_Slug",
                table: "AdCategories");

            migrationBuilder.DropIndex(
                name: "IX_AdCategories_Slug",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "ColorHex",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "ContentHtml",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "FaqSectionTitle",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "IntroHtml",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "IsFeatured",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "OgDescription",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "OgImageUrl",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "OgTitle",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "OutroHtml",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "PageTemplate",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "ShowFilters",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "ShowInMenu",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "ShowListingCount",
                table: "AdCategories");

            migrationBuilder.DropColumn(
                name: "ShowSubCategories",
                table: "AdCategories");

            migrationBuilder.CreateIndex(
                name: "IX_AdCategories_Slug",
                table: "AdCategories",
                column: "Slug",
                unique: true);
        }
    }
}
