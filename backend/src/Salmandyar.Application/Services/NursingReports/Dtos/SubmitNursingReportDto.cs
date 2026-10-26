namespace Salmandyar.Application.Services.NursingReports.Dtos;

public record SubmitNursingReportDto(
    int CareRecipientId,
    string Shift,
    string Content, // The generated text
    List<SubmitReportItemDto> Items
);

public record SubmitReportItemDto(
    int ItemId,
    bool IsChecked,
    string Value // The text value for this item
);

/// <summary>
/// Full report data used to populate the edit form.
/// </summary>
public record NursingReportForEditDto(
    int Id,
    int CareRecipientId,
    string Shift,
    string Content,
    List<ReportItemValueDto> Items
);

public record ReportItemValueDto(
    int ItemId,
    bool IsChecked,
    string Value
);
