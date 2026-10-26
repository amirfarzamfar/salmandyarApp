using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Domain.Entities;

namespace Salmandyar.Application.DTOs.Medications;

/// <summary>
/// A custom medication notification (SMS / In-App / Email) with one or more
/// recipients and optional advanced scheduling. Intentionally mirrors
/// <see cref="CustomServiceNotificationDto"/> so both features behave identically
/// while remaining fully isolated from each other.
/// </summary>
public class MedicationNotificationDto
{
    /// <summary>
    /// Single channel kept for backward compatibility. When <see cref="Channels"/>
    /// contains at least one value, it takes precedence and this value is ignored.
    /// </summary>
    public ServiceNotificationChannel Channel { get; set; } = ServiceNotificationChannel.InApp;

    /// <summary>One or more channels this notification must be delivered through.</summary>
    public List<ServiceNotificationChannel>? Channels { get; set; }

    /// <summary>Optional custom title — falls back to the event template when empty.</summary>
    public string? Title { get; set; }

    public string? EmailSubject { get; set; }

    /// <summary>Optional custom message — falls back to the event template when empty.</summary>
    public string? Message { get; set; }

    public List<ServiceNotificationRecipientDto> Recipients { get; set; } = new();

    /// <summary>Absolute send time (UTC). Mutually exclusive with <see cref="ReminderOffsetMinutes"/>.</summary>
    public DateTime? ScheduledSendAt { get; set; }

    /// <summary>Notification event (rules) key used for template fallback.</summary>
    public string? EventKey { get; set; }

    /// <summary>Optional reference to a reusable saved notification template.</summary>
    public int? TemplateId { get; set; }

    /// <summary>Relative reminder offset (in minutes) before the medication start time.</summary>
    public int? ReminderOffsetMinutes { get; set; }

    /// <summary>Client-supplied key used to guarantee the notification is never delivered twice.</summary>
    public string? IdempotencyKey { get; set; }

    /// <summary>Optional free-text note injected into templates via <c>{Note}</c>.</summary>
    public string? Note { get; set; }
}

/// <summary>Preview request for a medication notification (rendered per channel).</summary>
public class MedicationNotificationPreviewRequestDto
{
    public string? EventKey { get; set; }
    public List<ServiceNotificationChannel> Channels { get; set; } = new();
    public string? CustomTitle { get; set; }
    public string? CustomMessage { get; set; }
    public string? EmailSubject { get; set; }
    public string? Note { get; set; }
    public int? CareRecipientId { get; set; }
    public int? MedicationId { get; set; }
}
