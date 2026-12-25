using System.Linq.Expressions;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>پروجکشن‌های مشترک بین سرویس ادمین و سرویس عمومی.</summary>
internal static class AdProjections
{
    /// <summary>پروجکشن کارت آگهی (برای فهرست ادمین و سایت عمومی).</summary>
    public static Expression<Func<AdListing, AdListingListItemDto>> ListItem { get; } = l => new AdListingListItemDto
    {
        Id = l.Id,
        Code = l.Code,
        Slug = l.Slug,
        Title = l.Title,
        Summary = l.Summary,
        Type = l.Type,
        CategoryId = l.CategoryId,
        CategoryTitle = l.Category.Title,
        SubCategoryId = l.SubCategoryId,
        SubCategoryTitle = l.SubCategory != null ? l.SubCategory.Title : null,
        Status = l.Status,
        IsFeatured = l.IsFeatured,
        FeaturedImageUrl = l.FeaturedImageUrl,
        Province = l.Province,
        CityId = l.CityId,
        CityName = l.City != null ? l.City.Name : null,
        CityEnglishSlug = l.City != null ? l.City.EnglishSlug : null,
        Region = l.Region,
        MinSalary = l.EmploymentDetail != null ? l.EmploymentDetail.MinSalary : null,
        MaxSalary = l.EmploymentDetail != null ? l.EmploymentDetail.MaxSalary : null,
        SalaryType = l.EmploymentDetail != null ? l.EmploymentDetail.SalaryType : (AdSalaryType?)null,
        SalaryUnit = l.EmploymentDetail != null ? l.EmploymentDetail.SalaryUnit : null,
        Price = l.EquipmentDetail != null ? l.EquipmentDetail.Price : null,
        CooperationType = l.EmploymentDetail != null ? l.EmploymentDetail.CooperationType : null,
        GenderRequirement = l.EmploymentDetail != null ? l.EmploymentDetail.GenderRequirement : (AdGenderRequirement?)null,
        RequiredCount = l.EmploymentDetail != null ? l.EmploymentDetail.RequiredCount : null,
        CreatedAt = l.CreatedAt,
        PublishedAt = l.PublishedAt,
        ExpiresAt = l.ExpiresAt,
        ViewCount = l.ViewCount,
        ContactRequestCount = l.ContactRequestCount
    };

    /// <summary>پروجکشن کارت آگهی در بخش «آگهی‌های من» (شامل دلیل رد برای نمایش به مالک).</summary>
    public static Expression<Func<AdListing, AdMyListingItemDto>> MyListItem { get; } = l => new AdMyListingItemDto
    {
        Id = l.Id,
        Code = l.Code,
        Slug = l.Slug,
        Title = l.Title,
        Type = l.Type,
        CategoryId = l.CategoryId,
        CategoryTitle = l.Category.Title,
        SubCategoryId = l.SubCategoryId,
        SubCategoryTitle = l.SubCategory != null ? l.SubCategory.Title : null,
        Status = l.Status,
        RejectionReason = l.RejectionReason,
        CityEnglishSlug = l.City != null ? l.City.EnglishSlug : null,
        CreatedAt = l.CreatedAt,
        PublishedAt = l.PublishedAt,
        ExpiresAt = l.ExpiresAt
    };
}
