namespace Salmandyar.Application.Services.ReportConfig.Dtos;

public record ReportItemDto(
    int Id,
    int CategoryId,
    string Title,
    string DefaultValue,
    int? ParentId,
    int Order,
    bool IsActive,
    string? Code,
    int? ScenarioId,
    string InputType,
    string? Unit,
    List<ReportItemDto> SubItems);

public record CreateReportItemDto(
    int CategoryId,
    string Title,
    string DefaultValue,
    int? ParentId,
    int Order,
    int? ScenarioId = null,
    string? InputType = null,
    string? Unit = null,
    string? Code = null);

public record UpdateReportItemDto(
    string Title,
    string DefaultValue,
    int Order,
    bool IsActive,
    string? InputType = null,
    string? Unit = null);
