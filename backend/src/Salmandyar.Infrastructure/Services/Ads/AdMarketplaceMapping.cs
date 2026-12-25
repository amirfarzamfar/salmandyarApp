using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// توابع کمکی مشترک ماژول گفت‌وگوی آگهی (نقشه‌برداری و تولید کد).
/// مستقل از <c>AdContactRequest</c> است.
/// </summary>
internal static class AdMarketplaceMapping
{
    /// <summary>کد رهگیری نمایشی و یکتا برای درخواست.</summary>
    public static string BuildCode() => "AM-" + Guid.NewGuid().ToString("N")[..10].ToUpperInvariant();

    public static string BuildDisplayName(User? user)
    {
        if (user == null)
        {
            return string.Empty;
        }

        var fullName = $"{user.FirstName} {user.LastName}".Trim();
        return string.IsNullOrWhiteSpace(fullName) ? user.UserName ?? string.Empty : fullName;
    }

    public static string BuildDisplayName(string? firstName, string? lastName, string? userName)
    {
        var fullName = $"{firstName} {lastName}".Trim();
        return string.IsNullOrWhiteSpace(fullName) ? userName ?? string.Empty : fullName;
    }

    public static string Truncate(string? text, int max = 120)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return string.Empty;
        }

        var trimmed = text.Trim();
        return trimmed.Length <= max ? trimmed : trimmed[..max] + "…";
    }

    public static string GetRequestStatusTitle(AdServiceRequestStatus status) => status switch
    {
        AdServiceRequestStatus.Submitted => "ثبت‌شده",
        AdServiceRequestStatus.Viewed => "مشاهده‌شده",
        AdServiceRequestStatus.Negotiating => "در حال مذاکره",
        AdServiceRequestStatus.Accepted => "پذیرفته‌شده",
        AdServiceRequestStatus.Rejected => "رد‌شده",
        AdServiceRequestStatus.Cancelled => "لغو‌شده",
        AdServiceRequestStatus.Completed => "تکمیل‌شده",
        _ => "به‌روزرسانی وضعیت"
    };

    public static AdMarketplaceMessageAttachmentDto MapAttachment(AdMarketplaceMessageAttachment a) => new()
    {
        Id = a.Id,
        OriginalFileName = a.OriginalFileName,
        ContentType = a.ContentType,
        FileUrl = a.FileUrl,
        FileSizeBytes = a.FileSizeBytes
    };

    public static AdMarketplaceMessageDto MapMessage(
        AdMarketplaceMessage m,
        string? currentUserId,
        string? senderRoleLabel,
        bool canReply) => new()
    {
        Id = m.Id,
        ConversationId = m.ConversationId,
        SenderUserId = m.SenderUserId,
        SenderName = m.SenderUserId == null ? "سیستم" : BuildDisplayName(m.SenderUser),
        SenderRoleLabel = m.SenderUserId == null ? "سیستم" : (senderRoleLabel ?? "کاربر"),
        MessageType = m.MessageType,
        IsSystem = m.MessageType == AdMarketplaceMessageType.System || m.SenderUserId == null,
        Body = m.Body,
        SentAt = m.SentAt,
        CanReply = canReply,
        Attachments = m.Attachments.Select(MapAttachment).ToList()
    };
}
