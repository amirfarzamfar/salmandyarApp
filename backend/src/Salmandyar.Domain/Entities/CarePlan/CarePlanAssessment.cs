using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

public class CarePlanAssessment
{
    public int Id { get; set; }

    public int CarePlanId { get; set; }
    public virtual CarePlan CarePlan { get; set; } = null!;

    public string GeneralCondition { get; set; } = string.Empty;
    public ConsciousnessLevel Consciousness { get; set; } = ConsciousnessLevel.Alert;
    public MobilityStatus Mobility { get; set; } = MobilityStatus.Independent;
    public FallRiskLevel FallRisk { get; set; } = FallRiskLevel.Low;
    public NutritionStatus Nutrition { get; set; } = NutritionStatus.Normal;
    public SkinRiskLevel SkinAndBedSore { get; set; } = SkinRiskLevel.Low;
    public CognitiveStatus CognitiveAndPsych { get; set; } = CognitiveStatus.Normal;
    public string SpecialNeeds { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;

    /// <summary>شماره نسخه برنامه‌ای که این ارزیابی به آن تعلق دارد</summary>
    public int PlanVersion { get; set; } = 1;

    public DateTime RecordedAtUtc { get; set; } = DateTime.UtcNow;
    public string? RecordedById { get; set; }
}
