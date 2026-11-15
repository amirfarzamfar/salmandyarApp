using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;

namespace Salmandyar.Application.Services.Ads;

/// <summary>مدیریت Outbox انتشار آگهی در بله: زمان‌بندی، ویرایش، لغو و ارسال مجدد.</summary>
public interface IAdPublicationService
{
    Task<List<AdPublicationDto>> GetForListingAsync(Guid adListingId);
    Task<PagedResponse<AdPublicationDto>> GetPagedAsync(AdPublicationQueryDto query);
    Task<List<AdPublicationDto>> ScheduleAsync(Guid adListingId, ScheduleAdPublicationDto dto, string? actorUserId);

    /// <summary>انتشار فوری آگهی در مقصدهای انتخابی بله (کانال/گروه) بدون زمان‌بندی.</summary>
    Task<List<AdPublicationDto>> PublishNowAsync(Guid adListingId, PublishAdPublicationNowDto dto, string? actorUserId);

    Task<AdPublicationDto> UpdateScheduleAsync(Guid publicationId, UpdateAdPublicationScheduleDto dto, string? actorUserId);
    Task<AdPublicationDto> CancelAsync(Guid publicationId, string? reason, string? actorUserId);
    Task<AdPublicationDto> RetryAsync(Guid publicationId, string? actorUserId);
    Task<AdPublicationDto> SendNowAsync(Guid publicationId, string? actorUserId);
    Task<AdPublicationPreviewDto> PreviewAsync(AdPublicationPreviewRequestDto dto);

    /// <summary>پردازش رکوردهای سررسیده توسط Background Worker.</summary>
    Task<int> ProcessDuePublicationsAsync(CancellationToken cancellationToken = default);
}
