using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Services.ReportConfig;
using Salmandyar.Application.Services.ReportConfig.Dtos;
using Salmandyar.Domain.Entities;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services;

public class ReportConfigurationService : IReportConfigurationService
{
    private readonly ApplicationDbContext _context;

    public ReportConfigurationService(ApplicationDbContext context)
    {
        _context = context;
    }

    // Categories
    public async Task<List<ReportCategoryDto>> GetAllCategoriesAsync()
    {
        var categories = await _context.ReportCategories
            .AsNoTracking()
            .Include(c => c.Items)
            .ThenInclude(i => i.SubItems)
            .Where(c => !c.IsDeleted)
            .OrderBy(c => c.Order)
            .ToListAsync();

        return categories.Select(MapCategoryToDto).ToList();
    }

    public async Task<ReportCategoryDto?> GetCategoryByIdAsync(int id)
    {
        var category = await _context.ReportCategories
            .Include(c => c.Items)
            .ThenInclude(i => i.SubItems)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted);

        return category == null ? null : MapCategoryToDto(category);
    }

    public async Task<ReportCategoryDto> CreateCategoryAsync(CreateReportCategoryDto dto)
    {
        try
        {
            var category = new ReportCategory
            {
                Code = dto.Code,
                Title = dto.Title,
                Order = dto.Order,
                IsActive = dto.IsActive,
                Items = new List<ReportItem>()
            };

            _context.ReportCategories.Add(category);
            await _context.SaveChangesAsync();

            return MapCategoryToDto(category);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error in CreateCategoryAsync: {ex.Message}");
            throw;
        }
    }

    public async Task<ReportCategoryDto?> UpdateCategoryAsync(int id, UpdateReportCategoryDto dto)
    {
        var category = await _context.ReportCategories.FindAsync(id);
        if (category == null || category.IsDeleted) return null;

        category.Title = dto.Title;
        category.Order = dto.Order;
        category.IsActive = dto.IsActive;

        await _context.SaveChangesAsync();
        return MapCategoryToDto(category);
    }

    public async Task<bool> DeleteCategoryAsync(int id)
    {
        var category = await _context.ReportCategories.FindAsync(id);
        if (category == null || category.IsDeleted) return false;

        category.IsDeleted = true;
        await _context.SaveChangesAsync();
        return true;
    }

    // Items
    public async Task<ReportItemDto?> GetItemByIdAsync(int id)
    {
        var item = await _context.ReportItems
            .Include(i => i.SubItems)
            .FirstOrDefaultAsync(i => i.Id == id && !i.IsDeleted);

        return item == null ? null : MapItemToDto(item);
    }

    public async Task<ReportItemDto> CreateItemAsync(CreateReportItemDto dto)
    {
        var item = new ReportItem
        {
            CategoryId = dto.CategoryId,
            Code = dto.Code,
            ScenarioId = dto.ScenarioId,
            Title = dto.Title,
            DefaultValue = dto.DefaultValue,
            InputType = NormalizeInputType(dto.InputType),
            Unit = string.IsNullOrWhiteSpace(dto.Unit) ? null : dto.Unit,
            ParentId = dto.ParentId,
            Order = dto.Order,
            IsActive = true
        };

        _context.ReportItems.Add(item);
        await _context.SaveChangesAsync();

        return MapItemToDto(item);
    }

    public async Task<ReportItemDto?> UpdateItemAsync(int id, UpdateReportItemDto dto)
    {
        var item = await _context.ReportItems.FindAsync(id);
        if (item == null || item.IsDeleted) return null;

        item.Title = dto.Title;
        item.DefaultValue = dto.DefaultValue;
        item.Order = dto.Order;
        item.IsActive = dto.IsActive;

        if (!string.IsNullOrWhiteSpace(dto.InputType))
        {
            item.InputType = NormalizeInputType(dto.InputType);
        }

        item.Unit = string.IsNullOrWhiteSpace(dto.Unit) ? null : dto.Unit;

        await _context.SaveChangesAsync();
        return MapItemToDto(item);
    }

    public async Task<bool> DeleteItemAsync(int id)
    {
        var item = await _context.ReportItems.FindAsync(id);
        if (item == null || item.IsDeleted) return false;

        item.IsDeleted = true;
        await _context.SaveChangesAsync();
        return true;
    }

    // Scenarios (کتابخانه سناریوهای مراقبتی)
    public async Task<List<ReportScenarioGroupDto>> GetScenariosGroupedAsync()
    {
        var scenarios = await _context.ReportScenarios
            .AsNoTracking()
            .Include(s => s.Items)
            .ThenInclude(i => i.SubItems)
            .Where(s => !s.IsDeleted)
            .OrderBy(s => s.Order)
            .ToListAsync();

        return scenarios
            .GroupBy(s => new { s.GroupKey, s.GroupTitle })
            .Select(g => new ReportScenarioGroupDto(
                g.Key.GroupKey,
                g.Key.GroupTitle,
                g.Min(s => s.Order),
                g.OrderBy(s => s.Order).Select(MapScenarioToDto).ToList()))
            .OrderBy(g => g.Order)
            .ToList();
    }

    public async Task<ReportScenarioDto?> GetScenarioByIdAsync(int id)
    {
        var scenario = await _context.ReportScenarios
            .AsNoTracking()
            .Include(s => s.Items)
            .ThenInclude(i => i.SubItems)
            .FirstOrDefaultAsync(s => s.Id == id && !s.IsDeleted);

        return scenario == null ? null : MapScenarioToDto(scenario);
    }

    public async Task<NursingReportCatalogDto> GetCatalogAsync()
    {
        // دسته‌های اصلی گزارش همراه با آیتم‌ها/زیرآیتم‌های ادغام‌شده (مبنای چک‌لیست فرم پرستار).
        var categoryEntities = await _context.ReportCategories
            .AsNoTracking()
            .Include(c => c.Items)
            .ThenInclude(i => i.SubItems)
            .Where(c => !c.IsDeleted && c.IsActive)
            .OrderBy(c => c.Order)
            .ToListAsync();

        var categories = categoryEntities.Select(MapCategoryToDto).ToList();

        var groups = await GetScenariosGroupedAsync();

        return new NursingReportCatalogDto(categories, groups);
    }

    public async Task<ReportScenarioDto> CreateScenarioAsync(CreateReportScenarioDto dto)
    {
        var code = string.IsNullOrWhiteSpace(dto.Code)
            ? $"SCN_CUSTOM_{Guid.NewGuid():N}"
            : dto.Code.Trim();

        var scenario = new ReportScenario
        {
            Code = code,
            Title = dto.Title,
            GroupKey = string.IsNullOrWhiteSpace(dto.GroupKey) ? "CUSTOM" : dto.GroupKey.Trim(),
            GroupTitle = string.IsNullOrWhiteSpace(dto.GroupTitle) ? "سایر سناریوها" : dto.GroupTitle.Trim(),
            Order = dto.Order,
            IsActive = dto.IsActive
        };

        _context.ReportScenarios.Add(scenario);
        await _context.SaveChangesAsync();

        return MapScenarioToDto(scenario);
    }

    public async Task<ReportScenarioDto?> UpdateScenarioAsync(int id, UpdateReportScenarioDto dto)
    {
        var scenario = await _context.ReportScenarios.FindAsync(id);
        if (scenario == null || scenario.IsDeleted) return null;

        scenario.Title = dto.Title;
        scenario.GroupKey = string.IsNullOrWhiteSpace(dto.GroupKey) ? scenario.GroupKey : dto.GroupKey.Trim();
        scenario.GroupTitle = string.IsNullOrWhiteSpace(dto.GroupTitle) ? scenario.GroupTitle : dto.GroupTitle.Trim();
        scenario.Order = dto.Order;
        scenario.IsActive = dto.IsActive;

        await _context.SaveChangesAsync();

        var scenarioWithItems = await _context.ReportScenarios
            .AsNoTracking()
            .Include(s => s.Items)
            .ThenInclude(i => i.SubItems)
            .FirstAsync(s => s.Id == id);

        return MapScenarioToDto(scenarioWithItems);
    }

    public async Task<bool> DeleteScenarioAsync(int id)
    {
        var scenario = await _context.ReportScenarios.FindAsync(id);
        if (scenario == null || scenario.IsDeleted) return false;

        scenario.IsDeleted = true;
        scenario.IsActive = false;
        await _context.SaveChangesAsync();
        return true;
    }

    // Mappers
    private static ReportCategoryDto MapCategoryToDto(ReportCategory c)
    {
        var items = (c.Items ?? new List<ReportItem>()).Where(i => !i.IsDeleted).ToList();

        // کتابخانه گزارش: آیتم‌ها به سناریوها متصل‌اند. در نمای دسته‌بندی، آیتم‌های همان دسته
        // از تمام سناریوها ادغام و بر اساس عنوان یکتا می‌شوند تا لیست آیتم‌ها/زیرآیتم‌ها خالی و تکراری نباشد.
        var rootItems = items
            .Where(i => i.ParentId == null)
            .GroupBy(i => (i.Title ?? string.Empty).Trim())
            .OrderBy(g => g.Min(i => i.Order))
            .Select(group =>
            {
                var representative = group.OrderBy(i => i.Order).ThenBy(i => i.Id).First();

                var mergedSubItems = group
                    .SelectMany(i => i.SubItems ?? new List<ReportItem>())
                    .Where(s => !s.IsDeleted)
                    .GroupBy(s => (s.Title ?? string.Empty).Trim())
                    .OrderBy(sg => sg.Min(s => s.Order))
                    .Select(sg => sg.OrderBy(s => s.Order).ThenBy(s => s.Id).First())
                    .ToList();

                return MapItemToDto(representative, mergedSubItems);
            })
            .ToList();

        return new ReportCategoryDto(c.Id, c.Code, c.Title, c.Order, c.IsActive, rootItems);
    }

    private static ReportScenarioDto MapScenarioToDto(ReportScenario s)
    {
        var items = (s.Items ?? new List<ReportItem>())
            .Where(i => i.ParentId == null && !i.IsDeleted)
            .OrderBy(i => i.CategoryId)
            .ThenBy(i => i.Order)
            .Select(MapItemToDto)
            .ToList();

        return new ReportScenarioDto(
            s.Id,
            s.Code,
            s.Title,
            s.GroupKey,
            s.GroupTitle,
            s.Order,
            s.IsActive,
            items);
    }

    private static ReportItemDto MapItemToDto(ReportItem i) => MapItemToDto(i, null);

    private static ReportItemDto MapItemToDto(ReportItem i, IEnumerable<ReportItem>? subItemsOverride)
    {
        var subItems = (subItemsOverride ?? (i.SubItems ?? new List<ReportItem>()))
            .Where(s => !s.IsDeleted)
            .OrderBy(s => s.Order)
            .ThenBy(s => s.Id)
            .Select(s => new ReportItemDto(
                s.Id,
                s.CategoryId,
                s.Title,
                s.DefaultValue,
                s.ParentId,
                s.Order,
                s.IsActive,
                s.Code,
                s.ScenarioId,
                s.InputType,
                s.Unit,
                new List<ReportItemDto>() // do not recurse further
            ))
            .ToList();

        return new ReportItemDto(
            i.Id,
            i.CategoryId,
            i.Title,
            i.DefaultValue,
            i.ParentId,
            i.Order,
            i.IsActive,
            i.Code,
            i.ScenarioId,
            i.InputType,
            i.Unit,
            subItems
        );
    }

    private static string NormalizeInputType(string? inputType)
    {
        if (string.IsNullOrWhiteSpace(inputType))
        {
            return "text";
        }

        return inputType.Trim().ToLowerInvariant() switch
        {
            "textarea" => "textarea",
            "number" => "number",
            "date" => "date",
            "time" => "time",
            "datetime" => "datetime",
            _ => "text"
        };
    }
}
