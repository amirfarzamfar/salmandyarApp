using Salmandyar.Application.DTOs.Academy;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Domain.Enums;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace Salmandyar.Application.Services.Academy;

public interface IAcademyService
{
    Task<List<TrainingCategoryDto>> GetAllCategoriesAsync(bool onlyActive = true, CancellationToken ct = default);
    Task<TrainingCategoryDto> GetCategoryByIdAsync(int id, CancellationToken ct = default);
    Task<TrainingCategoryDto> CreateCategoryAsync(CreateTrainingCategoryDto dto, CancellationToken ct = default);
    Task<TrainingCategoryDto> UpdateCategoryAsync(int id, UpdateTrainingCategoryDto dto, CancellationToken ct = default);
    Task DeleteCategoryAsync(int id, CancellationToken ct = default);

    Task<PagedResponse<TrainingListItemAdminDto>> GetAdminTrainingsPagedAsync(
        int pageNumber = 1,
        int pageSize = 20,
        string? search = null,
        int? categoryId = null,
        TrainingStatus? status = null,
        bool? isMandatory = null,
        string? allowedRole = null,
        CancellationToken ct = default);

    Task<PagedResponse<TrainingSummaryDto>> GetUserAllowedTrainingsPagedAsync(
        string userId,
        List<string> userRoles,
        int pageNumber = 1,
        int pageSize = 20,
        string? search = null,
        int? categoryId = null,
        TrainingProgressStatus? progressStatus = null,
        CancellationToken ct = default);

    Task<TrainingDetailDto?> GetTrainingByIdForUserAsync(int id, string userId, List<string> userRoles, CancellationToken ct = default);
    Task<TrainingDetailDto?> GetTrainingByIdForAdminAsync(int id, CancellationToken ct = default);
    Task<TrainingDetailDto> CreateTrainingAsync(CreateTrainingDto dto, string createdById, CancellationToken ct = default);
    Task<TrainingDetailDto> UpdateTrainingAsync(int id, UpdateTrainingDto dto, CancellationToken ct = default);
    Task ChangeTrainingStatusAsync(int id, TrainingStatus newStatus, CancellationToken ct = default);
}
