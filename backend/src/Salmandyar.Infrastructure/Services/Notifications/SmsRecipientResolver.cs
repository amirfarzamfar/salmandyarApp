using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Notifications;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Notifications;

/// <summary>
/// تجمیع گیرندگان یک رویداد از سه مسیر (نقش‌های سیستمی، کاربران مشخص و مخاطبان دستی)،
/// سپس نرمال‌سازی و اعتبارسنجی شماره موبایل و حذف تکراری‌ها بر اساس شماره.
/// این منطق مشترک بین سرویس تنظیمات (برای پیش‌نمایش) و دیسپچر (برای ارسال واقعی) است
/// تا رفتار ارسال در همه‌جا یکسان بماند.
/// </summary>
internal static class SmsRecipientResolver
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static async Task<List<SmsResolvedRecipientDto>> ResolveAsync(
        ApplicationDbContext context,
        SmsNotificationRule entity)
    {
        var recipientRoles = Deserialize<List<string>>(entity.RecipientRolesJson);
        var recipientUserIds = Deserialize<List<string>>(entity.RecipientUserIdsJson);
        var manualRecipients = Deserialize<List<ManualSmsRecipientDto>>(entity.ManualRecipientsJson);

        var collected = new List<SmsResolvedRecipientDto>();

        // ۱) کاربران بر اساس نقش سیستمی
        if (recipientRoles.Count > 0)
        {
            var roleSet = new HashSet<string>(recipientRoles, StringComparer.OrdinalIgnoreCase);
            var roleUsers = await context.Users
                .AsNoTracking()
                .Join(context.UserRoles, u => u.Id, ur => ur.UserId, (u, ur) => new { User = u, ur.RoleId })
                .Join(context.Roles, x => x.RoleId, r => r.Id, (x, r) => new { x.User, RoleName = r.Name! })
                .Where(x => roleSet.Contains(x.RoleName))
                .Select(x => new { x.User.Id, x.User.FirstName, x.User.LastName, x.User.PhoneNumber })
                .Distinct()
                .ToListAsync();

            collected.AddRange(roleUsers.Select(u => new SmsResolvedRecipientDto
            {
                UserId = u.Id,
                DisplayName = $"{u.FirstName} {u.LastName}".Trim(),
                Mobile = u.PhoneNumber ?? string.Empty,
                Source = "role"
            }));
        }

        // ۲) کاربران مشخص انتخاب‌شده
        if (recipientUserIds.Count > 0)
        {
            var chosenUsers = await context.Users
                .AsNoTracking()
                .Where(u => recipientUserIds.Contains(u.Id))
                .Select(u => new { u.Id, u.FirstName, u.LastName, u.PhoneNumber })
                .ToListAsync();

            collected.AddRange(chosenUsers.Select(u => new SmsResolvedRecipientDto
            {
                UserId = u.Id,
                DisplayName = $"{u.FirstName} {u.LastName}".Trim(),
                Mobile = u.PhoneNumber ?? string.Empty,
                Source = "user"
            }));
        }

        // ۳) مخاطبان دستی خارج از سیستم
        collected.AddRange(manualRecipients.Select(m => new SmsResolvedRecipientDto
        {
            DisplayName = m.FullName,
            Mobile = m.Mobile,
            Source = "manual"
        }));

        return Dedupe(collected);
    }

    /// <summary>نرمال‌سازی شماره‌ها و حذف تکراری بر اساس شماره نهایی.</summary>
    public static List<SmsResolvedRecipientDto> Dedupe(IEnumerable<SmsResolvedRecipientDto> collected)
    {
        var deduped = new Dictionary<string, SmsResolvedRecipientDto>(StringComparer.OrdinalIgnoreCase);
        foreach (var recipient in collected)
        {
            var normalized = SmsPhoneNumber.Normalize(recipient.Mobile);
            recipient.Mobile = normalized;
            recipient.IsValid = !string.IsNullOrWhiteSpace(normalized);

            if (!recipient.IsValid)
            {
                // شماره نامعتبر را برای نمایش در پیش‌نمایش نگه می‌داریم (بدون ارسال).
                deduped[$"{recipient.Source}:{Guid.NewGuid()}"] = recipient;
                continue;
            }

            if (deduped.TryGetValue(normalized, out var existing))
            {
                // غنی‌سازی نام/شناسه کاربر از منابع دیگر.
                if (string.IsNullOrWhiteSpace(existing.DisplayName) && !string.IsNullOrWhiteSpace(recipient.DisplayName))
                {
                    existing.DisplayName = recipient.DisplayName;
                }
                if (existing.UserId == null && recipient.UserId != null)
                {
                    existing.UserId = recipient.UserId;
                }
                continue;
            }

            deduped[normalized] = recipient;
        }

        return deduped.Values
            .OrderByDescending(r => r.IsValid)
            .ThenBy(r => r.DisplayName)
            .ToList();
    }

    public static T Deserialize<T>(string? json) where T : new()
    {
        if (string.IsNullOrWhiteSpace(json)) return new T();
        try
        {
            return JsonSerializer.Deserialize<T>(json, JsonOptions) ?? new T();
        }
        catch
        {
            return new T();
        }
    }
}
