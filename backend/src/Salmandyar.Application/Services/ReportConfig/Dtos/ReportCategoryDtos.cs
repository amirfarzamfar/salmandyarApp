namespace Salmandyar.Application.Services.ReportConfig.Dtos;

public record ReportCategoryDto(int Id, string? Code, string Title, int Order, bool IsActive, List<ReportItemDto> Items);

public record CreateReportCategoryDto(string Title, int Order, bool IsActive = true, string? Code = null);

public record UpdateReportCategoryDto(string Title, int Order, bool IsActive);
