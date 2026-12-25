using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Ads;

public class AdListingQueryDto
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public int? CategoryId { get; set; }
    public int? SubCategoryId { get; set; }
    public AdType? Type { get; set; }
    public AdStatus? Status { get; set; }
    public string? Province { get; set; }
    public int? CityId { get; set; }
    public string? Region { get; set; }
    public bool? IsFeatured { get; set; }
    public AdBaleDeliveryStatus? BaleStatus { get; set; }
    public DateTime? CreatedFrom { get; set; }
    public DateTime? CreatedTo { get; set; }
    public int? ServiceDefinitionId { get; set; }
    public string? SortBy { get; set; }
    public bool SortDescending { get; set; } = true;
}

public class AdPublicQueryDto
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public int? CategoryId { get; set; }
    public int? SubCategoryId { get; set; }
    public AdType? Type { get; set; }
    public string? Province { get; set; }
    public int? CityId { get; set; }
    public string? Region { get; set; }
    public decimal? MinSalary { get; set; }
    public decimal? MaxSalary { get; set; }
    public AdCooperationType? CooperationType { get; set; }
    public AdGenderRequirement? GenderRequirement { get; set; }
    public string? WorkExperience { get; set; }
    public DateTime? PublishedFrom { get; set; }
    public bool? IsFeatured { get; set; }
    public string? SortBy { get; set; }
    public bool SortDescending { get; set; } = true;
}

public class AdListingListItemDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public AdType Type { get; set; }
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public int? SubCategoryId { get; set; }
    public string? SubCategoryTitle { get; set; }
    public AdStatus Status { get; set; }
    public bool IsFeatured { get; set; }
    public string? FeaturedImageUrl { get; set; }
    public string? Province { get; set; }
    public int? CityId { get; set; }
    public string? CityName { get; set; }
    public string? CityEnglishSlug { get; set; }
    public string? Region { get; set; }

    public decimal? MinSalary { get; set; }
    public decimal? MaxSalary { get; set; }
    public AdSalaryType? SalaryType { get; set; }
    public AdSalaryUnit? SalaryUnit { get; set; }
    public decimal? Price { get; set; }
    public AdCooperationType? CooperationType { get; set; }
    public AdGenderRequirement? GenderRequirement { get; set; }
    public int? RequiredCount { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }

    public int ViewCount { get; set; }
    public int ContactRequestCount { get; set; }

    public AdBaleDeliveryStatus BaleStatus { get; set; }
    public int PublicationCount { get; set; }
}

public class AdImageDto
{
    public Guid Id { get; set; }
    public string Url { get; set; } = string.Empty;
    public string? Alt { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsPrimary { get; set; }
}

public class AdDutyDto
{
    public Guid Id { get; set; }
    public AdDutyType DutyType { get; set; }
    public string? CustomText { get; set; }
}

public class AdStatusHistoryDto
{
    public Guid Id { get; set; }
    public AdStatus? FromStatus { get; set; }
    public AdStatus ToStatus { get; set; }
    public string? Reason { get; set; }
    public string? ActorUserId { get; set; }
    public string? ActorName { get; set; }
    public AdStatusChangedBy ChangedBy { get; set; }
    public DateTime ChangedAt { get; set; }
}

public class AdEmploymentDetailDto
{
    public string? JobTitle { get; set; }
    public int? RequiredCount { get; set; }
    public AdGenderRequirement GenderRequirement { get; set; }
    public int? MinAge { get; set; }
    public int? MaxAge { get; set; }
    public string? EducationLevel { get; set; }
    public string? FieldOfStudy { get; set; }
    public string? ProfessionalCertificate { get; set; }
    public string? WorkExperience { get; set; }
    public string? Skills { get; set; }
    public AdCooperationType? CooperationType { get; set; }
    public string? WorkingDays { get; set; }
    public string? ShiftStartTime { get; set; }
    public string? ShiftEndTime { get; set; }
    public bool AccommodationProvided { get; set; }
    public bool InsuranceProvided { get; set; }
    public string? Benefits { get; set; }
    public AdSalaryType SalaryType { get; set; }
    public decimal? MinSalary { get; set; }
    public decimal? MaxSalary { get; set; }
    public AdSalaryUnit? SalaryUnit { get; set; }
    public string? ExtraNotes { get; set; }
}

public class AdCareRecipientDetailDto
{
    public AdCareRecipientType RecipientType { get; set; }
    public AdGenderRequirement Gender { get; set; }
    public int? ApproximateAge { get; set; }
    public AdConsciousnessLevel? ConsciousnessLevel { get; set; }
    public AdMobilityStatus? MobilityStatus { get; set; }
    public bool CanWalk { get; set; }
    public bool NeedsWheelchair { get; set; }
    public bool NeedsBedCare { get; set; }
    public bool NeedsDiaper { get; set; }
    public string? NutritionStatus { get; set; }
    public string? CognitiveStatus { get; set; }
    public bool HasAlzheimerOrDementia { get; set; }
    public bool NeedsNightCare { get; set; }
    public bool NeedsSpecializedCare { get; set; }
    public int? RecipientCount { get; set; }
    public string? ExtraNotes { get; set; }
}

public class AdServiceDetailDto
{
    public string? ServiceType { get; set; }
    public AdServicePlace? ServicePlace { get; set; }
    public DateTime? RequiredDate { get; set; }
    public string? RequiredTime { get; set; }
    public int? SessionCount { get; set; }
    public string? PatientStatus { get; set; }
    public string? RequiredEquipment { get; set; }
    public AdPaymentType? PaymentType { get; set; }
    public string? ExtraNotes { get; set; }
}

public class AdEquipmentDetailDto
{
    public string? ProductName { get; set; }
    public string? Brand { get; set; }
    public string? Model { get; set; }
    public AdEquipmentCondition Condition { get; set; }
    public AdEquipmentTransactionType TransactionType { get; set; }
    public decimal? Price { get; set; }
    public bool IsRentable { get; set; }
    public string? RentDuration { get; set; }
    public string? DeliveryTerms { get; set; }
    public string? ExtraNotes { get; set; }
}

public class AdCooperationDetailDto
{
    public string? CenterName { get; set; }
    public string? CenterType { get; set; }
    public string? LicenseNumber { get; set; }
    public string? CooperationKind { get; set; }
    public string? ActivityScope { get; set; }
    public string? ServicesOffered { get; set; }
    public int? Capacity { get; set; }
    public string? ContactPhone { get; set; }
    public string? Website { get; set; }
    public string? ExtraNotes { get; set; }
}

/// <summary>
/// جزئیات کامل آگهی برای پنل ادمین (شامل اطلاعات تماس داخلی).
/// </summary>
public class AdListingDetailsDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string Description { get; set; } = string.Empty;
    public AdType Type { get; set; }
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public int? SubCategoryId { get; set; }
    public string? SubCategoryTitle { get; set; }
    public int? ServiceDefinitionId { get; set; }
    public string? ServiceDefinitionTitle { get; set; }
    public string? FeaturedImageUrl { get; set; }
    public AdStatus Status { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsContactPhonePublic { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime? ValidFrom { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? LastRenewedAt { get; set; }
    public int RenewCount { get; set; }
    public string? Province { get; set; }
    public int? CityId { get; set; }
    public string? CityName { get; set; }
    public string? Region { get; set; }
    public string? Neighborhood { get; set; }
    public string? ApproximateAddress { get; set; }

    public string? AdvertiserName { get; set; }
    public string? PublicPhone { get; set; }
    public string? BaleUsername { get; set; }

    public string? InternalContactName { get; set; }
    public string? InternalPhone { get; set; }
    public string? InternalFollowUpName { get; set; }
    public string? InternalExtension { get; set; }
    public string? InternalNotes { get; set; }

    public int ViewCount { get; set; }
    public int ContactRequestCount { get; set; }
    public bool IsDeleted { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string? CreatedByUserId { get; set; }

    public AdEmploymentDetailDto? EmploymentDetail { get; set; }
    public AdCareRecipientDetailDto? CareRecipientDetail { get; set; }
    public AdServiceDetailDto? ServiceDetail { get; set; }
    public AdEquipmentDetailDto? EquipmentDetail { get; set; }
    public AdCooperationDetailDto? CooperationDetail { get; set; }

    public List<AdDutyDto> Duties { get; set; } = new();
    public List<AdImageDto> Images { get; set; } = new();
    public List<AdStatusHistoryDto> StatusHistory { get; set; } = new();
}

/// <summary>
/// جزئیات عمومی آگهی برای صفحه سایت (بدون اطلاعات تماس داخلی).
/// </summary>
public class AdPublicListingDetailDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string Description { get; set; } = string.Empty;
    public AdType Type { get; set; }
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public string CategorySlug { get; set; } = string.Empty;
    public int? SubCategoryId { get; set; }
    public string? SubCategoryTitle { get; set; }
    public string? FeaturedImageUrl { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsContactPhonePublic { get; set; }
    /// <summary>آگهی راه تماس مستقیم دارد یا نه (بدون افشای مقدار؛ برای تصمیم‌گیری در حالت مهمان).</summary>
    public bool HasDirectContact { get; set; }
    public string? PublicPhone { get; set; }
    public string? AdvertiserName { get; set; }
    public string? BaleUsername { get; set; }
    public string? Province { get; set; }
    public int? CityId { get; set; }
    public string? CityName { get; set; }
    public string? CityEnglishSlug { get; set; }
    public string? Region { get; set; }
    public string? Neighborhood { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public int ViewCount { get; set; }

    public AdEmploymentDetailDto? EmploymentDetail { get; set; }
    public AdCareRecipientDetailDto? CareRecipientDetail { get; set; }
    public AdServiceDetailDto? ServiceDetail { get; set; }
    public AdEquipmentDetailDto? EquipmentDetail { get; set; }
    public AdCooperationDetailDto? CooperationDetail { get; set; }

    public List<AdDutyDto> Duties { get; set; } = new();
    public List<AdImageDto> Images { get; set; } = new();
    public List<AdListingListItemDto> RelatedListings { get; set; } = new();
}
