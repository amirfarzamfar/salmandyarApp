using Salmandyar.Application.DTOs.Medications;

namespace Salmandyar.Application.Services.Medications;

/// <summary>
/// Creates and delivers the advanced medication notifications configured in the
/// medication wizard (multi-channel, multi-recipient, immediate/relative/absolute).
/// Kept separate from the service-notification dispatcher so the two features
/// never influence each other.
/// </summary>
public interface IMedicationNotificationDispatcher
{
    /// <summary>
    /// Persists the configured notifications as delivery records and immediately
    /// delivers the ones scheduled for "now". Future notifications stay Scheduled
    /// until picked up by the background processor.
    /// </summary>
    Task DispatchAsync(
        int medicationId,
        IEnumerable<MedicationNotificationDto> notifications,
        string? currentUserId = null,
        CancellationToken cancellationToken = default);

    /// <summary>Delivers every scheduled medication notification whose time has come.</summary>
    Task<int> ProcessDueScheduledNotificationsAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Delivers the cards configured for an event-driven purpose (low stock /
    /// missed dose). These purposes have no clock — they fire from the inventory
    /// threshold and the grace period respectively — so they are never delivered
    /// by <see cref="DispatchAsync"/>.
    /// </summary>
    /// <param name="idempotencyScope">
    /// Optional scope that guarantees the same event is delivered only once
    /// (e.g. the dose id). When null, no idempotency key is applied.
    /// </param>
    Task<int> DeliverEventCardsAsync(
        int medicationId,
        string eventKey,
        DateTime? eventReferenceUtc = null,
        string? idempotencyScope = null,
        CancellationToken cancellationToken = default);
}
