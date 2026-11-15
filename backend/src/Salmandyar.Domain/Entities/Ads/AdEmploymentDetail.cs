using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// اطلاعات تخصصی آگهی‌های استخدام (1:1 با AdListing).
/// </summary>
public class AdEmploymentDetail
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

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
