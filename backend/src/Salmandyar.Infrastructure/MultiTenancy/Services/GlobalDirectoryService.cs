using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>
/// نمای سراسری بیماران و پرسنل تمام سازمان‌ها برای Super Admin.
/// دسترسی فقط برای مدیر ارشد سامانه مجاز است و هر ردیف، سازمان(های) مرتبط را نمایش می‌دهد.
/// </summary>
public sealed class GlobalDirectoryService : IGlobalDirectoryService
{
    private readonly ApplicationDbContext _db;
    private readonly ITenantContext _tenant;

    public GlobalDirectoryService(ApplicationDbContext db, ITenantContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    public async Task<PagedResponse<GlobalPatientListItemDto>> GetPatientsAsync(GlobalPatientQueryFilter filter)
    {
        EnsureSuperAdmin("مشاهده سراسری بیماران فقط برای مدیر ارشد سامانه مجاز است.");

        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = filter.PageSize is < 1 or > 200 ? 20 : filter.PageSize;

        // ارتباط بیمار با سازمان از سه منبع استخراج می‌شود:
        // ۱) ارتباط صریح بیمار–سازمان (PatientOrganizations)،
        // ۲) عضویت کاربرِ صاحب پرونده در سازمان (OrganizationMembers)،
        // ۳) سابقه همکاری پرسنلی کاربرِ صاحب پرونده (EmployeeOrganizations).
        var explicitPairs = _db.PatientOrganizations
            .Where(l => l.UnlinkedAt == null)
            .Select(l => new { l.CareRecipientId, l.OrganizationId });

        var memberPairs = _db.OrganizationMembers
            .Where(m => m.Status != OrganizationMemberStatus.Removed)
            .Join(_db.CareRecipients, m => m.UserId, cr => cr.UserId,
                (m, cr) => new { CareRecipientId = cr.Id, OrganizationId = m.OrganizationId });

        var employeePairs = _db.EmployeeOrganizations
            .Where(e => e.LeftAt == null)
            .Join(_db.CareRecipients, e => e.UserId, cr => cr.UserId,
                (e, cr) => new { CareRecipientId = cr.Id, OrganizationId = e.OrganizationId });

        var pairQuery = explicitPairs.Concat(memberPairs).Concat(employeePairs);

        if (filter.OrganizationId.HasValue)
        {
            var organizationId = filter.OrganizationId.Value;
            pairQuery = pairQuery.Where(p => p.OrganizationId == organizationId);
        }

        if (filter.OrganizationType.HasValue)
        {
            var organizationType = filter.OrganizationType.Value;
            pairQuery = pairQuery.Where(p =>
                _db.Organizations.Any(o => o.Id == p.OrganizationId && o.Type == organizationType));
        }

        if (filter.LinkStatus.HasValue)
        {
            var linkStatus = filter.LinkStatus.Value;
            pairQuery = pairQuery.Where(p => _db.PatientOrganizations.Any(l =>
                l.CareRecipientId == p.CareRecipientId && l.OrganizationId == p.OrganizationId && l.Status == linkStatus));
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var s = filter.Search.Trim();
            pairQuery = pairQuery.Where(p => _db.CareRecipients.Any(cr => cr.Id == p.CareRecipientId &&
                (EF.Functions.ILike(cr.FirstName, $"%{s}%")
                 || EF.Functions.ILike(cr.LastName, $"%{s}%")
                 || (cr.User != null && cr.User.NationalCode != null && EF.Functions.ILike(cr.User.NationalCode, $"%{s}%"))
                 || _db.PatientOrganizations.Any(l => l.CareRecipientId == cr.Id && l.OrganizationId == p.OrganizationId
                        && l.OrganizationPatientCode != null && EF.Functions.ILike(l.OrganizationPatientCode, $"%{s}%")))));
        }

        var careRecipientIds = pairQuery.Select(p => p.CareRecipientId).Distinct();

        if (filter.MultiOrganizationOnly == true)
        {
            careRecipientIds = pairQuery
                .Select(p => new { p.CareRecipientId, p.OrganizationId })
                .Distinct()
                .GroupBy(p => p.CareRecipientId)
                .Where(g => g.Count() > 1)
                .Select(g => g.Key);
        }

        var totalCount = await careRecipientIds.CountAsync();

        var pageIds = await careRecipientIds
            .Join(_db.CareRecipients.AsNoTracking(), id => id, cr => cr.Id,
                (id, cr) => new { CareRecipientId = id, cr.LastName, cr.FirstName })
            .OrderBy(x => x.LastName)
            .ThenBy(x => x.FirstName)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(x => x.CareRecipientId)
            .ToListAsync();

        if (pageIds.Count == 0)
        {
            return new PagedResponse<GlobalPatientListItemDto>
            {
                Items = new List<GlobalPatientListItemDto>(),
                TotalCount = totalCount,
                PageNumber = pageNumber,
                PageSize = pageSize
            };
        }

        var now = DateTime.UtcNow;

        var careRecipients = await _db.CareRecipients.AsNoTracking()
            .Where(cr => pageIds.Contains(cr.Id))
            .Select(cr => new
            {
                cr.Id,
                cr.FirstName,
                cr.LastName,
                cr.DateOfBirth,
                cr.CurrentStatus,
                cr.PrimaryDiagnosis,
                cr.IsRemovedFromPatientsList,
                NationalCode = cr.User != null ? cr.User.NationalCode : (cr.FamilyMember != null ? cr.FamilyMember.NationalCode : null),
                PhoneNumber = cr.User != null ? cr.User.PhoneNumber : (cr.FamilyMember != null ? cr.FamilyMember.PhoneNumber : null),
                UserCreatedAt = cr.User != null ? (DateTime?)cr.User.CreatedAt : (cr.FamilyMember != null ? (DateTime?)cr.FamilyMember.CreatedAt : null)
            })
            .ToListAsync();

        var linksByPatient = await BuildPatientOrganizationLinksAsync(pageIds);

        var items = new List<GlobalPatientListItemDto>(careRecipients.Count);

        foreach (var cr in careRecipients.OrderBy(x => x.LastName).ThenBy(x => x.FirstName))
        {
            linksByPatient.TryGetValue(cr.Id, out var patientLinks);
            patientLinks ??= new();

            var fallbackCreatedAt = patientLinks.Count > 0
                ? patientLinks.Min(l => l.LinkedAt)
                : DateTime.MinValue;

            items.Add(new GlobalPatientListItemDto
            {
                CareRecipientId = cr.Id,
                FullName = $"{cr.FirstName} {cr.LastName}".Trim(),
                NationalCode = cr.NationalCode,
                PhoneNumber = cr.PhoneNumber,
                DateOfBirth = cr.DateOfBirth,
                Age = CalculateAge(cr.DateOfBirth, now),
                CurrentStatus = cr.CurrentStatus,
                PrimaryDiagnosis = cr.PrimaryDiagnosis,
                IsRemovedFromPatientsList = cr.IsRemovedFromPatientsList,
                CreatedAt = cr.UserCreatedAt ?? fallbackCreatedAt,
                OrganizationCount = patientLinks.Count,
                Organizations = patientLinks
                    .OrderByDescending(l => l.IsPrimary)
                    .ThenBy(l => l.OrganizationName)
                    .ToList()
            });
        }

        return new PagedResponse<GlobalPatientListItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<GlobalPatientDetailDto?> GetPatientAsync(int careRecipientId)
    {
        EnsureSuperAdmin("مشاهده پرونده سراسری بیمار فقط برای مدیر ارشد سامانه مجاز است.");

        var cr = await _db.CareRecipients.AsNoTracking()
            .Where(x => x.Id == careRecipientId)
            .Select(x => new
            {
                x.Id,
                x.FirstName,
                x.LastName,
                x.DateOfBirth,
                x.CurrentStatus,
                x.PrimaryDiagnosis,
                x.IsRemovedFromPatientsList,
                x.MedicalHistory,
                x.Needs,
                x.Address,
                NationalCode = x.User != null ? x.User.NationalCode : (x.FamilyMember != null ? x.FamilyMember.NationalCode : null),
                PhoneNumber = x.User != null ? x.User.PhoneNumber : (x.FamilyMember != null ? x.FamilyMember.PhoneNumber : null),
                UserCreatedAt = x.User != null ? (DateTime?)x.User.CreatedAt : (x.FamilyMember != null ? (DateTime?)x.FamilyMember.CreatedAt : null),
                FamilyMemberName = x.FamilyMember != null ? (x.FamilyMember.FirstName + " " + x.FamilyMember.LastName) : null,
                ResponsibleNurseName = x.ResponsibleNurse != null ? (x.ResponsibleNurse.FirstName + " " + x.ResponsibleNurse.LastName) : null
            })
            .FirstOrDefaultAsync();

        if (cr == null)
        {
            return null;
        }

        var linksByPatient = await BuildPatientOrganizationLinksAsync(new[] { careRecipientId });
        var links = linksByPatient.TryGetValue(careRecipientId, out var patientLinks)
            ? patientLinks
            : new List<GlobalPatientOrganizationLinkDto>();

        var vitalSignCount = await _db.VitalSigns.AsNoTracking().CountAsync(v => v.CareRecipientId == careRecipientId);
        var nursingReportCount = await _db.NursingReports.AsNoTracking().CountAsync(r => r.CareRecipientId == careRecipientId);

        var fallbackCreatedAt = links.Count > 0 ? links.Min(l => l.LinkedAt) : DateTime.MinValue;

        return new GlobalPatientDetailDto
        {
            CareRecipientId = cr.Id,
            FullName = $"{cr.FirstName} {cr.LastName}".Trim(),
            NationalCode = cr.NationalCode,
            PhoneNumber = cr.PhoneNumber,
            DateOfBirth = cr.DateOfBirth,
            Age = CalculateAge(cr.DateOfBirth, DateTime.UtcNow),
            CurrentStatus = cr.CurrentStatus,
            PrimaryDiagnosis = cr.PrimaryDiagnosis,
            IsRemovedFromPatientsList = cr.IsRemovedFromPatientsList,
            CreatedAt = cr.UserCreatedAt ?? fallbackCreatedAt,
            OrganizationCount = links.Count,
            MedicalHistory = cr.MedicalHistory,
            Needs = cr.Needs,
            Address = cr.Address,
            FamilyMemberName = string.IsNullOrWhiteSpace(cr.FamilyMemberName) ? null : cr.FamilyMemberName!.Trim(),
            ResponsibleNurseName = string.IsNullOrWhiteSpace(cr.ResponsibleNurseName) ? null : cr.ResponsibleNurseName!.Trim(),
            VitalSignCount = vitalSignCount,
            NursingReportCount = nursingReportCount,
            Organizations = links
                .OrderByDescending(l => l.IsPrimary)
                .ThenBy(l => l.OrganizationName)
                .ToList()
        };
    }

    public async Task<PagedResponse<GlobalEmployeeListItemDto>> GetEmployeesAsync(GlobalEmployeeQueryFilter filter)
    {
        EnsureSuperAdmin("مشاهده سراسری پرسنل فقط برای مدیر ارشد سامانه مجاز است.");

        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = filter.PageSize is < 1 or > 200 ? 20 : filter.PageSize;

        var usersQuery = _db.Users.AsNoTracking().Where(u =>
            _db.EmployeeOrganizations.Any(e => e.UserId == u.Id)
            || _db.OrganizationMembers.Any(m => m.UserId == u.Id && m.Status != OrganizationMemberStatus.Removed));

        // کاربران پورتال (بیمار/سالمند/خانواده) پرسنل محسوب نمی‌شوند و در دایرکتوری پرسنل نمایش داده نمی‌شوند.
        usersQuery = usersQuery.Where(u =>
            !_db.UserRoles.Any(ur => ur.UserId == u.Id
                && _db.Roles.Any(r => r.Id == ur.RoleId
                    && (r.Name == Roles.Patient || r.Name == Roles.Elderly || r.Name == Roles.PatientFamily))));

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var s = filter.Search.Trim();
            usersQuery = usersQuery.Where(u =>
                EF.Functions.ILike(u.FirstName, $"%{s}%")
                || EF.Functions.ILike(u.LastName, $"%{s}%")
                || (u.NationalCode != null && EF.Functions.ILike(u.NationalCode, $"%{s}%"))
                || (u.PhoneNumber != null && EF.Functions.ILike(u.PhoneNumber, $"%{s}%"))
                || (u.Email != null && EF.Functions.ILike(u.Email, $"%{s}%")));
        }

        if (filter.OrganizationId.HasValue)
        {
            var orgId = filter.OrganizationId.Value;
            usersQuery = usersQuery.Where(u =>
                _db.EmployeeOrganizations.Any(e => e.UserId == u.Id && e.OrganizationId == orgId)
                || _db.OrganizationMembers.Any(m => m.UserId == u.Id && m.OrganizationId == orgId && m.Status != OrganizationMemberStatus.Removed));
        }

        if (filter.CollaborationStatus.HasValue)
        {
            var status = filter.CollaborationStatus.Value;
            usersQuery = usersQuery.Where(u => _db.EmployeeOrganizations.Any(e => e.UserId == u.Id && e.Status == status));
        }

        if (!string.IsNullOrWhiteSpace(filter.JobTitle))
        {
            var jobTitle = filter.JobTitle.Trim();
            usersQuery = usersQuery.Where(u =>
                _db.EmployeeOrganizations.Any(e => e.UserId == u.Id && e.JobTitle != null && EF.Functions.ILike(e.JobTitle, $"%{jobTitle}%")));
        }

        if (!string.IsNullOrWhiteSpace(filter.RoleName))
        {
            var roleName = filter.RoleName.Trim();
            usersQuery = usersQuery.Where(u =>
                _db.OrganizationMembers.Any(m => m.UserId == u.Id
                                                 && m.Status != OrganizationMemberStatus.Removed
                                                 && m.OrganizationRole != null
                                                 && m.OrganizationRole.Name == roleName));
        }

        var totalCount = await usersQuery.CountAsync();

        var pageUsers = await usersQuery
            .OrderBy(u => u.LastName)
            .ThenBy(u => u.FirstName)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(u => new
            {
                u.Id,
                u.FirstName,
                u.LastName,
                u.NationalCode,
                u.PhoneNumber,
                u.Email,
                u.IsActive
            })
            .ToListAsync();

        if (pageUsers.Count == 0)
        {
            return new PagedResponse<GlobalEmployeeListItemDto>
            {
                Items = new List<GlobalEmployeeListItemDto>(),
                TotalCount = totalCount,
                PageNumber = pageNumber,
                PageSize = pageSize
            };
        }

        var pageUserIds = pageUsers.Select(u => u.Id).ToList();

        var identityRoles = await (from ur in _db.UserRoles
                                   join r in _db.Roles on ur.RoleId equals r.Id
                                   where pageUserIds.Contains(ur.UserId)
                                   select new { ur.UserId, RoleName = r.Name })
            .ToListAsync();

        var rolesByUser = identityRoles
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.RoleName ?? string.Empty).Where(n => n.Length > 0).ToList());

        var employeeLinks = await _db.EmployeeOrganizations.AsNoTracking()
            .Where(e => pageUserIds.Contains(e.UserId))
            .Select(e => new
            {
                e.UserId,
                e.OrganizationId,
                OrganizationName = e.Organization.Name,
                e.Organization.Type,
                e.JobTitle,
                e.Department,
                e.EmployeeCode,
                e.Status,
                e.JoinedAt,
                e.LeftAt
            })
            .ToListAsync();

        var memberLinks = await _db.OrganizationMembers.AsNoTracking()
            .Where(m => pageUserIds.Contains(m.UserId) && m.Status != OrganizationMemberStatus.Removed)
            .Select(m => new
            {
                m.UserId,
                m.OrganizationId,
                OrganizationName = m.Organization.Name,
                m.Organization.Type,
                m.JobTitle,
                RoleName = m.OrganizationRole != null ? m.OrganizationRole.Name : null,
                m.JoinedAt
            })
            .ToListAsync();

        var items = new List<GlobalEmployeeListItemDto>(pageUsers.Count);

        foreach (var user in pageUsers)
        {
            var links = new Dictionary<int, GlobalEmployeeOrganizationLinkDto>();

            foreach (var e in employeeLinks.Where(x => x.UserId == user.Id))
            {
                links[e.OrganizationId] = new GlobalEmployeeOrganizationLinkDto
                {
                    OrganizationId = e.OrganizationId,
                    OrganizationName = e.OrganizationName,
                    OrganizationType = e.Type,
                    OrganizationTypeTitle = MultiTenancyMappings.TypeTitle(e.Type),
                    JobTitle = e.JobTitle,
                    Department = e.Department,
                    EmployeeCode = e.EmployeeCode,
                    Status = e.Status,
                    StatusTitle = MultiTenancyMappings.CollaborationStatusTitle(e.Status),
                    JoinedAt = e.JoinedAt,
                    LeftAt = e.LeftAt
                };
            }

            foreach (var m in memberLinks.Where(x => x.UserId == user.Id))
            {
                if (links.TryGetValue(m.OrganizationId, out var existing))
                {
                    existing.RoleName ??= m.RoleName;
                    existing.JobTitle ??= m.JobTitle;
                }
                else
                {
                    links[m.OrganizationId] = new GlobalEmployeeOrganizationLinkDto
                    {
                        OrganizationId = m.OrganizationId,
                        OrganizationName = m.OrganizationName,
                        OrganizationType = m.Type,
                        OrganizationTypeTitle = MultiTenancyMappings.TypeTitle(m.Type),
                        JobTitle = m.JobTitle,
                        RoleName = m.RoleName,
                        Status = EmployeeCollaborationStatus.Active,
                        StatusTitle = MultiTenancyMappings.CollaborationStatusTitle(EmployeeCollaborationStatus.Active),
                        JoinedAt = m.JoinedAt
                    };
                }
            }

            rolesByUser.TryGetValue(user.Id, out var roles);

            items.Add(new GlobalEmployeeListItemDto
            {
                UserId = user.Id,
                FullName = $"{user.FirstName} {user.LastName}".Trim(),
                NationalCode = user.NationalCode,
                PhoneNumber = user.PhoneNumber,
                Email = user.Email,
                IsActive = user.IsActive,
                IdentityRoles = roles ?? new List<string>(),
                OrganizationCount = links.Count,
                FirstJoinedAt = links.Count == 0 ? null : links.Values.Min(l => l.JoinedAt),
                Organizations = links.Values
                    .OrderBy(l => l.OrganizationName)
                    .ToList()
            });
        }

        return new PagedResponse<GlobalEmployeeListItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<GlobalEmployeeListItemDto?> GetEmployeeAsync(string userId)
    {
        EnsureSuperAdmin("مشاهده سراسری پرسنل فقط برای مدیر ارشد سامانه مجاز است.");

        var user = await _db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new
            {
                u.Id,
                u.FirstName,
                u.LastName,
                u.NationalCode,
                u.PhoneNumber,
                u.Email,
                u.IsActive
            })
            .FirstOrDefaultAsync();

        if (user == null)
        {
            return null;
        }

        var roles = await (from ur in _db.UserRoles
                           join r in _db.Roles on ur.RoleId equals r.Id
                           where ur.UserId == userId
                           select r.Name)
            .ToListAsync();

        var employeeLinks = await _db.EmployeeOrganizations.AsNoTracking()
            .Where(e => e.UserId == userId)
            .Select(e => new
            {
                e.OrganizationId,
                OrganizationName = e.Organization.Name,
                e.Organization.Type,
                e.JobTitle,
                e.Department,
                e.EmployeeCode,
                e.Status,
                e.JoinedAt,
                e.LeftAt
            })
            .ToListAsync();

        var memberLinks = await _db.OrganizationMembers.AsNoTracking()
            .Where(m => m.UserId == userId && m.Status != OrganizationMemberStatus.Removed)
            .Select(m => new
            {
                m.OrganizationId,
                OrganizationName = m.Organization.Name,
                m.Organization.Type,
                m.JobTitle,
                RoleName = m.OrganizationRole != null ? m.OrganizationRole.Name : null,
                m.JoinedAt
            })
            .ToListAsync();

        var links = new Dictionary<int, GlobalEmployeeOrganizationLinkDto>();

        foreach (var e in employeeLinks)
        {
            links[e.OrganizationId] = new GlobalEmployeeOrganizationLinkDto
            {
                OrganizationId = e.OrganizationId,
                OrganizationName = e.OrganizationName,
                OrganizationType = e.Type,
                OrganizationTypeTitle = MultiTenancyMappings.TypeTitle(e.Type),
                JobTitle = e.JobTitle,
                Department = e.Department,
                EmployeeCode = e.EmployeeCode,
                Status = e.Status,
                StatusTitle = MultiTenancyMappings.CollaborationStatusTitle(e.Status),
                JoinedAt = e.JoinedAt,
                LeftAt = e.LeftAt
            };
        }

        foreach (var m in memberLinks)
        {
            if (links.TryGetValue(m.OrganizationId, out var existing))
            {
                existing.RoleName ??= m.RoleName;
                existing.JobTitle ??= m.JobTitle;
            }
            else
            {
                links[m.OrganizationId] = new GlobalEmployeeOrganizationLinkDto
                {
                    OrganizationId = m.OrganizationId,
                    OrganizationName = m.OrganizationName,
                    OrganizationType = m.Type,
                    OrganizationTypeTitle = MultiTenancyMappings.TypeTitle(m.Type),
                    JobTitle = m.JobTitle,
                    RoleName = m.RoleName,
                    Status = EmployeeCollaborationStatus.Active,
                    StatusTitle = MultiTenancyMappings.CollaborationStatusTitle(EmployeeCollaborationStatus.Active),
                    JoinedAt = m.JoinedAt
                };
            }
        }

        return new GlobalEmployeeListItemDto
        {
            UserId = user.Id,
            FullName = $"{user.FirstName} {user.LastName}".Trim(),
            NationalCode = user.NationalCode,
            PhoneNumber = user.PhoneNumber,
            Email = user.Email,
            IsActive = user.IsActive,
            IdentityRoles = roles.Where(r => !string.IsNullOrWhiteSpace(r)).Select(r => r!).ToList(),
            OrganizationCount = links.Count,
            FirstJoinedAt = links.Count == 0 ? null : links.Values.Min(l => l.JoinedAt),
            Organizations = links.Values.OrderBy(l => l.OrganizationName).ToList()
        };
    }

    /// <summary>
    /// ساخت فهرست سازمان‌های مرتبط با هر بیمار از سه منبع:
    /// ارتباط صریح بیمار–سازمان، عضویت کاربرِ صاحب پرونده در سازمان و سابقه همکاری پرسنلی او.
    /// ارتباط صریح بر سایر منابع اولویت دارد.
    /// </summary>
    private async Task<Dictionary<int, List<GlobalPatientOrganizationLinkDto>>> BuildPatientOrganizationLinksAsync(
        IReadOnlyCollection<int> careRecipientIds)
    {
        var result = new Dictionary<int, List<GlobalPatientOrganizationLinkDto>>();
        if (careRecipientIds.Count == 0)
        {
            return result;
        }

        var explicitLinks = await _db.PatientOrganizations.AsNoTracking()
            .Where(l => careRecipientIds.Contains(l.CareRecipientId))
            .Select(l => new
            {
                l.CareRecipientId,
                l.OrganizationId,
                OrganizationName = l.Organization.Name,
                l.Organization.Type,
                l.OrganizationPatientCode,
                l.Status,
                l.IsPrimary,
                l.AccessLevel,
                l.LinkedAt
            })
            .ToListAsync();

        var memberLinks = await _db.OrganizationMembers.AsNoTracking()
            .Where(m => m.Status != OrganizationMemberStatus.Removed)
            .Join(_db.CareRecipients.AsNoTracking(), m => m.UserId, cr => cr.UserId,
                (m, cr) => new
                {
                    CareRecipientId = cr.Id,
                    m.OrganizationId,
                    OrganizationName = m.Organization.Name,
                    Type = m.Organization.Type,
                    JoinedAt = m.JoinedAt
                })
            .Where(x => careRecipientIds.Contains(x.CareRecipientId))
            .ToListAsync();

        var employeeLinks = await _db.EmployeeOrganizations.AsNoTracking()
            .Where(e => e.LeftAt == null)
            .Join(_db.CareRecipients.AsNoTracking(), e => e.UserId, cr => cr.UserId,
                (e, cr) => new
                {
                    CareRecipientId = cr.Id,
                    e.OrganizationId,
                    OrganizationName = e.Organization.Name,
                    Type = e.Organization.Type,
                    JoinedAt = e.JoinedAt
                })
            .Where(x => careRecipientIds.Contains(x.CareRecipientId))
            .ToListAsync();

        var lookup = new Dictionary<(int CareRecipientId, int OrganizationId), GlobalPatientOrganizationLinkDto>();

        // ارتباط صریح (اولویت اول)
        foreach (var l in explicitLinks)
        {
            lookup[(l.CareRecipientId, l.OrganizationId)] = new GlobalPatientOrganizationLinkDto
            {
                OrganizationId = l.OrganizationId,
                OrganizationName = l.OrganizationName,
                OrganizationType = l.Type,
                OrganizationTypeTitle = MultiTenancyMappings.TypeTitle(l.Type),
                OrganizationPatientCode = l.OrganizationPatientCode,
                Status = l.Status,
                StatusTitle = MultiTenancyMappings.PatientLinkStatusTitle(l.Status),
                IsPrimary = l.IsPrimary,
                AccessLevel = l.AccessLevel,
                LinkedAt = l.LinkedAt
            };
        }

        // عضویت سازمانی کاربرِ صاحب پرونده (اولویت دوم)
        foreach (var m in memberLinks)
        {
            lookup.TryAdd((m.CareRecipientId, m.OrganizationId), new GlobalPatientOrganizationLinkDto
            {
                OrganizationId = m.OrganizationId,
                OrganizationName = m.OrganizationName,
                OrganizationType = m.Type,
                OrganizationTypeTitle = MultiTenancyMappings.TypeTitle(m.Type),
                Status = PatientOrganizationStatus.Active,
                StatusTitle = MultiTenancyMappings.PatientLinkStatusTitle(PatientOrganizationStatus.Active),
                IsPrimary = false,
                AccessLevel = PatientRecordAccessLevel.Full,
                LinkedAt = m.JoinedAt
            });
        }

        // سابقه همکاری پرسنلی کاربرِ صاحب پرونده (اولویت سوم)
        foreach (var e in employeeLinks)
        {
            lookup.TryAdd((e.CareRecipientId, e.OrganizationId), new GlobalPatientOrganizationLinkDto
            {
                OrganizationId = e.OrganizationId,
                OrganizationName = e.OrganizationName,
                OrganizationType = e.Type,
                OrganizationTypeTitle = MultiTenancyMappings.TypeTitle(e.Type),
                Status = PatientOrganizationStatus.Active,
                StatusTitle = MultiTenancyMappings.PatientLinkStatusTitle(PatientOrganizationStatus.Active),
                IsPrimary = false,
                AccessLevel = PatientRecordAccessLevel.Full,
                LinkedAt = e.JoinedAt
            });
        }

        foreach (var kvp in lookup)
        {
            if (!result.TryGetValue(kvp.Key.CareRecipientId, out var list))
            {
                list = new List<GlobalPatientOrganizationLinkDto>();
                result[kvp.Key.CareRecipientId] = list;
            }

            list.Add(kvp.Value);
        }

        return result;
    }

    private void EnsureSuperAdmin(string message)
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException(message);
        }
    }

    private static int? CalculateAge(DateTime dateOfBirth, DateTime now)
    {
        if (dateOfBirth == default)
        {
            return null;
        }

        var age = now.Year - dateOfBirth.Year;
        if (dateOfBirth.Date > now.Date.AddYears(-age))
        {
            age--;
        }

        return age < 0 ? null : age;
    }
}
