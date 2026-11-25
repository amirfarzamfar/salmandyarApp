using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Assignments;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Assignments;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;
using System.Text.Json;

namespace Salmandyar.Infrastructure.Services.Assignments;

public class CareAssignmentService : ICareAssignmentService
{
    private readonly ApplicationDbContext _context;
    private readonly IValidator<CreateAssignmentDto> _validator;
    private readonly ITenantContext _tenant;

    public CareAssignmentService(ApplicationDbContext context, IValidator<CreateAssignmentDto> validator, ITenantContext tenant)
    {
        _context = context;
        _validator = validator;
        _tenant = tenant;
    }

    /// <summary>
    /// تخصیص‌های قابل مشاهده برای سازمان جاری (ایزوله‌سازی چند‌سازمانی).
    /// تخصیص وقتی دیده می‌شود که بیمار سازمان مرتبط باشد یا پرستار عضو/پرسنل سازمان باشد.
    /// </summary>
    private IQueryable<CareAssignment> VisibleAssignments()
    {
        var careRecipientIds = _context.VisibleCareRecipientIds(_tenant);
        var organizationUserIds = _context.VisibleOrganizationUserIds(_tenant);

        return _context.CareAssignments.Where(a =>
            careRecipientIds.Contains(a.PatientId) ||
            organizationUserIds.Contains(a.CaregiverId));
    }

    public async Task<AssignmentDto> CreateAssignmentAsync(CreateAssignmentDto dto, string? currentUserId = null)
    {
        var validationResult = await _validator.ValidateAsync(dto);
        if (!validationResult.IsValid)
        {
            throw new ValidationException(validationResult.Errors);
        }

        // Ensure StartDate is UTC
        var startDateUtc = dto.StartDate.ToUniversalTime();
        var endDateUtc = dto.EndDate?.ToUniversalTime();

        // 1. Prevent duplicate assignment for the same patient+caregiver in the same time window
        var duplicate = await _context.CareAssignments
            .FirstOrDefaultAsync(a => a.PatientId == dto.PatientId &&
                                      a.CaregiverId == dto.CaregiverId &&
                                      a.Status == AssignmentStatus.Active &&
                                      (endDateUtc == null || a.StartDate < endDateUtc) &&
                                      (a.EndDate == null || a.EndDate > startDateUtc) &&
                                      (
                                          a.AssignmentType != AssignmentType.ShiftBased ||
                                          dto.AssignmentType != AssignmentType.ShiftBased ||
                                          a.ShiftSlot == dto.ShiftSlot
                                      ));

        if (duplicate != null)
        {
            return await MapToDto(duplicate);
        }

        // 2. Caregiver cannot be assigned to more than one patient at the same time.
        //    (A patient CAN have multiple caregivers in the same shift, but a caregiver
        //     cannot be in two places at once.)
        var caregiverConflict = await _context.CareAssignments
            .AnyAsync(a => a.CaregiverId == dto.CaregiverId &&
                           a.PatientId != dto.PatientId &&
                           a.Status == AssignmentStatus.Active &&
                           (endDateUtc == null || a.StartDate < endDateUtc) &&
                           (a.EndDate == null || a.EndDate > startDateUtc));

        if (caregiverConflict)
        {
            throw new InvalidOperationException("این پرستار در این بازه زمانی برای بیمار دیگری تخصیص یافته است.");
        }

        // 3. Active Primary Caregiver Check
        if (dto.IsPrimaryCaregiver)
        {
            var existingPrimaries = await _context.CareAssignments
                .Where(a => a.PatientId == dto.PatientId &&
                            a.CaregiverId != dto.CaregiverId &&
                            a.Status == AssignmentStatus.Active &&
                            a.IsPrimaryCaregiver &&
                            (endDateUtc == null || a.StartDate < endDateUtc) &&
                            (a.EndDate == null || a.EndDate > startDateUtc))
                .ToListAsync();

            foreach (var primary in existingPrimaries)
            {
                primary.IsPrimaryCaregiver = false;
                primary.LastModifiedAt = DateTimeOffset.UtcNow;
            }
        }

        var assignment = new CareAssignment
        {
            Id = Guid.NewGuid(),
            PatientId = dto.PatientId,
            CaregiverId = dto.CaregiverId,
            AssignmentType = dto.AssignmentType,
            ShiftSlot = dto.ShiftSlot,
            StartDate = startDateUtc,
            EndDate = endDateUtc,
            Status = AssignmentStatus.Active,
            IsPrimaryCaregiver = dto.IsPrimaryCaregiver,
            Notes = dto.Notes,
            CreatedAt = DateTimeOffset.UtcNow,
            CreatedBy = currentUserId ?? "System" 
        };

        _context.CareAssignments.Add(assignment);

        _context.AuditLogs.Add(new AuditLog
        {
            UserId = currentUserId,
            Action = "Create",
            EntityName = "CareAssignment",
            EntityId = assignment.Id.ToString(),
            Details = JsonSerializer.Serialize(new { NewValue = assignment })
        });

        await _context.SaveChangesAsync();

        return await MapToDto(assignment);
    }

    public async Task<AssignmentDto> UpdateAssignmentAsync(Guid id, UpdateAssignmentDto dto, string? currentUserId = null)
    {
        var assignment = await VisibleAssignments().FirstOrDefaultAsync(a => a.Id == id);
        if (assignment == null) throw new KeyNotFoundException("تخصیص یافت نشد.");

        var oldValue = JsonSerializer.Serialize(new { 
            assignment.PatientId, 
            assignment.CaregiverId, 
            assignment.AssignmentType, 
            assignment.ShiftSlot, 
            assignment.StartDate, 
            assignment.EndDate, 
            assignment.IsPrimaryCaregiver, 
            assignment.Notes 
        });

        // Ensure StartDate is UTC
        var startDateUtc = dto.StartDate.ToUniversalTime();
        var endDateUtc = dto.EndDate?.ToUniversalTime();

        // 1. Prevent duplicate assignment for the same patient+caregiver in the same time window (excluding current)
        var duplicateConflict = await _context.CareAssignments
            .AnyAsync(a => a.Id != id &&
                           a.PatientId == dto.PatientId &&
                           a.CaregiverId == dto.CaregiverId &&
                           a.Status == AssignmentStatus.Active &&
                           (endDateUtc == null || a.StartDate < endDateUtc) &&
                           (a.EndDate == null || a.EndDate > startDateUtc) &&
                           (
                               a.AssignmentType != AssignmentType.ShiftBased ||
                               dto.AssignmentType != AssignmentType.ShiftBased ||
                               a.ShiftSlot == dto.ShiftSlot
                           ));

        if (duplicateConflict)
        {
            throw new InvalidOperationException("این تخصیص قبلاً در این بازه زمانی ثبت شده است.");
        }

        // 2. Caregiver cannot be assigned to more than one patient at the same time.
        var caregiverConflict = await _context.CareAssignments
            .AnyAsync(a => a.Id != id &&
                           a.CaregiverId == dto.CaregiverId &&
                           a.PatientId != dto.PatientId &&
                           a.Status == AssignmentStatus.Active &&
                           (endDateUtc == null || a.StartDate < endDateUtc) &&
                           (a.EndDate == null || a.EndDate > startDateUtc));

        if (caregiverConflict)
        {
            throw new InvalidOperationException("این پرستار در این بازه زمانی برای بیمار دیگری تخصیص یافته است.");
        }

        // 3. Active Primary Caregiver Check (Excluding current assignment)
        if (dto.IsPrimaryCaregiver)
        {
            var existingPrimaries = await _context.CareAssignments
                .Where(a => a.Id != id &&
                            a.PatientId == dto.PatientId &&
                            a.CaregiverId != dto.CaregiverId &&
                            a.Status == AssignmentStatus.Active &&
                            a.IsPrimaryCaregiver &&
                            (endDateUtc == null || a.StartDate < endDateUtc) &&
                            (a.EndDate == null || a.EndDate > startDateUtc))
                .ToListAsync();

            foreach (var primary in existingPrimaries)
            {
                primary.IsPrimaryCaregiver = false;
                primary.LastModifiedAt = DateTimeOffset.UtcNow;
            }
        }

        assignment.PatientId = dto.PatientId;
        assignment.CaregiverId = dto.CaregiverId;
        assignment.AssignmentType = dto.AssignmentType;
        assignment.ShiftSlot = dto.ShiftSlot;
        assignment.StartDate = startDateUtc;
        assignment.EndDate = endDateUtc;
        assignment.IsPrimaryCaregiver = dto.IsPrimaryCaregiver;
        assignment.Notes = dto.Notes;
        assignment.LastModifiedAt = DateTimeOffset.UtcNow;

        var newValue = JsonSerializer.Serialize(new { 
            assignment.PatientId, 
            assignment.CaregiverId, 
            assignment.AssignmentType, 
            assignment.ShiftSlot, 
            assignment.StartDate, 
            assignment.EndDate, 
            assignment.IsPrimaryCaregiver, 
            assignment.Notes 
        });

        _context.AuditLogs.Add(new AuditLog
        {
            UserId = currentUserId,
            Action = "Update",
            EntityName = "CareAssignment",
            EntityId = assignment.Id.ToString(),
            Details = JsonSerializer.Serialize(new { OldValue = oldValue, NewValue = newValue })
        });

        await _context.SaveChangesAsync();
        return await MapToDto(assignment);
    }

    public async Task UpdateAssignmentStatusAsync(Guid id, UpdateAssignmentStatusDto dto, string? currentUserId = null)
    {
        var assignment = await VisibleAssignments().FirstOrDefaultAsync(a => a.Id == id);
        if (assignment == null) throw new KeyNotFoundException("تخصیص یافت نشد.");

        var oldStatus = assignment.Status;
        assignment.Status = dto.Status;
        assignment.LastModifiedAt = DateTimeOffset.UtcNow;
        
        _context.AuditLogs.Add(new AuditLog
        {
            UserId = currentUserId,
            Action = "UpdateStatus",
            EntityName = "CareAssignment",
            EntityId = assignment.Id.ToString(),
            Details = JsonSerializer.Serialize(new { OldStatus = oldStatus.ToString(), NewStatus = dto.Status.ToString() })
        });

        await _context.SaveChangesAsync();
    }

    public async Task<List<AssignmentDto>> GetCalendarAsync(DateTimeOffset start, DateTimeOffset end, int? patientId = null, string? caregiverId = null, AssignmentStatus? status = null)
    {
        var query = VisibleAssignments()
            .Include(a => a.Patient)
            .Include(a => a.Caregiver)
            .Where(a => a.StartDate < end && (a.EndDate ?? DateTimeOffset.MaxValue) > start);

        if (patientId.HasValue)
            query = query.Where(a => a.PatientId == patientId);

        if (!string.IsNullOrEmpty(caregiverId))
            query = query.Where(a => a.CaregiverId == caregiverId);

        if (status.HasValue)
            query = query.Where(a => a.Status == status.Value);

        var assignments = await query.ToListAsync();

        var roles = await GetRolesByUserIdsAsync(CollectUserIds(assignments));

        return assignments.Select(a => new AssignmentDto
        {
            Id = a.Id,
            PatientId = a.PatientId,
            PatientName = $"{a.Patient.FirstName} {a.Patient.LastName}",
            PatientRole = GetPatientDisplayRole(a.Patient, roles),
            CaregiverId = a.CaregiverId,
            CaregiverName = $"{a.Caregiver.FirstName} {a.Caregiver.LastName}",
            CaregiverRole = GetCaregiverDisplayRole(a.CaregiverId, roles),
            AssignmentType = a.AssignmentType,
            ShiftSlot = a.ShiftSlot,
            StartDate = a.StartDate,
            EndDate = a.EndDate,
            Status = a.Status,
            IsPrimaryCaregiver = a.IsPrimaryCaregiver,
            Notes = a.Notes,
            CreatedAt = a.CreatedAt
        }).ToList();
    }

    public async Task<PagedResponse<AssignmentDto>> GetAssignmentsPagedAsync(int pageNumber, int pageSize, DateTimeOffset? start, DateTimeOffset? end, string? search, int? patientId = null, string? caregiverId = null, AssignmentStatus? status = null)
    {
        var query = VisibleAssignments()
            .Include(a => a.Patient)
            .Include(a => a.Caregiver)
            .AsQueryable();

        if (start.HasValue)
            query = query.Where(a => (a.EndDate ?? DateTimeOffset.MaxValue) >= start.Value);
            
        if (end.HasValue)
            query = query.Where(a => a.StartDate <= end.Value);

        if (patientId.HasValue)
            query = query.Where(a => a.PatientId == patientId);

        if (!string.IsNullOrEmpty(caregiverId))
            query = query.Where(a => a.CaregiverId == caregiverId);

        if (status.HasValue)
            query = query.Where(a => a.Status == status.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            search = search.Trim();
            query = query.Where(a => 
                (a.Patient.FirstName + " " + a.Patient.LastName).Contains(search) ||
                (a.Caregiver.FirstName + " " + a.Caregiver.LastName).Contains(search) ||
                (a.Notes != null && a.Notes.Contains(search)));
        }

        var totalCount = await query.CountAsync();

        var assignments = await query
            .OrderByDescending(a => a.StartDate)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        var roles = await GetRolesByUserIdsAsync(CollectUserIds(assignments));

        return new PagedResponse<AssignmentDto>
        {
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize,
            Items = assignments.Select(a => new AssignmentDto
            {
                Id = a.Id,
                PatientId = a.PatientId,
                PatientName = $"{a.Patient.FirstName} {a.Patient.LastName}",
                PatientRole = GetPatientDisplayRole(a.Patient, roles),
                CaregiverId = a.CaregiverId,
                CaregiverName = $"{a.Caregiver.FirstName} {a.Caregiver.LastName}",
                CaregiverRole = GetCaregiverDisplayRole(a.CaregiverId, roles),
                AssignmentType = a.AssignmentType,
                ShiftSlot = a.ShiftSlot,
                StartDate = a.StartDate,
                EndDate = a.EndDate,
                Status = a.Status,
                IsPrimaryCaregiver = a.IsPrimaryCaregiver,
                Notes = a.Notes,
                CreatedAt = a.CreatedAt
            }).ToList()
        };
    }

    private async Task<AssignmentDto> MapToDto(CareAssignment a)

    {
        // Reload to get navigation properties
        await _context.Entry(a).Reference(x => x.Patient).LoadAsync();
        await _context.Entry(a).Reference(x => x.Caregiver).LoadAsync();

        var roles = await GetRolesByUserIdsAsync(CollectUserIds(new[] { a }));

        return new AssignmentDto
        {
            Id = a.Id,
            PatientId = a.PatientId,
            PatientName = $"{a.Patient.FirstName} {a.Patient.LastName}",
            PatientRole = GetPatientDisplayRole(a.Patient, roles),
            CaregiverId = a.CaregiverId,
            CaregiverName = $"{a.Caregiver.FirstName} {a.Caregiver.LastName}",
            CaregiverRole = GetCaregiverDisplayRole(a.CaregiverId, roles),
            AssignmentType = a.AssignmentType,
            ShiftSlot = a.ShiftSlot,
            StartDate = a.StartDate,
            EndDate = a.EndDate,
            Status = a.Status,
            IsPrimaryCaregiver = a.IsPrimaryCaregiver,
            Notes = a.Notes,
            CreatedAt = a.CreatedAt
        };
    }

    // Collects all user IDs needed for role lookup: patient's own/family user + caregiver.
    private static IEnumerable<string> CollectUserIds(IEnumerable<CareAssignment> assignments)
    {
        var ids = new HashSet<string>(StringComparer.Ordinal);
        foreach (var a in assignments)
        {
            if (a.Patient?.UserId != null) ids.Add(a.Patient.UserId);
            if (a.Patient?.FamilyMemberId != null) ids.Add(a.Patient.FamilyMemberId);
            if (!string.IsNullOrEmpty(a.CaregiverId)) ids.Add(a.CaregiverId);
        }
        return ids;
    }

    // Fetches role names for the given user IDs via explicit JOIN (User has no UserRoles nav property).
    private async Task<Dictionary<string, List<string>>> GetRolesByUserIdsAsync(IEnumerable<string> userIds)
    {
        var ids = userIds.Where(id => !string.IsNullOrEmpty(id)).Distinct(StringComparer.Ordinal).ToList();
        if (ids.Count == 0) return new Dictionary<string, List<string>>(StringComparer.Ordinal);

        var pairs = await _context.Users
            .Join(_context.UserRoles, u => u.Id, ur => ur.UserId, (u, ur) => new { u.Id, ur.RoleId })
            .Join(_context.Roles, x => x.RoleId, r => r.Id, (x, r) => new { x.Id, r.Name })
            .Where(x => ids.Contains(x.Id))
            .ToListAsync();

        var dict = new Dictionary<string, List<string>>(StringComparer.Ordinal);
        foreach (var p in pairs)
        {
            if (!dict.ContainsKey(p.Id)) dict[p.Id] = new List<string>();
            if (!string.IsNullOrEmpty(p.Name)) dict[p.Id].Add(p.Name);
        }
        return dict;
    }

    // Resolves the display role for a care recipient (patient/elderly/family).
    private static string GetPatientDisplayRole(CareRecipient? patient, Dictionary<string, List<string>> roles)
    {
        if (patient == null) return "بیمار";

        // If managed by a family member, the recipient is represented by the family.
        if (!string.IsNullOrEmpty(patient.FamilyMemberId))
            return "خانواده بیمار";

        var userId = patient.UserId;
        if (string.IsNullOrEmpty(userId) || !roles.TryGetValue(userId, out var userRoles))
            return "بیمار";

        if (userRoles.Any(r => string.Equals(r, Roles.Elderly, StringComparison.OrdinalIgnoreCase)))
            return "سالمند";
        if (userRoles.Any(r => string.Equals(r, Roles.Patient, StringComparison.OrdinalIgnoreCase)))
            return "بیمار";
        if (userRoles.Any(r => string.Equals(r, Roles.PatientFamily, StringComparison.OrdinalIgnoreCase)))
            return "خانواده بیمار";

        return "بیمار";
    }

    // Resolves the display role for a caregiver (nurse/assistant/elderly-care-assistant/physiotherapist).
    private static string GetCaregiverDisplayRole(string caregiverId, Dictionary<string, List<string>> roles)
    {
        if (string.IsNullOrEmpty(caregiverId) || !roles.TryGetValue(caregiverId, out var userRoles))
            return "پرستار";

        if (userRoles.Any(r => string.Equals(r, Roles.Nurse, StringComparison.OrdinalIgnoreCase)))
            return "پرستار";
        if (userRoles.Any(r => string.Equals(r, Roles.AssistantNurse, StringComparison.OrdinalIgnoreCase)))
            return "کمک پرستار";
        if (userRoles.Any(r => string.Equals(r, Roles.ElderlyCareAssistant, StringComparison.OrdinalIgnoreCase)))
            return "سالمندیار";
        if (userRoles.Any(r => string.Equals(r, Roles.Physiotherapist, StringComparison.OrdinalIgnoreCase)))
            return "فیزیوتراپیست";

        return "پرستار";
    }
}
