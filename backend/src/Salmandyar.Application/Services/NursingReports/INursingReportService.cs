using Salmandyar.Application.Services.NursingReports.Dtos;
using Salmandyar.Domain.Entities;

namespace Salmandyar.Application.Services.NursingReports;

public interface INursingReportService
{
    Task<NursingReport> CreateReportAsync(string authorId, SubmitNursingReportDto dto);
    Task<List<NursingReportDto>> GetReportsByAuthorAsync(string authorId);
    Task<NursingReportForEditDto?> GetReportForEditAsync(int id);
    Task<bool> CanUserEditReportAsync(string userId, IReadOnlyList<string> roles, bool hasEditPermission, int reportId);
    Task<NursingReport> UpdateReportAsync(string userId, IReadOnlyList<string> roles, bool hasEditPermission, int reportId, SubmitNursingReportDto dto);
    Task DeleteReportAsync(string userId, IReadOnlyList<string> roles, bool hasDeletePermission, int reportId);
}
