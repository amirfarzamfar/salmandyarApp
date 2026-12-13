using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Seo;
using Salmandyar.Application.Services.Seo;
using Salmandyar.Domain.Entities.Seo;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Seo;

/// <summary>
/// سرویس مدیریت ریدایرکت‌های داخلی.
/// فقط مسیرها را نگاشت می‌کند و هیچ عملیات DNS/SSL یا تغییر دامنه انجام نمی‌دهد.
/// </summary>
public class SeoRedirectService : ISeoRedirectService
{
    private static readonly HashSet<int> AllowedStatusCodes = new() { 301, 302, 308 };

    private readonly ApplicationDbContext _context;

    public SeoRedirectService(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>نرمال‌سازی مسیر: حذف دامنه/query/fragment، تضمین اسلش ابتدایی و حذف اسلش انتهایی.</summary>
    private static string NormalizePath(string? value)
    {
        var raw = (value ?? string.Empty).Trim();
        if (raw.Length == 0) return string.Empty;

        // اگر مسیر مطلق روی دامنهٔ رسمی است، فقط بخش مسیر (path) نگه داشته می‌شود.
        if (Uri.TryCreate(raw, UriKind.Absolute, out var absolute))
        {
            raw = absolute.PathAndQuery;
        }

        var cut = raw.IndexOfAny(new[] { '?', '#' });
        if (cut >= 0) raw = raw[..cut];

        if (!raw.StartsWith('/')) raw = "/" + raw;

        // حذف اسلش‌های تکراری و اسلش انتهایی (به‌جز ریشه).
        raw = "/" + raw.Trim('/');
        return raw == "/" ? "/" : raw;
    }

    private static SeoRedirectDto MapToDto(SeoRedirect entity) => new()
    {
        Id = entity.Id,
        FromPath = entity.FromPath,
        ToPath = entity.ToPath,
        StatusCode = entity.StatusCode,
        IsActive = entity.IsActive,
        Hits = entity.Hits,
        Notes = entity.Notes,
        CreatedAt = entity.CreatedAt,
        UpdatedAt = entity.UpdatedAt
    };

    public async Task<List<SeoRedirectDto>> GetAllAsync(string? search = null)
    {
        var query = _context.SeoRedirects.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(r => r.FromPath.Contains(term) || r.ToPath.Contains(term));
        }

        return await query
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new SeoRedirectDto
            {
                Id = r.Id,
                FromPath = r.FromPath,
                ToPath = r.ToPath,
                StatusCode = r.StatusCode,
                IsActive = r.IsActive,
                Hits = r.Hits,
                Notes = r.Notes,
                CreatedAt = r.CreatedAt,
                UpdatedAt = r.UpdatedAt
            })
            .ToListAsync();
    }

    public async Task<SeoRedirectDto?> GetByIdAsync(int id)
    {
        var entity = await _context.SeoRedirects.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id);
        return entity == null ? null : MapToDto(entity);
    }

    public async Task<SeoRedirectDto> CreateAsync(SaveSeoRedirectDto dto)
    {
        var from = NormalizePath(dto.FromPath);
        var to = NormalizePath(dto.ToPath);

        if (from.Length == 0 || to.Length == 0)
        {
            throw new ArgumentException("مسیر مبدأ و مقصد الزامی است.");
        }

        if (string.Equals(from, to, StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException("مسیر مبدأ و مقصد نباید یکسان باشند.");
        }

        if (await _context.SeoRedirects.AnyAsync(r => r.FromPath == from))
        {
            throw new InvalidOperationException("برای این مسیر مبدأ از قبل یک ریدایرکت ثبت شده است.");
        }

        var entity = new SeoRedirect
        {
            FromPath = from,
            ToPath = to,
            StatusCode = AllowedStatusCodes.Contains(dto.StatusCode) ? dto.StatusCode : 301,
            IsActive = dto.IsActive,
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim(),
            CreatedAt = DateTime.UtcNow
        };

        _context.SeoRedirects.Add(entity);
        await _context.SaveChangesAsync();
        return MapToDto(entity);
    }

    public async Task<SeoRedirectDto?> UpdateAsync(int id, SaveSeoRedirectDto dto)
    {
        var entity = await _context.SeoRedirects.FirstOrDefaultAsync(r => r.Id == id);
        if (entity == null) return null;

        var from = NormalizePath(dto.FromPath);
        var to = NormalizePath(dto.ToPath);

        if (from.Length == 0 || to.Length == 0)
        {
            throw new ArgumentException("مسیر مبدأ و مقصد الزامی است.");
        }

        if (string.Equals(from, to, StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException("مسیر مبدأ و مقصد نباید یکسان باشند.");
        }

        if (await _context.SeoRedirects.AnyAsync(r => r.FromPath == from && r.Id != id))
        {
            throw new InvalidOperationException("برای این مسیر مبدأ از قبل یک ریدایرکت ثبت شده است.");
        }

        entity.FromPath = from;
        entity.ToPath = to;
        entity.StatusCode = AllowedStatusCodes.Contains(dto.StatusCode) ? dto.StatusCode : 301;
        entity.IsActive = dto.IsActive;
        entity.Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim();
        entity.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return MapToDto(entity);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var entity = await _context.SeoRedirects.FirstOrDefaultAsync(r => r.Id == id);
        if (entity == null) return false;

        _context.SeoRedirects.Remove(entity);
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<List<PublicSeoRedirectDto>> GetActiveMapAsync()
    {
        return await _context.SeoRedirects.AsNoTracking()
            .Where(r => r.IsActive)
            .Select(r => new PublicSeoRedirectDto
            {
                FromPath = r.FromPath,
                ToPath = r.ToPath,
                StatusCode = r.StatusCode
            })
            .ToListAsync();
    }
}
