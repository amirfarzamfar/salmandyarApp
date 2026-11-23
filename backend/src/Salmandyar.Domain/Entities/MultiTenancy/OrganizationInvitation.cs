using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>دعوت‌نامه عضویت در سازمان.</summary>
public class OrganizationInvitation
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    /// <summary>شماره موبایل یا ایمیل دعوت‌شده.</summary>
    public string Identifier { get; set; } = string.Empty;

    public string? FullName { get; set; }

    public int? OrganizationRoleId { get; set; }
    public virtual OrganizationRole? OrganizationRole { get; set; }

    public string? JobTitle { get; set; }

    /// <summary>توکن یکتای دعوت‌نامه.</summary>
    public string Token { get; set; } = string.Empty;

    public OrganizationInvitationStatus Status { get; set; } = OrganizationInvitationStatus.Pending;

    public string? InvitedByUserId { get; set; }

    /// <summary>کاربری که دعوت‌نامه را پذیرفته (در صورت وجود).</summary>
    public string? AcceptedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; } = DateTime.UtcNow.AddDays(14);
    public DateTime? AcceptedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
}
