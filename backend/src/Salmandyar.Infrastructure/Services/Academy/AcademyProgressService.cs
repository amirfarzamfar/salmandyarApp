using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Academy;
using Salmandyar.Application.DTOs.Assessments;
using Salmandyar.Application.Services.Academy;
using Salmandyar.Application.Services.Assessments;
using Salmandyar.Domain.Entities.Academy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Academy;

public class AcademyProgressService : IAcademyProgressService
{
    private readonly ApplicationDbContext _db;
    private readonly IAssessmentService _assessmentService;

    public AcademyProgressService(ApplicationDbContext db, IAssessmentService assessmentService)
    {
        _db = db;
        _assessmentService = assessmentService;
    }

    private static List<string>? DeserializeRoles(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<string>();
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>(); }
        catch { return new List<string>(); }
    }

    public async Task<UserProgressDashboardSummaryDto> GetUserProgressDashboardAsync(string userId, CancellationToken ct = default)
    {
        var progresses = await _db.TrainingProgresses
            .Include(p => p.Training)
            .ThenInclude(t => t!.Category)
            .AsNoTracking()
            .Where(p => p.UserId == userId)
            .ToListAsync(ct);

        var attempts = await _db.TrainingExamAttempts
            .AsNoTracking()
            .Where(a => a.UserId == userId)
            .GroupBy(a => a.TrainingId)
            .Select(g => new
            {
                TrainingId = g.Key,
                Count = g.Count(),
                Last = g.OrderByDescending(x => x.AttemptedAt).FirstOrDefault()
            })
            .ToDictionaryAsync(x => x.TrainingId, x => x, ct);

        var list = progresses.Select(p =>
        {
            var t = p.Training!;
            attempts.TryGetValue(t.Id, out var agg);
            return new UserProgressSummaryDto
            {
                TrainingId = t.Id,
                TrainingTitle = t.Title,
                Status = p.Status,
                ProgressPercent = p.ProgressPercent,
                LastReadAt = p.LastReadAt,
                StartedAt = p.StartedAt,
                StudyCompletedAt = p.StudyCompletedAt,
                IsMandatory = t.IsMandatory,
                MandatoryKind = t.MandatoryKind,
                ExamAttemptsCount = agg?.Count ?? 0,
                LastExamScore = agg?.Last?.Score,
                LastExamPassed = agg?.Last?.IsPassed,
                LastExamAttemptedAt = agg?.Last?.AttemptedAt,
                MaxExamAttempts = t.MaxExamAttempts == 0 ? null : t.MaxExamAttempts,
                TrainingAssessmentFormId = t.AssessmentFormId,
                PublishedAt = t.PublishedAt,
                CategoryName = t.Category?.Name ?? string.Empty,
                CoverImageUrl = t.CoverImageUrl,
                EstimatedDurationMinutes = t.EstimatedDurationMinutes
            };
        }).ToList();

        // Include trainings user hasn't started yet (but allowed).
        // For accurate role-filtering in an API layer we pass roles; here we keep it based on started records for dashboard speed.

        var mandatoryPending = list.Count(s => s.IsMandatory && s.Status != TrainingProgressStatus.ExamPassed
                                                              && s.Status != TrainingProgressStatus.StudyCompleted);

        var inProgress = list.Count(s => s.Status == TrainingProgressStatus.InProgress);
        var completed = list.Count(s => s.Status == TrainingProgressStatus.StudyCompleted);
        var examPassed = list.Count(s => s.Status == TrainingProgressStatus.ExamPassed);

        int overall = 0;
        if (list.Count > 0)
        {
            var sum = list.Sum(s => s.Status == TrainingProgressStatus.ExamPassed ? 100 :
                                   s.Status == TrainingProgressStatus.StudyCompleted ? 80 :
                                   s.ProgressPercent);
            overall = (int)Math.Round((double)sum / list.Count, 0, MidpointRounding.AwayFromZero);
            if (overall > 100) overall = 100;
            if (overall < 0) overall = 0;
        }

        return new UserProgressDashboardSummaryDto
        {
            All = list,
            TotalMandatoryPending = mandatoryPending,
            TotalInProgress = inProgress,
            TotalCompleted = completed,
            TotalExamPassed = examPassed,
            OverallProgressPercent = overall
        };
    }

    public async Task StartProgressAsync(string userId, int trainingId, CancellationToken ct = default)
    {
        var existing = await _db.TrainingProgresses
            .FirstOrDefaultAsync(p => p.UserId == userId && p.TrainingId == trainingId, ct);

        if (existing != null)
        {
            if (existing.Status == TrainingProgressStatus.NotStarted)
            {
                existing.Status = TrainingProgressStatus.InProgress;
                existing.StartedAt ??= DateTime.UtcNow;
                existing.LastReadAt = DateTime.UtcNow;
                existing.Version = (existing.Version ?? 0) + 1;
                await _db.SaveChangesAsync(ct);
            }
            return;
        }

        var training = await _db.Trainings.FindAsync([trainingId], ct);
        if (training == null) throw new KeyNotFoundException($"آموزش {trainingId} یافت نشد");
        if (training.Status != TrainingStatus.Published)
            throw new InvalidOperationException("آموزش منتشر نشده قابل شروع نیست");

        var p = new TrainingProgress
        {
            UserId = userId,
            TrainingId = trainingId,
            Status = TrainingProgressStatus.InProgress,
            ProgressPercent = 0,
            StartedAt = DateTime.UtcNow,
            LastReadAt = DateTime.UtcNow,
            Version = 1
        };
        _db.TrainingProgresses.Add(p);
        await _db.SaveChangesAsync(ct);
    }

    public async Task UpdateProgressAsync(string userId, int trainingId, UpdateProgressDto dto, CancellationToken ct = default)
    {
        var p = await _db.TrainingProgresses
            .FirstOrDefaultAsync(x => x.UserId == userId && x.TrainingId == trainingId, ct);

        if (p == null)
        {
            p = new TrainingProgress
            {
                UserId = userId,
                TrainingId = trainingId,
                Status = TrainingProgressStatus.InProgress,
                ProgressPercent = Math.Clamp(dto.ProgressPercent, 0, 100),
                LastReadSectionKey = dto.LastReadSectionKey,
                StartedAt = DateTime.UtcNow,
                LastReadAt = DateTime.UtcNow,
                Version = 1
            };
            _db.TrainingProgresses.Add(p);
        }
        else
        {
            if (p.Status == TrainingProgressStatus.NotStarted)
                p.Status = TrainingProgressStatus.InProgress;

            // Enforce monotonic progress to prevent frontend tampering (can only go up, unless StudyCompleted/Passed state).
            if (p.Status != TrainingProgressStatus.StudyCompleted &&
                p.Status != TrainingProgressStatus.ExamPassed)
            {
                if (dto.ProgressPercent > p.ProgressPercent)
                    p.ProgressPercent = Math.Clamp(dto.ProgressPercent, 0, 100);
            }

            p.LastReadSectionKey = dto.LastReadSectionKey ?? p.LastReadSectionKey;
            p.LastReadAt = DateTime.UtcNow;
            p.StartedAt ??= DateTime.UtcNow;
            p.Version = (p.Version ?? 0) + 1;
        }

        await _db.SaveChangesAsync(ct);
    }

    public async Task<CompleteStudyResultDto> CompleteStudyAsync(string userId, int trainingId, CancellationToken ct = default)
    {
        var p = await _db.TrainingProgresses
            .Include(x => x.Training)
            .FirstOrDefaultAsync(x => x.UserId == userId && x.TrainingId == trainingId, ct);

        if (p == null)
        {
            p = new TrainingProgress
            {
                UserId = userId,
                TrainingId = trainingId,
                Status = TrainingProgressStatus.InProgress,
                ProgressPercent = 100,
                StartedAt = DateTime.UtcNow,
                LastReadAt = DateTime.UtcNow,
                Version = 1
            };
            _db.TrainingProgresses.Add(p);
            await _db.SaveChangesAsync(ct);
        }

        if (p.Status == TrainingProgressStatus.StudyCompleted ||
            p.Status == TrainingProgressStatus.ExamPassed)
        {
            // Idempotent: do nothing extra for transition (AC-R5)
            var e = await GetExamEligibilityAsync(userId, trainingId, ct);
            return new CompleteStudyResultDto
            {
                TrainingProgressId = p.Id,
                NewStatus = p.Status,
                StudyCompletedAt = p.StudyCompletedAt ?? DateTime.UtcNow,
                IsEligibleForExam = e.IsEligible,
                IneligibilityReason = e.Reason
            };
        }

        p.Status = TrainingProgressStatus.StudyCompleted;
        p.ProgressPercent = 100;
        p.StudyCompletedAt = DateTime.UtcNow;
        p.LastReadAt = DateTime.UtcNow;
        p.Version = (p.Version ?? 0) + 1;
        await _db.SaveChangesAsync(ct);

        var eligibility = await GetExamEligibilityAsync(userId, trainingId, ct);
        return new CompleteStudyResultDto
        {
            TrainingProgressId = p.Id,
            NewStatus = p.Status,
            StudyCompletedAt = p.StudyCompletedAt.Value,
            IsEligibleForExam = eligibility.IsEligible,
            IneligibilityReason = eligibility.Reason
        };
    }

    public async Task<ExamEligibilityDto> GetExamEligibilityAsync(string userId, int trainingId, CancellationToken ct = default)
    {
        var training = await _db.Trainings.FindAsync([trainingId], ct);
        if (training == null)
            return new ExamEligibilityDto { IsEligible = false, Reason = "آموزش یافت نشد." };

        if (!training.AssessmentFormId.HasValue)
            return new ExamEligibilityDto
            {
                IsEligible = false,
                Reason = "این آموزش آزمون مرتبط ندارد.",
                HasExam = false,
                StudyCompleted = false
            };

        var progress = await _db.TrainingProgresses
            .FirstOrDefaultAsync(p => p.UserId == userId && p.TrainingId == trainingId, ct);

        bool studyCompleted = progress != null &&
                               (progress.Status == TrainingProgressStatus.StudyCompleted ||
                                progress.Status == TrainingProgressStatus.ExamPassed);

        if (!studyCompleted)
            return new ExamEligibilityDto
            {
                IsEligible = false,
                Reason = "لطفاً ابتدا مطالعه آموزش را تکمیل کنید.",
                HasExam = true,
                StudyCompleted = false,
                AssessmentFormId = training.AssessmentFormId,
                PassingThresholdPercent = training.PassingThresholdPercent
            };

        int maxAttempts = training.MaxExamAttempts;
        int attemptsCount = await _db.TrainingExamAttempts
            .CountAsync(a => a.UserId == userId && a.TrainingId == trainingId, ct);

        if (maxAttempts > 0 && attemptsCount >= maxAttempts)
            return new ExamEligibilityDto
            {
                IsEligible = false,
                Reason = $"دفعات مجاز شرکت در آزمون (${maxAttempts}) تمام شده است.",
                HasExam = true,
                StudyCompleted = true,
                AttemptsUsed = attemptsCount,
                MaxAttempts = maxAttempts,
                AssessmentFormId = training.AssessmentFormId,
                PassingThresholdPercent = training.PassingThresholdPercent
            };

        return new ExamEligibilityDto
        {
            IsEligible = true,
            HasExam = true,
            StudyCompleted = true,
            AttemptsUsed = attemptsCount,
            MaxAttempts = maxAttempts,
            AssessmentFormId = training.AssessmentFormId,
            PassingThresholdPercent = training.PassingThresholdPercent
        };
    }

    public async Task<TrainingExamAttemptDto> SaveExamResultAsync(string userId, int trainingId, SaveExamResultDto dto, CancellationToken ct = default)
    {
        var training = await _db.Trainings.FindAsync([trainingId], ct)
            ?? throw new KeyNotFoundException($"آموزش {trainingId} یافت نشد");

        var eligibility = await GetExamEligibilityAsync(userId, trainingId, ct);
        if (!eligibility.IsEligible)
            throw new InvalidOperationException(eligibility.Reason ?? "شما مجاز به ثبت نتیجه آزمون نیستید.");

        // ===== Security: Recompute score/threshold/isPassed from DB, NEVER trust client =====
        decimal realScore = 0;
        bool realIsPassed;
        if (dto.AssessmentSubmissionId > 0)
        {
            var submission = await _db.AssessmentSubmissions
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.Id == dto.AssessmentSubmissionId, ct);
            if (submission == null || submission.UserId != userId)
                throw new InvalidOperationException("شناسه ارسال آزمون نامعتبر یا متعلق به شما نیست.");
            if (training.AssessmentFormId.HasValue && submission.FormId != training.AssessmentFormId.Value)
                throw new InvalidOperationException("فرم آزمون با آموزش مطابقت ندارد.");
            realScore = (decimal)submission.TotalScore;
        }
        else
        {
            realScore = dto.Score ?? 0;
        }

        decimal realThreshold = training.PassingThresholdPercent ?? 0;
        if (realThreshold > 0)
            realIsPassed = realScore >= realThreshold;
        else
            realIsPassed = dto.IsPassed; // Fallback only when Training has no threshold

        var attemptsCount = await _db.TrainingExamAttempts
            .CountAsync(a => a.UserId == userId && a.TrainingId == trainingId, ct);

        var attempt = new TrainingExamAttempt
        {
            UserId = userId,
            TrainingId = trainingId,
            AssessmentSubmissionId = dto.AssessmentSubmissionId,
            AttemptNumber = attemptsCount + 1,
            Score = realScore,
            PassingThreshold = realThreshold,
            IsPassed = realIsPassed,
            MandatoryKindSnapshot = training.MandatoryKind,
            AttemptedAt = DateTime.UtcNow
        };
        _db.TrainingExamAttempts.Add(attempt);

        var progress = await _db.TrainingProgresses
            .FirstOrDefaultAsync(p => p.UserId == userId && p.TrainingId == trainingId, ct);

        if (progress != null)
        {
            progress.Status = realIsPassed
                ? TrainingProgressStatus.ExamPassed
                : TrainingProgressStatus.ExamFailed;
            progress.LastReadAt = DateTime.UtcNow;
            progress.Version = (progress.Version ?? 0) + 1;
        }

        await _db.SaveChangesAsync(ct);

        return new TrainingExamAttemptDto
        {
            Id = attempt.Id,
            TrainingId = attempt.TrainingId,
            AttemptNumber = attempt.AttemptNumber,
            Score = attempt.Score,
            PassingThreshold = attempt.PassingThreshold,
            IsPassed = attempt.IsPassed,
            AttemptedAt = attempt.AttemptedAt,
            AssessmentSubmissionId = attempt.AssessmentSubmissionId
        };
    }

    public async Task<TrainingExamAttemptDto> SubmitExamForTrainingAsync(string userId, int trainingId, SubmitAssessmentDto dto, CancellationToken ct = default)
    {
        var training = await _db.Trainings.FindAsync([trainingId], ct)
            ?? throw new KeyNotFoundException($"آموزش {trainingId} یافت نشد");

        if (!training.AssessmentFormId.HasValue)
            throw new InvalidOperationException("این آموزش آزمون مرتبط ندارد.");

        // Security: Force the submitted FormId to match the one assigned to this training.
        dto.FormId = training.AssessmentFormId.Value;
        dto.CareRecipientId = null; // Academy exams are user-level (not patient-related).
        dto.SubmissionId = null;    // Always a fresh attempt (allowResubmission handles duplicates).
        dto.SaveAsDraft = false;

        var eligibility = await GetExamEligibilityAsync(userId, trainingId, ct);
        if (!eligibility.IsEligible)
            throw new InvalidOperationException(eligibility.Reason ?? "شما مجاز به شرکت در آزمون نیستید.");

        // Delegate scoring & persistence to Assessment engine.
        // allowResubmission: true -> bypass the "already submitted" check for this form.
        _ = await _assessmentService.SubmitAssessmentAsync(userId, dto, allowResubmission: true);

        // Look up most recent submission for (userId, formId) to get authoritative ID + TotalScore.
        var submission = await _db.AssessmentSubmissions
            .AsNoTracking()
            .Where(s => s.UserId == userId && s.FormId == training.AssessmentFormId.Value)
            .OrderByDescending(s => s.SubmittedAt)
            .ThenByDescending(s => s.Id)
            .FirstOrDefaultAsync(ct);

        if (submission == null)
            throw new InvalidOperationException("پس از ثبت، رکورد آزمون در پایگاه داده یافت نشد.");

        // Delegate to SaveExamResult which performs the final tamper-proof computation + progress transition.
        return await SaveExamResultAsync(userId, trainingId, new SaveExamResultDto
        {
            AssessmentSubmissionId = submission.Id,
            Score = (decimal)submission.TotalScore,
            PassingThreshold = training.PassingThresholdPercent,
            IsPassed = training.PassingThresholdPercent.HasValue
                ? (decimal)submission.TotalScore >= training.PassingThresholdPercent.Value
                : false
        }, ct);
    }
}
