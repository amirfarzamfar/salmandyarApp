using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>
/// هوک تشدید (Escalation): رویدادهای «بدون تأیید» را پس از گذشت مهلت هر سطح، به گیرندهٔ
/// سطح بعدی مسیر تشدید ارسال می‌کند. تمام تحویل‌ها از طریق صف Outbox و کلید یکتای
/// ضدتکرار انجام می‌شود تا ارسال دوباره رخ ندهد.
/// </summary>
public class AlertEscalationService : IAlertEscalationService
{
    private const int BatchLimit = 200;
    private const int DefaultTimeoutMinutes = 15;

    private readonly ApplicationDbContext _db;
    private readonly AlertNotificationQueue _queue;
    private readonly ILogger<AlertEscalationService> _logger;

    public AlertEscalationService(
        ApplicationDbContext db,
        AlertNotificationQueue queue,
        ILogger<AlertEscalationService> logger)
    {
        _db = db;
        _queue = queue;
        _logger = logger;
    }

    public async Task<int> ProcessEscalationsAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;

        var openEvents = await _db.AlertEvents
            .Where(e => e.Status == AlertEventStatus.Open)
            .OrderBy(e => e.TriggeredAtUtc)
            .Take(BatchLimit)
            .ToListAsync(ct);

        if (openEvents.Count == 0) return 0;

        var patientIds = openEvents.Select(e => e.CareRecipientId).Distinct().ToList();

        var profiles = await _db.PatientNotificationProfiles.AsNoTracking()
            .Where(p => patientIds.Contains(p.CareRecipientId))
            .ToListAsync(ct);

        var profileByPatient = profiles.ToDictionary(p => p.CareRecipientId, p => p);

        var profileIds = profiles.Select(p => p.Id).ToList();
        var escalationRecipients = profileIds.Count == 0
            ? new List<PatientAlertRecipient>()
            : await _db.PatientAlertRecipients.AsNoTracking()
                .Where(r => profileIds.Contains(r.ProfileId) && r.IsActive && r.EscalationOrder > 0)
                .ToListAsync(ct);

        var recipientsByProfile = escalationRecipients
            .GroupBy(r => r.ProfileId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var escalated = 0;

        foreach (var alertEvent in openEvents)
        {
            try
            {
                if (!profileByPatient.TryGetValue(alertEvent.CareRecipientId, out var profile)) continue;
                if (!recipientsByProfile.TryGetValue(profile.Id, out var recipients)) continue;

                var nextLevel = alertEvent.EscalationLevel + 1;
                var candidates = recipients
                    .Where(r => r.EscalationOrder == nextLevel && AlertingHelpers.ConsentAllows(r.ConsentStatus))
                    .ToList();
                if (candidates.Count == 0) continue;

                var timeoutMinutes = candidates
                    .Select(r => r.EscalationTimeoutMinutes ?? DefaultTimeoutMinutes)
                    .DefaultIfEmpty(DefaultTimeoutMinutes)
                    .Min();

                var reference = alertEvent.EscalatedAtUtc ?? alertEvent.TriggeredAtUtc;
                if (now - reference < TimeSpan.FromMinutes(Math.Max(1, timeoutMinutes))) continue;

                var severityKey = alertEvent.Severity.ToString();
                var enqueued = 0;

                foreach (var recipient in candidates)
                {
                    foreach (var channel in ResolveChannels(recipient, alertEvent))
                    {
                        var address = AddressFor(channel, recipient);
                        if (string.IsNullOrWhiteSpace(address)) continue;

                        var message = channel == NotificationDeliveryChannel.Sms
                            ? $"هشدار تشدید‌شده برای بیمار. برای مشاهده جزئیات وارد سامانه شوید: {alertEvent.Link}"
                            : alertEvent.Message;
                        var subject = channel == NotificationDeliveryChannel.Email ? alertEvent.Title : null;

                        _queue.Enqueue(
                            alertEvent.Id,
                            alertEvent.CareRecipientId,
                            alertEvent.OrganizationId,
                            alertEvent.EventKey,
                            channel,
                            address!,
                            recipient.DisplayName,
                            recipient.UserId,
                            subject,
                            message,
                            severityKey,
                            alertEvent.Link,
                            alertEvent.Id.ToString(),
                            AlertNotificationQueue.BuildIdempotencyKey(alertEvent.Id, $"esc{nextLevel}:rec:{recipient.Id}", channel));
                        enqueued++;
                    }
                }

                alertEvent.Status = AlertEventStatus.Escalated;
                alertEvent.EscalationLevel = nextLevel;
                alertEvent.EscalatedAtUtc = now;

                await _db.SaveChangesAsync(ct);
                if (enqueued > 0) escalated++;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Escalation failed for alert event {EventId}.", alertEvent.Id);
            }
        }

        return escalated;
    }

    private static IEnumerable<NotificationDeliveryChannel> ResolveChannels(
        PatientAlertRecipient recipient, AlertEvent alertEvent)
    {
        var allowed = AlertingHelpers.ParseChannels(recipient.AllowedChannelsCsv);
        if (allowed.Count > 0) return allowed;
        return AlertingHelpers.DefaultChannels(alertEvent.Severity, alertEvent.Severity == AlertSeverity.Critical);
    }

    private static string? AddressFor(NotificationDeliveryChannel channel, PatientAlertRecipient recipient) =>
        channel switch
        {
            NotificationDeliveryChannel.InApp => recipient.UserId,
            NotificationDeliveryChannel.Sms => recipient.PhoneNumber,
            NotificationDeliveryChannel.Email => recipient.Email,
            NotificationDeliveryChannel.Bale => recipient.PhoneNumber ?? recipient.UserId,
            _ => null
        };
}
