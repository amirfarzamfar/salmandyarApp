using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

public class PortalCarePlanService : CarePlanServiceBase, IPortalCarePlanService
{
    private readonly ITenantContext _tenant;

    public PortalCarePlanService(ApplicationDbContext context, IPatientService patientService, ITenantContext tenant)
        : base(context, patientService, tenant)
    {
        _tenant = tenant;
    }

    public async Task<PortalCarePlanDto?> GetActiveAsync(CarePlanActor actor, CancellationToken ct = default)
    {
        var recipientId = await ResolveRecipientIdAsync(actor, ct);

        var plan = await Context.CarePlans.AsNoTracking()
            .Include(x => x.PrimaryCaregiver)
            .Where(x => x.CareRecipientId == recipientId && x.Status == CarePlanStatus.Active)
            .Where(x => Context.VisibleCareRecipientIds(_tenant).Contains(x.CareRecipientId))
            .OrderByDescending(x => x.PublishedAtUtc ?? x.UpdatedAtUtc ?? x.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);

        if (plan is null) return null;

        var dto = new PortalCarePlanDto
        {
            Id = plan.Id,
            Title = plan.Title,
            Description = plan.Description,
            Status = plan.Status,
            Version = plan.Version,
            StartDate = plan.StartDate,
            EndDate = plan.EndDate,
            PrimaryCaregiverName = plan.PrimaryCaregiver != null
                ? plan.PrimaryCaregiver.FirstName + " " + plan.PrimaryCaregiver.LastName
                : null
        };

        dto.Goals = await Context.CareGoals.AsNoTracking()
            .Where(x => x.CarePlanId == plan.Id)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderBy(x => x.OrderIndex)
            .Select(x => new PortalCareGoalDto
            {
                Id = x.Id,
                Title = x.Title,
                Description = x.Description,
                Type = x.Type,
                Status = x.Status,
                MetricName = x.MetricName,
                TargetValue = x.TargetValue
            })
            .ToListAsync(ct);

        var today = DateTime.UtcNow.Date;
        dto.TodayTasks = await BuildDailyTasksAsync(plan.Id, today, ct);

        var todayOccurrences = await Context.CareTaskOccurrences.AsNoTracking()
            .Where(x => x.Task.CarePlanId == plan.Id && x.ScheduledForUtc >= today && x.ScheduledForUtc < today.AddDays(1))
            .Where(x => Context.CarePlans.Any(p => p.Id == x.Task.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .Select(x => x.Status)
            .ToListAsync(ct);
        dto.ProgressPercent = ComputeProgress(todayOccurrences);

        return dto;
    }

    public async Task<PortalCarePlanDailyDto?> GetDailyAsync(DateTime? date, CarePlanActor actor, CancellationToken ct = default)
    {
        var recipientId = await ResolveRecipientIdAsync(actor, ct);

        var planId = await Context.CarePlans.AsNoTracking()
            .Where(x => x.CareRecipientId == recipientId && x.Status == CarePlanStatus.Active)
            .Where(x => Context.VisibleCareRecipientIds(_tenant).Contains(x.CareRecipientId))
            .OrderByDescending(x => x.PublishedAtUtc ?? x.UpdatedAtUtc ?? x.CreatedAtUtc)
            .Select(x => (int?)x.Id)
            .FirstOrDefaultAsync(ct);

        if (planId is null) return null;

        var day = (date ?? DateTime.UtcNow).Date;
        var tasks = await BuildDailyTasksAsync(planId.Value, day, ct);

        var total = tasks.Count;
        var completed = tasks.Count(x => x.Status == CareTaskStatus.Completed);

        return new PortalCarePlanDailyDto
        {
            Date = day,
            TotalTasks = total,
            CompletedTasks = completed,
            RemainingTasks = tasks.Count(x => x.Status == CareTaskStatus.Pending || x.Status == CareTaskStatus.InProgress),
            ProgressPercent = total > 0 ? Math.Round(completed * 100.0 / total, 1) : 0,
            Tasks = tasks
        };
    }

    public async Task<List<PortalAdviceDto>> GetAdviceAsync(CarePlanActor actor, CancellationToken ct = default)
    {
        var recipientId = await ResolveRecipientIdAsync(actor, ct);

        var planIds = await Context.CarePlans.AsNoTracking()
            .Where(x => x.CareRecipientId == recipientId && x.Status == CarePlanStatus.Active)
            .Where(x => Context.VisibleCareRecipientIds(_tenant).Contains(x.CareRecipientId))
            .Select(x => x.Id)
            .ToListAsync(ct);

        if (planIds.Count == 0) return new List<PortalAdviceDto>();

        return await Context.CareTasks.AsNoTracking()
            .Where(x => planIds.Contains(x.CarePlanId)
                        && x.IsActive
                        && x.IsVisibleToPatient
                        && x.Instructions != string.Empty)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderBy(x => x.OrderIndex)
            .Select(x => new PortalAdviceDto
            {
                Title = x.Title,
                Advice = x.Instructions,
                CategoryTitle = x.Category.Title,
                RecordedAtUtc = x.CreatedAtUtc
            })
            .ToListAsync(ct);
    }

    // ---------- کمکی ----------

    private async Task<List<PortalCareTaskDto>> BuildDailyTasksAsync(int planId, DateTime day, CancellationToken ct)
    {
        var end = day.AddDays(1);
        var rows = await Context.CareTaskOccurrences.AsNoTracking()
            .Where(x => x.Task.CarePlanId == planId
                        && x.Task.IsVisibleToPatient
                        && x.ScheduledForUtc >= day && x.ScheduledForUtc < end)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.Task.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderBy(x => x.ScheduledForUtc)
            .Select(x => new
            {
                OccurrenceId = x.Id,
                Title = x.Task.Title,
                CategoryTitle = x.Task.Category.Title,
                ScheduledForUtc = x.ScheduledForUtc,
                WindowEndUtc = x.WindowEndUtc,
                Status = x.Status,
                CompletedAtUtc = x.CompletedAtUtc,
                Advice = x.Task.IsVisibleToPatient && x.Task.Instructions != string.Empty ? x.Task.Instructions : null,
                AssignedToUserId = x.AssignedToUserId,
                Priority = x.Task.Priority
            })
            .ToListAsync(ct);

        // رزولوشن نام مسئول اجرا (بدون افشای شناسه‌ها به بیمار).
        var userIds = rows
            .Where(x => !string.IsNullOrWhiteSpace(x.AssignedToUserId))
            .Select(x => x.AssignedToUserId!)
            .Distinct()
            .ToList();

        var names = userIds.Count == 0
            ? new Dictionary<string, string>()
            : await Context.Users.AsNoTracking()
                .Where(u => userIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => u.FirstName + " " + u.LastName, ct);

        var now = DateTime.UtcNow;
        return rows.Select(x => new PortalCareTaskDto
        {
            OccurrenceId = x.OccurrenceId,
            Title = x.Title,
            CategoryTitle = x.CategoryTitle,
            ScheduledForUtc = x.ScheduledForUtc,
            Status = x.Status,
            CompletedAtUtc = x.CompletedAtUtc,
            Advice = x.Advice,
            AssignedToName = x.AssignedToUserId != null && names.TryGetValue(x.AssignedToUserId, out var n) ? n : null,
            Priority = x.Priority,
            IsOverdue = x.Status == CareTaskStatus.Pending
                       && (x.WindowEndUtc.HasValue ? x.WindowEndUtc.Value < now : x.ScheduledForUtc < now)
        }).ToList();
    }

    private async Task<int> ResolveRecipientIdAsync(CarePlanActor actor, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(actor.UserId))
            throw CarePlanException.Forbidden("ورود به حساب الزامی است.");

        var recipientId = await Context.CareRecipients.AsNoTracking()
            .Where(x => x.UserId == actor.UserId || x.FamilyMemberId == actor.UserId)
            .Select(x => (int?)x.Id)
            .FirstOrDefaultAsync(ct);

        return recipientId ?? throw CarePlanException.NotFound("پرونده بیمار مرتبط یافت نشد.");
    }

    private static double ComputeProgress(List<CareTaskStatus> statuses)
    {
        var active = statuses.Count(s => s != CareTaskStatus.Cancelled);
        if (active == 0) return 0;
        var done = statuses.Count(s => s == CareTaskStatus.Completed || s == CareTaskStatus.Skipped);
        return Math.Round(done * 100.0 / active, 1);
    }
}
