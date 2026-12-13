using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.DTOs.Notifications;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Notifications;

/// <summary>
/// سرویس مستقل و قابل استفاده مجدد برای ارسال اعلان‌های پیامکی رویدادها.
/// تنظیمات هر رویداد را از جدول SmsNotificationRules می‌خواند، گیرندگان را از نقش‌ها،
/// کاربران مشخص و مخاطبان دستی تجمیع و یکتا می‌کند و ارسال را از طریق سرویس پیامک
/// موجود پروژه (INotificationService) انجام می‌دهد. هیچ Provider یا سرویس پیامکی جدیدی
/// ساخته نمی‌شود و خطای ارسال هرگز به رویداد اصلی منتقل نمی‌شود.
/// </summary>
public class SmsNotificationDispatcher : ISmsNotificationDispatcher
{
    private readonly ApplicationDbContext _context;
    private readonly INotificationService _notificationService;
    private readonly IBaleNotificationService _baleNotificationService;
    private readonly ILogger<SmsNotificationDispatcher> _logger;

    public SmsNotificationDispatcher(
        ApplicationDbContext context,
        INotificationService notificationService,
        IBaleNotificationService baleNotificationService,
        ILogger<SmsNotificationDispatcher> logger)
    {
        _context = context;
        _notificationService = notificationService;
        _baleNotificationService = baleNotificationService;
        _logger = logger;
    }

    public async Task<int> DispatchAsync(SmsDispatchContext context, CancellationToken cancellationToken = default)
    {
        if (context == null || string.IsNullOrWhiteSpace(context.EventKey))
        {
            return 0;
        }

        try
        {
            var definition = SmsNotificationEventCatalog.Find(context.EventKey);
            if (definition == null)
            {
                return 0;
            }

            var rule = await _context.SmsNotificationRules
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.EventKey == definition.EventKey, cancellationToken);

            // رویداد تنظیم‌نشده یا بدون هیچ کانال فعال → هیچ ارسالی انجام نمی‌شود.
            // فعال بودن هر کدام از کانال‌ها (پیامک یا بله) به‌تنهایی کافی است.
            if (rule == null || (!rule.IsEnabled && !rule.SendToBale))
            {
                return 0;
            }

            // فیلتر نقش محرک (فقط رویدادهایی که از آن پشتیبانی می‌کنند).
            if (definition.SupportsTriggerRoles)
            {
                var triggerRoles = SmsRecipientResolver.Deserialize<List<string>>(rule.TriggerRolesJson);
                if (triggerRoles.Count > 0 &&
                    !string.IsNullOrWhiteSpace(context.TriggerRole) &&
                    !triggerRoles.Contains(context.TriggerRole, StringComparer.OrdinalIgnoreCase))
                {
                    return 0;
                }
            }

            var message = ServiceNotificationFormatting.Render(rule.SmsTemplate, context.TemplateValues, string.Empty);
            if (string.IsNullOrWhiteSpace(message))
            {
                return 0;
            }

            var totalSent = 0;

            // ۱) ارسال پیامک به گیرندگان (در صورت وجود گیرنده معتبر).
            var recipients = await SmsRecipientResolver.ResolveAsync(_context, rule);
            var validTargets = recipients.Where(r => r.IsValid).ToList();
            if (validTargets.Count > 0)
            {
                // کنترل تعداد برای جلوگیری از ارسال انبوه ناخواسته.
                var maxRecipients = Math.Clamp(rule.MaxRecipients <= 0 ? 50 : rule.MaxRecipients, 1, 200);
                if (validTargets.Count > maxRecipients)
                {
                    _logger.LogWarning(
                        "SMS dispatch for {EventKey} limited to {Max} recipients (had {Total}).",
                        definition.EventKey, maxRecipients, validTargets.Count);
                    validTargets = validTargets.Take(maxRecipients).ToList();
                }

                var alreadySent = await GetAlreadySentRecipientsAsync(definition.EventKey, context.ReferenceId, cancellationToken);

                foreach (var recipient in validTargets)
                {
                    if (alreadySent.Contains(recipient.Mobile))
                    {
                        continue;
                    }

                    try
                    {
                        await _notificationService.SendSmsAsync(
                            recipient.Mobile,
                            message,
                            new NotificationSendContext
                            {
                                EventKey = definition.EventKey,
                                EventDisplayName = definition.DisplayName,
                                ReferenceId = context.ReferenceId,
                                RecipientUserId = recipient.UserId,
                                RecipientName = string.IsNullOrWhiteSpace(recipient.DisplayName) ? null : recipient.DisplayName
                            });

                        totalSent++;
                    }
                    catch (Exception ex)
                    {
                        // خطای یک گیرنده نباید بقیه یا رویداد اصلی را متوقف کند.
                        _logger.LogError(ex, "SMS dispatch failed for {Mobile} on {EventKey}.", recipient.Mobile, definition.EventKey);
                    }
                }
            }

            // ۲) ارسال به گروه‌ها و کانال‌های بله (در صورت فعال بودن برای این رویداد).
            // این ارسال مستقل از گیرندگان پیامک است؛ پس رویداد می‌تواند فقط به بله برود.
            if (rule.SendToBale)
            {
                try
                {
                    totalSent += await _baleNotificationService.SendEventMessageAsync(
                        new BaleNotificationMessage
                        {
                            EventKey = definition.EventKey,
                            EventDisplayName = definition.DisplayName,
                            Message = message,
                            ReferenceId = context.ReferenceId
                        },
                        cancellationToken);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Bale dispatch failed for {EventKey}.", definition.EventKey);
                }
            }

            return totalSent;
        }
        catch (Exception ex)
        {
            // هیچ خطایی از ماژول اعلان پیامکی نباید به رویداد اصلی (ثبت درخواست/ثبت‌نام) منتقل شود.
            _logger.LogError(ex, "SMS dispatch aborted for {EventKey}.", context.EventKey);
            return 0;
        }
    }

    /// <summary>
    /// شماره‌هایی که قبلاً برای همین رویداد و همین شناسه مرجع، پیامک موفق یا در انتظار داشته‌اند.
    /// برای جلوگیری از ارسال چندباره هنگام اجرای مجدد رویداد.
    /// </summary>
    private async Task<HashSet<string>> GetAlreadySentRecipientsAsync(
        string eventKey,
        string? referenceId,
        CancellationToken cancellationToken)
    {
        var result = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        if (string.IsNullOrWhiteSpace(referenceId))
        {
            return result;
        }

        var existing = await _context.NotificationDeliveryLogs
            .AsNoTracking()
            .Where(x => x.Channel == NotificationDeliveryChannel.Sms &&
                        x.EventKey == eventKey &&
                        x.ReferenceId == referenceId &&
                        (x.Status == NotificationDeliveryStatus.Succeeded ||
                         x.Status == NotificationDeliveryStatus.Pending))
            .Select(x => x.Recipient)
            .ToListAsync(cancellationToken);

        foreach (var mobile in existing)
        {
            var normalized = SmsPhoneNumber.Normalize(mobile);
            result.Add(string.IsNullOrWhiteSpace(normalized) ? mobile : normalized);
        }

        return result;
    }
}
