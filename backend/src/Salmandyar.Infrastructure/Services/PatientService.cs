using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Application.Services.Patients.Dtos;
using Salmandyar.Application.Services.PatientServices;
using Salmandyar.Application.Services.PatientSelfServiceAccess;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services;

public class PatientService : IPatientService
{
    private sealed record ActiveCaregiverContact(string CaregiverId, string CaregiverName, string? PhoneNumber, DateTimeOffset? ShiftEndsAt);

    private readonly ApplicationDbContext _context;
    private readonly IPatientSelfServiceAccessService _patientSelfServiceAccessService;
    private readonly IUserNotificationService _userNotificationService;
    private readonly INotificationService _notificationService;
    private readonly INotificationSettingsService _notificationSettingsService;
    private readonly IServiceNotificationDispatcher _serviceNotificationDispatcher;
    private readonly IAlertEvaluationService _alertEvaluationService;
    private readonly ITenantContext _tenant;

    public PatientService(
        ApplicationDbContext context,
        IPatientSelfServiceAccessService patientSelfServiceAccessService,
        IUserNotificationService userNotificationService,
        INotificationService notificationService,
        INotificationSettingsService notificationSettingsService,
        IServiceNotificationDispatcher serviceNotificationDispatcher,
        IAlertEvaluationService alertEvaluationService,
        ITenantContext tenant)
    {
        _context = context;
        _patientSelfServiceAccessService = patientSelfServiceAccessService;
        _userNotificationService = userNotificationService;
        _notificationService = notificationService;
        _notificationSettingsService = notificationSettingsService;
        _serviceNotificationDispatcher = serviceNotificationDispatcher;
        _alertEvaluationService = alertEvaluationService;
        _tenant = tenant;
    }

    /// <summary>آیا کاربر جاری دسترسی سراسری (Super Admin) به همه بیماران دارد؟ (در حالت ورود مدیریتی به سازمان، محدود می‌شود)</summary>
    private bool HasGlobalPatientAccess => _tenant.IsSuperAdmin && !_tenant.IsImpersonating;

    /// <summary>سازمان فعال کاربر جاری (null یعنی دسترسی سراسری).</summary>
    private int? ScopedOrganizationId => HasGlobalPatientAccess ? null : _tenant.OrganizationId is > 0 ? _tenant.OrganizationId : null;

    /// <summary>
    /// محدودکردن کوئری بیماران به سازمان فعال. ادمین‌های سازمانی فقط بیماران سازمان خود را می‌بینند:
    /// بیمار متصل از طریق PatientOrganizations، یا کاربر مرتبط (بیمار/خانواده) که عضو/پرسنل همان سازمان است.
    /// </summary>
    private IQueryable<CareRecipient> ApplyPatientOrganizationScope(IQueryable<CareRecipient> query)
    {
        if (HasGlobalPatientAccess)
        {
            return query;
        }

        if (ScopedOrganizationId is not int organizationId)
        {
            return query.Where(_ => false);
        }

        return query.Where(cr =>
            _context.PatientOrganizations.Any(po => po.OrganizationId == organizationId && po.CareRecipientId == cr.Id && po.UnlinkedAt == null) ||
            (cr.UserId != null && (
                _context.OrganizationMembers.Any(m => m.OrganizationId == organizationId && m.UserId == cr.UserId && m.RemovedAt == null) ||
                _context.EmployeeOrganizations.Any(e => e.OrganizationId == organizationId && e.UserId == cr.UserId && e.LeftAt == null))) ||
            (cr.FamilyMemberId != null && (
                _context.OrganizationMembers.Any(m => m.OrganizationId == organizationId && m.UserId == cr.FamilyMemberId && m.RemovedAt == null) ||
                _context.EmployeeOrganizations.Any(e => e.OrganizationId == organizationId && e.UserId == cr.FamilyMemberId && e.LeftAt == null))));
    }

    private static List<string> ResolveDisplayRoles(List<string> userRoles)
    {
        var patientRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            Roles.Patient,
            Roles.Elderly,
            Roles.PatientFamily
        };

        var roles = new List<string>();
        if (userRoles.Any(r => string.Equals(r, Roles.Patient, StringComparison.OrdinalIgnoreCase)))
            roles.Add(Roles.Patient);
        if (userRoles.Any(r => string.Equals(r, Roles.Elderly, StringComparison.OrdinalIgnoreCase)))
            roles.Add(Roles.Elderly);
        if (userRoles.Any(r => string.Equals(r, Roles.PatientFamily, StringComparison.OrdinalIgnoreCase)))
            roles.Add(Roles.PatientFamily);

        if (roles.Count == 0)
        {
            var intersect = userRoles
                .Where(r => patientRoles.Contains(r))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
            roles.AddRange(intersect);
        }

        if (roles.Count == 0 && userRoles.Count > 0)
        {
            roles.Add(userRoles.First());
        }

        return roles;
    }

    private static string GetDisplayRole(List<string> resolvedRoles, bool isFamilyLinkedCareRecipient)
    {
        if (isFamilyLinkedCareRecipient)
            return "خانواده بیمار";

        if (resolvedRoles.Any(r => string.Equals(r, Roles.Elderly, StringComparison.OrdinalIgnoreCase)))
            return "سالمند";

        if (resolvedRoles.Any(r => string.Equals(r, Roles.Patient, StringComparison.OrdinalIgnoreCase)))
            return "بیمار";

        if (resolvedRoles.Any(r => string.Equals(r, Roles.PatientFamily, StringComparison.OrdinalIgnoreCase)))
            return "خانواده بیمار";

        return "نامشخص";
    }

    private async Task<Dictionary<string, List<string>>> GetRolesByUserIdsAsync(IEnumerable<string> userIds)
    {
        var ids = userIds.Where(id => !string.IsNullOrEmpty(id)).Distinct().ToList();
        if (ids.Count == 0) return new Dictionary<string, List<string>>();

        var userRolePairs = await _context.Users
            .Join(_context.UserRoles, u => u.Id, ur => ur.UserId, (u, ur) => new { u.Id, ur.RoleId })
            .Join(_context.Roles, x => x.RoleId, r => r.Id, (x, r) => new { x.Id, r.Name })
            .Where(x => ids.Contains(x.Id))
            .ToListAsync();

        var dict = new Dictionary<string, List<string>>(StringComparer.Ordinal);
        foreach (var pair in userRolePairs)
        {
            if (!dict.ContainsKey(pair.Id))
                dict[pair.Id] = new List<string>();
            if (!string.IsNullOrEmpty(pair.Name))
                dict[pair.Id].Add(pair.Name);
        }

        return dict;
    }

    public async Task<List<PatientListDto>> GetAllPatientsAsync(string? caregiverId = null)
    {
        // Extended to include PatientFamily users as well
        var validUserIds = await _context.Users
            .Join(_context.UserRoles, u => u.Id, ur => ur.UserId, (u, ur) => new { u, ur })
            .Join(_context.Roles, x => x.ur.RoleId, r => r.Id, (x, r) => new { x.u, r.Name })
            .Where(x => x.Name == Roles.Patient || x.Name == Roles.Elderly || x.Name == Roles.PatientFamily)
            .Select(x => x.u.Id)
            .Distinct()
            .ToListAsync();

        var familyMemberCareRecipients = await _context.CareRecipients
            .Where(cr => cr.FamilyMemberId != null && validUserIds.Contains(cr.FamilyMemberId))
            .ToListAsync();
        var familyUserIdsFromRecipients = familyMemberCareRecipients
            .Where(cr => cr.FamilyMemberId != null)
            .Select(cr => cr.FamilyMemberId!)
            .Distinct()
            .ToList();

        foreach (var fid in familyUserIdsFromRecipients)
        {
            if (!validUserIds.Contains(fid)) validUserIds.Add(fid);
        }

        // Sync users (Patient / Elderly) to CareRecipients (existing behavior preserved)
        var autoSyncUserIds = validUserIds
            .Where(id => !familyUserIdsFromRecipients.Contains(id))
            .ToList();

        var existingCareRecipientUserIds = await _context.CareRecipients
            .Where(cr => cr.UserId != null && autoSyncUserIds.Contains(cr.UserId))
            .Select(cr => cr.UserId)
            .ToListAsync();

        var missingUserIds = autoSyncUserIds.Except(existingCareRecipientUserIds).ToList();

        if (missingUserIds.Any())
        {
            var missingUsers = await _context.Users.Where(u => missingUserIds.Contains(u.Id)).ToListAsync();
            var newCareRecipients = missingUsers.Select(u => new CareRecipient
            {
                UserId = u.Id,
                FirstName = u.FirstName ?? "نامشخص",
                LastName = u.LastName ?? "نامشخص",
                DateOfBirth = DateTime.MinValue,
                PrimaryDiagnosis = "نامشخص",
                CareLevel = CareLevel.Level1
            }).ToList();

            _context.CareRecipients.AddRange(newCareRecipients);
            await _context.SaveChangesAsync();
        }

        // For PatientFamily users without a CareRecipient row (pure FamilyMember), create one too
        var linkedFamilyRecipientUserIds = await _context.CareRecipients
            .Where(cr => cr.UserId != null && familyUserIdsFromRecipients.Contains(cr.UserId))
            .Select(cr => cr.UserId!)
            .ToListAsync();

        var missingFamilyUserIds = familyUserIdsFromRecipients
            .Except(linkedFamilyRecipientUserIds)
            .ToList();

        if (missingFamilyUserIds.Any())
        {
            var missingFamilyUsers = await _context.Users.Where(u => missingFamilyUserIds.Contains(u.Id)).ToListAsync();
            var newFamilyCareRecipients = missingFamilyUsers.Select(u => new CareRecipient
            {
                UserId = u.Id,
                FamilyMemberId = u.Id,
                FirstName = u.FirstName ?? "نامشخص",
                LastName = u.LastName ?? "نامشخص",
                DateOfBirth = DateTime.MinValue,
                PrimaryDiagnosis = "ثبت توسط خانواده",
                CareLevel = CareLevel.Level3
            }).ToList();

            _context.CareRecipients.AddRange(newFamilyCareRecipients);
            await _context.SaveChangesAsync();
        }

        var finalRelevantUserIds = (await _context.CareRecipients
            .Where(cr => validUserIds.Contains(cr.UserId) || validUserIds.Contains(cr.FamilyMemberId))
            .Select(cr => new { cr.Id, cr.UserId, cr.FamilyMemberId })
            .ToListAsync())
            .SelectMany(x => new[] { x.UserId, x.FamilyMemberId })
            .Where(id => !string.IsNullOrEmpty(id))
            .Concat(validUserIds)
            .Distinct()
            .ToList();

        var rolesByUserId = await GetRolesByUserIdsAsync(finalRelevantUserIds!);

        var query = _context.CareRecipients
            .Include(p => p.ResponsibleNurse)
            .Where(cr =>
                !cr.IsRemovedFromPatientsList &&
                ((cr.UserId != null && validUserIds.Contains(cr.UserId)) ||
                 (cr.FamilyMemberId != null && validUserIds.Contains(cr.FamilyMemberId))))
            .AsQueryable();

        if (!string.IsNullOrEmpty(caregiverId))
        {
            var validPatientIds = await GetValidPatientIdsForCaregiverAsync(caregiverId);
            query = query.Where(p =>
                validPatientIds.Contains(p.Id) ||
                p.UserId == caregiverId ||
                p.FamilyMemberId == caregiverId);
        }
        else
        {
            // فقط برای کاربران مدیریتی: محدودسازی به بیماران سازمان فعال.
            // مسیرهای سلف‌سرویس/پرسنل (caregiverId غیرخالی) از فیلتر سازمانی مستثنا هستند.
            query = ApplyPatientOrganizationScope(query);
        }

        var patientEntities = await query.ToListAsync();

        var activeCaregiversByPatientId = await GetActiveCaregiversByPatientIdsAsync(patientEntities.Select(p => p.Id).ToList());

        var userIds = patientEntities
            .SelectMany(p => new[] { p.UserId, p.FamilyMemberId })
            .Where(id => id != null)
            .Distinct()
            .ToList()!;

        var profileData = await _context.PatientProfiles
            .Where(p => userIds.Contains(p.UserId))
            .Select(p => new { p.UserId, p.DateOfBirth, p.IsCompleted })
            .ToListAsync();
        var profileCompletionDict = profileData.ToDictionary(p => p.UserId, p => p.IsCompleted);
        var profileDobDict = profileData.ToDictionary(p => p.UserId, p => p.DateOfBirth);

        var patients = patientEntities
            .Select(p =>
            {
                var linkedUserId = p.UserId ?? p.FamilyMemberId;
                DateTime? profileDob = null;
                bool isProfileCompleted = false;
                if (linkedUserId != null)
                {
                    profileDobDict.TryGetValue(linkedUserId, out profileDob);
                    if (profileCompletionDict.TryGetValue(linkedUserId, out var completed))
                        isProfileCompleted = completed;
                }

                var rawRoles = linkedUserId != null && rolesByUserId.TryGetValue(linkedUserId, out var r) ? r : new List<string>();
                var resolvedRoles = ResolveDisplayRoles(rawRoles);
                var isFamilyLinked =
                    (!string.IsNullOrEmpty(p.FamilyMemberId) &&
                     string.Equals(p.FamilyMemberId, linkedUserId, StringComparison.Ordinal)) ||
                    resolvedRoles.Any(r => string.Equals(r, Roles.PatientFamily, StringComparison.OrdinalIgnoreCase));
                var displayRole = GetDisplayRole(resolvedRoles, isFamilyLinked);

                return new PatientListDto(
                    p.Id,
                    p.UserId,
                    p.FirstName,
                    p.LastName,
                    CalculateAge(profileDob),
                    p.PrimaryDiagnosis,
                    p.CurrentStatus,
                    (int)p.CareLevel,
                    activeCaregiversByPatientId.TryGetValue(p.Id, out var caregiver) ? caregiver.CaregiverName : null,
                    isProfileCompleted,
                    resolvedRoles,
                    displayRole
                );
            })
            .OrderBy(p => p.DisplayRole)
            .ThenBy(p => p.LastName)
            .ThenBy(p => p.FirstName)
            .ToList();

        return patients;
    }

    public async Task<PatientDto?> GetPatientByIdAsync(int id, string? caregiverId = null)
    {
        // فقط برای کاربران مدیریتی محدودسازی سازمانی اعمال می‌شود؛ مسیرهای سلف‌سرویس/پرسنل (caregiverId غیرخالی) مستثنا هستند.
        var patientQuery = string.IsNullOrEmpty(caregiverId)
            ? ApplyPatientOrganizationScope(_context.CareRecipients)
            : _context.CareRecipients.AsQueryable();

        var p = await patientQuery
            .Include(p => p.ResponsibleNurse)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (p == null) return null;

        if (!string.IsNullOrEmpty(caregiverId))
        {
            if (p.UserId != caregiverId && p.FamilyMemberId != caregiverId)
            {
                var validPatientIds = await GetValidPatientIdsForCaregiverAsync(caregiverId);
                if (!validPatientIds.Contains(id))
                {
                    return null;
                }
            }
        }

        var linkedUserId = p.UserId ?? p.FamilyMemberId;

        DateTime? profileDob = null;
        string? bloodGroup = null;
        double? height = null;
        double? weight = null;
        List<PatientAllergyDto> allergies = new();
        if (!string.IsNullOrEmpty(linkedUserId))
        {
            var profile = await _context.PatientProfiles
                .Where(pp => pp.UserId == linkedUserId)
                .Select(pp => new
                {
                    pp.DateOfBirth,
                    pp.BloodGroup,
                    pp.Height,
                    pp.Weight,
                    Allergies = pp.Allergies
                        .Select(a => new PatientAllergyDto(a.Id, a.AllergyType, a.Description))
                        .ToList()
                })
                .FirstOrDefaultAsync();

            if (profile != null)
            {
                profileDob = profile.DateOfBirth;
                bloodGroup = profile.BloodGroup;
                height = profile.Height;
                weight = profile.Weight;
                allergies = profile.Allergies;
            }
        }

        var activeCaregiverByPatientId = await GetActiveCaregiversByPatientIdsAsync(new List<int> { p.Id });
        var activeCaregiver = activeCaregiverByPatientId.TryGetValue(p.Id, out var cg) ? cg : ((string CaregiverId, string CaregiverName)?)null;

        var relevantUserIds = new[] { p.UserId, p.FamilyMemberId }
            .Where(id => !string.IsNullOrEmpty(id))
            .ToList();
        var rolesByUserId = await GetRolesByUserIdsAsync(relevantUserIds!);
        var rawRoles = linkedUserId != null && rolesByUserId.TryGetValue(linkedUserId, out var raw) ? raw : new List<string>();
        var resolvedRoles = ResolveDisplayRoles(rawRoles);
        var isFamilyLinked =
            (!string.IsNullOrEmpty(p.FamilyMemberId) &&
             string.Equals(p.FamilyMemberId, linkedUserId, StringComparison.Ordinal)) ||
            resolvedRoles.Any(r => string.Equals(r, Roles.PatientFamily, StringComparison.OrdinalIgnoreCase));
        var displayRole = GetDisplayRole(resolvedRoles, isFamilyLinked);

        return new PatientDto(
            p.Id,
            p.UserId,
            p.FirstName,
            p.LastName,
            NormalizeDateOfBirthForDto(profileDob),
            CalculateAge(profileDob),
            p.PrimaryDiagnosis,
            p.CurrentStatus,
            (int)p.CareLevel,
            activeCaregiver?.CaregiverId,
            activeCaregiver?.CaregiverName,
            p.MedicalHistory,
            p.Needs,
            p.Address,
            resolvedRoles,
            displayRole,
            bloodGroup,
            height,
            weight,
            allergies
        );
    }

    public async Task CreatePatientForUserAsync(string userId, string firstName, string lastName)
    {
        var existing = await _context.CareRecipients.AnyAsync(c => c.UserId == userId);
        if (!existing)
        {
            var entity = new CareRecipient
            {
                UserId = userId,
                FirstName = firstName,
                LastName = lastName,
                DateOfBirth = DateTime.MinValue,
                PrimaryDiagnosis = "نامشخص",
                CareLevel = CareLevel.Level1
            };
            _context.CareRecipients.Add(entity);
            await _context.SaveChangesAsync();
        }
    }

    public async Task RemovePatientFromListAsync(int patientId)
    {
        var entity = await _context.CareRecipients.FirstOrDefaultAsync(c => c.Id == patientId);
        if (entity == null)
        {
            throw new KeyNotFoundException("بیمار یافت نشد.");
        }

        if (string.IsNullOrEmpty(entity.UserId))
        {
            throw new InvalidOperationException("این بیمار به هیچ کاربری متصل نیست و از لیست حذف نمی‌شود.");
        }

        if (!entity.IsRemovedFromPatientsList)
        {
            entity.IsRemovedFromPatientsList = true;
            await _context.SaveChangesAsync();
        }
    }

    public async Task AddUserToPatientsListAsync(string userId, string firstName, string lastName)
    {
        // در صورت نبودن پرونده، ساخته می‌شود؛ سپس پرچم حذف از لیست برداشته می‌شود.
        await CreatePatientForUserAsync(userId, firstName, lastName);

        var rows = await _context.CareRecipients
            .Where(c => c.UserId == userId && c.IsRemovedFromPatientsList)
            .ToListAsync();

        if (rows.Count == 0)
        {
            return;
        }

        foreach (var row in rows)
        {
            row.IsRemovedFromPatientsList = false;
        }

        await _context.SaveChangesAsync();
    }

    public async Task<CurrentShiftNurseContactDto?> GetCurrentShiftNurseContactAsync(int patientId, string? caregiverId = null)
    {
        var patient = await GetPatientByIdAsync(patientId, caregiverId);
        if (patient == null)
        {
            return null;
        }

        var activeCaregiverByPatientId = await GetActiveCaregiverContactsByPatientIdsAsync(new List<int> { patientId });
        if (!activeCaregiverByPatientId.TryGetValue(patientId, out var caregiver))
        {
            return null;
        }

        return new CurrentShiftNurseContactDto(
            caregiver.CaregiverId,
            caregiver.CaregiverName,
            caregiver.PhoneNumber,
            caregiver.ShiftEndsAt
        );
    }

    public async Task<PatientDto> CreatePatientAsync(CreatePatientDto dto)
    {
        var entity = new CareRecipient
        {
            FirstName = dto.FirstName,
            LastName = dto.LastName,
            DateOfBirth = dto.DateOfBirth ?? DateTime.MinValue,
            PrimaryDiagnosis = dto.PrimaryDiagnosis,
            CurrentStatus = dto.CurrentStatus,
            CareLevel = (CareLevel)dto.CareLevel,
            MedicalHistory = dto.MedicalHistory ?? string.Empty,
            Needs = dto.Needs ?? string.Empty,
            Address = dto.Address ?? string.Empty
        };

        _context.CareRecipients.Add(entity);
        await _context.SaveChangesAsync();

        DateTime? profileDob = null;
        if (!string.IsNullOrEmpty(entity.UserId))
        {
            profileDob = await _context.PatientProfiles
                .Where(pp => pp.UserId == entity.UserId)
                .Select(pp => pp.DateOfBirth)
                .FirstOrDefaultAsync();
        }
        var effectiveDob = IsRealDateOfBirth(profileDob) ? profileDob : entity.DateOfBirth;

        var linkedUserId = entity.UserId ?? entity.FamilyMemberId;
        var rawRoles = new List<string>();
        if (!string.IsNullOrEmpty(linkedUserId))
        {
            var rolesByUserId = await GetRolesByUserIdsAsync(new[] { linkedUserId });
            if (rolesByUserId.TryGetValue(linkedUserId, out var r))
                rawRoles = r;
        }
        var resolvedRoles = ResolveDisplayRoles(rawRoles);
        var isFamilyLinked =
            (!string.IsNullOrEmpty(entity.FamilyMemberId) &&
             string.Equals(entity.FamilyMemberId, linkedUserId, StringComparison.Ordinal)) ||
            resolvedRoles.Any(r => string.Equals(r, Roles.PatientFamily, StringComparison.OrdinalIgnoreCase));
        var displayRole = GetDisplayRole(resolvedRoles, isFamilyLinked);

        return new PatientDto(
            entity.Id,
            entity.UserId,
            entity.FirstName,
            entity.LastName,
            NormalizeDateOfBirthForDto(effectiveDob),
            CalculateAge(effectiveDob),
            entity.PrimaryDiagnosis,
            entity.CurrentStatus,
            (int)entity.CareLevel,
            entity.ResponsibleNurseId,
            null,
            entity.MedicalHistory,
            entity.Needs,
            entity.Address,
            resolvedRoles,
            displayRole
        );
    }

    public async Task<PatientDto> UpdatePatientAdminInfoAsync(int id, UpdatePatientAdminInfoDto dto)
    {
        var entity = await _context.CareRecipients
            .Include(p => p.ResponsibleNurse)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (entity == null)
        {
            throw new KeyNotFoundException("Patient not found");
        }

        entity.PrimaryDiagnosis = dto.PrimaryDiagnosis;
        entity.CareLevel = (CareLevel)dto.CareLevel;
        entity.Needs = dto.SpecialNeeds ?? string.Empty;

        // فیلدهای اختیاری نمای کلی؛ فقط در صورت ارسال مقدار به‌روزرسانی می‌شوند تا سایر فراخوانی‌ها دست‌نخورده بمانند
        if (dto.MedicalHistory is not null)
        {
            entity.MedicalHistory = dto.MedicalHistory;
        }

        if (dto.Address is not null)
        {
            entity.Address = dto.Address;
        }

        await _context.SaveChangesAsync();

        var linkedUserId = entity.UserId ?? entity.FamilyMemberId;

        DateTime? profileDob = null;
        if (!string.IsNullOrEmpty(linkedUserId))
        {
            profileDob = await _context.PatientProfiles
                .Where(pp => pp.UserId == linkedUserId)
                .Select(pp => pp.DateOfBirth)
                .FirstOrDefaultAsync();
        }
        var effectiveDob = IsRealDateOfBirth(profileDob) ? profileDob : entity.DateOfBirth;

        var relevantUserIds = new[] { entity.UserId, entity.FamilyMemberId }
            .Where(uid => !string.IsNullOrEmpty(uid))
            .ToList();
        var rolesByUserId = await GetRolesByUserIdsAsync(relevantUserIds!);
        var rawRoles = linkedUserId != null && rolesByUserId.TryGetValue(linkedUserId, out var raw) ? raw : new List<string>();
        var resolvedRoles = ResolveDisplayRoles(rawRoles);
        var isFamilyLinked =
            (!string.IsNullOrEmpty(entity.FamilyMemberId) &&
             string.Equals(entity.FamilyMemberId, linkedUserId, StringComparison.Ordinal)) ||
            resolvedRoles.Any(r => string.Equals(r, Roles.PatientFamily, StringComparison.OrdinalIgnoreCase));
        var displayRole = GetDisplayRole(resolvedRoles, isFamilyLinked);

        return new PatientDto(
            entity.Id,
            entity.UserId,
            entity.FirstName,
            entity.LastName,
            NormalizeDateOfBirthForDto(effectiveDob),
            CalculateAge(effectiveDob),
            entity.PrimaryDiagnosis,
            entity.CurrentStatus,
            (int)entity.CareLevel,
            entity.ResponsibleNurseId,
            entity.ResponsibleNurse != null ? $"{entity.ResponsibleNurse.FirstName} {entity.ResponsibleNurse.LastName}" : null,
            entity.MedicalHistory,
            entity.Needs,
            entity.Address,
            resolvedRoles,
            displayRole
        );
    }

    public async Task<List<VitalSignDto>> GetVitalSignsAsync(int patientId)
    {
        return await _context.VitalSigns
            .Where(v => v.CareRecipientId == patientId)
            .Include(v => v.Recorder)
            .Include(v => v.PatientAcknowledgedBy)
            .OrderByDescending(v => v.MeasuredAt)
            .Select(v => new VitalSignDto(
                v.Id,
                v.RecordedAt,
                v.MeasuredAt,
                v.IsLateEntry,
                v.DelayReason,
                v.Note,
                v.Recorder != null ? $"{v.Recorder.FirstName} {v.Recorder.LastName}" : "Unknown",
                v.SystolicBloodPressure,
                v.DiastolicBloodPressure,
                v.MeanArterialPressure,
                v.PulseRate,
                v.RespiratoryRate,
                v.BodyTemperature,
                v.OxygenSaturation,
                v.BloodSugar,
                ToApiBloodSugarMeasurementType(v.BloodSugarMeasurementType),
                v.GlasgowComaScale,
                v.PatientAcknowledgedAt,
                v.PatientAcknowledgedBy != null ? $"{v.PatientAcknowledgedBy.FirstName} {v.PatientAcknowledgedBy.LastName}" : null,
                v.PatientAcknowledgementNote
            ))
            .ToListAsync();
    }

    /// <summary>
    /// محدوده‌های هشدار اختصاصی بیمار (در صورت وجود) برای سوارشدن روی محدوده‌های پیش‌فرض سیستم.
    /// حدود هشدار همیشه اعمال می‌شوند؛ حدود بحرانی تنها در صورت تأیید بالینی صریح،
    /// تا الزام «تأیید بالینی برای حدود بحرانی» نقض نشود.
    /// </summary>
    private async Task<IReadOnlyDictionary<AlertMetric, VitalSignAlertEvaluator.VitalRangeOverride>?> BuildVitalOverridesAsync(int careRecipientId)
    {
        var ranges = await _context.PatientBaselineRanges
            .AsNoTracking()
            .Where(r => r.CareRecipientId == careRecipientId)
            .ToListAsync();

        if (ranges.Count == 0)
        {
            return null;
        }

        var overrides = new Dictionary<AlertMetric, VitalSignAlertEvaluator.VitalRangeOverride>();
        foreach (var range in ranges)
        {
            overrides[range.Metric] = new VitalSignAlertEvaluator.VitalRangeOverride(
                WarningLow: range.AlertLower,
                WarningHigh: range.AlertUpper,
                CriticalLow: range.IsClinicallyApproved ? range.CriticalLower : null,
                CriticalHigh: range.IsClinicallyApproved ? range.CriticalUpper : null);
        }

        return overrides;
    }

    public async Task<AddVitalSignResultDto> AddVitalSignAsync(string recorderId, CreateVitalSignDto dto)
    {
        await _patientSelfServiceAccessService.EnsureFeatureSubmissionAllowedAsync(
            recorderId,
            dto.CareRecipientId,
            PatientSelfServiceFeatures.VitalSigns);

        var bloodSugarMeasurementType = ParseBloodSugarMeasurementType(dto.BloodSugarMeasurementType);
        if (dto.BloodSugar.HasValue && !bloodSugarMeasurementType.HasValue)
        {
            throw new ArgumentException("برای ثبت قند خون، نوع اندازه‌گیری الزامی است.");
        }

        if (!dto.BloodSugar.HasValue && !string.IsNullOrWhiteSpace(dto.BloodSugarMeasurementType))
        {
            throw new ArgumentException("نوع اندازه‌گیری قند خون فقط هنگام ثبت مقدار قند خون قابل ارسال است.");
        }

        // Calculate MAP
        var map = (double)(dto.SystolicBloodPressure + 2 * dto.DiastolicBloodPressure) / 3;

        // Check for late entry logic (e.g. > 1 hour difference)
        var isLate = false;
        if (DateTime.UtcNow.Subtract(dto.MeasuredAt).TotalMinutes > 60 && string.IsNullOrEmpty(dto.DelayReason))
        {
             isLate = true; // Flag it, even if reason is missing (though frontend should enforce reason)
        }
        else if (DateTime.UtcNow.Subtract(dto.MeasuredAt).TotalMinutes > 60)
        {
            isLate = true;
        }

        var entity = new VitalSign
        {
            CareRecipientId = dto.CareRecipientId,
            RecorderId = recorderId,
            RecordedAt = DateTime.UtcNow,
            MeasuredAt = dto.MeasuredAt,
            IsLateEntry = isLate,
            DelayReason = dto.DelayReason,
            Note = dto.Note,
            SystolicBloodPressure = dto.SystolicBloodPressure,
            DiastolicBloodPressure = dto.DiastolicBloodPressure,
            MeanArterialPressure = Math.Round(map, 1),
            PulseRate = dto.PulseRate,
            RespiratoryRate = dto.RespiratoryRate,
            BodyTemperature = dto.BodyTemperature,
            OxygenSaturation = dto.OxygenSaturation,
            BloodSugar = dto.BloodSugar,
            BloodSugarMeasurementType = bloodSugarMeasurementType,
            GlasgowComaScale = dto.GlasgowComaScale
        };

        _context.VitalSigns.Add(entity);
        await _context.SaveChangesAsync();

        // ارزیابی موتور هشدار ماژول «مرکز مدیریت هشدار و ارتباطات بیمار».
        // این فراخوانی افزودنی است و نباید فرآیند ثبت علائم حیاتی را تحت تأثیر قرار دهد.
        try
        {
            var metricValues = new Dictionary<AlertMetric, double>();
            if (entity.SystolicBloodPressure != 0) metricValues[AlertMetric.SystolicBloodPressure] = entity.SystolicBloodPressure;
            if (entity.DiastolicBloodPressure != 0) metricValues[AlertMetric.DiastolicBloodPressure] = entity.DiastolicBloodPressure;
            if (entity.MeanArterialPressure != 0) metricValues[AlertMetric.MeanArterialPressure] = entity.MeanArterialPressure;
            if (entity.PulseRate != 0) metricValues[AlertMetric.PulseRate] = entity.PulseRate;
            if (entity.RespiratoryRate != 0) metricValues[AlertMetric.RespiratoryRate] = entity.RespiratoryRate;
            if (entity.BodyTemperature != 0) metricValues[AlertMetric.BodyTemperature] = entity.BodyTemperature;
            if (entity.OxygenSaturation != 0) metricValues[AlertMetric.OxygenSaturation] = entity.OxygenSaturation;
            if (entity.BloodSugar is int bloodSugar && bloodSugar != 0) metricValues[AlertMetric.BloodSugar] = bloodSugar;
            if (entity.GlasgowComaScale is int gcs && gcs != 0) metricValues[AlertMetric.GlasgowComaScale] = gcs;

            if (metricValues.Count > 0)
            {
                await _alertEvaluationService.EvaluateAsync(new AlertEvaluationInput
                {
                    CareRecipientId = dto.CareRecipientId,
                    SourceType = AlertEventSourceType.VitalSign,
                    EventKey = "vital_sign",
                    OccurredAtUtc = DateTime.UtcNow,
                    ReferenceId = entity.Id.ToString(),
                    ActorUserId = recorderId,
                    MetricValues = metricValues
                });
            }
        }
        catch
        {
            // شکست ارزیابی هشدار نباید ثبت علائم حیاتی را ناموفق کند.
        }

        var patient = await _context.CareRecipients
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == dto.CareRecipientId);

        var patientName = patient == null
            ? dto.CareRecipientId.ToString()
            : $"{patient.FirstName} {patient.LastName}";

        var recentVitals = await _context.VitalSigns
            .AsNoTracking()
            .Where(v => v.CareRecipientId == dto.CareRecipientId)
            .OrderByDescending(v => v.MeasuredAt)
            .Take(3)
            .ToListAsync();

        var alerts = VitalSignAlertEvaluator.Evaluate(recentVitals, await BuildVitalOverridesAsync(dto.CareRecipientId));

        var recipients = new List<string> { recorderId };

        if (!string.IsNullOrWhiteSpace(patient?.ResponsibleNurseId))
        {
            recipients.Add(patient.ResponsibleNurseId);
        }

        if (!string.IsNullOrWhiteSpace(patient?.UserId))
        {
            recipients.Add(patient.UserId);
        }

        if (!string.IsNullOrWhiteSpace(patient?.FamilyMemberId))
        {
            recipients.Add(patient.FamilyMemberId);
        }

        if (alerts.Count == 0)
        {
            recipients = recipients
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .Distinct()
                .ToList();

            return new AddVitalSignResultDto(
                entity.Id,
                dto.CareRecipientId,
                entity.MeasuredAt,
                patientName,
                recipients,
                alerts
            );
        }

        var adminUserIds = await _context.Users
            .Join(_context.UserRoles, u => u.Id, ur => ur.UserId, (u, ur) => new { u.Id, ur.RoleId })
            .Join(_context.Roles, x => x.RoleId, r => r.Id, (x, r) => new { x.Id, r.Name })
            .Where(x => x.Name == Roles.Admin || x.Name == Roles.SuperAdmin || x.Name == Roles.Supervisor)
            .Select(x => x.Id)
            .Distinct()
            .ToListAsync();

        recipients.AddRange(adminUserIds);

        recipients = recipients
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct()
            .ToList();

        var severity = alerts.Max(a => a.Severity);
        var alertTitles = string.Join("، ", alerts.Select(a => a.Title).Take(3));
        var defaultTitle = severity == VitalAlertSeverity.Critical ? "هشدار فوری علائم حیاتی" : "هشدار علائم حیاتی";
        var link = $"/dashboard/patients/{dto.CareRecipientId}?tab=vitals";
        var eventConfig = await _notificationSettingsService.GetEventConfigurationAsync(NotificationEventKeys.VitalSignDanger);
        var configuredRoleRecipients = await _notificationSettingsService.GetRoleRecipientsAsync(NotificationEventKeys.VitalSignDanger);

        recipients.AddRange(configuredRoleRecipients.Select(x => x.UserId));
        recipients = recipients
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct()
            .ToList();

        var templateValues = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["PatientName"] = patientName,
            ["AlertTitles"] = alertTitles,
            ["AlertCount"] = alerts.Count.ToString(),
            ["MeasuredAt"] = entity.MeasuredAt.ToString("yyyy/MM/dd HH:mm")
        };

        var inAppTitle = RenderTemplate(eventConfig.InAppTitleTemplate, templateValues, defaultTitle);
        var inAppBody = RenderTemplate(eventConfig.InAppBodyTemplate, templateValues, $"{patientName}: {alertTitles}");
        var smsMessage = RenderTemplate(eventConfig.SmsTemplate, templateValues, $"{patientName}: {alertTitles}");
        var emailSubject = RenderTemplate(eventConfig.EmailSubjectTemplate, templateValues, defaultTitle);
        var emailBody = RenderTemplate(eventConfig.EmailBodyTemplate, templateValues, $"{patientName}: {alertTitles}");

        var users = await _context.Users
            .Where(u => recipients.Contains(u.Id))
            .Select(u => new { u.Id, u.Email, u.PhoneNumber })
            .ToListAsync();

        if (eventConfig.IsEnabled)
        {
            if (eventConfig.SendInApp)
            {
                foreach (var recipientId in recipients)
                {
                    await _userNotificationService.CreateNotificationAsync(
                        recipientId,
                        inAppTitle,
                        inAppBody,
                        NotificationType.Alert,
                        referenceId: entity.Id.ToString(),
                        link: link,
                        severity: severity.ToString(),
                        context: new NotificationSendContext
                        {
                            EventKey = NotificationEventKeys.VitalSignDanger,
                            EventDisplayName = eventConfig.DisplayName,
                            RecipientUserId = recipientId,
                            PatientId = dto.CareRecipientId,
                            ReferenceId = entity.Id.ToString(),
                            Severity = severity.ToString(),
                            Link = link
                        });
                }
            }

            if (eventConfig.SendSms)
            {
                var phones = users.Select(x => x.PhoneNumber)
                    .Concat(eventConfig.AdditionalPhones)
                    .Where(x => !string.IsNullOrWhiteSpace(x))
                    .Distinct()
                    .ToList();

                foreach (var phone in phones)
                {
                    await _notificationService.SendSmsAsync(
                        phone!,
                        smsMessage,
                        new NotificationSendContext
                        {
                            EventKey = NotificationEventKeys.VitalSignDanger,
                            EventDisplayName = eventConfig.DisplayName,
                            PatientId = dto.CareRecipientId,
                            ReferenceId = entity.Id.ToString(),
                            Severity = severity.ToString(),
                            Link = link
                        });
                }
            }

            if (eventConfig.SendEmail)
            {
                var emails = users.Select(x => x.Email)
                    .Concat(eventConfig.AdditionalEmails)
                    .Where(x => !string.IsNullOrWhiteSpace(x))
                    .Distinct()
                    .ToList();

                foreach (var email in emails)
                {
                    await _notificationService.SendEmailAsync(
                        email!,
                        emailSubject,
                        emailBody,
                        new NotificationSendContext
                        {
                            EventKey = NotificationEventKeys.VitalSignDanger,
                            EventDisplayName = eventConfig.DisplayName,
                            PatientId = dto.CareRecipientId,
                            ReferenceId = entity.Id.ToString(),
                            Severity = severity.ToString(),
                            Link = link
                        });
                }
            }
        }

        return new AddVitalSignResultDto(
            entity.Id,
            dto.CareRecipientId,
            entity.MeasuredAt,
            patientName,
            recipients,
            alerts
        );
    }

    private static BloodSugarMeasurementType? ParseBloodSugarMeasurementType(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        return value.Trim().ToLowerInvariant() switch
        {
            "fasting" => BloodSugarMeasurementType.Fasting,
            "random" => BloodSugarMeasurementType.Random,
            _ => throw new ArgumentException("نوع اندازه‌گیری قند خون نامعتبر است.")
        };
    }

    private static string? ToApiBloodSugarMeasurementType(BloodSugarMeasurementType? value)
    {
        return value switch
        {
            BloodSugarMeasurementType.Fasting => "fasting",
            BloodSugarMeasurementType.Random => "random",
            _ => null
        };
    }

    public async Task<VitalSignAcknowledgementResultDto> AcknowledgeVitalSignAsync(int patientId, int vitalSignId, string userId, AcknowledgeVitalSignDto dto)
    {
        var note = (dto.Note ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(note))
        {
            throw new ArgumentException("توضیح اقدام انجام‌شده الزامی است.");
        }

        var vital = await _context.VitalSigns
            .Include(v => v.PatientAcknowledgedBy)
            .FirstOrDefaultAsync(v => v.Id == vitalSignId && v.CareRecipientId == patientId);

        if (vital == null)
        {
            throw new KeyNotFoundException("رکورد علائم حیاتی یافت نشد.");
        }

        var vitalsDescending = await _context.VitalSigns
            .AsNoTracking()
            .Where(v => v.CareRecipientId == patientId)
            .OrderByDescending(v => v.MeasuredAt)
            .Take(10)
            .ToListAsync();

        var vitalIndex = vitalsDescending.FindIndex(v => v.Id == vitalSignId);
        if (vitalIndex < 0)
        {
            throw new KeyNotFoundException("رکورد علائم حیاتی یافت نشد.");
        }

        var relevantVitals = vitalsDescending
            .Skip(vitalIndex)
            .Take(3)
            .ToList();

        var alerts = VitalSignAlertEvaluator.Evaluate(relevantVitals, await BuildVitalOverridesAsync(patientId));
        if (alerts.Count == 0)
        {
            throw new InvalidOperationException("برای این رکورد هشدار فعالی وجود ندارد.");
        }

        vital.PatientAcknowledgedById = userId;
        vital.PatientAcknowledgedAt = DateTime.UtcNow;
        vital.PatientAcknowledgementNote = note;

        await _context.SaveChangesAsync();

        var ackUser = vital.PatientAcknowledgedBy;
        var ackUserName = ackUser != null ? $"{ackUser.FirstName} {ackUser.LastName}" : null;

        return new VitalSignAcknowledgementResultDto(
            vital.Id,
            vital.PatientAcknowledgedAt.Value,
            ackUserName,
            vital.PatientAcknowledgementNote
        );
    }

    public async Task<List<CareServiceDto>> GetCareServicesAsync(int patientId)
    {
        var services = await _context.CareServices
            .Where(s => s.CareRecipientId == patientId)
            .Include(s => s.Performer)
            .Include(s => s.ServiceDefinition)
            .Include(s => s.Notifications)
            .OrderByDescending(s => s.PerformedAt)
            .ToListAsync();

        return services.Select(s => new CareServiceDto(
            s.Id,
            s.PerformedAt,
            s.Performer != null ? $"{s.Performer.FirstName} {s.Performer.LastName}" : "Unknown",
            s.PerformerId,
            s.ServiceDefinitionId,
            s.ServiceDefinition.Title,
            s.ServiceDefinition.Category,
            s.Status,
            s.StartTime,
            s.EndTime,
            s.Description,
            s.Notes,
            s.ScheduledDate,
            s.ScheduledStartTime,
            s.ScheduledEndTime,
            s.Notifications?
                .OrderByDescending(n => n.CreatedAtUtc)
                .Select(n => new ServiceNotificationRecordDto
                {
                    Id = n.Id,
                    CareServiceId = n.CareServiceId,
                    Title = n.Title,
                    Message = n.Message,
                    EmailSubject = n.EmailSubject,
                    RecipientType = n.RecipientType,
                    RecipientUserId = n.RecipientUserId,
                    RecipientDisplayName = n.RecipientDisplayName,
                    RecipientRole = n.RecipientRole,
                    RecipientPhoneNumber = n.RecipientPhoneNumber,
                    RecipientEmail = n.RecipientEmail,
                    Channel = n.Channel,
                    Status = n.Status,
                    ScheduledSendAt = n.ScheduledSendAt,
                    SentAt = n.SentAt,
                    DeliveredAt = n.DeliveredAt,
                    ReadAt = n.ReadAt,
                    FailedAt = n.FailedAt,
                    ErrorMessage = n.ErrorMessage,
                    CreatedById = n.CreatedById,
                    CreatedAtUtc = n.CreatedAtUtc
                }).ToList()
        )).ToList();
    }

    public async Task AddCareServiceAsync(string performerId, CreateCareServiceDto dto)
    {
        // Use provided PerformerId if available (for Admin override), otherwise use logged-in user
        var finalPerformerId = !string.IsNullOrEmpty(dto.PerformerId) ? dto.PerformerId : performerId;

        var careRecipientExists = await _context.CareRecipients.AnyAsync(c => c.Id == dto.CareRecipientId);
        if (!careRecipientExists)
        {
            throw new ArgumentException("بیمار یافت نشد");
        }

        var serviceDefinitionExists = await _context.ServiceDefinitions.AnyAsync(d => d.Id == dto.ServiceDefinitionId && d.IsActive);
        if (!serviceDefinitionExists)
        {
            throw new ArgumentException("خدمت نامعتبر است");
        }

        // Validation: EndTime > StartTime
        if (dto.StartTime.HasValue && dto.EndTime.HasValue && dto.EndTime < dto.StartTime)
        {
            throw new ArgumentException("End time cannot be before start time");
        }

        // Validation: Overlap check for the same Performer
        if (dto.StartTime.HasValue && dto.EndTime.HasValue)
        {
            var overlap = await _context.CareServices
                .AnyAsync(s => s.PerformerId == finalPerformerId && 
                               s.StartTime.HasValue && s.EndTime.HasValue &&
                               s.StartTime < dto.EndTime && s.EndTime > dto.StartTime);
            
            if (overlap)
            {
                throw new InvalidOperationException("This performer has an overlapping service at this time.");
            }
        }

        var entity = new CareService
        {
            CareRecipientId = dto.CareRecipientId,
            PerformerId = finalPerformerId,
            ServiceDefinitionId = dto.ServiceDefinitionId,
            PerformedAt = dto.PerformedAt,
            ScheduledDate = dto.PerformedAt,
            ScheduledStartTime = dto.StartTime?.TimeOfDay ?? dto.PerformedAt.TimeOfDay,
            ScheduledEndTime = dto.EndTime?.TimeOfDay,
            StartTime = dto.StartTime,
            EndTime = dto.EndTime,
            Description = dto.Description,
            Notes = dto.Notes,
            Status = CareServiceStatus.Planned,
            CreatedAt = DateTime.UtcNow
        };

        _context.CareServices.Add(entity);
        await _context.SaveChangesAsync();

        await UpsertCareServiceRemindersAsync(entity, dto.ReminderOptions);

        if (dto.CustomNotifications is { Count: > 0 })
        {
            await _serviceNotificationDispatcher.DispatchCustomNotificationsAsync(
                entity.Id, dto.CustomNotifications, finalPerformerId);
        }
    }

    public async Task<int> UpdateCareServiceAsync(int serviceId, UpdateCareServiceDto dto)
    {
        var service = await _context.CareServices.FindAsync(serviceId);
        if (service == null) throw new KeyNotFoundException($"Service with ID {serviceId} not found.");

        // Determine the effective PerformerId (new one if provided, else existing)
        var effectivePerformerId = !string.IsNullOrEmpty(dto.PerformerId) ? dto.PerformerId : service.PerformerId;

        var serviceDefinitionExists = await _context.ServiceDefinitions.AnyAsync(d => d.Id == dto.ServiceDefinitionId && d.IsActive);
        if (!serviceDefinitionExists)
        {
            throw new ArgumentException("خدمت نامعتبر است");
        }

        // Validation: EndTime > StartTime
        if (dto.StartTime.HasValue && dto.EndTime.HasValue && dto.EndTime < dto.StartTime)
        {
            throw new ArgumentException("End time cannot be before start time");
        }

        // Validation: Overlap check for the effective Performer (excluding current service)
        if (dto.StartTime.HasValue && dto.EndTime.HasValue)
        {
            var overlap = await _context.CareServices
                .AnyAsync(s => s.PerformerId == effectivePerformerId && 
                               s.Id != serviceId && // Exclude self
                               s.StartTime.HasValue && s.EndTime.HasValue &&
                               s.StartTime < dto.EndTime && s.EndTime > dto.StartTime);
            
            if (overlap)
            {
                throw new InvalidOperationException("This performer has an overlapping service at this time.");
            }
        }

        if (!string.IsNullOrEmpty(dto.PerformerId)) service.PerformerId = dto.PerformerId;
        service.ServiceDefinitionId = dto.ServiceDefinitionId;
        service.PerformedAt = dto.PerformedAt;
        service.ScheduledDate = dto.PerformedAt;
        service.ScheduledStartTime = dto.StartTime?.TimeOfDay ?? dto.PerformedAt.TimeOfDay;
        service.ScheduledEndTime = dto.EndTime?.TimeOfDay;
        service.StartTime = dto.StartTime;
        service.EndTime = dto.EndTime;
        service.Description = dto.Description;
        service.Notes = dto.Notes;
        service.Status = dto.Status;
        service.UpdatedAt = DateTime.UtcNow;

        _context.CareServices.Update(service);
        await _context.SaveChangesAsync();

        if (dto.Status != CareServiceStatus.Planned)
        {
            await DeleteCareServiceRemindersAsync(service.Id);
        }
        else
        {
            if (dto.ReminderOptions != null)
            {
                await UpsertCareServiceRemindersAsync(service, dto.ReminderOptions);
            }
        }

        if (dto.CustomNotifications is { Count: > 0 })
        {
            await _serviceNotificationDispatcher.DispatchCustomNotificationsAsync(
                service.Id, dto.CustomNotifications, service.PerformerId);
        }

        return service.CareRecipientId;
    }

    public async Task<int> DeleteCareServiceAsync(int serviceId)
    {
        var service = await _context.CareServices.FindAsync(serviceId);
        if (service == null) throw new KeyNotFoundException($"Service with ID {serviceId} not found.");

        await DeleteCareServiceRemindersAsync(service.Id);

        var careRecipientId = service.CareRecipientId;
        _context.CareServices.Remove(service);
        await _context.SaveChangesAsync();
        
        return careRecipientId;
    }

    private async Task UpsertCareServiceRemindersAsync(CareService service, CareServiceReminderOptionsDto? options)
    {
        await DeleteCareServiceRemindersAsync(service.Id);

        if (options == null || !options.Enabled)
        {
            return;
        }

        var serviceTime = service.StartTime ?? service.PerformedAt;
        var now = DateTime.UtcNow;

        var recipient = await _context.CareRecipients
            .AsNoTracking()
            .Where(c => c.Id == service.CareRecipientId)
            .Select(c => new
            {
                c.UserId,
                c.FamilyMemberId,
                c.ResponsibleNurseId,
                c.FirstName,
                c.LastName
            })
            .FirstAsync();

        var scheduledTimes = new List<DateTime>();

        if (options.DayBefore)
        {
            scheduledTimes.Add(serviceTime.AddDays(-1));
        }

        if (options.HoursBefore.HasValue && options.HoursBefore.Value > 0)
        {
            scheduledTimes.Add(serviceTime.AddHours(-options.HoursBefore.Value));
        }

        scheduledTimes = scheduledTimes
            .Select(t => t.Kind == DateTimeKind.Utc ? t : t.ToUniversalTime())
            .Distinct()
            .Where(t => t > now)
            .OrderBy(t => t)
            .ToList();

        if (!scheduledTimes.Any())
        {
            return;
        }

        var reminderTemplates = new List<(string? TargetUserId, bool NotifyAdmin, bool SendSms, bool SendInApp)>();

        if (options.SmsToPatient || options.InAppToPatient)
        {
            var targetUserId = recipient.UserId ?? recipient.FamilyMemberId;
            reminderTemplates.Add((targetUserId, false, options.SmsToPatient, options.InAppToPatient));
        }

        if (options.SmsToSupervisor || options.InAppToSupervisor)
        {
            reminderTemplates.Add((recipient.ResponsibleNurseId, false, options.SmsToSupervisor, options.InAppToSupervisor));
        }

        if (options.SmsToPerformer || options.InAppToPerformer)
        {
            reminderTemplates.Add((service.PerformerId, false, options.SmsToPerformer, options.InAppToPerformer));
        }

        if (options.SmsToAdmin || options.InAppToAdmin)
        {
            reminderTemplates.Add((null, true, options.SmsToAdmin, options.InAppToAdmin));
        }

        reminderTemplates = reminderTemplates
            .Where(t => (t.NotifyAdmin || !string.IsNullOrWhiteSpace(t.TargetUserId)) && (t.SendSms || t.SendInApp))
            .Distinct()
            .ToList();

        if (!reminderTemplates.Any())
        {
            return;
        }

        var note = options.Note ?? string.Empty;

        var reminders = new List<ServiceReminder>();
        foreach (var scheduledTime in scheduledTimes)
        {
            foreach (var template in reminderTemplates)
            {
                reminders.Add(new ServiceReminder
                {
                    CareRecipientId = service.CareRecipientId,
                    ServiceDefinitionId = service.ServiceDefinitionId,
                    CareServiceId = service.Id,
                    TargetUserId = template.TargetUserId,
                    ScheduledTime = scheduledTime,
                    Note = note,
                    NotifyPatient = false,
                    NotifyAdmin = template.NotifyAdmin,
                    NotifySupervisor = false,
                    SendSms = template.SendSms,
                    SendEmail = false,
                    SendInApp = template.SendInApp,
                    IsSent = false
                });
            }
        }

        var deduped = reminders
            .GroupBy(r => new { r.CareServiceId, r.ScheduledTime, r.TargetUserId, r.NotifyAdmin })
            .Select(g =>
            {
                var first = g.First();
                first.SendSms = g.Any(x => x.SendSms);
                first.SendInApp = g.Any(x => x.SendInApp);
                if (string.IsNullOrWhiteSpace(first.Note))
                {
                    first.Note = g.Select(x => x.Note).FirstOrDefault(x => !string.IsNullOrWhiteSpace(x)) ?? string.Empty;
                }
                return first;
            })
            .ToList();

        _context.ServiceReminders.AddRange(deduped);
        await _context.SaveChangesAsync();
    }

    private async Task DeleteCareServiceRemindersAsync(int careServiceId)
    {
        var existing = await _context.ServiceReminders
            .Where(r => r.CareServiceId == careServiceId)
            .ToListAsync();

        if (existing.Count == 0)
        {
            return;
        }

        _context.ServiceReminders.RemoveRange(existing);
        await _context.SaveChangesAsync();
    }

    public async Task<List<NursingReportDto>> GetNursingReportsAsync(int patientId, string? currentUserId = null, IReadOnlyList<string>? currentUserRoles = null, bool canEditAny = false, bool canDeleteAny = false)
    {
        var isCaregiver = currentUserRoles != null && currentUserRoles.Any(r =>
            r == Roles.Nurse || r == Roles.AssistantNurse ||
            r == Roles.Physiotherapist || r == Roles.ElderlyCareAssistant);

        var query = _context.NursingReports
            .Where(r => r.CareRecipientId == patientId);

        // پرستار/مراقب تنها گزارش‌هایی را می‌بیند که خودش ثبت کرده است.
        if (isCaregiver && !string.IsNullOrWhiteSpace(currentUserId))
        {
            query = query.Where(r => r.AuthorId == currentUserId);
        }

        var reports = await query
            .Include(r => r.Author)
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.Id)
            .ToListAsync();

        if (reports.Count == 0)
            return new List<NursingReportDto>();

        var nowUtc = DateTimeOffset.UtcNow;

        return reports.Select(r =>
        {
            bool canEdit;
            if (canEditAny)
            {
                canEdit = true;
            }
            else if (isCaregiver && !string.IsNullOrWhiteSpace(currentUserId))
            {
                // فقط گزارشِ خودِ پرستار و تنها تا یک ساعت پس از پایان شیفتِ ثبت گزارش قابل ویرایش است.
                canEdit =
                    r.AuthorId == currentUserId &&
                    NursingReportEditPolicy.IsWithinEditWindow(r.Shift, r.CreatedAt, nowUtc);
            }
            else
            {
                canEdit = false;
            }

            return new NursingReportDto(
                r.Id,
                r.CreatedAt,
                r.Author != null ? $"{r.Author.FirstName} {r.Author.LastName}" : "Unknown",
                r.AuthorId,
                r.Shift,
                r.Content,
                canEdit,
                canDeleteAny
            );
        }).ToList();
    }

    public async Task AddNursingReportAsync(string authorId, CreateNursingReportDto dto)
    {
        await _patientSelfServiceAccessService.EnsureFeatureSubmissionAllowedAsync(
            authorId,
            dto.CareRecipientId,
            PatientSelfServiceFeatures.MedicationKardex);

        var entity = new NursingReport
        {
            CareRecipientId = dto.CareRecipientId,
            AuthorId = authorId,
            CreatedAt = DateTime.UtcNow,
            Shift = dto.Shift,
            Content = dto.Content
        };

        _context.NursingReports.Add(entity);
        await _context.SaveChangesAsync();
    }

    private async Task<List<int>> GetValidPatientIdsForCaregiverAsync(string caregiverId)
    {
        var nowUtc = DateTimeOffset.UtcNow;
        var iranTz = ResolveIranTimeZone();

        var assignments = await _context.CareAssignments
            .Where(a => a.CaregiverId == caregiverId && a.Status == AssignmentStatus.Active)
            .ToListAsync();

        return assignments
            .Where(a => IsAssignmentActiveNow(a, nowUtc, iranTz))
            .Select(a => a.PatientId)
            .Distinct()
            .ToList();
    }

    private async Task<Dictionary<int, (string CaregiverId, string CaregiverName)>> GetActiveCaregiversByPatientIdsAsync(List<int> patientIds)
    {
        var contacts = await GetActiveCaregiverContactsByPatientIdsAsync(patientIds);
        return contacts.ToDictionary(
            x => x.Key,
            x => (x.Value.CaregiverId, x.Value.CaregiverName)
        );
    }

    private async Task<Dictionary<int, ActiveCaregiverContact>> GetActiveCaregiverContactsByPatientIdsAsync(List<int> patientIds)
    {
        if (patientIds.Count == 0) return new Dictionary<int, ActiveCaregiverContact>();

        var nowUtc = DateTimeOffset.UtcNow;
        var iranTz = ResolveIranTimeZone();

        var assignments = await _context.CareAssignments
            .Where(a => patientIds.Contains(a.PatientId) && a.Status == AssignmentStatus.Active)
            .ToListAsync();

        var validAssignments = assignments
            .Where(a => IsAssignmentActiveNow(a, nowUtc, iranTz))
            .GroupBy(a => a.PatientId)
            .Select(g =>
            {
                var primary = g.Where(x => x.IsPrimaryCaregiver).OrderByDescending(x => x.StartDate).FirstOrDefault();
                var selected = primary ?? g.OrderByDescending(x => x.StartDate).First();
                return new
                {
                    PatientId = g.Key,
                    selected.CaregiverId,
                    ShiftEndsAt = ComputeActiveShiftEnd(selected, nowUtc, iranTz)
                };
            })
            .ToList();

        var caregiverIds = validAssignments.Select(x => x.CaregiverId).Distinct().ToList();

        var caregivers = await _context.Users
            .Where(u => caregiverIds.Contains(u.Id))
            .Select(u => new { u.Id, u.FirstName, u.LastName, u.PhoneNumber })
            .ToListAsync();

        var caregiverById = caregivers.ToDictionary(
            x => x.Id,
            x => (Name: $"{x.FirstName} {x.LastName}", x.PhoneNumber)
        );

        return validAssignments
            .Where(x => caregiverById.ContainsKey(x.CaregiverId))
            .ToDictionary(
                x => x.PatientId,
                x => new ActiveCaregiverContact(
                    x.CaregiverId,
                    caregiverById[x.CaregiverId].Name,
                    caregiverById[x.CaregiverId].PhoneNumber,
                    x.ShiftEndsAt
                )
            );
    }

    private static TimeZoneInfo ResolveIranTimeZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Iran Standard Time");
        }
        catch
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Asia/Tehran");
        }
    }

    private static bool IsAssignmentActiveNow(CareAssignment assignment, DateTimeOffset nowUtc, TimeZoneInfo iranTz)
    {
        var nowIran = TimeZoneInfo.ConvertTime(nowUtc, iranTz);
        var startIran = TimeZoneInfo.ConvertTime(assignment.StartDate, iranTz);
        var endIran = assignment.EndDate.HasValue ? TimeZoneInfo.ConvertTime(assignment.EndDate.Value, iranTz) : (DateTimeOffset?)null;

        if (assignment.AssignmentType == AssignmentType.ShiftBased && assignment.ShiftSlot.HasValue)
        {
            if (assignment.ShiftSlot.Value == ShiftSlot.None)
            {
                if (nowIran < startIran) return false;
                if (endIran.HasValue && nowIran > endIran.Value.AddHours(1)) return false;
                return true;
            }

            var datesToCheck = new[] { nowIran.Date, nowIran.Date.AddDays(-1) };

            foreach (var date in datesToCheck)
            {
                if (date < startIran.Date) continue;
                if (endIran.HasValue && date > endIran.Value.Date) continue;

                var offset = iranTz.GetUtcOffset(new DateTime(date.Year, date.Month, date.Day));
                var shiftStart = new DateTimeOffset(date.Year, date.Month, date.Day, 0, 0, 0, offset);
                var shiftEnd = shiftStart;

                switch (assignment.ShiftSlot.Value)
                {
                    case ShiftSlot.Morning:
                        shiftStart = shiftStart.AddHours(7);
                        shiftEnd = shiftStart.AddHours(6);
                        break;
                    case ShiftSlot.Evening:
                        shiftStart = shiftStart.AddHours(13);
                        shiftEnd = shiftStart.AddHours(6);
                        break;
                    case ShiftSlot.Night:
                        shiftStart = shiftStart.AddHours(19);
                        shiftEnd = shiftStart.AddHours(12);
                        break;
                    case ShiftSlot.Long:
                        shiftStart = shiftStart.AddHours(7);
                        shiftEnd = shiftStart.AddHours(12);
                        break;
                    case ShiftSlot.TwentyFourHour:
                        shiftStart = shiftStart.AddHours(7);
                        shiftEnd = shiftStart.AddHours(24);
                        break;
                }

                if (nowIran >= shiftStart && nowIran <= shiftEnd.AddHours(1))
                {
                    return true;
                }
            }

            return false;
        }

        if (nowIran < startIran) return false;
        if (endIran.HasValue && nowIran > endIran.Value.AddHours(1)) return false;
        return true;
    }

    /// <summary>
    /// پایان شیفت/تخصیص فعالِ جاری را برمی‌گرداند (برای نمایش «ساعت پایان شیفت پرستار»).
    /// برای تخصیص مبتنی بر شیفت، پایان همان بازه ساعتی؛ در غیر این صورت پایان صریح تخصیص.
    /// اگر پایان قابل‌تعیین نباشد <c>null</c> برمی‌گردد.
    /// </summary>
    private static DateTimeOffset? ComputeActiveShiftEnd(CareAssignment assignment, DateTimeOffset nowUtc, TimeZoneInfo iranTz)
    {
        var nowIran = TimeZoneInfo.ConvertTime(nowUtc, iranTz);
        var startIran = TimeZoneInfo.ConvertTime(assignment.StartDate, iranTz);
        var endIran = assignment.EndDate.HasValue ? TimeZoneInfo.ConvertTime(assignment.EndDate.Value, iranTz) : (DateTimeOffset?)null;

        if (assignment.AssignmentType == AssignmentType.ShiftBased && assignment.ShiftSlot.HasValue)
        {
            if (assignment.ShiftSlot.Value == ShiftSlot.None)
            {
                return endIran;
            }

            var datesToCheck = new[] { nowIran.Date, nowIran.Date.AddDays(-1) };

            foreach (var date in datesToCheck)
            {
                if (date < startIran.Date) continue;
                if (endIran.HasValue && date > endIran.Value.Date) continue;

                var offset = iranTz.GetUtcOffset(new DateTime(date.Year, date.Month, date.Day));
                var shiftStart = new DateTimeOffset(date.Year, date.Month, date.Day, 0, 0, 0, offset);
                var shiftEnd = shiftStart;

                switch (assignment.ShiftSlot.Value)
                {
                    case ShiftSlot.Morning:
                        shiftStart = shiftStart.AddHours(7);
                        shiftEnd = shiftStart.AddHours(6);
                        break;
                    case ShiftSlot.Evening:
                        shiftStart = shiftStart.AddHours(13);
                        shiftEnd = shiftStart.AddHours(6);
                        break;
                    case ShiftSlot.Night:
                        shiftStart = shiftStart.AddHours(19);
                        shiftEnd = shiftStart.AddHours(12);
                        break;
                    case ShiftSlot.Long:
                        shiftStart = shiftStart.AddHours(7);
                        shiftEnd = shiftStart.AddHours(12);
                        break;
                    case ShiftSlot.TwentyFourHour:
                        shiftStart = shiftStart.AddHours(7);
                        shiftEnd = shiftStart.AddHours(24);
                        break;
                }

                if (nowIran >= shiftStart && nowIran <= shiftEnd.AddHours(1))
                {
                    return endIran.HasValue && endIran.Value < shiftEnd ? endIran.Value : shiftEnd;
                }
            }

            return endIran;
        }

        return endIran;
    }

    /// <summary>
    /// Maps an assignment's shift slot to the report shift string ("Morning"/"Evening"/"Night").
    /// Returns null for broad/non-shift-specific slots (None/Long/TwentyFourHour),
    /// meaning the caregiver is on a long or non-specific assignment.
    /// </summary>
    private static string? MapShiftSlotToReportShift(ShiftSlot? slot)
    {
        return slot switch
        {
            ShiftSlot.Morning => "Morning",
            ShiftSlot.Evening => "Evening",
            ShiftSlot.Night => "Night",
            _ => null
        };
    }

    public async Task<bool> IsCaregiverAssignedToPatientNowAsync(string caregiverId, int patientId)
    {
        if (string.IsNullOrWhiteSpace(caregiverId)) return false;

        var nowUtc = DateTimeOffset.UtcNow;
        var iranTz = ResolveIranTimeZone();

        var assignments = await _context.CareAssignments
            .Where(a => a.CaregiverId == caregiverId && a.PatientId == patientId && a.Status == AssignmentStatus.Active)
            .ToListAsync();

        return assignments.Any(a => IsAssignmentActiveNow(a, nowUtc, iranTz));
    }

    public async Task<IReadOnlyList<int>> GetActiveAssignedPatientIdsAsync(string caregiverId)
    {
        if (string.IsNullOrWhiteSpace(caregiverId)) return Array.Empty<int>();
        return await GetValidPatientIdsForCaregiverAsync(caregiverId);
    }

    public async Task<string?> GetCaregiverCurrentShiftForPatientAsync(string caregiverId, int patientId)
    {
        if (string.IsNullOrWhiteSpace(caregiverId)) return null;

        var nowUtc = DateTimeOffset.UtcNow;
        var iranTz = ResolveIranTimeZone();

        var assignments = await _context.CareAssignments
            .Where(a => a.CaregiverId == caregiverId && a.PatientId == patientId && a.Status == AssignmentStatus.Active)
            .ToListAsync();

        var active = assignments
            .Where(a => IsAssignmentActiveNow(a, nowUtc, iranTz))
            .OrderByDescending(a => a.StartDate)
            .FirstOrDefault();

        return active == null ? null : MapShiftSlotToReportShift(active.ShiftSlot);
    }

    private static readonly PersianCalendar PersianCal = new();

    private static bool IsRealDateOfBirth(DateTime? dateOfBirth)
    {
        if (!dateOfBirth.HasValue) return false;
        var dob = dateOfBirth.Value;
        if (dob.Year < 1900) return false;
        if (dob == DateTime.MinValue) return false;
        try
        {
            var jalaliYear = PersianCal.GetYear(dob);
            var jalaliMonth = PersianCal.GetMonth(dob);
            var jalaliDay = PersianCal.GetDayOfMonth(dob);
            if (jalaliYear == 1345 && jalaliMonth == 7 && jalaliDay == 13) return false;
        }
        catch
        {
        }
        return true;
    }

    private static DateTime? NormalizeDateOfBirthForDto(DateTime? dateOfBirth)
    {
        return IsRealDateOfBirth(dateOfBirth) ? dateOfBirth : null;
    }

    private static int? CalculateAge(DateTime? dateOfBirth)
    {
        if (!IsRealDateOfBirth(dateOfBirth)) return null;
        var dob = dateOfBirth.Value;
        var today = DateTime.Today;
        var age = today.Year - dob.Year;
        if (dob.Date > today.AddYears(-age)) age--;
        return age;
    }

    private static string RenderTemplate(string template, IReadOnlyDictionary<string, string> values, string fallback)
    {
        if (string.IsNullOrWhiteSpace(template))
        {
            return fallback;
        }

        var output = template;
        foreach (var item in values)
        {
            output = output.Replace($"{{{item.Key}}}", item.Value, StringComparison.OrdinalIgnoreCase);
        }

        return output;
    }
}
