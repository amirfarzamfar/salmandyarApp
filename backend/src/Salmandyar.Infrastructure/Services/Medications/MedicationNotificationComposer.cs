using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Medications;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.Services.Medications;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Medications;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Infrastructure.Services.Organizations;

namespace Salmandyar.Infrastructure.Services.Medications;

/// <summary>
/// Resolves real recipients and renders notification previews for the
/// medication-notification composer. All contact data is sourced from the
/// database. Mirrors <c>ServiceNotificationComposer</c> while staying fully
/// isolated from the patient-service notification pipeline.
/// </summary>
public class MedicationNotificationComposer : IMedicationNotificationComposer
{
    private readonly ApplicationDbContext _context;
    private readonly INotificationSettingsService _notificationSettingsService;
    private readonly IPatientService _patientService;

    public MedicationNotificationComposer(
        ApplicationDbContext context,
        INotificationSettingsService notificationSettingsService,
        IPatientService patientService)
    {
        _context = context;
        _notificationSettingsService = notificationSettingsService;
        _patientService = patientService;
    }

    public async Task<ServiceNotificationRecipientCandidatesDto> GetRecipientCandidatesAsync(
        int? careRecipientId = null,
        int? medicationId = null,
        CancellationToken cancellationToken = default)
    {
        var result = new ServiceNotificationRecipientCandidatesDto();

        PatientMedication? medication = null;
        if (medicationId is > 0)
        {
            medication = await _context.PatientMedications
                .AsNoTracking()
                .Include(m => m.CareRecipient).ThenInclude(cr => cr.User)
                .Include(m => m.CareRecipient).ThenInclude(cr => cr.FamilyMember)
                .FirstOrDefaultAsync(m => m.Id == medicationId, cancellationToken);

            if (medication != null)
            {
                careRecipientId ??= medication.CareRecipientId;
                result.ServiceTitle = medication.Name;
                result.ServiceScheduledAtUtc = MedicationNotificationDispatcher.ResolveMedicationStartUtc(medication);
            }
        }

        CareRecipient? patient = null;
        if (careRecipientId is > 0)
        {
            patient = await _context.CareRecipients
                .AsNoTracking()
                .Include(cr => cr.User)
                .Include(cr => cr.FamilyMember)
                .Include(cr => cr.ResponsibleNurse)
                .FirstOrDefaultAsync(cr => cr.Id == careRecipientId, cancellationToken);
        }

        if (patient == null && medication?.CareRecipient != null)
        {
            patient = medication.CareRecipient;
        }

        if (patient != null)
        {
            if (string.IsNullOrWhiteSpace(result.ServiceTitle))
            {
                result.ServiceTitle = "دارو";
            }

            result.Patient = BuildPatientCandidate(patient);
            if (result.Patient == null)
            {
                result.Warnings.Add("اطلاعات تماس بیمار ثبت نشده است.");
            }

            result.PatientFamily = BuildFamilyCandidate(patient);
            if (result.PatientFamily == null)
            {
                result.Warnings.Add("شماره تماس خانواده بیمار ثبت نشده است.");
            }
            else if (!result.PatientFamily.HasPhone && !result.PatientFamily.HasEmail)
            {
                result.Warnings.Add("اطلاعات تماس خانواده بیمار (شماره موبایل یا ایمیل) ثبت نشده است.");
            }

            // Responsible nurse is the medication-analogue of an assigned provider.
            if (patient.ResponsibleNurse != null)
            {
                var nurseRoles = await LoadRolesAsync(new[] { patient.ResponsibleNurse.Id }, cancellationToken);
                result.AssignedProviders.Add(BuildCandidate(
                    patient.ResponsibleNurse,
                    ServiceNotificationRecipientType.Nurse,
                    nurseRoles.TryGetValue(patient.ResponsibleNurse.Id, out var r) ? r.FirstOrDefault() : null,
                    isAssignedProvider: true));
            }

            // پرستار شیفت جاری بیمار (از تخصیص‌های فعال) نیز به‌عنوان گیرندهٔ «پرستار»
            // نمایش داده می‌شود — نه در گروه مدیران.
            var shiftNurse = await _patientService.GetCurrentShiftNurseContactAsync(patient.Id);
            if (shiftNurse != null &&
                result.AssignedProviders.All(c => !string.Equals(c.UserId, shiftNurse.CaregiverId, StringComparison.OrdinalIgnoreCase)))
            {
                var shiftNurseUser = await _context.Users.AsNoTracking()
                    .FirstOrDefaultAsync(u => u.Id == shiftNurse.CaregiverId, cancellationToken);

                result.AssignedProviders.Add(new ServiceNotificationRecipientCandidateDto
                {
                    Key = $"user:{shiftNurse.CaregiverId}",
                    Name = shiftNurse.FullName,
                    Role = ServiceNotificationFormatting.GetRoleLabel(Roles.Nurse),
                    RecipientType = ServiceNotificationRecipientType.Nurse,
                    UserId = shiftNurse.CaregiverId,
                    PhoneNumber = shiftNurse.PhoneNumber,
                    Email = shiftNurseUser?.Email,
                    HasPhone = !string.IsNullOrWhiteSpace(shiftNurse.PhoneNumber),
                    HasEmail = !string.IsNullOrWhiteSpace(shiftNurseUser?.Email),
                    IsAssignedProvider = true
                });
            }
        }

        // Admins / managers.
        result.Admins.AddRange(await LoadUsersByRolesAsync(
            new[] { Roles.SuperAdmin, Roles.Admin, Roles.Manager },
            ServiceNotificationRecipientType.Other,
            cancellationToken));

        // Supervisors.
        result.Supervisors.AddRange(await LoadUsersByRolesAsync(
            new[] { Roles.Supervisor },
            ServiceNotificationRecipientType.Supervisor,
            cancellationToken));

        // مخاطبان سازمانی بیمار (مالک/مدیر/سوپروایزر سازمان) — علاوه بر مخاطبان فعلی.
        if (careRecipientId is > 0)
        {
            var orgRecipients = await OrganizationRecipientResolver.GetPatientOrganizationRecipientsAsync(
                _context, careRecipientId.Value, cancellationToken);

            foreach (var org in orgRecipients)
            {
                var isSupervisor = org.Kind == OrganizationRecipientResolver.OrganizationRecipientKind.Supervisor;
                var candidate = new ServiceNotificationRecipientCandidateDto
                {
                    Key = $"user:{org.UserId}",
                    Name = org.FullName,
                    Role = org.RoleLabel,
                    RecipientType = isSupervisor
                        ? ServiceNotificationRecipientType.Supervisor
                        : ServiceNotificationRecipientType.Other,
                    UserId = org.UserId,
                    PhoneNumber = org.PhoneNumber,
                    Email = org.Email,
                    HasPhone = !string.IsNullOrWhiteSpace(org.PhoneNumber),
                    HasEmail = !string.IsNullOrWhiteSpace(org.Email)
                };

                var target = isSupervisor ? result.Supervisors : result.Admins;
                if (target.All(c => !string.Equals(c.UserId, candidate.UserId, StringComparison.OrdinalIgnoreCase)))
                {
                    target.Add(candidate);
                }
            }
        }

        return result;
    }

    public async Task<ServiceNotificationPreviewDto> PreviewAsync(
        MedicationNotificationPreviewRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var eventKey = string.IsNullOrWhiteSpace(request.EventKey)
            ? NotificationEventKeys.MedicationNotification
            : request.EventKey!;

        NotificationEventConfigurationDto? config = null;
        try
        {
            config = await _notificationSettingsService.GetEventConfigurationAsync(eventKey);
        }
        catch
        {
            config = null;
        }

        var channels = request.Channels?.Distinct().ToList() ?? new List<ServiceNotificationChannel>();
        if (channels.Count == 0)
        {
            channels.Add(ServiceNotificationChannel.InApp);
        }

        var patientName = string.Empty;
        var medicationName = string.Empty;
        DateTime? medicationStartUtc = null;

        if (request.MedicationId is > 0)
        {
            var medication = await _context.PatientMedications
                .AsNoTracking()
                .Include(m => m.CareRecipient)
                .FirstOrDefaultAsync(m => m.Id == request.MedicationId.Value, cancellationToken);

            if (medication != null)
            {
                patientName = $"{medication.CareRecipient?.FirstName} {medication.CareRecipient?.LastName}".Trim();
                medicationName = medication.Name;
                medicationStartUtc = MedicationNotificationDispatcher.ResolveMedicationStartUtc(medication);
            }
        }
        else if (request.CareRecipientId is > 0)
        {
            var patient = await _context.CareRecipients
                .AsNoTracking()
                .FirstOrDefaultAsync(cr => cr.Id == request.CareRecipientId.Value, cancellationToken);
            if (patient != null)
            {
                patientName = $"{patient.FirstName} {patient.LastName}".Trim();
            }
        }

        var values = BuildTemplateValues(
            patientName,
            medicationName,
            medicationStartUtc,
            request.Note,
            request.CustomTitle,
            request.CustomMessage);

        var preview = new ServiceNotificationPreviewDto
        {
            EventKey = config?.EventKey ?? eventKey,
            EventDisplayName = config?.DisplayName
        };

        foreach (var channel in channels)
        {
            var content = ServiceNotificationFormatting.ResolveContent(
                config,
                channel,
                request.CustomTitle,
                request.CustomMessage,
                request.EmailSubject,
                values);

            preview.Channels.Add(new ServiceNotificationChannelPreviewDto
            {
                Channel = channel,
                Title = content.Title,
                Subject = content.Subject,
                Body = content.Body,
                IsConfigured = content.IsConfigured,
                Warning = content.IsConfigured
                    ? null
                    : "قالب این رویداد تعریف نشده است؛ عنوان یا متن سفارشی وارد کنید."
            });
        }

        return preview;
    }

    private async Task<List<ServiceNotificationRecipientCandidateDto>> LoadUsersByRolesAsync(
        IEnumerable<string> roleNames,
        ServiceNotificationRecipientType recipientType,
        CancellationToken cancellationToken)
    {
        var names = roleNames.ToList();

        var roleIds = await _context.Roles
            .AsNoTracking()
            .Where(r => r.Name != null && names.Contains(r.Name))
            .Select(r => r.Id)
            .ToListAsync(cancellationToken);

        if (roleIds.Count == 0) return new List<ServiceNotificationRecipientCandidateDto>();

        var userIds = await _context.UserRoles
            .AsNoTracking()
            .Where(ur => roleIds.Contains(ur.RoleId))
            .Select(ur => ur.UserId)
            .Distinct()
            .ToListAsync(cancellationToken);

        if (userIds.Count == 0) return new List<ServiceNotificationRecipientCandidateDto>();

        var users = await _context.Users
            .AsNoTracking()
            .Where(u => userIds.Contains(u.Id) && u.IsActive)
            .ToListAsync(cancellationToken);

        var roles = await LoadRolesAsync(users.Select(u => u.Id), cancellationToken);

        return users
            .Select(u => BuildCandidate(
                u,
                recipientType,
                roles.TryGetValue(u.Id, out var r) ? r.FirstOrDefault() : null,
                isAssignedProvider: false))
            .OrderBy(c => c.Name)
            .ToList();
    }

    private async Task<Dictionary<string, List<string>>> LoadRolesAsync(
        IEnumerable<string> userIds,
        CancellationToken cancellationToken)
    {
        var ids = userIds.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().ToList();
        if (ids.Count == 0) return new Dictionary<string, List<string>>();

        var query =
            from ur in _context.UserRoles.AsNoTracking()
            join r in _context.Roles.AsNoTracking() on ur.RoleId equals r.Id
            where ids.Contains(ur.UserId)
            select new { ur.UserId, r.Name };

        var rows = await query.ToListAsync(cancellationToken);

        return rows
            .GroupBy(x => x.UserId, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(
                g => g.Key,
                g => g.Select(x => x.Name ?? string.Empty).Where(n => n.Length > 0).ToList(),
                StringComparer.OrdinalIgnoreCase);
    }

    private static ServiceNotificationRecipientCandidateDto BuildCandidate(
        User user,
        ServiceNotificationRecipientType recipientType,
        string? roleKey,
        bool isAssignedProvider)
    {
        var name = $"{user.FirstName} {user.LastName}".Trim();
        if (string.IsNullOrWhiteSpace(name)) name = user.UserName ?? user.Id;

        return new ServiceNotificationRecipientCandidateDto
        {
            Key = $"user:{user.Id}",
            Name = name,
            Role = ServiceNotificationFormatting.GetRoleLabel(roleKey),
            RecipientType = recipientType,
            UserId = user.Id,
            PhoneNumber = user.PhoneNumber,
            Email = user.Email,
            HasPhone = !string.IsNullOrWhiteSpace(user.PhoneNumber),
            HasEmail = !string.IsNullOrWhiteSpace(user.Email),
            IsAssignedProvider = isAssignedProvider
        };
    }

    private static ServiceNotificationRecipientCandidateDto? BuildPatientCandidate(CareRecipient patient)
    {
        var name = $"{patient.FirstName} {patient.LastName}".Trim();
        if (string.IsNullOrWhiteSpace(name)) name = "بیمار";

        var user = patient.User;

        return new ServiceNotificationRecipientCandidateDto
        {
            Key = $"patient:{patient.Id}",
            Name = name,
            Role = "بیمار",
            RecipientType = ServiceNotificationRecipientType.Patient,
            UserId = user?.Id,
            PhoneNumber = user?.PhoneNumber,
            Email = user?.Email,
            HasPhone = !string.IsNullOrWhiteSpace(user?.PhoneNumber),
            HasEmail = !string.IsNullOrWhiteSpace(user?.Email),
            Note = user == null ? "حساب کاربری برای بیمار ثبت نشده است." : null
        };
    }

    private static ServiceNotificationRecipientCandidateDto? BuildFamilyCandidate(CareRecipient patient)
    {
        var family = patient.FamilyMember;
        if (family == null) return null;

        var name = $"{family.FirstName} {family.LastName}".Trim();
        if (string.IsNullOrWhiteSpace(name)) name = family.UserName ?? "خانواده بیمار";

        return new ServiceNotificationRecipientCandidateDto
        {
            Key = $"family:{patient.Id}",
            Name = name,
            Role = "خانواده بیمار",
            RecipientType = ServiceNotificationRecipientType.PatientFamily,
            UserId = family.Id,
            PhoneNumber = family.PhoneNumber,
            Email = family.Email,
            HasPhone = !string.IsNullOrWhiteSpace(family.PhoneNumber),
            HasEmail = !string.IsNullOrWhiteSpace(family.Email)
        };
    }

    private static Dictionary<string, string> BuildTemplateValues(
        string? patientName,
        string? medicationName,
        DateTime? startUtc,
        string? note,
        string? customTitle,
        string? customMessage)
    {
        var values = ServiceNotificationFormatting.BuildTemplateValues(
            patientName,
            medicationName,
            startUtc,
            note,
            customTitle,
            customMessage);

        values["MedicationName"] = medicationName ?? string.Empty;
        return values;
    }
}
