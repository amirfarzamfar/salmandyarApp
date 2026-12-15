using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

public class CareTaskService : CarePlanServiceBase, ICareTaskService
{
    private readonly ICarePlanRealtimeDispatcher? _realtime;
    private readonly ITenantContext _tenant;

    /// <summary>
    /// موتور هشدار مرکز اعلان بیمار (اختیاری). در صورت وجود، تغییر وضعیت واقعی وظیفه
    /// (تأخیر در تکمیل یا عدم اجرا) به موتور ارزیابی سپرده می‌شود. اتصال افزودنی است و منطق موجود را تغییر نمی‌دهد.
    /// </summary>
    private readonly IAlertEvaluationService? _alertEvaluation;

    public CareTaskService(ApplicationDbContext context, IPatientService patientService, ITenantContext tenant, ICarePlanRealtimeDispatcher? realtime = null, IAlertEvaluationService? alertEvaluation = null)
        : base(context, patientService, tenant)
    {
        _tenant = tenant;
        _realtime = realtime;
        _alertEvaluation = alertEvaluation;
    }

    /// <summary>اطلاع‌رسانی RealTime تغییر وضعیت وظیفه به گروه بیمار (خطا نباید عملیات اصلی را متوقف کند).</summary>
    private async Task NotifyPatientAsync(int carePlanId, long occurrenceId, string status, string? message)
    {
        if (_realtime is null) return;
        try
        {
            var patientId = await Context.CarePlans.AsNoTracking()
                .Where(p => p.Id == carePlanId)
                .Select(p => p.CareRecipientId)
                .FirstOrDefaultAsync();
            if (patientId == 0) return;
            await _realtime.NotifyCareTaskUpdateAsync(patientId, occurrenceId, status, message, "/portal/care-plan");
        }
        catch
        {
            // نادیده گرفتن خطای ارسال RealTime
        }
    }

    /// <summary>
    /// اتصال افزودنی به موتور هشدار مرکز اعلان: یک رویداد برنامهٔ مراقبتی را برای بیمار ارزیابی می‌کند.
    /// فراخوانی پس از ذخیرهٔ اصلی و مقاوم به خطاست تا منطق موجود برنامهٔ مراقبتی هرگز تحت تأثیر قرار نگیرد.
    /// </summary>
    private async Task EvaluateCareAlertAsync(int careRecipientId, string eventKey, string referenceId, CancellationToken ct)
    {
        if (_alertEvaluation is null || careRecipientId <= 0) return;
        try
        {
            await _alertEvaluation.EvaluateAsync(new AlertEvaluationInput
            {
                CareRecipientId = careRecipientId,
                SourceType = AlertEventSourceType.CarePlan,
                EventKey = eventKey,
                OccurredAtUtc = DateTime.UtcNow,
                ReferenceId = referenceId
            }, ct);
        }
        catch
        {
            // خطای موتور هشدار نباید منطق موجود برنامهٔ مراقبتی را متوقف کند.
        }
    }

    // ======================= تعریف وظیفه =======================

    public async Task<List<CareTaskDto>> GetTasksAsync(CareTaskListQueryDto query, CarePlanActor actor, CancellationToken ct = default)
    {
        if (query.PlanId.HasValue)
        {
            await RequirePlanReadAsync(query.PlanId.Value, actor, ct);
        }
        else if (!actor.IsSupervisorLike)
        {
            throw CarePlanException.BadRequest("برای مشاهده وظایف، شناسه برنامه الزامی است.");
        }

        var q = Context.CareTasks.AsNoTracking().AsQueryable();
        q = q.Where(t => Context.CarePlans.Any(p => p.Id == t.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)));
        if (query.PlanId.HasValue) q = q.Where(x => x.CarePlanId == query.PlanId.Value);
        if (query.CategoryId.HasValue) q = q.Where(x => x.CategoryId == query.CategoryId.Value);
        if (!string.IsNullOrWhiteSpace(query.AssignedTo)) q = q.Where(x => x.AssignedToUserId == query.AssignedTo);
        if (query.IsActive.HasValue) q = q.Where(x => x.IsActive == query.IsActive.Value);

        var tasks = await q.OrderBy(x => x.OrderIndex).ThenBy(x => x.Id).Take(1000).ToListAsync(ct);
        return await MapTasksAsync(tasks, ct);
    }

    public async Task<CareTaskDto> GetTaskByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        var task = await Context.CareTasks.AsNoTracking()
            .Where(t => Context.CarePlans.Any(p => p.Id == t.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("وظیفه یافت نشد.");
        await RequirePlanReadAsync(task.CarePlanId, actor, ct);
        var list = await MapTasksAsync(new List<CareTask> { task }, ct);
        return list[0];
    }

    public async Task<CareTaskDto> CreateTaskAsync(CreateCareTaskDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanWriteAsync(dto.CarePlanId, actor, ct);

        if (await Context.CareActionCategories.AllAsync(x => x.Id != dto.CategoryId, ct))
            throw CarePlanException.BadRequest("دسته‌بندی انتخاب‌شده یافت نشد.");

        if (dto.IsMedicationTask && dto.MedicationItemId.HasValue)
        {
            var ok = await Context.CarePlanMedicationItems.AnyAsync(
                x => x.Id == dto.MedicationItemId.Value && x.CarePlanId == dto.CarePlanId
                     && Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)), ct);
            if (!ok) throw CarePlanException.BadRequest("قلم دارویی انتخاب‌شده متعلق به این برنامه نیست.");
        }

        var task = new CareTask
        {
            CarePlanId = dto.CarePlanId,
            CategoryId = dto.CategoryId,
            Title = dto.Title.Trim(),
            Instructions = dto.Instructions?.Trim() ?? string.Empty,
            AssignedToUserId = dto.AssignedToUserId,
            AssignedRole = dto.AssignedRole,
            TaskStartDate = dto.TaskStartDate,
            TaskEndDate = dto.TaskEndDate,
            ScheduledTime = ParseTime(dto.ScheduledTime),
            WindowMinutes = dto.WindowMinutes,
            RecurrenceType = dto.RecurrenceType,
            RecurrenceInterval = dto.RecurrenceInterval,
            WeekDaysJson = dto.RecurrenceType == CareTaskRecurrenceType.SelectedWeekDays ? SerializeStringList(dto.WeekDays) : null,
            DayOfMonth = dto.RecurrenceType == CareTaskRecurrenceType.Monthly ? dto.DayOfMonth : null,
            Priority = dto.Priority,
            RequiresSupervisorApproval = dto.RequiresSupervisorApproval,
            OutputType = dto.OutputType,
            RequiresEvidence = dto.RequiresEvidence,
            WarnIfNotExecuted = dto.WarnIfNotExecuted,
            IsMedicationTask = dto.IsMedicationTask,
            MedicationItemId = dto.MedicationItemId,
            VitalMetric = dto.VitalMetric,
            IsVisibleToPatient = dto.IsVisibleToPatient,
            OrderIndex = dto.OrderIndex,
            IsActive = true,
            CreatedById = actor.UserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        Context.CareTasks.Add(task);
        await SaveAsync(ct);

        AddChangeLog(dto.CarePlanId, nameof(CareTask), task.Id.ToString(), "Create", null,
            JsonSerializer.Serialize(new { task.Title, task.CategoryId, task.RecurrenceType }, JsonOptions), null, actor);
        await SaveAsync(ct);

        var list = await MapTasksAsync(new List<CareTask> { task }, ct);
        return list[0];
    }

    public async Task<CareTaskDto> UpdateTaskAsync(int id, UpdateCareTaskDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var task = await Context.CareTasks
            .Where(t => Context.CarePlans.Any(p => p.Id == t.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("وظیفه یافت نشد.");
        await RequirePlanWriteAsync(task.CarePlanId, actor, ct);

        if (await Context.CareActionCategories.AllAsync(x => x.Id != dto.CategoryId, ct))
            throw CarePlanException.BadRequest("دسته‌بندی انتخاب‌شده یافت نشد.");

        var oldJson = JsonSerializer.Serialize(new { task.Title, task.ScheduledTime, task.RecurrenceType, task.IsActive }, JsonOptions);

        task.CategoryId = dto.CategoryId;
        task.Title = dto.Title.Trim();
        task.Instructions = dto.Instructions?.Trim() ?? string.Empty;
        task.AssignedToUserId = dto.AssignedToUserId;
        task.AssignedRole = dto.AssignedRole;
        task.TaskStartDate = dto.TaskStartDate;
        task.TaskEndDate = dto.TaskEndDate;
        task.ScheduledTime = ParseTime(dto.ScheduledTime);
        task.WindowMinutes = dto.WindowMinutes;
        task.RecurrenceType = dto.RecurrenceType;
        task.RecurrenceInterval = dto.RecurrenceInterval;
        task.WeekDaysJson = dto.RecurrenceType == CareTaskRecurrenceType.SelectedWeekDays ? SerializeStringList(dto.WeekDays) : null;
        task.DayOfMonth = dto.RecurrenceType == CareTaskRecurrenceType.Monthly ? dto.DayOfMonth : null;
        task.Priority = dto.Priority;
        task.RequiresSupervisorApproval = dto.RequiresSupervisorApproval;
        task.OutputType = dto.OutputType;
        task.RequiresEvidence = dto.RequiresEvidence;
        task.WarnIfNotExecuted = dto.WarnIfNotExecuted;
        task.IsMedicationTask = dto.IsMedicationTask;
        task.MedicationItemId = dto.MedicationItemId;
        task.VitalMetric = dto.VitalMetric;
        task.IsVisibleToPatient = dto.IsVisibleToPatient;
        task.OrderIndex = dto.OrderIndex;
        task.IsActive = dto.IsActive;
        task.UpdatedById = actor.UserId;
        task.UpdatedAtUtc = DateTime.UtcNow;

        await SaveAsync(ct);

        AddChangeLog(task.CarePlanId, nameof(CareTask), task.Id.ToString(), "Update", oldJson,
            JsonSerializer.Serialize(new { task.Title, task.ScheduledTime, task.RecurrenceType, task.IsActive }, JsonOptions), null, actor);
        await SaveAsync(ct);

        var list = await MapTasksAsync(new List<CareTask> { task }, ct);
        return list[0];
    }

    public async Task DeactivateTaskAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        var task = await Context.CareTasks
            .Where(t => Context.CarePlans.Any(p => p.Id == t.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("وظیفه یافت نشد.");
        await RequirePlanWriteAsync(task.CarePlanId, actor, ct);

        task.IsActive = false;
        task.UpdatedById = actor.UserId;
        task.UpdatedAtUtc = DateTime.UtcNow;
        await SaveAsync(ct);

        AddChangeLog(task.CarePlanId, nameof(CareTask), task.Id.ToString(), "Deactivate",
            JsonSerializer.Serialize(new { IsActive = true }, JsonOptions),
            JsonSerializer.Serialize(new { IsActive = false }, JsonOptions), null, actor);
        await SaveAsync(ct);
    }

    // ======================= Occurrenceها =======================

    public async Task<List<CareTaskOccurrenceDto>> GetOccurrencesAsync(CareTaskOccurrenceQueryDto query, CarePlanActor actor, CancellationToken ct = default)
    {
        var q = Context.CareTaskOccurrences.AsNoTracking().AsQueryable();
        q = q.Where(o => Context.CarePlans.Any(p => p.Id == o.Task.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)));

        if (query.PlanId.HasValue)
        {
            await RequirePlanReadAsync(query.PlanId.Value, actor, ct);
            q = q.Where(x => x.Task.CarePlanId == query.PlanId.Value);
        }
        else if (actor.IsPatientLike)
        {
            q = q.Where(x => x.Task.CarePlan.CareRecipient.UserId == actor.UserId
                             || x.Task.CarePlan.CareRecipient.FamilyMemberId == actor.UserId);
        }
        else if (!actor.IsSupervisorLike)
        {
            var userId = actor.UserId;
            if (actor.IsCaregiverRole)
            {
                // پرستار: فقط بیمارانِ در بازهٔ تخصیص فعال جاری (تا یک ساعت پس از پایان شیفت)
                var shiftPatientIds = (await GetShiftActivePatientIdsAsync(userId)).ToList();
                q = q.Where(x => shiftPatientIds.Contains(x.Task.CarePlan.CareRecipientId));
            }
            else
            {
                q = q.Where(x => x.AssignedToUserId == userId
                                 || x.Task.AssignedToUserId == userId
                                 || x.Task.CarePlan.PrimaryCaregiverId == userId
                                 || Context.CareAssignments.Any(a => a.PatientId == x.Task.CarePlan.CareRecipientId
                                                                     && a.CaregiverId == userId
                                                                     && a.Status == AssignmentStatus.Active));
            }
        }

        if (query.CategoryId.HasValue) q = q.Where(x => x.Task.CategoryId == query.CategoryId.Value);
        if (!string.IsNullOrWhiteSpace(query.AssignedTo)) q = q.Where(x => x.AssignedToUserId == query.AssignedTo || x.Task.AssignedToUserId == query.AssignedTo);
        if (query.Status.HasValue) q = q.Where(x => x.Status == query.Status.Value);
        if (query.PendingApprovalOnly) q = q.Where(x => x.ApprovalStatus == CareApprovalStatus.Pending);

        if (query.Date.HasValue)
        {
            var start = query.Date.Value.Date;
            var end = start.AddDays(1);
            q = q.Where(x => x.ScheduledForUtc >= start && x.ScheduledForUtc < end);
        }
        if (query.From.HasValue) q = q.Where(x => x.ScheduledForUtc >= query.From.Value);
        if (query.To.HasValue) q = q.Where(x => x.ScheduledForUtc <= query.To.Value);

        if (query.OverdueOnly)
        {
            var now = DateTime.UtcNow;
            q = q.Where(x => x.Status == CareTaskStatus.Pending
                             && ((x.WindowEndUtc != null && x.WindowEndUtc < now) || (x.WindowEndUtc == null && x.ScheduledForUtc < now)));
        }

        var rows = await q
            .OrderBy(x => x.ScheduledForUtc).ThenBy(x => x.Task.Priority)
            .Take(500)
            .Include(x => x.Task).ThenInclude(t => t.CarePlan).ThenInclude(p => p.CareRecipient)
            .Include(x => x.Task).ThenInclude(t => t.Category)
            .Include(x => x.Results)
            .ToListAsync(ct);

        return await MapOccurrencesAsync(rows, ct);
    }

    public async Task<CareTaskOccurrenceDto> GetOccurrenceByIdAsync(long id, CarePlanActor actor, CancellationToken ct = default)
    {
        var occurrence = await LoadOccurrenceAsync(id, ct);
        await RequireOccurrenceAccessAsync(occurrence, actor, write: false, ct);
        var list = await MapOccurrencesAsync(new List<CareTaskOccurrence> { occurrence }, ct);
        return list[0];
    }

    public async Task<CareTaskOccurrenceDto> StartOccurrenceAsync(long id, CarePlanActor actor, CancellationToken ct = default)
    {
        var occurrence = await LoadOccurrenceAsync(id, ct);
        await RequireOccurrenceAccessAsync(occurrence, actor, write: true, ct);

        if (occurrence.Status is CareTaskStatus.Completed or CareTaskStatus.Skipped or CareTaskStatus.Cancelled)
            throw CarePlanException.BadRequest("این اجرا در وضعیت نهایی است و قابل شروع نیست.");

        occurrence.Status = CareTaskStatus.InProgress;
        if (string.IsNullOrWhiteSpace(occurrence.AssignedToUserId)) occurrence.AssignedToUserId = actor.UserId;
        await SaveAsync(ct);

        AddChangeLog(occurrence.Task.CarePlanId, nameof(CareTaskOccurrence), occurrence.Id.ToString(), "Start", null, null, null, actor);
        await SaveAsync(ct);

        await NotifyPatientAsync(occurrence.Task.CarePlanId, occurrence.Id, "InProgress", null);
        var list = await MapOccurrencesAsync(new List<CareTaskOccurrence> { occurrence }, ct);
        return list[0];
    }

    public async Task<CareTaskOccurrenceDto> CompleteOccurrenceAsync(long id, CompleteCareTaskOccurrenceDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var occurrence = await LoadOccurrenceAsync(id, ct);
        await RequireOccurrenceAccessAsync(occurrence, actor, write: true, ct);

        // جلوگیری از ثبت اجرای تکراری
        if (occurrence.Status == CareTaskStatus.Completed)
            throw CarePlanException.Conflict("نتیجه این اجرا قبلاً ثبت شده است.");

        if (occurrence.Status is CareTaskStatus.Skipped or CareTaskStatus.Cancelled)
            throw CarePlanException.BadRequest("این اجرا لغو یا رد شده و قابل تکمیل نیست.");

        var task = occurrence.Task;
        var results = dto.Results ?? new List<CareTaskResultInputDto>();

        if (task.RequiresEvidence && results.All(r => string.IsNullOrWhiteSpace(r.FilePath)))
            throw CarePlanException.BadRequest("ثبت شواهد (تصویر/فایل) برای این وظیفه الزامی است.");

        if (task.OutputType == CareTaskOutputType.Number && results.All(r => r.NumericValue == null))
            throw CarePlanException.BadRequest("ثبت مقدار عددی برای این وظیفه الزامی است.");

        if (task.OutputType == CareTaskOutputType.Text && results.All(r => string.IsNullOrWhiteSpace(r.TextValue)))
            throw CarePlanException.BadRequest("ثبت متن نتیجه برای این وظیفه الزامی است.");

        var now = DateTime.UtcNow;
        var isLate = occurrence.WindowEndUtc.HasValue
            ? now > occurrence.WindowEndUtc.Value
            : now > occurrence.ScheduledForUtc.AddMinutes(task.WindowMinutes ?? 0);
        if (isLate && string.IsNullOrWhiteSpace(dto.LateReason))
            throw CarePlanException.BadRequest("اجرای وظیفه خارج از بازه مجاز بوده است؛ ثبت علت تأخیر الزامی است.");

        foreach (var r in results)
        {
            Context.CareTaskResults.Add(new CareTaskResult
            {
                OccurrenceId = occurrence.Id,
                ResultType = r.ResultType,
                NumericValue = r.NumericValue,
                Unit = r.Unit,
                TextValue = r.TextValue,
                FilePath = r.FilePath,
                FileName = r.FileName,
                MimeType = r.MimeType,
                RecordedByUserId = actor.UserId,
                RecordedAtUtc = now
            });
        }

        occurrence.Status = CareTaskStatus.Completed;
        occurrence.CompletedAtUtc = now;
        occurrence.CompletedByUserId = actor.UserId;
        occurrence.Notes = dto.Notes?.Trim();
        occurrence.LateReason = isLate ? dto.LateReason?.Trim() : null;
        occurrence.ApprovalStatus = task.RequiresSupervisorApproval ? CareApprovalStatus.Pending : CareApprovalStatus.NotRequired;

        await SaveAsync(ct);

        AddChangeLog(task.CarePlanId, nameof(CareTaskOccurrence), occurrence.Id.ToString(), "Complete", null,
            JsonSerializer.Serialize(new { Status = occurrence.Status, occurrence.ApprovalStatus }, JsonOptions), dto.LateReason, actor);
        AddAudit(actor, "CompleteCareTaskOccurrence", nameof(CareTaskOccurrence), occurrence.Id.ToString());
        await SaveAsync(ct);

        // اجرای خارج از بازهٔ مجاز، رویداد «تأخیر در انجام وظیفه» را به موتور هشدار می‌سپارد.
        if (isLate)
        {
            await EvaluateCareAlertAsync(task.CarePlan.CareRecipientId, NotificationEventKeys.CarePlanTaskOverdue,
                $"task:{task.Id}:occ:{occurrence.Id}", ct);
        }

        await NotifyPatientAsync(task.CarePlanId, occurrence.Id, "Completed", null);
        var list = await MapOccurrencesAsync(new List<CareTaskOccurrence> { occurrence }, ct);
        return list[0];
    }

    public async Task<CareTaskOccurrenceDto> SkipOccurrenceAsync(long id, SkipCareTaskOccurrenceDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.SkipReason))
            throw CarePlanException.BadRequest("ثبت علت عدم اجرا الزامی است.");

        var occurrence = await LoadOccurrenceAsync(id, ct);
        await RequireOccurrenceAccessAsync(occurrence, actor, write: true, ct);

        if (occurrence.Status is CareTaskStatus.Completed or CareTaskStatus.Cancelled)
            throw CarePlanException.BadRequest("این اجرا در وضعیت نهایی است.");

        occurrence.Status = CareTaskStatus.Skipped;
        occurrence.SkipReason = dto.SkipReason.Trim();
        occurrence.CompletedByUserId = actor.UserId;
        occurrence.CompletedAtUtc = DateTime.UtcNow;
        await SaveAsync(ct);

        AddChangeLog(occurrence.Task.CarePlanId, nameof(CareTaskOccurrence), occurrence.Id.ToString(), "Skip",
            null, JsonSerializer.Serialize(new { occurrence.SkipReason }, JsonOptions), dto.SkipReason, actor);
        await SaveAsync(ct);

        // عدم اجرای وظیفه، رویداد «انجام‌نشدن مراقبت» را به موتور هشدار می‌سپارد.
        await EvaluateCareAlertAsync(occurrence.Task.CarePlan.CareRecipientId, NotificationEventKeys.CarePlanTaskSkipped,
            $"skip:{occurrence.Id}", ct);

        await NotifyPatientAsync(occurrence.Task.CarePlanId, occurrence.Id, "Skipped", occurrence.SkipReason);
        var list = await MapOccurrencesAsync(new List<CareTaskOccurrence> { occurrence }, ct);
        return list[0];
    }

    public async Task<CareTaskOccurrenceDto> CancelOccurrenceAsync(long id, CancelCareTaskOccurrenceDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var occurrence = await LoadOccurrenceAsync(id, ct);
        await RequireOccurrenceWriteAsync(occurrence, actor, ct);

        if (occurrence.Status == CareTaskStatus.Completed)
            throw CarePlanException.BadRequest("اجرای تکمیل‌شده قابل لغو نیست.");

        occurrence.Status = CareTaskStatus.Cancelled;
        if (!string.IsNullOrWhiteSpace(dto.Reason)) occurrence.Notes = dto.Reason!.Trim();
        await SaveAsync(ct);

        AddChangeLog(occurrence.Task.CarePlanId, nameof(CareTaskOccurrence), occurrence.Id.ToString(), "Cancel",
            null, null, dto.Reason, actor);
        await SaveAsync(ct);

        await NotifyPatientAsync(occurrence.Task.CarePlanId, occurrence.Id, "Cancelled", dto.Reason);
        var list = await MapOccurrencesAsync(new List<CareTaskOccurrence> { occurrence }, ct);
        return list[0];
    }

    public async Task<CareTaskOccurrenceDto> ApproveOccurrenceAsync(long id, CarePlanActor actor, CancellationToken ct = default)
    {
        var occurrence = await LoadOccurrenceAsync(id, ct);
        await RequirePlanWriteAsync(occurrence.Task.CarePlanId, actor, ct);

        if (occurrence.ApprovalStatus != CareApprovalStatus.Pending)
            throw CarePlanException.BadRequest("این اجرا در وضعیت نیازمند تأیید نیست.");

        occurrence.ApprovalStatus = CareApprovalStatus.Approved;
        occurrence.ApprovedByUserId = actor.UserId;
        occurrence.ApprovedAtUtc = DateTime.UtcNow;
        occurrence.RejectionReason = null;
        await SaveAsync(ct);

        AddChangeLog(occurrence.Task.CarePlanId, nameof(CareTaskOccurrence), occurrence.Id.ToString(), "Approve", null, null, null, actor);
        AddAudit(actor, "ApproveCareTaskOccurrence", nameof(CareTaskOccurrence), occurrence.Id.ToString());
        await SaveAsync(ct);

        await NotifyPatientAsync(occurrence.Task.CarePlanId, occurrence.Id, "Approved", null);
        var list = await MapOccurrencesAsync(new List<CareTaskOccurrence> { occurrence }, ct);
        return list[0];
    }

    public async Task<CareTaskOccurrenceDto> RejectOccurrenceAsync(long id, RejectCareTaskOccurrenceDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.RejectionReason))
            throw CarePlanException.BadRequest("ثبت دلیل رد تأیید الزامی است.");

        var occurrence = await LoadOccurrenceAsync(id, ct);
        await RequirePlanWriteAsync(occurrence.Task.CarePlanId, actor, ct);

        if (occurrence.ApprovalStatus != CareApprovalStatus.Pending)
            throw CarePlanException.BadRequest("این اجرا در وضعیت نیازمند تأیید نیست.");

        occurrence.ApprovalStatus = CareApprovalStatus.Rejected;
        occurrence.ApprovedByUserId = actor.UserId;
        occurrence.ApprovedAtUtc = DateTime.UtcNow;
        occurrence.RejectionReason = dto.RejectionReason.Trim();
        occurrence.Status = CareTaskStatus.Pending;
        await SaveAsync(ct);

        AddChangeLog(occurrence.Task.CarePlanId, nameof(CareTaskOccurrence), occurrence.Id.ToString(), "Reject",
            null, JsonSerializer.Serialize(new { occurrence.RejectionReason }, JsonOptions), dto.RejectionReason, actor);
        AddAudit(actor, "RejectCareTaskOccurrence", nameof(CareTaskOccurrence), occurrence.Id.ToString());
        await SaveAsync(ct);

        await NotifyPatientAsync(occurrence.Task.CarePlanId, occurrence.Id, "Rejected", dto.RejectionReason);
        var list = await MapOccurrencesAsync(new List<CareTaskOccurrence> { occurrence }, ct);
        return list[0];
    }

    public async Task<int> GenerateOccurrencesAsync(int carePlanId, DateTime fromUtc, DateTime toUtc, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanWriteAsync(carePlanId, actor, ct);

        if (toUtc <= fromUtc) throw CarePlanException.BadRequest("بازه تولید زمان‌بندی نامعتبر است.");

        var tasks = await Context.CareTasks.AsNoTracking()
            .Where(x => x.CarePlanId == carePlanId && x.IsActive)
            .Where(t => Context.CarePlans.Any(p => p.Id == t.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .ToListAsync(ct);

        var existing = await Context.CareTaskOccurrences.AsNoTracking()
            .Where(x => x.Task.CarePlanId == carePlanId && x.ScheduledForUtc >= fromUtc && x.ScheduledForUtc <= toUtc)
            .Where(o => Context.CarePlans.Any(p => p.Id == o.Task.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .Select(x => new { x.CareTaskId, x.ScheduledForUtc })
            .ToListAsync(ct);
        var existingSet = existing.Select(x => (x.CareTaskId, x.ScheduledForUtc)).ToHashSet();

        var candidates = new List<CareTaskOccurrence>();
        foreach (var task in tasks)
        {
            foreach (var date in EnumerateOccurrenceDates(task, fromUtc, toUtc))
            {
                var scheduled = DateTime.SpecifyKind(date.Add(task.ScheduledTime), DateTimeKind.Utc);
                if (scheduled < fromUtc || scheduled > toUtc) continue;
                // Add در HashSet هم تکراری‌های موجود و هم تکراری‌های درون‌دسته (چند تکرار در یک زمان) را حذف می‌کند.
                if (!existingSet.Add((task.Id, scheduled))) continue;

                candidates.Add(new CareTaskOccurrence
                {
                    CareTaskId = task.Id,
                    ScheduledForUtc = scheduled,
                    WindowStartUtc = scheduled,
                    WindowEndUtc = task.WindowMinutes.HasValue ? scheduled.AddMinutes(task.WindowMinutes.Value) : null,
                    Status = CareTaskStatus.Pending,
                    AssignedToUserId = task.AssignedToUserId,
                    ApprovalStatus = CareApprovalStatus.NotRequired,
                    CreatedAtUtc = DateTime.UtcNow
                });
            }
        }

        return await InsertOccurrencesResilientAsync(carePlanId, candidates, fromUtc, toUtc, ct);
    }

    /// <summary>
    /// درج اتمیک و مقاوم در برابر تعارض یکتایی (<c>(CareTaskId, ScheduledForUtc)</c>).
    /// در حالت تراکنش باز، از Savepoint استفاده می‌شود تا نقض یکتایی کل تراکنش را abort نکند؛
    /// سپس تنها رکوردهای واقعاً جدید مجدداً درج می‌شوند. عملیات idempotent است.
    /// </summary>
    private async Task<int> InsertOccurrencesResilientAsync(
        int carePlanId, List<CareTaskOccurrence> candidates, DateTime fromUtc, DateTime toUtc, CancellationToken ct)
    {
        if (candidates.Count == 0) return 0;

        for (var attempt = 0; attempt < 2; attempt++)
        {
            var transaction = Context.Database.CurrentTransaction;
            var savepoint = transaction is not null ? $"care_occ_{Guid.NewGuid():N}" : null;
            if (transaction is not null && savepoint is not null)
                await transaction.CreateSavepointAsync(savepoint, ct);

            Context.CareTaskOccurrences.AddRange(candidates);
            try
            {
                await Context.SaveChangesAsync(ct);
                if (transaction is not null && savepoint is not null)
                    await transaction.ReleaseSavepointAsync(savepoint, ct);
                return candidates.Count;
            }
            catch (DbUpdateException ex) when (IsUniqueViolation(ex))
            {
                if (transaction is not null && savepoint is not null)
                {
                    await transaction.RollbackToSavepointAsync(savepoint, ct);
                    await transaction.ReleaseSavepointAsync(savepoint, ct);
                }

                foreach (var candidate in candidates)
                {
                    var entry = Context.Entry(candidate);
                    if (entry.State != EntityState.Detached) entry.State = EntityState.Detached;
                }

                if (attempt == 1) return 0;

                var existing = await Context.CareTaskOccurrences.AsNoTracking()
                    .Where(x => x.Task.CarePlanId == carePlanId && x.ScheduledForUtc >= fromUtc && x.ScheduledForUtc <= toUtc)
                    .Select(x => new { x.CareTaskId, x.ScheduledForUtc })
                    .ToListAsync(ct);
                var existingKeys = existing.Select(x => (x.CareTaskId, x.ScheduledForUtc)).ToHashSet();
                candidates = candidates
                    .Where(c => !existingKeys.Contains((c.CareTaskId, c.ScheduledForUtc)))
                    .ToList();
                if (candidates.Count == 0) return 0;
            }
        }

        return 0;
    }

    private static bool IsUniqueViolation(DbUpdateException ex)
    {
        if (ex.InnerException is Npgsql.PostgresException { SqlState: "23505" }) return true;
        var message = ex.InnerException?.Message ?? ex.Message;
        return message.Contains("UNIQUE", StringComparison.OrdinalIgnoreCase);
    }

    // ======================= کمکی‌های داخلی =======================

    private async Task<CareTaskOccurrence> LoadOccurrenceAsync(long id, CancellationToken ct)
    {
        return await Context.CareTaskOccurrences
            .Include(x => x.Task).ThenInclude(t => t.CarePlan).ThenInclude(p => p.CareRecipient)
            .Include(x => x.Task).ThenInclude(t => t.Category)
            .Include(x => x.Results)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.Task.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("اجرای وظیفه یافت نشد.");
    }

    private async Task RequireOccurrenceWriteAsync(CareTaskOccurrence occurrence, CarePlanActor actor, CancellationToken ct)
    {
        if (actor.IsSupervisorLike) return;
        await EnsureCaregiverShiftAccessAsync(occurrence.Task.CarePlan.CareRecipientId, actor, ct);
        if (occurrence.AssignedToUserId == actor.UserId || occurrence.Task.AssignedToUserId == actor.UserId) return;
        await RequirePlanWriteAsync(occurrence.Task.CarePlanId, actor, ct);
    }

    private async Task RequireOccurrenceAccessAsync(CareTaskOccurrence occurrence, CarePlanActor actor, bool write, CancellationToken ct)
    {
        if (write)
        {
            await RequireOccurrenceWriteAsync(occurrence, actor, ct);
            return;
        }

        if (actor.IsSupervisorLike) return;
        if (actor.IsPatientLike)
        {
            var owns = occurrence.Task.CarePlan.CareRecipient.UserId == actor.UserId
                       || occurrence.Task.CarePlan.CareRecipient.FamilyMemberId == actor.UserId;
            if (owns) return;
            throw CarePlanException.NotFound("اجرای وظیفه یافت نشد.");
        }

        await EnsureCaregiverShiftAccessAsync(occurrence.Task.CarePlan.CareRecipientId, actor, ct);

        if (occurrence.AssignedToUserId == actor.UserId || occurrence.Task.AssignedToUserId == actor.UserId) return;
        await EnsurePlanAccessAsync(occurrence.Task.CarePlan, actor, ct);
    }

    private async Task<List<CareTaskDto>> MapTasksAsync(List<CareTask> tasks, CancellationToken ct)
    {
        var categoryIds = tasks.Select(x => x.CategoryId).Distinct().ToList();
        var categories = await Context.CareActionCategories.AsNoTracking()
            .Where(x => categoryIds.Contains(x.Id))
            .ToDictionaryAsync(x => x.Id, x => x.Title, ct);

        var userIds = tasks.Where(x => x.AssignedToUserId != null).Select(x => x.AssignedToUserId!).Distinct().ToList();
        var names = userIds.Count == 0
            ? new Dictionary<string, string>()
            : await Context.Users.AsNoTracking().Where(u => userIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => u.FirstName + " " + u.LastName, ct);

        return tasks.Select(x => new CareTaskDto
        {
            Id = x.Id,
            CarePlanId = x.CarePlanId,
            CategoryId = x.CategoryId,
            CategoryTitle = categories.TryGetValue(x.CategoryId, out var title) ? title : string.Empty,
            Title = x.Title,
            Instructions = x.Instructions,
            AssignedToUserId = x.AssignedToUserId,
            AssignedToName = x.AssignedToUserId != null && names.TryGetValue(x.AssignedToUserId, out var n) ? n : null,
            AssignedRole = x.AssignedRole,
            TaskStartDate = x.TaskStartDate,
            TaskEndDate = x.TaskEndDate,
            ScheduledTime = FormatTime(x.ScheduledTime),
            WindowMinutes = x.WindowMinutes,
            RecurrenceType = x.RecurrenceType,
            RecurrenceInterval = x.RecurrenceInterval,
            WeekDays = DeserializeStringList(x.WeekDaysJson),
            DayOfMonth = x.DayOfMonth,
            Priority = x.Priority,
            RequiresSupervisorApproval = x.RequiresSupervisorApproval,
            OutputType = x.OutputType,
            RequiresEvidence = x.RequiresEvidence,
            WarnIfNotExecuted = x.WarnIfNotExecuted,
            IsMedicationTask = x.IsMedicationTask,
            MedicationItemId = x.MedicationItemId,
            VitalMetric = x.VitalMetric,
            IsVisibleToPatient = x.IsVisibleToPatient,
            OrderIndex = x.OrderIndex,
            IsActive = x.IsActive,
            CreatedAtUtc = x.CreatedAtUtc
        }).ToList();
    }

    private async Task<List<CareTaskOccurrenceDto>> MapOccurrencesAsync(List<CareTaskOccurrence> rows, CancellationToken ct)
    {
        var userIds = rows
            .SelectMany(x => new[] { x.AssignedToUserId, x.CompletedByUserId, x.ApprovedByUserId, x.Task.AssignedToUserId })
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(x => x!)
            .Distinct().ToList();

        var names = userIds.Count == 0
            ? new Dictionary<string, string>()
            : await Context.Users.AsNoTracking().Where(u => userIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => u.FirstName + " " + u.LastName, ct);

        var now = DateTime.UtcNow;

        return rows.Select(x => new CareTaskOccurrenceDto
        {
            Id = x.Id,
            CareTaskId = x.CareTaskId,
            CarePlanId = x.Task.CarePlanId,
            TaskTitle = x.Task.Title,
            Instructions = x.Task.Instructions,
            CategoryId = x.Task.CategoryId,
            CategoryTitle = x.Task.Category.Title,
            CareRecipientId = x.Task.CarePlan.CareRecipientId,
            CareRecipientName = x.Task.CarePlan.CareRecipient.FirstName + " " + x.Task.CarePlan.CareRecipient.LastName,
            ScheduledForUtc = x.ScheduledForUtc,
            WindowStartUtc = x.WindowStartUtc,
            WindowEndUtc = x.WindowEndUtc,
            Status = x.Status,
            AssignedToUserId = x.AssignedToUserId ?? x.Task.AssignedToUserId,
            AssignedToName = ResolveName(names, x.AssignedToUserId ?? x.Task.AssignedToUserId),
            CompletedAtUtc = x.CompletedAtUtc,
            CompletedByUserId = x.CompletedByUserId,
            CompletedByName = ResolveName(names, x.CompletedByUserId),
            Notes = x.Notes,
            SkipReason = x.SkipReason,
            LateReason = x.LateReason,
            ApprovalStatus = x.ApprovalStatus,
            ApprovedByUserId = x.ApprovedByUserId,
            ApprovedAtUtc = x.ApprovedAtUtc,
            RejectionReason = x.RejectionReason,
            Priority = x.Task.Priority,
            OutputType = x.Task.OutputType,
            RequiresEvidence = x.Task.RequiresEvidence,
            IsOverdue = x.Status == CareTaskStatus.Pending &&
                        (x.WindowEndUtc.HasValue ? x.WindowEndUtc.Value < now : x.ScheduledForUtc < now),
            Results = x.Results.Select(r => new CareTaskResultDto
            {
                Id = r.Id,
                ResultType = r.ResultType,
                NumericValue = r.NumericValue,
                Unit = r.Unit,
                TextValue = r.TextValue,
                FileName = r.FileName,
                MimeType = r.MimeType,
                FileUrl = string.IsNullOrWhiteSpace(r.FilePath) ? null : $"/api/CareTasks/results/{r.Id}/file",
                RecordedByUserId = r.RecordedByUserId,
                RecordedAtUtc = r.RecordedAtUtc
            }).ToList()
        }).ToList();
    }

    private static string? ResolveName(Dictionary<string, string> names, string? userId)
        => !string.IsNullOrWhiteSpace(userId) && names.TryGetValue(userId!, out var n) ? n : null;
}
