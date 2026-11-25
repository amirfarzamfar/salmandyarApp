using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Academy;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Academy;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Academy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Academy;

public class AcademyReportService : IAcademyReportService
{
    private readonly ApplicationDbContext _db;
    private readonly ITenantContext _tenant;

    public AcademyReportService(ApplicationDbContext db, ITenantContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    /// <summary>پیشرفت‌های آموزشی متعلق به کاربران سازمان جاری (ایزوله‌سازی چندسازمانی).</summary>
    private IQueryable<TrainingProgress> VisibleTrainingProgresses() =>
        _db.TrainingProgresses.Where(p => _db.VisibleOrganizationUserIds(_tenant).Contains(p.UserId));

    /// <summary>تلاش‌های آزمون متعلق به کاربران سازمان جاری (ایزوله‌سازی چندسازمانی).</summary>
    private IQueryable<TrainingExamAttempt> VisibleTrainingExamAttempts() =>
        _db.TrainingExamAttempts.Where(a => _db.VisibleOrganizationUserIds(_tenant).Contains(a.UserId));

    public async Task<AcademyDashboardStatsDto> GetDashboardStatsAsync(CancellationToken ct = default)
    {
        var allCats = await _db.TrainingCategories.ToListAsync(ct);
        var allTrainings = await _db.Trainings
            .Include(t => t.Category)
            .AsNoTracking()
            .ToListAsync(ct);

        var totalCategories = allCats.Count;
        var totalTrainings = allTrainings.Count;
        var published = allTrainings.Count(t => t.Status == TrainingStatus.Published);

        var totalEnrollments = await VisibleTrainingProgresses().CountAsync(ct);
        var totalCompleted = await VisibleTrainingProgresses()
            .CountAsync(p => p.Status == TrainingProgressStatus.StudyCompleted ||
                             p.Status == TrainingProgressStatus.ExamPassed, ct);
        var totalExamPassed = await VisibleTrainingProgresses()
            .CountAsync(p => p.Status == TrainingProgressStatus.ExamPassed, ct);

        double overall = 0;
        if (totalEnrollments > 0)
            overall = Math.Round(100.0 * totalCompleted / totalEnrollments, 1, MidpointRounding.AwayFromZero);

        var categoryStats = allCats
            .Select(c => new CategoryStatsDto
            {
                CategoryId = c.Id,
                CategoryName = c.Name,
                TrainingCount = allTrainings.Count(t => t.CategoryId == c.Id),
                PublishedTrainingCount = allTrainings.Count(t =>
                    t.CategoryId == c.Id && t.Status == TrainingStatus.Published),
                TotalStudyCompleted = VisibleTrainingProgresses().Count(p =>
                    p.Training!.CategoryId == c.Id &&
                    (p.Status == TrainingProgressStatus.StudyCompleted ||
                     p.Status == TrainingProgressStatus.ExamPassed)),
                TotalExamPassed = VisibleTrainingProgresses().Count(p =>
                    p.Training!.CategoryId == c.Id &&
                    p.Status == TrainingProgressStatus.ExamPassed)
            })
            .ToList();

        // Top 5 trainings by completion
        var topIds = await VisibleTrainingProgresses()
            .Where(p => p.Status == TrainingProgressStatus.StudyCompleted ||
                        p.Status == TrainingProgressStatus.ExamPassed)
            .GroupBy(p => p.TrainingId)
            .OrderByDescending(g => g.Count())
            .Take(5)
            .Select(g => g.Key)
            .ToListAsync(ct);

        var topTrainings = allTrainings
            .Where(t => topIds.Contains(t.Id))
            .Select(t => BuildTrainingStats(t))
            .ToList();

        return new AcademyDashboardStatsDto
        {
            TotalCategories = totalCategories,
            TotalTrainings = totalTrainings,
            TotalPublishedTrainings = published,
            TotalStudyCompleted = totalCompleted,
            TotalExamPassed = totalExamPassed,
            TotalEnrollments = totalEnrollments,
            OverallCompletionPercent = overall,
            CategoryStats = categoryStats,
            TopTrainingsByCompletion = topTrainings
        };
    }

    private TrainingStatsDto BuildTrainingStats(Training t)
    {
        var notStarted = VisibleTrainingProgresses().Count(p => p.TrainingId == t.Id &&
                                                        p.Status == TrainingProgressStatus.NotStarted);
        var inProgress = VisibleTrainingProgresses().Count(p => p.TrainingId == t.Id &&
                                                      p.Status == TrainingProgressStatus.InProgress);
        var study = VisibleTrainingProgresses().Count(p => p.TrainingId == t.Id &&
                                                  p.Status == TrainingProgressStatus.StudyCompleted);
        var passed = VisibleTrainingProgresses().Count(p => p.TrainingId == t.Id &&
                                                  p.Status == TrainingProgressStatus.ExamPassed);
        var failed = VisibleTrainingProgresses().Count(p => p.TrainingId == t.Id &&
                                                  p.Status == TrainingProgressStatus.ExamFailed);
        long total = notStarted + inProgress + study + passed + failed;
        long done = study + passed;
        double completion = total == 0 ? 0 : Math.Round(100.0 * done / total, 1);
        long withExam = passed + failed;
        double passRate = withExam == 0 ? 0 : Math.Round(100.0 * passed / withExam, 1);

        decimal? avgScore = null;
        var attemptsFor = VisibleTrainingExamAttempts()
            .Where(a => a.TrainingId == t.Id && a.Score.HasValue)
            .Select(a => a.Score!.Value)
            .ToList();
        if (attemptsFor.Count > 0) avgScore = Math.Round(attemptsFor.Average(), 2);

        return new TrainingStatsDto
        {
            TrainingId = t.Id,
            TrainingTitle = t.Title,
            IsMandatory = t.IsMandatory,
            MandatoryKind = t.MandatoryKind,
            CategoryId = t.CategoryId,
            CategoryName = t.Category?.Name ?? string.Empty,
            TotalAssignedPersonnel = total,
            NotStartedCount = notStarted,
            InProgressCount = inProgress,
            StudyCompletedCount = study,
            ExamPassedCount = passed,
            ExamFailedCount = failed,
            CompletionRatePercent = completion,
            PassRatePercent = passRate,
            AverageScore = avgScore
        };
    }

    public async Task<PagedResponse<TrainingStatsDto>> GetTrainingStatsPagedAsync(
        int pageNumber = 1,
        int pageSize = 20,
        int? categoryId = null,
        string? search = null,
        CancellationToken ct = default)
    {
        var q = _db.Trainings
            .Include(t => t.Category)
            .AsNoTracking()
            .AsQueryable();

        if (categoryId.HasValue) q = q.Where(t => t.CategoryId == categoryId.Value);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(t => t.Title.Contains(s));
        }

        var total = await q.CountAsync(ct);
        var page = await q
            .OrderByDescending(t => t.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var list = page.Select(BuildTrainingStats).ToList();

        return new PagedResponse<TrainingStatsDto>
        {
            Items = list,
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<PagedResponse<AdminProgressRowDto>> GetAdminProgressPagedAsync(
        int pageNumber = 1,
        int pageSize = 20,
        int? trainingId = null,
        int? categoryId = null,
        string? role = null,
        string? userId = null,
        CancellationToken ct = default)
    {
        var progressesQ = VisibleTrainingProgresses()
            .Include(p => p.Training)
            .ThenInclude(t => t!.Category)
            .AsNoTracking();

        if (trainingId.HasValue) progressesQ = progressesQ.Where(p => p.TrainingId == trainingId.Value);
        if (categoryId.HasValue) progressesQ = progressesQ.Where(p => p.Training!.CategoryId == categoryId.Value);
        if (!string.IsNullOrWhiteSpace(userId)) progressesQ = progressesQ.Where(p => p.UserId == userId);

        var all = await progressesQ.ToListAsync(ct);

        // Filter by user role (via IdentityRole join): manual lookup
        var userIds = all.Select(p => p.UserId).Distinct().ToList();

        // Get role names via UserManager equivalent: use raw DbSets for Users + UserRoles + Roles (identity tables)
        var userToRoles = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);

        var users = await _db.Users
            .Where(u => userIds.Contains(u.Id))
            .Select(u => new { u.Id, u.FirstName, u.LastName })
            .ToListAsync(ct);

        // Identity tables mapping: Microsoft.AspNetCore.Identity tables (AspNetUserRoles, AspNetRoles).
        var roleRows = await (
            from ur in _db.Set<IdentityUserRole<string>>()
            join r in _db.Set<IdentityRole>() on ur.RoleId equals r.Id
            where userIds.Contains(ur.UserId)
            select new { ur.UserId, r.Name }
        ).ToListAsync(ct);

        foreach (var row in roleRows)
        {
            if (!userToRoles.ContainsKey(row.UserId)) userToRoles[row.UserId] = new List<string>();
            userToRoles[row.UserId].Add(row.Name);
        }

        if (!string.IsNullOrWhiteSpace(role))
        {
            all = all.Where(p =>
                userToRoles.TryGetValue(p.UserId, out var roles) &&
                roles.Contains(role, StringComparer.OrdinalIgnoreCase)).ToList();
        }

        var attemptAggs = await VisibleTrainingExamAttempts()
            .Where(a => userIds.Contains(a.UserId))
            .GroupBy(a => new { a.UserId, a.TrainingId })
            .Select(g => new
            {
                g.Key.UserId,
                g.Key.TrainingId,
                Count = g.Count(),
                LastScore = g.OrderByDescending(x => x.AttemptedAt).Select(x => x.Score).FirstOrDefault(),
                LastPassed = g.OrderByDescending(x => x.AttemptedAt).Select(x => (bool?)x.IsPassed).FirstOrDefault(),
                LastAttempted = g.OrderByDescending(x => x.AttemptedAt).Select(x => (DateTime?)x.AttemptedAt).FirstOrDefault()
            })
            .ToListAsync(ct);

        string? DisplayRole(string? uid)
        {
            if (uid == null) return null;
            if (!userToRoles.TryGetValue(uid, out var roles)) return null;
            return roles.FirstOrDefault();
        }

        var total = all.Count;
        var page = all
            .OrderByDescending(p => p.LastReadAt ?? p.StartedAt ?? DateTime.MinValue)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(p =>
            {
                var u = users.FirstOrDefault(x => x.Id == p.UserId);
                var agg = attemptAggs.FirstOrDefault(a => a.UserId == p.UserId && a.TrainingId == p.TrainingId);
                var t = p.Training!;
                return new AdminProgressRowDto
                {
                    UserId = p.UserId,
                    UserFullName = u != null ? $"{u.FirstName} {u.LastName}".Trim() : p.UserId,
                    UserRole = DisplayRole(p.UserId) ?? string.Empty,
                    UserRoleDisplayName = DisplayRole(p.UserId),
                    TrainingId = t.Id,
                    TrainingTitle = t.Title,
                    TrainingIsMandatory = t.IsMandatory,
                    TrainingMandatoryKind = t.MandatoryKind,
                    ProgressStatus = p.Status,
                    ProgressPercent = p.ProgressPercent,
                    StudyCompletedAt = p.StudyCompletedAt,
                    ExamAttemptsCount = agg?.Count ?? 0,
                    LastExamScore = agg?.LastScore,
                    LastExamPassed = agg?.LastPassed,
                    LastExamAttemptedAt = agg?.LastAttempted
                };
            })
            .ToList();

        return new PagedResponse<AdminProgressRowDto>
        {
            Items = page,
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<List<AdminProgressRowDto>> GetTrainingProgressDetailAsync(int trainingId, CancellationToken ct = default)
    {
        var res = await GetAdminProgressPagedAsync(
            pageNumber: 1,
            pageSize: 10000,
            trainingId: trainingId,
            ct: ct);
        return res.Items;
    }
}
