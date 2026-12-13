using Salmandyar.Application.DTOs.Seo;

namespace Salmandyar.Application.Services.Seo;

/// <summary>مدیریت قواعد ریدایرکت داخلی سایت (۳۰۱/۳۰۲/۳۰۸).</summary>
public interface ISeoRedirectService
{
    Task<List<SeoRedirectDto>> GetAllAsync(string? search = null);
    Task<SeoRedirectDto?> GetByIdAsync(int id);
    Task<SeoRedirectDto> CreateAsync(SaveSeoRedirectDto dto);
    Task<SeoRedirectDto?> UpdateAsync(int id, SaveSeoRedirectDto dto);
    Task<bool> DeleteAsync(int id);

    /// <summary>فهرست قواعد فعال برای اعمال در لایهٔ وب (بدون اطلاعات حساس).</summary>
    Task<List<PublicSeoRedirectDto>> GetActiveMapAsync();
}
