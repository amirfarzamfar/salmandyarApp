using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>مدیریت قالب‌های پیام انتشار در بله.</summary>
public class AdBaleTemplateService : IAdBaleTemplateService
{
    private readonly ApplicationDbContext _context;

    public AdBaleTemplateService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<AdBaleTemplateDto>> GetAllAsync()
    {
        return await _context.AdBaleTemplates
            .AsNoTracking()
            .OrderByDescending(t => t.IsDefault)
            .ThenBy(t => t.Title)
            .Select(t => new AdBaleTemplateDto
            {
                Id = t.Id,
                Title = t.Title,
                CategoryId = t.CategoryId,
                CategoryTitle = t.Category != null ? t.Category.Title : null,
                AdType = t.AdType,
                Body = t.Body,
                IsDefault = t.IsDefault,
                IsActive = t.IsActive,
                CreatedAt = t.CreatedAt,
                UpdatedAt = t.UpdatedAt
            })
            .ToListAsync();
    }

    public async Task<AdBaleTemplateDto?> GetByIdAsync(int id)
    {
        return await _context.AdBaleTemplates
            .AsNoTracking()
            .Where(t => t.Id == id)
            .Select(t => new AdBaleTemplateDto
            {
                Id = t.Id,
                Title = t.Title,
                CategoryId = t.CategoryId,
                CategoryTitle = t.Category != null ? t.Category.Title : null,
                AdType = t.AdType,
                Body = t.Body,
                IsDefault = t.IsDefault,
                IsActive = t.IsActive,
                CreatedAt = t.CreatedAt,
                UpdatedAt = t.UpdatedAt
            })
            .FirstOrDefaultAsync();
    }

    public async Task<AdBaleTemplateDto> CreateAsync(CreateAdBaleTemplateDto dto)
    {
        Validate(dto);

        if (dto.CategoryId.HasValue && !await _context.AdCategories.AnyAsync(c => c.Id == dto.CategoryId.Value))
        {
            throw new InvalidOperationException("دسته‌بندی انتخاب‌شده یافت نشد.");
        }

        var template = new AdBaleTemplate
        {
            Title = dto.Title.Trim(),
            CategoryId = dto.CategoryId,
            AdType = dto.AdType,
            Body = dto.Body,
            IsDefault = dto.IsDefault,
            IsActive = dto.IsActive,
            CreatedAt = DateTime.UtcNow
        };

        _context.AdBaleTemplates.Add(template);
        await _context.SaveChangesAsync();

        return (await GetByIdAsync(template.Id))!;
    }

    public async Task<AdBaleTemplateDto> UpdateAsync(int id, UpdateAdBaleTemplateDto dto)
    {
        var template = await _context.AdBaleTemplates.FirstOrDefaultAsync(t => t.Id == id)
            ?? throw new KeyNotFoundException("قالب پیام یافت نشد.");

        Validate(dto);

        if (dto.CategoryId.HasValue && !await _context.AdCategories.AnyAsync(c => c.Id == dto.CategoryId.Value))
        {
            throw new InvalidOperationException("دسته‌بندی انتخاب‌شده یافت نشد.");
        }

        template.Title = dto.Title.Trim();
        template.CategoryId = dto.CategoryId;
        template.AdType = dto.AdType;
        template.Body = dto.Body;
        template.IsDefault = dto.IsDefault;
        template.IsActive = dto.IsActive;
        template.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return (await GetByIdAsync(template.Id))!;
    }

    public async Task DeleteAsync(int id)
    {
        var template = await _context.AdBaleTemplates.FirstOrDefaultAsync(t => t.Id == id)
            ?? throw new KeyNotFoundException("قالب پیام یافت نشد.");

        _context.AdBaleTemplates.Remove(template);
        await _context.SaveChangesAsync();
    }

    private static void Validate(CreateAdBaleTemplateDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
        {
            throw new InvalidOperationException("عنوان قالب الزامی است.");
        }

        if (string.IsNullOrWhiteSpace(dto.Body))
        {
            throw new InvalidOperationException("متن قالب الزامی است.");
        }
    }
}
