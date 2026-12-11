using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

/// <summary>
/// کتابخانه تمپلیت‌های هوشمند مراقبتی: خواندن/ایجاد/ویرایش تمپلیت‌ها، اعمال تمپلیت روی
/// برنامه فعال (به‌صورت وظایف واقعی با جلوگیری از تکرار) و ذخیره برنامه به‌عنوان تمپلیت.
/// تمپلیت هرگز بدون تأیید کاربر به برنامه فعال تبدیل نمی‌شود؛ این سرویس فقط ابزار تبدیل است.
/// </summary>
public class CarePlanTemplateService : CarePlanServiceBase, ICarePlanTemplateService
{
    private readonly ICarePlanRealtimeDispatcher? _realtime;

    public CarePlanTemplateService(
        ApplicationDbContext context,
        IPatientService patientService,
        ITenantContext? tenant = null,
        ICarePlanRealtimeDispatcher? realtime = null)
        : base(context, patientService, tenant)
    {
        _realtime = realtime;
    }

    // ======================= خواندن تمپلیت‌ها =======================

    public async Task<List<CarePlanTemplateSummaryDto>> GetTemplatesAsync(CarePlanTemplateQueryDto query, CarePlanActor actor, CancellationToken ct = default)
    {
        var q = Context.CarePlanTemplates.AsNoTracking().AsQueryable();

        if (!query.IncludeInactive) q = q.Where(t => t.IsActive);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(t => EF.Functions.ILike(t.Title, $"%{term}%")
                             || (t.Description != null && EF.Functions.ILike(t.Description, $"%{term}%"))
                             || EF.Functions.ILike(t.Code, $"%{term}%"));
        }

        if (!string.IsNullOrWhiteSpace(query.Tag))
        {
            var tag = query.Tag.Trim();
            q = q.Where(t => t.ConditionTagsJson != null && EF.Functions.ILike(t.ConditionTagsJson, $"%\"{tag}\"%"));
        }

        var templates = await q
            .OrderByDescending(t => t.IsSystem)
            .ThenBy(t => t.SortOrder)
            .ThenBy(t => t.Id)
            .Select(t => new
            {
                t.Id,
                t.Code,
                t.Title,
                t.Description,
                t.ConditionTagsJson,
                t.TargetAgeMin,
                t.TargetAgeMax,
                t.TargetCareLevel,
                t.IsSystem,
                t.IsActive,
                t.Version,
                t.SortOrder,
                ItemsCount = t.Items.Count
            })
            .ToListAsync(ct);

        return templates.Select(t => new CarePlanTemplateSummaryDto
        {
            Id = t.Id,
            Code = t.Code,
            Title = t.Title,
            Description = t.Description,
            ConditionTags = DeserializeStringList(t.ConditionTagsJson),
            TargetAgeMin = t.TargetAgeMin,
            TargetAgeMax = t.TargetAgeMax,
            TargetCareLevel = t.TargetCareLevel,
            IsSystem = t.IsSystem,
            IsActive = t.IsActive,
            Version = t.Version,
            SortOrder = t.SortOrder,
            ItemsCount = t.ItemsCount
        }).ToList();
    }

    public async Task<CarePlanTemplateDto> GetTemplateByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        var template = await Context.CarePlanTemplates.AsNoTracking()
            .Include(t => t.Items).ThenInclude(i => i.Category)
            .Include(t => t.Items).ThenInclude(i => i.ActionDefinition)
            .FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw CarePlanException.NotFound("تمپلیت مراقبتی یافت نشد.");

        return MapTemplate(template);
    }

    // ======================= ایجاد/ویرایش تمپلیت =======================

    public async Task<CarePlanTemplateDto> CreateTemplateAsync(CreateCarePlanTemplateDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        await ValidateItemsAsync(dto.Items, ct);

        var code = string.IsNullOrWhiteSpace(dto.Code)
            ? await GenerateUniqueCodeAsync(dto.Title, ct)
            : dto.Code!.Trim().ToUpperInvariant();

        if (await Context.CarePlanTemplates.AnyAsync(t => t.Code == code, ct))
            throw CarePlanException.Conflict("کد تمپلیت تکراری است.");

        var maxOrder = await Context.CarePlanTemplates.MaxAsync(t => (int?)t.SortOrder, ct) ?? 0;

        var template = new CarePlanTemplate
        {
            Code = code,
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim(),
            ConditionTagsJson = SerializeStringList(dto.ConditionTags),
            TargetAgeMin = dto.TargetAgeMin,
            TargetAgeMax = dto.TargetAgeMax,
            TargetCareLevel = dto.TargetCareLevel,
            IsSystem = dto.IsSystem && actor.IsAdminLike,
            IsActive = true,
            Version = 1,
            SortOrder = dto.SortOrder ?? maxOrder + 1,
            CreatedById = actor.UserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        var order = 0;
        foreach (var item in dto.Items)
        {
            template.Items.Add(new CarePlanTemplateItem
            {
                ActionDefinitionId = item.ActionDefinitionId,
                CategoryId = item.CategoryId,
                Title = item.Title.Trim(),
                Instructions = item.Instructions?.Trim(),
                Goal = item.Goal?.Trim(),
                DefaultScheduledTime = ParseTimeOrNull(item.DefaultScheduledTime),
                DefaultFrequencyPerDay = item.DefaultFrequencyPerDay,
                DefaultRecurrenceType = item.DefaultRecurrenceType,
                DefaultPriority = item.DefaultPriority,
                DefaultAssignedRole = item.DefaultAssignedRole,
                RecordingCriteria = item.RecordingCriteria?.Trim(),
                AlertCondition = item.AlertCondition?.Trim(),
                OutputType = item.OutputType,
                RequiresEvidence = item.RequiresEvidence,
                IsVisibleToPatient = item.IsVisibleToPatient,
                OrderIndex = item.OrderIndex > 0 ? item.OrderIndex : order
            });
            order++;
        }

        Context.CarePlanTemplates.Add(template);
        await SaveAsync(ct);
        AddAudit(actor, "Create", nameof(CarePlanTemplate), template.Id.ToString(), template.Title);
        await SaveAsync(ct);

        return await GetTemplateByIdAsync(template.Id, actor, ct);
    }

    public async Task<CarePlanTemplateDto> UpdateTemplateAsync(int id, UpdateCarePlanTemplateDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var template = await Context.CarePlanTemplates
            .Include(t => t.Items)
            .FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw CarePlanException.NotFound("تمپلیت مراقبتی یافت نشد.");

        if (template.IsSystem && !actor.IsAdminLike)
            throw CarePlanException.Forbidden("ویرایش تمپلیت سیستمی فقط برای نقش‌های مدیریتی مجاز است.");

        await ValidateItemsAsync(dto.Items, ct);

        template.Title = dto.Title.Trim();
        template.Description = dto.Description?.Trim();
        template.ConditionTagsJson = SerializeStringList(dto.ConditionTags);
        template.TargetAgeMin = dto.TargetAgeMin;
        template.TargetAgeMax = dto.TargetAgeMax;
        template.TargetCareLevel = dto.TargetCareLevel;
        template.IsActive = dto.IsActive;
        if (dto.SortOrder.HasValue) template.SortOrder = dto.SortOrder.Value;
        template.Version += 1;
        template.UpdatedById = actor.UserId;
        template.UpdatedAtUtc = DateTime.UtcNow;

        // بازنویسی آیتم‌ها (مجموعه‌ای است و حذف قبلی‌ها لازم است).
        Context.CarePlanTemplateItems.RemoveRange(template.Items);
        template.Items.Clear();

        var order = 0;
        foreach (var item in dto.Items)
        {
            template.Items.Add(new CarePlanTemplateItem
            {
                TemplateId = template.Id,
                ActionDefinitionId = item.ActionDefinitionId,
                CategoryId = item.CategoryId,
                Title = item.Title.Trim(),
                Instructions = item.Instructions?.Trim(),
                Goal = item.Goal?.Trim(),
                DefaultScheduledTime = ParseTimeOrNull(item.DefaultScheduledTime),
                DefaultFrequencyPerDay = item.DefaultFrequencyPerDay,
                DefaultRecurrenceType = item.DefaultRecurrenceType,
                DefaultPriority = item.DefaultPriority,
                DefaultAssignedRole = item.DefaultAssignedRole,
                RecordingCriteria = item.RecordingCriteria?.Trim(),
                AlertCondition = item.AlertCondition?.Trim(),
                OutputType = item.OutputType,
                RequiresEvidence = item.RequiresEvidence,
                IsVisibleToPatient = item.IsVisibleToPatient,
                OrderIndex = item.OrderIndex > 0 ? item.OrderIndex : order
            });
            order++;
        }

        await SaveAsync(ct);
        AddAudit(actor, "Update", nameof(CarePlanTemplate), template.Id.ToString(), template.Title);
        await SaveAsync(ct);

        return await GetTemplateByIdAsync(template.Id, actor, ct);
    }

    // ======================= اعمال تمپلیت روی برنامه فعال =======================

    public async Task<ApplyTemplateResultDto> ApplyTemplateAsync(int carePlanId, ApplyTemplateRequestDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var plan = await RequirePlanWriteAsync(carePlanId, actor, ct);

        var template = await Context.CarePlanTemplates
            .Include(t => t.Items)
            .FirstOrDefaultAsync(t => t.Id == dto.TemplateId, ct)
            ?? throw CarePlanException.NotFound("تمپلیت مراقبتی یافت نشد.");

        if (!template.IsActive && !actor.IsAdminLike)
            throw CarePlanException.BadRequest("این تمپلیت غیرفعال است و قابل اعمال نیست.");

        var excludedCodes = (dto.ExcludedActionCodes ?? new List<string>())
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(x => x.Trim().ToUpperInvariant())
            .ToHashSet();
        var excludedTitles = (dto.ExcludedTitles ?? new List<string>())
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(NormalizeTitle)
            .ToHashSet();

        // کد اقدام هر آیتم (برای احترام به ExcludedActionCodes).
        var actionIds = template.Items
            .Where(i => i.ActionDefinitionId.HasValue)
            .Select(i => i.ActionDefinitionId!.Value)
            .Distinct()
            .ToList();
        var actionCodeById = await Context.CareActionDefinitions.AsNoTracking()
            .Where(d => actionIds.Contains(d.Id))
            .Select(d => new { d.Id, d.Code })
            .ToDictionaryAsync(d => d.Id, d => d.Code, ct);

        // عنوان‌های موجود برنامه برای جلوگیری از تکرار.
        var existingTitles = await Context.CareTasks.AsNoTracking()
            .Where(t => t.CarePlanId == carePlanId)
            .Select(t => t.Title)
            .ToListAsync(ct);
        var existingTitleSet = existingTitles.Select(NormalizeTitle).ToHashSet();

        var startDate = (dto.StartDate ?? DateTime.UtcNow).Date;
        var endDate = dto.EndDate?.Date;
        if (endDate.HasValue && endDate.Value < startDate)
            throw CarePlanException.BadRequest("تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.");

        var maxOrder = await Context.CareTasks.Where(t => t.CarePlanId == carePlanId)
            .MaxAsync(t => (int?)t.OrderIndex, ct) ?? 0;

        var result = new ApplyTemplateResultDto
        {
            CarePlanId = carePlanId,
            TemplateId = template.Id
        };

        foreach (var item in template.Items.OrderBy(i => i.OrderIndex).ThenBy(i => i.Id))
        {
            var itemCode = item.ActionDefinitionId.HasValue && actionCodeById.TryGetValue(item.ActionDefinitionId.Value, out var code)
                ? code
                : null;

            if (itemCode != null && excludedCodes.Contains(itemCode.ToUpperInvariant()))
            {
                result.SkippedTitles.Add(item.Title);
                continue;
            }

            var normalizedTitle = NormalizeTitle(item.Title);
            if (excludedTitles.Contains(normalizedTitle))
            {
                result.SkippedTitles.Add(item.Title);
                continue;
            }

            if (dto.SkipDuplicates && existingTitleSet.Contains(normalizedTitle))
            {
                result.SkippedDuplicateCount++;
                result.SkippedTitles.Add(item.Title);
                continue;
            }

            maxOrder++;
            var task = new CareTask
            {
                CarePlanId = carePlanId,
                CategoryId = item.CategoryId,
                Title = item.Title,
                Instructions = item.Instructions ?? string.Empty,
                AssignedRole = item.DefaultAssignedRole,
                TaskStartDate = startDate,
                TaskEndDate = endDate,
                ScheduledTime = item.DefaultScheduledTime ?? TimeSpan.Zero,
                RecurrenceType = item.DefaultRecurrenceType,
                RecurrenceInterval = 1,
                Priority = item.DefaultPriority,
                OutputType = item.OutputType,
                RequiresEvidence = item.RequiresEvidence,
                WarnIfNotExecuted = true,
                IsVisibleToPatient = item.IsVisibleToPatient,
                OrderIndex = maxOrder,
                IsActive = true,
                CreatedById = actor.UserId,
                CreatedAtUtc = DateTime.UtcNow
            };

            Context.CareTasks.Add(task);
            existingTitleSet.Add(normalizedTitle);
            result.AddedCount++;
            result.AddedTitles.Add(item.Title);
        }

        await SaveAsync(ct);

        AddChangeLog(carePlanId, nameof(CarePlanTemplate), template.Id.ToString(), "ApplyTemplate", null,
            System.Text.Json.JsonSerializer.Serialize(new
            {
                templateId = template.Id,
                templateCode = template.Code,
                added = result.AddedCount,
                skippedDuplicates = result.SkippedDuplicateCount
            }, JsonOptions), $"اعمال تمپلیت «{template.Title}»", actor);
        AddAudit(actor, "ApplyTemplate", nameof(CarePlan), carePlanId.ToString(),
            $"تمپلیت {template.Code} — افزوده: {result.AddedCount}، تکراری: {result.SkippedDuplicateCount}");
        await SaveAsync(ct);

        if (result.AddedCount > 0)
            await NotifyPlanChangedAsync(plan.CareRecipientId, carePlanId, "برنامه مراقبتی به‌روزرسانی شد.");

        return result;
    }

    // ======================= ذخیره برنامه به‌عنوان تمپلیت =======================

    public async Task<CarePlanTemplateDto> SavePlanAsTemplateAsync(int carePlanId, SavePlanAsTemplateDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanWriteAsync(carePlanId, actor, ct);

        if (string.IsNullOrWhiteSpace(dto.Title))
            throw CarePlanException.BadRequest("عنوان تمپلیت الزامی است.");

        var tasks = await Context.CareTasks.AsNoTracking()
            .Where(t => t.CarePlanId == carePlanId && t.IsActive)
            .OrderBy(t => t.OrderIndex)
            .ToListAsync(ct);

        if (tasks.Count == 0)
            throw CarePlanException.BadRequest("برنامه فعال هیچ وظیفه‌ای برای تبدیل به تمپلیت ندارد.");

        var code = await GenerateUniqueCodeAsync(dto.Title, ct);
        var maxOrder = await Context.CarePlanTemplates.MaxAsync(t => (int?)t.SortOrder, ct) ?? 0;

        var template = new CarePlanTemplate
        {
            Code = code,
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim(),
            ConditionTagsJson = SerializeStringList(dto.ConditionTags),
            IsSystem = false,
            IsActive = true,
            Version = 1,
            SortOrder = maxOrder + 1,
            CreatedById = actor.UserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        var order = 0;
        foreach (var task in tasks)
        {
            template.Items.Add(new CarePlanTemplateItem
            {
                CategoryId = task.CategoryId,
                Title = task.Title,
                Instructions = string.IsNullOrWhiteSpace(task.Instructions) ? null : task.Instructions,
                DefaultScheduledTime = task.ScheduledTime == TimeSpan.Zero ? null : task.ScheduledTime,
                DefaultFrequencyPerDay = null,
                DefaultRecurrenceType = task.RecurrenceType,
                DefaultPriority = task.Priority,
                DefaultAssignedRole = task.AssignedRole,
                OutputType = task.OutputType,
                RequiresEvidence = task.RequiresEvidence,
                IsVisibleToPatient = task.IsVisibleToPatient,
                OrderIndex = order++
            });
        }

        Context.CarePlanTemplates.Add(template);
        await SaveAsync(ct);
        AddAudit(actor, "SaveAsTemplate", nameof(CarePlanTemplate), template.Id.ToString(),
            $"از برنامه {carePlanId} — {template.Title}");
        await SaveAsync(ct);

        return await GetTemplateByIdAsync(template.Id, actor, ct);
    }

    // ======================= کمکی‌های داخلی =======================

    private async Task ValidateItemsAsync(IReadOnlyCollection<CarePlanTemplateItemInputDto> items, CancellationToken ct)
    {
        if (items.Count == 0)
            throw CarePlanException.BadRequest("تمپلیت باید حداقل یک اقدام داشته باشد.");

        foreach (var item in items)
        {
            if (string.IsNullOrWhiteSpace(item.Title))
                throw CarePlanException.BadRequest("عنوان همه اقدامات تمپلیت الزامی است.");
        }

        var categoryIds = items.Select(i => i.CategoryId).Distinct().ToList();
        var existingCategories = await Context.CareActionCategories
            .Where(c => categoryIds.Contains(c.Id))
            .Select(c => c.Id)
            .ToListAsync(ct);

        var missing = categoryIds.Except(existingCategories).ToList();
        if (missing.Count > 0)
            throw CarePlanException.BadRequest("یک یا چند دسته‌بندی انتخاب‌شده یافت نشد.");

        var actionIds = items.Where(i => i.ActionDefinitionId.HasValue)
            .Select(i => i.ActionDefinitionId!.Value).Distinct().ToList();
        if (actionIds.Count > 0)
        {
            var existingActions = await Context.CareActionDefinitions
                .Where(d => actionIds.Contains(d.Id))
                .Select(d => d.Id)
                .ToListAsync(ct);
            if (actionIds.Except(existingActions).Any())
                throw CarePlanException.BadRequest("یک یا چند اقدام ارجاع‌شده یافت نشد.");
        }
    }

    private async Task<string> GenerateUniqueCodeAsync(string title, CancellationToken ct)
    {
        var baseCode = new string(title.Trim().ToUpperInvariant().Where(char.IsLetterOrDigit).ToArray());
        if (baseCode.Length > 30) baseCode = baseCode[..30];
        if (string.IsNullOrEmpty(baseCode)) baseCode = "TPL";

        var code = baseCode;
        var counter = 1;
        while (await Context.CarePlanTemplates.AnyAsync(t => t.Code == code, ct))
        {
            code = $"{baseCode}_{counter++}";
        }
        return code;
    }

    private async Task NotifyPlanChangedAsync(int careRecipientId, int carePlanId, string message)
    {
        if (_realtime is null) return;
        try
        {
            await _realtime.NotifyPlanChangedAsync(careRecipientId, carePlanId, message, "/portal/care-plan");
        }
        catch
        {
            // خطای RealTime نباید عملیات اصلی را متوقف کند.
        }
    }

    private static string NormalizeTitle(string title) =>
        title.Trim().Replace("‌", " ").Replace("  ", " ").ToLowerInvariant();

    private static TimeSpan? ParseTimeOrNull(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        return TimeSpan.TryParseExact(value.Trim(), @"hh\:mm", null, out var ts) ? ts : null;
    }

    private static CarePlanTemplateDto MapTemplate(CarePlanTemplate t) => new()
    {
        Id = t.Id,
        Code = t.Code,
        Title = t.Title,
        Description = t.Description,
        ConditionTags = DeserializeTags(t.ConditionTagsJson),
        TargetAgeMin = t.TargetAgeMin,
        TargetAgeMax = t.TargetAgeMax,
        TargetCareLevel = t.TargetCareLevel,
        IsSystem = t.IsSystem,
        IsActive = t.IsActive,
        Version = t.Version,
        SortOrder = t.SortOrder,
        ItemsCount = t.Items.Count,
        Items = t.Items
            .OrderBy(i => i.OrderIndex).ThenBy(i => i.Id)
            .Select(i => new CarePlanTemplateItemDto
            {
                Id = i.Id,
                ActionDefinitionId = i.ActionDefinitionId,
                ActionCode = i.ActionDefinition?.Code,
                CategoryId = i.CategoryId,
                CategoryTitle = i.Category?.Title ?? string.Empty,
                Title = i.Title,
                Instructions = i.Instructions,
                Goal = i.Goal,
                DefaultScheduledTime = i.DefaultScheduledTime == null ? null : i.DefaultScheduledTime.Value.ToString(@"hh\:mm"),
                DefaultFrequencyPerDay = i.DefaultFrequencyPerDay,
                DefaultRecurrenceType = i.DefaultRecurrenceType,
                DefaultPriority = i.DefaultPriority,
                DefaultAssignedRole = i.DefaultAssignedRole,
                RecordingCriteria = i.RecordingCriteria,
                AlertCondition = i.AlertCondition,
                OutputType = i.OutputType,
                RequiresEvidence = i.RequiresEvidence,
                IsVisibleToPatient = i.IsVisibleToPatient,
                OrderIndex = i.OrderIndex
            }).ToList()
    };

    private static List<string> DeserializeTags(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<string>();
        try
        {
            return System.Text.Json.JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();
        }
        catch
        {
            return new List<string>();
        }
    }
}
