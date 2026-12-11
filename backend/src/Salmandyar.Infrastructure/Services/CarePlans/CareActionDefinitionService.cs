using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

/// <summary>
/// بانک اقدامات مراقبتی: کتابخانه سراسری ساختاریافته. خواندن برای همه نقش‌های دارای مجوز،
/// ایجاد/ویرایش برای نقش‌های مراقبتی و مدیریتی (کنترل مجوز در کنترلر).
/// </summary>
public class CareActionDefinitionService : CarePlanServiceBase, ICareActionDefinitionService
{
    public CareActionDefinitionService(ApplicationDbContext context, IPatientService patientService)
        : base(context, patientService)
    {
    }

    public async Task<List<CareActionDefinitionDto>> GetDefinitionsAsync(CareActionDefinitionQueryDto query, CarePlanActor actor, CancellationToken ct = default)
    {
        var q = Context.CareActionDefinitions
            .Include(d => d.Category)
            .AsNoTracking()
            .AsQueryable();

        if (!query.IncludeInactive) q = q.Where(d => d.IsActive);
        if (query.OnlySystem) q = q.Where(d => d.IsSystem);
        if (query.CategoryId.HasValue) q = q.Where(d => d.CategoryId == query.CategoryId.Value);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(d => EF.Functions.ILike(d.Title, $"%{term}%")
                             || EF.Functions.ILike(d.Code, $"%{term}%")
                             || (d.Description != null && EF.Functions.ILike(d.Description, $"%{term}%"))
                             || (d.Goal != null && EF.Functions.ILike(d.Goal, $"%{term}%")));
        }

        return await q
            .OrderBy(d => d.Category.SortOrder)
            .ThenBy(d => d.SortOrder)
            .ThenBy(d => d.Id)
            .Select(d => new CareActionDefinitionDto
            {
                Id = d.Id,
                Code = d.Code,
                CategoryId = d.CategoryId,
                CategoryTitle = d.Category.Title,
                CategoryIconKey = d.Category.IconKey,
                Title = d.Title,
                Description = d.Description,
                Goal = d.Goal,
                DefaultScheduledTime = d.DefaultScheduledTime == null ? null : FormatTime(d.DefaultScheduledTime.Value),
                DefaultFrequencyPerDay = d.DefaultFrequencyPerDay,
                DefaultRecurrenceType = d.DefaultRecurrenceType,
                DefaultPriority = d.DefaultPriority,
                DefaultAssignedRole = d.DefaultAssignedRole,
                RecordingCriteria = d.RecordingCriteria,
                AlertCondition = d.AlertCondition,
                RecommendedOutputType = d.RecommendedOutputType,
                RequiresEvidence = d.RequiresEvidence,
                IsVisibleToPatient = d.IsVisibleToPatient,
                IsSystem = d.IsSystem,
                IsActive = d.IsActive,
                SortOrder = d.SortOrder
            })
            .ToListAsync(ct);
    }

    public async Task<CareActionDefinitionDto> GetDefinitionByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        var d = await Context.CareActionDefinitions.Include(x => x.Category).AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("اقدام مراقبتی یافت نشد.");
        return Map(d);
    }

    public async Task<CareActionDefinitionDto> CreateDefinitionAsync(CreateCareActionDefinitionDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        if (await Context.CareActionCategories.AllAsync(x => x.Id != dto.CategoryId, ct))
            throw CarePlanException.BadRequest("دسته‌بندی انتخاب‌شده یافت نشد.");

        var code = string.IsNullOrWhiteSpace(dto.Code)
            ? await GenerateUniqueCodeAsync(dto.Title, ct)
            : dto.Code!.Trim().ToUpperInvariant();

        if (await Context.CareActionDefinitions.AnyAsync(x => x.Code == code, ct))
            throw CarePlanException.Conflict("کد اقدام تکراری است.");

        var maxOrder = await Context.CareActionDefinitions.MaxAsync(x => (int?)x.SortOrder, ct) ?? 0;

        var entity = new CareActionDefinition
        {
            Code = code,
            CategoryId = dto.CategoryId,
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim(),
            Goal = dto.Goal?.Trim(),
            DefaultScheduledTime = ParseTime(dto.DefaultScheduledTime),
            DefaultFrequencyPerDay = dto.DefaultFrequencyPerDay,
            DefaultRecurrenceType = dto.DefaultRecurrenceType,
            DefaultPriority = dto.DefaultPriority,
            DefaultAssignedRole = dto.DefaultAssignedRole,
            RecordingCriteria = dto.RecordingCriteria?.Trim(),
            AlertCondition = dto.AlertCondition?.Trim(),
            RecommendedOutputType = dto.RecommendedOutputType,
            RequiresEvidence = dto.RequiresEvidence,
            IsVisibleToPatient = dto.IsVisibleToPatient,
            IsSystem = actor.IsAdminLike,
            IsActive = true,
            SortOrder = dto.SortOrder ?? maxOrder + 1,
            CreatedById = actor.UserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        Context.CareActionDefinitions.Add(entity);
        await SaveAsync(ct);
        AddAudit(actor, "Create", nameof(CareActionDefinition), entity.Id.ToString(), entity.Title);
        await SaveAsync(ct);

        entity.Category = await Context.CareActionCategories.AsNoTracking().FirstAsync(c => c.Id == entity.CategoryId, ct);
        return Map(entity);
    }

    public async Task<CareActionDefinitionDto> UpdateDefinitionAsync(int id, UpdateCareActionDefinitionDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var entity = await Context.CareActionDefinitions.Include(x => x.Category).FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("اقدام مراقبتی یافت نشد.");

        if (entity.IsSystem && !actor.IsAdminLike)
            throw CarePlanException.Forbidden("ویرایش اقدام سیستمی فقط برای نقش‌های مدیریتی مجاز است.");

        if (await Context.CareActionCategories.AllAsync(x => x.Id != dto.CategoryId, ct))
            throw CarePlanException.BadRequest("دسته‌بندی انتخاب‌شده یافت نشد.");

        entity.CategoryId = dto.CategoryId;
        entity.Title = dto.Title.Trim();
        entity.Description = dto.Description?.Trim();
        entity.Goal = dto.Goal?.Trim();
        entity.DefaultScheduledTime = ParseTime(dto.DefaultScheduledTime);
        entity.DefaultFrequencyPerDay = dto.DefaultFrequencyPerDay;
        entity.DefaultRecurrenceType = dto.DefaultRecurrenceType;
        entity.DefaultPriority = dto.DefaultPriority;
        entity.DefaultAssignedRole = dto.DefaultAssignedRole;
        entity.RecordingCriteria = dto.RecordingCriteria?.Trim();
        entity.AlertCondition = dto.AlertCondition?.Trim();
        entity.RecommendedOutputType = dto.RecommendedOutputType;
        entity.RequiresEvidence = dto.RequiresEvidence;
        entity.IsVisibleToPatient = dto.IsVisibleToPatient;
        entity.IsActive = dto.IsActive;
        if (dto.SortOrder.HasValue) entity.SortOrder = dto.SortOrder.Value;
        entity.UpdatedById = actor.UserId;
        entity.UpdatedAtUtc = DateTime.UtcNow;

        await SaveAsync(ct);
        AddAudit(actor, "Update", nameof(CareActionDefinition), entity.Id.ToString(), entity.Title);
        await SaveAsync(ct);

        entity.Category = await Context.CareActionCategories.AsNoTracking().FirstAsync(c => c.Id == entity.CategoryId, ct);
        return Map(entity);
    }

    private async Task<string> GenerateUniqueCodeAsync(string title, CancellationToken ct)
    {
        var baseCode = new string(title.Trim().ToUpperInvariant().Where(char.IsLetterOrDigit).ToArray());
        if (baseCode.Length > 30) baseCode = baseCode[..30];
        if (string.IsNullOrEmpty(baseCode)) baseCode = "ACTION";

        var code = baseCode;
        var counter = 1;
        while (await Context.CareActionDefinitions.AnyAsync(x => x.Code == code, ct))
        {
            code = $"{baseCode}_{counter++}";
        }
        return code;
    }

    private static CareActionDefinitionDto Map(CareActionDefinition d) => new()
    {
        Id = d.Id,
        Code = d.Code,
        CategoryId = d.CategoryId,
        CategoryTitle = d.Category?.Title ?? string.Empty,
        CategoryIconKey = d.Category?.IconKey,
        Title = d.Title,
        Description = d.Description,
        Goal = d.Goal,
        DefaultScheduledTime = d.DefaultScheduledTime == null ? null : FormatTime(d.DefaultScheduledTime.Value),
        DefaultFrequencyPerDay = d.DefaultFrequencyPerDay,
        DefaultRecurrenceType = d.DefaultRecurrenceType,
        DefaultPriority = d.DefaultPriority,
        DefaultAssignedRole = d.DefaultAssignedRole,
        RecordingCriteria = d.RecordingCriteria,
        AlertCondition = d.AlertCondition,
        RecommendedOutputType = d.RecommendedOutputType,
        RequiresEvidence = d.RequiresEvidence,
        IsVisibleToPatient = d.IsVisibleToPatient,
        IsSystem = d.IsSystem,
        IsActive = d.IsActive,
        SortOrder = d.SortOrder
    };
}
