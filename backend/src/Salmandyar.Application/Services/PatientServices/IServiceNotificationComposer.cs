using Salmandyar.Application.DTOs.PatientServices;

namespace Salmandyar.Application.Services.PatientServices;

/// <summary>
/// Builds the notification composer data for the service-notification UI:
/// the real assignable recipients of a service/patient and a rendered preview
/// of the final message for each channel.
/// </summary>
public interface IServiceNotificationComposer
{
    /// <summary>
    /// Returns the actual, system-resolved recipients available for a service
    /// (assigned provider, patient, patient family, admins, supervisors),
    /// together with their real contact information.
    /// </summary>
    /// <param name="performerId">
    /// The provider (user id) currently selected in the service form. When supplied,
    /// only that provider is returned in <c>AssignedProviders</c> instead of every
    /// caregiver assigned to the patient.
    /// </param>
    Task<ServiceNotificationRecipientCandidatesDto> GetRecipientCandidatesAsync(
        int? careRecipientId,
        int? serviceId,
        string? performerId = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Renders the final title/body per channel using the configured event template
    /// and the supplied (optional) custom content.
    /// </summary>
    Task<ServiceNotificationPreviewDto> PreviewAsync(
        ServiceNotificationPreviewRequestDto request,
        CancellationToken cancellationToken = default);
}
