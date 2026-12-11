using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

public class CarePlanDashboardService : CarePlanServiceBase, ICarePlanDashboardService
{
    private readonly ITenantContext _tenant;

    public CarePlanDashboardService(ApplicationDbContext context, IPatientService patientService, ITenantContext tenant)
        : base(context, patientService, tenant)
    {
        _tenant = tenant;
    }

    public async Task<CarePlanDashboardSummaryDto> GetSummaryAsync(CarePlanDashboardQueryDto query, CarePlanActor actor, CancellationToken ct = default)
    {
        var day = (query.Date ?? DateTime.UtcNow).Date;
        var rows = await LoadDayOccurrencesAsync(query, day, actor, ct);

        var now = DateTime.UtcNow;
        var total = rows.Count;
        var completed = rows.Count(x => x.Status == CareTaskStatus.Completed);
        var skipped = rows.Count(x => x.Status == CareTaskStatus.Skipped);
        var inProgress = rows.Count(x => x.Status == CareTaskStatus.InProgress);
        var remaining = rows.Count(x => x.Status == CareTaskStatus.Pending);
        var overdue = rows.Count(x => IsOverdue(x.Status, x.WindowEndUtc, x.ScheduledForUtc, now));
        var pendingApproval = rows.Count(x => x.ApprovalStatus == CareApprovalStatus.Pending);

        var denominator = total - rows.Count(x => x.Status == CareTaskStatus.Cancelled);
        var progress = denominator > 0 ? Math.Round((completed + skipped) * 100.0 / denominator, 1) : 0;

        return new CarePlanDashboardSummaryDto
        {
            Date = day,
            TotalTasks = total,
            CompletedTasks = completed,
            RemainingTasks = remaining,
            OverdueTasks = overdue,
            PendingApprovalTasks = pendingApproval,
            InProgressTasks = inProgress,
            SkippedTasks = skipped,
            ProgressPercent = progress,
            Timeline = await MapTimelineAsync(rows, ct)
        };
    }

    public async Task<List<CareTaskTimelineItemDto>> GetTimelineAsync(CarePlanTimelineQueryDto query, CarePlanActor actor, CancellationToken ct = default)
    {
        var day = (query.Date ?? DateTime.UtcNow).Date;
        var rows = await LoadDayOccurrencesAsync(query, day, actor, ct);
        return await MapTimelineAsync(rows, ct);
    }

    public async Task<CarePlanProgressReportDto> GetProgressAsync(int carePlanId, DateTime from, DateTime to, CarePlanActor actor, CancellationToken ct = default)
    {
        var plan = await RequirePlanReadAsync(carePlanId, actor, ct);
        if (to <= from) throw CarePlanException.BadRequest("بازه گزارش نامعتبر است.");

        var fromDate = from.Date;
        var toDate = to.Date;

        var rows = await Context.CareTaskOccurrences.AsNoTracking()
            .Where(x => x.Task.CarePlanId == carePlanId && x.ScheduledForUtc >= fromDate && x.ScheduledForUtc < toDate.AddDays(1))
            .Select(x => new
            {
                x.ScheduledForUtc,
                x.Status,
                x.WindowEndUtc
            })
            .ToListAsync(ct);

        var now = DateTime.UtcNow;
        var points = new List<CarePlanProgressPointDto>();
        for (var d = fromDate; d <= toDate; d = d.AddDays(1))
        {
            var dayRows = rows.Where(x => x.ScheduledForUtc.Date == d).ToList();
            var total = dayRows.Count;
            var completed = dayRows.Count(x => x.Status == CareTaskStatus.Completed);
            var skipped = dayRows.Count(x => x.Status == CareTaskStatus.Skipped);
            var missed = dayRows.Count(x => IsOverdue(x.Status, x.WindowEndUtc, x.ScheduledForUtc, now));
            var denominator = total - dayRows.Count(x => x.Status == CareTaskStatus.Cancelled);

            points.Add(new CarePlanProgressPointDto
            {
                Date = d,
                TotalTasks = total,
                CompletedTasks = completed,
                SkippedTasks = skipped,
                MissedTasks = missed,
                ProgressPercent = denominator > 0 ? Math.Round((completed + skipped) * 100.0 / denominator, 1) : 0
            });
        }

        var overallDenominator = rows.Count - rows.Count(x => x.Status == CareTaskStatus.Cancelled);
        var overallProgress = overallDenominator > 0
            ? Math.Round((rows.Count(x => x.Status == CareTaskStatus.Completed) + rows.Count(x => x.Status == CareTaskStatus.Skipped)) * 100.0 / overallDenominator, 1)
            : 0;

        return new CarePlanProgressReportDto
        {
            CarePlanId = plan.Id,
            PlanTitle = plan.Title,
            From = fromDate,
            To = toDate,
            OverallProgressPercent = overallProgress,
            Points = points
        };
    }

    // ---------- کمکی ----------

    private async Task<List<CareTaskOccurrence>> LoadDayOccurrencesAsync(CarePlanDashboardQueryDto query, DateTime day, CarePlanActor actor, CancellationToken ct)
    {
        var start = day;
        var end = day.AddDays(1);

        var q = Context.CareTaskOccurrences.AsNoTracking()
            .Where(x => x.ScheduledForUtc >= start && x.ScheduledForUtc < end)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.Task.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)));

        if (query.PatientId.HasValue) q = q.Where(x => x.Task.CarePlan.CareRecipientId == query.PatientId.Value);
        if (query.CategoryId.HasValue) q = q.Where(x => x.Task.CategoryId == query.CategoryId.Value);
        if (!string.IsNullOrWhiteSpace(query.CaregiverId))
            q = q.Where(x => x.AssignedToUserId == query.CaregiverId || x.Task.AssignedToUserId == query.CaregiverId);

        if (actor.IsPatientLike)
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

        return await q
            .Include(x => x.Task).ThenInclude(t => t.CarePlan)
            .Include(x => x.Task).ThenInclude(t => t.Category)
            .OrderBy(x => x.ScheduledForUtc)
            .Take(1000)
            .ToListAsync(ct);
    }

    private async Task<List<CareTaskTimelineItemDto>> MapTimelineAsync(List<CareTaskOccurrence> rows, CancellationToken ct)
    {
        var recipientIds = rows.Select(x => x.Task.CarePlan.CareRecipientId).Distinct().ToList();
        var recipients = await Context.CareRecipients.AsNoTracking()
            .Where(x => recipientIds.Contains(x.Id))
            .ToDictionaryAsync(x => x.Id, x => x.FirstName + " " + x.LastName, ct);

        var userIds = rows.Select(x => x.AssignedToUserId ?? x.Task.AssignedToUserId)
            .Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x!).Distinct().ToList();
        var names = userIds.Count == 0
            ? new Dictionary<string, string>()
            : await Context.Users.AsNoTracking().Where(u => userIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => u.FirstName + " " + u.LastName, ct);

        var now = DateTime.UtcNow;

        return rows.Select(x =>
        {
            var assignee = x.AssignedToUserId ?? x.Task.AssignedToUserId;
            return new CareTaskTimelineItemDto
            {
                OccurrenceId = x.Id,
                CareTaskId = x.CareTaskId,
                TaskTitle = x.Task.Title,
                CategoryTitle = x.Task.Category.Title,
                CareRecipientId = x.Task.CarePlan.CareRecipientId,
                CareRecipientName = recipients.TryGetValue(x.Task.CarePlan.CareRecipientId, out var rn) ? rn : string.Empty,
                ScheduledForUtc = x.ScheduledForUtc,
                Status = x.Status,
                Priority = x.Task.Priority,
                ApprovalStatus = x.ApprovalStatus,
                AssignedToUserId = assignee,
                AssignedToName = !string.IsNullOrWhiteSpace(assignee) && names.TryGetValue(assignee!, out var n) ? n : null,
                IsOverdue = IsOverdue(x.Status, x.WindowEndUtc, x.ScheduledForUtc, now)
            };
        }).ToList();
    }

    private static bool IsOverdue(CareTaskStatus status, DateTime? windowEndUtc, DateTime scheduledForUtc, DateTime now)
        => status == CareTaskStatus.Pending
           && (windowEndUtc.HasValue ? windowEndUtc.Value < now : scheduledForUtc < now);
}
