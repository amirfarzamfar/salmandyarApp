using Salmandyar.Application.Services.Patients.Dtos;

namespace Salmandyar.Application.Services.Patients;

public interface IPatientService 
{
    Task<List<PatientListDto>> GetAllPatientsAsync(string? caregiverId = null);
    Task<PatientDto?> GetPatientByIdAsync(int id, string? caregiverId = null);
    Task<CurrentShiftNurseContactDto?> GetCurrentShiftNurseContactAsync(int patientId, string? caregiverId = null);
    Task<PatientDto> CreatePatientAsync(CreatePatientDto dto);
    Task CreatePatientForUserAsync(string userId, string firstName, string lastName);
    Task<PatientDto> UpdatePatientAdminInfoAsync(int id, UpdatePatientAdminInfoDto dto);
    Task RemovePatientFromListAsync(int patientId);
    Task AddUserToPatientsListAsync(string userId, string firstName, string lastName);
    
    // Vitals
    Task<List<VitalSignDto>> GetVitalSignsAsync(int patientId);
    Task<AddVitalSignResultDto> AddVitalSignAsync(string recorderId, CreateVitalSignDto dto);
    Task<VitalSignAcknowledgementResultDto> AcknowledgeVitalSignAsync(int patientId, int vitalSignId, string userId, AcknowledgeVitalSignDto dto);

    // Services
    Task<List<CareServiceDto>> GetCareServicesAsync(int patientId);
    Task AddCareServiceAsync(string performerId, CreateCareServiceDto dto);
    Task<int> UpdateCareServiceAsync(int serviceId, UpdateCareServiceDto dto);
    Task<int> DeleteCareServiceAsync(int serviceId);

    // Reports
    Task<List<NursingReportDto>> GetNursingReportsAsync(int patientId, string? currentUserId = null, IReadOnlyList<string>? currentUserRoles = null, bool canEditAny = false, bool canDeleteAny = false);
    Task AddNursingReportAsync(string authorId, CreateNursingReportDto dto);

    // Caregiver assignment & shift checks
    Task<bool> IsCaregiverAssignedToPatientNowAsync(string caregiverId, int patientId);
    Task<string?> GetCaregiverCurrentShiftForPatientAsync(string caregiverId, int patientId);

    /// <summary>
    /// شناسهٔ بیمارانی که این پرستار در بازهٔ تخصیص فعال جاری (تا یک ساعت پس از پایان شیفت) به آن‌ها دسترسی دارد.
    /// برای اعمال سیاست دسترسی شیفت‌محور پرستار در سایر ماژول‌ها (مثل برنامه مراقبتی و وظایف) استفاده می‌شود.
    /// </summary>
    Task<IReadOnlyList<int>> GetActiveAssignedPatientIdsAsync(string caregiverId);
}
