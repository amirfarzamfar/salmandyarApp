using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

public class CarePlanService : CarePlanServiceBase, ICarePlanService
{
    /// <summary>افق پیش‌فرض تولید زمان‌بندی هنگام انتشار (روز).</summary>
    private const int SchedulingHorizonDays = 3;

    private readonly ICarePlanRealtimeDispatcher? _realtime;
    private readonly ICareTaskService _taskService;
    private readonly ITenantContext _tenant;

    public CarePlanService(
        ApplicationDbContext context,
        IPatientService patientService,
        ITenantContext tenant,
        ICareTaskService taskService,
        ICarePlanRealtimeDispatcher? realtime = null)
        : base(context, patientService, tenant)
    {
        _tenant = tenant;
        _taskService = taskService;
        _realtime = realtime;
    }

    /// <summary>اطلاع‌رسانی RealTime تغییر برنامه به گروه بیمار (خطا نباید عملیات اصلی را متوقف کند).</summary>
    private async Task NotifyPlanChangedAsync(int carePlanId, string message)
    {
        if (_realtime is null) return;
        try
        {
            var patientId = await Context.CarePlans.AsNoTracking()
                .Where(p => p.Id == carePlanId)
                .Select(p => p.CareRecipientId)
                .FirstOrDefaultAsync();
            if (patientId == 0) return;
            await _realtime.NotifyPlanChangedAsync(patientId, carePlanId, message, "/portal/care-plan");
        }
        catch
        {
            // نادیده گرفتن خطای ارسال RealTime
        }
    }

    // ======================= لیست و جزئیات =======================

    public async Task<PagedResponse<CarePlanListItemDto>> GetPagedAsync(CarePlanListQueryDto query, CarePlanActor actor, CancellationToken ct = default)
    {
        var page = query.PageNumber < 1 ? 1 : query.PageNumber;
        var size = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = Context.CarePlans.AsNoTracking().AsQueryable();

        // ---- محدوده سازمانی ----
        q = q.Where(x => Context.VisibleCareRecipientIds(_tenant).Contains(x.CareRecipientId));

        // ---- محدوده دسترسی ----
        if (actor.IsPatientLike)
        {
            q = q.Where(x => x.CareRecipient.UserId == actor.UserId || x.CareRecipient.FamilyMemberId == actor.UserId);
        }
        else if (!actor.IsSupervisorLike)
        {
            var userId = actor.UserId;
            if (actor.IsCaregiverRole)
            {
                // پرستار: فقط بیمارانِ در بازهٔ تخصیص فعال جاری (تا یک ساعت پس از پایان شیفت)
                var shiftPatientIds = (await GetShiftActivePatientIdsAsync(userId)).ToList();
                q = q.Where(x => x.SupervisorId == userId || shiftPatientIds.Contains(x.CareRecipientId));
            }
            else
            {
                q = q.Where(x => x.PrimaryCaregiverId == userId
                                 || x.SupervisorId == userId
                                 || Context.CareAssignments.Any(a => a.PatientId == x.CareRecipientId
                                                                     && a.CaregiverId == userId
                                                                     && a.Status == AssignmentStatus.Active));
            }
        }

        if (query.PatientId.HasValue) q = q.Where(x => x.CareRecipientId == query.PatientId.Value);
        if (query.Status.HasValue) q = q.Where(x => x.Status == query.Status.Value);
        if (!string.IsNullOrWhiteSpace(query.CaregiverId))
            q = q.Where(x => x.PrimaryCaregiverId == query.CaregiverId);
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(x => x.Title.Contains(term) || x.Description.Contains(term));
        }

        var total = await q.CountAsync(ct);

        var todayStart = DateTime.UtcNow.Date;
        var todayEnd = todayStart.AddDays(1);

        var items = await q
            .OrderByDescending(x => x.UpdatedAtUtc ?? x.CreatedAtUtc)
            .Skip((page - 1) * size)
            .Take(size)
            .Select(x => new CarePlanListItemDto
            {
                Id = x.Id,
                CareRecipientId = x.CareRecipientId,
                CareRecipientName = x.CareRecipient.FirstName + " " + x.CareRecipient.LastName,
                Title = x.Title,
                Status = x.Status,
                Version = x.Version,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                PrimaryCaregiverId = x.PrimaryCaregiverId,
                PrimaryCaregiverName = x.PrimaryCaregiver != null ? x.PrimaryCaregiver.FirstName + " " + x.PrimaryCaregiver.LastName : null,
                SupervisorId = x.SupervisorId,
                SupervisorName = x.Supervisor != null ? x.Supervisor.FirstName + " " + x.Supervisor.LastName : null,
                ActiveTasksCount = x.Tasks.Count(t => t.IsActive),
                PendingOccurrencesToday = Context.CareTaskOccurrences.Count(o =>
                    o.Task.CarePlanId == x.Id
                    && o.Status == CareTaskStatus.Pending
                    && o.ScheduledForUtc >= todayStart
                    && o.ScheduledForUtc < todayEnd),
                CreatedAtUtc = x.CreatedAtUtc,
                UpdatedAtUtc = x.UpdatedAtUtc
            })
            .ToListAsync(ct);

        return new PagedResponse<CarePlanListItemDto>
        {
            Items = items,
            TotalCount = total,
            PageNumber = page,
            PageSize = size
        };
    }

    public async Task<CarePlanDetailDto> GetByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        var plan = await RequirePlanReadAsync(id, actor, ct);
        return await MapDetailAsync(plan.Id, ct);
    }

    // ======================= ایجاد و ویرایش =======================

    public async Task<CarePlanDetailDto> CreateAsync(CreateCarePlanDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var recipientExists = await Context.CareRecipients.AnyAsync(x => x.Id == dto.CareRecipientId, ct);
        if (!recipientExists) throw CarePlanException.BadRequest("بیمار انتخاب‌شده یافت نشد.");

        var plan = new CarePlan
        {
            CareRecipientId = dto.CareRecipientId,
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim() ?? string.Empty,
            StartDate = dto.StartDate,
            EndDate = dto.EndDate,
            Status = CarePlanStatus.Draft,
            Version = 1,
            BasedOnPlanId = dto.BasedOnPlanId,
            PrimaryCaregiverId = dto.PrimaryCaregiverId,
            SupervisorId = dto.SupervisorId,
            CreatedById = actor.UserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        Context.CarePlans.Add(plan);
        await SaveAsync(ct);

        if (dto.BasedOnPlanId.HasValue && dto.BasedOnPlanId.Value != plan.Id)
        {
            await CopyChildrenAsync(dto.BasedOnPlanId.Value, plan.Id, copyAssessment: true, copyGoals: true, copyTasks: true, copyMedications: true, copyMonitoring: true, ct);
            await SaveAsync(ct);
        }

        AddChangeLog(plan.Id, nameof(CarePlan), plan.Id.ToString(), "Create", null,
            JsonSerializer.Serialize(new { plan.Title, plan.CareRecipientId, plan.StartDate, plan.EndDate }, JsonOptions),
            null, actor);
        AddAudit(actor, "CreateCarePlan", nameof(CarePlan), plan.Id.ToString());
        await SaveAsync(ct);

        return await MapDetailAsync(plan.Id, ct);
    }

    public async Task<CarePlanDetailDto> UpdateAsync(int id, UpdateCarePlanDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var plan = await RequirePlanWriteAsync(id, actor, ct);

        if (plan.Status is CarePlanStatus.Archived or CarePlanStatus.Completed)
            throw CarePlanException.BadRequest("برنامه آرشیوشده یا تکمیل‌شده قابل ویرایش نیست.");

        if (plan.Version != dto.Version)
            throw CarePlanException.Conflict();

        var oldJson = JsonSerializer.Serialize(new { plan.Title, plan.Description, plan.StartDate, plan.EndDate, plan.PrimaryCaregiverId, plan.SupervisorId }, JsonOptions);

        plan.Title = dto.Title.Trim();
        plan.Description = dto.Description?.Trim() ?? string.Empty;
        plan.StartDate = dto.StartDate;
        plan.EndDate = dto.EndDate;
        plan.PrimaryCaregiverId = dto.PrimaryCaregiverId;
        plan.SupervisorId = dto.SupervisorId;
        plan.UpdatedById = actor.UserId;
        plan.UpdatedAtUtc = DateTime.UtcNow;

        var wasActive = plan.Status == CarePlanStatus.Active;
        if (wasActive) plan.Version += 1;

        await SaveAsync(ct);

        if (wasActive)
        {
            await WriteVersionAsync(plan, "ویرایش برنامه فعال", actor, ct);
            await SaveAsync(ct);
        }

        AddChangeLog(plan.Id, nameof(CarePlan), plan.Id.ToString(), "Update", oldJson,
            JsonSerializer.Serialize(new { plan.Title, plan.Description, plan.StartDate, plan.EndDate, plan.PrimaryCaregiverId, plan.SupervisorId }, JsonOptions),
            null, actor);
        await SaveAsync(ct);

        return await MapDetailAsync(plan.Id, ct);
    }

    public async Task<CarePlanDetailDto> ChangeStatusAsync(int id, CarePlanStatus targetStatus, CarePlanStatusChangeDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var plan = await RequirePlanWriteAsync(id, actor, ct);

        if (!IsTransitionAllowed(plan.Status, targetStatus))
            throw CarePlanException.BadRequest($"تغییر وضعیت از «{plan.Status}» به «{targetStatus}» مجاز نیست.");

        if (targetStatus == CarePlanStatus.Archived && string.IsNullOrWhiteSpace(dto.Reason))
            throw CarePlanException.BadRequest("ثبت علت برای آرشیو برنامه الزامی است.");

        var previous = plan.Status;
        plan.Status = targetStatus;
        plan.UpdatedById = actor.UserId;
        plan.UpdatedAtUtc = DateTime.UtcNow;

        if (targetStatus == CarePlanStatus.Active)
        {
            plan.PublishedById = actor.UserId;
            plan.PublishedAtUtc = DateTime.UtcNow;
        }
        if (targetStatus == CarePlanStatus.Archived)
        {
            plan.ArchivedReason = dto.Reason?.Trim();
        }

        if (targetStatus is CarePlanStatus.Active)
        {
            // انتشار اتمیک: تغییر وضعیت + نسخه‌بندی + تاریخچه/Audit + تولید زمان‌بندی در یک تراکنش واحد.
            // در صورت بروز هر خطا، کل عملیات بازگردانی می‌شود و برنامه در وضعیت پیش‌نویس باقی می‌ماند
            // تا هیچ‌گاه برنامه‌ای بدون Occurrence واقعی در وضعیت Active باقی نماند.
            await using var tx = await Context.Database.BeginTransactionAsync(ct);
            try
            {
                await SaveAsync(ct); // Status -> Active

                var version = await WriteVersionAsync(plan,
                    previous == CarePlanStatus.Draft ? "انتشار برنامه" : "تغییر وضعیت برنامه", actor, ct);
                await SaveAsync(ct);

                // تولید Occurrenceها برای افق زمان‌بندی؛ شکست آن کل انتشار را باطل می‌کند.
                var todayUtc = DateTime.UtcNow.Date;
                var toUtc = todayUtc.AddDays(SchedulingHorizonDays + 1);
                var generatedCount = await _taskService.GenerateOccurrencesAsync(plan.Id, todayUtc, toUtc, actor, ct);

                AddChangeLog(plan.Id, nameof(CarePlan), plan.Id.ToString(), "StatusChange",
                    JsonSerializer.Serialize(new { Status = previous }, JsonOptions),
                    JsonSerializer.Serialize(new { Status = plan.Status, Version = version.VersionNumber, GeneratedOccurrences = generatedCount }, JsonOptions),
                    dto.Reason, actor);
                AddAudit(actor, $"CarePlanStatus_{targetStatus}", nameof(CarePlan), plan.Id.ToString(),
                    dto.Reason is null ? $"occurrences:{generatedCount}" : $"{dto.Reason}; occurrences:{generatedCount}");
                await SaveAsync(ct);

                await tx.CommitAsync(ct);
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync(ct);
                if (ex is CarePlanException) throw;
                throw CarePlanException.BadRequest("انتشار برنامه ناموفق بود و تغییرات بازگردانی شد؛ لطفاً دوباره تلاش کنید.");
            }
        }
        else
        {
            await SaveAsync(ct);

            AddChangeLog(plan.Id, nameof(CarePlan), plan.Id.ToString(), "StatusChange",
                JsonSerializer.Serialize(new { Status = previous }, JsonOptions),
                JsonSerializer.Serialize(new { Status = plan.Status }, JsonOptions),
                dto.Reason, actor);
            AddAudit(actor, $"CarePlanStatus_{targetStatus}", nameof(CarePlan), plan.Id.ToString(), dto.Reason);
            await SaveAsync(ct);
        }

        await NotifyPlanChangedAsync(plan.Id, $"وضعیت برنامه به «{targetStatus}» تغییر کرد.");
        return await MapDetailAsync(plan.Id, ct);
    }

    public async Task<CarePlanDetailDto> CopyAsync(int sourcePlanId, CopyCarePlanDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var source = await RequirePlanReadAsync(sourcePlanId, actor, ct);

        var newPlan = new CarePlan
        {
            CareRecipientId = source.CareRecipientId,
            Title = string.IsNullOrWhiteSpace(dto.Title) ? $"{source.Title} (نسخه جدید)" : dto.Title!.Trim(),
            Description = source.Description,
            StartDate = dto.StartDate,
            EndDate = dto.EndDate,
            Status = CarePlanStatus.Draft,
            Version = 1,
            BasedOnPlanId = source.Id,
            PrimaryCaregiverId = source.PrimaryCaregiverId,
            SupervisorId = source.SupervisorId,
            CreatedById = actor.UserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        Context.CarePlans.Add(newPlan);
        await SaveAsync(ct);

        await CopyChildrenAsync(source.Id, newPlan.Id, dto.CopyAssessment, dto.CopyGoals, dto.CopyTasks, dto.CopyMedications, dto.CopyMonitoring, ct);
        await SaveAsync(ct);

        AddChangeLog(newPlan.Id, nameof(CarePlan), newPlan.Id.ToString(), "Copy", null,
            JsonSerializer.Serialize(new { BasedOnPlanId = source.Id }, JsonOptions), null, actor);
        AddAudit(actor, "CopyCarePlan", nameof(CarePlan), newPlan.Id.ToString(), $"from:{source.Id}");
        await SaveAsync(ct);

        return await MapDetailAsync(newPlan.Id, ct);
    }

    public async Task<List<CarePlanVersionDto>> GetVersionsAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanReadAsync(id, actor, ct);
        return await Context.CarePlanVersions.AsNoTracking()
            .Where(x => x.CarePlanId == id)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderByDescending(x => x.VersionNumber)
            .Select(x => new CarePlanVersionDto
            {
                Id = x.Id,
                VersionNumber = x.VersionNumber,
                ContentHash = x.ContentHash,
                ChangeSummary = x.ChangeSummary,
                ChangedByName = x.ChangedByName,
                ChangedAtUtc = x.ChangedAtUtc
            })
            .ToListAsync(ct);
    }

    public async Task<List<CarePlanChangeLogDto>> GetHistoryAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanReadAsync(id, actor, ct);
        return await Context.CarePlanChangeLogs.AsNoTracking()
            .Where(x => x.CarePlanId == id)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderByDescending(x => x.CreatedAtUtc)
            .Take(500)
            .Select(x => new CarePlanChangeLogDto
            {
                Id = x.Id,
                EntityName = x.EntityName,
                EntityId = x.EntityId,
                Action = x.Action,
                Reason = x.Reason,
                ActorName = x.ActorName,
                ActorRole = x.ActorRole,
                CreatedAtUtc = x.CreatedAtUtc
            })
            .ToListAsync(ct);
    }

    // ======================= ارزیابی =======================

    public async Task<CarePlanAssessmentDto> UpsertAssessmentAsync(int planId, UpdateCarePlanAssessmentDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var plan = await RequirePlanWriteAsync(planId, actor, ct);

        var assessment = await Context.CarePlanAssessments
            .Where(x => x.CarePlanId == planId)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderByDescending(x => x.RecordedAtUtc)
            .FirstOrDefaultAsync(ct);

        var isNew = assessment is null;
        if (assessment is null)
        {
            assessment = new CarePlanAssessment { CarePlanId = planId, PlanVersion = plan.Version };
            Context.CarePlanAssessments.Add(assessment);
        }

        assessment.GeneralCondition = dto.GeneralCondition?.Trim() ?? string.Empty;
        assessment.Consciousness = dto.Consciousness;
        assessment.Mobility = dto.Mobility;
        assessment.FallRisk = dto.FallRisk;
        assessment.Nutrition = dto.Nutrition;
        assessment.SkinAndBedSore = dto.SkinAndBedSore;
        assessment.CognitiveAndPsych = dto.CognitiveAndPsych;
        assessment.SpecialNeeds = dto.SpecialNeeds?.Trim() ?? string.Empty;
        assessment.Notes = dto.Notes?.Trim() ?? string.Empty;
        assessment.PlanVersion = plan.Version;
        assessment.RecordedAtUtc = DateTime.UtcNow;
        assessment.RecordedById = actor.UserId;

        await SaveAsync(ct);

        AddChangeLog(planId, nameof(CarePlanAssessment), assessment.Id.ToString(), isNew ? "Create" : "Update",
            null, null, null, actor);
        await SaveAsync(ct);

        var name = await GetUserNameAsync(actor.UserId, ct);
        return MapAssessment(assessment, name);
    }

    // ======================= اهداف =======================

    public async Task<List<CareGoalDto>> GetGoalsAsync(int planId, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanReadAsync(planId, actor, ct);
        return await LoadGoalsAsync(planId, ct);
    }

    private Task<List<CareGoalDto>> LoadGoalsAsync(int planId, CancellationToken ct) =>
        Context.CareGoals.AsNoTracking()
            .Where(x => x.CarePlanId == planId)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderBy(x => x.OrderIndex).ThenBy(x => x.Id)
            .Select(MapGoalExpr)
            .ToListAsync(ct);

    public async Task<CareGoalDto> CreateGoalAsync(int planId, CreateCareGoalDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanWriteAsync(planId, actor, ct);

        var goal = new CareGoal
        {
            CarePlanId = planId,
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim() ?? string.Empty,
            Type = dto.Type,
            MetricName = dto.MetricName,
            MetricUnit = dto.MetricUnit,
            BaselineValue = dto.BaselineValue,
            TargetValue = dto.TargetValue,
            DueDate = dto.DueDate,
            Status = CareGoalStatus.NotStarted,
            OrderIndex = dto.OrderIndex
        };

        Context.CareGoals.Add(goal);
        await SaveAsync(ct);

        AddChangeLog(planId, nameof(CareGoal), goal.Id.ToString(), "Create", null,
            JsonSerializer.Serialize(new { goal.Title, goal.Type }, JsonOptions), null, actor);
        await SaveAsync(ct);

        return MapGoal(goal);
    }

    public async Task<CareGoalDto> UpdateGoalAsync(int planId, int goalId, UpdateCareGoalDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanWriteAsync(planId, actor, ct);

        var goal = await Context.CareGoals
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == goalId && x.CarePlanId == planId, ct)
            ?? throw CarePlanException.NotFound("هدف مراقبتی یافت نشد.");

        var oldJson = JsonSerializer.Serialize(new { goal.Title, goal.TargetValue, goal.Status }, JsonOptions);

        goal.Title = dto.Title.Trim();
        goal.Description = dto.Description?.Trim() ?? string.Empty;
        goal.Type = dto.Type;
        goal.MetricName = dto.MetricName;
        goal.MetricUnit = dto.MetricUnit;
        goal.BaselineValue = dto.BaselineValue;
        goal.TargetValue = dto.TargetValue;
        goal.DueDate = dto.DueDate;
        goal.Status = dto.Status;
        goal.OrderIndex = dto.OrderIndex;

        await SaveAsync(ct);

        AddChangeLog(planId, nameof(CareGoal), goal.Id.ToString(), "Update", oldJson,
            JsonSerializer.Serialize(new { goal.Title, goal.TargetValue, goal.Status }, JsonOptions), null, actor);
        await SaveAsync(ct);

        return MapGoal(goal);
    }

    public async Task DeleteGoalAsync(int planId, int goalId, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanWriteAsync(planId, actor, ct);

        var goal = await Context.CareGoals
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == goalId && x.CarePlanId == planId, ct)
            ?? throw CarePlanException.NotFound("هدف مراقبتی یافت نشد.");

        Context.CareGoals.Remove(goal);
        AddChangeLog(planId, nameof(CareGoal), goalId.ToString(), "Delete",
            JsonSerializer.Serialize(new { goal.Title }, JsonOptions), null, null, actor);
        await SaveAsync(ct);
    }

    // ======================= کمکی‌های داخلی =======================

    private static bool IsTransitionAllowed(CarePlanStatus from, CarePlanStatus to) => from switch
    {
        CarePlanStatus.Draft => to is CarePlanStatus.Active or CarePlanStatus.Archived,
        CarePlanStatus.Active => to is CarePlanStatus.Suspended or CarePlanStatus.Completed or CarePlanStatus.Archived,
        CarePlanStatus.Suspended => to is CarePlanStatus.Active or CarePlanStatus.Completed or CarePlanStatus.Archived,
        CarePlanStatus.Completed => to is CarePlanStatus.Archived,
        CarePlanStatus.Archived => false,
        _ => false
    };

    private async Task<string?> GetUserNameAsync(string? userId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(userId)) return null;
        return await Context.Users.AsNoTracking()
            .Where(x => x.Id == userId)
            .Select(x => x.FirstName + " " + x.LastName)
            .FirstOrDefaultAsync(ct);
    }

    private async Task<CarePlanDetailDto> MapDetailAsync(int planId, CancellationToken ct)
    {
        var dto = await Context.CarePlans.AsNoTracking()
            .Where(x => x.Id == planId)
            .Where(x => Context.VisibleCareRecipientIds(_tenant).Contains(x.CareRecipientId))
            .Select(x => new CarePlanDetailDto
            {
                Id = x.Id,
                CareRecipientId = x.CareRecipientId,
                CareRecipientName = x.CareRecipient.FirstName + " " + x.CareRecipient.LastName,
                Title = x.Title,
                Description = x.Description,
                Status = x.Status,
                Version = x.Version,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                BasedOnPlanId = x.BasedOnPlanId,
                PrimaryCaregiverId = x.PrimaryCaregiverId,
                PrimaryCaregiverName = x.PrimaryCaregiver != null ? x.PrimaryCaregiver.FirstName + " " + x.PrimaryCaregiver.LastName : null,
                SupervisorId = x.SupervisorId,
                SupervisorName = x.Supervisor != null ? x.Supervisor.FirstName + " " + x.Supervisor.LastName : null,
                ArchivedReason = x.ArchivedReason,
                CreatedAtUtc = x.CreatedAtUtc,
                PublishedAtUtc = x.PublishedAtUtc,
                UpdatedAtUtc = x.UpdatedAtUtc,
                TasksCount = x.Tasks.Count,
                ActiveTasksCount = x.Tasks.Count(t => t.IsActive)
            })
            .FirstOrDefaultAsync(ct) ?? throw CarePlanException.NotFound("برنامه مراقبتی یافت نشد.");

        var assessment = await Context.CarePlanAssessments.AsNoTracking()
            .Where(x => x.CarePlanId == planId)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderByDescending(x => x.RecordedAtUtc)
            .FirstOrDefaultAsync(ct);
        if (assessment is not null)
        {
            var recordedByName = await GetUserNameAsync(assessment.RecordedById, ct);
            dto.Assessment = MapAssessment(assessment, recordedByName);
        }

        dto.Goals = await LoadGoalsAsync(planId, ct);
        dto.Medications = await MapMedicationsAsync(planId, ct);
        dto.VitalMonitors = await MapMonitorsAsync(planId, ct);

        return dto;
    }

    private async Task<List<CarePlanMedicationDto>> MapMedicationsAsync(int planId, CancellationToken ct)
    {
        return await Context.CarePlanMedicationItems.AsNoTracking()
            .Where(x => x.CarePlanId == planId)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderBy(x => x.Id)
            .Select(x => new CarePlanMedicationDto
            {
                Id = x.Id,
                CarePlanId = x.CarePlanId,
                PatientMedicationId = x.PatientMedicationId,
                Name = x.Name,
                Dosage = x.Dosage,
                Unit = x.Unit,
                Route = x.Route,
                FrequencyType = x.FrequencyType,
                FrequencyDetail = x.FrequencyDetail,
                StartDate = x.StartDate,
                EndDate = x.EndDate,
                Instructions = x.Instructions,
                Source = x.Source,
                OrderSourceText = x.OrderSourceText,
                HasSourceDocument = x.SourceDocumentPath != null,
                IsConfirmed = x.IsConfirmed,
                ConfirmedByUserId = x.ConfirmedByUserId,
                ConfirmedAtUtc = x.ConfirmedAtUtc,
                Status = x.Status,
                CreatedAtUtc = x.CreatedAtUtc
            })
            .ToListAsync(ct);
    }

    private async Task<List<CarePlanVitalMonitorDto>> MapMonitorsAsync(int planId, CancellationToken ct)
    {
        return await Context.CarePlanVitalMonitors.AsNoTracking()
            .Where(x => x.CarePlanId == planId)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderBy(x => x.Metric)
            .Select(x => new CarePlanVitalMonitorDto
            {
                Id = x.Id,
                CarePlanId = x.CarePlanId,
                Metric = x.Metric,
                IsEnabled = x.IsEnabled,
                FrequencyPerDay = x.FrequencyPerDay,
                AlertLowerBound = x.AlertLowerBound,
                AlertUpperBound = x.AlertUpperBound,
                AlertInstruction = x.AlertInstruction,
                OrderSourceText = x.OrderSourceText,
                OrderedByUserId = x.OrderedByUserId,
                CreatedAtUtc = x.CreatedAtUtc
            })
            .ToListAsync(ct);
    }

    private static System.Linq.Expressions.Expression<Func<CareGoal, CareGoalDto>> MapGoalExpr => x => new CareGoalDto
    {
        Id = x.Id,
        CarePlanId = x.CarePlanId,
        CarePlanAssessmentId = x.CarePlanAssessmentId,
        Title = x.Title,
        Description = x.Description,
        Type = x.Type,
        MetricName = x.MetricName,
        MetricUnit = x.MetricUnit,
        BaselineValue = x.BaselineValue,
        TargetValue = x.TargetValue,
        DueDate = x.DueDate,
        Status = x.Status,
        OrderIndex = x.OrderIndex
    };

    private static CareGoalDto MapGoal(CareGoal x) => new()
    {
        Id = x.Id,
        CarePlanId = x.CarePlanId,
        CarePlanAssessmentId = x.CarePlanAssessmentId,
        Title = x.Title,
        Description = x.Description,
        Type = x.Type,
        MetricName = x.MetricName,
        MetricUnit = x.MetricUnit,
        BaselineValue = x.BaselineValue,
        TargetValue = x.TargetValue,
        DueDate = x.DueDate,
        Status = x.Status,
        OrderIndex = x.OrderIndex
    };

    private static CarePlanAssessmentDto MapAssessment(CarePlanAssessment x, string? recordedByName) => new()
    {
        Id = x.Id,
        CarePlanId = x.CarePlanId,
        GeneralCondition = x.GeneralCondition,
        Consciousness = x.Consciousness,
        Mobility = x.Mobility,
        FallRisk = x.FallRisk,
        Nutrition = x.Nutrition,
        SkinAndBedSore = x.SkinAndBedSore,
        CognitiveAndPsych = x.CognitiveAndPsych,
        SpecialNeeds = x.SpecialNeeds,
        Notes = x.Notes,
        PlanVersion = x.PlanVersion,
        RecordedAtUtc = x.RecordedAtUtc,
        RecordedById = x.RecordedById,
        RecordedByName = recordedByName
    };

    private async Task CopyChildrenAsync(int sourceId, int targetId, bool copyAssessment, bool copyGoals, bool copyTasks, bool copyMedications, bool copyMonitoring, CancellationToken ct)
    {
        if (copyAssessment)
        {
            var a = await Context.CarePlanAssessments.AsNoTracking().Where(x => x.CarePlanId == sourceId)
                .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
                .OrderByDescending(x => x.RecordedAtUtc).FirstOrDefaultAsync(ct);
            if (a is not null)
            {
                Context.CarePlanAssessments.Add(new CarePlanAssessment
                {
                    CarePlanId = targetId,
                    GeneralCondition = a.GeneralCondition,
                    Consciousness = a.Consciousness,
                    Mobility = a.Mobility,
                    FallRisk = a.FallRisk,
                    Nutrition = a.Nutrition,
                    SkinAndBedSore = a.SkinAndBedSore,
                    CognitiveAndPsych = a.CognitiveAndPsych,
                    SpecialNeeds = a.SpecialNeeds,
                    Notes = a.Notes,
                    PlanVersion = 1,
                    RecordedAtUtc = DateTime.UtcNow,
                    RecordedById = null
                });
            }
        }

        if (copyGoals)
        {
            var goals = await Context.CareGoals.AsNoTracking().Where(x => x.CarePlanId == sourceId)
                .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
                .ToListAsync(ct);
            foreach (var g in goals)
            {
                Context.CareGoals.Add(new CareGoal
                {
                    CarePlanId = targetId,
                    Title = g.Title,
                    Description = g.Description,
                    Type = g.Type,
                    MetricName = g.MetricName,
                    MetricUnit = g.MetricUnit,
                    BaselineValue = g.BaselineValue,
                    TargetValue = g.TargetValue,
                    DueDate = g.DueDate,
                    Status = CareGoalStatus.NotStarted,
                    OrderIndex = g.OrderIndex
                });
            }
        }

        if (copyTasks)
        {
            var tasks = await Context.CareTasks.AsNoTracking().Where(x => x.CarePlanId == sourceId)
                .Where(t => Context.CarePlans.Any(p => p.Id == t.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
                .ToListAsync(ct);
            foreach (var t in tasks)
            {
                Context.CareTasks.Add(new CareTask
                {
                    CarePlanId = targetId,
                    CategoryId = t.CategoryId,
                    Title = t.Title,
                    Instructions = t.Instructions,
                    AssignedToUserId = t.AssignedToUserId,
                    AssignedRole = t.AssignedRole,
                    TaskStartDate = t.TaskStartDate,
                    TaskEndDate = t.TaskEndDate,
                    ScheduledTime = t.ScheduledTime,
                    WindowMinutes = t.WindowMinutes,
                    RecurrenceType = t.RecurrenceType,
                    RecurrenceInterval = t.RecurrenceInterval,
                    WeekDaysJson = t.WeekDaysJson,
                    DayOfMonth = t.DayOfMonth,
                    Priority = t.Priority,
                    RequiresSupervisorApproval = t.RequiresSupervisorApproval,
                    OutputType = t.OutputType,
                    RequiresEvidence = t.RequiresEvidence,
                    WarnIfNotExecuted = t.WarnIfNotExecuted,
                    IsMedicationTask = t.IsMedicationTask,
                    VitalMetric = t.VitalMetric,
                    IsVisibleToPatient = t.IsVisibleToPatient,
                    OrderIndex = t.OrderIndex,
                    IsActive = true,
                    CreatedAtUtc = DateTime.UtcNow
                });
            }
        }

        if (copyMedications)
        {
            var meds = await Context.CarePlanMedicationItems.AsNoTracking().Where(x => x.CarePlanId == sourceId)
                .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
                .ToListAsync(ct);
            foreach (var m in meds)
            {
                Context.CarePlanMedicationItems.Add(new CarePlanMedicationItem
                {
                    CarePlanId = targetId,
                    Name = m.Name,
                    Dosage = m.Dosage,
                    Unit = m.Unit,
                    Route = m.Route,
                    FrequencyType = m.FrequencyType,
                    FrequencyDetail = m.FrequencyDetail,
                    TimesPerDayJson = m.TimesPerDayJson,
                    StartDate = m.StartDate,
                    EndDate = m.EndDate,
                    Instructions = m.Instructions,
                    Source = m.Source,
                    OrderSourceText = m.OrderSourceText,
                    IsConfirmed = false,
                    Status = CareMedicationStatus.Active,
                    CreatedAtUtc = DateTime.UtcNow
                });
            }
        }

        if (copyMonitoring)
        {
            var monitors = await Context.CarePlanVitalMonitors.AsNoTracking().Where(x => x.CarePlanId == sourceId)
                .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
                .ToListAsync(ct);
            foreach (var v in monitors)
            {
                Context.CarePlanVitalMonitors.Add(new CarePlanVitalMonitor
                {
                    CarePlanId = targetId,
                    Metric = v.Metric,
                    IsEnabled = v.IsEnabled,
                    FrequencyPerDay = v.FrequencyPerDay,
                    AlertLowerBound = v.AlertLowerBound,
                    AlertUpperBound = v.AlertUpperBound,
                    AlertInstruction = v.AlertInstruction,
                    OrderSourceText = v.OrderSourceText,
                    OrderedByUserId = v.OrderedByUserId,
                    CreatedAtUtc = DateTime.UtcNow
                });
            }
        }
    }
}
