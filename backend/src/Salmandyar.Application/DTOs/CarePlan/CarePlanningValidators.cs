using FluentValidation;

namespace Salmandyar.Application.DTOs.CarePlan;

// ======================= بانک اقدامات مراقبتی =======================

public class CreateCareActionDefinitionDtoValidator : AbstractValidator<CreateCareActionDefinitionDto>
{
    public CreateCareActionDefinitionDtoValidator()
    {
        RuleFor(x => x.CategoryId).GreaterThan(0).WithMessage("انتخاب دسته‌بندی الزامی است");
        RuleFor(x => x.Title).NotEmpty().WithMessage("عنوان اقدام الزامی است")
            .MaximumLength(250).WithMessage("عنوان اقدام نباید بیشتر از ۲۵۰ کاراکتر باشد");
        RuleFor(x => x.Description).MaximumLength(2000).WithMessage("شرح اقدام نباید بیشتر از ۲۰۰۰ کاراکتر باشد");
        RuleFor(x => x.Goal).MaximumLength(1000).WithMessage("هدف اقدام نباید بیشتر از ۱۰۰۰ کاراکتر باشد");
        RuleFor(x => x.DefaultScheduledTime)
            .Must(CarePlanValidationRules.IsValidTimeString)
            .WithMessage("ساعت پیش‌فرض باید به فرمت HH:mm باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.DefaultScheduledTime));
        RuleFor(x => x.DefaultFrequencyPerDay)
            .InclusiveBetween(1, 24).WithMessage("تعداد اجرا در روز باید بین ۱ تا ۲۴ باشد")
            .When(x => x.DefaultFrequencyPerDay.HasValue);
    }
}

public class UpdateCareActionDefinitionDtoValidator : AbstractValidator<UpdateCareActionDefinitionDto>
{
    public UpdateCareActionDefinitionDtoValidator()
    {
        RuleFor(x => x.CategoryId).GreaterThan(0).WithMessage("انتخاب دسته‌بندی الزامی است");
        RuleFor(x => x.Title).NotEmpty().WithMessage("عنوان اقدام الزامی است")
            .MaximumLength(250).WithMessage("عنوان اقدام نباید بیشتر از ۲۵۰ کاراکتر باشد");
        RuleFor(x => x.Description).MaximumLength(2000).WithMessage("شرح اقدام نباید بیشتر از ۲۰۰۰ کاراکتر باشد");
        RuleFor(x => x.Goal).MaximumLength(1000).WithMessage("هدف اقدام نباید بیشتر از ۱۰۰۰ کاراکتر باشد");
        RuleFor(x => x.DefaultScheduledTime)
            .Must(CarePlanValidationRules.IsValidTimeString)
            .WithMessage("ساعت پیش‌فرض باید به فرمت HH:mm باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.DefaultScheduledTime));
        RuleFor(x => x.DefaultFrequencyPerDay)
            .InclusiveBetween(1, 24).WithMessage("تعداد اجرا در روز باید بین ۱ تا ۲۴ باشد")
            .When(x => x.DefaultFrequencyPerDay.HasValue);
    }
}

// ======================= کتابخانه تمپلیت‌ها =======================

public class CreateCarePlanTemplateDtoValidator : AbstractValidator<CreateCarePlanTemplateDto>
{
    public CreateCarePlanTemplateDtoValidator()
    {
        RuleFor(x => x.Title).NotEmpty().WithMessage("عنوان تمپلیت الزامی است")
            .MaximumLength(250).WithMessage("عنوان تمپلیت نباید بیشتر از ۲۵۰ کاراکتر باشد");
        RuleFor(x => x.Description).MaximumLength(2000).WithMessage("توضیحات تمپلیت نباید بیشتر از ۲۰۰۰ کاراکتر باشد");
        RuleFor(x => x.TargetAgeMin).InclusiveBetween(0, 130)
            .WithMessage("حداقل سن هدف باید بین ۰ تا ۱۳۰ باشد").When(x => x.TargetAgeMin.HasValue);
        RuleFor(x => x.TargetAgeMax).InclusiveBetween(0, 130)
            .WithMessage("حداکثر سن هدف باید بین ۰ تا ۱۳۰ باشد").When(x => x.TargetAgeMax.HasValue);
        RuleFor(x => x.TargetAgeMax)
            .GreaterThanOrEqualTo(x => x.TargetAgeMin!.Value)
            .WithMessage("حداکثر سن هدف باید بزرگ‌تر یا مساوی حداقل سن باشد")
            .When(x => x.TargetAgeMin.HasValue && x.TargetAgeMax.HasValue);
        RuleFor(x => x.Items).NotEmpty().WithMessage("تمپلیت باید حداقل یک اقدام داشته باشد");

        RuleForEach(x => x.Items).SetValidator(new CarePlanTemplateItemInputDtoValidator());
    }
}

public class UpdateCarePlanTemplateDtoValidator : AbstractValidator<UpdateCarePlanTemplateDto>
{
    public UpdateCarePlanTemplateDtoValidator()
    {
        RuleFor(x => x.Title).NotEmpty().WithMessage("عنوان تمپلیت الزامی است")
            .MaximumLength(250).WithMessage("عنوان تمپلیت نباید بیشتر از ۲۵۰ کاراکتر باشد");
        RuleFor(x => x.Description).MaximumLength(2000).WithMessage("توضیحات تمپلیت نباید بیشتر از ۲۰۰۰ کاراکتر باشد");
        RuleFor(x => x.Items).NotEmpty().WithMessage("تمپلیت باید حداقل یک اقدام داشته باشد");

        RuleForEach(x => x.Items).SetValidator(new CarePlanTemplateItemInputDtoValidator());
    }
}

public class CarePlanTemplateItemInputDtoValidator : AbstractValidator<CarePlanTemplateItemInputDto>
{
    public CarePlanTemplateItemInputDtoValidator()
    {
        RuleFor(x => x.Title).NotEmpty().WithMessage("عنوان هر اقدام تمپلیت الزامی است")
            .MaximumLength(250).WithMessage("عنوان اقدام نباید بیشتر از ۲۵۰ کاراکتر باشد");
        RuleFor(x => x.CategoryId).GreaterThan(0).WithMessage("دسته‌بندی هر اقدام الزامی است");
        RuleFor(x => x.Instructions).MaximumLength(2000).WithMessage("دستورالعمل اقدام نباید بیشتر از ۲۰۰۰ کاراکتر باشد");
        RuleFor(x => x.DefaultScheduledTime)
            .Must(CarePlanValidationRules.IsValidTimeString)
            .WithMessage("ساعت پیش‌فرض باید به فرمت HH:mm باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.DefaultScheduledTime));
    }
}

public class ApplyTemplateRequestDtoValidator : AbstractValidator<ApplyTemplateRequestDto>
{
    public ApplyTemplateRequestDtoValidator()
    {
        RuleFor(x => x.TemplateId).GreaterThan(0).WithMessage("انتخاب تمپلیت الزامی است");
        RuleFor(x => x.EndDate)
            .GreaterThanOrEqualTo(x => x.StartDate!.Value)
            .WithMessage("تاریخ پایان باید بعد از تاریخ شروع باشد")
            .When(x => x.StartDate.HasValue && x.EndDate.HasValue);
    }
}

public class SavePlanAsTemplateDtoValidator : AbstractValidator<SavePlanAsTemplateDto>
{
    public SavePlanAsTemplateDtoValidator()
    {
        RuleFor(x => x.Title).NotEmpty().WithMessage("عنوان تمپلیت الزامی است")
            .MaximumLength(250).WithMessage("عنوان تمپلیت نباید بیشتر از ۲۵۰ کاراکتر باشد");
        RuleFor(x => x.Description).MaximumLength(2000).WithMessage("توضیحات تمپلیت نباید بیشتر از ۲۰۰۰ کاراکتر باشد");
    }
}

// ======================= موتور پیشنهاددهنده =======================

public class GenerateRecommendationsDtoValidator : AbstractValidator<GenerateRecommendationsDto>
{
    public GenerateRecommendationsDtoValidator()
    {
        RuleFor(x => x.CareRecipientId).GreaterThan(0).WithMessage("شناسه بیمار الزامی است");
    }
}

public class HandleRecommendationDtoValidator : AbstractValidator<HandleRecommendationDto>
{
    public HandleRecommendationDtoValidator()
    {
        RuleFor(x => x.Note).MaximumLength(2000).WithMessage("یادداشت نباید بیشتر از ۲۰۰۰ کاراکتر باشد");
    }
}
