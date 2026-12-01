namespace Salmandyar.Application.Services.ReportConfig.Dtos;

/// <summary>سناریوی مراقبتی به‌همراه آیتم‌های اختصاصی آن در هر سه دسته گزارش.</summary>
public record ReportScenarioDto(
    int Id,
    string Code,
    string Title,
    string GroupKey,
    string GroupTitle,
    int Order,
    bool IsActive,
    List<ReportItemDto> Items);

/// <summary>گروه بالینی سناریوها (مثال: سالمندان و مراقبت عمومی).</summary>
public record ReportScenarioGroupDto(
    string Key,
    string Title,
    int Order,
    List<ReportScenarioDto> Scenarios);

/// <summary>
/// کاتالوگ کامل کتابخانه گزارش پرستاری برای فرم پرستار:
/// دسته‌های اصلی (۳ دسته) و گروه‌های سناریو با آیتم‌های اختصاصی هر سناریو.
/// </summary>
public record NursingReportCatalogDto(
    List<ReportCategoryDto> Categories,
    List<ReportScenarioGroupDto> Groups);

public record CreateReportScenarioDto(
    string Title,
    string GroupKey,
    string? GroupTitle,
    int Order,
    bool IsActive = true,
    string? Code = null);

public record UpdateReportScenarioDto(
    string Title,
    string GroupKey,
    string? GroupTitle,
    int Order,
    bool IsActive);
