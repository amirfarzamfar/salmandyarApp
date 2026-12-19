using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Services.Medications;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Medications;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Medications;

/// <summary>
/// پیاده‌سازی تجمیع پیامک‌های هشدار دارو.
/// همهٔ پیامک‌های هشدار دارویی بیمار (یادآور مصرف، «عدم مصرف» بیمار، «عدم ثبت دارودهی»
/// پرستار و هر هشدار دارویی دیگر) بر اساس (بیمار، بازهٔ زمانی نوبت مصرف، نوع هشدار، گیرنده)
/// گروه‌بندی و در یک پیامک واحد ارسال می‌شوند. انواع هشدار متفاوت در تجمیع‌های جداگانه
/// باقی می‌مانند تا معنای هر پیامک حفظ شود.
/// </summary>
public class MedicationNotificationBatchingService : IMedicationNotificationBatchingService
{
    /// <summary>بازهٔ پیش‌فرض تجمیع (دقیقه) در صورت عدم تنظیم در پروفایل بیمار.</summary>
    public const int DefaultWindowMinutes = 60;

    /// <summary>حداکثر طول پیامک تجمیعی (کاراکتر) برای کنترل هزینهٔ پیامک‌های چندبخشی فارسی.</summary>
    public const int MaxBatchSmsLength = 480;

    /// <summary>قالب پیش‌فرض پیامک تجمیعی.</summary>
    public const string DefaultTemplate =
        "{PatientName} عزیز، زمان مصرف داروهای زیر فرا رسیده است (ساعت {Time}):\n{MedicationList}";

    private const int MaxRecordsPerCycle = 500;

    private readonly ApplicationDbContext _context;
    private readonly INotificationService _notificationService;

    public MedicationNotificationBatchingService(
        ApplicationDbContext context,
        INotificationService notificationService)
    {
        _context = context;
        _notificationService = notificationService;
    }

    public async Task<int> ProcessDueBatchesAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        // بیمارانی که تجمیع پیامک برای آن‌ها فعال است.
        var profiles = await _context.PatientNotificationProfiles.AsNoTracking()
            .Where(p => p.MedicationBatchingEnabled && p.IsEnabled)
            .Select(p => new BatchingSettings
            {
                CareRecipientId = p.CareRecipientId,
                WindowMinutes = p.MedicationBatchingWindowMinutes,
                DelayMinutes = p.MedicationBatchingDelayMinutes,
                Template = p.MedicationBatchingTemplate
            })
            .ToListAsync(cancellationToken);

        if (profiles.Count == 0) return 0;

        var settingsMap = profiles.ToDictionary(p => p.CareRecipientId);
        var patientIds = settingsMap.Keys.ToList();

        // رکوردهای پیامکیِ در انتظارِ تجمیع (هر نوع هشدار دارویی، صرف‌نظر از اختصاصی یا عمومی
        // بودن قاعده) که هنوز به تجمیعی متصل نشده‌اند. داروهای متوقف‌شده یا خارج‌شده از
        // برنامهٔ مصرف (تاریخ پایان گذشته) کنار گذاشته می‌شوند.
        var candidates = await _context.MedicationNotificationRecords
            .Include(r => r.PatientMedication)
            .Where(r => r.BatchId == null &&
                        r.Channel == ServiceNotificationChannel.Sms &&
                        r.Status == ServiceNotificationStatus.Scheduled &&
                        r.ScheduledSendAt != null &&
                        r.PatientMedication != null &&
                        !r.PatientMedication.IsPaused &&
                        (r.PatientMedication.EndDate == null || r.PatientMedication.EndDate >= now) &&
                        patientIds.Contains(r.PatientMedication.CareRecipientId))
            .OrderBy(r => r.ScheduledSendAt)
            .Take(MaxRecordsPerCycle)
            .ToListAsync(cancellationToken);

        if (candidates.Count == 0) return 0;

        // رکوردهای فاقد شمارهٔ موبایل قابل ارسال نیستند؛ مستقل ثبت ناموفق می‌شوند.
        var withoutPhone = candidates
            .Where(r => string.IsNullOrWhiteSpace(r.RecipientPhoneNumber))
            .ToList();
        foreach (var record in withoutPhone)
        {
            record.Status = ServiceNotificationStatus.Failed;
            record.FailedAt = now;
            record.ErrorMessage = "شماره موبایل گیرنده برای ارسال پیامک تجمیعی ثبت نشده است.";
        }

        if (withoutPhone.Count > 0)
        {
            await _context.SaveChangesAsync(cancellationToken);
            candidates = candidates.Except(withoutPhone).ToList();
        }

        if (candidates.Count == 0) return 0;

        var sentCount = 0;

        var groups = candidates
            .Select(record =>
            {
                var settings = settingsMap[record.PatientMedication!.CareRecipientId];
                var window = ResolveWindow(settings.WindowMinutes);
                return new PendingRecord
                {
                    Record = record,
                    Settings = settings,
                    WindowMinutes = window,
                    SlotStartUtc = ResolveSlotStartUtc(record.ScheduledSendAt!.Value, window),
                    RecipientKey = BuildRecipientKey(record)
                };
            })
            .GroupBy(x => new BatchGroupKey(
                x.Record.PatientMedication!.CareRecipientId,
                x.Record.EventKey ?? NotificationEventKeys.MedicationNotification,
                x.RecipientKey,
                x.SlotStartUtc));

        foreach (var group in groups)
        {
            var sample = group.First();
            var delay = ResolveDelay(sample.Settings.DelayMinutes);

            // ارسال تنها پس از پایان بازهٔ تجمیع (+ تأخیر) انجام می‌شود تا همهٔ داروهای
            // همان بازه فرصت پیوستن به پیامک تجمیعی را داشته باشند.
            var scheduledSendAt = sample.SlotStartUtc.AddMinutes(sample.WindowMinutes + delay);
            if (scheduledSendAt > now) continue;

            var records = group.Select(x => x.Record).ToList();
            sentCount += await ProcessGroupAsync(sample, records, scheduledSendAt, now, cancellationToken);
        }

        return sentCount;
    }

    private async Task<int> ProcessGroupAsync(
        PendingRecord sample,
        List<MedicationNotificationRecord> records,
        DateTime scheduledSendAt,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var eventKey = sample.Record.EventKey ?? NotificationEventKeys.MedicationNotification;
        var batchKey = BuildBatchKey(sample.Record.PatientMedication!.CareRecipientId, eventKey, sample.RecipientKey, sample.SlotStartUtc);

        // ضدتکرار: اگر تجمیع مشابه (اجرای مجدد Job یا Worker هم‌زمان) قبلاً ساخته شده باشد،
        // فقط رکوردهای باقی‌مانده به آن متصل می‌شوند و پیامک دوباره ارسال نمی‌شود.
        var existing = await _context.MedicationNotificationBatches.AsNoTracking()
            .FirstOrDefaultAsync(b => b.BatchKey == batchKey, cancellationToken);

        if (existing != null)
        {
            await LinkRecordsAsync(existing, records.Select(r => r.Id), cancellationToken);
            return 0;
        }

        var patientMedication = records[0].PatientMedication!;
        var patientName = await ResolvePatientNameAsync(patientMedication.CareRecipientId, cancellationToken);
        var message = ComposeBatchMessage(
            sample.Settings.Template,
            patientName,
            records,
            sample.SlotStartUtc,
            sample.WindowMinutes);

        var batch = new MedicationNotificationBatch
        {
            CareRecipientId = patientMedication.CareRecipientId,
            EventKey = eventKey,
            Channel = ServiceNotificationChannel.Sms,
            RecipientType = records[0].RecipientType,
            RecipientUserId = records[0].RecipientUserId,
            RecipientDisplayName = string.IsNullOrWhiteSpace(records[0].RecipientDisplayName)
                ? (records[0].RecipientPhoneNumber ?? "گیرنده")
                : records[0].RecipientDisplayName,
            RecipientPhoneNumber = records[0].RecipientPhoneNumber,
            RecipientEmail = records[0].RecipientEmail,
            Message = message,
            SlotStartUtc = sample.SlotStartUtc,
            ScheduledSendAt = scheduledSendAt,
            MedicationCount = records.Count,
            Status = ServiceNotificationStatus.Scheduled,
            BatchKey = batchKey,
            CreatedAtUtc = now
        };

        // مرحلهٔ ۱ — «تصاحب» تجمیع: درج رکورد با کلید یکتا پیش از ارسال. در صورت رقابت،
        // تنها یک Worker برنده می‌شود و بقیه بلافاصله کنار می‌روند؛ بنابراین پیامک تکراری ارسال نمی‌شود.
        _context.MedicationNotificationBatches.Add(batch);
        foreach (var record in records)
        {
            record.Batch = batch;
        }

        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            _context.ChangeTracker.Clear();
            var winner = await _context.MedicationNotificationBatches.AsNoTracking()
                .FirstOrDefaultAsync(b => b.BatchKey == batchKey, cancellationToken);
            if (winner != null)
            {
                await LinkRecordsAsync(winner, records.Select(r => r.Id), cancellationToken);
            }
            return 0;
        }

        // مرحلهٔ ۲ — ارسال پیامک توسط برندهٔ تصاحب.
        var sent = false;
        try
        {
            await _notificationService.SendSmsAsync(
                batch.RecipientPhoneNumber!,
                message,
                new NotificationSendContext
                {
                    EventKey = eventKey,
                    EventDisplayName = "اعلان تجمیعی دارو",
                    RecipientUserId = batch.RecipientUserId,
                    PatientId = patientMedication.CareRecipientId,
                    ReferenceId = batchKey,
                    Link = $"/dashboard/patients/{patientMedication.CareRecipientId}?tab=medications"
                });
            sent = true;
        }
        catch (Exception ex)
        {
            batch.Status = ServiceNotificationStatus.Failed;
            batch.FailedAt = now;
            batch.ErrorMessage = ex.Message;
        }

        batch.AttemptCount = 1;
        if (sent)
        {
            batch.Status = ServiceNotificationStatus.Sent;
            batch.SentAt = now;
        }

        foreach (var record in records)
        {
            record.AttemptCount++;
            record.LastAttemptAtUtc = now;
            if (sent)
            {
                record.Status = ServiceNotificationStatus.Sent;
                record.SentAt ??= now;
                record.DeliveredAt ??= now;
                record.ErrorMessage = null;
            }
            else
            {
                record.Status = ServiceNotificationStatus.Failed;
                record.FailedAt = now;
                record.ErrorMessage = batch.ErrorMessage ?? "ارسال پیامک تجمیعی ناموفق بود.";
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
        return sent ? 1 : 0;
    }

    /// <summary>اتصال رکوردهای مستقل هر دارو به پیامک تجمیعی (تاریخچهٔ مستقل + پیوند).</summary>
    private async Task LinkRecordsAsync(
        MedicationNotificationBatch batch,
        IEnumerable<int> recordIds,
        CancellationToken cancellationToken)
    {
        var ids = recordIds.Distinct().ToList();
        if (ids.Count == 0) return;

        var pending = await _context.MedicationNotificationRecords
            .Where(r => ids.Contains(r.Id) && r.BatchId == null)
            .ToListAsync(cancellationToken);

        if (pending.Count == 0) return;

        foreach (var record in pending)
        {
            record.BatchId = batch.Id;
            if (batch.Status == ServiceNotificationStatus.Sent)
            {
                record.Status = ServiceNotificationStatus.Sent;
                record.SentAt ??= batch.SentAt;
                record.DeliveredAt ??= batch.SentAt;
                record.ErrorMessage = null;
            }
        }

        await _context.MedicationNotificationBatches
            .Where(b => b.Id == batch.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(b => b.MedicationCount, b => b.MedicationCount + pending.Count), cancellationToken);

        await _context.SaveChangesAsync(cancellationToken);
    }

    private async Task<string> ResolvePatientNameAsync(int careRecipientId, CancellationToken cancellationToken)
    {
        var name = await _context.CareRecipients.AsNoTracking()
            .Where(cr => cr.Id == careRecipientId)
            .Select(cr => new { cr.FirstName, cr.LastName })
            .FirstOrDefaultAsync(cancellationToken);

        return name == null ? string.Empty : $"{name.FirstName} {name.LastName}".Trim();
    }

    /// <summary>
    /// ساخت متن پیامک تجمیعی با مدیریت طول پیام فارسی. در صورت عبور از حد مجاز،
    /// فهرست داروها کوتاه شده و تعداد باقی‌مانده به‌صورت خلاصه درج می‌شود تا هزینهٔ
    /// پیامک‌های چندبخشی کنترل شود.
    /// </summary>
    internal static string ComposeBatchMessage(
        string? template,
        string patientName,
        IReadOnlyList<MedicationNotificationRecord> records,
        DateTime slotStartUtc,
        int windowMinutes)
    {
        var timeLabel = ResolveTimeLabel(records, slotStartUtc);

        var lines = records
            .Select(r => $"- {r.PatientMedication?.Name ?? "دارو"} (ساعت {ServiceNotificationFormatting.ToIran(r.ScheduledSendAt ?? slotStartUtc):HH:mm})")
            .Distinct()
            .ToList();

        var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["PatientName"] = patientName ?? string.Empty,
            ["Time"] = timeLabel,
            ["Count"] = records.Count.ToString(),
            ["Date"] = ServiceNotificationFormatting.FormatJalaliDate(slotStartUtc)
        };

        var effectiveTemplate = string.IsNullOrWhiteSpace(template) ? DefaultTemplate : template!;

        // ابتدا با فهرست کامل؛ سپس در صورت طولانی بودن، از انتهای فهرست کم می‌کنیم.
        for (var keep = lines.Count; keep >= 1; keep--)
        {
            var listText = string.Join("\n", lines.Take(keep));
            var remaining = lines.Count - keep;
            if (remaining > 0)
            {
                listText += $"\n- و {remaining} داروی دیگر";
            }

            values["MedicationList"] = listText;
            var rendered = ServiceNotificationFormatting.Render(effectiveTemplate, values);
            if (rendered.Length <= MaxBatchSmsLength || keep == 1)
            {
                return rendered.Length <= MaxBatchSmsLength
                    ? rendered
                    : rendered[..MaxBatchSmsLength].TrimEnd();
            }
        }

        values["MedicationList"] = lines.FirstOrDefault() ?? string.Empty;
        return ServiceNotificationFormatting.Render(effectiveTemplate, values);
    }

    private static string ResolveTimeLabel(
        IReadOnlyList<MedicationNotificationRecord> records,
        DateTime slotStartUtc)
    {
        var times = records
            .Select(r => ServiceNotificationFormatting.ToIran(r.ScheduledSendAt ?? slotStartUtc).ToString("HH:mm"))
            .Distinct()
            .OrderBy(t => t)
            .ToList();

        if (times.Count == 0)
        {
            return ServiceNotificationFormatting.ToIran(slotStartUtc).ToString("HH:mm");
        }

        return times.Count == 1 ? times[0] : $"{times.First()} تا {times.Last()}";
    }

    /// <summary>شروع بازهٔ تجمیع (UTC) بر مبنای ساعت محلی ایران تا «ساعت مصرف» معنادار بماند.</summary>
    internal static DateTime ResolveSlotStartUtc(DateTime utc, int windowMinutes)
    {
        var tz = ServiceNotificationFormatting.IranTimeZone();
        var local = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), tz);
        var ticksPerWindow = (long)windowMinutes * TimeSpan.TicksPerMinute;
        var flooredTicks = local.Ticks - (local.Ticks % ticksPerWindow);
        var flooredLocal = new DateTime(flooredTicks, DateTimeKind.Unspecified);

        try
        {
            return TimeZoneInfo.ConvertTimeToUtc(flooredLocal, tz);
        }
        catch
        {
            return new DateTime(flooredTicks, DateTimeKind.Utc);
        }
    }

    internal static int ResolveWindow(int? windowMinutes) =>
        windowMinutes is > 0 ? Math.Min(windowMinutes.Value, 24 * 60) : DefaultWindowMinutes;

    internal static int ResolveDelay(int? delayMinutes) =>
        delayMinutes is > 0 ? Math.Min(delayMinutes.Value, 24 * 60) : 0;

    internal static string BuildBatchKey(int careRecipientId, string eventKey, string recipientKey, DateTime slotStartUtc) =>
        $"medbatch:{careRecipientId}:{eventKey}:{recipientKey}:{slotStartUtc.Ticks}";

    private static string BuildRecipientKey(MedicationNotificationRecord record)
    {
        if (!string.IsNullOrWhiteSpace(record.RecipientUserId)) return $"u:{record.RecipientUserId}";
        if (!string.IsNullOrWhiteSpace(record.RecipientPhoneNumber)) return $"p:{record.RecipientPhoneNumber}";
        if (!string.IsNullOrWhiteSpace(record.RecipientEmail)) return $"e:{record.RecipientEmail}";
        return $"n:{record.RecipientDisplayName}";
    }

    private sealed class BatchingSettings
    {
        public int CareRecipientId { get; set; }
        public int? WindowMinutes { get; set; }
        public int? DelayMinutes { get; set; }
        public string? Template { get; set; }
    }

    private sealed class PendingRecord
    {
        public MedicationNotificationRecord Record { get; set; } = null!;
        public BatchingSettings Settings { get; set; } = null!;
        public int WindowMinutes { get; set; }
        public DateTime SlotStartUtc { get; set; }
        public string RecipientKey { get; set; } = string.Empty;
    }

    private sealed record BatchGroupKey(int CareRecipientId, string EventKey, string RecipientKey, DateTime SlotStartUtc);
}
