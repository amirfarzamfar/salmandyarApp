using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Medications;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.Services.Medications;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Entities.Medications;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Infrastructure.Services.Alerting;

namespace Salmandyar.Infrastructure.Services.Medications;

/// <summary>
/// Creates <see cref="MedicationNotificationRecord"/> rows and delivers the
/// advanced medication notifications (SMS / In-App / Email) configured in the
/// medication wizard. Mirrors <c>ServiceNotificationDispatcher</c> behaviour
/// (immediate + scheduled delivery, idempotency, retry) without touching it.
/// </summary>
public class MedicationNotificationDispatcher : IMedicationNotificationDispatcher
{
    /// <summary>Maximum delivery attempts before a notification is marked as failed.</summary>
    public const int MaxDeliveryAttempts = 3;

    /// <summary>
    /// Purposes with no clock: they fire from the inventory threshold or the
    /// grace period, so they must never be delivered on medication save.
    /// </summary>
    private static readonly HashSet<string> EventDrivenEventKeys = new(StringComparer.OrdinalIgnoreCase)
    {
        NotificationEventKeys.MedicationLowStock,
        NotificationEventKeys.MedicationMissedDose
    };

    /// <summary>True when the purpose is triggered by an event instead of a schedule.</summary>
    public static bool IsEventDriven(string? eventKey) =>
        !string.IsNullOrWhiteSpace(eventKey) && EventDrivenEventKeys.Contains(eventKey!);

    private readonly ApplicationDbContext _context;
    private readonly INotificationService _notificationService;
    private readonly IUserNotificationService _userNotificationService;
    private readonly INotificationSettingsService _notificationSettingsService;

    public MedicationNotificationDispatcher(
        ApplicationDbContext context,
        INotificationService notificationService,
        IUserNotificationService userNotificationService,
        INotificationSettingsService notificationSettingsService)
    {
        _context = context;
        _notificationService = notificationService;
        _userNotificationService = userNotificationService;
        _notificationSettingsService = notificationSettingsService;
    }

    public async Task DispatchAsync(
        int medicationId,
        IEnumerable<MedicationNotificationDto> notifications,
        string? currentUserId = null,
        CancellationToken cancellationToken = default)
    {
        var notificationList = (notifications ?? Enumerable.Empty<MedicationNotificationDto>())
            .Where(n => n != null)
            .ToList();

        var medication = await _context.PatientMedications
            .Include(m => m.CareRecipient).ThenInclude(cr => cr.User)
            .Include(m => m.CareRecipient).ThenInclude(cr => cr.FamilyMember)
            .FirstOrDefaultAsync(m => m.Id == medicationId, cancellationToken);
        if (medication == null) return;

        // قواعد عمومی اعلان دارو برای بیمار: تنها برای رویدادهایی که دارو قاعدهٔ
        // اختصاصی ندارد اعمال می‌شوند (اولویت اختصاصی بر عمومی) و هرگز کارت‌های
        // اختصاصی موجود را بازنویسی نمی‌کنند. حتی وقتی دارو کارت اختصاصی ندارد،
        // قاعدهٔ عمومی بیمار برای همهٔ داروها اعمال می‌شود.
        var globalCards = await LoadGlobalCardsAsync(medication.CareRecipientId, cancellationToken);

        // کلید رویدادهایی که کارت آن‌ها از «قاعدهٔ عمومی» آمده است؛ تنها همین‌ها واجد شرایط تجمیع‌اند.
        var globalEventKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (globalCards.Count > 0)
        {
            var ownEventKeys = new HashSet<string>(
                notificationList.Select(n => n.EventKey ?? NotificationEventKeys.MedicationNotification),
                StringComparer.OrdinalIgnoreCase);

            foreach (var globalCard in globalCards)
            {
                var key = globalCard.EventKey ?? NotificationEventKeys.MedicationNotification;
                if (ownEventKeys.Contains(key)) continue;
                notificationList.Add(globalCard);
                globalEventKeys.Add(key);
            }
        }

        if (notificationList.Count == 0) return;

        // تجمیع پیامک تنها وقتی معنا دارد که تنظیم تجمیع برای این بیمار روشن باشد.
        var batchingEnabled = await IsBatchingEnabledAsync(medication.CareRecipientId, cancellationToken);

        var startUtc = ResolveMedicationStartUtc(medication);
        var patientName = BuildPatientName(medication);
        var medicationName = medication.Name;

        foreach (var notification in notificationList)
        {
            // Low-stock and missed-dose cards are event-driven; their dedicated
            // triggers deliver them, so saving the medication must not send them.
            if (IsEventDriven(notification.EventKey)) continue;

            var channels = ResolveChannels(notification);
            if (channels.Count == 0) continue;

            var recipients = DedupeRecipients(notification.Recipients);
            if (recipients.Count == 0) continue;

            var eventConfig = await GetEventConfigAsync(notification.EventKey, cancellationToken);
            var scheduledAt = ResolveScheduledSendAt(notification, startUtc);

            var values = BuildTemplateValues(
                patientName,
                medicationName,
                startUtc,
                notification.Note,
                notification.Title,
                notification.Message);

            foreach (var channel in channels)
            {
                var content = ServiceNotificationFormatting.ResolveContent(
                    eventConfig,
                    channel,
                    notification.Title,
                    notification.Message,
                    notification.EmailSubject,
                    values);

                foreach (var recipient in recipients)
                {
                    // In-app/push notifications can only reach a real user account.
                    if ((channel == ServiceNotificationChannel.InApp ||
                         channel == ServiceNotificationChannel.Push) &&
                        string.IsNullOrWhiteSpace(recipient.UserId))
                    {
                        continue;
                    }

                    var idempotencyKey = BuildIdempotencyKey(medicationId, notification, channel, recipient);

                    if (!string.IsNullOrWhiteSpace(idempotencyKey) &&
                        await _context.MedicationNotificationRecords.AnyAsync(
                            r => r.IdempotencyKey == idempotencyKey, cancellationToken))
                    {
                        continue;
                    }

                    // رکوردهای سرچشمه‌گرفته از قاعدهٔ عمومی برای پیوند به پیامک تجمیعی علامت می‌خورند.
                    var isGlobalRule = globalEventKeys.Contains(
                        notification.EventKey ?? NotificationEventKeys.MedicationNotification);

                    var record = new MedicationNotificationRecord
                    {
                        PatientMedicationId = medicationId,
                        Title = content.Title ?? string.Empty,
                        Message = content.Body,
                        EmailSubject = content.Subject,
                        RecipientType = recipient.RecipientType,
                        RecipientUserId = recipient.UserId,
                        RecipientDisplayName = string.IsNullOrWhiteSpace(recipient.Name)
                            ? (recipient.PhoneNumber ?? recipient.Email ?? "گیرنده")
                            : recipient.Name,
                        RecipientRole = recipient.Role,
                        RecipientPhoneNumber = recipient.PhoneNumber,
                        RecipientEmail = recipient.Email,
                        Channel = channel,
                        EventKey = eventConfig?.EventKey ?? notification.EventKey,
                        TemplateId = notification.TemplateId,
                        ReminderOffsetMinutes = notification.ReminderOffsetMinutes,
                        IdempotencyKey = idempotencyKey,
                        IsGlobalRule = isGlobalRule,
                        Status = scheduledAt.HasValue
                            ? ServiceNotificationStatus.Scheduled
                            : ServiceNotificationStatus.Draft,
                        ScheduledSendAt = scheduledAt,
                        CreatedById = currentUserId,
                        CreatedAtUtc = DateTime.UtcNow
                    };

                    if (!content.IsConfigured)
                    {
                        // Never send an incomplete notification without telling the admin.
                        record.Status = ServiceNotificationStatus.Failed;
                        record.FailedAt = DateTime.UtcNow;
                        record.ErrorMessage =
                            "قالب پیام برای این رویداد تعریف نشده است. عنوان یا متن سفارشی وارد کنید یا در «تنظیمات ← تنظیمات پیام ← قواعد رویدادها و هشدارها» قالب را تنظیم کنید.";
                    }
                    else if (batchingEnabled && channel == ServiceNotificationChannel.Sms)
                    {
                        // هر پیامک هشدار دارویی بیمار به سرویس تجمیع سپرده می‌شود؛ ارسال فوری/مستقل
                        // انجام نمی‌شود و پس از پایان بازهٔ تجمیع (+تأخیر)، هشدارهای هم‌بازه و هم‌گیرنده
                        // در یک پیامک واحد ارسال می‌گردند.
                        record.Status = ServiceNotificationStatus.Scheduled;
                        record.ScheduledSendAt ??= DateTime.UtcNow;
                    }
                    else if (!scheduledAt.HasValue)
                    {
                        await DeliverAsync(record, medication, cancellationToken);
                    }

                    _context.MedicationNotificationRecords.Add(record);
                }
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<int> ProcessDueScheduledNotificationsAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var due = await _context.MedicationNotificationRecords
            .Include(r => r.PatientMedication).ThenInclude(m => m.CareRecipient).ThenInclude(cr => cr.User)
            .Where(r => r.Status == ServiceNotificationStatus.Scheduled &&
                        r.ScheduledSendAt != null &&
                        r.ScheduledSendAt <= now &&
                        r.AttemptCount < MaxDeliveryAttempts)
            // پیامک‌های هشدار داروییِ در انتظارِ تجمیع توسط سرویس تجمیع ارسال می‌شوند و
            // نباید به‌صورت مستقل تحویل داده شوند (تا ارسال تکراری رخ ندهد).
            .Where(r => !(r.Channel == ServiceNotificationChannel.Sms &&
                          r.BatchId == null &&
                          r.PatientMedication != null &&
                          !r.PatientMedication.IsPaused &&
                          (r.PatientMedication.EndDate == null || r.PatientMedication.EndDate >= now) &&
                          _context.PatientNotificationProfiles.Any(p =>
                              p.CareRecipientId == r.PatientMedication.CareRecipientId &&
                              p.MedicationBatchingEnabled &&
                              p.IsEnabled)))
            .OrderBy(r => r.ScheduledSendAt)
            .Take(200)
            .ToListAsync(cancellationToken);

        if (due.Count == 0) return 0;

        var processed = 0;

        foreach (var record in due)
        {
            var medication = record.PatientMedication;
            if (medication == null) continue;

            // Relative reminders follow the latest medication schedule.
            if (record.ReminderOffsetMinutes.HasValue)
            {
                var startUtc = ResolveMedicationStartUtc(medication);
                if (startUtc.HasValue)
                {
                    var recomputed = startUtc.Value.AddMinutes(-record.ReminderOffsetMinutes.Value);
                    if (recomputed > now)
                    {
                        record.ScheduledSendAt = recomputed;
                        continue;
                    }
                }
            }

            await DeliverAsync(record, medication, cancellationToken);
            processed++;
        }

        await _context.SaveChangesAsync(cancellationToken);
        return processed;
    }

    public async Task<int> DeliverEventCardsAsync(
        int medicationId,
        string eventKey,
        DateTime? eventReferenceUtc = null,
        string? idempotencyScope = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(eventKey)) return 0;

        var medication = await _context.PatientMedications
            .Include(m => m.CareRecipient).ThenInclude(cr => cr.User)
            .Include(m => m.CareRecipient).ThenInclude(cr => cr.FamilyMember)
            .FirstOrDefaultAsync(m => m.Id == medicationId, cancellationToken);
        if (medication == null) return 0;

        var cards = DeserializeNotifications(medication.NotificationsJson)
            .Where(n => string.Equals(n.EventKey, eventKey, StringComparison.OrdinalIgnoreCase))
            .ToList();

        // در نبود قاعدهٔ اختصاصی دارو برای این رویداد، قاعدهٔ عمومی بیمار اعمال می‌شود.
        var fromGlobalRule = false;
        if (cards.Count == 0)
        {
            var globalCards = await LoadGlobalCardsAsync(medication.CareRecipientId, cancellationToken);
            cards = globalCards
                .Where(n => string.Equals(n.EventKey, eventKey, StringComparison.OrdinalIgnoreCase))
                .ToList();
            fromGlobalRule = cards.Count > 0;
        }

        if (cards.Count == 0) return 0;

        // با فعال بودن تجمیع، پیامک رویدادمحور (مثل عدم مصرف یا عدم ثبت دارودهی) نیز به
        // سرویس تجمیع سپرده می‌شود تا برای هر (بیمار، بازه، نوع هشدار، گیرنده) یک پیامک ارسال شود.
        var batchingEnabled = await IsBatchingEnabledAsync(medication.CareRecipientId, cancellationToken);

        var patientName = BuildPatientName(medication);
        var medicationName = medication.Name;
        var delivered = 0;

        // Records added in this batch are not yet in the database, so the
        // idempotency guard must also consider the keys created here.
        var batchKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var card in cards)
        {
            var channels = ResolveChannels(card);
            if (channels.Count == 0) continue;

            var recipients = DedupeRecipients(card.Recipients);
            if (recipients.Count == 0) continue;

            var eventConfig = await GetEventConfigAsync(card.EventKey, cancellationToken);
            var values = BuildTemplateValues(
                patientName,
                medicationName,
                eventReferenceUtc,
                card.Note,
                card.Title,
                card.Message);
            values["CurrentStock"] = medication.TotalQuantity.ToString();
            values["AlertThreshold"] = medication.AlertLimit.ToString();
            values["DateTime"] = ServiceNotificationFormatting.FormatJalaliDateTime(DateTime.UtcNow);

            foreach (var channel in channels)
            {
                var content = ServiceNotificationFormatting.ResolveContent(
                    eventConfig,
                    channel,
                    card.Title,
                    card.Message,
                    card.EmailSubject,
                    values);

                foreach (var recipient in recipients)
                {
                    // In-app/push notifications can only reach a real user account.
                    if ((channel == ServiceNotificationChannel.InApp ||
                         channel == ServiceNotificationChannel.Push) &&
                        string.IsNullOrWhiteSpace(recipient.UserId))
                    {
                        continue;
                    }

                    var idempotencyKey = string.IsNullOrWhiteSpace(idempotencyScope)
                        ? null
                        : $"medevt{medicationId}:{eventKey}:{idempotencyScope}:{channel}:{BuildRecipientKey(recipient)}";

                    if (idempotencyKey != null &&
                        (batchKeys.Contains(idempotencyKey) ||
                         await _context.MedicationNotificationRecords.AnyAsync(
                             r => r.IdempotencyKey == idempotencyKey, cancellationToken)))
                    {
                        continue;
                    }

                    if (idempotencyKey != null) batchKeys.Add(idempotencyKey);

                    var record = new MedicationNotificationRecord
                    {
                        PatientMedicationId = medicationId,
                        Title = content.Title ?? string.Empty,
                        Message = content.Body,
                        EmailSubject = content.Subject,
                        RecipientType = recipient.RecipientType,
                        RecipientUserId = recipient.UserId,
                        RecipientDisplayName = string.IsNullOrWhiteSpace(recipient.Name)
                            ? (recipient.PhoneNumber ?? recipient.Email ?? "گیرنده")
                            : recipient.Name,
                        RecipientRole = recipient.Role,
                        RecipientPhoneNumber = recipient.PhoneNumber,
                        RecipientEmail = recipient.Email,
                        Channel = channel,
                        EventKey = eventKey,
                        TemplateId = card.TemplateId,
                        IdempotencyKey = idempotencyKey,
                        IsGlobalRule = fromGlobalRule,
                        Status = ServiceNotificationStatus.Draft,
                        CreatedAtUtc = DateTime.UtcNow
                    };

                    if (!content.IsConfigured)
                    {
                        record.Status = ServiceNotificationStatus.Failed;
                        record.FailedAt = DateTime.UtcNow;
                        record.ErrorMessage =
                            "قالب پیام برای این رویداد تعریف نشده است. عنوان یا متن سفارشی وارد کنید یا در «تنظیمات ← تنظیمات پیام ← قواعد رویدادها و هشدارها» قالب را تنظیم کنید.";
                    }
                    else if (batchingEnabled && channel == ServiceNotificationChannel.Sms)
                    {
                        // پیامک هشدار رویدادمحور (عدم مصرف/عدم ثبت دارودهی و ...) به سرویس تجمیع
                        // سپرده می‌شود؛ ارسال فوری انجام نمی‌شود و پس از پایان بازهٔ تجمیع (+تأخیر)،
                        // هشدارهای هم‌بازه و هم‌گیرنده در یک پیامک واحد ارسال می‌گردند.
                        record.Status = ServiceNotificationStatus.Scheduled;
                        record.ScheduledSendAt = eventReferenceUtc?.ToUniversalTime() ?? DateTime.UtcNow;
                    }
                    else
                    {
                        await DeliverAsync(record, medication, cancellationToken);
                        delivered++;
                    }

                    _context.MedicationNotificationRecords.Add(record);
                }
            }
        }

        if (_context.ChangeTracker.HasChanges())
        {
            await _context.SaveChangesAsync(cancellationToken);
        }

        return delivered;
    }

    private static List<MedicationNotificationDto> DeserializeNotifications(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<MedicationNotificationDto>();

        try
        {
            return JsonSerializer.Deserialize<List<MedicationNotificationDto>>(
                       json, new JsonSerializerOptions(JsonSerializerDefaults.Web))
                   ?? new List<MedicationNotificationDto>();
        }
        catch
        {
            return new List<MedicationNotificationDto>();
        }
    }

    /// <summary>
    /// قواعد عمومی اعلان دارو که در «مرکز مدیریت هشدار بیمار» برای کل داروهای
    /// بیمار تعریف شده‌اند. اگر بیمار آن را فعال نکرده باشد، لیست خالی برمی‌گردد.
    /// </summary>
    private async Task<List<MedicationNotificationDto>> LoadGlobalCardsAsync(
        int careRecipientId,
        CancellationToken cancellationToken)
    {
        var profile = await _context.PatientNotificationProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CareRecipientId == careRecipientId, cancellationToken);
        if (profile is null || !profile.GlobalMedicationNotificationsEnabled)
        {
            return new List<MedicationNotificationDto>();
        }

        return DeserializeNotifications(profile.GlobalMedicationNotificationsJson);
    }

    /// <summary>
    /// آیا «تجمیع پیامک هشدار دارو» برای این بیمار فعال است؟ در این حالت، پیامک‌های
    /// حاصل از قاعدهٔ عمومی به سرویس تجمیع سپرده می‌شوند و ارسال فوری/زمان‌بند مستقل ندارند.
    /// </summary>
    private Task<bool> IsBatchingEnabledAsync(int careRecipientId, CancellationToken cancellationToken) =>
        _context.PatientNotificationProfiles.AsNoTracking()
            .AnyAsync(p => p.CareRecipientId == careRecipientId && p.MedicationBatchingEnabled, cancellationToken);

    private async Task<NotificationEventConfigurationDto?> GetEventConfigAsync(
        string? eventKey,
        CancellationToken cancellationToken)
    {
        var key = string.IsNullOrWhiteSpace(eventKey)
            ? NotificationEventKeys.MedicationNotification
            : eventKey!;

        try
        {
            var config = await _notificationSettingsService.GetEventConfigurationAsync(key);
            if (config != null) return config;
        }
        catch
        {
            // Fall through to the default medication-notification template.
        }

        if (!string.Equals(key, NotificationEventKeys.MedicationNotification, StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                return await _notificationSettingsService.GetEventConfigurationAsync(NotificationEventKeys.MedicationNotification);
            }
            catch
            {
                return null;
            }
        }

        return null;
    }

    private async Task DeliverAsync(
        MedicationNotificationRecord record,
        PatientMedication medication,
        CancellationToken cancellationToken)
    {
        // گیت کلیدهای کلی اعلان بیمار: اگر تنظیمات بیمار ارسال روی این کانال را
        // غیرفعال کرده باشد، هیچ اعلان/پیامک/ایمیلی ارسال نمی‌شود.
        if (!await PatientNotificationGate.IsAllowedAsync(
                _context, medication.CareRecipientId,
                PatientNotificationGate.Map(record.Channel), cancellationToken))
        {
            record.Status = ServiceNotificationStatus.Failed;
            record.FailedAt = DateTime.UtcNow;
            record.ErrorMessage = "ارسال برای این بیمار/کانال غیرفعال شده است.";
            return;
        }

        record.AttemptCount++;
        record.LastAttemptAtUtc = DateTime.UtcNow;

        var wasScheduled = record.ScheduledSendAt.HasValue;

        try
        {
            var context = new NotificationSendContext
            {
                EventKey = record.EventKey ?? NotificationEventKeys.MedicationNotification,
                EventDisplayName = "اعلان دارو",
                RecipientUserId = record.RecipientUserId,
                PatientId = medication.CareRecipientId,
                ReferenceId = medication.Id.ToString(),
                Link = $"/dashboard/patients/{medication.CareRecipientId}?tab=medications&medicationId={medication.Id}"
            };

            switch (record.Channel)
            {
                case ServiceNotificationChannel.Sms:
                    if (!string.IsNullOrWhiteSpace(record.RecipientPhoneNumber))
                    {
                        await _notificationService.SendSmsAsync(record.RecipientPhoneNumber, record.Message, context);
                        MarkSent(record);
                    }
                    else
                    {
                        MarkFailed(record, "شماره موبایل گیرنده برای ارسال پیامک ثبت نشده است.");
                    }
                    break;

                case ServiceNotificationChannel.Email:
                    if (!string.IsNullOrWhiteSpace(record.RecipientEmail))
                    {
                        await _notificationService.SendEmailAsync(
                            record.RecipientEmail,
                            record.EmailSubject ?? record.Title,
                            record.Message,
                            context);
                        MarkSent(record);
                    }
                    else
                    {
                        MarkFailed(record, "آدرس ایمیل گیرنده برای ارسال ایمیل ثبت نشده است.");
                    }
                    break;

                case ServiceNotificationChannel.InApp:
                case ServiceNotificationChannel.Push:
                    if (!string.IsNullOrWhiteSpace(record.RecipientUserId))
                    {
                        await _userNotificationService.CreateNotificationAsync(
                            record.RecipientUserId,
                            record.Title,
                            record.Message,
                            NotificationType.Reminder,
                            medication.Id.ToString(),
                            context.Link);
                        MarkSent(record);
                    }
                    else
                    {
                        MarkFailed(record, "شناسه کاربری گیرنده برای ارسال اعلان داخل برنامه مشخص نشده است.");
                    }
                    break;

                default:
                    MarkFailed(record, "روش ارسال اعلان پشتیبانی نمی‌شود.");
                    break;
            }
        }
        catch (Exception ex)
        {
            record.ErrorMessage = ex.Message;

            // Retry scheduled notifications until MaxDeliveryAttempts is reached.
            if (wasScheduled && record.AttemptCount < MaxDeliveryAttempts)
            {
                record.Status = ServiceNotificationStatus.Scheduled;
            }
            else
            {
                record.Status = ServiceNotificationStatus.Failed;
                record.FailedAt = DateTime.UtcNow;
            }
        }
    }

    private static void MarkSent(MedicationNotificationRecord record)
    {
        record.Status = ServiceNotificationStatus.Sent;
        record.SentAt ??= DateTime.UtcNow;
        record.DeliveredAt ??= DateTime.UtcNow;
        record.ErrorMessage = null;
    }

    private static void MarkFailed(MedicationNotificationRecord record, string message)
    {
        record.Status = ServiceNotificationStatus.Failed;
        record.FailedAt = DateTime.UtcNow;
        record.ErrorMessage = message;
    }

    private static List<ServiceNotificationChannel> ResolveChannels(MedicationNotificationDto notification)
    {
        var channels = (notification.Channels ?? new List<ServiceNotificationChannel>())
            .Distinct()
            .ToList();

        if (channels.Count == 0)
        {
            channels.Add(notification.Channel);
        }

        return channels;
    }

    private static List<ServiceNotificationRecipientDto> DedupeRecipients(
        IEnumerable<ServiceNotificationRecipientDto>? recipients)
    {
        if (recipients == null) return new List<ServiceNotificationRecipientDto>();

        return recipients
            .Where(r => r != null)
            .GroupBy(BuildRecipientKey, StringComparer.OrdinalIgnoreCase)
            .Select(g => g.First())
            .ToList();
    }

    private static string BuildRecipientKey(ServiceNotificationRecipientDto r)
    {
        if (!string.IsNullOrWhiteSpace(r.UserId)) return $"u:{r.UserId}";
        if (!string.IsNullOrWhiteSpace(r.PhoneNumber)) return $"p:{r.PhoneNumber}";
        if (!string.IsNullOrWhiteSpace(r.Email)) return $"e:{r.Email}";
        return $"n:{r.Name}|{r.Role}";
    }

    private static string? BuildIdempotencyKey(
        int medicationId,
        MedicationNotificationDto notification,
        ServiceNotificationChannel channel,
        ServiceNotificationRecipientDto recipient)
    {
        if (string.IsNullOrWhiteSpace(notification.IdempotencyKey) &&
            string.IsNullOrWhiteSpace(recipient.UserId) &&
            string.IsNullOrWhiteSpace(recipient.PhoneNumber) &&
            string.IsNullOrWhiteSpace(recipient.Email))
        {
            return null;
        }

        var basis = notification.IdempotencyKey;
        if (string.IsNullOrWhiteSpace(basis))
        {
            var schedulePart = notification.ScheduledSendAt?.ToUniversalTime().Ticks.ToString()
                ?? notification.ReminderOffsetMinutes?.ToString()
                ?? "immediate";
            basis = $"{notification.Title}|{notification.Message}|{schedulePart}";
        }

        var target = BuildRecipientKey(recipient);
        return $"med{medicationId}:{channel}:{target}:{basis}";
    }

    private static DateTime? ResolveScheduledSendAt(
        MedicationNotificationDto notification,
        DateTime? medicationStartUtc)
    {
        if (notification.ReminderOffsetMinutes.HasValue && medicationStartUtc.HasValue)
        {
            return medicationStartUtc.Value.AddMinutes(-notification.ReminderOffsetMinutes.Value);
        }

        return notification.ScheduledSendAt?.ToUniversalTime();
    }

    /// <summary>
    /// Resolves the medication reference instant (used for relative scheduling)
    /// from the stored start date, normalising its kind to real UTC.
    /// </summary>
    public static DateTime? ResolveMedicationStartUtc(PatientMedication medication)
    {
        var start = medication.StartDate;
        if (start == default) return null;

        return start.Kind switch
        {
            DateTimeKind.Utc => start,
            DateTimeKind.Local => start.ToUniversalTime(),
            _ => ConvertIranLocalToUtc(start)
        };
    }

    private static DateTime ConvertIranLocalToUtc(DateTime local)
    {
        try
        {
            return TimeZoneInfo.ConvertTimeToUtc(
                DateTime.SpecifyKind(local, DateTimeKind.Unspecified),
                ServiceNotificationFormatting.IranTimeZone());
        }
        catch
        {
            return DateTime.SpecifyKind(local, DateTimeKind.Utc);
        }
    }

    private static string BuildPatientName(PatientMedication medication)
    {
        var recipient = medication.CareRecipient;
        if (recipient == null) return string.Empty;
        return $"{recipient.FirstName} {recipient.LastName}".Trim();
    }

    private static Dictionary<string, string> BuildTemplateValues(
        string? patientName,
        string? medicationName,
        DateTime? startUtc,
        string? note,
        string? customTitle,
        string? customMessage)
    {
        var values = ServiceNotificationFormatting.BuildTemplateValues(
            patientName,
            medicationName,
            startUtc,
            note,
            customTitle,
            customMessage);

        values["MedicationName"] = medicationName ?? string.Empty;
        return values;
    }
}
