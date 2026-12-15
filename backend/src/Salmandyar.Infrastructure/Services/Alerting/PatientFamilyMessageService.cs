using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Application.Services.Users;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>
/// پیام‌های اختصاصی تیم درمان به خانوادهٔ بیمار. ارسال هرگز از سرویس مرکزی اعلان عبور نمی‌کند
/// به‌صورت مستقیم؛ بلکه از طریق صف Outbox (کلید یکتای ضدتکرار) و در ادامه از طریق همان سرویس
/// مرکزی اعلان ارسال می‌شود. گیرندگان با رضایت Denied/Revoked هرگز پیامی دریافت نمی‌کنند.
/// </summary>
public class PatientFamilyMessageService : IPatientFamilyMessageService
{
    private readonly ApplicationDbContext _db;
    private readonly ITenantContext _tenant;
    private readonly AlertNotificationQueue _queue;
    private readonly IAuditLogService _audit;

    public PatientFamilyMessageService(
        ApplicationDbContext db,
        ITenantContext tenant,
        AlertNotificationQueue queue,
        IAuditLogService audit)
    {
        _db = db;
        _tenant = tenant;
        _queue = queue;
        _audit = audit;
    }

    public async Task<List<PatientFamilyMessageDto>> GetHistoryAsync(
        int patientId, int take, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var messages = await _db.PatientFamilyMessages.AsNoTracking()
            .Where(m => m.CareRecipientId == patientId)
            .OrderByDescending(m => m.CreatedAtUtc)
            .Take(Math.Clamp(take, 1, 200))
            .Include(m => m.Recipients)
            .ToListAsync(ct);

        return messages.Select(ToDto).ToList();
    }

    public async Task<PatientFamilyMessageDto> SendAsync(
        int patientId, SendFamilyMessageRequest request, string senderUserId, string senderName,
        CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var profile = await _db.PatientNotificationProfiles
            .FirstOrDefaultAsync(p => p.CareRecipientId == patientId, ct)
            ?? throw new InvalidOperationException("پروفایل اعلان بیمار یافت نشد.");

        var allRecipients = await _db.PatientAlertRecipients
            .Where(r => r.ProfileId == profile.Id && r.IsActive)
            .ToListAsync(ct);

        var selectedIds = request.RecipientIds.Select(x => (int)x).ToHashSet();
        var candidates = selectedIds.Count > 0
            ? allRecipients.Where(r => selectedIds.Contains(r.Id)).ToList()
            : allRecipients;

        if (candidates.Count == 0)
        {
            throw new InvalidOperationException("هیچ گیرندهٔ معتبری برای ارسال انتخاب نشده است.");
        }

        // گیرندگان با رضایت رد‌شده/لغو‌شده هرگز پیامی دریافت نمی‌کنند.
        var eligible = candidates.Where(r => AlertingHelpers.ConsentAllows(r.ConsentStatus)).ToList();
        if (eligible.Count == 0)
        {
            throw new InvalidOperationException(
                "برای گیرندگان انتخاب‌شده رضایت معتبری ثبت نشده است؛ ارسال پیام مجاز نیست.");
        }

        string? title = request.Subject;
        string body = request.Body ?? string.Empty;

        if (request.MessageTemplateId is int templateId)
        {
            var template = await _db.NotificationMessageTemplates.AsNoTracking()
                .FirstOrDefaultAsync(t => t.Id == templateId, ct);
            if (template is not null)
            {
                if (string.IsNullOrWhiteSpace(body)) body = template.Body;
                if (string.IsNullOrWhiteSpace(title)) title = template.Title;
            }
        }

        if (string.IsNullOrWhiteSpace(body))
        {
            throw new InvalidOperationException("متن پیام الزامی است.");
        }

        var message = new PatientFamilyMessage
        {
            CareRecipientId = patientId,
            OrganizationId = _tenant.OrganizationId,
            SenderUserId = senderUserId,
            SenderName = senderName,
            Channel = request.Channel,
            Subject = title,
            Body = body,
            MessageTemplateId = request.MessageTemplateId,
            Status = AlertDeliveryStatus.Pending,
            CreatedAtUtc = DateTime.UtcNow
        };

        foreach (var recipient in eligible)
        {
            message.Recipients.Add(new PatientFamilyMessageRecipient
            {
                UserId = recipient.UserId,
                DisplayName = recipient.DisplayName,
                PhoneNumber = recipient.PhoneNumber,
                Email = recipient.Email,
                Status = AlertDeliveryStatus.Pending
            });
        }

        _db.PatientFamilyMessages.Add(message);
        await _db.SaveChangesAsync(ct);

        foreach (var recipient in message.Recipients)
        {
            var address = AddressFor(request.Channel, recipient);
            if (string.IsNullOrWhiteSpace(address))
            {
                recipient.Status = AlertDeliveryStatus.Skipped;
                recipient.ErrorMessage = "اطلاعات تماس برای این کانال ثبت نشده است.";
                continue;
            }

            _queue.Enqueue(
                null,
                patientId,
                _tenant.OrganizationId,
                "family_message",
                request.Channel,
                address!,
                recipient.DisplayName,
                recipient.UserId,
                title,
                body,
                null,
                $"/dashboard/patients/{patientId}?tab=alerts",
                $"family:{message.Id}",
                $"family:{message.Id}:{recipient.Id}:{(int)request.Channel}");
        }

        await _db.SaveChangesAsync(ct);
        await _audit.LogAsync(senderUserId, "Create", "PatientFamilyMessage", message.Id.ToString(),
            $"PatientId={patientId}", null);

        return ToDto(message);
    }

    private async Task EnsureVisibleAsync(int patientId, CancellationToken ct)
    {
        var visible = await _db.VisibleCareRecipientIds(_tenant).AnyAsync(id => id == patientId, ct);
        if (!visible)
        {
            throw new UnauthorizedAccessException("دسترسی به این بیمار مجاز نیست.");
        }
    }

    private static string? AddressFor(NotificationDeliveryChannel channel, PatientFamilyMessageRecipient recipient) =>
        channel switch
        {
            NotificationDeliveryChannel.InApp => recipient.UserId,
            NotificationDeliveryChannel.Sms => recipient.PhoneNumber,
            NotificationDeliveryChannel.Email => recipient.Email,
            NotificationDeliveryChannel.Bale => recipient.PhoneNumber ?? recipient.UserId,
            _ => null
        };

    private static PatientFamilyMessageDto ToDto(PatientFamilyMessage m) => new()
    {
        Id = m.Id,
        CareRecipientId = m.CareRecipientId,
        SenderUserId = m.SenderUserId,
        SenderName = m.SenderName,
        Channel = m.Channel,
        Subject = m.Subject,
        Body = m.Body,
        Status = m.Status,
        ScheduledAtUtc = m.ScheduledAtUtc,
        SentAtUtc = m.SentAtUtc,
        ErrorMessage = m.ErrorMessage,
        CreatedAtUtc = m.CreatedAtUtc,
        Recipients = m.Recipients.Select(r => new PatientFamilyMessageRecipientDto
        {
            Id = r.Id,
            UserId = r.UserId,
            DisplayName = r.DisplayName,
            PhoneNumber = r.PhoneNumber,
            Email = r.Email,
            Status = r.Status,
            SentAtUtc = r.SentAtUtc,
            ProviderMessageId = r.ProviderMessageId,
            ErrorMessage = r.ErrorMessage
        }).ToList()
    };
}
