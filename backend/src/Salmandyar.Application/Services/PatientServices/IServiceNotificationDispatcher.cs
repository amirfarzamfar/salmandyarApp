using Salmandyar.Application.DTOs.PatientServices;

namespace Salmandyar.Application.Services.PatientServices;

/// <summary>
/// Handles creation and delivery of custom multi-recipient service notifications
/// (SMS / In-App / Email). Used by both the patient-details services tab and the
/// patient-services management page to keep notification behaviour unified.
/// </summary>
public interface IServiceNotificationDispatcher
{
    /// <summary>
    /// Processes a list of custom notifications for a care service. For each
    /// notification and each recipient, a <see cref="Domain.Entities.ServiceNotificationRecord"/>
    /// is created and the message is delivered through the selected channel.
    /// </summary>
    Task DispatchCustomNotificationsAsync(
        int careServiceId,
        IEnumerable<CustomServiceNotificationDto> notifications,
        string? currentUserId = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Delivers all scheduled notifications whose send time has arrived. Invoked by
    /// the existing background reminder service so scheduled delivery works even when
    /// no user has the application open. Returns the number of records processed.
    /// </summary>
    Task<int> ProcessDueScheduledNotificationsAsync(CancellationToken cancellationToken = default);
}
