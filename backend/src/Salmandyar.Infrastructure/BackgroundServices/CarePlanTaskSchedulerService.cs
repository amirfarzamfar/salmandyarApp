using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.BackgroundServices;

/// <summary>
/// زمان‌بند ماژول برنامه مراقبتی: تولید نمونه‌های اجرا، یادآور پیش از زمان، اعلان عقب‌افتادگی،
/// اعلان نیاز به تأیید و گزارش روزانه. تمام ارسال‌ها از طریق <see cref="CareTaskNotificationRecord"/>
/// با <c>IdempotencyKey</c> یکتا در برابر ارسال تکراری محافظت می‌شوند.
/// </summary>
public class CarePlanTaskSchedulerService : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(5);
    private const int GenerationHorizonDays = 3;
    private const int ReminderLeadMinutes = 15;
    private const int DailyReportLocalHour = 21;
    private const int BatchLimit = 500;

    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<CarePlanTaskSchedulerService> _logger;

    public CarePlanTaskSchedulerService(IServiceProvider serviceProvider, ILogger<CarePlanTaskSchedulerService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("CarePlanTaskSchedulerService started.");

        // تأخیر کوتاه اولیه تا اتمام راه‌اندازی برنامه
        try { await Task.Delay(TimeSpan.FromSeconds(45), stoppingToken); }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { return; }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _serviceProvider.CreateScope();
                await RunCycleAsync(scope.ServiceProvider, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "CarePlanTaskSchedulerService cycle failed.");
            }

            try { await Task.Delay(Interval, stoppingToken); }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
        }
    }

    private async Task RunCycleAsync(IServiceProvider sp, CancellationToken ct)
    {
        await GenerateUpcomingOccurrencesAsync(sp, ct);
        await ProcessRemindersAsync(sp, ct);
        await ProcessOverdueAsync(sp, ct);
        await ProcessApprovalsAsync(sp, ct);
        await ProcessDailyReportsAsync(sp, ct);
    }

    // ======================= ۱) تولید نمونه‌های اجرا =======================

    private async Task GenerateUpcomingOccurrencesAsync(IServiceProvider sp, CancellationToken ct)
    {
        var db = sp.GetRequiredService<ApplicationDbContext>();
        var taskService = sp.GetRequiredService<ICareTaskService>();
        var systemScope = sp.GetRequiredService<ICarePlanSystemScope>();

        var todayUtc = DateTime.UtcNow.Date;
        var toUtc = todayUtc.AddDays(GenerationHorizonDays).AddDays(1);

        var plans = await db.CarePlans.AsNoTracking()
            .Where(p => p.Status == CarePlanStatus.Active)
            .Select(p => new { p.Id, p.CareRecipientId })
            .ToListAsync(ct);
        if (plans.Count == 0) return;

        var organizationByRecipient = await ResolveOrganizationsAsync(db, plans.Select(p => p.CareRecipientId).Distinct().ToList(), ct);

        var total = 0;
        var skipped = 0;

        // زمان‌بند هیچ‌گاه دسترسی سراسری ندارد؛ برای هر سازمان جداگانه وارد زمینه سیستمی محدود به همان سازمان می‌شود
        // تا تولید Occurrence فقط روی بیماران همان سازمان انجام شود (بدون نشت بین‌سازمانی).
        foreach (var group in plans.Where(p => organizationByRecipient.ContainsKey(p.CareRecipientId))
                                   .GroupBy(p => organizationByRecipient[p.CareRecipientId]))
        {
            using var scope = systemScope.Enter(group.Key);
            foreach (var plan in group)
            {
                try
                {
                    total += await taskService.GenerateOccurrencesAsync(plan.Id, todayUtc, toUtc, CarePlanActor.System, ct);
                }
                catch (CarePlanException ex)
                {
                    _logger.LogWarning("Occurrence generation skipped for plan {PlanId} (organization {OrganizationId}): {Message}",
                        plan.Id, group.Key, ex.Message);
                }
            }
        }

        // Safety-Net: برنامه‌های فعال بدون ارتباط سازمانی قابل‌ردیابی، برای جلوگیری از نشت داده نادیده گرفته می‌شوند.
        skipped = plans.Count(p => !organizationByRecipient.ContainsKey(p.CareRecipientId));

        if (total > 0) _logger.LogInformation("CarePlan scheduler generated {Count} occurrences.", total);
        if (skipped > 0)
            _logger.LogWarning("CarePlan scheduler skipped {Count} active plan(s) without an organization link.", skipped);
    }

    /// <summary>
    /// تعیین سازمان هر بیمار برای اجرای ایزوله زمان‌بند. اولویت: ارتباط مستقیم بیمار-سازمان
    /// (PatientOrganizations، با تقدم سازمان اصلی)، سپس عضویت/پرسنل بودن کاربر مرتبط بیمار.
    /// بیمارانی که به هیچ سازمانی منتسب نیستند در خروجی حاضر نمی‌شوند.
    /// </summary>
    private static async Task<Dictionary<int, int>> ResolveOrganizationsAsync(
        ApplicationDbContext db, List<int> recipientIds, CancellationToken ct)
    {
        var result = new Dictionary<int, int>();
        if (recipientIds.Count == 0) return result;

        var directLinks = await db.PatientOrganizations.AsNoTracking()
            .Where(po => recipientIds.Contains(po.CareRecipientId) && po.UnlinkedAt == null)
            .Select(po => new { po.CareRecipientId, po.OrganizationId, po.IsPrimary })
            .ToListAsync(ct);

        var recipients = await db.CareRecipients.AsNoTracking()
            .Where(cr => recipientIds.Contains(cr.Id))
            .Select(cr => new { cr.Id, cr.UserId, cr.FamilyMemberId })
            .ToListAsync(ct);

        var userIds = recipients
            .SelectMany(r => new[] { r.UserId, r.FamilyMemberId })
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(x => x!)
            .Distinct()
            .ToList();

        var memberOrgs = userIds.Count == 0
            ? new List<(string UserId, int OrganizationId)>()
            : (await db.OrganizationMembers.AsNoTracking()
                .Where(m => m.RemovedAt == null && userIds.Contains(m.UserId))
                .Select(m => new { m.UserId, m.OrganizationId })
                .ToListAsync(ct))
                .Select(x => (x.UserId, x.OrganizationId)).ToList();

        var employeeOrgs = userIds.Count == 0
            ? new List<(string UserId, int OrganizationId)>()
            : (await db.EmployeeOrganizations.AsNoTracking()
                .Where(e => e.LeftAt == null && userIds.Contains(e.UserId))
                .Select(e => new { e.UserId, e.OrganizationId })
                .ToListAsync(ct))
                .Select(x => (x.UserId, x.OrganizationId)).ToList();

        foreach (var r in recipients)
        {
            var directOrg = directLinks
                .Where(x => x.CareRecipientId == r.Id)
                .OrderByDescending(x => x.IsPrimary).ThenBy(x => x.OrganizationId)
                .Select(x => (int?)x.OrganizationId)
                .FirstOrDefault();
            if (directOrg is int primaryOrg)
            {
                result[r.Id] = primaryOrg;
                continue;
            }

            var memberOrg = memberOrgs
                .Concat(employeeOrgs)
                .Where(x => x.UserId == r.UserId || x.UserId == r.FamilyMemberId)
                .Select(x => (int?)x.OrganizationId)
                .OrderBy(x => x)
                .FirstOrDefault();
            if (memberOrg is int fallbackOrg)
                result[r.Id] = fallbackOrg;
        }

        return result;
    }

    // ======================= ۲) یادآور پیش از زمان =======================

    private async Task ProcessRemindersAsync(IServiceProvider sp, CancellationToken ct)
    {
        var settings = await sp.GetRequiredService<INotificationSettingsService>()
            .GetEventConfigurationAsync(NotificationEventKeys.CarePlanTaskReminder);
        if (!settings.IsEnabled) return;

        var db = sp.GetRequiredService<ApplicationDbContext>();
        var now = DateTime.UtcNow;
        var horizon = now.AddMinutes(ReminderLeadMinutes);

        var due = await db.CareTaskOccurrences.AsNoTracking()
            .Where(o => o.Status == CareTaskStatus.Pending
                        && o.ScheduledForUtc > now && o.ScheduledForUtc <= horizon
                        && o.Task.IsActive
                        && o.Task.CarePlan.Status == CarePlanStatus.Active)
            .OrderBy(o => o.ScheduledForUtc)
            .Select(o => new
            {
                o.Id,
                o.ScheduledForUtc,
                Recipient = o.AssignedToUserId ?? o.Task.CarePlan.PrimaryCaregiverId,
                o.Task.Title,
                PlanId = o.Task.CarePlanId,
                PatientId = o.Task.CarePlan.CareRecipientId,
                PatientName = o.Task.CarePlan.CareRecipient.FirstName + " " + o.Task.CarePlan.CareRecipient.LastName
            })
            .Take(BatchLimit)
            .ToListAsync(ct);

        if (due.Count == 0) return;

        var recipientIds = due.Select(x => x.Recipient).Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().ToList();
        var phones = await LoadPhoneNumbersAsync(db, recipientIds, ct);

        var userNotifications = sp.GetRequiredService<IUserNotificationService>();
        var notificationService = sp.GetRequiredService<INotificationService>();
        var realtime = sp.GetRequiredService<IRealtimeNotificationDispatcher>();
        var careRealtime = sp.GetRequiredService<ICarePlanRealtimeDispatcher>();

        foreach (var o in due)
        {
            if (string.IsNullOrWhiteSpace(o.Recipient)) continue;

            var time = ServiceNotificationFormatting.FormatJalaliDateTime(o.ScheduledForUtc);
            var vars = new Dictionary<string, string>
            {
                ["PatientName"] = o.PatientName,
                ["TaskTitle"] = o.Title,
                ["Time"] = time
            };

            var title = Render(settings.InAppTitleTemplate, vars, "یادآور وظیفه مراقبتی");
            var body = Render(settings.InAppBodyTemplate, vars, $"یادآور: {o.Title} برای {o.PatientName} در ساعت {time}");
            var smsBody = Render(settings.SmsTemplate, vars, $"{title}\n{body}");
            var link = $"/dashboard/admin/care-plans/{o.PlanId}";

            if (settings.SendInApp &&
                await TryRecordAsync(db, o.Id, o.PlanId, NotificationEventKeys.CarePlanTaskReminder,
                    CareNotificationChannel.InApp, o.Recipient, $"care_reminder:ia:{o.Id}:{o.Recipient}", ct))
            {
                await SafeAsync(() => userNotifications.CreateNotificationAsync(
                    o.Recipient, title, body, NotificationType.Reminder,
                    referenceId: o.PlanId.ToString(), link: link, context: BuildContext(NotificationEventKeys.CarePlanTaskReminder, settings.DisplayName, o.Recipient, o.PatientId, o.PlanId, link)), ct);
            }

            await SafeAsync(() => realtime.DispatchAsync(o.Recipient, title, body, NotificationType.Reminder,
                referenceId: o.PlanId.ToString(), link: link), ct);

            if (settings.SendSms && phones.TryGetValue(o.Recipient, out var phone) && !string.IsNullOrWhiteSpace(phone) &&
                await TryRecordAsync(db, o.Id, o.PlanId, NotificationEventKeys.CarePlanTaskReminder,
                    CareNotificationChannel.Sms, o.Recipient, $"care_reminder:sms:{o.Id}:{o.Recipient}", ct))
            {
                await SafeAsync(() => notificationService.SendSmsAsync(phone, smsBody, BuildContext(NotificationEventKeys.CarePlanTaskReminder, settings.DisplayName, o.Recipient, o.PatientId, o.PlanId, link)), ct);
            }

            await SafeAsync(() => careRealtime.NotifyCareTaskUpdateAsync(o.PatientId, o.Id, "Pending", body, link), ct);
        }
    }

    // ======================= ۳) وظایف عقب‌افتاده =======================

    private async Task ProcessOverdueAsync(IServiceProvider sp, CancellationToken ct)
    {
        var settings = await sp.GetRequiredService<INotificationSettingsService>()
            .GetEventConfigurationAsync(NotificationEventKeys.CarePlanTaskOverdue);
        if (!settings.IsEnabled) return;

        var db = sp.GetRequiredService<ApplicationDbContext>();
        var now = DateTime.UtcNow;

        var overdue = await db.CareTaskOccurrences.AsNoTracking()
            .Where(o => (o.Status == CareTaskStatus.Pending || o.Status == CareTaskStatus.InProgress)
                        && o.Task.WarnIfNotExecuted
                        && o.Task.CarePlan.Status == CarePlanStatus.Active
                        && (o.WindowEndUtc != null ? o.WindowEndUtc < now : o.ScheduledForUtc < now.AddMinutes(-30)))
            .OrderBy(o => o.ScheduledForUtc)
            .Select(o => new
            {
                o.Id,
                o.ScheduledForUtc,
                Assignee = o.AssignedToUserId ?? o.Task.CarePlan.PrimaryCaregiverId,
                Supervisor = o.Task.CarePlan.SupervisorId,
                o.Task.Title,
                PlanId = o.Task.CarePlanId,
                PatientId = o.Task.CarePlan.CareRecipientId,
                PatientName = o.Task.CarePlan.CareRecipient.FirstName + " " + o.Task.CarePlan.CareRecipient.LastName
            })
            .Take(BatchLimit)
            .ToListAsync(ct);

        if (overdue.Count == 0) return;

        var recipientIds = overdue
            .SelectMany(x => new[] { x.Assignee, x.Supervisor })
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct()
            .ToList();
        var phones = await LoadPhoneNumbersAsync(db, recipientIds, ct);

        var userNotifications = sp.GetRequiredService<IUserNotificationService>();
        var notificationService = sp.GetRequiredService<INotificationService>();
        var realtime = sp.GetRequiredService<IRealtimeNotificationDispatcher>();
        var careRealtime = sp.GetRequiredService<ICarePlanRealtimeDispatcher>();

        foreach (var o in overdue)
        {
            var time = ServiceNotificationFormatting.FormatJalaliDateTime(o.ScheduledForUtc);
            var vars = new Dictionary<string, string>
            {
                ["PatientName"] = o.PatientName,
                ["TaskTitle"] = o.Title,
                ["Time"] = time
            };

            foreach (var recipient in new[] { o.Assignee, o.Supervisor }.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct())
            {
                var title = Render(settings.InAppTitleTemplate, vars, "وظیفه عقب‌افتاده");
                var body = Render(settings.InAppBodyTemplate, vars, $"وظیفه «{o.Title}» برای {o.PatientName} از زمان مقرر ({time}) عبور کرده است.");
                var smsBody = Render(settings.SmsTemplate, vars, $"{title}\n{body}");
                var link = $"/dashboard/admin/care-plans/{o.PlanId}";

                if (settings.SendInApp &&
                    await TryRecordAsync(db, o.Id, o.PlanId, NotificationEventKeys.CarePlanTaskOverdue,
                        CareNotificationChannel.InApp, recipient, $"care_overdue:ia:{o.Id}:{recipient}", ct))
                {
                    await SafeAsync(() => userNotifications.CreateNotificationAsync(
                        recipient!, title, body, NotificationType.Alert,
                        referenceId: o.PlanId.ToString(), link: link, severity: "warning",
                        context: BuildContext(NotificationEventKeys.CarePlanTaskOverdue, settings.DisplayName, recipient, o.PatientId, o.PlanId, link)), ct);
                }

                await SafeAsync(() => realtime.DispatchAsync(recipient!, title, body, NotificationType.Alert,
                    referenceId: o.PlanId.ToString(), link: link, severity: "warning"), ct);

                if (settings.SendSms && phones.TryGetValue(recipient!, out var phone) && !string.IsNullOrWhiteSpace(phone) &&
                    await TryRecordAsync(db, o.Id, o.PlanId, NotificationEventKeys.CarePlanTaskOverdue,
                        CareNotificationChannel.Sms, recipient, $"care_overdue:sms:{o.Id}:{recipient}", ct))
                {
                    await SafeAsync(() => notificationService.SendSmsAsync(phone, smsBody, BuildContext(NotificationEventKeys.CarePlanTaskOverdue, settings.DisplayName, recipient, o.PatientId, o.PlanId, link)), ct);
                }
            }
        }
    }

    // ======================= ۴) نیاز به تأیید سوپروایزر =======================

    private async Task ProcessApprovalsAsync(IServiceProvider sp, CancellationToken ct)
    {
        var settings = await sp.GetRequiredService<INotificationSettingsService>()
            .GetEventConfigurationAsync(NotificationEventKeys.CarePlanApprovalRequired);
        if (!settings.IsEnabled) return;

        var db = sp.GetRequiredService<ApplicationDbContext>();

        var pending = await db.CareTaskOccurrences.AsNoTracking()
            .Where(o => o.ApprovalStatus == CareApprovalStatus.Pending
                        && o.Status == CareTaskStatus.Completed
                        && o.Task.CarePlan.Status == CarePlanStatus.Active
                        && o.Task.CarePlan.SupervisorId != null)
            .OrderBy(o => o.CompletedAtUtc)
            .Select(o => new
            {
                o.Id,
                Supervisor = o.Task.CarePlan.SupervisorId,
                o.Task.Title,
                PlanId = o.Task.CarePlanId,
                PatientId = o.Task.CarePlan.CareRecipientId,
                PatientName = o.Task.CarePlan.CareRecipient.FirstName + " " + o.Task.CarePlan.CareRecipient.LastName
            })
            .Take(BatchLimit)
            .ToListAsync(ct);

        if (pending.Count == 0) return;

        var userNotifications = sp.GetRequiredService<IUserNotificationService>();
        var realtime = sp.GetRequiredService<IRealtimeNotificationDispatcher>();

        foreach (var o in pending)
        {
            if (string.IsNullOrWhiteSpace(o.Supervisor)) continue;

            var vars = new Dictionary<string, string>
            {
                ["PatientName"] = o.PatientName,
                ["TaskTitle"] = o.Title
            };

            var title = Render(settings.InAppTitleTemplate, vars, "نیاز به تأیید وظیفه");
            var body = Render(settings.InAppBodyTemplate, vars, $"اجرای وظیفه «{o.Title}» برای {o.PatientName} نیازمند تأیید شما است.");
            var link = $"/dashboard/admin/care-plans/{o.PlanId}";

            if (!settings.SendInApp) continue;

            if (await TryRecordAsync(db, o.Id, o.PlanId, NotificationEventKeys.CarePlanApprovalRequired,
                    CareNotificationChannel.InApp, o.Supervisor, $"care_approval:{o.Id}:{o.Supervisor}", ct))
            {
                await SafeAsync(() => userNotifications.CreateNotificationAsync(
                    o.Supervisor!, title, body, NotificationType.Alert,
                    referenceId: o.PlanId.ToString(), link: link,
                    context: BuildContext(NotificationEventKeys.CarePlanApprovalRequired, settings.DisplayName, o.Supervisor, o.PatientId, o.PlanId, link)), ct);
            }

            await SafeAsync(() => realtime.DispatchAsync(o.Supervisor!, title, body, NotificationType.Alert,
                referenceId: o.PlanId.ToString(), link: link), ct);
        }
    }

    // ======================= ۵) گزارش روزانه =======================

    private async Task ProcessDailyReportsAsync(IServiceProvider sp, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var tz = ServiceNotificationFormatting.IranTimeZone();
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(now, DateTimeKind.Utc), tz);
        if (localNow.Hour < DailyReportLocalHour) return;

        var settings = await sp.GetRequiredService<INotificationSettingsService>()
            .GetEventConfigurationAsync(NotificationEventKeys.CarePlanDailyReport);
        if (!settings.IsEnabled || !settings.SendInApp) return;

        var (startUtc, endUtc) = IranDayRangeUtc(now, tz);
        var reportDate = $"{localNow:yyyyMMdd}";
        var reportDateLabel = ServiceNotificationFormatting.FormatJalaliDateTime(startUtc);
        if (reportDateLabel.Length > 10) reportDateLabel = reportDateLabel[..10];

        var db = sp.GetRequiredService<ApplicationDbContext>();

        var plans = await db.CarePlans.AsNoTracking()
            .Where(p => p.Status == CarePlanStatus.Active)
            .Select(p => new
            {
                p.Id,
                p.Title,
                p.SupervisorId,
                PatientId = p.CareRecipientId,
                FamilyMemberId = p.CareRecipient.FamilyMemberId,
                PatientName = p.CareRecipient.FirstName + " " + p.CareRecipient.LastName
            })
            .ToListAsync(ct);

        if (plans.Count == 0) return;

        var planIds = plans.Select(p => p.Id).ToList();
        var counts = await db.CareTaskOccurrences.AsNoTracking()
            .Where(o => planIds.Contains(o.Task.CarePlanId) && o.ScheduledForUtc >= startUtc && o.ScheduledForUtc < endUtc)
            .GroupBy(o => o.Task.CarePlanId)
            .Select(g => new
            {
                PlanId = g.Key,
                Total = g.Count(),
                Completed = g.Count(x => x.Status == CareTaskStatus.Completed)
            })
            .ToListAsync(ct);
        var countMap = counts.ToDictionary(x => x.PlanId, x => x);

        var userNotifications = sp.GetRequiredService<IUserNotificationService>();

        foreach (var plan in plans)
        {
            var done = countMap.TryGetValue(plan.Id, out var c) ? c.Completed : 0;
            var total = countMap.TryGetValue(plan.Id, out var c2) ? c2.Total : 0;
            if (total == 0) continue;

            var vars = new Dictionary<string, string>
            {
                ["PatientName"] = plan.PatientName,
                ["CompletedCount"] = done.ToString(),
                ["RemainingCount"] = (total - done).ToString(),
                ["ReportDate"] = reportDateLabel
            };

            var title = Render(settings.InAppTitleTemplate, vars, "گزارش روزانه برنامه مراقبتی");
            var body = Render(settings.InAppBodyTemplate, vars,
                $"گزارش امروز {plan.PatientName}: انجام‌شده {done} از {total} وظیفه.");
            var link = $"/dashboard/admin/care-plans/{plan.Id}";

            foreach (var recipient in new[] { plan.SupervisorId, plan.FamilyMemberId }.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct())
            {
                if (!await TryRecordAsync(db, 0, plan.Id, NotificationEventKeys.CarePlanDailyReport,
                        CareNotificationChannel.InApp, recipient, $"care_daily:{plan.Id}:{reportDate}:{recipient}", ct))
                    continue;

                await SafeAsync(() => userNotifications.CreateNotificationAsync(
                    recipient!, title, body, NotificationType.System,
                    referenceId: plan.Id.ToString(), link: link,
                    context: BuildContext(NotificationEventKeys.CarePlanDailyReport, settings.DisplayName, recipient, plan.PatientId, plan.Id, link)), ct);
            }
        }
    }

    // ======================= کمک‌کننده‌ها =======================

    private static NotificationSendContext BuildContext(
        string eventKey, string displayName, string? recipientUserId, int patientId, int planId, string? link) => new()
    {
        EventKey = eventKey,
        EventDisplayName = displayName,
        RecipientUserId = recipientUserId,
        PatientId = patientId,
        ReferenceId = planId.ToString(),
        Link = link
    };

    private static async Task<Dictionary<string, string?>> LoadPhoneNumbersAsync(
        ApplicationDbContext db, List<string?> userIds, CancellationToken ct)
    {
        var ids = userIds.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x!).Distinct().ToList();
        if (ids.Count == 0) return new Dictionary<string, string?>();

        var rows = await db.Users.AsNoTracking()
            .Where(u => ids.Contains(u.Id))
            .Select(u => new { u.Id, u.PhoneNumber })
            .ToListAsync(ct);

        return rows.ToDictionary(x => x.Id, x => x.PhoneNumber);
    }

    /// <summary>ثبت اعلان با کلید یکتا؛ در صورت وجود قبلی یا تعارض، false برمی‌گرداند.</summary>
    private static async Task<bool> TryRecordAsync(
        ApplicationDbContext db, long occurrenceId, int carePlanId, string eventKey,
        CareNotificationChannel channel, string? recipientUserId, string idempotencyKey, CancellationToken ct)
    {
        var exists = await db.CareTaskNotificationRecords.AsNoTracking()
            .AnyAsync(x => x.IdempotencyKey == idempotencyKey, ct);
        if (exists) return false;

        var entry = db.CareTaskNotificationRecords.Add(new CareTaskNotificationRecord
        {
            OccurrenceId = occurrenceId,
            CarePlanId = carePlanId,
            EventKey = eventKey,
            Channel = channel,
            RecipientUserId = recipientUserId,
            IdempotencyKey = idempotencyKey,
            Status = CareNotificationStatus.Sent,
            AttemptCount = 1,
            SentAtUtc = DateTime.UtcNow,
            CreatedAtUtc = DateTime.UtcNow
        });

        try
        {
            await db.SaveChangesAsync(ct);
            return true;
        }
        catch (DbUpdateException)
        {
            entry.State = EntityState.Detached;
            return false;
        }
    }

    private async Task SafeAsync(Func<Task> action, CancellationToken ct)
    {
        try { await action(); }
        catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
        catch (Exception ex) { _logger.LogWarning(ex, "CarePlan notification dispatch failed (non-fatal)."); }
    }

    private static string Render(string? template, IReadOnlyDictionary<string, string> vars, string fallback)
    {
        var result = string.IsNullOrWhiteSpace(template) ? fallback : template;
        foreach (var kv in vars)
            result = result.Replace("{" + kv.Key + "}", kv.Value ?? string.Empty, StringComparison.OrdinalIgnoreCase);
        return result;
    }

    private static (DateTime StartUtc, DateTime EndUtc) IranDayRangeUtc(DateTime utcNow, TimeZoneInfo tz)
    {
        var local = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utcNow, DateTimeKind.Utc), tz);
        var localStart = local.Date;
        var localEnd = localStart.AddDays(1);
        var startUtc = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(localStart, DateTimeKind.Unspecified), tz);
        var endUtc = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(localEnd, DateTimeKind.Unspecified), tz);
        return (startUtc, endUtc);
    }
}
