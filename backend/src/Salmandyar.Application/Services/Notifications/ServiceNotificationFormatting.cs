using System.Globalization;
using System.Text.RegularExpressions;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Domain.Entities;

namespace Salmandyar.Application.Services.Notifications;

/// <summary>
/// Shared helpers for rendering and formatting service notifications.
/// Used by the dispatcher (immediate delivery) and the background scheduler
/// (scheduled delivery) so that template behaviour stays identical everywhere.
/// </summary>
public static class ServiceNotificationFormatting
{
    private static readonly Regex LeftoverPlaceholder =
        new(@"\{[A-Za-z0-9_]+\}", RegexOptions.Compiled);

    public static TimeZoneInfo IranTimeZone()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById("Iran Standard Time"); }
        catch
        {
            try { return TimeZoneInfo.FindSystemTimeZoneById("Asia/Tehran"); }
            catch { return TimeZoneInfo.Utc; }
        }
    }

    public static DateTime ToIran(DateTime utc) =>
        TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), IranTimeZone());

    /// <summary>Formats a UTC instant as a Jalali (Persian) date + time string.</summary>
    public static string FormatJalaliDateTime(DateTime? utc)
    {
        if (!utc.HasValue) return string.Empty;
        try
        {
            var local = ToIran(utc.Value);
            var pc = new PersianCalendar();
            return $"{pc.GetYear(local):0000}/{pc.GetMonth(local):00}/{pc.GetDayOfMonth(local):00} " +
                   $"{local.Hour:00}:{local.Minute:00}";
        }
        catch
        {
            return utc.Value.ToString("yyyy/MM/dd HH:mm", CultureInfo.InvariantCulture);
        }
    }

    public static string FormatJalaliDate(DateTime? utc)
    {
        if (!utc.HasValue) return string.Empty;
        try
        {
            var local = ToIran(utc.Value);
            var pc = new PersianCalendar();
            return $"{pc.GetYear(local):0000}/{pc.GetMonth(local):00}/{pc.GetDayOfMonth(local):00}";
        }
        catch
        {
            return utc.Value.ToString("yyyy/MM/dd", CultureInfo.InvariantCulture);
        }
    }

    /// <summary>
    /// Replaces <c>{Placeholder}</c> tokens with their values. Unknown tokens are
    /// removed so no raw placeholder ever reaches a recipient.
    /// </summary>
    public static string Render(string? template, IReadOnlyDictionary<string, string> values, string fallback = "")
    {
        if (string.IsNullOrWhiteSpace(template)) return fallback;

        var output = template;
        foreach (var item in values)
        {
            output = output.Replace($"{{{item.Key}}}", item.Value ?? string.Empty, StringComparison.OrdinalIgnoreCase);
        }

        output = LeftoverPlaceholder.Replace(output, string.Empty);

        // Collapse duplicated spaces/newlines caused by empty placeholders.
        output = Regex.Replace(output, @"[ \t]{2,}", " ");
        output = Regex.Replace(output, @"(\r?\n){3,}", "\n\n");
        return output.Trim();
    }

    public static Dictionary<string, string> BuildTemplateValues(
        string? patientName,
        string? serviceTitle,
        DateTime? scheduledAtUtc,
        string? note,
        string? customTitle = null,
        string? customMessage = null)
    {
        var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["PatientName"] = patientName ?? string.Empty,
            ["ServiceTitle"] = serviceTitle ?? string.Empty,
            ["ScheduledTime"] = FormatJalaliDateTime(scheduledAtUtc),
            ["Date"] = FormatJalaliDate(scheduledAtUtc),
            ["Time"] = scheduledAtUtc.HasValue ? ToIran(scheduledAtUtc.Value).ToString("HH:mm") : string.Empty,
            ["Note"] = string.IsNullOrWhiteSpace(note) ? string.Empty : note.Trim(),
            ["Title"] = customTitle ?? string.Empty,
            ["Message"] = customMessage ?? string.Empty
        };
        return values;
    }

    /// <summary>
    /// Resolves the final title/subject/body for a channel, honouring partial custom
    /// content: a supplied title/message always wins, otherwise the configured
    /// template for the event is used.
    /// </summary>
    public static (string? Title, string? Subject, string Body, bool IsConfigured) ResolveContent(
        NotificationEventConfigurationDto? config,
        ServiceNotificationChannel channel,
        string? customTitle,
        string? customMessage,
        string? customEmailSubject,
        IReadOnlyDictionary<string, string> values)
    {
        var hasCustomTitle = !string.IsNullOrWhiteSpace(customTitle);
        var hasCustomMessage = !string.IsNullOrWhiteSpace(customMessage);

        string? title = null;
        string? subject = null;
        var body = string.Empty;
        var isConfigured = false;

        switch (channel)
        {
            case ServiceNotificationChannel.Sms:
                body = hasCustomMessage
                    ? customMessage!.Trim()
                    : Render(config?.SmsTemplate, values);
                isConfigured = hasCustomMessage || !string.IsNullOrWhiteSpace(config?.SmsTemplate);
                break;

            case ServiceNotificationChannel.Email:
                subject = !string.IsNullOrWhiteSpace(customEmailSubject)
                    ? customEmailSubject!.Trim()
                    : hasCustomTitle
                        ? customTitle!.Trim()
                        : Render(config?.EmailSubjectTemplate, values);
                body = hasCustomMessage
                    ? customMessage!.Trim()
                    : Render(config?.EmailBodyTemplate, values);
                isConfigured = hasCustomMessage || !string.IsNullOrWhiteSpace(config?.EmailBodyTemplate);
                break;

            case ServiceNotificationChannel.InApp:
            case ServiceNotificationChannel.Push:
            default:
                title = hasCustomTitle
                    ? customTitle!.Trim()
                    : Render(config?.InAppTitleTemplate, values, "اعلان خدمت");
                body = hasCustomMessage
                    ? customMessage!.Trim()
                    : Render(config?.InAppBodyTemplate, values);
                isConfigured = hasCustomMessage || !string.IsNullOrWhiteSpace(config?.InAppBodyTemplate);
                break;
        }

        if (string.IsNullOrWhiteSpace(title) &&
            (channel == ServiceNotificationChannel.InApp || channel == ServiceNotificationChannel.Push))
        {
            title = "اعلان خدمت";
        }

        return (title, subject, body, isConfigured);
    }

    /// <summary>Persian display label for a system role key.</summary>
    public static string GetRoleLabel(string? role)
    {
        if (string.IsNullOrWhiteSpace(role)) return string.Empty;
        return role.Trim() switch
        {
            "SuperAdmin" => "مدیر ارشد",
            "Admin" => "مدیر",
            "Manager" => "سرپرست",
            "Supervisor" => "سوپروایزر",
            "Nurse" => "پرستار",
            "AssistantNurse" => "کمک پرستار",
            "Physiotherapist" => "فیزیوتراپیست",
            "ElderlyCareAssistant" => "سالمندیار",
            "Elderly" => "سالمند",
            "Patient" => "بیمار",
            "PatientFamily" => "خانواده بیمار",
            _ => role
        };
    }
}
