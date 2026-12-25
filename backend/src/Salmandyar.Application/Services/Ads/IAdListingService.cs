using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Ads;

public interface IAdListingService
{
    Task<PagedResponse<AdListingListItemDto>> GetPagedAsync(AdListingQueryDto query);
    Task<AdListingDetailsDto?> GetByIdAsync(Guid id);
    Task<AdListingDetailsDto> CreateAsync(CreateAdListingDto dto, string? actorUserId, AdStatusChangedBy changedBy = AdStatusChangedBy.Admin);

    /// <summary>ثبت آگهی توسط کاربر عادی با ورودی محدود؛ مالک از کاربر احرازشده گرفته می‌شود و آگهی در وضعیت «در انتظار تأیید» قرار می‌گیرد.</summary>
    Task<AdMyListingItemDto> CreateMyListingAsync(CreateMyAdListingDto dto, string actorUserId, IReadOnlyCollection<AdType> allowedTypes);

    /// <summary>فهرست آگهی‌های ثبت‌شده توسط یک کاربر (فقط آگهی‌های خودِ او).</summary>
    Task<PagedResponse<AdMyListingItemDto>> GetMyListingsAsync(string userId, AdMyListingQueryDto query);
    Task<AdListingDetailsDto> UpdateAsync(Guid id, UpdateAdListingDto dto, string? actorUserId);
    Task DeleteAsync(Guid id, string? actorUserId);

    Task<AdListingDetailsDto> SubmitForApprovalAsync(Guid id, string? actorUserId, AdStatusChangedBy changedBy = AdStatusChangedBy.Admin);
    Task<AdListingDetailsDto> ApproveAsync(Guid id, string? actorUserId);
    Task<AdListingDetailsDto> RejectAsync(Guid id, string reason, string? actorUserId);
    Task<AdListingDetailsDto> ChangeStatusAsync(Guid id, AdStatus status, string? reason, string? actorUserId);
    Task<AdListingDetailsDto> PublishAsync(Guid id, string? actorUserId);
    Task<AdListingDetailsDto> UnpublishAsync(Guid id, string? actorUserId);

    Task<AdListingDetailsDto> RenewAsync(Guid id, RenewAdListingDto dto, string? actorUserId);
    Task<AdListingDetailsDto> DuplicateAsync(Guid id, string? newTitle, string? actorUserId);

    /// <summary>غیرفعال‌سازی فوری آگهی (لغو انتشار و بایگانی).</summary>
    Task<AdListingDetailsDto> DisableImmediatelyAsync(Guid id, string? reason, string? actorUserId);

    /// <summary>پردازش انقضای آگهی‌های منتشرشده (توسط Worker و درخواست دستی ادمین).</summary>
    Task<int> ExpireDueListingsAsync(CancellationToken cancellationToken = default);
}
