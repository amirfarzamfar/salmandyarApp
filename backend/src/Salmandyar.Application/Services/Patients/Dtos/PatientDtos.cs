namespace Salmandyar.Application.Services.Patients.Dtos;

public record PatientDto(
    int Id,
    string? UserId,
    string FirstName,
    string LastName,
    DateTime? DateOfBirth,
    int? Age,
    string PrimaryDiagnosis,
    string CurrentStatus,
    int CareLevel,
    string? ResponsibleNurseId,
    string? ResponsibleNurseName,
    string MedicalHistory,
    string Needs,
    string Address,
    List<string>? ResolvedRoles = null,
    string? DisplayRole = null,
    string? BloodGroup = null,
    double? Height = null,
    double? Weight = null,
    List<PatientAllergyDto>? Allergies = null
);

public record PatientAllergyDto(
    int Id,
    string? AllergyType,
    string? Description
);

public record PatientListDto(
    int Id,
    string? UserId,
    string FirstName,
    string LastName,
    int? Age,
    string PrimaryDiagnosis,
    string CurrentStatus,
    int CareLevel,
    string? ResponsibleNurseName,
    bool IsProfileCompleted,
    List<string>? ResolvedRoles = null,
    string? DisplayRole = null
);

public record CurrentShiftNurseContactDto(
    string CaregiverId,
    string FullName,
    string? PhoneNumber,
    DateTimeOffset? ShiftEndsAt
);

public record CreatePatientDto(
    string FirstName,
    string LastName,
    DateTime? DateOfBirth,
    string PrimaryDiagnosis,
    string CurrentStatus,
    int CareLevel,
    string? MedicalHistory,
    string? Needs,
    string? Address
);

public record UpdatePatientAdminInfoDto(
    string PrimaryDiagnosis,
    int CareLevel,
    string? SpecialNeeds,
    string? MedicalHistory = null,
    string? Address = null
);
