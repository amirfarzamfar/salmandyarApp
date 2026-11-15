using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Ads;

/// <summary>فرم عمومی درخواست ارتباط با آگهی‌دهنده.</summary>
public class CreateAdContactRequestDto
{
    public Guid AdListingId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string? Message { get; set; }
    /// <summary>فیلد تله‌ی ضد اسپم؛ باید خالی بماند.</summary>
    public string? Honeypot { get; set; }
}

public class AdContactRequestQueryDto
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public Guid? AdListingId { get; set; }
    public AdContactRequestStatus? Status { get; set; }
    public DateTime? CreatedFrom { get; set; }
    public DateTime? CreatedTo { get; set; }
    public string? SortBy { get; set; }
    public bool SortDescending { get; set; } = true;
}

public class AdContactRequestDto
{
    public Guid Id { get; set; }
    public Guid AdListingId { get; set; }
    public string AdCode { get; set; } = string.Empty;
    public string AdTitle { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string? Message { get; set; }
    public AdContactRequestStatus Status { get; set; }
    public string? InternalNote { get; set; }
    public string? AssignedToUserId { get; set; }
    public string? AssignedToUserName { get; set; }
    public DateTime? FollowedUpAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class UpdateAdContactRequestDto
{
    public AdContactRequestStatus? Status { get; set; }
    public string? InternalNote { get; set; }
    public string? AssignedToUserId { get; set; }
}

public class AdContactRequestCreatedDto
{
    public Guid Id { get; set; }
    public string TrackingCode { get; set; } = string.Empty;
}
