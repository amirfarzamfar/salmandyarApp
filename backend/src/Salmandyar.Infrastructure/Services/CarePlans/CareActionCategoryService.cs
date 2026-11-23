using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

public class CareActionCategoryService : CarePlanServiceBase, ICareActionCategoryService
{
    public CareActionCategoryService(ApplicationDbContext context, IPatientService patientService)
        : base(context, patientService)
    {
    }

    public async Task<List<CareActionCategoryDto>> GetCategoriesAsync(int? carePlanId, bool includeInactive, CarePlanActor actor, CancellationToken ct = default)
    {
        if (carePlanId.HasValue)
        {
            await RequirePlanReadAsync(carePlanId.Value, actor, ct);
        }

        var q = Context.CareActionCategories.AsNoTracking().AsQueryable();

        // دسته‌های سراسری + دسته‌های اختصاصی همان برنامه
        q = carePlanId.HasValue
            ? q.Where(x => x.CarePlanId == null || x.CarePlanId == carePlanId.Value)
            : q.Where(x => x.CarePlanId == null);

        if (!includeInactive) q = q.Where(x => x.IsActive);

        return await q
            .OrderByDescending(x => x.IsSystem).ThenBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new CareActionCategoryDto
            {
                Id = x.Id,
                Code = x.Code,
                Title = x.Title,
                Description = x.Description,
                IconKey = x.IconKey,
                IsSystem = x.IsSystem,
                IsActive = x.IsActive,
                SortOrder = x.SortOrder,
                CarePlanId = x.CarePlanId
            })
            .ToListAsync(ct);
    }

    public async Task<CareActionCategoryDto> CreateCategoryAsync(CreateCareActionCategoryDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var isPlanSpecific = dto.CarePlanId.HasValue;
        if (isPlanSpecific)
        {
            await RequirePlanWriteAsync(dto.CarePlanId!.Value, actor, ct);
        }
        else if (!actor.IsAdminLike)
        {
            throw CarePlanException.Forbidden("ایجاد دسته سراسری فقط برای نقش‌های مدیریتی مجاز است.");
        }

        var code = string.IsNullOrWhiteSpace(dto.Code)
            ? await GenerateUniqueCodeAsync(dto.Title, ct)
            : dto.Code!.Trim().ToUpperInvariant();

        if (await Context.CareActionCategories.AnyAsync(x => x.Code == code, ct))
            throw CarePlanException.Conflict("کد دسته‌بندی تکراری است.");

        var maxOrder = await Context.CareActionCategories.MaxAsync(x => (int?)x.SortOrder, ct) ?? 0;

        var category = new CareActionCategory
        {
            Code = code,
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim(),
            IconKey = dto.IconKey,
            IsSystem = !isPlanSpecific ? false : false,
            IsActive = true,
            SortOrder = dto.SortOrder ?? maxOrder + 1,
            CarePlanId = dto.CarePlanId,
            CreatedAtUtc = DateTime.UtcNow
        };

        // دسته سراسری ساخته‌شده توسط مدیر به‌عنوان دسته سیستمی علامت می‌خورد
        if (!isPlanSpecific) category.IsSystem = true;

        Context.CareActionCategories.Add(category);
        await SaveAsync(ct);

        if (isPlanSpecific)
        {
            AddChangeLog(dto.CarePlanId!.Value, nameof(CareActionCategory), category.Id.ToString(), "Create",
                null, System.Text.Json.JsonSerializer.Serialize(new { category.Title, category.Code }, JsonOptions), null, actor);
            await SaveAsync(ct);
        }

        return Map(category, actor);
    }

    public async Task<CareActionCategoryDto> UpdateCategoryAsync(int id, UpdateCareActionCategoryDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var category = await Context.CareActionCategories.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("دسته‌بندی یافت نشد.");

        if (category.CarePlanId.HasValue)
        {
            await RequirePlanWriteAsync(category.CarePlanId.Value, actor, ct);
        }
        else if (category.IsSystem && !actor.IsAdminLike)
        {
            throw CarePlanException.Forbidden("ویرایش دسته سیستمی فقط برای نقش‌های مدیریتی مجاز است.");
        }

        category.Title = dto.Title.Trim();
        category.Description = dto.Description?.Trim();
        category.IconKey = dto.IconKey;
        if (dto.SortOrder.HasValue) category.SortOrder = dto.SortOrder.Value;
        category.IsActive = dto.IsActive;

        await SaveAsync(ct);

        if (category.CarePlanId.HasValue)
        {
            AddChangeLog(category.CarePlanId.Value, nameof(CareActionCategory), category.Id.ToString(), "Update", null, null, null, actor);
            await SaveAsync(ct);
        }

        return Map(category, actor);
    }

    private async Task<string> GenerateUniqueCodeAsync(string title, CancellationToken ct)
    {
        var baseCode = new string(title.Trim().ToUpperInvariant().Where(c => char.IsLetterOrDigit(c)).ToArray());
        if (baseCode.Length > 30) baseCode = baseCode[..30];
        if (string.IsNullOrEmpty(baseCode)) baseCode = "CATEGORY";

        var code = baseCode;
        var counter = 1;
        while (await Context.CareActionCategories.AnyAsync(x => x.Code == code, ct))
        {
            code = $"{baseCode}_{counter++}";
        }
        return code;
    }

    private static CareActionCategoryDto Map(CareActionCategory x, CarePlanActor actor) => new()
    {
        Id = x.Id,
        Code = x.Code,
        Title = x.Title,
        Description = x.Description,
        IconKey = x.IconKey,
        IsSystem = x.IsSystem,
        IsActive = x.IsActive,
        SortOrder = x.SortOrder,
        CarePlanId = x.CarePlanId
    };
}
