using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>کانال منطقی ارسال مستقل از اینام‌های مختلف کانال در ماژول‌های گوناگون.</summary>
internal enum PatientNotificationChannelKind
{
    InApp,
    Sms,
    Email,
    Other
}

/// <summary>
/// گیت مرکزی «کلیدهای کلی اعلان بیمار». بر پایهٔ <see cref="PatientNotificationProfile"/>
/// تصمیم می‌گیرد آیا ارسال روی یک کانال برای یک بیمار مجاز است یا نه: هم کلید اصلی
/// (<c>IsEnabled</c>) و هم کلید همان کانال (<c>InAppEnabled</c>/<c>SmsEnabled</c>/<c>EmailEnabled</c>).
/// اگر برای بیمار پروفایلی ثبت نشده باشد، ارسال مجاز است (رفتار پیش‌فرض «روشن»).
/// </summary>
internal static class PatientNotificationGate
{
    /// <summary>آیا ارسال روی کانال مشخص برای بیمار مجاز است؟</summary>
    public static async Task<bool> IsAllowedAsync(
        ApplicationDbContext db,
        int? careRecipientId,
        PatientNotificationChannelKind channel,
        CancellationToken ct)
    {
        if (careRecipientId is not int id || id <= 0) return true;

        var profile = await db.PatientNotificationProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CareRecipientId == id, ct);

        return profile is null || IsAllowed(profile, channel);
    }

    /// <summary>ارزیابی گیت روی یک پروفایل بارگذاری‌شده.</summary>
    public static bool IsAllowed(PatientNotificationProfile profile, PatientNotificationChannelKind channel)
    {
        if (!profile.IsEnabled) return false;

        return channel switch
        {
            PatientNotificationChannelKind.InApp => profile.InAppEnabled,
            PatientNotificationChannelKind.Sms => profile.SmsEnabled,
            PatientNotificationChannelKind.Email => profile.EmailEnabled,
            _ => true
        };
    }

    public static PatientNotificationChannelKind Map(NotificationDeliveryChannel channel) => channel switch
    {
        NotificationDeliveryChannel.InApp => PatientNotificationChannelKind.InApp,
        NotificationDeliveryChannel.Sms => PatientNotificationChannelKind.Sms,
        NotificationDeliveryChannel.Email => PatientNotificationChannelKind.Email,
        _ => PatientNotificationChannelKind.Other
    };

    public static PatientNotificationChannelKind Map(ServiceNotificationChannel channel) => channel switch
    {
        ServiceNotificationChannel.InApp or ServiceNotificationChannel.Push => PatientNotificationChannelKind.InApp,
        ServiceNotificationChannel.Sms => PatientNotificationChannelKind.Sms,
        ServiceNotificationChannel.Email => PatientNotificationChannelKind.Email,
        _ => PatientNotificationChannelKind.Other
    };
}
