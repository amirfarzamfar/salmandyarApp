using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Academy;

public class TrainingExamAttempt
{
    public int Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public int TrainingId { get; set; }
    public int? AssessmentSubmissionId { get; set; }
    public int AttemptNumber { get; set; }
    public decimal? Score { get; set; }
    public decimal? PassingThreshold { get; set; }
    public bool IsPassed { get; set; }
    public MandatoryKind MandatoryKindSnapshot { get; set; } = MandatoryKind.None;
    public DateTime AttemptedAt { get; set; }

    public Training? Training { get; set; }
    public User? User { get; set; }
}
