using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Notifications;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>
/// سرویس پس‌زمینهٔ صف Outbox ماژول هشدار. تحویل‌های Pending/Failed را (با رعایت زمان تلاش بعدی
/// و حداکثر تلاش‌ها) برمی‌دارد و هر کدام را از طریق سرویس مرکزی اعلان
/// (<see cref="IUserNotificationService"/>، <see cref="INotificationService"/>، <see cref="IBaleNotificationService"/>)
/// ارسال می‌کند. برای ایزوله‌سازی بین‌سازمانی، برای هر تحویل سازمانی وارد زمینهٔ سیستمی همان سازمان می‌شود.
/// در نخستین چرخه، محتوای پیش‌فرض سراسری ماژول را نیز (idempotent) بذر می‌کند.
/// </summary>
public class NotificationOutboxBackgroundService : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromSeconds(60);
    private static readonly TimeSpan RetryBackoff = TimeSpan.FromMinutes(5);
    private const int BatchLimit = 200;

    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<NotificationOutboxBackgroundService> _logger;

    private bool _contentSeeded;

    public NotificationOutboxBackgroundService(
        IServiceProvider serviceProvider,
        ILogger<NotificationOutboxBackgroundService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("NotificationOutboxBackgroundService started.");

        try { await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken); }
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
                _logger.LogError(ex, "NotificationOutboxBackgroundService cycle failed.");
            }

            try { await Task.Delay(Interval, stoppingToken); }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
        }
    }

    private async Task RunCycleAsync(IServiceProvider sp, CancellationToken ct)
    {
        var db = sp.GetRequiredService<ApplicationDbContext>();

        if (!_contentSeeded)
        {
            try
            {
                await AlertingContentSeeder.SeedAsync(db);
                _contentSeeded = true;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Alerting content seeding failed; will retry next cycle.");
            }
        }

        var systemScope = sp.GetRequiredService<ICarePlanSystemScope>();
        var now = DateTime.UtcNow;

        var due = await db.NotificationDeliveries
            .Where(d => (d.Status == AlertDeliveryStatus.Pending || d.Status == AlertDeliveryStatus.Failed)
                        && d.AttemptCount < d.MaxAttempts
                        && (d.NextAttemptAtUtc == null || d.NextAttemptAtUtc <= now))
            .OrderBy(d => d.NextAttemptAtUtc)
            .Take(BatchLimit)
            .ToListAsync(ct);

        if (due.Count == 0) return;

        foreach (var delivery in due)
        {
            if (ct.IsCancellationRequested) break;

            try
            {
                if (delivery.OrganizationId is int organizationId)
                {
                    using var _ = systemScope.Enter(organizationId);
                    await ProcessDeliveryAsync(sp, db, delivery, ct);
                }
                else
                {
                    await ProcessDeliveryAsync(sp, db, delivery, ct);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Unexpected error processing notification delivery {DeliveryId}.", delivery.Id);
            }
        }

        _logger.LogInformation("Notification outbox processed {Count} deliver(y/ies).", due.Count);
    }

    private async Task ProcessDeliveryAsync(
        IServiceProvider sp, ApplicationDbContext db, NotificationDelivery delivery, CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        // گیت کلیدهای کلی اعلان بیمار: اگر تنظیمات این بیمار ارسال روی این کانال را
        // غیرفعال کرده باشد، تحویل نادیده گرفته می‌شود. پیام‌های خانواده که به‌صورت
        // دستی توسط ادمین ارسال می‌شوند از این گیت مستثنا هستند.
        var isFamilyMessage = delivery.ReferenceId is not null
            && delivery.ReferenceId.StartsWith("family:", StringComparison.Ordinal);
        if (!isFamilyMessage
            && !await PatientNotificationGate.IsAllowedAsync(
                db, delivery.CareRecipientId, PatientNotificationGate.Map(delivery.Channel), ct))
        {
            await SkipAsync(db, delivery, "ارسال برای این بیمار/کانال غیرفعال شده است.", now, ct);
            return;
        }

        var context = new NotificationSendContext
        {
            EventKey = delivery.EventKey,
            EventDisplayName = delivery.EventKey,
            RecipientUserId = delivery.RecipientUserId,
            RecipientName = delivery.RecipientName,
            PatientId = delivery.CareRecipientId,
            ReferenceId = delivery.ReferenceId,
            Severity = delivery.Severity,
            Link = delivery.Link
        };

        string? provider = null;
        string? providerMessageId = null;

        try
        {
            switch (delivery.Channel)
            {
                case NotificationDeliveryChannel.InApp:
                {
                    if (string.IsNullOrWhiteSpace(delivery.RecipientUserId))
                    {
                        await SkipAsync(db, delivery, "شناسهٔ کاربری گیرنده برای اعلان درون‌برنامه‌ای ثبت نشده است.", now, ct);
                        return;
                    }

                    var userNotifications = sp.GetRequiredService<IUserNotificationService>();
                    await userNotifications.CreateNotificationAsync(
                        delivery.RecipientUserId!,
                        string.IsNullOrWhiteSpace(delivery.Subject) ? "هشدار" : delivery.Subject!,
                        delivery.Message,
                        NotificationType.Alert,
                        referenceId: delivery.ReferenceId,
                        link: delivery.Link,
                        severity: delivery.Severity,
                        context: context);
                    provider = "InApp";
                    break;
                }
                case NotificationDeliveryChannel.Sms:
                {
                    var notificationService = sp.GetRequiredService<INotificationService>();
                    await notificationService.SendSmsAsync(delivery.Recipient, delivery.Message, context);
                    provider = "Sms";
                    break;
                }
                case NotificationDeliveryChannel.Email:
                {
                    var notificationService = sp.GetRequiredService<INotificationService>();
                    await notificationService.SendEmailAsync(
                        delivery.Recipient,
                        string.IsNullOrWhiteSpace(delivery.Subject) ? "هشدار" : delivery.Subject!,
                        delivery.Message,
                        context);
                    provider = "Email";
                    break;
                }
                case NotificationDeliveryChannel.Bale:
                {
                    var bale = sp.GetRequiredService<IBaleNotificationService>();
                    await bale.SendEventMessageAsync(new BaleNotificationMessage
                    {
                        EventKey = delivery.EventKey,
                        EventDisplayName = delivery.EventKey,
                        Message = delivery.Message,
                        ReferenceId = delivery.ReferenceId,
                        PatientId = delivery.CareRecipientId,
                        Link = delivery.Link
                    }, ct);
                    provider = "Bale";
                    break;
                }
                default:
                {
                    await SkipAsync(db, delivery, "کانال پشتیبانی‌نشده.", now, ct);
                    return;
                }
            }

            delivery.Status = AlertDeliveryStatus.Succeeded;
            delivery.SentAtUtc = now;
            delivery.DeliveredAtUtc = now;
            delivery.FailedAtUtc = null;
            delivery.NextAttemptAtUtc = null;
            delivery.Provider = provider;
            delivery.ProviderMessageId = providerMessageId;
            delivery.ErrorMessage = null;

            db.NotificationDeliveryAttempts.Add(new NotificationDeliveryAttempt
            {
                DeliveryId = delivery.Id,
                AttemptNumber = delivery.AttemptCount + 1,
                Status = AlertDeliveryStatus.Succeeded,
                Provider = provider,
                ProviderMessageId = providerMessageId,
                AttemptedAtUtc = now
            });

            await db.SaveChangesAsync(ct);
            await UpdateFamilyMessageAsync(db, delivery, true, null, now, ct);
        }
        catch (Exception ex)
        {
            var attempt = delivery.AttemptCount + 1;
            delivery.AttemptCount = attempt;
            delivery.Status = AlertDeliveryStatus.Failed;
            delivery.FailedAtUtc = now;
            delivery.ErrorMessage = Truncate(ex.Message, 2000);

            if (attempt >= delivery.MaxAttempts)
            {
                delivery.NextAttemptAtUtc = null;
            }
            else
            {
                delivery.NextAttemptAtUtc = now.Add(RetryBackoff * attempt);
            }

            db.NotificationDeliveryAttempts.Add(new NotificationDeliveryAttempt
            {
                DeliveryId = delivery.Id,
                AttemptNumber = attempt,
                Status = AlertDeliveryStatus.Failed,
                Provider = provider,
                ErrorMessage = delivery.ErrorMessage,
                AttemptedAtUtc = now
            });

            await db.SaveChangesAsync(ct);
            await UpdateFamilyMessageAsync(db, delivery, false, delivery.ErrorMessage, now, ct);

            _logger.LogWarning(ex, "Notification delivery {DeliveryId} attempt {Attempt} failed.",
                delivery.Id, attempt);
        }
    }

    private static async Task SkipAsync(
        ApplicationDbContext db, NotificationDelivery delivery, string reason, DateTime now, CancellationToken ct)
    {
        delivery.Status = AlertDeliveryStatus.Skipped;
        delivery.ErrorMessage = Truncate(reason, 2000);
        delivery.NextAttemptAtUtc = null;

        db.NotificationDeliveryAttempts.Add(new NotificationDeliveryAttempt
        {
            DeliveryId = delivery.Id,
            AttemptNumber = delivery.AttemptCount + 1,
            Status = AlertDeliveryStatus.Skipped,
            ErrorMessage = delivery.ErrorMessage,
            AttemptedAtUtc = now
        });

        await db.SaveChangesAsync(ct);
    }

    private static async Task UpdateFamilyMessageAsync(
        ApplicationDbContext db, NotificationDelivery delivery, bool success, string? error, DateTime now,
        CancellationToken ct)
    {
        if (delivery.ReferenceId is null || !delivery.ReferenceId.StartsWith("family:", StringComparison.Ordinal))
        {
            return;
        }

        var parts = delivery.IdempotencyKey.Split(':');
        if (parts.Length < 3 || !long.TryParse(parts[1], out var messageId) || !long.TryParse(parts[2], out var recipientId))
        {
            return;
        }

        var recipient = await db.PatientFamilyMessageRecipients
            .FirstOrDefaultAsync(r => r.Id == recipientId, ct);

        if (recipient is not null)
        {
            recipient.Status = success ? AlertDeliveryStatus.Succeeded : AlertDeliveryStatus.Failed;
            recipient.ErrorMessage = success ? null : Truncate(error, 2000);
            if (success) recipient.SentAtUtc = now;
        }

        var message = await db.PatientFamilyMessages
            .Include(m => m.Recipients)
            .FirstOrDefaultAsync(m => m.Id == messageId, ct);

        if (message is null) return;

        var statuses = message.Recipients.Select(r => r.Status).ToList();
        if (statuses.All(s => s == AlertDeliveryStatus.Succeeded || s == AlertDeliveryStatus.Skipped))
        {
            message.Status = AlertDeliveryStatus.Succeeded;
            message.SentAtUtc ??= now;
            message.ErrorMessage = null;
        }
        else if (statuses.Any(s => s == AlertDeliveryStatus.Pending))
        {
            message.Status = AlertDeliveryStatus.Pending;
        }
        else
        {
            message.Status = AlertDeliveryStatus.Failed;
            message.ErrorMessage = Truncate(
                message.Recipients.FirstOrDefault(r => r.Status == AlertDeliveryStatus.Failed)?.ErrorMessage, 2000);
        }

        await db.SaveChangesAsync(ct);
    }

    private static string? Truncate(string? value, int max) =>
        string.IsNullOrEmpty(value) ? value : (value.Length <= max ? value : value[..max]);
}
