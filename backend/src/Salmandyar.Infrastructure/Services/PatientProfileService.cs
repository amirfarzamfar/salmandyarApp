using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.PatientProfile;
using Salmandyar.Domain.Entities.PatientProfile;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services;

public class PatientProfileService : IPatientProfileService
{
    private readonly ApplicationDbContext _context;
    private readonly ITenantContext _tenant;
    private static readonly JsonSerializerOptions EquipmentJsonOptions = new(JsonSerializerDefaults.Web);

    public PatientProfileService(ApplicationDbContext context, ITenantContext tenant)
    {
        _context = context;
        _tenant = tenant;
    }

    /// <summary>
    /// محدودکردن کوئری پروفایل بیماران به کاربران عضو/پرسنل سازمان جاری.
    /// پروفایل شخصی کاربر جاری (بیمار/سالمند/خانواده) نیز همواره در دسترس است،
    /// حتی اگر عضو هیچ سازمانی نباشد؛ در غیر این صورت بیمار بدون سازمان
    /// نمی‌تواند پروفایل خود را ببیند/ویرایش کند.
    /// </summary>
    private IQueryable<PatientProfile> ScopedProfiles()
    {
        var userId = _tenant.UserId;
        var visibleUserIds = _context.VisibleOrganizationUserIds(_tenant);

        if (string.IsNullOrEmpty(userId))
        {
            return _context.PatientProfiles.Where(p => visibleUserIds.Contains(p.UserId));
        }

        return _context.PatientProfiles.Where(p =>
            p.UserId == userId || visibleUserIds.Contains(p.UserId));
    }

    private static List<string> DeserializeEquipmentList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return new List<string>();
        }

        try
        {
            return JsonSerializer.Deserialize<List<string>>(json, EquipmentJsonOptions)?
                .Where(item => !string.IsNullOrWhiteSpace(item))
                .Select(item => item.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList() ?? new List<string>();
        }
        catch
        {
            return new List<string>();
        }
    }

    private static string? SerializeEquipmentList(IEnumerable<string>? values)
    {
        var normalizedValues = (values ?? Enumerable.Empty<string>())
            .Where(item => !string.IsNullOrWhiteSpace(item))
            .Select(item => item.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        return normalizedValues.Count == 0
            ? null
            : JsonSerializer.Serialize(normalizedValues, EquipmentJsonOptions);
    }

    private static string? NormalizeOptionalText(string? value)
    {
        return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }

    public async Task<PatientProfileDto?> GetProfileByUserIdAsync(string userId)
    {
        var profile = await ScopedProfiles()
            .Include(p => p.User)
            .Include(p => p.Address)
            .Include(p => p.EmergencyContact)
            .Include(p => p.MedicalHistory)
            .Include(p => p.ElderlyAssessment)
            .Include(p => p.Allergies)
            .Include(p => p.Documents)
            .FirstOrDefaultAsync(p => p.UserId == userId);

        if (profile == null)
        {
            // If profile doesn't exist, we might still want to return basic info from User
            var user = await _context.Users.FindAsync(userId);
            if (user == null) return null;
            
            return new PatientProfileDto
            {
                UserId = userId,
                MobileNumber = user.PhoneNumber
            };
        }

        return MapToDto(profile);
    }

    public async Task<bool> HasIncompleteProfileAsync(string userId)
    {
        var profile = await ScopedProfiles()
            .FirstOrDefaultAsync(p => p.UserId == userId);
        
        return profile == null || !profile.IsCompleted;
    }

    public async Task<PatientProfileDto> UpdateProfileAsync(string userId, UpdatePatientProfileDto dto, string? editorUserId = null, string? editorName = null)
    {
        var profile = await ScopedProfiles()
            .Include(p => p.User)
            .Include(p => p.Address)
            .Include(p => p.EmergencyContact)
            .Include(p => p.MedicalHistory)
            .Include(p => p.ElderlyAssessment)
            .Include(p => p.Allergies)
            .Include(p => p.Documents)
            .FirstOrDefaultAsync(p => p.UserId == userId);

        if (profile == null)
        {
            var user = await _context.Users.FindAsync(userId);
            profile = new PatientProfile 
            { 
                UserId = userId, 
                CreatedAt = DateTime.UtcNow,
                MobileNumber = user?.PhoneNumber // Initialize with user's phone number
            };
            _context.PatientProfiles.Add(profile);
        }
        else if (profile.User != null && string.IsNullOrEmpty(profile.MobileNumber))
        {
            profile.MobileNumber = profile.User.PhoneNumber;
        }

        // Common Fields
        if (dto.CurrentStep > profile.CurrentStep)
            profile.CurrentStep = dto.CurrentStep;

        if (dto.DynamicAnswersJson != null)
            profile.DynamicAnswersJson = dto.DynamicAnswersJson;

        // Calculate completion percentage based on CurrentStep (max 8 steps)
        profile.CompletionPercentage = (int)((profile.CurrentStep / 8.0) * 100);
        if (profile.CompletionPercentage > 100) profile.CompletionPercentage = 100;

        profile.LastUpdatedAt = DateTime.UtcNow;
        if (editorUserId != null) profile.LastUpdatedByUserId = editorUserId;
        if (editorName != null) profile.LastUpdatedByName = editorName;

        // Step 1
        if (dto.NationalCode != null) profile.NationalCode = dto.NationalCode;
        if (dto.Gender != null) profile.Gender = dto.Gender;
        if (dto.DateOfBirth != null) profile.DateOfBirth = dto.DateOfBirth;
        if (dto.FatherName != null) profile.FatherName = dto.FatherName;
        if (dto.MaritalStatus != null) profile.MaritalStatus = dto.MaritalStatus;
        if (dto.Nationality != null) profile.Nationality = dto.Nationality;
        if (dto.ProfileImageUrl != null) profile.ProfileImageUrl = dto.ProfileImageUrl;

        // Step 2
        // Always ensure mobile number matches user's registration number if possible
        if (profile.User != null && !string.IsNullOrEmpty(profile.User.PhoneNumber))
        {
            profile.MobileNumber = profile.User.PhoneNumber;
        }
        else if (dto.MobileNumber != null)
        {
            // Only allow updating if User.PhoneNumber is not available (fallback)
            profile.MobileNumber = dto.MobileNumber;
        }

        if (dto.Address != null)
        {
            if (profile.Address == null) profile.Address = new Address();
            profile.Address.State = dto.Address.State;
            profile.Address.City = dto.Address.City;
            profile.Address.FullAddress = dto.Address.FullAddress;
            profile.Address.PostalCode = dto.Address.PostalCode;
            profile.Address.Latitude = dto.Address.Latitude;
            profile.Address.Longitude = dto.Address.Longitude;
        }

        if (dto.EmergencyContact != null)
        {
            if (profile.EmergencyContact == null) profile.EmergencyContact = new EmergencyContact();
            profile.EmergencyContact.Name = dto.EmergencyContact.Name;
            profile.EmergencyContact.PhoneNumber = dto.EmergencyContact.PhoneNumber;
            profile.EmergencyContact.Relationship = dto.EmergencyContact.Relationship;
        }

        // Step 3
        if (dto.Height != null) profile.Height = dto.Height;
        if (dto.Weight != null) profile.Weight = dto.Weight;
        if (dto.BloodGroup != null) profile.BloodGroup = dto.BloodGroup;
        if (dto.MobilityStatus != null) profile.MobilityStatus = dto.MobilityStatus;
        if (dto.UsesWheelchair.HasValue) profile.UsesWheelchair = dto.UsesWheelchair.Value;
        if (dto.UsesWalker.HasValue) profile.UsesWalker = dto.UsesWalker.Value;
        if (dto.WalkingAbility != null) profile.WalkingAbility = dto.WalkingAbility;

        // Step 4
        if (dto.MedicalHistory != null)
        {
            if (profile.MedicalHistory == null) profile.MedicalHistory = new MedicalHistory();
            profile.MedicalHistory.HasDiabetes = dto.MedicalHistory.HasDiabetes;
            profile.MedicalHistory.HasHypertension = dto.MedicalHistory.HasHypertension;
            profile.MedicalHistory.HasHeartDisease = dto.MedicalHistory.HasHeartDisease;
            profile.MedicalHistory.HasCOPD = dto.MedicalHistory.HasCOPD;
            profile.MedicalHistory.HasAsthma = dto.MedicalHistory.HasAsthma;
            profile.MedicalHistory.HasKidneyFailure = dto.MedicalHistory.HasKidneyFailure;
            profile.MedicalHistory.HasStroke = dto.MedicalHistory.HasStroke;
            profile.MedicalHistory.HasAlzheimers = dto.MedicalHistory.HasAlzheimers;
            profile.MedicalHistory.HasParkinsons = dto.MedicalHistory.HasParkinsons;
            profile.MedicalHistory.HasCancer = dto.MedicalHistory.HasCancer;
            profile.MedicalHistory.HasPsychiatricDisorders = dto.MedicalHistory.HasPsychiatricDisorders;
            profile.MedicalHistory.OtherDiseases = dto.MedicalHistory.OtherDiseases;
        }

        // Step 5
        if (dto.Allergies != null)
        {
            _context.Allergies.RemoveRange(profile.Allergies);
            foreach (var allergy in dto.Allergies)
            {
                profile.Allergies.Add(new Allergy
                {
                    AllergyType = allergy.AllergyType,
                    Description = allergy.Description
                });
            }
        }

        // Step 6
        if (dto.AttendingPhysician != null) profile.AttendingPhysician = dto.AttendingPhysician;
        if (dto.PhysicianPhone != null) profile.PhysicianPhone = dto.PhysicianPhone;
        if (dto.PreviousHospital != null) profile.PreviousHospital = dto.PreviousHospital;
        if (dto.HospitalizationHistory != null) profile.HospitalizationHistory = dto.HospitalizationHistory;
        if (dto.SurgeryHistory != null) profile.SurgeryHistory = dto.SurgeryHistory;
        if (dto.HasHomeOxygen.HasValue) profile.HasHomeOxygen = dto.HasHomeOxygen.Value;
        if (dto.HasVentilator.HasValue) profile.HasVentilator = dto.HasVentilator.Value;
        if (dto.HasTracheostomy.HasValue) profile.HasTracheostomy = dto.HasTracheostomy.Value;
        if (dto.HasPEG.HasValue) profile.HasPEG = dto.HasPEG.Value;
        if (dto.HasUrinaryCatheter.HasValue) profile.HasUrinaryCatheter = dto.HasUrinaryCatheter.Value;
        if (dto.HasBedsore.HasValue) profile.HasBedsore = dto.HasBedsore.Value;
        if (dto.NeededHomeMedicalEquipment != null) profile.NeededHomeMedicalEquipmentJson = SerializeEquipmentList(dto.NeededHomeMedicalEquipment);
        if (dto.AvailableHomeMedicalEquipment != null) profile.AvailableHomeMedicalEquipmentJson = SerializeEquipmentList(dto.AvailableHomeMedicalEquipment);
        if (dto.OtherNeededHomeMedicalEquipment != null) profile.OtherNeededHomeMedicalEquipment = NormalizeOptionalText(dto.OtherNeededHomeMedicalEquipment);
        if (dto.OtherAvailableHomeMedicalEquipment != null) profile.OtherAvailableHomeMedicalEquipment = NormalizeOptionalText(dto.OtherAvailableHomeMedicalEquipment);

        // Step 7
        if (dto.ElderlyAssessment != null)
        {
            if (profile.ElderlyAssessment == null) profile.ElderlyAssessment = new ElderlyAssessment();
            profile.ElderlyAssessment.ConsciousnessLevel = dto.ElderlyAssessment.ConsciousnessLevel;
            profile.ElderlyAssessment.DailyActivityAbility = dto.ElderlyAssessment.DailyActivityAbility;
            profile.ElderlyAssessment.FallRisk = dto.ElderlyAssessment.FallRisk;
            profile.ElderlyAssessment.SwallowingDisorder = dto.ElderlyAssessment.SwallowingDisorder;
            profile.ElderlyAssessment.NutritionStatus = dto.ElderlyAssessment.NutritionStatus;
            profile.ElderlyAssessment.HasUrinaryIncontinence = dto.ElderlyAssessment.HasUrinaryIncontinence;
            profile.ElderlyAssessment.HasFecalIncontinence = dto.ElderlyAssessment.HasFecalIncontinence;
        }

        // Step 8
        if (dto.Documents != null)
        {
            foreach (var doc in dto.Documents)
            {
                if (string.IsNullOrWhiteSpace(doc.DocumentType) || string.IsNullOrWhiteSpace(doc.FileUrl))
                {
                    continue;
                }

                var matchingDocuments = profile.Documents
                    .Where(d => string.Equals(d.DocumentType, doc.DocumentType, StringComparison.OrdinalIgnoreCase))
                    .OrderByDescending(d => d.UploadDate)
                    .ThenByDescending(d => d.Id)
                    .ToList();

                var existingDocument = matchingDocuments.FirstOrDefault();

                if (existingDocument == null)
                {
                    profile.Documents.Add(new UploadedDocument
                    {
                        DocumentType = doc.DocumentType,
                        FileUrl = doc.FileUrl,
                        UploadDate = DateTime.UtcNow
                    });
                }
                else if (!string.Equals(existingDocument.FileUrl, doc.FileUrl, StringComparison.OrdinalIgnoreCase))
                {
                    existingDocument.FileUrl = doc.FileUrl;
                    existingDocument.UploadDate = DateTime.UtcNow;
                }

                if (matchingDocuments.Count > 1)
                {
                    var duplicates = matchingDocuments.Skip(1).ToList();
                    _context.UploadedDocuments.RemoveRange(duplicates);
                }
            }
        }

        await _context.SaveChangesAsync();
        return MapToDto(profile);
    }

    public async Task<PatientProfileDto> CompleteProfileAsync(string userId)
    {
        var profile = await ScopedProfiles()
            .Include(p => p.Address)
            .Include(p => p.EmergencyContact)
            .Include(p => p.MedicalHistory)
            .Include(p => p.ElderlyAssessment)
            .Include(p => p.Allergies)
            .Include(p => p.Documents)
            .FirstOrDefaultAsync(p => p.UserId == userId);

        if (profile == null) throw new Exception("Profile not found");

        profile.IsCompleted = true;
        profile.CompletionPercentage = 100;
        await _context.SaveChangesAsync();

        return MapToDto(profile);
    }

    private PatientProfileDto MapToDto(PatientProfile profile)
    {
        return new PatientProfileDto
        {
            Id = profile.Id,
            UserId = profile.UserId,
            NationalCode = profile.NationalCode,
            Gender = profile.Gender,
            DateOfBirth = profile.DateOfBirth,
            FatherName = profile.FatherName,
            MaritalStatus = profile.MaritalStatus,
            Nationality = profile.Nationality,
            ProfileImageUrl = profile.ProfileImageUrl,
            MobileNumber = string.IsNullOrEmpty(profile.User?.PhoneNumber) ? profile.MobileNumber : profile.User.PhoneNumber,
            Height = profile.Height,
            Weight = profile.Weight,
            BloodGroup = profile.BloodGroup,
            MobilityStatus = profile.MobilityStatus,
            UsesWheelchair = profile.UsesWheelchair,
            UsesWalker = profile.UsesWalker,
            WalkingAbility = profile.WalkingAbility,
            AttendingPhysician = profile.AttendingPhysician,
            PhysicianPhone = profile.PhysicianPhone,
            PreviousHospital = profile.PreviousHospital,
            HospitalizationHistory = profile.HospitalizationHistory,
            SurgeryHistory = profile.SurgeryHistory,
            HasHomeOxygen = profile.HasHomeOxygen,
            HasVentilator = profile.HasVentilator,
            HasTracheostomy = profile.HasTracheostomy,
            HasPEG = profile.HasPEG,
            HasUrinaryCatheter = profile.HasUrinaryCatheter,
            HasBedsore = profile.HasBedsore,
            NeededHomeMedicalEquipment = DeserializeEquipmentList(profile.NeededHomeMedicalEquipmentJson),
            AvailableHomeMedicalEquipment = DeserializeEquipmentList(profile.AvailableHomeMedicalEquipmentJson),
            OtherNeededHomeMedicalEquipment = profile.OtherNeededHomeMedicalEquipment,
            OtherAvailableHomeMedicalEquipment = profile.OtherAvailableHomeMedicalEquipment,
            DynamicAnswersJson = profile.DynamicAnswersJson,
            CompletionPercentage = profile.CompletionPercentage,
            CurrentStep = profile.CurrentStep,
            IsCompleted = profile.IsCompleted,
            LastUpdatedAt = profile.LastUpdatedAt,
            LastUpdatedByName = profile.LastUpdatedByName,
            Address = profile.Address == null ? null : new AddressDto
            {
                Id = profile.Address.Id,
                State = profile.Address.State,
                City = profile.Address.City,
                FullAddress = profile.Address.FullAddress,
                PostalCode = profile.Address.PostalCode,
                Latitude = profile.Address.Latitude,
                Longitude = profile.Address.Longitude
            },
            EmergencyContact = profile.EmergencyContact == null ? null : new EmergencyContactDto
            {
                Id = profile.EmergencyContact.Id,
                Name = profile.EmergencyContact.Name,
                PhoneNumber = profile.EmergencyContact.PhoneNumber,
                Relationship = profile.EmergencyContact.Relationship
            },
            MedicalHistory = profile.MedicalHistory == null ? null : new MedicalHistoryDto
            {
                Id = profile.MedicalHistory.Id,
                HasDiabetes = profile.MedicalHistory.HasDiabetes,
                HasHypertension = profile.MedicalHistory.HasHypertension,
                HasHeartDisease = profile.MedicalHistory.HasHeartDisease,
                HasCOPD = profile.MedicalHistory.HasCOPD,
                HasAsthma = profile.MedicalHistory.HasAsthma,
                HasKidneyFailure = profile.MedicalHistory.HasKidneyFailure,
                HasStroke = profile.MedicalHistory.HasStroke,
                HasAlzheimers = profile.MedicalHistory.HasAlzheimers,
                HasParkinsons = profile.MedicalHistory.HasParkinsons,
                HasCancer = profile.MedicalHistory.HasCancer,
                HasPsychiatricDisorders = profile.MedicalHistory.HasPsychiatricDisorders,
                OtherDiseases = profile.MedicalHistory.OtherDiseases
            },
            ElderlyAssessment = profile.ElderlyAssessment == null ? null : new ElderlyAssessmentDto
            {
                Id = profile.ElderlyAssessment.Id,
                ConsciousnessLevel = profile.ElderlyAssessment.ConsciousnessLevel,
                DailyActivityAbility = profile.ElderlyAssessment.DailyActivityAbility,
                FallRisk = profile.ElderlyAssessment.FallRisk,
                SwallowingDisorder = profile.ElderlyAssessment.SwallowingDisorder,
                NutritionStatus = profile.ElderlyAssessment.NutritionStatus,
                HasUrinaryIncontinence = profile.ElderlyAssessment.HasUrinaryIncontinence,
                HasFecalIncontinence = profile.ElderlyAssessment.HasFecalIncontinence
            },
            Allergies = profile.Allergies.Select(a => new AllergyDto
            {
                Id = a.Id,
                AllergyType = a.AllergyType,
                Description = a.Description
            }).ToList(),
            Documents = profile.Documents
                .GroupBy(d => d.DocumentType ?? string.Empty, StringComparer.OrdinalIgnoreCase)
                .Select(group => group
                    .OrderByDescending(d => d.UploadDate)
                    .ThenByDescending(d => d.Id)
                    .First())
                .Select(d => new UploadedDocumentDto
                {
                    Id = d.Id,
                    DocumentType = d.DocumentType,
                    FileUrl = d.FileUrl,
                    UploadDate = d.UploadDate
                }).ToList()
        };
    }
}
