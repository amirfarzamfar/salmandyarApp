using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;

namespace Salmandyar.Application.Services.Ads;

public interface IAdContactRequestService
{
    Task<AdContactRequestCreatedDto> SubmitAsync(CreateAdContactRequestDto dto, string? ipAddress, string? userAgent);
    Task<PagedResponse<AdContactRequestDto>> GetPagedAsync(AdContactRequestQueryDto query);
    Task<AdContactRequestDto?> GetByIdAsync(Guid id);
    Task<AdContactRequestDto> UpdateAsync(Guid id, UpdateAdContactRequestDto dto, string? actorUserId);
    Task DeleteAsync(Guid id, string? actorUserId);
    Task<List<AdContactRequestDto>> GetForListingAsync(Guid adListingId);
}
