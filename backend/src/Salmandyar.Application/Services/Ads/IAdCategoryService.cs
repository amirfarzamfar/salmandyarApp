using Salmandyar.Application.DTOs.Ads;

namespace Salmandyar.Application.Services.Ads;

public interface IAdCategoryService
{
    Task<List<AdCategoryDto>> GetTreeAsync(bool includeInactive, string? adTypeFilter);
    Task<List<AdCategoryOptionDto>> GetOptionsAsync();
    Task<AdCategoryDto?> GetByIdAsync(int id);
    Task<AdCategoryDto> CreateAsync(CreateAdCategoryDto dto);
    Task<AdCategoryDto> UpdateAsync(int id, UpdateAdCategoryDto dto);
    Task DeleteAsync(int id);
    Task<AdCategoryDto> ReorderAsync(ReorderAdCategoryDto dto);
}
