using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>
/// هلپر نازک برای افزودن ردیف‌های صف Outbox تحویل اعلان. هیچ‌گاه خودش SaveChanges نمی‌زند؛
/// فراخوان مسئول ذخیره است تا ثبت رویداد و صف در یک تراکنش منطقی انجام شود.
/// </summary>
public sealed class AlertNotificationQueue
{
    private readonly ApplicationDbContext _context;

    public AlertNotificationQueue(ApplicationDbContext context) => _context = context;

    public NotificationDelivery Enqueue(
        long? alertEventId,
        int? careRecipientId,
        int? organizationId,
        string eventKey,
        NotificationDeliveryChannel channel,
        string recipient,
        string? recipientName,
        string? recipientUserId,
        string? subject,
        string message,
        string? severity,
        string? link,
        string? referenceId,
        string idempotencyKey,
        int maxAttempts = 3,
        DateTime? scheduledAtUtc = null)
    {
        var delivery = new NotificationDelivery
        {
            AlertEventId = alertEventId,
            CareRecipientId = careRecipientId,
            OrganizationId = organizationId,
            EventKey = Truncate(eventKey, 100) ?? string.Empty,
            Channel = channel,
            Status = AlertDeliveryStatus.Pending,
            Recipient = Truncate(recipient, 256) ?? string.Empty,
            RecipientName = Truncate(recipientName, 200),
            RecipientUserId = Truncate(recipientUserId, 450),
            Subject = Truncate(subject, 300),
            Message = Truncate(message, 4000) ?? string.Empty,
            Severity = Truncate(severity, 30),
            Link = Truncate(link, 500),
            ReferenceId = Truncate(referenceId, 100),
            AttemptCount = 0,
            MaxAttempts = Math.Max(1, maxAttempts),
            ScheduledAtUtc = scheduledAtUtc ?? DateTime.UtcNow,
            NextAttemptAtUtc = scheduledAtUtc ?? DateTime.UtcNow,
            IdempotencyKey = Truncate(idempotencyKey, 400) ?? string.Empty,
            CreatedAtUtc = DateTime.UtcNow
        };

        _context.NotificationDeliveries.Add(delivery);
        return delivery;
    }

    /// <summary>کلید یکتا به‌ازای هر (رویداد، گیرنده، کانال).</summary>
    public static string BuildIdempotencyKey(long alertEventId, string recipientKey, NotificationDeliveryChannel channel) =>
        $"alert:{alertEventId}:{recipientKey}:{(int)channel}";

    private static string? Truncate(string? value, int max) =>
        string.IsNullOrEmpty(value) ? value : (value.Length <= max ? value : value[..max]);
}
