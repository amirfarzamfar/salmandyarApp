using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Ads;

public class AdEmploymentDetailInputDto
{
    public string? JobTitle { get; set; }
    public int? RequiredCount { get; set; }
    public AdGenderRequirement GenderRequirement { get; set; } = AdGenderRequirement.Any;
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
    public AdSalaryType SalaryType { get; set; } = AdSalaryType.Negotiable;
    public decimal? MinSalary { get; set; }
    public decimal? MaxSalary { get; set; }
    public AdSalaryUnit? SalaryUnit { get; set; }
    public string? ExtraNotes { get; set; }
}

public class AdCareRecipientDetailInputDto
{
    public AdCareRecipientType RecipientType { get; set; } = AdCareRecipientType.Elderly;
    public AdGenderRequirement Gender { get; set; } = AdGenderRequirement.Any;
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

public class AdServiceDetailInputDto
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

public class AdEquipmentDetailInputDto
{
    public string? ProductName { get; set; }
    public string? Brand { get; set; }
    public string? Model { get; set; }
    public AdEquipmentCondition Condition { get; set; } = AdEquipmentCondition.New;
    public AdEquipmentTransactionType TransactionType { get; set; } = AdEquipmentTransactionType.Sale;
    public decimal? Price { get; set; }
    public bool IsRentable { get; set; }
    public string? RentDuration { get; set; }
    public string? DeliveryTerms { get; set; }
    public string? ExtraNotes { get; set; }
}

public class AdCooperationDetailInputDto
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

public class AdDutyInputDto
{
    public AdDutyType DutyType { get; set; }
    public string? CustomText { get; set; }
}

public class AdImageInputDto
{
    public string Url { get; set; } = string.Empty;
    public string? Alt { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsPrimary { get; set; }
}

public class CreateAdListingDto
{
    public string Title { get; set; } = string.Empty;
    public string? Slug { get; set; }
    public int CategoryId { get; set; }
    public int? SubCategoryId { get; set; }
    public AdType Type { get; set; }
    public int? ServiceDefinitionId { get; set; }
    public string? Summary { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? FeaturedImageUrl { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsContactPhonePublic { get; set; } = true;
    public DateTime? ValidFrom { get; set; }
    public DateTime? ExpiresAt { get; set; }

    public string? Province { get; set; }
    public int? CityId { get; set; }
    public string? Region { get; set; }
    public string? Neighborhood { get; set; }
    public string? ApproximateAddress { get; set; }

    public string? AdvertiserName { get; set; }
    public string? PublicPhone { get; set; }

    /// <summary>نام کاربری بله برای گفت‌وگوی مستقیم با ثبت‌کننده (بدون @).</summary>
    public string? BaleUsername { get; set; }

    public string? InternalContactName { get; set; }
    public string? InternalPhone { get; set; }
    public string? InternalFollowUpName { get; set; }
    public string? InternalExtension { get; set; }
    public string? InternalNotes { get; set; }

    public AdEmploymentDetailInputDto? EmploymentDetail { get; set; }
    public AdCareRecipientDetailInputDto? CareRecipientDetail { get; set; }
    public AdServiceDetailInputDto? ServiceDetail { get; set; }
    public AdEquipmentDetailInputDto? EquipmentDetail { get; set; }
    public AdCooperationDetailInputDto? CooperationDetail { get; set; }

    public List<AdDutyInputDto> Duties { get; set; } = new();
    public List<AdImageInputDto> Images { get; set; } = new();
}

public class UpdateAdListingDto : CreateAdListingDto
{
}

public class AdWorkflowActionDto
{
    public string? Reason { get; set; }
}

public class RenewAdListingDto
{
    public DateTime? NewExpiresAt { get; set; }
    public int? ExtendDays { get; set; }
}

public class DuplicateAdListingDto
{
    public string? NewTitle { get; set; }
}
