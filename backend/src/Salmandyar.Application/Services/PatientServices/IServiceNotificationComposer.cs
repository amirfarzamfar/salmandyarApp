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
    /// (assigned providers, patient, patient family, admins, supervisors),
    /// together with their real contact information.
    /// </summary>
    Task<ServiceNotificationRecipientCandidatesDto> GetRecipientCandidatesAsync(
        int? careRecipientId,
        int? serviceId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Renders the final title/body per channel using the configured event template
    /// and the supplied (optional) custom content.
    /// </summary>
    Task<ServiceNotificationPreviewDto> PreviewAsync(
        ServiceNotificationPreviewRequestDto request,
        CancellationToken cancellationToken = default);
}
