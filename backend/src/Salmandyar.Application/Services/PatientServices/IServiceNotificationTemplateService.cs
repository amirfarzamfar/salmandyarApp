using Salmandyar.Application.DTOs.PatientServices;

namespace Salmandyar.Application.Services.PatientServices;

/// <summary>
/// Manages reusable notification templates (with multiple recipients) that can be
/// applied to recurring patient services.
/// </summary>
public interface IServiceNotificationTemplateService
{
    Task<List<ServiceNotificationTemplateDto>> GetAllAsync(bool? isActive = null, CancellationToken cancellationToken = default);
    Task<ServiceNotificationTemplateDto?> GetByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<ServiceNotificationTemplateDto> CreateAsync(CreateServiceNotificationTemplateDto dto, string? currentUserId = null, CancellationToken cancellationToken = default);
    Task<ServiceNotificationTemplateDto> UpdateAsync(int id, UpdateServiceNotificationTemplateDto dto, CancellationToken cancellationToken = default);
    Task DeleteAsync(int id, CancellationToken cancellationToken = default);
}
