using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.PatientServices;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Infrastructure.Services.Organizations;

namespace Salmandyar.Infrastructure.Services.PatientServices;

/// <summary>
/// Resolves real recipients and renders notification previews for the
/// service-notification composer. All contact data is sourced from the database.
/// </summary>
public class ServiceNotificationComposer : IServiceNotificationComposer
{
    private readonly ApplicationDbContext _context;
    private readonly INotificationSettingsService _notificationSettingsService;

    public ServiceNotificationComposer(
        ApplicationDbContext context,
        INotificationSettingsService notificationSettingsService)
    {
        _context = context;
        _notificationSettingsService = notificationSettingsService;
    }

    public async Task<ServiceNotificationRecipientCandidatesDto> GetRecipientCandidatesAsync(
        int? careRecipientId,
        int? serviceId,
        string? performerId = null,
        CancellationToken cancellationToken = default)
    {
        var result = new ServiceNotificationRecipientCandidatesDto();

        CareService? service = null;
        if (serviceId is > 0)
        {
            service = await _context.CareServices
                .AsNoTracking()
                .Include(s => s.Performer)
                .Include(s => s.ServiceDefinition)
                .Include(s => s.CareRecipient).ThenInclude(cr => cr.User)
                .Include(s => s.CareRecipient).ThenInclude(cr => cr.FamilyMember)
                .FirstOrDefaultAsync(s => s.Id == serviceId, cancellationToken);

            if (service != null)
            {
                careRecipientId ??= service.CareRecipientId;
                result.ServiceTitle = ResolveServiceTitle(service);
                result.ServiceScheduledAtUtc = ServiceNotificationDispatcher.ResolveServiceStartUtc(service);
            }
        }

        CareRecipient? patient = null;
        if (careRecipientId is > 0)
        {
            patient = await _context.CareRecipients
                .AsNoTracking()
                .Include(cr => cr.User)
                .Include(cr => cr.FamilyMember)
                .FirstOrDefaultAsync(cr => cr.Id == careRecipientId, cancellationToken);
        }

        if (patient == null && service?.CareRecipient != null)
        {
            patient = service.CareRecipient;
        }

        if (patient != null)
        {
            if (string.IsNullOrWhiteSpace(result.ServiceTitle))
            {
                result.ServiceTitle = "خدمت";
            }

            result.Patient = BuildPatientCandidate(patient);

            result.PatientFamily = BuildFamilyCandidate(patient);
            if (result.PatientFamily == null)
            {
                result.Warnings.Add("شماره تماس خانواده بیمار ثبت نشده است.");
            }
            else if (!result.PatientFamily.HasPhone && !result.PatientFamily.HasEmail)
            {
                result.Warnings.Add("اطلاعات تماس خانواده بیمار (شماره موبایل یا ایمیل) ثبت نشده است.");
            }

            if (result.Patient == null)
            {
                result.Warnings.Add("اطلاعات تماس بیمار ثبت نشده است.");
            }
        }

        // Assigned provider: only the provider actually chosen for this service —
        // either the one selected in the form or the performer already stored on the
        // service. Returning every caregiver assigned to the patient flooded the
        // recipients list with unrelated providers.
        var providerUsers = new Dictionary<string, User>(StringComparer.OrdinalIgnoreCase);

        var selectedPerformerId = !string.IsNullOrWhiteSpace(performerId)
            ? performerId
            : service?.Performer?.Id;

        if (!string.IsNullOrWhiteSpace(selectedPerformerId))
        {
            if (service?.Performer != null &&
                string.Equals(service.Performer.Id, selectedPerformerId, StringComparison.OrdinalIgnoreCase))
            {
                providerUsers[service.Performer.Id] = service.Performer;
            }
            else
            {
                var selected = await _context.Users
                    .AsNoTracking()
                    .FirstOrDefaultAsync(u => u.Id == selectedPerformerId, cancellationToken);

                if (selected != null)
                {
                    providerUsers[selected.Id] = selected;
                }
            }
        }
        else if (serviceId is > 0)
        {
            result.Warnings.Add("برای این خدمت خدمت‌دهنده‌ای تخصیص نیافته است.");
        }

        var providerRoles = await LoadRolesAsync(providerUsers.Keys, cancellationToken);
        foreach (var kvp in providerUsers)
        {
            var roleKey = providerRoles.TryGetValue(kvp.Key, out var roles) ? roles.FirstOrDefault() : null;
            result.AssignedProviders.Add(BuildCandidate(
                kvp.Value,
                ServiceNotificationRecipientType.ServiceProvider,
                roleKey,
                isAssignedProvider: true));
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
        ServiceNotificationPreviewRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var eventKey = string.IsNullOrWhiteSpace(request.EventKey)
            ? NotificationEventKeys.ServiceNotification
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
        var serviceTitle = string.Empty;
        DateTime? serviceStartUtc = request.ScheduledAtUtc?.ToUniversalTime();

        if (request.ServiceId is > 0)
        {
            var service = await _context.CareServices
                .AsNoTracking()
                .Include(s => s.ServiceDefinition)
                .Include(s => s.CareRecipient)
                .FirstOrDefaultAsync(s => s.Id == request.ServiceId.Value, cancellationToken);

            if (service != null)
            {
                patientName = $"{service.CareRecipient?.FirstName} {service.CareRecipient?.LastName}".Trim();
                serviceTitle = ResolveServiceTitle(service);
                serviceStartUtc ??= ServiceNotificationDispatcher.ResolveServiceStartUtc(service);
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

        var values = ServiceNotificationFormatting.BuildTemplateValues(
            patientName,
            string.IsNullOrWhiteSpace(serviceTitle) ? "خدمت" : serviceTitle,
            serviceStartUtc,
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

    private static string ResolveServiceTitle(CareService service)
    {
        if (!string.IsNullOrWhiteSpace(service.CustomServiceName)) return service.CustomServiceName!;
        return service.ServiceDefinition?.Title ?? "خدمت";
    }
}
