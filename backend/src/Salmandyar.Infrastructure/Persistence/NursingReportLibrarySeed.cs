using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Entities;

namespace Salmandyar.Infrastructure.Persistence;

/// <summary>
/// Seed آی‌دپوتنت «کتابخانه هوشمند گزارش‌های پرستاری سالمندیار».
/// محتوای کتابخانه (۳ دسته اصلی، ۶ گروه بالینی و ۷۴ سناریوی مراقبتی به‌همراه آیتم‌ها و زیرآیتم‌ها)
/// از یک منبع JSON جاسازی‌شده (EmbeddedResource) خوانده می‌شود.
/// کلید پایدار هر رکورد (<c>Code</c>) مبنای Idempotency است: اجرای دوباره هیچ رکورد تکراری نمی‌سازد
/// و هیچ داده‌ای حذف یا بازنویسی نمی‌شود تا ویرایش‌های پنل ادمین و گزارش‌های ثبت‌شده حفظ شوند.
/// </summary>
public static class NursingReportLibrarySeed
{
    private const string ResourceFileName = "nursing-report-library.json";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true
    };

    public static async Task SeedAsync(ApplicationDbContext context)
    {
        var json = ReadEmbeddedResource();
        if (string.IsNullOrWhiteSpace(json))
        {
            return;
        }

        var library = JsonSerializer.Deserialize<LibraryDocument>(json, JsonOptions);
        if (library is null)
        {
            return;
        }

        await using var transaction = await context.Database.BeginTransactionAsync();

        var categoriesByCode = await UpsertCategoriesAsync(context, library.Categories);
        var scenariosByCode = await UpsertScenariosAsync(context, library.Scenarios, library.Groups);
        await UpsertItemsAsync(context, library.Scenarios, categoriesByCode, scenariosByCode);

        await transaction.CommitAsync();
    }

    private static async Task<Dictionary<string, ReportCategory>> UpsertCategoriesAsync(
        ApplicationDbContext context,
        List<CategorySeed> categories)
    {
        var existing = await context.ReportCategories
            .Where(c => c.Code != null)
            .ToDictionaryAsync(c => c.Code!, c => c);

        foreach (var seed in categories)
        {
            if (existing.ContainsKey(seed.Code))
            {
                continue;
            }

            var entity = new ReportCategory
            {
                Code = seed.Code,
                Title = seed.Title,
                Order = seed.Order,
                IsActive = true
            };

            context.ReportCategories.Add(entity);
            existing[seed.Code] = entity;
        }

        await context.SaveChangesAsync();
        return existing;
    }

    private static async Task<Dictionary<string, ReportScenario>> UpsertScenariosAsync(
        ApplicationDbContext context,
        List<ScenarioSeed> scenarios,
        List<GroupSeed> groups)
    {
        var groupTitles = groups
            .GroupBy(g => g.Key, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First().Title, StringComparer.OrdinalIgnoreCase);

        var existing = await context.ReportScenarios
            .ToDictionaryAsync(s => s.Code, s => s);

        foreach (var seed in scenarios)
        {
            if (existing.ContainsKey(seed.Code))
            {
                continue;
            }

            var entity = new ReportScenario
            {
                Code = seed.Code,
                Title = seed.Title,
                GroupKey = seed.Group,
                GroupTitle = groupTitles.TryGetValue(seed.Group, out var title) ? title : seed.Group,
                Order = seed.Order,
                IsActive = true
            };

            context.ReportScenarios.Add(entity);
            existing[seed.Code] = entity;
        }

        await context.SaveChangesAsync();
        return existing;
    }

    private static async Task UpsertItemsAsync(
        ApplicationDbContext context,
        List<ScenarioSeed> scenarios,
        Dictionary<string, ReportCategory> categoriesByCode,
        Dictionary<string, ReportScenario> scenariosByCode)
    {
        var existingCodes = (await context.ReportItems
                .Where(i => i.Code != null)
                .Select(i => i.Code!)
                .ToListAsync())
            .ToHashSet(StringComparer.Ordinal);

        // مرحله ۱: ساخت آیتم‌های اصلی (سطح اول) و ذخیره برای دریافت شناسه‌ها.
        var newTopLevel = new List<(ReportItem Item, List<SubItemSeed> SubItems)>();

        foreach (var scenario in scenarios)
        {
            if (!scenariosByCode.TryGetValue(scenario.Code, out var scenarioEntity))
            {
                continue;
            }

            var categoryCounters = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

            foreach (var item in scenario.Items)
            {
                if (!categoriesByCode.TryGetValue(item.Category, out var category))
                {
                    continue;
                }

                categoryCounters.TryGetValue(item.Category, out var index);
                index++;
                categoryCounters[item.Category] = index;

                var code = $"{scenario.Code}::{item.Category}::I{index}";
                if (existingCodes.Contains(code))
                {
                    continue;
                }

                var entity = new ReportItem
                {
                    Code = code,
                    CategoryId = category.Id,
                    ScenarioId = scenarioEntity.Id,
                    Title = item.Title,
                    DefaultValue = item.DefaultValue ?? string.Empty,
                    InputType = NormalizeInputType(item.InputType),
                    Unit = string.IsNullOrWhiteSpace(item.Unit) ? null : item.Unit,
                    ParentId = null,
                    Order = item.Order,
                    IsActive = true
                };

                context.ReportItems.Add(entity);
                existingCodes.Add(code);
                newTopLevel.Add((entity, item.SubItems));
            }
        }

        if (newTopLevel.Count == 0)
        {
            return;
        }

        await context.SaveChangesAsync();

        // مرحله ۲: ساخت زیرآیتم‌ها با اتصال به شناسهٔ آیتم والد.
        var newSubItems = new List<ReportItem>();
        foreach (var (parent, subItems) in newTopLevel)
        {
            var subIndex = 0;
            foreach (var sub in subItems)
            {
                subIndex++;
                var code = $"{parent.Code}::S{subIndex}";
                if (existingCodes.Contains(code))
                {
                    continue;
                }

                newSubItems.Add(new ReportItem
                {
                    Code = code,
                    CategoryId = parent.CategoryId,
                    ScenarioId = parent.ScenarioId,
                    Title = sub.Title,
                    DefaultValue = sub.DefaultValue ?? string.Empty,
                    InputType = NormalizeInputType(sub.InputType),
                    Unit = string.IsNullOrWhiteSpace(sub.Unit) ? null : sub.Unit,
                    ParentId = parent.Id,
                    Order = sub.Order,
                    IsActive = true
                });

                existingCodes.Add(code);
            }
        }

        if (newSubItems.Count > 0)
        {
            context.ReportItems.AddRange(newSubItems);
            await context.SaveChangesAsync();
        }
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

    private static string ReadEmbeddedResource()
    {
        var assembly = typeof(NursingReportLibrarySeed).Assembly;
        var name = assembly.GetManifestResourceNames()
            .FirstOrDefault(n => n.EndsWith(ResourceFileName, StringComparison.OrdinalIgnoreCase));

        if (name is null)
        {
            return string.Empty;
        }

        using var stream = assembly.GetManifestResourceStream(name);
        if (stream is null)
        {
            return string.Empty;
        }

        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }

    private sealed class LibraryDocument
    {
        [JsonPropertyName("categories")]
        public List<CategorySeed> Categories { get; set; } = new();

        [JsonPropertyName("groups")]
        public List<GroupSeed> Groups { get; set; } = new();

        [JsonPropertyName("scenarios")]
        public List<ScenarioSeed> Scenarios { get; set; } = new();
    }

    private sealed class CategorySeed
    {
        public string Code { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public int Order { get; set; }
    }

    private sealed class GroupSeed
    {
        public string Key { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public int Order { get; set; }
    }

    private sealed class ScenarioSeed
    {
        public string Code { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string Group { get; set; } = string.Empty;
        public int Order { get; set; }
        public List<ItemSeed> Items { get; set; } = new();
    }

    private sealed class ItemSeed
    {
        public string Category { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string? DefaultValue { get; set; }
        public string? InputType { get; set; }
        public string? Unit { get; set; }
        public int Order { get; set; }
        public List<SubItemSeed> SubItems { get; set; } = new();
    }

    private sealed class SubItemSeed
    {
        public string Title { get; set; } = string.Empty;
        public string? DefaultValue { get; set; }
        public string? InputType { get; set; }
        public string? Unit { get; set; }
        public int Order { get; set; }
    }
}
