using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Academy;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Academy;
using Salmandyar.Domain.Entities.Academy;
using Salmandyar.Domain.Entities.Assessments;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;
namespace Salmandyar.Infrastructure.Services.Academy;

public class AcademyService : IAcademyService
{
    private readonly ApplicationDbContext _db;
    private readonly ITenantContext _tenant;

    public AcademyService(ApplicationDbContext db, ITenantContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private static List<string>? DeserializeRoles(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<string>();
        try { return JsonSerializer.Deserialize<List<string>>(json, JsonOptions) ?? new List<string>(); }
        catch { return new List<string>(); }
    }

    private static string SerializeRoles(IEnumerable<string> roles)
    {
        return JsonSerializer.Serialize(roles ?? new List<string>(), JsonOptions);
    }

    private static string GenerateSlug(string title, int? id = null)
    {
        var safe = string.Join("-", (title ?? string.Empty)
            .Trim()
            .Replace(":", "-")
            .Replace("/", "-")
            .Replace(" ", "-")
            .Split(new[] { '-' }, StringSplitOptions.RemoveEmptyEntries));
        if (id.HasValue) return $"{id.Value}-{safe}";
        return safe;
    }

    private static TrainingSummaryDto MapSummary(Training t) => new()
    {
        Id = t.Id,
        Title = t.Title,
        Slug = t.Slug,
        ShortDescription = t.ShortDescription,
        CoverImageUrl = t.CoverImageUrl,
        EstimatedDurationMinutes = t.EstimatedDurationMinutes,
        CategoryId = t.CategoryId,
        CategoryName = t.Category != null ? t.Category.Name : string.Empty,
        IsMandatory = t.IsMandatory,
        MandatoryKind = t.MandatoryKind,
        Status = t.Status,
        PublishedAt = t.PublishedAt,
        AssessmentFormId = t.AssessmentFormId,
        MaxExamAttempts = t.MaxExamAttempts,
        AllowedRoles = DeserializeRoles(t.AllowedRolesJson) ?? new List<string>()
    };

    private static TrainingDetailDto MapDetail(Training t, AssessmentForm? form = null)
    {
        var summary = MapSummary(t);
        return new TrainingDetailDto
        {
            Id = summary.Id,
            Title = summary.Title,
            Slug = summary.Slug,
            ShortDescription = summary.ShortDescription,
            CoverImageUrl = summary.CoverImageUrl,
            EstimatedDurationMinutes = summary.EstimatedDurationMinutes,
            CategoryId = summary.CategoryId,
            CategoryName = summary.CategoryName,
            IsMandatory = summary.IsMandatory,
            MandatoryKind = summary.MandatoryKind,
            Status = summary.Status,
            PublishedAt = summary.PublishedAt,
            AssessmentFormId = summary.AssessmentFormId,
            MaxExamAttempts = summary.MaxExamAttempts,
            AllowedRoles = summary.AllowedRoles,
            ContentJson = t.ContentJson,
            ContentHtml = t.ContentHtml,
            PassingThresholdPercent = t.PassingThresholdPercent,
            ScientificSource = t.ScientificSource,
            LastReviewedDate = t.LastReviewedDate,
            ApprovedBy = t.ApprovedBy,
            CreatedAt = t.CreatedAt,
            UpdatedAt = t.UpdatedAt,
            AssessmentFormTitle = form != null ? form.Title : null
        };
    }

    public async Task<List<TrainingCategoryDto>> GetAllCategoriesAsync(bool onlyActive = true, CancellationToken ct = default)
    {
        var q = _db.TrainingCategories.AsQueryable();
        if (onlyActive) q = q.Where(c => c.IsActive);

        var list = await q
            .OrderBy(c => c.SortOrder)
            .ThenBy(c => c.Name)
            .Select(c => new TrainingCategoryDto
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug,
                Description = c.Description,
                SortOrder = c.SortOrder,
                IsActive = c.IsActive,
                TrainingCount = c.Trainings.Count
            })
            .ToListAsync(ct);

        return list;
    }

    public async Task<TrainingCategoryDto> GetCategoryByIdAsync(int id, CancellationToken ct = default)
    {
        var c = await _db.TrainingCategories
            .Include(x => x.Trainings)
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new KeyNotFoundException($"دسته‌بندی با شناسه {id} یافت نشد");

        return new TrainingCategoryDto
        {
            Id = c.Id,
            Name = c.Name,
            Slug = c.Slug,
            Description = c.Description,
            SortOrder = c.SortOrder,
            IsActive = c.IsActive,
            TrainingCount = c.Trainings?.Count ?? 0
        };
    }

    public async Task<TrainingCategoryDto> CreateCategoryAsync(CreateTrainingCategoryDto dto, CancellationToken ct = default)
    {
        var entity = new TrainingCategory
        {
            Name = dto.Name.Trim(),
            Slug = string.IsNullOrWhiteSpace(dto.Slug) ? GenerateSlug(dto.Name) : dto.Slug.Trim(),
            Description = dto.Description,
            SortOrder = dto.SortOrder,
            IsActive = dto.IsActive,
            CreatedAt = DateTime.UtcNow
        };

        _db.TrainingCategories.Add(entity);
        await _db.SaveChangesAsync(ct);
        return await GetCategoryByIdAsync(entity.Id, ct);
    }

    public async Task<TrainingCategoryDto> UpdateCategoryAsync(int id, UpdateTrainingCategoryDto dto, CancellationToken ct = default)
    {
        var c = await _db.TrainingCategories.FindAsync([id], ct)
            ?? throw new KeyNotFoundException($"دسته‌بندی با شناسه {id} یافت نشد");

        c.Name = dto.Name.Trim();
        c.Slug = string.IsNullOrWhiteSpace(dto.Slug) ? GenerateSlug(dto.Name, id) : dto.Slug.Trim();
        c.Description = dto.Description;
        c.SortOrder = dto.SortOrder;
        c.IsActive = dto.IsActive;
        c.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        return await GetCategoryByIdAsync(id, ct);
    }

    public async Task DeleteCategoryAsync(int id, CancellationToken ct = default)
    {
        var hasTraining = await _db.Trainings.AnyAsync(t => t.CategoryId == id, ct);
        if (hasTraining)
            throw new InvalidOperationException("دسته‌بندی دارای آموزش است و قابل حذف نیست. ابتدا آموزش‌ها را منتقل یا حذف کنید.");

        var c = await _db.TrainingCategories.FindAsync([id], ct);
        if (c == null) return;
        _db.TrainingCategories.Remove(c);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<PagedResponse<TrainingListItemAdminDto>> GetAdminTrainingsPagedAsync(
        int pageNumber = 1,
        int pageSize = 20,
        string? search = null,
        int? categoryId = null,
        TrainingStatus? status = null,
        bool? isMandatory = null,
        string? allowedRole = null,
        CancellationToken ct = default)
    {
        var q = _db.Trainings
            .Include(t => t.Category)
            .AsNoTracking()
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(t => t.Title.Contains(s) || t.ShortDescription.Contains(s));
        }
        if (categoryId.HasValue) q = q.Where(t => t.CategoryId == categoryId.Value);
        if (status.HasValue) q = q.Where(t => t.Status == status.Value);
        if (isMandatory.HasValue) q = q.Where(t => t.IsMandatory == isMandatory.Value);
        if (!string.IsNullOrWhiteSpace(allowedRole))
        {
            q = q.Where(t => t.AllowedRolesJson != null && t.AllowedRolesJson.Contains(allowedRole));
        }

        var total = await q.CountAsync(ct);

        var pagedTrainings = await q
            .OrderByDescending(t => t.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var trainingIds = pagedTrainings.Select(x => x.Id).Distinct().ToList();

        var progressStats = trainingIds.Count == 0
            ? new Dictionary<int, (int ProgressCount, int CompletedCount, int PassedCount)>()
            : await _db.TrainingProgresses
                .Where(p => trainingIds.Contains(p.TrainingId) &&
                            _db.VisibleOrganizationUserIds(_tenant).Contains(p.UserId))
                .GroupBy(p => p.TrainingId)
                .Select(g => new
                {
                    TrainingId = g.Key,
                    ProgressCount = g.Count(),
                    CompletedCount = g.Count(p =>
                        p.Status == TrainingProgressStatus.StudyCompleted ||
                        p.Status == TrainingProgressStatus.ExamPassed),
                    PassedCount = g.Count(p => p.Status == TrainingProgressStatus.ExamPassed)
                })
                .ToDictionaryAsync(k => k.TrainingId, v => (v.ProgressCount, v.CompletedCount, v.PassedCount), ct);

        var list = pagedTrainings.Select(t =>
        {
            var s = MapSummary(t);
            progressStats.TryGetValue(t.Id, out var stats);
            return new TrainingListItemAdminDto
            {
                Id = s.Id,
                Title = s.Title,
                Slug = s.Slug,
                ShortDescription = s.ShortDescription,
                CoverImageUrl = s.CoverImageUrl,
                EstimatedDurationMinutes = s.EstimatedDurationMinutes,
                CategoryId = s.CategoryId,
                CategoryName = s.CategoryName,
                IsMandatory = s.IsMandatory,
                MandatoryKind = s.MandatoryKind,
                Status = s.Status,
                PublishedAt = s.PublishedAt,
                AssessmentFormId = s.AssessmentFormId,
                MaxExamAttempts = s.MaxExamAttempts,
                AllowedRoles = s.AllowedRoles,
                TotalProgressCount = stats.ProgressCount,
                StudyCompletedCount = stats.CompletedCount,
                ExamPassedCount = stats.PassedCount
            };
        }).ToList();

        return new PagedResponse<TrainingListItemAdminDto>
        {
            Items = list,
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<PagedResponse<TrainingSummaryDto>> GetUserAllowedTrainingsPagedAsync(
        string userId,
        List<string> userRoles,
        int pageNumber = 1,
        int pageSize = 20,
        string? search = null,
        int? categoryId = null,
        TrainingProgressStatus? progressStatus = null,
        CancellationToken ct = default)
    {
        var publishedQ = _db.Trainings
            .Include(t => t.Category)
            .AsNoTracking()
            .Where(t => t.Status == TrainingStatus.Published);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            publishedQ = publishedQ.Where(t => t.Title.Contains(s) || t.ShortDescription.Contains(s));
        }
        if (categoryId.HasValue) publishedQ = publishedQ.Where(t => t.CategoryId == categoryId.Value);

        var allPublished = await publishedQ.ToListAsync(ct);
        var filtered = allPublished
            .Where(t =>
            {
                var allowed = DeserializeRoles(t.AllowedRolesJson) ?? new List<string>();
                return allowed.Count == 0 || userRoles.Any(r => allowed.Contains(r, StringComparer.OrdinalIgnoreCase));
            })
            .ToList();

        if (progressStatus.HasValue)
        {
            var idsByStatus = await _db.TrainingProgresses
                .Where(p => p.UserId == userId && p.Status == progressStatus.Value)
                .Select(p => p.TrainingId)
                .ToListAsync(ct);

            if (progressStatus.Value == TrainingProgressStatus.NotStarted)
            {
                var startedIds = await _db.TrainingProgresses
                    .Where(p => p.UserId == userId)
                    .Select(p => p.TrainingId)
                    .ToListAsync(ct);
                filtered = filtered.Where(t => !startedIds.Contains(t.Id)).ToList();
            }
            else
            {
                filtered = filtered.Where(t => idsByStatus.Contains(t.Id)).ToList();
            }
        }

        var total = filtered.Count;
        var page = filtered
            .OrderByDescending(t => t.PublishedAt ?? t.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(MapSummary)
            .ToList();

        return new PagedResponse<TrainingSummaryDto>
        {
            Items = page,
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<TrainingDetailDto?> GetTrainingByIdForUserAsync(int id, string userId, List<string> userRoles, CancellationToken ct = default)
    {
        var t = await _db.Trainings
            .Include(x => x.Category)
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id, ct);

        if (t == null) return null;
        if (t.Status != TrainingStatus.Published) return null;

        var allowed = DeserializeRoles(t.AllowedRolesJson) ?? new List<string>();
        var isAllowed = allowed.Count == 0 || userRoles.Any(r => allowed.Contains(r, StringComparer.OrdinalIgnoreCase));
        if (!isAllowed) return null;

        AssessmentForm? form = null;
        if (t.AssessmentFormId.HasValue)
        {
            form = await _db.AssessmentForms
                .AsNoTracking()
                .Select(f => new AssessmentForm { Id = f.Id, Title = f.Title })
                .FirstOrDefaultAsync(f => f.Id == t.AssessmentFormId.Value, ct);
        }

        return MapDetail(t, form);
    }

    public async Task<TrainingDetailDto?> GetTrainingByIdForAdminAsync(int id, CancellationToken ct = default)
    {
        var t = await _db.Trainings
            .Include(x => x.Category)
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        if (t == null) return null;

        AssessmentForm? form = null;
        if (t.AssessmentFormId.HasValue)
        {
            form = await _db.AssessmentForms
                .AsNoTracking()
                .Select(f => new AssessmentForm { Id = f.Id, Title = f.Title })
                .FirstOrDefaultAsync(f => f.Id == t.AssessmentFormId.Value, ct);
        }
        return MapDetail(t, form);
    }

    public async Task<TrainingDetailDto> CreateTrainingAsync(CreateTrainingDto dto, string createdById, CancellationToken ct = default)
    {
        var training = new Training
        {
            Title = dto.Title.Trim(),
            Slug = string.IsNullOrWhiteSpace(dto.Slug) ? GenerateSlug(dto.Title) : dto.Slug.Trim(),
            ShortDescription = dto.ShortDescription.Trim(),
            CoverImageUrl = dto.CoverImageUrl,
            ContentJson = dto.ContentJson,
            ContentHtml = dto.ContentHtml,
            EstimatedDurationMinutes = dto.EstimatedDurationMinutes,
            CategoryId = dto.CategoryId,
            AllowedRolesJson = SerializeRoles(dto.AllowedRoles ?? new List<string>()),
            AssessmentFormId = dto.AssessmentFormId,
            IsMandatory = dto.IsMandatory,
            MandatoryKind = dto.IsMandatory ? dto.MandatoryKind : MandatoryKind.None,
            PassingThresholdPercent = dto.PassingThresholdPercent,
            MaxExamAttempts = dto.MaxExamAttempts,
            ScientificSource = dto.ScientificSource,
            LastReviewedDate = dto.LastReviewedDate.HasValue ? DateTime.SpecifyKind(dto.LastReviewedDate.Value, DateTimeKind.Utc) : null,
            ApprovedBy = dto.ApprovedBy,
            Status = dto.Status,
            PublishedAt = dto.Status == TrainingStatus.Published ? DateTime.UtcNow : null,
            CreatedAt = DateTime.UtcNow,
            CreatedById = createdById,
            Version = 1
        };

        _db.Trainings.Add(training);
        await _db.SaveChangesAsync(ct);
        training.Slug = GenerateSlug(training.Title, training.Id);
        await _db.SaveChangesAsync(ct);

        return (await GetTrainingByIdForAdminAsync(training.Id, ct))!;
    }

    public async Task<TrainingDetailDto> UpdateTrainingAsync(int id, UpdateTrainingDto dto, CancellationToken ct = default)
    {
        var t = await _db.Trainings.FindAsync([id], ct)
            ?? throw new KeyNotFoundException($"آموزش با شناسه {id} یافت نشد");

        t.Title = dto.Title.Trim();
        t.Slug = string.IsNullOrWhiteSpace(dto.Slug) ? GenerateSlug(dto.Title, id) : dto.Slug.Trim();
        t.ShortDescription = dto.ShortDescription.Trim();
        t.CoverImageUrl = dto.CoverImageUrl;
        t.ContentJson = dto.ContentJson;
        t.ContentHtml = dto.ContentHtml;
        t.EstimatedDurationMinutes = dto.EstimatedDurationMinutes;
        t.CategoryId = dto.CategoryId;
        t.AllowedRolesJson = SerializeRoles(dto.AllowedRoles ?? new List<string>());
        // Note: Intentionally not clearing existing attempts when changing form id (preserves history per AC-R8)
        t.AssessmentFormId = dto.AssessmentFormId;
        t.IsMandatory = dto.IsMandatory;
        t.MandatoryKind = dto.IsMandatory ? dto.MandatoryKind : MandatoryKind.None;
        t.PassingThresholdPercent = dto.PassingThresholdPercent;
        t.MaxExamAttempts = dto.MaxExamAttempts;
        t.ScientificSource = dto.ScientificSource;
        t.LastReviewedDate = dto.LastReviewedDate.HasValue ? DateTime.SpecifyKind(dto.LastReviewedDate.Value, DateTimeKind.Utc) : null;
        t.ApprovedBy = dto.ApprovedBy;
        t.Status = dto.Status;
        if (dto.Status == TrainingStatus.Published && t.PublishedAt == null)
            t.PublishedAt = DateTime.UtcNow;
        t.UpdatedAt = DateTime.UtcNow;
        t.Version = (t.Version ?? 0) + 1;

        await _db.SaveChangesAsync(ct);
        return (await GetTrainingByIdForAdminAsync(id, ct))!;
    }

    public async Task ChangeTrainingStatusAsync(int id, TrainingStatus newStatus, CancellationToken ct = default)
    {
        var t = await _db.Trainings.FindAsync([id], ct)
            ?? throw new KeyNotFoundException($"آموزش با شناسه {id} یافت نشد");

        t.Status = newStatus;
        if (newStatus == TrainingStatus.Published && t.PublishedAt == null)
            t.PublishedAt = DateTime.UtcNow;
        t.UpdatedAt = DateTime.UtcNow;
        t.Version = (t.Version ?? 0) + 1;
        await _db.SaveChangesAsync(ct);
    }
}
