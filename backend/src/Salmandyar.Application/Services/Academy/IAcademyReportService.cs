using Salmandyar.Application.DTOs.Academy;
using Salmandyar.Application.DTOs.Common;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace Salmandyar.Application.Services.Academy;

public interface IAcademyReportService
{
    Task<AcademyDashboardStatsDto> GetDashboardStatsAsync(CancellationToken ct = default);

    Task<PagedResponse<TrainingStatsDto>> GetTrainingStatsPagedAsync(
        int pageNumber = 1,
        int pageSize = 20,
        int? categoryId = null,
        string? search = null,
        CancellationToken ct = default);

    Task<PagedResponse<AdminProgressRowDto>> GetAdminProgressPagedAsync(
        int pageNumber = 1,
        int pageSize = 20,
        int? trainingId = null,
        int? categoryId = null,
        string? role = null,
        string? userId = null,
        CancellationToken ct = default);

    Task<List<AdminProgressRowDto>> GetTrainingProgressDetailAsync(int trainingId, CancellationToken ct = default);
}
