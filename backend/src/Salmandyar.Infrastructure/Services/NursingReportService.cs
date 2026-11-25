using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Services.NursingReports;
using Salmandyar.Application.Services.NursingReports.Dtos;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Application.Services.PatientSelfServiceAccess;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Salmandyar.Infrastructure.Services;

public class NursingReportService : INursingReportService
{
    private readonly ApplicationDbContext _context;
    private readonly IPatientSelfServiceAccessService _patientSelfServiceAccessService;
    private readonly IPatientService _patientService;
    private readonly ITenantContext _tenant;

    public NursingReportService(
        ApplicationDbContext context,
        IPatientSelfServiceAccessService patientSelfServiceAccessService,
        IPatientService patientService,
        ITenantContext tenant)
    {
        _context = context;
        _patientSelfServiceAccessService = patientSelfServiceAccessService;
        _patientService = patientService;
        _tenant = tenant;
    }

    /// <summary>محدودکردن کوئری گزارش‌های پرستاری به بیماران قابل‌مشاهده سازمان جاری.</summary>
    private IQueryable<NursingReport> ScopedReports() =>
        _context.NursingReports.Where(r => _context.VisibleCareRecipientIds(_tenant).Contains(r.CareRecipientId));

    public async Task<NursingReport> CreateReportAsync(string authorId, SubmitNursingReportDto dto)
    {
        await _patientSelfServiceAccessService.EnsureFeatureSubmissionAllowedAsync(
            authorId,
            dto.CareRecipientId,
            PatientSelfServiceFeatures.MedicationKardex);

        var report = new NursingReport
        {
            CareRecipientId = dto.CareRecipientId,
            AuthorId = authorId,
            Shift = dto.Shift,
            Content = dto.Content,
            CreatedAt = DateTime.UtcNow,
            Details = dto.Items.Select(i => new NursingReportDetail
            {
                ItemId = i.ItemId,
                IsChecked = i.IsChecked,
                Value = i.Value
            }).ToList()
        };

        _context.NursingReports.Add(report);
        await _context.SaveChangesAsync();

        return report;
    }

    public async Task<List<NursingReportDto>> GetReportsByAuthorAsync(string authorId)
    {
        var reports = await ScopedReports()
            .Include(r => r.CareRecipient)
            .Where(r => r.AuthorId == authorId)
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.Id)
            .ToListAsync();

        if (reports.Count == 0)
            return new List<NursingReportDto>();

        // Precompute per-patient active assignment + current shift for efficiency.
        var patientIds = reports.Select(r => r.CareRecipientId).Distinct().ToList();
        var patientAccess = new Dictionary<int, (bool AssignedNow, string? CurrentShift)>();
        foreach (var pid in patientIds)
        {
            var assigned = await _patientService.IsCaregiverAssignedToPatientNowAsync(authorId, pid);
            string? currentShift = null;
            if (assigned)
            {
                currentShift = await _patientService.GetCaregiverCurrentShiftForPatientAsync(authorId, pid);
            }
            patientAccess[pid] = (assigned, currentShift);
        }

        return reports.Select(r =>
        {
            var access = patientAccess.TryGetValue(r.CareRecipientId, out var a) ? a : (false, null);
            // Author can edit their own report only while currently assigned to the patient
            // and within a matching (or broad) active shift.
            var canEdit = access.AssignedNow &&
                          (access.CurrentShift == null || access.CurrentShift == r.Shift);

            return new NursingReportDto
            {
                Id = r.Id,
                CareRecipientId = r.CareRecipientId,
                PatientName = r.CareRecipient != null ? $"{r.CareRecipient.FirstName} {r.CareRecipient.LastName}" : "ناشناس",
                Shift = r.Shift,
                Content = r.Content,
                CreatedAt = r.CreatedAt,
                CanEdit = canEdit
            };
        }).ToList();
    }

    public async Task<NursingReportForEditDto?> GetReportForEditAsync(int id)
    {
        var report = await ScopedReports()
            .Include(r => r.Details)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (report == null) return null;

        return new NursingReportForEditDto(
            report.Id,
            report.CareRecipientId,
            report.Shift,
            report.Content,
            report.Details.Select(d => new ReportItemValueDto(d.ItemId, d.IsChecked, d.Value)).ToList()
        );
    }

    public async Task<bool> CanUserEditReportAsync(string userId, IReadOnlyList<string> roles, bool hasEditPermission, int reportId)
    {
        var report = await ScopedReports()
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == reportId);

        if (report == null) return false;
        return await CanEditReportAsync(userId, roles, hasEditPermission, report);
    }

    public async Task<NursingReport> UpdateReportAsync(
        string userId,
        IReadOnlyList<string> roles,
        bool hasEditPermission,
        int reportId,
        SubmitNursingReportDto dto)
    {
        var report = await ScopedReports()
            .Include(r => r.Details)
            .FirstOrDefaultAsync(r => r.Id == reportId);

        if (report == null)
            throw new KeyNotFoundException($"گزارش پرستاری با شناسه {reportId} یافت نشد.");

        var canEdit = await CanEditReportAsync(userId, roles, hasEditPermission, report);
        if (!canEdit)
            throw new UnauthorizedAccessException("شما اجازه ویرایش این گزارش پرستاری را ندارید.");

        report.Shift = dto.Shift;
        report.Content = dto.Content;

        // Replace details collection
        _context.NursingReportDetails.RemoveRange(report.Details);
        report.Details = dto.Items.Select(i => new NursingReportDetail
        {
            ReportId = report.Id,
            ItemId = i.ItemId,
            IsChecked = i.IsChecked,
            Value = i.Value
        }).ToList();

        await _context.SaveChangesAsync();
        return report;
    }

    public async Task DeleteReportAsync(
        string userId,
        IReadOnlyList<string> roles,
        bool hasDeletePermission,
        int reportId)
    {
        var report = await ScopedReports()
            .Include(r => r.Details)
            .FirstOrDefaultAsync(r => r.Id == reportId);

        if (report == null)
            throw new KeyNotFoundException($"گزارش پرستاری با شناسه {reportId} یافت نشد.");

        if (!CanDeleteReport(userId, roles, hasDeletePermission))
            throw new UnauthorizedAccessException("شما اجازه حذف این گزارش پرستاری را ندارید.");

        _context.NursingReports.Remove(report);
        await _context.SaveChangesAsync();
    }

    private async Task<bool> CanEditReportAsync(string userId, IReadOnlyList<string> roles, bool hasEditPermission, NursingReport report)
    {
        // SuperAdmin / Admin can edit any report at any time.
        if (roles.Contains(Roles.SuperAdmin) || roles.Contains(Roles.Admin))
            return true;

        // Other admin/manager roles with explicit edit permission.
        if (hasEditPermission)
            return true;

        // Caregivers (nurse, assistant nurse, salmandyar, physiotherapist)
        // can edit ONLY their own report, only while currently assigned to the patient,
        // and only for their current active shift.
        var isCaregiver = roles.Any(r =>
            r == Roles.Nurse || r == Roles.AssistantNurse ||
            r == Roles.Physiotherapist || r == Roles.ElderlyCareAssistant);

        if (!isCaregiver)
            return false;

        if (report.AuthorId != userId)
            return false;

        var assignedNow = await _patientService.IsCaregiverAssignedToPatientNowAsync(userId, report.CareRecipientId);
        if (!assignedNow)
            return false;

        var currentShift = await _patientService.GetCaregiverCurrentShiftForPatientAsync(userId, report.CareRecipientId);
        // null current shift means a broad/non-specific assignment (Long, 24h, None) -> allow any own report.
        return currentShift == null || currentShift == report.Shift;
    }

    private static bool CanDeleteReport(string userId, IReadOnlyList<string> roles, bool hasDeletePermission)
    {
        // SuperAdmin / Admin can delete any report.
        if (roles.Contains(Roles.SuperAdmin) || roles.Contains(Roles.Admin))
            return true;

        // Other roles with explicit delete permission.
        // Caregivers are never allowed to delete reports.
        return hasDeletePermission;
    }
}
