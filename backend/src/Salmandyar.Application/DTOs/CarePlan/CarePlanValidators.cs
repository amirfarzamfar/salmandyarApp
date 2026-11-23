using System.Globalization;
using FluentValidation;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.CarePlan;

/// <summary>
/// اعتبارسنجی‌های ماژول «برنامه مراقبتی».
/// پیام‌ها فارسی هستند و در کنترلر به پاسخ ۴۰۰ تبدیل می‌شوند.
/// </summary>
internal static class CarePlanValidationRules
{
    private const string TimeFormat = "HH:mm";

    private static readonly string[] ValidWeekDays =
    {
        "Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday",
        "Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"
    };

    /// <summary>بررسی اینکه رشته ساعت به فرمت «HH:mm» و مقدار معتبر باشد.</summary>
    public static bool IsValidTimeString(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return false;
        }

        return DateTime.TryParseExact(
            value.Trim(),
            TimeFormat,
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out _);
    }

    /// <summary>بررسی اعتبار نام روز هفته (انگلیسی، مطابق <see cref="DayOfWeek"/>).</summary>
    public static bool IsValidWeekDay(string? value)
        => !string.IsNullOrWhiteSpace(value)
           && ValidWeekDays.Contains(value.Trim(), StringComparer.OrdinalIgnoreCase);
}

// ======================= برنامه مراقبتی =======================

public class CreateCarePlanDtoValidator : AbstractValidator<CreateCarePlanDto>
{
    public CreateCarePlanDtoValidator()
    {
        RuleFor(x => x.CareRecipientId)
            .GreaterThan(0).WithMessage("انتخاب بیمار الزامی است");

        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("عنوان برنامه الزامی است")
            .MaximumLength(200).WithMessage("عنوان برنامه نباید بیشتر از ۲۰۰ کاراکتر باشد");

        RuleFor(x => x.Description)
            .MaximumLength(2000).WithMessage("توضیحات برنامه نباید بیشتر از ۲۰۰۰ کاراکتر باشد");

        RuleFor(x => x.StartDate)
            .NotEmpty().WithMessage("تاریخ شروع برنامه الزامی است");

        RuleFor(x => x.EndDate)
            .GreaterThan(x => x.StartDate).WithMessage("تاریخ پایان باید بعد از تاریخ شروع باشد")
            .When(x => x.EndDate.HasValue);
    }
}

public class UpdateCarePlanDtoValidator : AbstractValidator<UpdateCarePlanDto>
{
    public UpdateCarePlanDtoValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("عنوان برنامه الزامی است")
            .MaximumLength(200).WithMessage("عنوان برنامه نباید بیشتر از ۲۰۰ کاراکتر باشد");

        RuleFor(x => x.Description)
            .MaximumLength(2000).WithMessage("توضیحات برنامه نباید بیشتر از ۲۰۰۰ کاراکتر باشد");

        RuleFor(x => x.StartDate)
            .NotEmpty().WithMessage("تاریخ شروع برنامه الزامی است");

        RuleFor(x => x.EndDate)
            .GreaterThan(x => x.StartDate).WithMessage("تاریخ پایان باید بعد از تاریخ شروع باشد")
            .When(x => x.EndDate.HasValue);

        RuleFor(x => x.Version)
            .GreaterThanOrEqualTo(0).WithMessage("نسخه برنامه نامعتبر است");
    }
}

public class CopyCarePlanDtoValidator : AbstractValidator<CopyCarePlanDto>
{
    public CopyCarePlanDtoValidator()
    {
        RuleFor(x => x.StartDate)
            .NotEmpty().WithMessage("تاریخ شروع برنامه جدید الزامی است");

        RuleFor(x => x.EndDate)
            .GreaterThan(x => x.StartDate).WithMessage("تاریخ پایان باید بعد از تاریخ شروع باشد")
            .When(x => x.EndDate.HasValue);

        RuleFor(x => x.Title)
            .MaximumLength(200).WithMessage("عنوان برنامه نباید بیشتر از ۲۰۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.Title));
    }
}

// ======================= ارزیابی و اهداف =======================

public class UpdateCarePlanAssessmentDtoValidator : AbstractValidator<UpdateCarePlanAssessmentDto>
{
    public UpdateCarePlanAssessmentDtoValidator()
    {
        RuleFor(x => x.GeneralCondition)
            .MaximumLength(2000).WithMessage("وضعیت عمومی نباید بیشتر از ۲۰۰۰ کاراکتر باشد");

        RuleFor(x => x.SpecialNeeds)
            .MaximumLength(2000).WithMessage("نیازهای ویژه نباید بیشتر از ۲۰۰۰ کاراکتر باشد");

        RuleFor(x => x.Notes)
            .MaximumLength(2000).WithMessage("یادداشت ارزیابی نباید بیشتر از ۲۰۰۰ کاراکتر باشد");
    }
}

public class CreateCareGoalDtoValidator : AbstractValidator<CreateCareGoalDto>
{
    public CreateCareGoalDtoValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("عنوان هدف الزامی است")
            .MaximumLength(200).WithMessage("عنوان هدف نباید بیشتر از ۲۰۰ کاراکتر باشد");

        RuleFor(x => x.Description)
            .MaximumLength(2000).WithMessage("توضیحات هدف نباید بیشتر از ۲۰۰۰ کاراکتر باشد");

        RuleFor(x => x.MetricName)
            .MaximumLength(200).WithMessage("نام شاخص نباید بیشتر از ۲۰۰ کاراکتر باشد");

        RuleFor(x => x.MetricUnit)
            .MaximumLength(50).WithMessage("واحد شاخص نباید بیشتر از ۵۰ کاراکتر باشد");

        RuleFor(x => x.BaselineValue)
            .MaximumLength(100).WithMessage("مقدار پایه نباید بیشتر از ۱۰۰ کاراکتر باشد");

        RuleFor(x => x.TargetValue)
            .MaximumLength(100).WithMessage("مقدار هدف نباید بیشتر از ۱۰۰ کاراکتر باشد");

        RuleFor(x => x.OrderIndex)
            .GreaterThanOrEqualTo(0).WithMessage("ترتیب هدف نامعتبر است");
    }
}

public class UpdateCareGoalDtoValidator : AbstractValidator<UpdateCareGoalDto>
{
    public UpdateCareGoalDtoValidator()
    {
        Include(new CreateCareGoalDtoValidator());
    }
}

// ======================= دسته‌بندی اقدامات =======================

public class CreateCareActionCategoryDtoValidator : AbstractValidator<CreateCareActionCategoryDto>
{
    public CreateCareActionCategoryDtoValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("عنوان دسته‌بندی الزامی است")
            .MaximumLength(200).WithMessage("عنوان دسته‌بندی نباید بیشتر از ۲۰۰ کاراکتر باشد");

        RuleFor(x => x.Code)
            .MaximumLength(50).WithMessage("کد دسته‌بندی نباید بیشتر از ۵۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.Code));

        RuleFor(x => x.Description)
            .MaximumLength(500).WithMessage("توضیحات دسته‌بندی نباید بیشتر از ۵۰۰ کاراکتر باشد");

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0).WithMessage("ترتیب نمایش نامعتبر است")
            .When(x => x.SortOrder.HasValue);
    }
}

public class UpdateCareActionCategoryDtoValidator : AbstractValidator<UpdateCareActionCategoryDto>
{
    public UpdateCareActionCategoryDtoValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("عنوان دسته‌بندی الزامی است")
            .MaximumLength(200).WithMessage("عنوان دسته‌بندی نباید بیشتر از ۲۰۰ کاراکتر باشد");

        RuleFor(x => x.Description)
            .MaximumLength(500).WithMessage("توضیحات دسته‌بندی نباید بیشتر از ۵۰۰ کاراکتر باشد");

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0).WithMessage("ترتیب نمایش نامعتبر است")
            .When(x => x.SortOrder.HasValue);
    }
}

// ======================= وظایف =======================

public class CreateCareTaskDtoValidator : AbstractValidator<CreateCareTaskDto>
{
    public CreateCareTaskDtoValidator()
    {
        RuleFor(x => x.CarePlanId)
            .GreaterThan(0).WithMessage("شناسه برنامه مراقبتی نامعتبر است");

        RuleFor(x => x.CategoryId)
            .GreaterThan(0).WithMessage("انتخاب دسته‌بندی اقدام الزامی است");

        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("عنوان وظیفه الزامی است")
            .MaximumLength(200).WithMessage("عنوان وظیفه نباید بیشتر از ۲۰۰ کاراکتر باشد");

        RuleFor(x => x.Instructions)
            .MaximumLength(2000).WithMessage("دستورالعمل اجرا نباید بیشتر از ۲۰۰۰ کاراکتر باشد");

        RuleFor(x => x.TaskStartDate)
            .NotEmpty().WithMessage("تاریخ شروع وظیفه الزامی است");

        RuleFor(x => x.TaskEndDate)
            .GreaterThanOrEqualTo(x => x.TaskStartDate).WithMessage("تاریخ پایان وظیفه نمی‌تواند قبل از تاریخ شروع باشد")
            .When(x => x.TaskEndDate.HasValue);

        RuleFor(x => x.ScheduledTime)
            .Must(CarePlanValidationRules.IsValidTimeString).WithMessage("ساعت اجرا باید به فرمت HH:mm باشد");

        RuleFor(x => x.WindowMinutes)
            .InclusiveBetween(0, 1440).WithMessage("بازه مجاز اجرا باید بین ۰ تا ۱۴۴۰ دقیقه باشد")
            .When(x => x.WindowMinutes.HasValue);

        RuleFor(x => x.RecurrenceInterval)
            .GreaterThan(0).WithMessage("فاصله تکرار باید بزرگ‌تر از صفر باشد")
            .When(x => x.RecurrenceInterval.HasValue);

        RuleFor(x => x.WeekDays)
            .NotEmpty().WithMessage("انتخاب حداقل یک روز هفته برای تکرار الزامی است")
            .When(x => x.RecurrenceType == CareTaskRecurrenceType.SelectedWeekDays);

        RuleForEach(x => x.WeekDays)
            .Must(CarePlanValidationRules.IsValidWeekDay).WithMessage("روز هفته نامعتبر است")
            .When(x => x.WeekDays is { Count: > 0 });

        RuleFor(x => x.DayOfMonth)
            .InclusiveBetween(1, 31).WithMessage("روز ماه باید بین ۱ تا ۳۱ باشد")
            .When(x => x.DayOfMonth.HasValue);

        RuleFor(x => x.DayOfMonth)
            .NotNull().WithMessage("برای تکرار ماهانه انتخاب روز ماه الزامی است")
            .When(x => x.RecurrenceType == CareTaskRecurrenceType.Monthly);

        RuleFor(x => x.MedicationItemId)
            .NotNull().WithMessage("برای وظیفه دارویی، انتخاب قلم دارو الزامی است")
            .When(x => x.IsMedicationTask);

        RuleFor(x => x.OutputType)
            .NotEqual(CareTaskOutputType.None).WithMessage("نوع خروجی موردنیاز باید تعیین شود")
            .When(x => x.RequiresEvidence);

        RuleFor(x => x.OrderIndex)
            .GreaterThanOrEqualTo(0).WithMessage("ترتیب وظیفه نامعتبر است");
    }
}

public class UpdateCareTaskDtoValidator : AbstractValidator<UpdateCareTaskDto>
{
    public UpdateCareTaskDtoValidator()
    {
        Include(new CreateCareTaskDtoValidator());
    }
}

// ======================= ثبت نتیجه / اجرا =======================

public class CareTaskResultInputDtoValidator : AbstractValidator<CareTaskResultInputDto>
{
    public CareTaskResultInputDtoValidator()
    {
        RuleFor(x => x.NumericValue)
            .NotNull().WithMessage("ثبت مقدار عددی الزامی است")
            .When(x => x.ResultType == CareTaskOutputType.Number);

        RuleFor(x => x.TextValue)
            .NotEmpty().WithMessage("ثبت متن الزامی است")
            .When(x => x.ResultType == CareTaskOutputType.Text);

        RuleFor(x => x.FilePath)
            .NotEmpty().WithMessage("فایل/تصویر شواهد الزامی است")
            .When(x => x.ResultType == CareTaskOutputType.Image || x.ResultType == CareTaskOutputType.File);

        RuleFor(x => x.Unit)
            .MaximumLength(50).WithMessage("واحد نباید بیشتر از ۵۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.Unit));
    }
}

public class CompleteCareTaskOccurrenceDtoValidator : AbstractValidator<CompleteCareTaskOccurrenceDto>
{
    public CompleteCareTaskOccurrenceDtoValidator()
    {
        RuleFor(x => x.Notes)
            .MaximumLength(2000).WithMessage("توضیحات نباید بیشتر از ۲۰۰۰ کاراکتر باشد");

        RuleFor(x => x.LateReason)
            .MaximumLength(1000).WithMessage("علت تأخیر نباید بیشتر از ۱۰۰۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.LateReason));

        RuleForEach(x => x.Results)
            .SetValidator(new CareTaskResultInputDtoValidator());
    }
}

public class SkipCareTaskOccurrenceDtoValidator : AbstractValidator<SkipCareTaskOccurrenceDto>
{
    public SkipCareTaskOccurrenceDtoValidator()
    {
        RuleFor(x => x.SkipReason)
            .NotEmpty().WithMessage("ثبت علت عدم اجرا الزامی است")
            .MaximumLength(1000).WithMessage("علت عدم اجرا نباید بیشتر از ۱۰۰۰ کاراکتر باشد");
    }
}

public class CancelCareTaskOccurrenceDtoValidator : AbstractValidator<CancelCareTaskOccurrenceDto>
{
    public CancelCareTaskOccurrenceDtoValidator()
    {
        RuleFor(x => x.Reason)
            .MaximumLength(1000).WithMessage("علت لغو نباید بیشتر از ۱۰۰۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.Reason));
    }
}

public class RejectCareTaskOccurrenceDtoValidator : AbstractValidator<RejectCareTaskOccurrenceDto>
{
    public RejectCareTaskOccurrenceDtoValidator()
    {
        RuleFor(x => x.RejectionReason)
            .NotEmpty().WithMessage("ثبت دلیل رد تأیید الزامی است")
            .MaximumLength(1000).WithMessage("دلیل رد نباید بیشتر از ۱۰۰۰ کاراکتر باشد");
    }
}

// ======================= دارو =======================

public class CreateCarePlanMedicationItemDtoValidator : AbstractValidator<CreateCarePlanMedicationItemDto>
{
    public CreateCarePlanMedicationItemDtoValidator()
    {
        RuleFor(x => x.CarePlanId)
            .GreaterThan(0).WithMessage("شناسه برنامه مراقبتی نامعتبر است");

        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("نام دارو الزامی است")
            .MaximumLength(200).WithMessage("نام دارو نباید بیشتر از ۲۰۰ کاراکتر باشد");

        RuleFor(x => x.Dosage)
            .NotEmpty().WithMessage("دوز دارو الزامی است")
            .MaximumLength(100).WithMessage("دوز دارو نباید بیشتر از ۱۰۰ کاراکتر باشد");

        RuleFor(x => x.Unit)
            .NotEmpty().WithMessage("واحد دارو الزامی است")
            .MaximumLength(50).WithMessage("واحد دارو نباید بیشتر از ۵۰ کاراکتر باشد");

        RuleFor(x => x.Route)
            .NotEmpty().WithMessage("روش مصرف الزامی است")
            .MaximumLength(100).WithMessage("روش مصرف نباید بیشتر از ۱۰۰ کاراکتر باشد");

        RuleFor(x => x.FrequencyDetail)
            .MaximumLength(200).WithMessage("جزئیات تکرار نباید بیشتر از ۲۰۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.FrequencyDetail));

        RuleFor(x => x.StartDate)
            .NotEmpty().WithMessage("تاریخ شروع دارو الزامی است");

        RuleFor(x => x.EndDate)
            .GreaterThanOrEqualTo(x => x.StartDate).WithMessage("تاریخ پایان دارو نمی‌تواند قبل از تاریخ شروع باشد")
            .When(x => x.EndDate.HasValue);

        RuleFor(x => x.Instructions)
            .MaximumLength(1000).WithMessage("دستورالعمل دارو نباید بیشتر از ۱۰۰۰ کاراکتر باشد");

        RuleFor(x => x.OrderSourceText)
            .MaximumLength(500).WithMessage("منبع دستور نباید بیشتر از ۵۰۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.OrderSourceText));

        RuleForEach(x => x.TimesPerDay)
            .Must(CarePlanValidationRules.IsValidTimeString).WithMessage("ساعت مصرف باید به فرمت HH:mm باشد")
            .When(x => x.TimesPerDay is { Count: > 0 });
    }
}

public class UpdateCarePlanMedicationItemDtoValidator : AbstractValidator<UpdateCarePlanMedicationItemDto>
{
    public UpdateCarePlanMedicationItemDtoValidator()
    {
        Include(new CreateCarePlanMedicationItemDtoValidator());
    }
}

public class ConfirmCarePlanMedicationDtoValidator : AbstractValidator<ConfirmCarePlanMedicationDto>
{
    public ConfirmCarePlanMedicationDtoValidator()
    {
        RuleFor(x => x.OrderSourceText)
            .NotEmpty().WithMessage("منبع دستور (پزشک/نسخه) برای تأیید دارو الزامی است")
            .MaximumLength(500).WithMessage("منبع دستور نباید بیشتر از ۵۰۰ کاراکتر باشد");
    }
}

public class LinkCarePlanMedicationDtoValidator : AbstractValidator<LinkCarePlanMedicationDto>
{
    public LinkCarePlanMedicationDtoValidator()
    {
        RuleFor(x => x.TotalQuantity)
            .GreaterThanOrEqualTo(0).WithMessage("مقدار کل نامعتبر است")
            .When(x => x.TotalQuantity.HasValue);

        RuleFor(x => x.DoseQuantity)
            .GreaterThan(0).WithMessage("مقدار هر دوز باید بزرگ‌تر از صفر باشد")
            .When(x => x.DoseQuantity.HasValue);

        RuleFor(x => x.AlertLimit)
            .GreaterThanOrEqualTo(0).WithMessage("حد هشدار نامعتبر است")
            .When(x => x.AlertLimit.HasValue);

        RuleFor(x => x.GracePeriodMinutes)
            .InclusiveBetween(0, 1440).WithMessage("بازه ارفاق باید بین ۰ تا ۱۴۴۰ دقیقه باشد")
            .When(x => x.GracePeriodMinutes.HasValue);

        RuleFor(x => x.Form)
            .MaximumLength(100).WithMessage("شکل دارو نباید بیشتر از ۱۰۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.Form));
    }
}

// ======================= پایش علائم حیاتی =======================

public class UpsertCarePlanVitalMonitorDtoValidator : AbstractValidator<UpsertCarePlanVitalMonitorDto>
{
    public UpsertCarePlanVitalMonitorDtoValidator()
    {
        RuleFor(x => x.FrequencyPerDay)
            .InclusiveBetween(1, 96).WithMessage("تعداد پایش در روز باید بین ۱ تا ۹۶ باشد")
            .When(x => x.FrequencyPerDay.HasValue);

        RuleFor(x => x.AlertUpperBound)
            .GreaterThan(x => x.AlertLowerBound!.Value).WithMessage("حد بالای هشدار باید بزرگ‌تر از حد پایین باشد")
            .When(x => x.AlertUpperBound.HasValue && x.AlertLowerBound.HasValue);

        RuleFor(x => x.AlertInstruction)
            .MaximumLength(1000).WithMessage("دستورالعمل هشدار نباید بیشتر از ۱۰۰۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.AlertInstruction));

        RuleFor(x => x.OrderSourceText)
            .MaximumLength(500).WithMessage("منبع دستور نباید بیشتر از ۵۰۰ کاراکتر باشد")
            .When(x => !string.IsNullOrWhiteSpace(x.OrderSourceText));
    }
}
