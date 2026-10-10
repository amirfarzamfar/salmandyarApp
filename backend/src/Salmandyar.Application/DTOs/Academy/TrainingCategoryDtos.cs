using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Application.DTOs.Academy;

public class TrainingCategoryDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; }
    public int TrainingCount { get; set; }
}

public class CreateTrainingCategoryDto
{
    [MaxLength(200)] public string Name { get; set; } = string.Empty;
    [MaxLength(250)] public string? Slug { get; set; }
    [MaxLength(1000)] public string? Description { get; set; }
    public int SortOrder { get; set; } = 0;
    public bool IsActive { get; set; } = true;
}

public class UpdateTrainingCategoryDto : CreateTrainingCategoryDto
{
}
