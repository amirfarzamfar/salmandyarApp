using Salmandyar.Application.DTOs.Medications;
using Salmandyar.Application.DTOs.PatientServices;

namespace Salmandyar.Application.Services.Medications;

/// <summary>
/// Resolves the real, medication-relevant recipients (patient, family,
/// responsible nurse, admins, supervisors) and renders a per-channel preview
/// of a medication notification.
/// </summary>
public interface IMedicationNotificationComposer
{
    Task<ServiceNotificationRecipientCandidatesDto> GetRecipientCandidatesAsync(
        int? careRecipientId = null,
        int? medicationId = null,
        CancellationToken cancellationToken = default);

    Task<ServiceNotificationPreviewDto> PreviewAsync(
        MedicationNotificationPreviewRequestDto request,
        CancellationToken cancellationToken = default);
}
