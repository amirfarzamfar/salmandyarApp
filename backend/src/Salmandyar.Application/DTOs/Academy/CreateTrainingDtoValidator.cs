using FluentValidation;

namespace Salmandyar.Application.DTOs.Academy;

public class CreateTrainingDtoValidator : AbstractValidator<CreateTrainingDto>
{
    public CreateTrainingDtoValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("عنوان آموزش الزامی است")
            .MinimumLength(2).WithMessage("عنوان آموزش باید حداقل ۲ کاراکتر باشد")
            .MaximumLength(300).WithMessage("عنوان آموزش نباید بیشتر از ۳۰۰ کاراکتر باشد");

        RuleFor(x => x.ShortDescription)
            .NotEmpty().WithMessage("توضیحات کوتاه آموزش الزامی است")
            .MaximumLength(500).WithMessage("توضیحات کوتاه نباید بیشتر از ۵۰۰ کاراکتر باشد");

        RuleFor(x => x.EstimatedDurationMinutes)
            .InclusiveBetween(1, 1800).WithMessage("مدت زمان مطالعه باید بین ۱ تا ۱۸۰۰ دقیقه باشد");

        RuleFor(x => x.CategoryId)
            .GreaterThan(0).WithMessage("انتخاب دسته‌بندی الزامی است");

        RuleFor(x => x.AllowedRoles)
            .Must(x => x != null && x.Count >= 1)
            .WithMessage("حداقل یک نقش مجاز برای آموزش انتخاب کنید");

        RuleFor(x => x.PassingThresholdPercent)
            .InclusiveBetween(0, 100).When(x => x.PassingThresholdPercent.HasValue)
            .WithMessage("حدنصاب قبولی باید بین ۰ تا ۱۰۰ درصد باشد");

        RuleFor(x => x.MaxExamAttempts)
            .InclusiveBetween(0, 20).WithMessage("دفعات مجاز آزمون باید بین ۰ تا ۲۰ باشد (۰ به معنی نامحدود)");
    }
}

public class UpdateTrainingDtoValidator : AbstractValidator<UpdateTrainingDto>
{
    public UpdateTrainingDtoValidator()
    {
        Include(new CreateTrainingDtoValidator());
    }
}

public class CreateTrainingCategoryDtoValidator : AbstractValidator<CreateTrainingCategoryDto>
{
    public CreateTrainingCategoryDtoValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("نام دسته‌بندی الزامی است")
            .MaximumLength(200).WithMessage("نام دسته‌بندی حداکثر ۲۰۰ کاراکتر است");
    }
}
