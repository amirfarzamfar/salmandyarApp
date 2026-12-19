using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.PatientServices;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Infrastructure.Services.Alerting;

namespace Salmandyar.Infrastructure.Services.PatientServices;

/// <summary>
/// Shared implementation that creates <see cref="ServiceNotificationRecord"/> rows
/// and delivers custom multi-recipient notifications (SMS / In-App / Email).
/// Used by both the patient-details services tab and the patient-services
/// management page to guarantee identical notification behaviour.
/// </summary>
public class ServiceNotificationDispatcher : IServiceNotificationDispatcher
{
    /// <summary>Maximum delivery attempts before a notification is marked as failed.</summary>
    public const int MaxDeliveryAttempts = 3;

    private readonly ApplicationDbContext _context;
    private readonly INotificationService _notificationService;
    private readonly IUserNotificationService _userNotificationService;
    private readonly INotificationSettingsService _notificationSettingsService;

    public ServiceNotificationDispatcher(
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

    public async Task DispatchCustomNotificationsAsync(
        int careServiceId,
        IEnumerable<CustomServiceNotificationDto> notifications,
        string? currentUserId = null,
        CancellationToken cancellationToken = default)
    {
        if (notifications == null) return;

        var notificationList = notifications.ToList();
        if (notificationList.Count == 0) return;

        var service = await _context.CareServices
            .Include(s => s.Performer)
            .Include(s => s.ServiceDefinition)
            .Include(s => s.CareRecipient).ThenInclude(cr => cr.User)
            .Include(s => s.CareRecipient).ThenInclude(cr => cr.FamilyMember)
            .FirstOrDefaultAsync(s => s.Id == careServiceId, cancellationToken);
        if (service == null) return;

        var serviceStartUtc = ResolveServiceStartUtc(service);
        var patientName = BuildPatientName(service);
        var serviceTitle = ResolveServiceTitle(service);

        foreach (var notification in notificationList)
        {
            var channels = ResolveChannels(notification);
            if (channels.Count == 0) continue;

            var recipients = DedupeRecipients(notification.Recipients);
            if (recipients.Count == 0) continue;

            var eventConfig = await GetEventConfigAsync(notification.EventKey, cancellationToken);
            var scheduledAt = ResolveScheduledSendAt(notification, serviceStartUtc);

            var values = ServiceNotificationFormatting.BuildTemplateValues(
                patientName,
                serviceTitle,
                serviceStartUtc,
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
                    // In-app/push notifications can only be delivered to a real
                    // user account. Recipients without one (e.g. a temporary
                    // family contact provided by phone/email) are skipped for
                    // these channels instead of producing a failed record.
                    if ((channel == ServiceNotificationChannel.InApp ||
                         channel == ServiceNotificationChannel.Push) &&
                        string.IsNullOrWhiteSpace(recipient.UserId))
                    {
                        continue;
                    }

                    var idempotencyKey = BuildIdempotencyKey(careServiceId, notification, channel, recipient);

                    if (!string.IsNullOrWhiteSpace(idempotencyKey) &&
                        await _context.ServiceNotificationRecords.AnyAsync(
                            r => r.IdempotencyKey == idempotencyKey, cancellationToken))
                    {
                        continue;
                    }

                    var record = new ServiceNotificationRecord
                    {
                        CareServiceId = careServiceId,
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
                    else if (!scheduledAt.HasValue)
                    {
                        // Only attempt immediate delivery when not scheduled for later.
                        await DeliverAsync(record, service, cancellationToken);
                    }

                    _context.ServiceNotificationRecords.Add(record);

                    UpdateServiceNotificationStatus(service, record);
                }
            }
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<int> ProcessDueScheduledNotificationsAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var due = await _context.ServiceNotificationRecords
            .Include(r => r.CareService).ThenInclude(s => s.ServiceDefinition)
            .Include(r => r.CareService).ThenInclude(s => s.CareRecipient)
            .Where(r => r.Status == ServiceNotificationStatus.Scheduled &&
                        r.ScheduledSendAt != null &&
                        r.ScheduledSendAt <= now &&
                        r.AttemptCount < MaxDeliveryAttempts)
            .OrderBy(r => r.ScheduledSendAt)
            .Take(200)
            .ToListAsync(cancellationToken);

        if (due.Count == 0) return 0;

        var processed = 0;

        foreach (var record in due)
        {
            var service = record.CareService;
            if (service == null) continue;

            if (service.Status == CareServiceStatus.Cancelled)
            {
                record.Status = ServiceNotificationStatus.Failed;
                record.FailedAt = DateTime.UtcNow;
                record.ErrorMessage = "اعلان به دلیل لغو خدمت ارسال نشد.";
                processed++;
                continue;
            }

            // Relative reminders follow the latest service schedule.
            if (record.ReminderOffsetMinutes.HasValue)
            {
                var startUtc = ResolveServiceStartUtc(service);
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

            await DeliverAsync(record, service, cancellationToken);
            processed++;
        }

        await _context.SaveChangesAsync(cancellationToken);
        return processed;
    }

    private async Task<NotificationEventConfigurationDto?> GetEventConfigAsync(
        string? eventKey,
        CancellationToken cancellationToken)
    {
        var key = string.IsNullOrWhiteSpace(eventKey)
            ? NotificationEventKeys.ServiceNotification
            : eventKey!;

        try
        {
            var config = await _notificationSettingsService.GetEventConfigurationAsync(key);
            if (config != null) return config;
        }
        catch
        {
            // Fall through to the default service-notification template.
        }

        if (!string.Equals(key, NotificationEventKeys.ServiceNotification, StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                return await _notificationSettingsService.GetEventConfigurationAsync(NotificationEventKeys.ServiceNotification);
            }
            catch
            {
                return null;
            }
        }

        return null;
    }

    private async Task DeliverAsync(
        ServiceNotificationRecord record,
        CareService service,
        CancellationToken cancellationToken)
    {
        // گیت کلیدهای کلی اعلان بیمار: اگر تنظیمات بیمار ارسال روی این کانال را
        // غیرفعال کرده باشد، هیچ اعلان/پیامک/ایمیلی ارسال نمی‌شود.
        if (!await PatientNotificationGate.IsAllowedAsync(
                _context, service.CareRecipientId,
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
                EventKey = record.EventKey ?? "service-custom-notification",
                EventDisplayName = "اعلان خدمت بیمار",
                RecipientUserId = record.RecipientUserId,
                PatientId = service.CareRecipientId,
                ReferenceId = service.Id.ToString(),
                Link = $"/dashboard/admin/patient-services/{service.Id}"
            };

            switch (record.Channel)
            {
                case ServiceNotificationChannel.Sms:
                    if (!string.IsNullOrWhiteSpace(record.RecipientPhoneNumber))
                    {
                        await _notificationService.SendSmsAsync(
                            record.RecipientPhoneNumber,
                            record.Message,
                            context);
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
                            service.Id.ToString(),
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

    private static void MarkSent(ServiceNotificationRecord record)
    {
        record.Status = ServiceNotificationStatus.Sent;
        record.SentAt ??= DateTime.UtcNow;
        record.DeliveredAt ??= DateTime.UtcNow;
        record.ErrorMessage = null;
    }

    private static void MarkFailed(ServiceNotificationRecord record, string message)
    {
        record.Status = ServiceNotificationStatus.Failed;
        record.FailedAt = DateTime.UtcNow;
        record.ErrorMessage = message;
    }

    internal static void UpdateServiceNotificationStatus(CareService service, ServiceNotificationRecord record)
    {
        if (record.Status == ServiceNotificationStatus.Failed &&
            service.NotificationStatus == ServiceNotificationStatus.NotCreated)
        {
            return;
        }

        if (service.NotificationStatus == ServiceNotificationStatus.NotCreated)
        {
            service.NotificationStatus = record.Status;
            service.NotificationSentAt = record.SentAt;
        }
        else if (record.Status == ServiceNotificationStatus.Sent)
        {
            service.NotificationStatus = ServiceNotificationStatus.Sent;
            service.NotificationSentAt = record.SentAt;
        }
    }

    private static List<ServiceNotificationChannel> ResolveChannels(CustomServiceNotificationDto notification)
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
            .GroupBy(r => BuildRecipientKey(r), StringComparer.OrdinalIgnoreCase)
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
        int careServiceId,
        CustomServiceNotificationDto notification,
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
        return $"svc{careServiceId}:{channel}:{target}:{basis}";
    }

    private static DateTime? ResolveScheduledSendAt(
        CustomServiceNotificationDto notification,
        DateTime? serviceStartUtc)
    {
        if (notification.ReminderOffsetMinutes.HasValue && serviceStartUtc.HasValue)
        {
            return serviceStartUtc.Value.AddMinutes(-notification.ReminderOffsetMinutes.Value);
        }

        return notification.ScheduledSendAt?.ToUniversalTime();
    }

    /// <summary>
    /// Resolves the service start instant (real UTC) from the stored schedule.
    /// The stored <see cref="CareService.ScheduledDate"/> + <c>ScheduledStartTime</c>
    /// represent Iran wall-clock time, which is converted to UTC here.
    /// </summary>
    public static DateTime? ResolveServiceStartUtc(CareService service)
    {
        if (service.StartTime.HasValue)
        {
            return DateTime.SpecifyKind(service.StartTime.Value, DateTimeKind.Utc);
        }

        var date = service.ScheduledDate;
        if (date == default) return null;

        var time = service.ScheduledStartTime;
        if (!time.HasValue) return null;

        var local = new DateTime(date.Year, date.Month, date.Day,
            time.Value.Hours, time.Value.Minutes, 0, DateTimeKind.Unspecified);

        try
        {
            return TimeZoneInfo.ConvertTimeToUtc(local, ServiceNotificationFormatting.IranTimeZone());
        }
        catch
        {
            return DateTime.SpecifyKind(local, DateTimeKind.Utc);
        }
    }

    private static string BuildPatientName(CareService service)
    {
        var recipient = service.CareRecipient;
        if (recipient == null) return string.Empty;
        return $"{recipient.FirstName} {recipient.LastName}".Trim();
    }

    private static string ResolveServiceTitle(CareService service)
    {
        if (!string.IsNullOrWhiteSpace(service.CustomServiceName)) return service.CustomServiceName!;
        return service.ServiceDefinition?.Title ?? "خدمت";
    }
}
