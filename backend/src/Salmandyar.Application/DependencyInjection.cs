using Microsoft.Extensions.DependencyInjection;
using Salmandyar.Application.Services.Authentication;
using FluentValidation;
using Salmandyar.Application.DTOs.Assignments;
using Salmandyar.Application.DTOs.Academy;
using Salmandyar.Application.DTOs.CarePlan;

namespace Salmandyar.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthenticationService, AuthenticationService>();
        
        // Validators
        services.AddScoped<IValidator<CreateAssignmentDto>, CreateAssignmentDtoValidator>();
        services.AddScoped<IValidator<CreateTrainingDto>, CreateTrainingDtoValidator>();
        services.AddScoped<IValidator<UpdateTrainingDto>, UpdateTrainingDtoValidator>();

        // Care Plan Module Validators
        services.AddScoped<IValidator<CreateCarePlanDto>, CreateCarePlanDtoValidator>();
        services.AddScoped<IValidator<UpdateCarePlanDto>, UpdateCarePlanDtoValidator>();
        services.AddScoped<IValidator<CopyCarePlanDto>, CopyCarePlanDtoValidator>();
        services.AddScoped<IValidator<UpdateCarePlanAssessmentDto>, UpdateCarePlanAssessmentDtoValidator>();
        services.AddScoped<IValidator<CreateCareGoalDto>, CreateCareGoalDtoValidator>();
        services.AddScoped<IValidator<UpdateCareGoalDto>, UpdateCareGoalDtoValidator>();
        services.AddScoped<IValidator<CreateCareActionCategoryDto>, CreateCareActionCategoryDtoValidator>();
        services.AddScoped<IValidator<UpdateCareActionCategoryDto>, UpdateCareActionCategoryDtoValidator>();
        services.AddScoped<IValidator<CreateCareTaskDto>, CreateCareTaskDtoValidator>();
        services.AddScoped<IValidator<UpdateCareTaskDto>, UpdateCareTaskDtoValidator>();
        services.AddScoped<IValidator<CompleteCareTaskOccurrenceDto>, CompleteCareTaskOccurrenceDtoValidator>();
        services.AddScoped<IValidator<SkipCareTaskOccurrenceDto>, SkipCareTaskOccurrenceDtoValidator>();
        services.AddScoped<IValidator<CancelCareTaskOccurrenceDto>, CancelCareTaskOccurrenceDtoValidator>();
        services.AddScoped<IValidator<RejectCareTaskOccurrenceDto>, RejectCareTaskOccurrenceDtoValidator>();
        services.AddScoped<IValidator<CreateCarePlanMedicationItemDto>, CreateCarePlanMedicationItemDtoValidator>();
        services.AddScoped<IValidator<UpdateCarePlanMedicationItemDto>, UpdateCarePlanMedicationItemDtoValidator>();
        services.AddScoped<IValidator<ConfirmCarePlanMedicationDto>, ConfirmCarePlanMedicationDtoValidator>();
        services.AddScoped<IValidator<LinkCarePlanMedicationDto>, LinkCarePlanMedicationDtoValidator>();
        services.AddScoped<IValidator<UpsertCarePlanVitalMonitorDto>, UpsertCarePlanVitalMonitorDtoValidator>();

        // Intelligent Care Planning Validators (بانک اقدامات، تمپلیت‌ها، موتور پیشنهاددهنده)
        services.AddScoped<IValidator<CreateCareActionDefinitionDto>, CreateCareActionDefinitionDtoValidator>();
        services.AddScoped<IValidator<UpdateCareActionDefinitionDto>, UpdateCareActionDefinitionDtoValidator>();
        services.AddScoped<IValidator<CreateCarePlanTemplateDto>, CreateCarePlanTemplateDtoValidator>();
        services.AddScoped<IValidator<UpdateCarePlanTemplateDto>, UpdateCarePlanTemplateDtoValidator>();
        services.AddScoped<IValidator<ApplyTemplateRequestDto>, ApplyTemplateRequestDtoValidator>();
        services.AddScoped<IValidator<SavePlanAsTemplateDto>, SavePlanAsTemplateDtoValidator>();
        services.AddScoped<IValidator<GenerateRecommendationsDto>, GenerateRecommendationsDtoValidator>();
        services.AddScoped<IValidator<HandleRecommendationDto>, HandleRecommendationDtoValidator>();

        return services;
    }
}
