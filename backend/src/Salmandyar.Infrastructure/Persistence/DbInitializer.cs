using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Entities.Assessments;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Entities.Content;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Entities.Medications;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Services.Ads;

namespace Salmandyar.Infrastructure.Persistence;

public static class DbInitializer
{
    private static DateTime UtcDate(int year, int month, int day) =>
        DateTime.SpecifyKind(new DateTime(year, month, day), DateTimeKind.Utc);

    public static async Task SeedAsync(
        ApplicationDbContext context,
        UserManager<User> userManager,
        RoleManager<IdentityRole> roleManager,
        bool seedRoles,
        bool seedAdminUser,
        bool seedServiceDefinitions,
        bool seedSampleData,
        SeedAdminUserOptions adminOptions)
    {
        var systemRoles = new[]
        {
            Roles.Admin,
            Roles.SuperAdmin,
            Roles.Manager,
            Roles.Supervisor,
            Roles.Nurse,
            Roles.AssistantNurse,
            Roles.Physiotherapist,
            Roles.ElderlyCareAssistant,
            Roles.Elderly,
            Roles.Patient,
            Roles.PatientFamily,
            Roles.Staff,
            Roles.OrganizationOwner,
            Roles.OrganizationAdmin
        };

        if (seedRoles || seedAdminUser)
        {
            foreach (var role in systemRoles)
            {
                if (!await roleManager.RoleExistsAsync(role))
                {
                    await roleManager.CreateAsync(new IdentityRole(role));
                }
            }
        }

        if (seedAdminUser &&
            !string.IsNullOrWhiteSpace(adminOptions.Email) &&
            !string.IsNullOrWhiteSpace(adminOptions.PhoneNumber) &&
            !string.IsNullOrWhiteSpace(adminOptions.Password))
        {
            var adminUser = await userManager.FindByNameAsync(adminOptions.PhoneNumber)
                ?? await userManager.Users.FirstOrDefaultAsync(u =>
                    u.PhoneNumber == adminOptions.PhoneNumber ||
                    u.Email == adminOptions.Email);

            if (adminUser == null)
            {
                adminUser = new User
                {
                    UserName = adminOptions.PhoneNumber,
                    Email = adminOptions.Email,
                    FirstName = string.IsNullOrWhiteSpace(adminOptions.FirstName) ? "مدیر" : adminOptions.FirstName,
                    LastName = string.IsNullOrWhiteSpace(adminOptions.LastName) ? "سیستم" : adminOptions.LastName,
                    PhoneNumber = adminOptions.PhoneNumber,
                    EmailConfirmed = true,
                    IsActive = true
                };
                var createResult = await userManager.CreateAsync(adminUser, adminOptions.Password);
                if (!createResult.Succeeded)
                {
                    throw new InvalidOperationException($"ساخت کاربر SuperAdmin انجام نشد: {string.Join(", ", createResult.Errors.Select(x => x.Description))}");
                }
            }
            else
            {
                adminUser.UserName = adminOptions.PhoneNumber;
                adminUser.Email = adminOptions.Email;
                adminUser.PhoneNumber = adminOptions.PhoneNumber;
                adminUser.FirstName = string.IsNullOrWhiteSpace(adminOptions.FirstName) ? adminUser.FirstName : adminOptions.FirstName;
                adminUser.LastName = string.IsNullOrWhiteSpace(adminOptions.LastName) ? adminUser.LastName : adminOptions.LastName;
                adminUser.EmailConfirmed = true;
                adminUser.IsActive = true;

                var updateResult = await userManager.UpdateAsync(adminUser);
                if (!updateResult.Succeeded)
                {
                    throw new InvalidOperationException($"به‌روزرسانی کاربر SuperAdmin انجام نشد: {string.Join(", ", updateResult.Errors.Select(x => x.Description))}");
                }

                var passwordValid = await userManager.CheckPasswordAsync(adminUser, adminOptions.Password);
                if (!passwordValid)
                {
                    var hasPassword = await userManager.HasPasswordAsync(adminUser);
                    IdentityResult passwordResult;

                    if (hasPassword)
                    {
                        var resetToken = await userManager.GeneratePasswordResetTokenAsync(adminUser);
                        passwordResult = await userManager.ResetPasswordAsync(adminUser, resetToken, adminOptions.Password);
                    }
                    else
                    {
                        passwordResult = await userManager.AddPasswordAsync(adminUser, adminOptions.Password);
                    }

                    if (!passwordResult.Succeeded)
                    {
                        throw new InvalidOperationException($"تنظیم رمز عبور کاربر SuperAdmin انجام نشد: {string.Join(", ", passwordResult.Errors.Select(x => x.Description))}");
                    }
                }
            }

            var currentRoles = await userManager.GetRolesAsync(adminUser);
            var rolesToRemove = currentRoles
                .Where(role => !string.Equals(role, Roles.SuperAdmin, StringComparison.OrdinalIgnoreCase))
                .ToArray();

            if (rolesToRemove.Length > 0)
            {
                var removeRolesResult = await userManager.RemoveFromRolesAsync(adminUser, rolesToRemove);
                if (!removeRolesResult.Succeeded)
                {
                    throw new InvalidOperationException($"حذف نقش‌های اضافی کاربر SuperAdmin انجام نشد: {string.Join(", ", removeRolesResult.Errors.Select(x => x.Description))}");
                }
            }

            if (!await userManager.IsInRoleAsync(adminUser, Roles.SuperAdmin))
            {
                var roleResult = await userManager.AddToRoleAsync(adminUser, Roles.SuperAdmin);
                if (!roleResult.Succeeded)
                {
                    throw new InvalidOperationException($"اختصاص نقش SuperAdmin انجام نشد: {string.Join(", ", roleResult.Errors.Select(x => x.Description))}");
                }
            }
        }

        // Seed Care Plan system action categories (idempotent)
        await SeedCareActionCategoriesAsync(context);

        // Seed Care Action Bank + Template Library (product data; runs in all environments)
        await CarePlanningSeeder.SeedAsync(context);

        // مجوزهای ماژول برنامه مراقبتی برای نقش‌های مراقبتی پنل (دادهٔ محصول؛ در همهٔ محیط‌ها اجرا می‌شود)
        await SeedCarePlanPermissionsAsync(roleManager);

        // Seed Services
        if (seedServiceDefinitions && !context.ServiceDefinitions.Any())
        {
            var services = new List<ServiceDefinition>
            {
                new ServiceDefinition { Code = "INJECTION", Title = "تزریقات", Category = ServiceCategory.Nursing, Description = "تزریق عضلانی یا وریدی" },
                new ServiceDefinition { Code = "WOUND", Title = "پانسمان", Category = ServiceCategory.Nursing, Description = "تعویض پانسمان زخم" },
                new ServiceDefinition { Code = "SUCTION", Title = "ساکشن", Category = ServiceCategory.Nursing, Description = "ساکشن ترشحات تنفسی" },
                new ServiceDefinition { Code = "DOCTOR", Title = "ویزیت پزشک عمومی", Category = ServiceCategory.Medical, Description = "معاینه عمومی بیمار" },
                new ServiceDefinition { Code = "PHYSIO", Title = "فیزیوتراپی", Category = ServiceCategory.Rehabilitation, Description = "تمرینات حرکتی و فیزیوتراپی" },
                new ServiceDefinition { Code = "ELDER", Title = "سالمندیار", Category = ServiceCategory.PersonalCare, Description = "مراقبت تخصصی از سالمند در منزل" },
                new ServiceDefinition { Code = "ICU", Title = "پرستار ICU در منزل", Category = ServiceCategory.Nursing, Description = "مراقبت‌های ویژه و ICU در منزل" },
                new ServiceDefinition { Code = "CATHETER", Title = "تعویض سوند", Category = ServiceCategory.Nursing, Description = "تعویض سوند ادراری" }
            };
            context.ServiceDefinitions.AddRange(services);
            await context.SaveChangesAsync();
        }

        if (seedServiceDefinitions && !context.AssessmentForms.Any(f => f.Workflow == AssessmentFormWorkflow.HomeCareRequest))
        {
            var icuService = await context.ServiceDefinitions.FirstOrDefaultAsync(s => s.Code == "ICU");
            var physioService = await context.ServiceDefinitions.FirstOrDefaultAsync(s => s.Code == "PHYSIO");
            var elderService = await context.ServiceDefinitions.FirstOrDefaultAsync(s => s.Code == "ELDER");

            var forms = new List<AssessmentForm>();

            if (icuService != null)
            {
                var form = new AssessmentForm
                {
                    Code = "home-care-icu-v1",
                    Title = "ویزارد درخواست پرستار ICU در منزل",
                    Description = "ثبت مرحله‌ای نیازهای بیمار ICU، تجهیزات، زمان و مدارک",
                    Type = AssessmentType.PatientFamily,
                    TargetTypesJson = "[17,18]",
                    Workflow = AssessmentFormWorkflow.HomeCareRequest,
                    Version = 1,
                    IsActive = true,
                    IsDefault = true,
                    ServiceDefinitionId = icuService.Id,
                    IntroTitle = "درخواست مراقبت ویژه در منزل",
                    IntroDescription = "این فرم برای بیماران ICU، تراکئوستومی، ونتیلاتور و مراقبت‌های ویژه طراحی شده است.",
                    EstimatedDurationMinutes = 12,
                    Questions = new List<AssessmentQuestion>
                    {
                        new() { Order = 0, QuestionKey = "patient_relationship", PageKey = "patient", PageTitle = "شناخت بیمار", Text = "درخواست برای چه کسی است؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("خودم", "پدر", "مادر", "همسر", "فرزند", "فرد دیگر") },
                        new() { Order = 1, QuestionKey = "patient_status", PageKey = "patient", PageTitle = "شناخت بیمار", Text = "وضعیت بیمار چیست؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("منزل", "بیمارستان", "ICU", "CCU", "بعد از عمل", "توانبخشی") },
                        new() { Order = 2, QuestionKey = "service_reason", PageKey = "patient", PageTitle = "شناخت بیمار", Text = "دلیل اصلی درخواست چیست؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("مراقبت ICU", "مراقبت بعد از ترخیص", "مدیریت دارو", "پانسمان", "سایر") },
                        new() { Order = 3, QuestionKey = "icu_equipment", PageKey = "icu-needs", PageTitle = "نیازهای تخصصی ICU", Text = "کدام تجهیزات یا شرایط را دارد؟", Type = QuestionType.MultiSelect, IsRequired = true, Options = BuildOptions("ونتیلاتور", "تراکئوستومی", "PEG", "سوند", "اکسیژن", "زخم بستر") },
                        new() { Order = 4, QuestionKey = "consciousness_level", PageKey = "icu-needs", PageTitle = "نیازهای تخصصی ICU", Text = "سطح هوشیاری بیمار را توضیح دهید", Type = QuestionType.ShortAnswer, IsRequired = true, Placeholder = "مثال: پاسخ‌گو به صدا" },
                        new() { Order = 5, QuestionKey = "priority_factor", PageKey = "priority", PageTitle = "اولویت بیمار", Text = "مهم‌ترین معیار انتخاب نیرو چیست؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("قیمت مناسب", "نزدیک‌ترین نیرو", "باتجربه‌ترین نیرو", "جنسیت", "سابقه ICU") },
                        new() { Order = 6, QuestionKey = "start_date", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "تاریخ شروع", Type = QuestionType.Date, IsRequired = true },
                        new() { Order = 7, QuestionKey = "start_time", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "ساعت شروع", Type = QuestionType.Time, IsRequired = true },
                        new() { Order = 8, QuestionKey = "city", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "شهر", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 9, QuestionKey = "address", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "آدرس", Type = QuestionType.LongAnswer, IsRequired = true },
                        new() { Order = 10, QuestionKey = "floor", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "طبقه", Type = QuestionType.ShortAnswer, IsRequired = false },
                        new() { Order = 11, QuestionKey = "has_elevator", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "آسانسور دارد؟", Type = QuestionType.Switch, IsRequired = true },
                        new() { Order = 12, QuestionKey = "home_conditions", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "شرایط منزل", Type = QuestionType.LongAnswer, IsRequired = false },
                        new() { Order = 13, QuestionKey = "medical_documents", PageKey = "documents", PageTitle = "مدارک پزشکی", Text = "مدارک پزشکی مرتبط", Type = QuestionType.File, IsRequired = false, AllowMultipleFiles = true, MaxFiles = 6 },
                        new() { Order = 14, QuestionKey = "contact_first_name", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "نام", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 15, QuestionKey = "contact_last_name", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "نام خانوادگی", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 16, QuestionKey = "contact_mobile", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "شماره موبایل", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 17, QuestionKey = "preferred_contact_method", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "روش ارتباط ترجیحی", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("تماس", "واتساپ", "پیامک", "چت داخل برنامه") },
                        new() { Order = 18, QuestionKey = "contact_time_preference", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "زمان مناسب تماس", Type = QuestionType.ShortAnswer, IsRequired = false }
                    }
                };
                forms.Add(form);
                icuService.DefaultForm = form;
            }

            if (physioService != null)
            {
                var form = new AssessmentForm
                {
                    Code = "home-care-physio-v1",
                    Title = "ویزارد درخواست فیزیوتراپی در منزل",
                    Description = "ارزیابی داینامیک نیازهای حرکتی و توانبخشی بیمار",
                    Type = AssessmentType.PatientFamily,
                    TargetTypesJson = "[17,18]",
                    Workflow = AssessmentFormWorkflow.HomeCareRequest,
                    Version = 1,
                    IsActive = true,
                    IsDefault = true,
                    ServiceDefinitionId = physioService.Id,
                    IntroTitle = "درخواست فیزیوتراپی در منزل",
                    IntroDescription = "برای انتخاب دقیق‌تر فیزیوتراپیست، لطفاً شرایط حرکتی بیمار را ثبت کنید.",
                    EstimatedDurationMinutes = 9,
                    Questions = new List<AssessmentQuestion>
                    {
                        new() { Order = 0, QuestionKey = "patient_relationship", PageKey = "patient", PageTitle = "شناخت بیمار", Text = "درخواست برای چه کسی است؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("خودم", "پدر", "مادر", "همسر", "فرزند", "فرد دیگر") },
                        new() { Order = 1, QuestionKey = "patient_status", PageKey = "patient", PageTitle = "شناخت بیمار", Text = "وضعیت بیمار چیست؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("منزل", "بعد از عمل", "توانبخشی", "بعد از ترخیص") },
                        new() { Order = 2, QuestionKey = "movement_problem", PageKey = "physio", PageTitle = "ارزیابی حرکتی", Text = "مشکل حرکتی اصلی", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 3, QuestionKey = "affected_limb", PageKey = "physio", PageTitle = "ارزیابی حرکتی", Text = "عضو درگیر", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 4, QuestionKey = "session_count", PageKey = "physio", PageTitle = "ارزیابی حرکتی", Text = "تعداد جلسات موردنیاز", Type = QuestionType.Number, IsRequired = true, MinValue = 1, MaxValue = 60 },
                        new() { Order = 5, QuestionKey = "walking_ability", PageKey = "physio", PageTitle = "ارزیابی حرکتی", Text = "توانایی راه رفتن", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("مستقل", "با واکر", "با کمک فرد دیگر", "عدم توانایی") },
                        new() { Order = 6, QuestionKey = "priority_factor", PageKey = "priority", PageTitle = "اولویت بیمار", Text = "مهم‌ترین معیار انتخاب نیرو چیست؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("باتجربه‌ترین نیرو", "نزدیک‌ترین نیرو", "قیمت مناسب", "جنسیت") },
                        new() { Order = 7, QuestionKey = "start_date", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "تاریخ شروع", Type = QuestionType.Date, IsRequired = true },
                        new() { Order = 8, QuestionKey = "city", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "شهر", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 9, QuestionKey = "address", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "آدرس", Type = QuestionType.LongAnswer, IsRequired = true },
                        new() { Order = 10, QuestionKey = "contact_first_name", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "نام", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 11, QuestionKey = "contact_last_name", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "نام خانوادگی", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 12, QuestionKey = "contact_mobile", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "شماره موبایل", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 13, QuestionKey = "preferred_contact_method", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "روش ارتباط ترجیحی", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("تماس", "واتساپ", "پیامک", "چت داخل برنامه") }
                    }
                };
                forms.Add(form);
                physioService.DefaultForm = form;
            }

            if (elderService != null)
            {
                var form = new AssessmentForm
                {
                    Code = "home-care-elder-v1",
                    Title = "ویزارد درخواست سالمندیار",
                    Description = "ارزیابی سطح وابستگی سالمند و نوع مراقبت موردنیاز",
                    Type = AssessmentType.PatientFamily,
                    TargetTypesJson = "[17,18]",
                    Workflow = AssessmentFormWorkflow.HomeCareRequest,
                    Version = 1,
                    IsActive = true,
                    IsDefault = true,
                    ServiceDefinitionId = elderService.Id,
                    IntroTitle = "درخواست سالمندیار در منزل",
                    IntroDescription = "برای انتخاب مناسب‌ترین سالمندیار، سطح وابستگی و فعالیت‌های روزمره بیمار را ثبت کنید.",
                    EstimatedDurationMinutes = 8,
                    Questions = new List<AssessmentQuestion>
                    {
                        new() { Order = 0, QuestionKey = "patient_relationship", PageKey = "patient", PageTitle = "شناخت بیمار", Text = "درخواست برای چه کسی است؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("پدر", "مادر", "همسر", "فرد دیگر") },
                        new() { Order = 1, QuestionKey = "dependency_level", PageKey = "elder", PageTitle = "ارزیابی سالمندی", Text = "میزان وابستگی سالمند", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("کم", "متوسط", "زیاد", "کامل") },
                        new() { Order = 2, QuestionKey = "care_shift_type", PageKey = "elder", PageTitle = "ارزیابی سالمندی", Text = "نوع مراقبت موردنیاز", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("ساعتی", "روزانه", "شبانه", "شبانه‌روزی") },
                        new() { Order = 3, QuestionKey = "adl_activities", PageKey = "elder", PageTitle = "ارزیابی سالمندی", Text = "فعالیت‌های روزمره نیازمند کمک", Type = QuestionType.MultiSelect, IsRequired = true, Options = BuildOptions("غذا خوردن", "حمام", "لباس پوشیدن", "جابجایی", "مصرف دارو", "همراهی و هم‌صحبتی") },
                        new() { Order = 4, QuestionKey = "priority_factor", PageKey = "priority", PageTitle = "اولویت بیمار", Text = "مهم‌ترین معیار انتخاب نیرو چیست؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("سابقه سالمندی", "قیمت مناسب", "جنسیت", "نزدیک‌ترین نیرو") },
                        new() { Order = 5, QuestionKey = "start_date", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "تاریخ شروع", Type = QuestionType.Date, IsRequired = true },
                        new() { Order = 6, QuestionKey = "city", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "شهر", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 7, QuestionKey = "address", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "آدرس", Type = QuestionType.LongAnswer, IsRequired = true },
                        new() { Order = 8, QuestionKey = "has_elevator", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "آسانسور دارد؟", Type = QuestionType.Switch, IsRequired = true },
                        new() { Order = 9, QuestionKey = "contact_first_name", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "نام", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 10, QuestionKey = "contact_last_name", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "نام خانوادگی", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 11, QuestionKey = "contact_mobile", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "شماره موبایل", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 12, QuestionKey = "preferred_contact_method", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "روش ارتباط ترجیحی", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("تماس", "واتساپ", "پیامک", "چت داخل برنامه") }
                    }
                };
                forms.Add(form);
                elderService.DefaultForm = form;
            }

            if (forms.Count > 0)
            {
                context.AssessmentForms.AddRange(forms);
                await context.SaveChangesAsync();
            }
        }

        if (seedServiceDefinitions)
        {
            var injectionService = await context.ServiceDefinitions.FirstOrDefaultAsync(s => s.Code == "INJECTION");
            if (injectionService != null && !await context.AssessmentForms.AnyAsync(f => f.Code == "home-care-injection-v1"))
            {
                var injectionForm = new AssessmentForm
                {
                    Code = "home-care-injection-v1",
                    Title = "ویزارد درخواست تزریقات در منزل",
                    Description = "فرم پیش‌فرض ثبت درخواست تزریقات برای تست جریان کامل Home Care",
                    Type = AssessmentType.PatientFamily,
                    TargetTypesJson = "[17,18]",
                    Workflow = AssessmentFormWorkflow.HomeCareRequest,
                    Version = 1,
                    IsActive = true,
                    IsDefault = injectionService.DefaultFormId == null,
                    ServiceDefinitionId = injectionService.Id,
                    IntroTitle = "درخواست تزریقات در منزل",
                    IntroDescription = "اطلاعات پایه بیمار، زمان مراجعه و مدارک مرتبط را ثبت کنید.",
                    EstimatedDurationMinutes = 6,
                    Questions = new List<AssessmentQuestion>
                    {
                        new() { Order = 0, QuestionKey = "patient_relationship", PageKey = "patient", PageTitle = "شناخت بیمار", Text = "درخواست برای چه کسی است؟", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("خودم", "پدر", "مادر", "همسر", "فرزند", "فرد دیگر") },
                        new() { Order = 1, QuestionKey = "injection_type", PageKey = "service", PageTitle = "نوع خدمت", Text = "نوع تزریق موردنیاز", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("عضلانی", "وریدی", "زیرجلدی", "سایر") },
                        new() { Order = 2, QuestionKey = "doctor_order", PageKey = "service", PageTitle = "نوع خدمت", Text = "آیا نسخه یا دستور پزشک دارید؟", Type = QuestionType.Switch, IsRequired = true },
                        new() { Order = 3, QuestionKey = "start_date", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "تاریخ شروع", Type = QuestionType.Date, IsRequired = true },
                        new() { Order = 4, QuestionKey = "start_time", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "ساعت حضور", Type = QuestionType.Time, IsRequired = true },
                        new() { Order = 5, QuestionKey = "city", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "شهر", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 6, QuestionKey = "address", PageKey = "schedule", PageTitle = "زمان و مکان", Text = "آدرس", Type = QuestionType.LongAnswer, IsRequired = true },
                        new() { Order = 7, QuestionKey = "medical_documents", PageKey = "documents", PageTitle = "مدارک پزشکی", Text = "نسخه یا مدارک مرتبط", Type = QuestionType.File, IsRequired = false, AllowMultipleFiles = true, MaxFiles = 4 },
                        new() { Order = 8, QuestionKey = "contact_first_name", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "نام", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 9, QuestionKey = "contact_last_name", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "نام خانوادگی", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 10, QuestionKey = "contact_mobile", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "شماره موبایل", Type = QuestionType.ShortAnswer, IsRequired = true },
                        new() { Order = 11, QuestionKey = "preferred_contact_method", PageKey = "contact", PageTitle = "اطلاعات تماس", Text = "روش ارتباط ترجیحی", Type = QuestionType.MultipleChoice, IsRequired = true, Options = BuildOptions("تماس", "واتساپ", "پیامک", "چت داخل برنامه") }
                    }
                };

                context.AssessmentForms.Add(injectionForm);
                await context.SaveChangesAsync();

                if (injectionService.DefaultFormId == null)
                {
                    injectionService.DefaultFormId = injectionForm.Id;
                    injectionService.UpdatedAt = DateTime.UtcNow;
                    await context.SaveChangesAsync();
                }
            }
        }

        if (seedServiceDefinitions && !context.AssessmentForms.Any(f => f.Workflow == AssessmentFormWorkflow.GuestServiceRequest))
        {
            var guestRequestForm = new AssessmentForm
            {
                Code = "guest-service-request-v1",
                Title = "ویزارد ثبت درخواست بدون ثبت‌نام",
                Description = "ثبت سریع درخواست خدمت بدون نیاز به ساخت حساب کاربری",
                Type = AssessmentType.PatientFamily,
                TargetTypesJson = "[17,18]",
                Workflow = AssessmentFormWorkflow.GuestServiceRequest,
                Version = 1,
                IsActive = true,
                IsDefault = true,
                IntroTitle = "ثبت درخواست بدون ثبت‌نام",
                IntroDescription = "چند سؤال کوتاه و ضروری؛ در کمتر از یک دقیقه.",
                EstimatedDurationMinutes = 1,
                Questions = new List<AssessmentQuestion>
                {
                    new()
                    {
                        Order = 0,
                        QuestionKey = "service_type",
                        PageKey = "service",
                        PageTitle = "نوع خدمت",
                        Text = "نوع خدمت موردنظر چیست؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Tags = new List<string> { "service_type" },
                        Options = BuildOptions("پرستار", "مراقب سالمند", "مراقب کودک", "تزریقات", "پانسمان", "سرم", "مراقبت بعد از جراحی", "ویزیت", "سایر")
                    },
                    new()
                    {
                        Order = 1,
                        QuestionKey = "recipient_relationship",
                        PageKey = "recipient",
                        PageTitle = "برای چه کسی",
                        Text = "خدمت برای چه کسی است؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Options = BuildOptions("خودم", "پدر", "مادر", "همسر", "فرزند", "سایر")
                    },
                    new()
                    {
                        Order = 2,
                        QuestionKey = "recipient_status",
                        PageKey = "recipient",
                        PageTitle = "وضعیت کلی",
                        Text = "وضعیت کلی فرد چگونه است؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Options = BuildOptions("خوب", "نیاز به کمک در راه رفتن", "بستری در منزل", "مراقبت ویژه")
                    },
                    new()
                    {
                        Order = 3,
                        QuestionKey = "urgency",
                        PageKey = "priority",
                        PageTitle = "فوریت",
                        Text = "میزان فوریت چقدر است؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Tags = new List<string> { "urgency" },
                        Options = BuildOptions("همین امروز", "تا فردا", "این هفته", "زمان دلخواه")
                    },
                    new()
                    {
                        Order = 4,
                        QuestionKey = "duration",
                        PageKey = "priority",
                        PageTitle = "مدت خدمت",
                        Text = "مدت تقریبی خدمت چقدر است؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Options = BuildOptions("یک بار", "چند روز", "یک هفته", "بلندمدت")
                    },
                    new()
                    {
                        Order = 5,
                        QuestionKey = "city",
                        PageKey = "location",
                        PageTitle = "شهر",
                        Text = "شهر یا محل ارائه خدمت را وارد کنید",
                        Type = QuestionType.ShortAnswer,
                        IsRequired = true,
                        Tags = new List<string> { "city" },
                        Placeholder = "مثال: تهران، کرج..."
                    },
                    new()
                    {
                        Order = 6,
                        QuestionKey = "short_description",
                        PageKey = "details",
                        PageTitle = "توضیحات",
                        Text = "توضیح کوتاه (اختیاری)",
                        Type = QuestionType.LongAnswer,
                        IsRequired = false,
                        Placeholder = "اگر نکته‌ای هست، کوتاه بنویسید..."
                    },
                    new()
                    {
                        Order = 7,
                        QuestionKey = "contact_first_name",
                        PageKey = "contact",
                        PageTitle = "اطلاعات تماس",
                        Text = "نام",
                        Type = QuestionType.ShortAnswer,
                        IsRequired = true,
                        Tags = new List<string> { "contact_first_name" },
                        Placeholder = "نام"
                    },
                    new()
                    {
                        Order = 8,
                        QuestionKey = "contact_last_name",
                        PageKey = "contact",
                        PageTitle = "اطلاعات تماس",
                        Text = "نام خانوادگی",
                        Type = QuestionType.ShortAnswer,
                        IsRequired = true,
                        Tags = new List<string> { "contact_last_name" },
                        Placeholder = "نام خانوادگی"
                    },
                    new()
                    {
                        Order = 9,
                        QuestionKey = "contact_mobile",
                        PageKey = "contact",
                        PageTitle = "اطلاعات تماس",
                        Text = "شماره موبایل",
                        Type = QuestionType.ShortAnswer,
                        IsRequired = true,
                        Tags = new List<string> { "contact_mobile" },
                        Placeholder = "مثال: 0912xxxxxxx"
                    }
                }
            };

            context.AssessmentForms.Add(guestRequestForm);
            await context.SaveChangesAsync();
        }

        // فرم اختصاصی لندینگ «تزریقات مناطق چهارگانه تهران» (سئوی جغرافیایی).
        // این فرم همان Workflow درخواست بدون ثبت‌نام را دارد تا در همان Inbox پنل مدیریت
        // دیده شود، اما IsDefault نیست؛ بنابراین فرم عمومی درخواست فوری بدون تغییر باقی می‌ماند.
        if (seedServiceDefinitions && !context.AssessmentForms.Any(f => f.Code == "tehran-injection-areas-v1"))
        {
            var tehranInjectionForm = new AssessmentForm
            {
                Code = "tehran-injection-areas-v1",
                Title = "درخواست تزریقات در منزل – مناطق تهران",
                Description = "ثبت درخواست تزریقات در منزل برای چهار محدوده شمال، جنوب، شرق و غرب تهران",
                Type = AssessmentType.PatientFamily,
                TargetTypesJson = "[17,18]",
                Workflow = AssessmentFormWorkflow.GuestServiceRequest,
                Version = 1,
                IsActive = true,
                IsDefault = false,
                IntroTitle = "درخواست پرستار تزریقات در منزل",
                IntroDescription = "منطقه و محله خود را انتخاب کنید و مشخصات تزریق را کوتاه بنویسید؛ کد پیگیری بلافاصله صادر می‌شود.",
                EstimatedDurationMinutes = 2,
                Questions = new List<AssessmentQuestion>
                {
                    new()
                    {
                        Order = 0,
                        QuestionKey = "region",
                        PageKey = "region",
                        PageTitle = "منطقه تهران",
                        Text = "در کدام محدوده تهران به پرستار تزریقات نیاز دارید؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Tags = new List<string> { "city" },
                        Options = BuildOptions("شمال تهران", "جنوب تهران", "شرق تهران", "غرب تهران")
                    },
                    new()
                    {
                        Order = 1,
                        QuestionKey = "neighborhood",
                        PageKey = "neighborhood",
                        PageTitle = "محله",
                        Text = "محله شما کجاست؟",
                        Type = QuestionType.ShortAnswer,
                        IsRequired = true,
                        Placeholder = "نام محله را انتخاب یا وارد کنید"
                    },
                    new()
                    {
                        Order = 2,
                        QuestionKey = "injection_type",
                        PageKey = "service",
                        PageTitle = "نوع تزریق",
                        Text = "چه نوع تزریقی نیاز دارید؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Tags = new List<string> { "service_type" },
                        Options = BuildOptions(
                            "تزریق آمپول عضلانی",
                            "تزریق زیرجلدی",
                            "تزریق انوکساپارین",
                            "تزریق انسولین",
                            "تزریق وریدی",
                            "سرم‌تراپی در منزل",
                            "سایر تزریقات تجویزشده")
                    },
                    new()
                    {
                        Order = 3,
                        QuestionKey = "needed_time",
                        PageKey = "details",
                        PageTitle = "زمان موردنیاز",
                        Text = "چه زمانی به این تزریق نیاز دارید؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Tags = new List<string> { "urgency" },
                        Options = BuildOptions("همین امروز", "تا فردا", "در روزهای آینده", "زمان دلخواه (نیاز به مشاوره)")
                    },
                    new()
                    {
                        Order = 4,
                        QuestionKey = "recipient",
                        PageKey = "details",
                        PageTitle = "دریافت‌کننده خدمت",
                        Text = "دریافت‌کننده خدمت چه کسی است؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Options = BuildOptions("خودم", "پدر یا مادر", "همسر", "فرزند", "سایر")
                    },
                    new()
                    {
                        Order = 5,
                        QuestionKey = "prescription_status",
                        PageKey = "details",
                        PageTitle = "وضعیت نسخه پزشک",
                        Text = "وضعیت نسخه یا دستور پزشک چگونه است؟",
                        Type = QuestionType.MultipleChoice,
                        IsRequired = true,
                        Options = BuildOptions(
                            "نسخه دارم و قابل ارائه است",
                            "نسخه دارم ولی فعلاً همراه ندارم",
                            "دستور پزشک شفاهی است",
                            "نسخه یا دستور پزشک ندارم",
                            "نیاز به بررسی کارشناس دارم")
                    },
                    new()
                    {
                        Order = 6,
                        QuestionKey = "contact_first_name",
                        PageKey = "contact",
                        PageTitle = "اطلاعات تماس",
                        Text = "نام",
                        Type = QuestionType.ShortAnswer,
                        IsRequired = true,
                        Tags = new List<string> { "contact_first_name" },
                        Placeholder = "نام"
                    },
                    new()
                    {
                        Order = 7,
                        QuestionKey = "contact_last_name",
                        PageKey = "contact",
                        PageTitle = "اطلاعات تماس",
                        Text = "نام خانوادگی",
                        Type = QuestionType.ShortAnswer,
                        IsRequired = true,
                        Tags = new List<string> { "contact_last_name" },
                        Placeholder = "نام خانوادگی"
                    },
                    new()
                    {
                        Order = 8,
                        QuestionKey = "contact_mobile",
                        PageKey = "contact",
                        PageTitle = "اطلاعات تماس",
                        Text = "شماره موبایل",
                        Type = QuestionType.ShortAnswer,
                        IsRequired = true,
                        Tags = new List<string> { "contact_mobile" },
                        Placeholder = "مثال: 09120000000"
                    },
                    new()
                    {
                        Order = 9,
                        QuestionKey = "notes",
                        PageKey = "contact",
                        PageTitle = "اطلاعات تماس",
                        Text = "توضیحات تکمیلی (اختیاری)",
                        Type = QuestionType.LongAnswer,
                        IsRequired = false,
                        Placeholder = "آدرس حدودی، نام دارو یا هر نکته دیگری که به هماهنگی کمک می‌کند..."
                    }
                }
            };

            context.AssessmentForms.Add(tehranInjectionForm);
            await context.SaveChangesAsync();
        }

        // کتابخانه هوشمند گزارش‌های پرستاری (۳ دسته، ۶ گروه و ۷۴ سناریو). Idempotent بر اساس Code.
        // این محتوا «دادهٔ محصول» است و مستقل از SeedSampleData باید در همهٔ محیط‌ها ایجاد شود.
        await NursingReportLibrarySeed.SeedAsync(context);

        if (!seedSampleData)
        {
            // در محیط تولید، داده‌های پایهٔ پلتفرم محتوا (نویسندگان، دسته‌بندی‌ها، تگ‌ها)،
            // شهرها، لندینگ‌های سئوی خدمات، ابزارهای سلامت و مقالهٔ «همکاری با ما»
            // باید ایجاد شوند تا مگامنو و صفحات محتوایی سایت خالی نمانند؛
            // اما محتوای نمونه (بیماری‌ها، راهنماها، مقالات و تگ‌های مقاله) ساخته نمی‌شود.
            await SeedContentPlatformAsync(context, includeSampleContent: false);
            await SeedMediaAsync(context);
            await SeedAdCategoriesAsync(context);
            await SeedAdCategoryContentAsync(context);
            await SeedAdsAsync(context);
            // آگهی‌های سئو-محور برای همهٔ دسته‌ها و زیردسته‌ها (۳ آگهی به‌ازای هر گره).
            // در همهٔ محیط‌ها (از جمله سرور/تولید) ساخته می‌شود تا هنگام استقرار، آگهی‌ها نیز منتقل شوند.
            await SeedAdListingsForAllCategoriesAsync(context);
            return;
        }

        var nursePhone = "09123456789";
        var nurseUser = await userManager.FindByNameAsync(nursePhone);
        if (nurseUser == null)
        {
            nurseUser = new User
            {
                UserName = nursePhone,
                Email = "nurse@example.com",
                FirstName = "سارا",
                LastName = "محمدی",
                PhoneNumber = nursePhone,
                EmailConfirmed = true
            };
            var result = await userManager.CreateAsync(nurseUser, "Password123!");
            if (result.Succeeded)
            {
                await userManager.AddToRoleAsync(nurseUser, "Nurse");
            }
        }

        // Seed Patient (CareRecipient)
        if (!context.CareRecipients.Any())
        {
            var patient = new CareRecipient
            {
                FirstName = "احمد",
                LastName = "رضایی",
                DateOfBirth = UtcDate(1951, 3, 21),
                PrimaryDiagnosis = "دیابت نوع ۲",
                CurrentStatus = "Stable",
                CareLevel = CareLevel.Level2, // 6h
                ResponsibleNurseId = nurseUser?.Id,
                Address = "تهران، خیابان ولیعصر",
                MedicalHistory = "سابقه فشار خون بالا",
                Needs = "نیاز به کمک در راه رفتن"
            };
            context.CareRecipients.Add(patient);
            await context.SaveChangesAsync();
        }

        // Seed Additional Nurses
        var nurse2 = await userManager.FindByNameAsync("09120000002");
        if (nurse2 == null)
        {
            nurse2 = new User { UserName = "09120000002", Email = "nurse2@example.com", FirstName = "مریم", LastName = "کاظمی", PhoneNumber = "09120000002", EmailConfirmed = true };
            await userManager.CreateAsync(nurse2, "Password123!");
            await userManager.AddToRoleAsync(nurse2, "Nurse");
        }

        var nurse3 = await userManager.FindByNameAsync("09120000003");
        if (nurse3 == null)
        {
            nurse3 = new User { UserName = "09120000003", Email = "nurse3@example.com", FirstName = "زهرا", LastName = "حسینی", PhoneNumber = "09120000003", EmailConfirmed = true };
            await userManager.CreateAsync(nurse3, "Password123!");
            await userManager.AddToRoleAsync(nurse3, "Nurse");
        }

        // Seed Additional Patient
        var patient2 = context.CareRecipients.FirstOrDefault(p => p.FirstName == "فاطمه");
        if (patient2 == null)
        {
            patient2 = new CareRecipient
            {
                FirstName = "فاطمه",
                LastName = "اکبری",
                DateOfBirth = UtcDate(1945, 6, 15),
                PrimaryDiagnosis = "آلزایمر",
                CurrentStatus = "Stable",
                CareLevel = CareLevel.Level3,
                Address = "تهران، شهرک غرب",
                MedicalHistory = "فراموشی خفیف",
                Needs = "مراقبت ۲۴ ساعته"
            };
            context.CareRecipients.Add(patient2);
            await context.SaveChangesAsync();
        }

        // Seed Assignments
        if (!context.CareAssignments.Any())
        {
            var nurse1 = await userManager.FindByNameAsync("09123456789");
            var patient1 = context.CareRecipients.First(p => p.FirstName == "احمد");

            if (nurse1 != null && nurse2 != null && nurse3 != null)
            {
                var assignments = new List<CareAssignment>
                {
                    new CareAssignment
                    {
                        Id = Guid.NewGuid(),
                        PatientId = patient1.Id,
                        CaregiverId = nurse1.Id,
                        AssignmentType = AssignmentType.ShiftBased,
                        ShiftSlot = ShiftSlot.Morning,
                        StartDate = DateTimeOffset.UtcNow.Date.AddDays(1).AddHours(8).ToUniversalTime(),
                        EndDate = DateTimeOffset.UtcNow.Date.AddDays(1).AddHours(14).ToUniversalTime(),
                        Status = AssignmentStatus.Active,
                        IsPrimaryCaregiver = true,
                        CreatedAt = DateTimeOffset.UtcNow,
                        CreatedBy = "System"
                    },
                    new CareAssignment
                    {
                        Id = Guid.NewGuid(),
                        PatientId = patient1.Id,
                        CaregiverId = nurse2.Id,
                        AssignmentType = AssignmentType.ShiftBased,
                        ShiftSlot = ShiftSlot.Evening,
                        StartDate = DateTimeOffset.UtcNow.Date.AddDays(1).AddHours(16).ToUniversalTime(),
                        EndDate = DateTimeOffset.UtcNow.Date.AddDays(1).AddHours(22).ToUniversalTime(),
                        Status = AssignmentStatus.Active,
                        IsPrimaryCaregiver = false,
                        CreatedAt = DateTimeOffset.UtcNow,
                        CreatedBy = "System"
                    },
                    new CareAssignment
                    {
                        Id = Guid.NewGuid(),
                        PatientId = patient2.Id,
                        CaregiverId = nurse3.Id,
                        AssignmentType = AssignmentType.TwentyFourHour,
                        ShiftSlot = ShiftSlot.None,
                        StartDate = DateTimeOffset.UtcNow.Date.AddDays(2).ToUniversalTime(),
                        EndDate = DateTimeOffset.UtcNow.Date.AddDays(3).ToUniversalTime(),
                        Status = AssignmentStatus.Active,
                        IsPrimaryCaregiver = true,
                        CreatedAt = DateTimeOffset.UtcNow,
                        CreatedBy = "System"
                    }
                };
                context.CareAssignments.AddRange(assignments);
                await context.SaveChangesAsync();
            }
        }
        // Seed Nursing Reports
        if (!context.NursingReports.Any())
        {
            var nurse1 = await userManager.FindByNameAsync("09123456789");
            var patient1 = await context.CareRecipients.FirstOrDefaultAsync(p => p.FirstName == "احمد");

            if (nurse1 != null && patient1 != null)
            {
                var reports = new List<NursingReport>
                {
                    new NursingReport
                    {
                        CareRecipientId = patient1.Id,
                        AuthorId = nurse1.Id,
                        Shift = "Morning",
                        Content = "بیمار وضعیت پایداری داشت. علائم حیاتی در محدوده نرمال بود. داروهای صبحگاهی مصرف شد.",
                        CreatedAt = DateTime.UtcNow.AddDays(-1)
                    },
                    new NursingReport
                    {
                        CareRecipientId = patient1.Id,
                        AuthorId = nurse1.Id,
                        Shift = "Evening",
                        Content = "بیمار کمی احساس ضعف داشت. فشار خون کنترل شد (۱۲۰/۸۰). استراحت کافی داشت.",
                        CreatedAt = DateTime.UtcNow.AddDays(-2)
                    }
                };
                context.NursingReports.AddRange(reports);
                await context.SaveChangesAsync();
            }
        }

        // نمونهٔ ماژول برنامه مراقبتی (پرستار سجاد رحمانی + بیمار حیدری)
        await SeedCarePlanSamplesAsync(context, userManager);

        await SeedHealthTestForms(context);
        await SeedContentPlatformAsync(context);
        await SeedMediaAsync(context);
        await SeedAdCategoriesAsync(context);
        await SeedAdCategoryContentAsync(context);
        await SeedAdsAsync(context);
        // آگهی‌های نمونهٔ تکمیلی برای پوشش انواع مختلف آگهی (استخدام، خدمات، تجهیزات، همکاری).
        await SeedAdditionalSampleAdsAsync(context);
        // آگهی‌های سئو-محور برای همهٔ دسته‌ها و زیردسته‌ها (۳ آگهی به‌ازای هر گره).
        await SeedAdListingsForAllCategoriesAsync(context);

        // Seed پلتفرم چندسازمانی (پلن‌ها، سازمان پیش‌فرض و مهاجرت داده‌های موجود). Idempotent.
        await MultiTenancySeed.SeedAsync(context, userManager);

        // مهاجرت کاربران دارای نقش Admin که مالک/مدیر سازمان هستند به نقش‌های هویتی اختصاصی سازمان.
        await MigrateOrganizationOwnerAdminRolesAsync(context, userManager, roleManager);

        // هم‌راستاسازی نقش سازمانی اعضا با نقش واقعی‌شان (اصلاح نقش اشتباه «مدیر سازمان»). Idempotent.
        await ReconcileOrganizationMemberRolesAsync(context);

        // دادهٔ نمونهٔ کامل یار بازار (فازهای ۱ تا ۵): ۵ رکورد از هر موجودیت برای تست همهٔ امکانات.
        // پس از MultiTenancySeed اجرا می‌شود تا سازمان پیش‌فرض برای ارائه‌دهندهٔ حقوقی موجود باشد.
        await MarketplaceSampleDataSeed.SeedAsync(context, userManager);
    }

    /// <summary>
    /// کاربرانی که نقش هویتی <see cref="Roles.Admin"/> دارند اما به‌عنوان مالک/مدیر سازمان
    /// (نقش سازمانی Owner/Admin) در یک سازمان عضو هستند، به نقش‌های هویتی اختصاصی سازمان
    /// (<see cref="Roles.OrganizationOwner"/> / <see cref="Roles.OrganizationAdmin"/>) منتقل می‌شوند
    /// تا دسترسی آن‌ها به پنل اصلی (پلتفرم) سالمندیار قطع شود. Idempotent است.
    /// </summary>
    private static async Task MigrateOrganizationOwnerAdminRolesAsync(
        ApplicationDbContext context,
        UserManager<User> userManager,
        RoleManager<IdentityRole> roleManager)
    {
        var adminRoleId = await context.Roles
            .Where(r => r.NormalizedName == Roles.Admin.ToUpperInvariant())
            .Select(r => r.Id)
            .FirstOrDefaultAsync();

        if (adminRoleId == null)
        {
            return;
        }

        var adminUserIds = await context.UserRoles
            .Where(ur => ur.RoleId == adminRoleId)
            .Select(ur => ur.UserId)
            .Distinct()
            .ToListAsync();

        if (adminUserIds.Count == 0)
        {
            return;
        }

        var memberships = await context.OrganizationMembers
            .Where(m => adminUserIds.Contains(m.UserId)
                        && m.Status != OrganizationMemberStatus.Removed
                        && (m.OrganizationRole.Name == OrganizationRoleTemplates.Names.Owner
                            || m.OrganizationRole.Name == OrganizationRoleTemplates.Names.Admin))
            .Select(m => new { m.UserId, RoleName = m.OrganizationRole.Name, m.IsOwner })
            .ToListAsync();

        if (memberships.Count == 0)
        {
            return;
        }

        // اولویت با نقش مالک است؛ اگر کاربر در چند سازمان مالک/مدیر باشد، مالکیت غالب می‌شود.
        var targetRoles = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var membership in memberships)
        {
            var isOwner = membership.IsOwner
                          || string.Equals(membership.RoleName, OrganizationRoleTemplates.Names.Owner, StringComparison.OrdinalIgnoreCase);
            var targetRole = isOwner ? Roles.OrganizationOwner : Roles.OrganizationAdmin;

            if (targetRoles.TryGetValue(membership.UserId, out var existing) && existing == Roles.OrganizationOwner)
            {
                continue;
            }

            targetRoles[membership.UserId] = targetRole;
        }

        foreach (var (userId, targetRole) in targetRoles)
        {
            var user = await userManager.FindByIdAsync(userId);
            if (user == null)
            {
                continue;
            }

            if (!await roleManager.RoleExistsAsync(targetRole))
            {
                await roleManager.CreateAsync(new IdentityRole(targetRole));
            }

            await userManager.RemoveFromRoleAsync(user, Roles.Admin);

            if (!await userManager.IsInRoleAsync(user, targetRole))
            {
                await userManager.AddToRoleAsync(user, targetRole);
            }
        }
    }

    /// <summary>
    /// نقش سازمانی اعضایی که به‌اشتباه نقش «مدیر سازمان» (نقش پیش‌فرض سازمان) گرفته‌اند را با نقش
    /// واقعی‌شان (بر اساس نقش‌های هویتی) هم‌راستا می‌کند؛ مثلاً پرستار → نقش «پرستار».
    /// فقط اعضای غیرمالک که نقش سازمانی‌شان دقیقاً «مدیر سازمان» است و نقش هویتی مدیریتی ندارند
    /// اصلاح می‌شوند. Idempotent است.
    /// </summary>
    private static async Task ReconcileOrganizationMemberRolesAsync(ApplicationDbContext context)
    {
        var candidates = await context.OrganizationMembers
            .Where(m => m.Status != OrganizationMemberStatus.Removed
                        && !m.IsOwner
                        && m.OrganizationRole != null
                        && m.OrganizationRole.Name == OrganizationRoleTemplates.Names.Admin)
            .Select(m => new { m.Id, m.UserId, m.OrganizationId })
            .ToListAsync();

        if (candidates.Count == 0)
        {
            return;
        }

        var userIds = candidates.Select(c => c.UserId).Distinct().ToList();
        var organizationIds = candidates.Select(c => c.OrganizationId).Distinct().ToList();

        var roleNameById = await context.Roles.ToDictionaryAsync(r => r.Id, r => r.Name ?? string.Empty);
        var userRolePairs = await context.UserRoles
            .Where(ur => userIds.Contains(ur.UserId))
            .Select(ur => new { ur.UserId, ur.RoleId })
            .ToListAsync();

        var rolesByUser = userRolePairs
            .GroupBy(x => x.UserId)
            .ToDictionary(
                g => g.Key,
                g => g.Select(x => roleNameById.TryGetValue(x.RoleId, out var name) ? name : string.Empty)
                      .Where(n => !string.IsNullOrWhiteSpace(n))
                      .ToList(),
                StringComparer.Ordinal);

        var organizationRoles = await context.OrganizationRoles
            .Where(r => organizationIds.Contains(r.OrganizationId))
            .Select(r => new { r.Id, r.OrganizationId, r.Name })
            .ToListAsync();
        var rolesByOrganization = organizationRoles
            .GroupBy(r => r.OrganizationId)
            .ToDictionary(
                g => g.Key,
                g => g.ToDictionary(r => r.Name, r => r.Id, StringComparer.OrdinalIgnoreCase));

        var candidateIds = candidates.Select(c => c.Id).ToList();
        var members = await context.OrganizationMembers
            .Where(m => candidateIds.Contains(m.Id))
            .ToListAsync();

        var changed = false;
        foreach (var member in members)
        {
            if (!rolesByUser.TryGetValue(member.UserId, out var identityRoles))
            {
                continue;
            }

            var mappedRoleName = OrganizationRoleTemplates.ToOrganizationRoleName(identityRoles);
            if (string.IsNullOrWhiteSpace(mappedRoleName)
                || string.Equals(mappedRoleName, OrganizationRoleTemplates.Names.Admin, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (rolesByOrganization.TryGetValue(member.OrganizationId, out var roleMap)
                && roleMap.TryGetValue(mappedRoleName!, out var targetRoleId)
                && member.OrganizationRoleId != targetRoleId)
            {
                member.OrganizationRoleId = targetRoleId;
                member.UpdatedAt = DateTime.UtcNow;
                changed = true;
            }
        }

        if (changed)
        {
            await context.SaveChangesAsync();
        }
    }

    /// <summary>
    /// دسته‌های سیستمی اقدامات مراقبتی (۱۵ دسته). Idempotent بر اساس <c>Code</c>؛
    /// اجرای دوباره باعث ساخت رکورد تکراری نمی‌شود.
    /// </summary>
    private static async Task SeedCareActionCategoriesAsync(ApplicationDbContext context)
    {
        var defaults = new (string Code, string Title, string IconKey)[]
        {
            ("MEDICATION", "دارودرمانی", "pill"),
            ("VITAL_SIGNS", "پایش علائم حیاتی", "activity"),
            ("BLOOD_SUGAR", "مراقبت دیابت و قند خون", "droplet"),
            ("NUTRITION", "مراقبت تغذیه‌ای", "utensils"),
            ("NURSING_CARE", "مراقبت‌های پرستاری", "heart-pulse"),
            ("WOUND_CARE", "مراقبت پوست و زخم", "bandage"),
            ("INJECTION", "تزریقات و اقدامات درمانی", "syringe"),
            ("CATHETER_DRAIN", "مراقبت از بیمار دارای سوند و درن", "pipette"),
            ("PHYSIOTHERAPY", "تحرک و توانبخشی", "dumbbell"),
            ("MOBILITY_FALL", "پیشگیری از سقوط", "footprints"),
            ("PERSONAL_HYGIENE", "مراقبت بهداشتی و فردی", "sparkles"),
            ("ELIMINATION_CARE", "مراقبت از دفع", "toilet"),
            ("MENTAL_COGNITIVE", "سلامت روان و فعالیت شناختی", "brain"),
            ("FAMILY_EDUCATION", "آموزش بیمار و خانواده", "users"),
            ("RESPIRATORY_CARE", "مراقبت تنفسی", "wind"),
            ("CARDIO_CARE", "مراقبت قلبی و عروقی", "heart"),
            ("NEURO_CARE", "مراقبت عصبی", "brain-circuit"),
            ("GI_CARE", "مراقبت گوارشی", "soup"),
            ("RENAL_URINARY_CARE", "مراقبت کلیوی و ادراری", "kidney"),
            ("IMMOBILE_BEDSORE", "مراقبت از بیمار کم‌تحرک و بستری", "bed"),
            ("ELDERLY_CARE", "مراقبت از سالمندان", "user-round"),
            ("TRACHEOSTOMY_CARE", "مراقبت از بیمار دارای تراکئوستومی", "circle-dot"),
            ("MECHANICAL_VENTILATION", "مراقبت از بیمار تحت تهویه مکانیکی", "gauge"),
            ("PALLIATIVE_CARE", "مراقبت تسکینی", "hand-heart"),
            ("POST_OP_CARE", "مراقبت پس از عمل جراحی", "scissors"),
            ("OTHER", "سایر اقدامات", "clipboard-list")
        };

        var existingCodes = await context.CareActionCategories
            .Where(c => c.IsSystem)
            .Select(c => c.Code)
            .ToListAsync();

        var sortOrder = 0;
        var toAdd = new List<CareActionCategory>();
        foreach (var (code, title, iconKey) in defaults)
        {
            sortOrder++;
            if (existingCodes.Contains(code))
            {
                continue;
            }

            toAdd.Add(new CareActionCategory
            {
                Code = code,
                Title = title,
                IconKey = iconKey,
                IsSystem = true,
                IsActive = true,
                SortOrder = sortOrder,
                CarePlanId = null,
                CreatedAtUtc = DateTime.UtcNow
            });
        }

        if (toAdd.Count > 0)
        {
            context.CareActionCategories.AddRange(toAdd);
            await context.SaveChangesAsync();
        }
    }

    /// <summary>
    /// اعطای مجوزهای ماژول برنامه مراقبتی به نقش‌های مراقبتی پنل (idempotent).
    /// این «دادهٔ محصول» است و باید در همهٔ محیط‌ها — از جمله Production — اجرا شود؛
    /// بنابراین در بخش همیشه‌اجرا و پیش از بازگشت زودهنگام SeedSampleData فراخوانی می‌شود.
    /// </summary>
    private static async Task SeedCarePlanPermissionsAsync(RoleManager<IdentityRole> roleManager)
    {
        // مجوزهای عملیاتی موردنیاز پنل مراقبت (مشاهده، اجرا و گزارش‌ها) برای همهٔ نقش‌های مراقبتی.
        var caregiverPermissions = new[]
        {
            Permissions.CarePlans.View,
            Permissions.CarePlans.Execute,
            Permissions.CarePlans.ViewReports
        };

        // مجوزهای مدیریتی برنامه فقط برای پرستار (مطابق رفتار پیشین).
        var nurseOnlyPermissions = new[]
        {
            Permissions.CarePlans.Create,
            Permissions.CarePlans.Edit,
            Permissions.CarePlans.Publish,
            Permissions.CarePlans.ManageTasks,
            Permissions.CarePlans.ManageMedications,
            Permissions.CarePlans.ManageMonitoring
        };

        var grants = new (string Role, IEnumerable<string> Permissions)[]
        {
            (Roles.Nurse, caregiverPermissions.Concat(nurseOnlyPermissions)),
            (Roles.AssistantNurse, caregiverPermissions),
            (Roles.Physiotherapist, caregiverPermissions),
            (Roles.ElderlyCareAssistant, caregiverPermissions)
        };

        foreach (var (roleName, permissions) in grants)
        {
            var role = await roleManager.FindByNameAsync(roleName);
            if (role == null)
            {
                continue;
            }

            var existingClaims = await roleManager.GetClaimsAsync(role);
            foreach (var permission in permissions)
            {
                if (existingClaims.Any(c => c.Type == Permissions.ClaimType && c.Value == permission))
                {
                    continue;
                }

                await roleManager.AddClaimAsync(role, new Claim(Permissions.ClaimType, permission));
            }
        }
    }

    /// <summary>
    /// نمونهٔ ماژول برنامه مراقبتی برای درک گردش‌کار: پرستار «سجاد رحمانی» و بیمار «حیدری»
    /// به‌همراه یک برنامهٔ فعال (ثبت‌شده از پنل مدیر) و یک برنامهٔ پیش‌نویس (ثبت‌شده توسط پرستار).
    /// کاملاً idempotent؛ در صورت وجود برنامه برای این بیمار از ساخت مجدد صرف‌نظر می‌شود.
    /// </summary>
    private static async Task SeedCarePlanSamplesAsync(
        ApplicationDbContext context,
        UserManager<User> userManager)
    {
        // پرستار مسئول: سجاد رحمانی
        var nursePhone = "09120000004";
        var nurse = await userManager.FindByNameAsync(nursePhone);
        if (nurse == null)
        {
            nurse = new User
            {
                UserName = nursePhone,
                Email = "sajjad.rahmani@example.com",
                FirstName = "سجاد",
                LastName = "رحمانی",
                PhoneNumber = nursePhone,
                EmailConfirmed = true,
                IsActive = true
            };
            await userManager.CreateAsync(nurse, "Password123!");
            await userManager.AddToRoleAsync(nurse, Roles.Nurse);
        }

        // ۳) حساب کاربری بیمار (برای دسترسی به پورتال بیمار)
        var patientPhone = "09120000005";
        var patientUser = await userManager.FindByNameAsync(patientPhone);
        if (patientUser == null)
        {
            patientUser = new User
            {
                UserName = patientPhone,
                Email = "heyderi@example.com",
                FirstName = "اکبر",
                LastName = "حیدری",
                PhoneNumber = patientPhone,
                EmailConfirmed = true,
                IsActive = true
            };
            await userManager.CreateAsync(patientUser, "Password123!");
            await userManager.AddToRoleAsync(patientUser, Roles.Patient);
        }

        // ۴) پروندهٔ بیمار «حیدری» با اتصال به حساب کاربری برای پورتال.
        // ابتدا پروندهٔ متصل به همین حساب کاربری جست‌وجو می‌شود تا با بیمار هم‌نام دیگری اشتباه نشود.
        var patient = patientUser != null
            ? await context.CareRecipients.FirstOrDefaultAsync(p => p.UserId == patientUser.Id)
            : null;
        patient ??= await context.CareRecipients.FirstOrDefaultAsync(p => p.FirstName == "اکبر" && p.LastName == "حیدری");
        if (patient == null)
        {
            patient = new CareRecipient
            {
                FirstName = "اکبر",
                LastName = "حیدری",
                DateOfBirth = UtcDate(1944, 9, 12),
                PrimaryDiagnosis = "نارسایی قلبی و دیابت نوع ۲",
                CurrentStatus = "Stable",
                CareLevel = CareLevel.Level3,
                UserId = patientUser?.Id,
                ResponsibleNurseId = nurse?.Id,
                Address = "تهران، محلهٔ پونک",
                MedicalHistory = "پرفشاری خون و سابقهٔ بستری قلبی",
                Needs = "کنترل دارو، پایش علائم حیاتی و کمک در تحرک"
            };
            context.CareRecipients.Add(patient);
            await context.SaveChangesAsync();
        }
        else if (patient.UserId == null && patientUser != null)
        {
            patient.UserId = patientUser.Id;
            await context.SaveChangesAsync();
        }

        // ۵) تخصیص فعال پرستار به بیمار
        if (nurse != null &&
            !await context.CareAssignments.AnyAsync(a =>
                a.PatientId == patient.Id && a.CaregiverId == nurse.Id && a.Status == AssignmentStatus.Active))
        {
            context.CareAssignments.Add(new CareAssignment
            {
                Id = Guid.NewGuid(),
                PatientId = patient.Id,
                CaregiverId = nurse.Id,
                AssignmentType = AssignmentType.TwentyFourHour,
                ShiftSlot = ShiftSlot.None,
                StartDate = DateTimeOffset.UtcNow.Date.AddDays(-3).ToUniversalTime(),
                EndDate = DateTimeOffset.UtcNow.Date.AddDays(30).ToUniversalTime(),
                Status = AssignmentStatus.Active,
                IsPrimaryCaregiver = true,
                CreatedAt = DateTimeOffset.UtcNow,
                CreatedBy = "System"
            });
            await context.SaveChangesAsync();
        }

        // در صورت وجود هر برنامه برای این بیمار، از ساخت مجدد صرف‌نظر می‌کنیم (idempotent)
        if (await context.CarePlans.AnyAsync(p => p.CareRecipientId == patient.Id))
        {
            return;
        }

        var adminUser = (await userManager.GetUsersInRoleAsync(Roles.SuperAdmin)).FirstOrDefault()
                        ?? (await userManager.GetUsersInRoleAsync(Roles.Admin)).FirstOrDefault();
        var nowUtc = DateTime.UtcNow;
        var todayUtc = nowUtc.Date;
        var startDate = UtcDate(todayUtc.Year, todayUtc.Month, todayUtc.Day);

        var categoryIds = await context.CareActionCategories
            .Where(c => c.IsSystem)
            .ToDictionaryAsync(c => c.Code, c => c.Id);

        int CategoryId(string code) =>
            categoryIds.TryGetValue(code, out var id)
                ? id
                : categoryIds.TryGetValue("OTHER", out var other)
                    ? other
                    : categoryIds.Values.FirstOrDefault();

        // ۶) قلم‌های کاردکس دارویی بیمار (منبع داروها برای برنامه)
        var metformin = new PatientMedication
        {
            CareRecipientId = patient.Id,
            Name = "متورمین",
            Form = "قرص",
            Dosage = "500mg",
            Route = "Oral",
            FrequencyType = MedicationFrequencyType.Daily,
            FrequencyDetail = "08:00,20:00",
            StartDate = UtcDate(todayUtc.Year, 1, 1),
            Instructions = "همراه با غذا مصرف شود.",
            TotalQuantity = 60,
            DoseQuantity = 1,
            CreatedByUserId = nurse?.Id,
            CreatedAt = nowUtc
        };
        var aspirin = new PatientMedication
        {
            CareRecipientId = patient.Id,
            Name = "آسپرین",
            Form = "قرص",
            Dosage = "80mg",
            Route = "Oral",
            FrequencyType = MedicationFrequencyType.Daily,
            FrequencyDetail = "09:00",
            StartDate = UtcDate(todayUtc.Year, 1, 1),
            Instructions = "پس از صبحانه مصرف شود.",
            TotalQuantity = 30,
            DoseQuantity = 1,
            CreatedByUserId = nurse?.Id,
            CreatedAt = nowUtc
        };
        context.PatientMedications.AddRange(metformin, aspirin);
        await context.SaveChangesAsync();

        // ۷) برنامهٔ مراقبتی فعال — ثبت‌شده از پنل مدیر
        var activePlan = new CarePlan
        {
            CareRecipientId = patient.Id,
            Title = "برنامه مراقبتی جامع حیدری",
            Description = "برنامهٔ مراقبت از بیمار قلبی–دیابتی با تمرکز بر کنترل دارو، پایش علائم حیاتی و پیشگیری از سقوط.",
            StartDate = startDate,
            Status = CarePlanStatus.Active,
            Version = 1,
            PrimaryCaregiverId = nurse?.Id,
            CreatedById = adminUser?.Id,
            CreatedAtUtc = nowUtc,
            PublishedById = adminUser?.Id,
            PublishedAtUtc = nowUtc
        };
        context.CarePlans.Add(activePlan);
        await context.SaveChangesAsync();

        context.CarePlanAssessments.Add(new CarePlanAssessment
        {
            CarePlanId = activePlan.Id,
            GeneralCondition = "وضعیت عمومی پایدار؛ هوشیار و پاسخگو.",
            Consciousness = ConsciousnessLevel.Alert,
            Mobility = MobilityStatus.NeedsAssistance,
            FallRisk = FallRiskLevel.High,
            Nutrition = NutritionStatus.AtRisk,
            SkinAndBedSore = SkinRiskLevel.Low,
            CognitiveAndPsych = CognitiveStatus.Normal,
            SpecialNeeds = "نیاز به کمک در راه رفتن و استفاده از عصا",
            Notes = "محدودیت مایعات طبق نظر پزشک.",
            PlanVersion = 1,
            RecordedAtUtc = nowUtc,
            RecordedById = nurse?.Id
        });

        context.CareGoals.AddRange(
            new CareGoal
            {
                CarePlanId = activePlan.Id,
                Title = "کنترل قند خون ناشتا",
                Description = "حفظ قند خون ناشتا در محدودهٔ هدف با رژیم غذایی و دارو.",
                Type = CareGoalType.ShortTerm,
                MetricName = "قند خون ناشتا",
                MetricUnit = "mg/dL",
                BaselineValue = "168",
                TargetValue = "< 130",
                Status = CareGoalStatus.InProgress,
                OrderIndex = 1
            },
            new CareGoal
            {
                CarePlanId = activePlan.Id,
                Title = "کاهش خطر سقوط",
                Description = "افزایش تعادل و ایمن‌سازی محیط خانه.",
                Type = CareGoalType.LongTerm,
                MetricName = "تعداد زمین‌خوردن",
                MetricUnit = "بار در ماه",
                BaselineValue = "2",
                TargetValue = "0",
                Status = CareGoalStatus.NotStarted,
                OrderIndex = 2
            });

        var planMedication = new CarePlanMedicationItem
        {
            CarePlanId = activePlan.Id,
            PatientMedicationId = metformin.Id,
            Name = metformin.Name,
            Dosage = metformin.Dosage,
            Unit = "mg",
            Route = metformin.Route,
            FrequencyType = MedicationFrequencyType.Daily,
            FrequencyDetail = "08:00,20:00",
            TimesPerDayJson = "[\"08:00\",\"20:00\"]",
            StartDate = startDate,
            Instructions = "همراه با غذا مصرف شود.",
            Source = CareMedicationSourceType.DoctorOrder,
            OrderSourceText = "نسخهٔ پزشک معالج",
            IsConfirmed = true,
            ConfirmedByUserId = nurse?.Id,
            ConfirmedAtUtc = nowUtc,
            Status = CareMedicationStatus.Active,
            CreatedById = adminUser?.Id,
            CreatedAtUtc = nowUtc
        };
        context.CarePlanMedicationItems.Add(planMedication);
        await context.SaveChangesAsync();

        var tasks = new List<CareTask>
        {
            new CareTask
            {
                CarePlanId = activePlan.Id,
                CategoryId = CategoryId("MEDICATION"),
                Title = "مصرف داروهای صبح",
                Instructions = "متورمین را همراه صبحانه میل کنید.",
                AssignedToUserId = nurse?.Id,
                AssignedRole = Roles.Nurse,
                TaskStartDate = startDate,
                ScheduledTime = new TimeSpan(8, 0, 0),
                WindowMinutes = 60,
                RecurrenceType = CareTaskRecurrenceType.Daily,
                RecurrenceInterval = 1,
                Priority = CareTaskPriority.High,
                RequiresSupervisorApproval = false,
                IsMedicationTask = true,
                MedicationItemId = planMedication.Id,
                IsVisibleToPatient = true,
                OrderIndex = 1,
                IsActive = true,
                CreatedById = adminUser?.Id,
                CreatedAtUtc = nowUtc
            },
            new CareTask
            {
                CarePlanId = activePlan.Id,
                CategoryId = CategoryId("BLOOD_SUGAR"),
                Title = "کنترل قند خون ناشتا",
                Instructions = "قند خون را اندازه بگیرید و نتیجه را ثبت کنید.",
                AssignedToUserId = nurse?.Id,
                AssignedRole = Roles.Nurse,
                TaskStartDate = startDate,
                ScheduledTime = new TimeSpan(7, 30, 0),
                WindowMinutes = 45,
                RecurrenceType = CareTaskRecurrenceType.Daily,
                RecurrenceInterval = 1,
                Priority = CareTaskPriority.High,
                OutputType = CareTaskOutputType.Number,
                IsVisibleToPatient = true,
                OrderIndex = 2,
                IsActive = true,
                CreatedById = adminUser?.Id,
                CreatedAtUtc = nowUtc
            },
            new CareTask
            {
                CarePlanId = activePlan.Id,
                CategoryId = CategoryId("VITAL_SIGNS"),
                Title = "پایش علائم حیاتی",
                Instructions = "فشار خون، نبض و دمای بدن را اندازه‌گیری و ثبت کنید.",
                AssignedToUserId = nurse?.Id,
                AssignedRole = Roles.Nurse,
                TaskStartDate = startDate,
                ScheduledTime = new TimeSpan(9, 0, 0),
                WindowMinutes = 60,
                RecurrenceType = CareTaskRecurrenceType.Daily,
                RecurrenceInterval = 1,
                Priority = CareTaskPriority.Normal,
                OutputType = CareTaskOutputType.Number,
                VitalMetric = CareVitalMetric.BloodPressure,
                IsVisibleToPatient = true,
                OrderIndex = 3,
                IsActive = true,
                CreatedById = adminUser?.Id,
                CreatedAtUtc = nowUtc
            },
            new CareTask
            {
                CarePlanId = activePlan.Id,
                CategoryId = CategoryId("NUTRITION"),
                Title = "کنترل رژیم غذایی و وعدهٔ ناهار",
                Instructions = "رژیم کم‌نمک و کم‌قند؛ همراهی در مصرف وعدهٔ ناهار.",
                AssignedToUserId = nurse?.Id,
                AssignedRole = Roles.Nurse,
                TaskStartDate = startDate,
                ScheduledTime = new TimeSpan(12, 30, 0),
                WindowMinutes = 60,
                RecurrenceType = CareTaskRecurrenceType.Daily,
                RecurrenceInterval = 1,
                Priority = CareTaskPriority.Normal,
                IsVisibleToPatient = true,
                OrderIndex = 4,
                IsActive = true,
                CreatedById = adminUser?.Id,
                CreatedAtUtc = nowUtc
            },
            new CareTask
            {
                CarePlanId = activePlan.Id,
                CategoryId = CategoryId("MOBILITY_FALL"),
                Title = "تمرین تحرک و پیشگیری از سقوط",
                Instructions = "تمرینات تعادلی سبک با کمک پرستار و بررسی ایمنی محیط.",
                AssignedToUserId = nurse?.Id,
                AssignedRole = Roles.Nurse,
                TaskStartDate = startDate,
                ScheduledTime = new TimeSpan(17, 0, 0),
                WindowMinutes = 60,
                RecurrenceType = CareTaskRecurrenceType.Daily,
                RecurrenceInterval = 1,
                Priority = CareTaskPriority.Low,
                IsVisibleToPatient = true,
                OrderIndex = 5,
                IsActive = true,
                CreatedById = adminUser?.Id,
                CreatedAtUtc = nowUtc
            }
        };
        context.CareTasks.AddRange(tasks);
        await context.SaveChangesAsync();

        // ۸) نمونه‌های اجرای امروز (دو مورد انجام‌شده تا نوار پیشرفت پورتال پر شود)
        var occurrences = new List<CareTaskOccurrence>();
        for (var i = 0; i < tasks.Count; i++)
        {
            var task = tasks[i];
            var scheduled = DateTime.SpecifyKind(todayUtc.Add(task.ScheduledTime), DateTimeKind.Utc);
            var isDone = i >= 1 && i <= 2; // قند خون و علائم حیاتی انجام‌شده‌اند
            occurrences.Add(new CareTaskOccurrence
            {
                CareTaskId = task.Id,
                ScheduledForUtc = scheduled,
                WindowStartUtc = scheduled,
                WindowEndUtc = scheduled.AddMinutes(task.WindowMinutes ?? 60),
                Status = isDone ? CareTaskStatus.Completed : CareTaskStatus.Pending,
                AssignedToUserId = task.AssignedToUserId,
                CompletedAtUtc = isDone ? scheduled.AddMinutes(10) : null,
                CompletedByUserId = isDone ? nurse?.Id : null,
                ApprovalStatus = CareApprovalStatus.NotRequired,
                CreatedAtUtc = nowUtc
            });
        }
        context.CareTaskOccurrences.AddRange(occurrences);

        // ۹) برنامهٔ پیش‌نویس ثبت‌شده توسط پرستار (سجاد رحمانی)
        var nurseDraftPlan = new CarePlan
        {
            CareRecipientId = patient.Id,
            Title = "برنامه پیش‌نویس پرستار — حیدری",
            Description = "پیش‌نویس تنظیم‌شده توسط پرستار مسئول برای بازبینی و انتشار.",
            StartDate = startDate,
            Status = CarePlanStatus.Draft,
            Version = 1,
            PrimaryCaregiverId = nurse?.Id,
            CreatedById = nurse?.Id,
            CreatedAtUtc = nowUtc
        };
        context.CarePlans.Add(nurseDraftPlan);
        await context.SaveChangesAsync();

        context.CareGoals.Add(new CareGoal
        {
            CarePlanId = nurseDraftPlan.Id,
            Title = "بهبود تحرک روزانه",
            Description = "افزایش مدت پیاده‌روی روزانه با نظارت پرستار.",
            Type = CareGoalType.ShortTerm,
            MetricName = "مدت پیاده‌روی",
            MetricUnit = "دقیقه در روز",
            BaselineValue = "5",
            TargetValue = "20",
            Status = CareGoalStatus.NotStarted,
            OrderIndex = 1
        });

        context.CareTasks.Add(new CareTask
        {
            CarePlanId = nurseDraftPlan.Id,
            CategoryId = CategoryId("PERSONAL_HYGIENE"),
            Title = "کمک در بهداشت فردی صبحگاهی",
            Instructions = "کمک به استحمام و تعویض لباس با رعایت ایمنی.",
            AssignedToUserId = nurse?.Id,
            AssignedRole = Roles.Nurse,
            TaskStartDate = startDate,
            ScheduledTime = new TimeSpan(10, 0, 0),
            WindowMinutes = 60,
            RecurrenceType = CareTaskRecurrenceType.Daily,
            RecurrenceInterval = 1,
            Priority = CareTaskPriority.Normal,
            IsVisibleToPatient = true,
            OrderIndex = 1,
            IsActive = true,
            CreatedById = nurse?.Id,
            CreatedAtUtc = nowUtc
        });

        await context.SaveChangesAsync();
    }

    private static JsonSerializerOptions CreateContentJsonOptions() => new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    /// <summary>
    /// داده‌های پایهٔ ماژول مدیریت رسانه: درخت دسته‌بندی و قوانین آپلود.
    /// Idempotent است و در صورت وجود، دوباره ساخته نمی‌شود. سقف حجم همهٔ قوانین حداکثر ۸۰۰KB است.
    /// </summary>
    private static async Task SeedMediaAsync(ApplicationDbContext context)
    {
        // ---- دسته‌بندی‌های پایه (درختی، IsSystem=true) ----
        if (!context.MediaCategories.Any())
        {
            var generalId = Guid.Parse("11111111-0000-0000-0000-000000000001");
            var articlesId = Guid.Parse("11111111-0000-0000-0000-000000000002");
            var landingId = Guid.Parse("11111111-0000-0000-0000-000000000003");
            var profilesId = Guid.Parse("11111111-0000-0000-0000-000000000004");
            var servicesId = Guid.Parse("11111111-0000-0000-0000-000000000005");
            var documentsId = Guid.Parse("11111111-0000-0000-0000-000000000006");
            var careId = Guid.Parse("11111111-0000-0000-0000-000000000007");

            var categories = new List<MediaCategory>
            {
                new() { Id = generalId, Name = "عمومی", Slug = "general", SortOrder = 1, IsSystem = true, DefaultAccessLevel = MediaAccessLevel.Public, Icon = "folder", Description = "تصاویر و فایل‌های عمومی سایت." },
                new() { Id = articlesId, Name = "مقالات و محتوا", Slug = "articles", SortOrder = 2, IsSystem = true, DefaultAccessLevel = MediaAccessLevel.Public, Icon = "file-text", Description = "تصاویر شاخص، محتوای درون‌متنی و گالری مقالات." },
                new() { Id = landingId, Name = "لندینگ", Slug = "landing", SortOrder = 3, IsSystem = true, DefaultAccessLevel = MediaAccessLevel.Public, Icon = "layout", Description = "تصاویر Hero، بنر و بخش‌های صفحات لندینگ." },
                new() { Id = profilesId, Name = "پروفایل‌ها", Slug = "profiles", SortOrder = 4, IsSystem = true, DefaultAccessLevel = MediaAccessLevel.Public, Icon = "user", Description = "تصاویر پروفایل کاربران و نویسندگان." },
                new() { Id = servicesId, Name = "خدمات", Slug = "services", SortOrder = 5, IsSystem = true, DefaultAccessLevel = MediaAccessLevel.Public, Icon = "grid", Description = "تصاویر کارت و صفحات خدمات." },
                new() { Id = documentsId, Name = "مدارک", Slug = "documents", SortOrder = 6, IsSystem = true, DefaultAccessLevel = MediaAccessLevel.Private, Icon = "shield", Description = "مدارک و اسناد خصوصی (نیازمند دسترسی)." },
                new() { Id = careId, Name = "مراقبت و پرونده پزشکی", Slug = "care", SortOrder = 7, IsSystem = true, DefaultAccessLevel = MediaAccessLevel.Private, Icon = "clipboard", Description = "گزارش مراقبت، تصاویر زخم و پرونده پزشکی." }
            };

            context.MediaCategories.AddRange(categories);
            await context.SaveChangesAsync();
        }

        // ---- قوانین آپلود پیش‌فرض (سقف سراسری ۸۰۰KB) ----
        if (!context.MediaUploadPolicies.Any())
        {
            var cap = MediaUploadLimits.MaxSizeBytes;
            var imageExtensions = "jpg,jpeg,png,webp";
            var imageMimeTypes = "image/jpeg,image/png,image/webp";
            var docExtensions = "pdf,jpg,jpeg,png";
            var docMimeTypes = "application/pdf,image/jpeg,image/png";

            var contentRoles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager}";
            var careRoles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor},{Roles.Nurse},{Roles.AssistantNurse},{Roles.ElderlyCareAssistant},{Roles.Physiotherapist}";

            var policies = new List<MediaUploadPolicy>
            {
                new() { Code = "profile", Name = "پروفایل کاربران", Scope = "profiles", AllowedRoles = contentRoles, AllowedExtensions = imageExtensions, AllowedMimeTypes = imageMimeTypes, MaxSizeBytes = cap, MaxFilesPerRequest = 1, AllowMultiple = false, RequireApproval = false, DefaultAccessLevel = MediaAccessLevel.Public, StorageTarget = "uploads/profiles", RetentionPolicy = MediaRetentionPolicy.Permanent, IsActive = true },
                new() { Code = "article-image", Name = "تصاویر مقالات", Scope = "articles", AllowedRoles = contentRoles, AllowedExtensions = imageExtensions, AllowedMimeTypes = imageMimeTypes, MaxSizeBytes = cap, MaxFilesPerRequest = 1, AllowMultiple = true, RequireApproval = false, DefaultAccessLevel = MediaAccessLevel.Public, StorageTarget = "uploads/content/featured", RetentionPolicy = MediaRetentionPolicy.Permanent, IsActive = true },
                new() { Code = "landing-hero", Name = "تصاویر لندینگ", Scope = "landing", AllowedRoles = contentRoles, AllowedExtensions = imageExtensions, AllowedMimeTypes = imageMimeTypes, MaxSizeBytes = cap, MaxFilesPerRequest = 1, AllowMultiple = false, RequireApproval = false, DefaultAccessLevel = MediaAccessLevel.Public, StorageTarget = "uploads/content/featured", RetentionPolicy = MediaRetentionPolicy.Permanent, IsActive = true },
                new() { Code = "service-image", Name = "تصاویر خدمات", Scope = "services", AllowedRoles = careRoles, AllowedExtensions = imageExtensions, AllowedMimeTypes = imageMimeTypes, MaxSizeBytes = cap, MaxFilesPerRequest = 1, AllowMultiple = false, RequireApproval = false, DefaultAccessLevel = MediaAccessLevel.Public, StorageTarget = "uploads/services", RetentionPolicy = MediaRetentionPolicy.Permanent, IsActive = true },
                new() { Code = "banner", Name = "بنر سایت", Scope = "banners", AllowedRoles = contentRoles, AllowedExtensions = imageExtensions, AllowedMimeTypes = imageMimeTypes, MaxSizeBytes = cap, MaxFilesPerRequest = 1, AllowMultiple = false, RequireApproval = false, DefaultAccessLevel = MediaAccessLevel.Public, StorageTarget = "uploads/media/banners", RetentionPolicy = MediaRetentionPolicy.Permanent, IsActive = true },
                new() { Code = "nurse-document", Name = "مدارک پرستاران", Scope = "documents", AllowedRoles = careRoles, AllowedExtensions = docExtensions, AllowedMimeTypes = docMimeTypes, MaxSizeBytes = cap, MaxFilesPerRequest = 1, AllowMultiple = true, RequireApproval = true, DefaultAccessLevel = MediaAccessLevel.Private, StorageTarget = "App_Data/patient-documents/caregiver-profiles", RetentionPolicy = MediaRetentionPolicy.Permanent, IsActive = true },
                new() { Code = "care-report", Name = "گزارش مراقبت", Scope = "care", AllowedRoles = careRoles, AllowedExtensions = imageExtensions, AllowedMimeTypes = imageMimeTypes, MaxSizeBytes = cap, MaxFilesPerRequest = 1, AllowMultiple = true, RequireApproval = true, DefaultAccessLevel = MediaAccessLevel.Private, StorageTarget = "App_Data/patient-documents/care-reports", RetentionPolicy = MediaRetentionPolicy.Permanent, IsActive = true }
            };

            context.MediaUploadPolicies.AddRange(policies);
            await context.SaveChangesAsync();
        }

        // ---- سیاست‌های دسترسی پیش‌فرض نقش‌محور ----
        if (!context.MediaAccessPolicies.Any())
        {
            var accessPolicies = new List<MediaAccessPolicy>
            {
                new() { RoleName = Roles.SuperAdmin, CanView = true, CanUpload = true, CanEdit = true, CanDelete = true, CanApprove = true, CanManagePolicies = true, CanManageCategories = true, CanViewLogs = true, CanViewStorage = true, Scope = MediaAccessScope.All, IsActive = true },
                new() { RoleName = Roles.Admin, CanView = true, CanUpload = true, CanEdit = true, CanDelete = true, CanApprove = true, CanManagePolicies = true, CanManageCategories = true, CanViewLogs = true, CanViewStorage = true, Scope = MediaAccessScope.All, IsActive = true },
                new() { RoleName = Roles.Manager, CanView = true, CanUpload = true, CanEdit = true, CanDelete = false, CanApprove = true, CanManagePolicies = false, CanManageCategories = true, CanViewLogs = true, CanViewStorage = true, Scope = MediaAccessScope.ContentOnly, IsActive = true },
                new() { RoleName = Roles.Supervisor, CanView = true, CanUpload = true, CanEdit = true, CanDelete = false, CanApprove = true, CanManagePolicies = false, CanManageCategories = false, CanViewLogs = false, CanViewStorage = false, Scope = MediaAccessScope.AssignedCases, IsActive = true },
                new() { RoleName = Roles.Nurse, CanView = true, CanUpload = true, CanEdit = false, CanDelete = false, CanApprove = false, CanManagePolicies = false, CanManageCategories = false, CanViewLogs = false, CanViewStorage = false, Scope = MediaAccessScope.AssignedCases, IsActive = true },
                new() { RoleName = Roles.AssistantNurse, CanView = true, CanUpload = true, CanEdit = false, CanDelete = false, CanApprove = false, CanManagePolicies = false, CanManageCategories = false, CanViewLogs = false, CanViewStorage = false, Scope = MediaAccessScope.AssignedCases, IsActive = true },
                new() { RoleName = Roles.ElderlyCareAssistant, CanView = true, CanUpload = true, CanEdit = false, CanDelete = false, CanApprove = false, CanManagePolicies = false, CanManageCategories = false, CanViewLogs = false, CanViewStorage = false, Scope = MediaAccessScope.AssignedCases, IsActive = true },
                new() { RoleName = Roles.Physiotherapist, CanView = true, CanUpload = true, CanEdit = false, CanDelete = false, CanApprove = false, CanManagePolicies = false, CanManageCategories = false, CanViewLogs = false, CanViewStorage = false, Scope = MediaAccessScope.AssignedCases, IsActive = true },
                new() { RoleName = Roles.Patient, CanView = true, CanUpload = true, CanEdit = false, CanDelete = false, CanApprove = false, CanManagePolicies = false, CanManageCategories = false, CanViewLogs = false, CanViewStorage = false, Scope = MediaAccessScope.Own, IsActive = true },
                new() { RoleName = Roles.Elderly, CanView = true, CanUpload = true, CanEdit = false, CanDelete = false, CanApprove = false, CanManagePolicies = false, CanManageCategories = false, CanViewLogs = false, CanViewStorage = false, Scope = MediaAccessScope.Own, IsActive = true },
                new() { RoleName = Roles.PatientFamily, CanView = true, CanUpload = true, CanEdit = false, CanDelete = false, CanApprove = false, CanManagePolicies = false, CanManageCategories = false, CanViewLogs = false, CanViewStorage = false, Scope = MediaAccessScope.Own, IsActive = true }
            };

            context.MediaAccessPolicies.AddRange(accessPolicies);
            await context.SaveChangesAsync();
        }
    }

    /// <summary>
    /// داده پایهٔ دسته‌بندی ماژول نیازمندی‌ها: پنج دسته اصلی و زیردسته‌های تخصصی هرکدام.
    /// Idempotent است و در صورت وجود داده، دوباره ساخته نمی‌شود.
    /// </summary>
    private static async Task SeedAdCategoriesAsync(ApplicationDbContext context)
    {
        if (context.AdCategories.Any())
        {
            return;
        }

        var created = new List<AdCategory>();
        var primaryOrder = 0;

        void AddPrimary(
            string title,
            string slug,
            AdType type,
            string iconName,
            string description,
            IReadOnlyList<(string Title, string Slug)> children)
        {
            var parent = new AdCategory
            {
                Title = title,
                Slug = slug,
                AdType = type,
                IconName = iconName,
                Description = description,
                IsPrimary = true,
                IsActive = true,
                DisplayOrder = primaryOrder++,
                CreatedAt = DateTime.UtcNow
            };
            created.Add(parent);

            var childOrder = 0;
            foreach (var (childTitle, childSlug) in children)
            {
                created.Add(new AdCategory
                {
                    Title = childTitle,
                    Slug = childSlug,
                    AdType = type,
                    Parent = parent,
                    IsPrimary = false,
                    IsActive = true,
                    DisplayOrder = childOrder++,
                    CreatedAt = DateTime.UtcNow
                });
            }
        }

        AddPrimary(
            "استخدام و فرصت‌های شغلی",
            "employment",
            AdType.Employment,
            "briefcase-medical",
            "فرصت‌های شغلی حوزه سلامت، پرستاری و مراقبت از سالمند.",
            new (string, string)[]
            {
                ("استخدام پرستار", "nurse-recruitment"),
                ("استخدام پرستار سالمند", "elderly-nurse-recruitment"),
                ("استخدام مراقب سالمند", "elderly-caregiver-recruitment"),
                ("استخدام کمک‌پرستار", "assistant-nurse-recruitment"),
                ("استخدام بهیار", "nurse-aide-recruitment"),
                ("استخدام پرستار ICU و CCU", "icu-ccu-nurse-recruitment"),
                ("استخدام پرستار کودک", "pediatric-nurse-recruitment"),
                ("استخدام همراه بیمار", "patient-companion-recruitment"),
                ("استخدام پزشک", "physician-recruitment"),
                ("استخدام ماما", "midwife-recruitment"),
                ("استخدام فیزیوتراپیست", "physiotherapist-recruitment"),
                ("استخدام کارشناس آزمایشگاه", "lab-specialist-recruitment"),
                ("استخدام تکنسین اتاق عمل", "operating-room-technician-recruitment"),
                ("استخدام نیروی درمانی بیمارستان و کلینیک", "hospital-clinic-staff-recruitment"),
                ("استخدام مسئول فنی مراکز درمانی", "medical-center-technical-officer-recruitment")
            });

        AddPrimary(
            "مراقبت و درخواست نیروی درمانی",
            "care",
            AdType.Care,
            "hand-holding-heart",
            "درخواست پرستار، مراقب و همراه برای سالمندان و بیماران.",
            new (string, string)[]
            {
                ("درخواست پرستار در منزل", "home-nurse-request"),
                ("درخواست مراقب سالمند", "elderly-caregiver-request"),
                ("درخواست مراقب بیمار", "patient-caregiver-request"),
                ("درخواست همدم سالمند", "elderly-companion-request"),
                ("درخواست پرستار شبانه", "night-nurse-request"),
                ("درخواست پرستار شبانه‌روزی", "round-the-clock-nurse-request"),
                ("درخواست پرستار شیفتی", "shift-nurse-request"),
                ("درخواست مراقبت بعد از ترخیص", "post-discharge-care-request"),
                ("درخواست همراه بیمار", "patient-companion-request"),
                ("درخواست فیزیوتراپی در منزل", "home-physiotherapy-request"),
                ("درخواست خدمات مراقبتی تخصصی", "specialized-care-request")
            });

        AddPrimary(
            "خدمات پزشکی و پرستاری",
            "medical",
            AdType.MedicalService,
            "stethoscope",
            "خدمات درمانی، پرستاری و توانبخشی در منزل و مراکز درمانی.",
            new (string, string)[]
            {
                ("تزریقات در منزل", "home-injection"),
                ("سرم‌تراپی", "iv-therapy"),
                ("پانسمان و مراقبت زخم", "wound-care"),
                ("سونداژ", "catheterization"),
                ("خدمات آزمایشگاهی", "lab-services"),
                ("فیزیوتراپی", "physiotherapy"),
                ("ویزیت پزشک", "doctor-visit"),
                ("مراقبت بیماران خاص", "special-patients-care"),
                ("خدمات توانبخشی", "rehabilitation"),
                ("مراقبت تسکینی", "palliative-care"),
                ("خدمات پزشکی در منزل", "home-medical-services")
            });

        AddPrimary(
            "تجهیزات و ملزومات پزشکی",
            "equipment",
            AdType.Equipment,
            "wheelchair",
            "فروش، خرید و اجاره تجهیزات و ملزومات پزشکی و مراقبتی.",
            new (string, string)[]
            {
                ("فروش تجهیزات پزشکی", "medical-equipment-sale"),
                ("خرید تجهیزات پزشکی", "medical-equipment-purchase"),
                ("اجاره تخت بیمارستانی", "hospital-bed-rental"),
                ("اجاره اکسیژن‌ساز", "oxygen-concentrator-rental"),
                ("اجاره ویلچر", "wheelchair-rental"),
                ("اجاره تشک مواج", "anti-bedsore-mattress-rental"),
                ("تجهیزات توانبخشی", "rehabilitation-equipment"),
                ("تجهیزات مراقبت در منزل", "home-care-equipment"),
                ("ملزومات مصرفی پزشکی", "medical-consumables")
            });

        AddPrimary(
            "همکاری و مشارکت",
            "cooperation",
            AdType.Cooperation,
            "handshake",
            "فرصت‌های همکاری، نمایندگی و معرفی مراکز و کسب‌وکارهای حوزه سلامت.",
            new (string, string)[]
            {
                ("همکاری با مراکز پرستاری", "nursing-center-cooperation"),
                ("همکاری با کلینیک‌ها", "clinic-cooperation"),
                ("همکاری با بیمارستان‌ها", "hospital-cooperation"),
                ("همکاری با پزشکان", "physician-cooperation"),
                ("همکاری با پرستاران", "nurse-cooperation"),
                ("همکاری با شرکت‌های تجهیزات پزشکی", "medical-equipment-company-cooperation"),
                ("درخواست نمایندگی", "agency-request"),
                ("مشارکت تجاری در حوزه سلامت", "health-business-partnership"),
                ("معرفی مرکز پرستاری", "nursing-center-introduction"),
                ("معرفی مرکز مراقبت سالمندان", "elderly-care-center-introduction"),
                ("معرفی کلینیک", "clinic-introduction"),
                ("معرفی مرکز فیزیوتراپی", "physiotherapy-center-introduction"),
                ("معرفی مرکز توانبخشی", "rehabilitation-center-introduction")
            });

        context.AdCategories.AddRange(created);
        await context.SaveChangesAsync();
    }

    private sealed record AdCategorySeedSection(string Heading, string Body);

    private sealed record AdCategorySeedFaq(string Question, string Answer);

    private sealed record AdCategorySeedContent(
        string MetaTitle,
        string MetaDescription,
        string H1,
        string PrimaryKeyword,
        string Intro,
        AdCategorySeedSection[] Sections,
        string? Outro,
        AdCategorySeedFaq[] Faqs);

    /// <summary>
    /// محتوای سئو، متن اختصاصی و سؤالات متداول برای همهٔ دسته‌ها و زیردسته‌های آگهی.
    /// Idempotent است و فقط فیلدهای خالی را پر می‌کند؛ بنابراین ویرایش‌های دستی مدیر بازنویسی نمی‌شود.
    /// </summary>
    private static async Task SeedAdCategoryContentAsync(ApplicationDbContext context)
    {
        var categories = await context.AdCategories.ToListAsync();
        if (categories.Count == 0)
        {
            return;
        }

        var content = BuildAdCategoryContentMap();

        // فقط زمانی محتوا ساخته می‌شود که هنوز محتوای اختصاصی برای دسته‌ها ثبت نشده باشد.
        if (categories.Any(c => string.IsNullOrWhiteSpace(c.ContentHtml)))
        {
            var changed = false;
            foreach (var category in categories)
            {
                if (string.IsNullOrWhiteSpace(category.Slug)) continue;
                if (!content.TryGetValue(category.Slug, out var item)) continue;
                if (!string.IsNullOrWhiteSpace(category.ContentHtml)) continue;

                category.MetaTitle = string.IsNullOrWhiteSpace(category.MetaTitle) ? item.MetaTitle : category.MetaTitle;
                category.MetaDescription = string.IsNullOrWhiteSpace(category.MetaDescription) ? item.MetaDescription : category.MetaDescription;
                category.H1 = string.IsNullOrWhiteSpace(category.H1) ? item.H1 : category.H1;
                category.PrimaryKeyword = string.IsNullOrWhiteSpace(category.PrimaryKeyword) ? item.PrimaryKeyword : category.PrimaryKeyword;
                category.IntroHtml = BuildIntroHtml(item.Intro);
                category.ContentHtml = BuildContentHtml(item.Sections);
                category.OutroHtml = string.IsNullOrWhiteSpace(item.Outro) ? null : BuildIntroHtml(item.Outro!);

                category.IsPublished = true;
                category.IsIndexable = true;
                category.ShowInSitemap = true;
                category.PublishedAt ??= DateTime.UtcNow;
                category.UpdatedAt = DateTime.UtcNow;
                changed = true;
            }

            if (changed)
            {
                await context.SaveChangesAsync();
            }
        }

        // سؤالات متداول اختصاصی هر دسته (فقط اگر هیچ سؤالی برای دسته‌های آگهی ثبت نشده باشد).
        if (!await context.FAQs.AnyAsync(f => f.EntityType == FAQEntityType.AdCategory))
        {
            var faqs = new List<FAQ>();
            foreach (var category in categories)
            {
                if (string.IsNullOrWhiteSpace(category.Slug)) continue;
                if (!content.TryGetValue(category.Slug, out var item)) continue;

                var order = 0;
                foreach (var faq in item.Faqs)
                {
                    faqs.Add(new FAQ
                    {
                        EntityType = FAQEntityType.AdCategory,
                        EntityId = category.Id,
                        Question = faq.Question,
                        Answer = faq.Answer,
                        DisplayOrder = order++,
                        IsActive = true,
                        CreatedAt = DateTime.UtcNow
                    });
                }
            }

            if (faqs.Count > 0)
            {
                context.FAQs.AddRange(faqs);
                await context.SaveChangesAsync();
            }
        }
    }

    private static string BuildIntroHtml(string paragraph) => $"<p>{paragraph}</p>";

    private static string BuildContentHtml(IReadOnlyList<AdCategorySeedSection> sections)
    {
        var sb = new System.Text.StringBuilder();
        foreach (var section in sections)
        {
            sb.Append("<h2>").Append(section.Heading).Append("</h2>");
            sb.Append("<p>").Append(section.Body).Append("</p>");
        }

        return sb.ToString();
    }

    private static Dictionary<string, AdCategorySeedContent> BuildAdCategoryContentMap()
    {
        var map = new Dictionary<string, AdCategorySeedContent>(StringComparer.Ordinal);

        void Add(string slug, AdCategorySeedContent item) => map[slug] = item;

        static AdCategorySeedSection H(string heading, string body) => new(heading, body);
        static AdCategorySeedFaq Q(string question, string answer) => new(question, answer);

        // ===== دستهٔ اصلی: استخدام و فرصت‌های شغلی =====
        Add("employment", new AdCategorySeedContent(
            "استخدام پرستار، مراقب سالمند و نیروی درمانی | سالمندیار",
            "آگهی‌های استخدام حوزه سلامت و سالمندی: پرستار، مراقب سالمند، بهیار، کمک‌پرستار و نیروهای درمانی. ثبت رایگان آگهی استخدام و مشاهده فرصت‌های شغلی در سالمندیار.",
            "استخدام در حوزه سلامت و مراقبت از سالمندان",
            "استخدام پرستار و مراقب سالمند",
            "سالمندیار جایی است که مراکز درمانی، کلینیک‌ها، منازل و خانواده‌ها فرصت‌های شغلی خود در حوزه سلامت و سالمندی را منتشر می‌کنند و نیروهای متخصص مانند پرستار، مراقب، بهیار و همراه بیمار می‌توانند مناسب‌ترین فرصت را پیدا کنند.",
            new[]
            {
                H("چه فرصت‌های شغلی‌ای در این دسته منتشر می‌شود؟", "از استخدام پرستار بیمارستانی و خانگی تا مراقب سالمند، بهیار، کمک‌پرستار، همراه بیمار، پزشک، ماما، فیزیوتراپیست و تکنسین‌های درمانی؛ همهٔ نقش‌های تخصصی و نیمه‌تخصصی حوزه سلامت در این دسته پوشش داده می‌شود."),
                H("چطور یک آگهی استخدام مؤثر ثبت کنیم؟", "عنوان شغلی، نوع همکاری (تمام‌وقت، پاره‌وقت یا شیفتی)، بازهٔ حقوق، جنسیت و سابقهٔ موردنیاز و شرایط محل کار را دقیق بنویسید. آگهی‌های شفاف سریع‌تر به نیروی مناسب می‌رسند و درخواست‌های نامرتبط کمتری دریافت می‌کنند."),
                H("برای کارفرمایان و مراکز درمانی", "بیمارستان‌ها، کلینیک‌ها، مراکز پرستاری و مجموعه‌های مراقبت در منزل می‌توانند آگهی استخدام خود را رایگان ثبت کنند و درخواست‌های واجد شرایط را مستقیم در پنل سازمانی مدیریت کنند.")
            },
            "اگر نیروی درمانی هستید، رزومهٔ خود را کامل کنید و آگهی‌های متناسب با تخصص و شهر خود را دنبال کنید؛ در صورت کارفرما بودن، آگهی استخدام را همین حالا ثبت کنید.",
            new[]
            {
                Q("ثبت آگهی استخدام در سالمندیار رایگان است؟", "بله، ثبت آگهی استخدام پایه رایگان است و پس از تأیید، برای مدت مشخصی منتشر می‌ماند."),
                Q("آیا می‌توانم فقط برای یک شهر خاص آگهی ثبت کنم؟", "بله، در فرم ثبت آگهی می‌توانید استان و شهر موردنظر را انتخاب کنید تا آگهی به نیروهای همان منطقه نمایش داده شود."),
                Q("چطور از اصالت آگهی‌های استخدام مطمئن شوم؟", "آگهی‌ها پس از بررسی توسط تیم سالمندیار منتشر می‌شوند؛ بااین‌حال پیش از هر همکاری، شرایط، محل کار و مرجع کارفرما را مستقیم بررسی کنید."),
                Q("مدت اعتبار آگهی استخدام چقدر است؟", "مدت اعتبار در هنگام ثبت مشخص می‌شود و در صورت نیاز می‌توانید آگهی را تمدید یا به‌روزرسانی کنید."),
                Q("آیا امکان همکاری دورکاری یا شیفتی هم وجود دارد؟", "بله، کارفرما می‌تواند نوع همکاری را تمام‌وقت، پاره‌وقت، شیفتی یا پروژه‌ای تعیین کند.")
            }));

        Add("nurse-recruitment", new AdCategorySeedContent(
            "استخدام پرستار (بیمارستانی و خانگی) | سالمندیار",
            "آگهی‌های استخدام پرستار برای بیمارستان، کلینیک و مراقبت در منزل. ثبت رایگان آگهی استخدام پرستار و ارسال رزومه در سالمندیار.",
            "استخدام پرستار برای مراکز درمانی و منازل",
            "استخدام پرستار",
            "در این دسته، کارفرمایان به دنبال پرستاران دارای پروانه برای بیمارستان، کلینیک، مرکز مراقبت و ویزیت در منزل هستند و پرستاران می‌توانند بر اساس شهر، نوع شیفت و بازهٔ حقوق، فرصت مناسب خود را انتخاب کنند.",
            new[]
            {
                H("نیازمندی‌های معمول استخدام پرستار", "مدرک کارشناسی پرستاری، پروانهٔ فعال، سابقهٔ بالینی مرتبط و آمادگی برای کار در شیفت‌های چرخشی از مهم‌ترین شرایطی است که کارفرمایان در آگهی‌ها ذکر می‌کنند."),
                H("تفاوت پرستار بیمارستانی و پرستار خانگی", "پرستار بیمارستانی در قالب تیم درمان و شیفت‌های سازمانی فعالیت می‌کند، در حالی که پرستار خانگی اغلب به‌صورت شیفتی یا شبانه‌روزی مراقبت از یک سالمند یا بیمار را بر عهده دارد.")
            },
            null,
            new[]
            {
                Q("برای استخدام پرستار با سابقهٔ کم هم می‌توانم اقدام کنم؟", "بله، بخشی از آگهی‌ها نیروی تازه‌کار می‌پذیرند؛ کافی است در رزومه بر مهارت‌های بالینی و دوره‌های طی‌شده تأکید کنید."),
                Q("آیا آگهی‌های پرستار خانگی هم ثبت می‌شود؟", "بله، آگهی‌های پرستار خانگی و شبانه‌روزی نیز در همین دسته منتشر می‌شود."),
                Q("پروانهٔ پرستاری اجباری است؟", "بسته به کارفرما متفاوت است؛ بسیاری از مراکز پروانهٔ فعال را الزامی می‌دانند و برخی در آگهی ذکر می‌کنند.")
            }));

        Add("elderly-nurse-recruitment", new AdCategorySeedContent(
            "استخدام پرستار سالمند | سالمندیار",
            "آگهی‌های استخدام پرستار سالمند برای مراقبت در منزل و مراکز مراقبتی. ثبت رایگان آگهی و ارسال رزومه پرستار سالمند در سالمندیار.",
            "استخدام پرستار سالمند",
            "استخدام پرستار سالمند",
            "پرستار سالمند مسئول کنترل دارو، پایش علائم حیاتی، مراقبت از زخم‌های فشاری و حمایت روزمره از سالمندان است؛ این دسته مخصوص کارفرمایانی است که به پرستار متخصص سالمندی نیاز دارند.",
            new[]
            {
                H("مهارت‌های کلیدی پرستار سالمند", "آشنایی با بیماری‌های شایع سالمندی، جابه‌جایی ایمن سالمند، مراقبت از زخم فشاری، کنترل و تنظیم داروها و واکنش مناسب در شرایط اضطراری از توانایی‌های مهم این نقش است."),
                H("شیفت‌های رایج", "استخدام پرستار سالمند در قالب‌های شبانه‌روزی، شبانه و شیفتی رایج است و کارفرما در آگهی نوع شیفت را مشخص می‌کند.")
            },
            null,
            new[]
            {
                Q("پرستار سالمند چه سابقه‌ای نیاز دارد؟", "حداقل یک تا دو سال تجربهٔ مراقبت از سالمند معمولاً از شرایط اصلی است، اما برخی خانواده‌ها نیروی آموزش‌دیدهٔ تازه‌کار را هم می‌پذیرند."),
                Q("آیا امکان کار شبانه‌روزی با اسکان هم وجود دارد؟", "بله، بسیاری از آگهی‌ها شامل اقامت در محل کار هستند و در توضیحات آگهی ذکر می‌شود."),
                Q("بازهٔ حقوقی چگونه تعیین می‌شود؟", "بازهٔ حقوق بستگی به نوع شیفت، سابقه و شهر دارد و کارفرما آن را در آگهی اعلام می‌کند.")
            }));

        Add("elderly-caregiver-recruitment", new AdCategorySeedContent(
            "استخدام مراقب سالمند | سالمندیار",
            "آگهی‌های استخدام مراقب سالمند برای منزل و مراکز مراقبتی. ثبت رایگان آگهی استخدام و یافتن شغل مراقب سالمند در سالمندیار.",
            "استخدام مراقب سالمند",
            "استخدام مراقب سالمند",
            "مراقب سالمند در کنار پرستار، نقش حمایت روزمره مانند همراهی، تغذیه، بهداشت شخصی و مراقبت از سالمندان کم‌تحرک را ایفا می‌کند و این دسته ویژهٔ کارفرمایانی است که به مراقب قابل‌اعتماد نیاز دارند.",
            new[]
            {
                H("وظایف مراقب سالمند", "کمک در بهداشت شخصی، آماده‌سازی غذا، همراهی در جابه‌جایی و پیاده‌روی، یادآوری داروها و ایجاد فضایی امن و دلگرم‌کننده از وظایف اصلی این نقش است."),
                H("برای کارفرمایان", "در انتخاب مراقب، سابقهٔ کار با سالمند، صبر و اخلاق حرفه‌ای و داشتن معرف‌نامه اهمیت زیادی دارد؛ در آگهی این موارد را ذکر کنید تا گزینه‌های مناسب‌تری دریافت کنید.")
            },
            null,
            new[]
            {
                Q("آیا مراقب سالمند نیاز به مدرک پزشکی دارد؟", "خیر، مدرک پزشکی الزامی نیست اما دوره‌های کمک‌های اولیه و آموزش مراقبت از سالمند امتیاز محسوب می‌شود."),
                Q("امکان استخدام مراقب برای سالمند کم‌تحرک وجود دارد؟", "بله، در آگهی می‌توانید وضعیت سالمند را توضیح دهید تا مراقب با تجربهٔ مناسب مراجعه کند."),
                Q("مدت کار مراقب چقدر است؟", "از چند ساعت در روز تا اقامت شبانه‌روزی قابل تنظیم است و کارفرما آن را مشخص می‌کند.")
            }));

        Add("assistant-nurse-recruitment", new AdCategorySeedContent(
            "استخدام کمک‌پرستار | سالمندیار",
            "آگهی‌های استخدام کمک‌پرستار در بیمارستان، کلینیک و منزل. ثبت رایگان آگهی استخدام کمک‌پرستار در سالمندیار.",
            "استخدام کمک‌پرستار",
            "استخدام کمک‌پرستار",
            "کمک‌پرستار در انجام مراقبت‌های پایه و حمایت از پرستار نقش کلیدی دارد و این دسته فرصت‌های استخدامی برای نیروهای آموزش‌دیدهٔ مراقبت پایه را گردآوری می‌کند.",
            new[]
            {
                H("شرایط معمول استخدام کمک‌پرستار", "آشنایی با مراقبت پایه از بیمار، آمادگی جسمی برای جابه‌جایی، نظم کاری و توان کار در شیفت از جمله شرایط رایج است."),
                H("مسیر رشد شغلی", "کمک‌پرستار می‌تواند با گذراندن دوره‌های تخصصی به بهیار و سپس پرستار ارتقا یابد؛ ذکر دوره‌ها در رزومه شانس استخدام را بالا می‌برد.")
            },
            null,
            new[]
            {
                Q("کمک‌پرستار چه مدرکی نیاز دارد؟", "گواهی دورهٔ کمک‌پرستاری یا بهیاری معمولاً موردنیاز است اما برخی مراکز آموزش ضمن خدمت ارائه می‌دهند."),
                Q("کمک‌پرستار می‌تواند در منزل کار کند؟", "بله، بسیاری از آگهی‌ها مربوط به مراقبت در منزل است و در آگهی ذکر می‌شود."),
                Q("نوع شیفت‌ها چگونه است؟", "شیفت‌های صبح، عصر، شب و شبانه‌روزی رایج است و کارفرما آن را تعیین می‌کند.")
            }));

        Add("nurse-aide-recruitment", new AdCategorySeedContent(
            "استخدام بهیار | سالمندیار",
            "آگهی‌های استخدام بهیار در بیمارستان، کلینیک و مراکز درمانی. ثبت رایگان آگهی استخدام بهیار در سالمندیار.",
            "استخدام بهیار",
            "استخدام بهیار",
            "بهیار با مهارت‌های بالینی پایه مانند کنترل علائم حیاتی، کمک در اقدامات پرستاری و همراهی بیمار، حلقهٔ واسط میان پرستار و بیمار است و این دسته آگهی‌های مربوط به استخدام بهیار را پوشش می‌دهد.",
            new[]
            {
                H("مهارت‌های موردنیاز بهیار", "اندازه‌گیری علائم حیاتی، آشنایی با اصول کنترل عفونت، جابه‌جایی ایمن بیمار و ثبت گزارش دقیق از مهم‌ترین مهارت‌های بهیار است."),
                H("فرصت‌های شغلی بهیار", "بیمارستان‌ها، کلینیک‌ها، آسایشگاه‌ها و مراکز مراقبت در منزل از اصلی‌ترین کارفرمایان بهیار هستند.")
            },
            null,
            new[]
            {
                Q("مدرک بهیاری چگونه دریافت می‌شود؟", "از طریق دوره‌های آموزشگاه‌های بهیاری و مهارت‌آموزی وابسته به وزارت بهداشت یا سازمان فنی‌وحرفه‌ای."),
                Q("آیا بهیار می‌تواند در منزل کار کند؟", "بله، خدمات بهیار در منزل یکی از کاربردهای رایج این مهارت است."),
                Q("تفاوت بهیار و کمک‌پرستار چیست؟", "بهیار آموزش بالینی گسترده‌تری دارد و می‌تواند اقدامات پرستاری پایه را مستقل‌تر انجام دهد.")
            }));

        Add("icu-ccu-nurse-recruitment", new AdCategorySeedContent(
            "استخدام پرستار ICU و CCU | سالمندیار",
            "آگهی‌های استخدام پرستار مراقبت‌های ویژه (ICU و CCU) در بیمارستان‌ها. ثبت رایگان آگهی استخدام پرستار ویژه در سالمندیار.",
            "استخدام پرستار ICU و CCU",
            "استخدام پرستار آی‌سی‌یو",
            "پرستاران بخش‌های ویژه با بیماران بدحال و تحت مانیتورینگ سروکار دارند؛ این دسته ویژهٔ استخدام پرستاران دارای تجربهٔ مراقبت ویژه و آشنایی با تجهیزات پیشرفته است.",
            new[]
            {
                H("شرایط تخصصی استخدام", "تجربهٔ کار در ICU یا CCU، آشنایی با ونتیلاتور و مانیتورینگ، آمادگی برای شیفت شب و مهارت واکنش سریع از شرایط کلیدی است."),
                H("دوره‌های مؤثر در استخدام", "گواهی دوره‌های ACLS و BLS و دوره‌های تخصصی مراقبت‌های ویژه، شانس استخدام در این بخش‌ها را افزایش می‌دهد.")
            },
            null,
            new[]
            {
                Q("برای استخدام پرستار ICU چه تجربه‌ای لازم است؟", "معمولاً حداقل دو سال تجربهٔ بخش ویژه یا آموزش تخصصی مرتبط موردنیاز است."),
                Q("آیا دورهٔ ACLS اجباری است؟", "بسیاری از بیمارستان‌ها آن را الزامی یا ترجیحی می‌دانند و در آگهی ذکر می‌کنند."),
                Q("نوع همکاری این بخش‌ها چگونه است؟", "اغلب به‌صورت شیفت‌های چرخشی شبانه‌روزی و تمام‌وقت است.")
            }));

        Add("pediatric-nurse-recruitment", new AdCategorySeedContent(
            "استخدام پرستار کودک | سالمندیار",
            "آگهی‌های استخدام پرستار کودک و مراقب کودک در منزل، بیمارستان و مهدکودک. ثبت رایگان آگهی استخدام پرستار کودک در سالمندیار.",
            "استخدام پرستار کودک",
            "استخدام پرستار کودک",
            "پرستار کودک مسئول مراقبت از کودکان سالم و بیمار، کنترل دارو و تغذیه و ایجاد محیطی امن است؛ این دسته فرصت‌های استخدامی مراقبت از کودکان را در بر می‌گیرد.",
            new[]
            {
                H("مهارت‌های لازم برای پرستار کودک", "آشنایی با مراقبت از نوزاد و کودک، کنترل تب و دارو، کمک‌های اولیهٔ کودکان و صبر و خلاقیت در تعامل با آن‌ها از مهارت‌های مهم است."),
                H("کارفرمایان این دسته", "خانواده‌ها، بیمارستان‌های کودکان، مهدکودک‌ها و مراکز مراقبت روزانه از اصلی‌ترین کارفرمایان این حوزه هستند.")
            },
            null,
            new[]
            {
                Q("پرستار کودک در منزل چه وظایفی دارد؟", "مراقبت روزانه، تغذیه، رعایت بهداشت، همراهی در بازی و نظارت بر سلامت کودک."),
                Q("آیا آموزش کمک‌های اولیهٔ کودکان لازم است؟", "داشتن دورهٔ کمک‌های اولیهٔ کودک امتیاز مهمی است و در برخی آگهی‌ها الزامی می‌شود."),
                Q("امکان کار به‌صورت پاره‌وقت وجود دارد؟", "بله، بسیاری از خانواده‌ها به پرستار پاره‌وقت یا ساعتی نیاز دارند.")
            }));

        Add("patient-companion-recruitment", new AdCategorySeedContent(
            "استخدام همراه بیمار | سالمندیار",
            "آگهی‌های استخدام همراه بیمار در بیمارستان و منزل. ثبت رایگان آگهی استخدام همراه بیمار و یافتن کار در سالمندیار.",
            "استخدام همراه بیمار",
            "استخدام همراه بیمار",
            "همراه بیمار در بیمارستان یا منزل کنار بیمار می‌ماند، در امور روزمره و پیگیری درمان کمک می‌کند و آرامش خاطر خانواده را فراهم می‌کند؛ این دسته آگهی‌های استخدام همراه بیمار را گردآوری می‌کند.",
            new[]
            {
                H("وظایف همراه بیمار", "همراهی در مراجعات بیمارستانی، کمک در تغذیه و جابه‌جایی، پیگیری دارو و ثبت وضعیت بیمار از وظایف اصلی این نقش است."),
                H("ویژگی‌های یک همراه خوب", "مسئولیت‌پذیری، آرامش، توان جسمی مناسب و توانایی برقراری ارتباط محترمانه با کادر درمان و خانواده از ویژگی‌های مهم است.")
            },
            null,
            new[]
            {
                Q("همراه بیمار چه سابقه‌ای نیاز دارد؟", "نیاز به مدرک پزشکی نیست؛ سابقهٔ مراقبت از بیمار و آمادگی جسمی مهم‌ترین شرط است."),
                Q("کار همراه بیمار شبانه هم دارد؟", "بله، آگهی‌های همراه شبانه و شبانه‌روزی نیز ثبت می‌شود."),
                Q("امکان انتخاب بیمارستان محل کار وجود دارد؟", "کارفرما محل کار را مشخص می‌کند و می‌توانید بر اساس منطقهٔ خود آگهی مناسب را انتخاب کنید.")
            }));

        Add("physician-recruitment", new AdCategorySeedContent(
            "استخدام پزشک | سالمندیار",
            "آگهی‌های استخدام پزشک عمومی و متخصص در بیمارستان، کلینیک و مطب. ثبت رایگان آگهی استخدام پزشک در سالمندیار.",
            "استخدام پزشک",
            "استخدام پزشک",
            "این دسته فرصت‌های استخدام پزشکان عمومی و متخصص را در مراکز درمانی، مطب‌ها و پروژه‌های درمانی گردآوری می‌کند و مراکز می‌توانند نیاز تخصصی خود را شفاف اعلام کنند.",
            new[]
            {
                H("نکات آگهی استخدام پزشک", "ذکر تخصص، نوع همکاری (حضوری، شیفتی یا مشاوره‌ای)، سابقهٔ موردنیاز و شرایط محل کار به جذب سریع‌تر پزشک مناسب کمک می‌کند."),
                H("برای پزشکان", "با تکمیل پروفایل و مشخص‌کردن تخصص، شهر و نوع همکاری موردنظر، می‌توانید آگهی‌های متناسب را سریع‌تر پیدا کنید.")
            },
            null,
            new[]
            {
                Q("ثبت آگهی استخدام پزشک هزینه دارد؟", "ثبت آگهی پایه رایگان است و امکان نمایش ویژه نیز وجود دارد."),
                Q("آیا برای استخدام متخصص هم امکان ثبت هست؟", "بله، آگهی‌ها برای پزشک عمومی و متخصص قابل ثبت است."),
                Q("امکان همکاری مشاوره‌ای یا غیرحضوری هم وجود دارد؟", "بله، در آگهی می‌توانید نوع همکاری مشاوره‌ای یا غیرحضوری را مشخص کنید.")
            }));

        Add("midwife-recruitment", new AdCategorySeedContent(
            "استخدام ماما | سالمندیار",
            "آگهی‌های استخدام ماما در بیمارستان، کلینیک و مراکز درمانی. ثبت رایگان آگهی استخدام ماما در سالمندیار.",
            "استخدام ماما",
            "استخدام ماما",
            "این دسته ویژهٔ استخدام کارشناسان مامایی و مراقبت‌های زنان است و مراکز درمانی می‌توانند نیاز خود به ماما در بخش‌های زایمان و درمانگاه‌های زنان را منتشر کنند.",
            new[]
            {
                H("شرایط معمول استخدام ماما", "مدرک مامایی، پروانهٔ فعالیت و تجربهٔ کار در بخش زایمان یا درمانگاه از شرایط اصلی است."),
                H("زمینه‌های کاری ماما", "اتاق زایمان، درمانگاه زنان، مراقبت‌های پس از زایمان و آموزش سلامت مادر از حوزه‌های رایج فعالیت ماما است.")
            },
            null,
            new[]
            {
                Q("برای استخدام ماما پروانهٔ فعالیت لازم است؟", "بله، مراکز درمانی معمولاً پروانهٔ فعال مامایی را الزامی می‌دانند."),
                Q("آیا امکان کار در درمانگاه خصوصی وجود دارد؟", "بله، درمانگاه‌ها و مطب‌های خصوصی نیز آگهی استخدام ثبت می‌کنند."),
                Q("شیفت‌های کاری ماما چگونه است؟", "بسته به مرکز، شیفت‌های ثابت یا چرخشی و گاهی کشیک شبانه تعریف می‌شود.")
            }));

        Add("physiotherapist-recruitment", new AdCategorySeedContent(
            "استخدام فیزیوتراپیست | سالمندیار",
            "آگهی‌های استخدام فیزیوتراپیست در کلینیک، بیمارستان و مراکز توانبخشی. ثبت رایگان آگهی استخدام فیزیوتراپیست در سالمندیار.",
            "استخدام فیزیوتراپیست",
            "استخدام فیزیوتراپیست",
            "این دسته فرصت‌های استخدام کارشناسان فیزیوتراپی در مراکز توانبخشی، کلینیک‌ها و خدمات در منزل را گردآوری می‌کند.",
            new[]
            {
                H("شرایط استخدام فیزیوتراپیست", "مدرک کارشناسی فیزیوتراپی، پروانهٔ فعالیت و توانایی طراحی برنامهٔ درمانی و حضور در منزل از شرایط مهم است."),
                H("حوزه‌های تخصصی", "فیزیوتراپی سالمندان، توانبخشی پس از سکته، ورزشی و درمان‌های دستی از رایج‌ترین زمینه‌های کاری است.")
            },
            null,
            new[]
            {
                Q("فیزیوتراپیست می‌تواند در منزل کار کند؟", "بله، خدمات فیزیوتراپی در منزل یکی از پرتقاضاترین زمینه‌های این تخصص است."),
                Q("برای استخدام، سابقهٔ بالینی لازم است؟", "بسته به مرکز متفاوت است؛ برخی تازه‌کاران را می‌پذیرند و برخی سابقهٔ بالینی می‌خواهند."),
                Q("امکان همکاری پروژه‌ای وجود دارد؟", "بله، برخی مراکز برای برنامه‌های توانبخشی همکاری پروژه‌ای تعریف می‌کنند.")
            }));

        Add("lab-specialist-recruitment", new AdCategorySeedContent(
            "استخدام کارشناس آزمایشگاه | سالمندیار",
            "آگهی‌های استخدام کارشناس و تکنسین آزمایشگاه در بیمارستان و آزمایشگاه‌های تشخیصی. ثبت رایگان آگهی در سالمندیار.",
            "استخدام کارشناس آزمایشگاه",
            "استخدام کارشناس آزمایشگاه",
            "این دسته ویژهٔ استخدام کارشناسان و تکنسین‌های آزمایشگاه در مراکز تشخیصی و بیمارستان‌ها است.",
            new[]
            {
                H("شرایط معمول", "مدرک علوم آزمایشگاهی، آشنایی با دستگاه‌های تحلیلگر و رعایت استانداردهای ایمنی و کنترل کیفیت از شرایط اصلی است."),
                H("حوزه‌های تخصصی", "هماتولوژی، بیوشیمی، میکروب‌شناسی و ایمونولوژی از شاخه‌های پرکاربرد استخدام در آزمایشگاه است.")
            },
            null,
            new[]
            {
                Q("آیا تکنسین آزمایشگاه هم استخدام می‌شود؟", "بله، هم کارشناس و هم تکنسین آزمایشگاه در این دسته آگهی ثبت می‌شود."),
                Q("نوع شیفت‌ها چگونه است؟", "بسته به مرکز، شیفت ثابت یا چرخشی و گاهی شبانه‌روزی است."),
                Q("آشنایی با دستگاه خاصی لازم است؟", "آشنایی با دستگاه‌های رایج تحلیلگر معمولاً در آگهی‌ها ذکر می‌شود.")
            }));

        Add("operating-room-technician-recruitment", new AdCategorySeedContent(
            "استخدام تکنسین اتاق عمل | سالمندیار",
            "آگهی‌های استخدام تکنسین اتاق عمل و هوشبری در بیمارستان‌ها. ثبت رایگان آگهی استخدام در سالمندیار.",
            "استخدام تکنسین اتاق عمل",
            "استخدام تکنسین اتاق عمل",
            "این دسته فرصت‌های استخدام تکنسین‌های اتاق عمل و هوشبری را در بیمارستان‌ها و مراکز جراحی گردآوری می‌کند.",
            new[]
            {
                H("شرایط استخدام", "مدرک اتاق عمل یا هوشبری، آشنایی با ست‌های جراحی و اصول استریل و آمادگی کار در شرایط پراسترس از شرایط کلیدی است."),
                H("مسیر شغلی", "تکنسین اتاق عمل می‌تواند با تجربه و دوره‌های تخصصی به سمت‌های مسئول ست یا سرپرست اتاق عمل پیشرفت کند.")
            },
            null,
            new[]
            {
                Q("تکنسین اتاق عمل چه مدرکی نیاز دارد؟", "مدرک کاردانی یا کارشناسی اتاق عمل یا هوشبری موردنیاز است."),
                Q("آیا کشیک شبانه هم وجود دارد؟", "بله، بخش‌های جراحی معمولاً کشیک شبانه و آماده‌به‌کار دارند."),
                Q("آشنایی با تجهیزات لاپاراسکوپی لازم است؟", "امتیاز محسوب می‌شود و در آگهی‌های بیمارستان‌های مجهز ذکر می‌شود.")
            }));

        Add("hospital-clinic-staff-recruitment", new AdCategorySeedContent(
            "استخدام نیروی درمانی بیمارستان و کلینیک | سالمندیار",
            "آگهی‌های استخدام نیروهای درمانی و پشتیبان بیمارستان و کلینیک. ثبت رایگان آگهی استخدام در سالمندیار.",
            "استخدام نیروی درمانی بیمارستان و کلینیک",
            "استخدام نیروی بیمارستان و کلینیک",
            "این دسته آگهی‌های استخدام نقش‌های متنوع درمانی و پشتیبان مراکز درمانی مانند پذیرش، منشی پزشکی، مسئول بیمه و نیروهای امدادی را پوشش می‌دهد.",
            new[]
            {
                H("نقش‌های پرتقاضا", "پذیرش و منشی پزشکی، کارشناس بیمه، مسئول بهداشت و نیروهای امدادی از پرتقاضاترین نقش‌ها در مراکز درمانی است."),
                H("مهارت‌های کلیدی", "نظم، مهارت ارتباطی، آشنایی با نرم‌افزارهای HIS و توان کار تیمی از مهم‌ترین مهارت‌ها برای این نقش‌هاست.")
            },
            null,
            new[]
            {
                Q("برای پذیرش بیمارستان چه مهارتی لازم است؟", "مهارت ارتباطی، نظم و آشنایی با نرم‌افزارهای پذیرش و بیمه از مهم‌ترین توانایی‌هاست."),
                Q("آیا برای نقش‌های پشتیبان رشتهٔ درمانی لازم است؟", "خیر، بخشی از نقش‌ها بدون مدرک درمانی و با آموزش ضمن خدمت قابل انجام است."),
                Q("امکان استخدام در کلینیک خصوصی وجود دارد؟", "بله، کلینیک‌ها یکی از اصلی‌ترین کارفرمایان این دسته هستند.")
            }));

        Add("medical-center-technical-officer-recruitment", new AdCategorySeedContent(
            "استخدام مسئول فنی مراکز درمانی | سالمندیار",
            "آگهی‌های استخدام مسئول فنی داروخانه، آزمایشگاه و مراکز درمانی. ثبت رایگان آگهی استخدام در سالمندیار.",
            "استخدام مسئول فنی مراکز درمانی",
            "استخدام مسئول فنی",
            "مسئول فنی مسئولیت نظارت تخصصی و قانونی بر عملکرد مرکز درمانی را بر عهده دارد؛ این دسته ویژهٔ استخدام مسئولان فنی واجد شرایط است.",
            new[]
            {
                H("شرایط استخدام مسئول فنی", "پروانهٔ فعالیت معتبر، سابقهٔ مرتبط و آشنایی با الزامات قانونی و نظارتی مرکز درمانی از شرایط اصلی است."),
                H("مسئولیت‌ها", "نظارت بر کیفیت خدمات، رعایت استانداردها، آموزش کارکنان و پاسخ‌گویی به بازرسی‌های نظارتی از وظایف کلیدی است.")
            },
            null,
            new[]
            {
                Q("مسئول فنی داروخانه چه مدرکی نیاز دارد؟", "دکترای داروسازی و پروانهٔ مسئول فنی داروخانه لازم است."),
                Q("آیا مسئول فنی آزمایشگاه هم استخدام می‌شود؟", "بله، این دسته شامل مسئول فنی آزمایشگاه نیز می‌شود."),
                Q("امکان همکاری پاره‌وقت وجود دارد؟", "بسته به مرکز ممکن است و در آگهی مشخص می‌شود.")
            }));

        // ===== دستهٔ اصلی: مراقبت و درخواست نیروی درمانی =====
        Add("care", new AdCategorySeedContent(
            "درخواست پرستار و مراقب در منزل | خدمات مراقبت | سالمندیار",
            "ثبت درخواست پرستار، مراقب و همراه برای سالمند و بیمار. ثبت رایگان درخواست خدمات مراقبت در منزل و مراکز درمانی در سالمندیار.",
            "درخواست پرستار، مراقب و همراه بیمار",
            "درخواست پرستار در منزل",
            "در سالمندیار می‌توانید برای سالمند یا بیمار خود درخواست پرستار، مراقب، همدم یا همراه ثبت کنید تا نیروهای واجد شرایط متناسب با نیاز، شهر و نوع مراقبت با شما ارتباط بگیرند.",
            new[]
            {
                H("چه نوع درخواست‌هایی ثبت می‌شود؟", "درخواست پرستار شبانه، شبانه‌روزی و شیفتی، مراقب سالمند، همدم، همراه بیمار و مراقبت‌های پس از ترخیص در این دسته پوشش داده می‌شود."),
                H("چطور درخواست مؤثرتری ثبت کنیم؟", "وضعیت جسمی سالمند، نوع مراقبت موردنیاز، جنسیت نیرو، سابقهٔ موردانتظار و بازهٔ زمانی را دقیق بنویسید تا نیروی مناسب سریع‌تر مراجعه کند."),
                H("پس از ثبت درخواست چه اتفاقی می‌افتد؟", "درخواست شما در فهرست آگهی‌ها نمایش داده می‌شود و نیروهای علاقه‌مند می‌توانند با شما ارتباط بگیرند؛ می‌توانید پیش از همکاری، شرایط و سابقه را بررسی کنید.")
            },
            "برای دریافت سریع‌تر نیروی مناسب، شرایط مراقبت را با جزئیات بنویسید و در صورت امکان بازهٔ زمانی و بودجه را شفاف اعلام کنید.",
            new[]
            {
                Q("ثبت درخواست پرستار هزینه دارد؟", "ثبت درخواست پایه رایگان است و پس از تأیید منتشر می‌شود."),
                Q("هر چه سریع‌تر به نیرو دسترسی دارم؟", "هر چه جزئیات بیشتری مانند نوع شیفت و شهر بنویسید، نیروهای مرتبط‌تری درخواست شما را می‌بینند."),
                Q("می‌توانم جنسیت نیروی درخواستی را تعیین کنم؟", "بله، در تعداد زیادی از درخواست‌ها ترجیح جنسیت به دلایل فرهنگی و مراقبتی قابل تعیین است."),
                Q("امکان درخواست مراقبت شبانه‌روزی وجود دارد؟", "بله، درخواست مراقبت شبانه، شبانه‌روزی و شیفتی هر سه قابل ثبت است."),
                Q("اگر از نیرو راضی نبودم چه کنم؟", "می‌توانید درخواست را ببندید و درخواست جدید ثبت کنید؛ سالمندیار واسطهٔ استخدام نیست و بررسی شرایط پیش از همکاری بر عهدهٔ دو طرف است.")
            }));

        Add("home-nurse-request", new AdCategorySeedContent(
            "درخواست پرستار در منزل | سالمندیار",
            "ثبت درخواست پرستار در منزل برای سالمند و بیمار. خدمات پرستاری خانگی اعم از تزریقات، مراقبت و پایش در سالمندیار.",
            "درخواست پرستار در منزل",
            "درخواست پرستار در منزل",
            "اگر سالمند یا بیماری در خانه به خدمات پرستاری نیاز دارد، می‌توانید درخواست پرستار در منزل ثبت کنید تا پرستاران واجد شرایط بر اساس شهر و نوع مراقبت با شما تماس بگیرند.",
            new[]
            {
                H("خدمات پرستار در منزل", "کنترل دارو و تزریقات، مراقبت از زخم، پایش علائم حیاتی، مراقبت پس از عمل و آموزش خانواده از خدمات رایج پرستار خانگی است."),
                H("چه اطلاعاتی در درخواست بنویسیم؟", "سن و وضعیت سالمند، بیماری زمینه‌ای، نوع خدمات موردنیاز، مدت و بازهٔ زمانی مراقبت را ذکر کنید تا پرستاران دقیق‌تری مراجعه کنند.")
            },
            null,
            new[]
            {
                Q("پرستار در منزل چه خدماتی ارائه می‌دهد؟", "از تزریقات و مراقبت از زخم تا پایش بیمار و مراقبت پس از ترخیص، بسته به نیاز شما."),
                Q("هزینهٔ پرستار در منزل چگونه تعیین می‌شود؟", "بر اساس نوع خدمت، مدت و شهر متفاوت است و در گفت‌وگوی میان شما و پرستار مشخص می‌شود."),
                Q("امکان درخواست پرستار خانم وجود دارد؟", "بله، در درخواست می‌توانید ترجیح جنسیت را مشخص کنید.")
            }));

        Add("elderly-caregiver-request", new AdCategorySeedContent(
            "درخواست مراقب سالمند | سالمندیار",
            "ثبت درخواست مراقب سالمند برای منزل. یافتن مراقب قابل‌اعتماد برای سالمند در سالمندیار.",
            "درخواست مراقب سالمند",
            "درخواست مراقب سالمند",
            "در این دسته می‌توانید برای سالمند خود مراقب درخواست کنید تا فردی مسئولیت‌پذیر در امور روزمره، تغذیه، بهداشت و همراهی سالمند را بر عهده بگیرد.",
            new[]
            {
                H("مراقب سالمند چه می‌کند؟", "کمک در بهداشت شخصی، آماده‌سازی غذا، همراهی و پیاده‌روی، یادآوری دارو و ایجاد محیطی امن و صمیمی از وظایف اصلی است."),
                H("نکات مهم پیش از انتخاب مراقب", "وضعیت تحرک و شناختی سالمند، سابقهٔ مراقب، معرف‌نامه و هم‌زبانی و هم‌فرهنگی را در نظر بگیرید.")
            },
            null,
            new[]
            {
                Q("مراقب سالمند چه فرقی با پرستار دارد؟", "مراقب بیشتر بر امور روزمره و همراهی تمرکز دارد و پرستار بر اقدامات بالینی و درمانی."),
                Q("امکان درخواست مراقب شبانه‌روزی وجود دارد؟", "بله، مراقب شبانه، شیفتی و شبانه‌روزی قابل درخواست است."),
                Q("چطور از مناسب‌بودن مراقب مطمئن شوم؟", "سابقه، معرف‌نامه و گفت‌وگوی اولیه را بررسی کنید و در صورت نیاز دورهٔ آزمایشی تعیین کنید.")
            }));

        Add("patient-caregiver-request", new AdCategorySeedContent(
            "درخواست مراقب بیمار | سالمندیار",
            "ثبت درخواست مراقب بیمار برای منزل و بیمارستان. خدمات مراقبت از بیمار در سالمندیار.",
            "درخواست مراقب بیمار",
            "درخواست مراقب بیمار",
            "برای مراقبت از بیماری که به کمک در امور روزمره، جابه‌جایی و پیگیری درمان نیاز دارد، می‌توانید درخواست مراقب بیمار ثبت کنید.",
            new[]
            {
                H("وظایف مراقب بیمار", "کمک در جابه‌جایی و تغییر وضعیت، همراهی در تغذیه، پیگیری دارو و همراهی در مراجعات درمانی از وظایف اصلی است."),
                H("چه زمانی به مراقب بیمار نیاز است؟", "پس از عمل جراحی، در دوران بارداری، در بیماری‌های مزمن و در دورهٔ نقاهت، داشتن مراقب آموزش‌دیده بسیار کمک‌کننده است.")
            },
            null,
            new[]
            {
                Q("مراقب بیمار در بیمارستان هم ارائه می‌شود؟", "بله، مراقبت در بیمارستان و منزل هر دو قابل درخواست است."),
                Q("برای بیماران کم‌تحرک چه مراقبی مناسب است؟", "مراقبی با تجربهٔ جابه‌جایی ایمن و ترجیحاً آموزش‌دیده در مراقبت از زخم فشاری."),
                Q("مدت مراقبت چقدر قابل تعیین است؟", "از چند ساعت تا مراقبت شبانه‌روزی بلندمدت قابل تنظیم است.")
            }));

        Add("elderly-companion-request", new AdCategorySeedContent(
            "درخواست همدم سالمند | سالمندیار",
            "ثبت درخواست همدم سالمند برای گفت‌وگو، همراهی و کاهش تنهایی. خدمات همدم سالمند در سالمندیار.",
            "درخواست همدم سالمند",
            "درخواست همدم سالمند",
            "همدم سالمند فارغ از اقدامات درمانی، با گفت‌وگو، همراهی در تفریح و پیاده‌روی و ایجاد تنوع در زندگی روزمره، کیفیت زندگی سالمند را بهبود می‌دهد.",
            new[]
            {
                H("همدم سالمند چه می‌کند؟", "گفت‌وگو و هم‌صحبتی، همراهی در پیاده‌روی و برنامه‌های روزانه، انجام فعالیت‌های فکری و سرگرم‌کننده و کاهش احساس تنهایی از وظایف اصلی است."),
                H("برای چه سالمندانی مناسب است؟", "سالمندان سالم اما تنها، سالمندان با افت خفیف حافظه و سالمندانی که نیاز به همراهی دارند از گروه‌های مناسب همدم هستند.")
            },
            null,
            new[]
            {
                Q("همدم سالمند چه مهارتی نیاز دارد؟", "مهم‌ترین ویژگی، صبر، خوش‌اخلاقی و توان برقراری ارتباط گرم با سالمند است."),
                Q("همدم سالمند کارهای درمانی هم انجام می‌دهد؟", "خیر، همدم مسئولیت درمانی ندارد و در صورت نیاز به خدمات بالینی باید پرستار درخواست کنید."),
                Q("امکان درخواست همدم چند ساعته وجود دارد؟", "بله، همدم ساعتی، پاره‌وقت و در برخی موارد شبانه‌روزی قابل درخواست است.")
            }));

        Add("night-nurse-request", new AdCategorySeedContent(
            "درخواست پرستار شبانه | سالمندیار",
            "ثبت درخواست پرستار شبانه برای پایش شبانهٔ بیمار و سالمند. خدمات پرستار شب در سالمندیار.",
            "درخواست پرستار شبانه",
            "درخواست پرستار شبانه",
            "برای سالمندان و بیمارانی که در ساعات شب به پایش، کمک در جابه‌جایی و واکنش سریع نیاز دارند، پرستار شبانه گزینهٔ مناسبی است.",
            new[]
            {
                H("خدمات پرستار شبانه", "پایش علائم حیاتی در شب، کمک در جابه‌جایی و توالت، کنترل دارو و واکنش به شرایط اضطراری از وظایف اصلی پرستار شبانه است."),
                H("برای چه بیمارانی ضروری است؟", "بیماران پس از عمل، سالمندان دارای خطر زمین‌خوردن و بیماران نیازمند پایش شبانه بیش از همه به پرستار شبانه نیاز دارند.")
            },
            null,
            new[]
            {
                Q("پرستار شبانه چند ساعت کار می‌کند؟", "معمولاً شیفت‌های ۱۲ ساعتهٔ شبانه یا کمتر بر اساس توافق تعیین می‌شود."),
                Q("آیا پرستار شبانه باید بیدار بماند؟", "بله، مسئولیت اصلی پرستار شبانه پایش آگاهانهٔ بیمار در طول شیفت است."),
                Q("امکان ترکیب پرستار شبانه با مراقب روز وجود دارد؟", "بله، بسیاری از خانواده‌ها ترکیب مراقب روز و پرستار شبانه را انتخاب می‌کنند.")
            }));

        Add("round-the-clock-nurse-request", new AdCategorySeedContent(
            "درخواست پرستار شبانه‌روزی | سالمندیار",
            "ثبت درخواست پرستار شبانه‌روزی برای مراقبت کامل از بیمار و سالمند. خدمات پرستاری ۲۴ ساعته در سالمندیار.",
            "درخواست پرستار شبانه‌روزی",
            "درخواست پرستار شبانه‌روزی",
            "پرستار شبانه‌روزی برای سالمندان و بیماران نیازمند مراقبت مستمر و تمام‌وقت مناسب است و می‌تواند به‌صورت اقامتی یا در شیفت‌های بلندمدت ارائه شود.",
            new[]
            {
                H("مراقبت ۲۴ ساعته شامل چه می‌شود؟", "پایش دائم، کنترل دارو، کمک در تمام امور روزمره، مراقبت از زخم و آمادگی واکنش سریع در شرایط اضطراری از جمله خدمات مراقبت شبانه‌روزی است."),
                H("نکات پیش از توافق", "شرایط استراحت، امکان اسکان، تعریف شیفت‌های جایگزین و شرح دقیق وظایف را پیش از شروع همکاری مشخص کنید.")
            },
            null,
            new[]
            {
                Q("پرستار شبانه‌روزی استراحت هم دارد؟", "بله، معمولاً برای شیفت‌های طولانی بازه‌های استراحت تعریف می‌شود."),
                Q("هزینهٔ مراقبت شبانه‌روزی چگونه است؟", "بسته به شدت نیاز مراقبت، شهر و سابقهٔ نیرو تعیین می‌شود."),
                Q("برای سالمند کم‌تحرک مناسب است؟", "بله، سالمندان کم‌تحرک و بستری بیش از همه به این نوع مراقبت نیاز دارند.")
            }));

        Add("shift-nurse-request", new AdCategorySeedContent(
            "درخواست پرستار شیفتی | سالمندیار",
            "ثبت درخواست پرستار شیفتی برای مراقبت پاره‌وقت و ساعتی. خدمات پرستار شیفتی در سالمندیار.",
            "درخواست پرستار شیفتی",
            "درخواست پرستار شیفتی",
            "اگر به مراقبت تمام‌وقت نیاز ندارید، پرستار شیفتی گزینهٔ اقتصادی و منعطفی است که در بازه‌های مشخص روز به نیازهای مراقبتی رسیدگی می‌کند.",
            new[]
            {
                H("شیفت‌های رایج", "شیفت‌های صبح، عصر، ترکیبی و هفتگی رایج‌ترین قالب‌های استخدام پرستار شیفتی است."),
                H("برای چه کسانی مناسب است؟", "برای سالمندان نسبتاً مستقل، بیماران نیازمند خدمات دوره‌ای و خانواده‌هایی که خود بخشی از مراقبت را بر عهده دارند.")
            },
            null,
            new[]
            {
                Q("حداقل مدت شیفت چقدر است؟", "از چند ساعت در هفته تا شیفت‌های روزانه قابل تنظیم است."),
                Q("امکان تغییر شیفت‌ها وجود دارد؟", "بله، بازه‌های شیفت با توافق دو طرف قابل تغییر است."),
                Q("هزینهٔ پرستار شیفتی کمتر است؟", "معمولاً نسبت به مراقبت شبانه‌روزی اقتصادی‌تر است.")
            }));

        Add("post-discharge-care-request", new AdCategorySeedContent(
            "درخواست مراقبت بعد از ترخیص | سالمندیار",
            "ثبت درخواست مراقبت پس از ترخیص از بیمارستان. خدمات پرستاری و مراقبتی در دورهٔ نقاهت در سالمندیار.",
            "درخواست مراقبت بعد از ترخیص",
            "مراقبت بعد از ترخیص",
            "دورهٔ پس از ترخیص از بیمارستان حساس‌ترین زمان برای پیشگیری از بازگشت بیماری است؛ در این دسته می‌توانید مراقبت تخصصی نقاهت را درخواست کنید.",
            new[]
            {
                H("خدمات دورهٔ نقاهت", "مراقبت از زخم و بخیه، کنترل دارو، پایش علائم هشدار، کمک در تغذیه و توان‌بخشی اولیه از خدمات اصلی این دوره است."),
                H("چرا این مراقبت مهم است؟", "مراقبت صحیح پس از ترخیص، خطر عفونت، زمین‌خوردن و بستری مجدد را کاهش می‌دهد و روند بهبود را سرعت می‌بخشد.")
            },
            null,
            new[]
            {
                Q("چه زمانی باید درخواست ثبت شود؟", "بهتر است درخواست را چند روز پیش از ترخیص یا همان روز ترخیص ثبت کنید."),
                Q("چه اطلاعاتی لازم است؟", "نوع عمل یا بیماری، دستورات دارویی، محدودیت‌های حرکتی و زمان مراجعهٔ بعدی پزشک را ذکر کنید."),
                Q("چه نیرویی مناسب است؟", "پرستار با تجربهٔ مراقبت از زخم و بیماران پس از عمل و در برخی موارد فیزیوتراپیست.")
            }));

        Add("patient-companion-request", new AdCategorySeedContent(
            "درخواست همراه بیمار | سالمندیار",
            "ثبت درخواست همراه بیمار برای بیمارستان و منزل. خدمات همراه بیمار و پیگیری درمان در سالمندیار.",
            "درخواست همراه بیمار",
            "درخواست همراه بیمار",
            "همراه بیمار برای خانواده‌هایی که امکان حضور دائم در بیمارستان را ندارند، با همراهی، پیگیری امور درمانی و ثبت وضعیت بیمار، آرامش خاطر ایجاد می‌کند.",
            new[]
            {
                H("وظایف همراه بیمار", "همراهی در مراجعات، پیگیری پرونده و آزمایش‌ها، کمک در امور روزمرهٔ بیمار و اطلاع‌رسانی وضعیت به خانواده از وظایف اصلی است."),
                H("ویژگی‌های همراه مناسب", "مسئولیت‌پذیری، توان جسمی، آرامش و مهارت ارتباطی مؤثر با کادر درمان از ویژگی‌های مهم همراه خوب است.")
            },
            null,
            new[]
            {
                Q("همراه بیمار باید چه مدرکی داشته باشد؟", "مدرک خاصی لازم نیست؛ سابقهٔ همراهی و آمادگی جسمی اهمیت دارد."),
                Q("همراه بیمار شبانه هم می‌ماند؟", "بله، در صورت نیاز امکان همراهی شبانه وجود دارد."),
                Q("آیا همراه می‌تواند امور بیمه و پرونده را پیگیری کند؟", "بله، پیگیری امور اداری و درمانی با هماهنگی خانواده انجام می‌شود.")
            }));

        Add("home-physiotherapy-request", new AdCategorySeedContent(
            "درخواست فیزیوتراپی در منزل | سالمندیار",
            "ثبت درخواست فیزیوتراپی در منزل برای سالمند و بیمار. خدمات توان‌بخشی خانگی در سالمندیار.",
            "درخواست فیزیوتراپی در منزل",
            "فیزیوتراپی در منزل",
            "برای سالمندان و بیمارانی که امکان مراجعه به کلینیک را ندارند، فیزیوتراپی در منزل با برنامهٔ اختصاصی و پیگیری منظم ارائه می‌شود.",
            new[]
            {
                H("خدمات فیزیوتراپی خانگی", "توان‌بخشی پس از سکته، تمرین‌درمانی، بهبود تحرک مفاصل، کاهش درد و بازتوانی پس از جراحی از خدمات اصلی فیزیوتراپی در منزل است."),
                H("برای چه کسانی مناسب است؟", "سالمندان کم‌تحرک، بیماران پس از سکته و افرادی که پس از جراحی نیاز به بازتوانی تدریجی دارند.")
            },
            null,
            new[]
            {
                Q("هر جلسهٔ فیزیوتراپی چقدر طول می‌کشد؟", "معمولاً بین ۳۰ تا ۶۰ دقیقه و بسته به برنامهٔ درمانی متغیر است."),
                Q("چند جلسه لازم است؟", "بسته به وضعیت بیمار از چند جلسه تا برنامهٔ چندهفته‌ای تعیین می‌شود."),
                Q("آیا دستگاه‌های فیزیوتراپی همراه می‌آورند؟", "فیزیوتراپیست‌های خانگی معمولاً تجهیزات پرتابل لازم را همراه دارند.")
            }));

        Add("specialized-care-request", new AdCategorySeedContent(
            "درخواست خدمات مراقبتی تخصصی | سالمندیار",
            "ثبت درخواست مراقبت تخصصی از بیماران خاص. خدمات پرستاری ویژه مانند مراقبت از زخم، دیابت و آلزایمر در سالمندیار.",
            "درخواست خدمات مراقبتی تخصصی",
            "مراقبت تخصصی از بیماران خاص",
            "بخشی از بیماران و سالمندان به مراقبت ویژهٔ بیماری‌هایی مانند آلزایمر، دیابت، زخم فشاری پیشرفته یا بیماران خاص نیاز دارند که در این دسته قابل درخواست است.",
            new[]
            {
                H("حوزه‌های مراقبت تخصصی", "مراقبت از بیماران آلزایمری، دیابتی، دارای زخم پیشرفته، بیماران ام‌اس، پارکینسون و نیازمندان مراقبت تسکینی از حوزه‌های تخصصی این دسته است."),
                H("چرا نیروی متخصص مهم است؟", "مراقبت تخصصی نادرست می‌تواند وضعیت بیمار را وخیم‌تر کند؛ انتخاب نیروی آموزش‌دیده در بیماری زمینه‌ای بیمار، کیفیت مراقبت را به‌شکل چشمگیری افزایش می‌دهد.")
            },
            null,
            new[]
            {
                Q("برای بیمار آلزایمری چه نیرویی مناسب است؟", "مراقبی آموزش‌دیده در مراقبت از سالمندان با اختلال شناختی و دارای تجربهٔ محیط ایمن."),
                Q("مراقبت از زخم فشاری چه تخصصی می‌خواهد؟", "پرستاری با تجربهٔ پانسمان تخصصی و مراقبت از زخم."),
                Q("امکان درخواست تیم مراقبت وجود دارد؟", "در موارد پیچیده می‌توان ترکیبی از پرستار، مراقب و فیزیوتراپیست را به‌صورت جداگانه درخواست کرد.")
            }));

        // ===== دستهٔ اصلی: خدمات پزشکی و پرستاری =====
        Add("medical", new AdCategorySeedContent(
            "خدمات پزشکی و پرستاری در منزل | سالمندیار",
            "خدمات درمانی، پرستاری و توان‌بخشی در منزل و مراکز درمانی: تزریقات، سرم‌تراپی، پانسمان، سونداژ، آزمایش و ویزیت. خدمات پزشکی در سالمندیار.",
            "خدمات پزشکی و پرستاری در منزل",
            "خدمات پزشکی و پرستاری در منزل",
            "در این دسته می‌توانید خدمات درمانی و پرستاری موردنیاز خود را در منزل یا مراکز درمانی پیدا کنید؛ از تزریقات و سرم‌تراپی تا مراقبت از زخم، آزمایش و ویزیت پزشک.",
            new[]
            {
                H("خدمات پرتقاضا", "تزریقات و سرم‌تراپی، پانسمان و مراقبت از زخم، سونداژ، خدمات آزمایشگاهی، فیزیوتراپی و ویزیت پزشک در منزل از پرتقاضاترین خدمات این دسته است."),
                H("مزایای دریافت خدمات در منزل", "کاهش رفت‌وآمد سالمند، دریافت خدمات در محیط آشنا، صرفه‌جویی در زمان و کاهش خطر عفونت بیمارستانی از مهم‌ترین مزایای خدمات در منزل است."),
                H("پیش از ثبت درخواست", "نوع خدمت، وضعیت بیمار و شهر خود را دقیق مشخص کنید تا خدمت‌دهندهٔ مناسب و در نزدیک‌ترین منطقه به شما معرفی شود.")
            },
            "برای دریافت خدمات پزشکی و پرستاری، نوع خدمت و وضعیت بیمار را دقیق بنویسید و در صورت وجود تجهیزات یا شرایط خاص، آن را ذکر کنید.",
            new[]
            {
                Q("خدمات پزشکی در منزل چه ساعتی ارائه می‌شود؟", "بسته به خدمت‌دهنده، امکان ارائه در ساعات روز و در موارد اورژانسی شبانه نیز وجود دارد."),
                Q("هزینهٔ خدمات در منزل چگونه است؟", "بر اساس نوع خدمت، مسافت و شرایط بیمار تعیین و پیش از ارائهٔ خدمت اعلام می‌شود."),
                Q("آیا خدمت‌دهندگان مجوز دارند؟", "بهتر است پیش از دریافت خدمت، مدرک و پروانهٔ فعالیت خدمت‌دهنده را بررسی کنید."),
                Q("امکان دریافت چند خدمت در یک بازدید وجود دارد؟", "بسته به نیاز، برخی خدمت‌دهندگان امکان ترکیب چند خدمت مانند تزریق و پانسمان را فراهم می‌کنند."),
                Q("برای سالمندان بستری هم خدمات ارائه می‌شود؟", "بله، خدماتی مانند سونداژ، مراقبت از زخم و پایش برای سالمندان کم‌تحرک نیز ارائه می‌شود.")
            }));

        Add("home-injection", new AdCategorySeedContent(
            "تزریقات در منزل | خدمات پرستاری | سالمندیار",
            "انجام تزریقات در منزل شامل تزریق عضلانی، وریدی و زیرجلدی توسط پرستار. خدمات تزریقات در منزل در سالمندیار.",
            "تزریقات در منزل",
            "تزریقات در منزل",
            "تزریقات در منزل امکان دریافت تزریق عضلانی، وریدی و زیرجلدی را در محیط آرام خانه فراهم می‌کند و برای سالمندانی که جابه‌جایی برایشان دشوار است، گزینهٔ مناسبی است.",
            new[]
            {
                H("انواع تزریقات", "تزریق عضلانی، وریدی و زیرجلدی، با رعایت کامل اصول استریل و ایمنی توسط پرستار انجام می‌شود."),
                H("نکات ایمنی", "بهتر است نسخهٔ پزشک و نوع دارو را در اختیار پرستار قرار دهید و حساسیت دارویی بیمار را اطلاع دهید.")
            },
            null,
            new[]
            {
                Q("برای تزریقات در منزل نسخهٔ پزشک لازم است؟", "برخی داروها نیاز به نسخهٔ پزشک دارند؛ توصیه می‌شود نسخه و دستور دارویی در اختیار پرستار باشد."),
                Q("چه لوازمی باید فراهم باشد؟", "پرستار معمولاً وسایل تزریق را همراه دارد؛ در صورت نیاز به داروی خاص، آن را تهیه کنید."),
                Q("امکان تزریق در ساعات شب وجود دارد؟", "بسته به پرستار ممکن است و بهتر است پیش از درخواست بررسی کنید.")
            }));

        Add("iv-therapy", new AdCategorySeedContent(
            "سرم‌تراپی در منزل | خدمات پرستاری | سالمندیار",
            "انجام سرم‌تراپی در منزل توسط پرستار مجرب. خدمات سرم و آنژیوکت‌گذاری در سالمندیار.",
            "سرم‌تراپی در منزل",
            "سرم‌تراپی در منزل",
            "سرم‌تراپی در منزل برای بیمارانی که به مایع‌درمانی و داروهای وریدی نیاز دارند، معمولاً با تجویز پزشک و توسط پرستار انجام می‌شود.",
            new[]
            {
                H("خدمات سرم‌تراپی", "آنژیوکت‌گذاری، تجویز سرم، کنترل سرعت تزریق و پایش بیمار در طول سرم‌تراپی از وظایف پرستار است."),
                H("ملاحظات مهم", "دستور پزشکی، نوع سرم و داروهای افزوده‌شده باید دقیق مشخص باشد؛ پرستار در طول سرم بیمار را پایش می‌کند.")
            },
            null,
            new[]
            {
                Q("آیا سرم‌تراپی بدون نسخهٔ پزشک انجام می‌شود؟", "خیر، سرم‌تراپی و داروهای وریدی نیاز به تجویز و نظارت پزشک دارند."),
                Q("طول مدت سرم‌تراپی چقدر است؟", "بسته به نوع سرم و دستور پزشک میان ۳۰ دقیقه تا چند ساعت متغیر است."),
                Q("چه کسانی می‌توانند سرم بزنند؟", "پرستاران دارای پروانه و آموزش دیده در این زمینه.")
            }));

        Add("wound-care", new AdCategorySeedContent(
            "پانسمان و مراقبت از زخم در منزل | سالمندیار",
            "خدمات پانسمان، مراقبت از زخم، زخم فشاری و پای دیابتی در منزل توسط پرستار. مراقبت از زخم در سالمندیار.",
            "پانسمان و مراقبت از زخم در منزل",
            "مراقبت از زخم در منزل",
            "زخم‌های بعد از عمل، زخم فشاری و زخم پای دیابتی نیاز به پانسمان منظم و مراقبت تخصصی دارند که در این دسته در منزل ارائه می‌شود.",
            new[]
            {
                H("انواع زخم و پانسمان", "زخم جراحی، زخم بستر، زخم پای دیابتی و زخم‌های سوختگی با پانسمان‌های تخصصی و کنترل عفونت مدیریت می‌شوند."),
                H("اهمیت مراقبت منظم", "پانسمان به‌موقع و روش صحیح، سرعت بهبود را افزایش و خطر عفونت و بستری مجدد را کاهش می‌دهد.")
            },
            null,
            new[]
            {
                Q("هر چند وقت پانسمان عوض می‌شود؟", "تعداد و فاصلهٔ پانسمان بسته به نوع و شدت زخم تعیین می‌شود."),
                Q("زخم فشاری در منزل قابل درمان است؟", "بله، با مراقبت اصولی و پانسمان مناسب و مرتب، در بسیاری موارد در منزل قابل مدیریت است."),
                Q("آیا پرستار ویلچر یا تشک مواج توصیه می‌کند؟", "بله، کاهش فشار روی زخم بخشی از درمان است و ممکن است استفاده از تشک مواج پیشنهاد شود.")
            }));

        Add("catheterization", new AdCategorySeedContent(
            "سونداژ در منزل | خدمات پرستاری | سالمندیار",
            "انجام سونداژ مثانه و مراقبت از بیماران سونددار در منزل توسط پرستار. خدمات سونداژ در سالمندیار.",
            "سونداژ در منزل",
            "سونداژ در منزل",
            "برای بیماران کم‌تحرک، بستری یا دارای مشکل دفع ادراری، سونداژ و مراقبت از سوند از خدمات پرستاری ضروری است که در منزل هم قابل ارائه است.",
            new[]
            {
                H("خدمات سونداژ", "گذاشتن سوند ادراری، تعویض سوند، آموزش مراقبت و مراقبت از بیماران سونددار از خدمات این حوزه است."),
                H("مراقبت خانگی از سوند", "رعایت بهداشت محل سوند، دقت در دفع، مراقبت از آبسردکن و ارجاع به پزشک در صورت وجود تب یا عفونت اهمیت زیادی دارد.")
            },
            null,
            new[]
            {
                Q("تعویض سوند چند وقت یک‌بار لازم است؟", "بر اساس نوع سوند و دستور پزشک معمولاً هر چند هفته انجام می‌شود."),
                Q("آیا سونداژ دردناک است؟", "با رعایت اصول و استفاده از روان‌کننده توسط پرستار، معمولاً کم‌درد و قابل تحمل است."),
                Q("چه علائمی نشانهٔ عفونت سوند است؟", "تب، لرز، بوی نامطبوع ادرار و درد ناحیهٔ لگن نشانه‌هایی هستند که نیاز به پیگیری پزشکی دارند.")
            }));

        Add("lab-services", new AdCategorySeedContent(
            "خدمات آزمایشگاهی در منزل | سالمندیار",
            "نمونه‌گیری و خدمات آزمایشگاهی در منزل، نمونه‌گیری خون و ادرار. خدمات آزمایش در منزل در سالمندیار.",
            "خدمات آزمایشگاهی در منزل",
            "آزمایش در منزل",
            "برای سالمندان و بیمارانی که جابه‌جایی به آزمایشگاه برایشان دشوار است، نمونه‌گیری و خدمات آزمایشگاهی در منزل ارائه می‌شود.",
            new[]
            {
                H("خدمات نمونه‌گیری", "نمونه‌گیری خون، ادرار و سایر نمونه‌ها در منزل و ارسال به آزمایشگاه معتبر انجام می‌شود."),
                H("آماده‌سازی پیش از نمونه‌گیری", "برخی آزمایش‌ها نیاز به ناشتا بودن دارند؛ از آزمایشگاه پیش‌شرط‌های دقیق را بپرسید و رعایت کنید.")
            },
            null,
            new[]
            {
                Q("آیا نمونه‌گیری در منزل فقط برای سالمندان است؟", "خیر، برای همهٔ افرادی که امکان مراجعه ندارند قابل ارائه است."),
                Q("نتایج آزمایش چگونه تحویل داده می‌شود؟", "بسته به آزمایشگاه، نتایج به‌صورت حضوری یا الکترونیکی ارائه می‌شود."),
                Q("برای آزمایش ناشتا چه الزامی است؟", "معمولاً ۸ تا ۱۲ ساعت ناشتایی بر اساس دستور پزشک لازم است.")
            }));

        Add("physiotherapy", new AdCategorySeedContent(
            "فیزیوتراپی در منزل و کلینیک | سالمندیار",
            "خدمات فیزیوتراپی و توان‌بخشی حرکتی در منزل و کلینیک. فیزیوتراپی سالمندان و بازتوانی در سالمندیار.",
            "فیزیوتراپی",
            "فیزیوتراپی در منزل",
            "خدمات فیزیوتراپی در سالمندیار شامل توان‌بخشی حرکتی، کاهش درد و بازتوانی پس از جراحی و سکته است که در منزل و کلینیک ارائه می‌شود.",
            new[]
            {
                H("حوزه‌های فیزیوتراپی", "فیزیوتراپی سالمندان، توان‌بخشی پس از سکته، بازتوانی پس از جراحی و درمان‌های دستی از حوزه‌های اصلی است."),
                H("برنامهٔ درمانی شخصی", "هر بیمار بسته به وضعیت حرکتی، دامنهٔ حرکت و سطح درد، برنامهٔ اختصاصی دریافت می‌کند.")
            },
            null,
            new[]
            {
                Q("فیزیوتراپی برای سالمندان مناسب است؟", "بله، فیزیوتراپی با برنامهٔ ملایم می‌تواند تحرک و تعادل سالمندان را بهبود بخشد."),
                Q("پس از سکته چه زمانی شروع کنیم؟", "زمان شروع بسته به نظر پزشک معمولاً در مراحل اولیهٔ توان‌بخشی تعیین می‌شود."),
                Q("چند جلسه در هفته لازم است؟", "معمولاً دو تا سه جلسه در هفته و بسته به برنامهٔ درمانی.")
            }));

        Add("doctor-visit", new AdCategorySeedContent(
            "ویزیت پزشک در منزل | سالمندیار",
            "ویزیت پزشک عمومی و متخصص در منزل برای سالمند و بیمار کم‌تحرک. خدمات ویزیت در منزل در سالمندیار.",
            "ویزیت پزشک در منزل",
            "ویزیت پزشک در منزل",
            "برای سالمندان و بیمارانی که امکان مراجعه به مطب یا بیمارستان را ندارند، ویزیت پزشک در منزل امکان معاینه، تجویز دارو و پیگیری وضعیت را فراهم می‌کند.",
            new[]
            {
                H("خدمات ویزیت در منزل", "معاینهٔ بالینی، کنترل علائم حیاتی، تجویز و بازنگری دارو و توصیه‌های درمانی از خدمات ویزیت در منزل است."),
                H("چه اطلاعاتی آماده کنیم؟", "سابقهٔ بیماری، فهرست داروهای مصرفی، نتایج آزمایش‌ها و علائم فعلی بیمار را آماده کنید تا ویزیت مؤثرتر باشد.")
            },
            null,
            new[]
            {
                Q("آیا پزشک متخصص هم به منزل می‌آید؟", "بسته به منطقه و تخصص، ویزیت پزشک عمومی و در برخی موارد متخصص امکان‌پذیر است."),
                Q("نسخهٔ دارو در منزل صادر می‌شود؟", "بله، پزشک می‌تواند در صورت نیاز نسخه صادر کند."),
                Q("چه ساعتی ویزیت انجام می‌شود؟", "با هماهنگی قبلی و در بازهٔ مورد توافق انجام می‌شود.")
            }));

        Add("special-patients-care", new AdCategorySeedContent(
            "مراقبت از بیماران خاص در منزل | سالمندیار",
            "خدمات مراقبت تخصصی از بیماران خاص مانند آلزایمر، ام‌اس، پارکینسون و بیماران نیازمند دیالیز. مراقبت بیماران خاص در سالمندیار.",
            "مراقبت بیماران خاص",
            "مراقبت از بیماران خاص",
            "بیماران خاص به مراقبت آموزش‌دیده و متناسب با بیماری زمینه‌ای خود نیاز دارند تا وضعیتشان پایدار بماند و کیفیت زندگی‌شان حفظ شود.",
            new[]
            {
                H("مراقبت از سالمندان با اختلال شناختی", "برای بیماران آلزایمری و دمانس، ایمن‌سازی محیط، برنامهٔ منظم روزانه و تعامل آرام و صبورانه اهمیت زیادی دارد."),
                H("مراقبت از بیماران حرکتی مزمن", "برای بیماران ام‌اس، پارکینسون و پس از سکته، تمرین‌های منتظم، جابه‌جایی ایمن و پیشگیری از زخم فشاری ضروری است.")
            },
            null,
            new[]
            {
                Q("برای بیمار پارکینسونی چه مراقبتی لازم است؟", "مراقبی آموزش‌دیده در جابه‌جایی، پیشگیری از زمین‌خوردن و مطابقت با برنامهٔ دارویی منظم."),
                Q("مراقبت از بیمار دیالیزی در منزل ممکن است؟", "بخشی از مراقبت‌ها مانند همراهی و پیگیری امکان‌پذیر است اما دیالیز باید در مرکز تخصصی انجام شود."),
                Q("آیا مراقب باید آموزش تخصصی دیده باشد؟", "بله، توصیه می‌شود مراقب دارای تجربه و آموزش مرتبط با بیماری خاص بیمار باشد.")
            }));

        Add("rehabilitation", new AdCategorySeedContent(
            "خدمات توان‌بخشی در منزل | سالمندیار",
            "خدمات توان‌بخشی و بازتوانی حرکتی و گفتاری در منزل. توان‌بخشی سالمندان در سالمندیار.",
            "خدمات توان‌بخشی",
            "خدمات توان‌بخشی در منزل",
            "خدمات توان‌بخشی با هدف بازیابی استقلال حرکتی، گفتاری و شناختی سالمندان و بیماران ارائه می‌شود و مکمل درمان‌های پزشکی است.",
            new[]
            {
                H("انواع خدمات توان‌بخشی", "توان‌بخشی حرکتی، گفتاردرمانی، کاردرمانی و بازتوانی شناختی از شاخه‌های مهم توان‌بخشی است."),
                H("اهمیت تداوم تمرین", "پیشرفت در توان‌بخشی نیازمند تمرین منظم و پیوسته است؛ پیگیری خانواده نقش مهمی در نتیجهٔ نهایی دارد.")
            },
            null,
            new[]
            {
                Q("توان‌بخشی چه تفاوتی با فیزیوتراپی دارد؟", "توان‌بخشی دامنهٔ گسترده‌تری از جمله گفتاردرمانی و کاردرمانی را در بر می‌گیرد."),
                Q("برای سالمند پس از سکته چه خدمتی مناسب است؟", "ترکیب فیزیوتراپی، کاردرمانی و در صورت نیاز گفتاردرمانی."),
                Q("چند وقت طول می‌کشد؟", "بسته به وضعیت و هدف درمانی از چند هفته تا چند ماه متغیر است.")
            }));

        Add("palliative-care", new AdCategorySeedContent(
            "مراقبت تسکینی در منزل | سالمندیار",
            "خدمات مراقبت تسکینی و کاهش درد برای بیماران صعب‌العلاج در منزل. مراقبت تسکینی در سالمندیار.",
            "مراقبت تسکینی",
            "مراقبت تسکینی در منزل",
            "مراقبت تسکینی با تمرکز بر کاهش درد و بهبود کیفیت زندگی بیماران صعب‌العلاج و خانوادهٔ آن‌ها ارائه می‌شود و در منزل قابل انجام است.",
            new[]
            {
                H("هدف مراقبت تسکینی", "کاهش درد و علائم آزارنده، حفظ کرامت بیمار و حمایت روانی از خانواده از اهداف اصلی مراقبت تسکینی است."),
                H("خدمات قابل ارائه در منزل", "کنترل درد و علائم، مراقبت از زخم، پایش وضعیت و آموزش خانواده برای مراقبت از بیمار از خدمات این حوزه است.")
            },
            null,
            new[]
            {
                Q("مراقبت تسکینی برای چه بیمارانی است؟", "برای بیماران صعب‌العلاج و سالمندان در مراحل پیشرفتهٔ بیماری که هدف، بهبود کیفیت زندگی است."),
                Q("آیا مراقبت تسکینی جایگزین درمان است؟", "خیر، این مراقبت در کنار درمان اصلی برای کاهش رنج بیمار ارائه می‌شود."),
                Q("خانواده چه نقشی دارد؟", "حمایت و همراهی خانواده بخش مهمی از مراقبت تسکینی است و آموزش می‌بیند.")
            }));

        Add("home-medical-services", new AdCategorySeedContent(
            "خدمات پزشکی در منزل | سالمندیار",
            "مجموعهٔ خدمات پزشکی و پرستاری در منزل برای سالمند و بیمار. دریافت خدمات درمانی در منزل در سالمندیار.",
            "خدمات پزشکی در منزل",
            "خدمات پزشکی در منزل",
            "این دسته مجموعهٔ کامل خدمات پزشکی و پرستاری در منزل را گردآوری می‌کند تا سالمندان و بیماران بدون رفت‌وآمد، خدمات موردنیاز خود را دریافت کنند.",
            new[]
            {
                H("خدمات قابل دریافت", "ویزیت، تزریقات، سرم‌تراپی، پانسمان، سونداژ، آزمایش، فیزیوتراپی و پایش بیمار از خدمات این دسته است."),
                H("مزیت دریافت یکپارچه", "با انتخاب خدمات در منزل، هماهنگی میان خدمت‌دهندگان ساده‌تر و مراقبت بیمار پیوسته‌تر می‌شود.")
            },
            null,
            new[]
            {
                Q("چطور خدمت مناسب را انتخاب کنم؟", "بر اساس نیاز بیمار دستهٔ مربوطه را انتخاب و جزئیات را در درخواست بنویسید."),
                Q("امکان دریافت خدمات ترکیبی وجود دارد؟", "بله، می‌توانید چند خدمت را جداگانه درخواست کنید."),
                Q("هزینه‌ها چگونه اعلام می‌شود؟", "پیش از ارائهٔ خدمت و بر اساس نوع و شرایط، هزینه اعلام می‌شود.")
            }));

        // ===== دستهٔ اصلی: تجهیزات و ملزومات پزشکی =====
        Add("equipment", new AdCategorySeedContent(
            "تجهیزات و ملزومات پزشکی | خرید، فروش و اجاره | سالمندیار",
            "خرید، فروش و اجارهٔ تجهیزات و ملزومات پزشکی و مراقبتی: تخت بیمارستانی، ویلچر، اکسیژن‌ساز و تشک مواج در سالمندیار.",
            "تجهیزات و ملزومات پزشکی",
            "اجاره و خرید تجهیزات پزشکی",
            "در این دسته می‌توانید تجهیزات و ملزومات پزشکی و مراقبتی موردنیاز سالمند و بیمار را به‌صورت خرید یا اجاره پیدا کنید؛ از تخت بیمارستانی و ویلچر تا اکسیژن‌ساز و تشک مواج.",
            new[]
            {
                H("چه تجهیزاتی عرضه می‌شود؟", "تخت بیمارستانی، ویلچر، واکر، اکسیژن‌ساز، تشک مواج، عصا، تجهیزات توان‌بخشی و ملزومات مصرفی از اقلام پرکاربرد این دسته است."),
                H("خرید یا اجاره؟", "برای تجهیزاتی که در دورهٔ محدود نقاهت استفاده می‌شوند، اجاره اقتصادی‌تر است و برای نیاز بلندمدت، خرید به‌صرفه‌تر خواهد بود."),
                H("نکات انتخاب تجهیزات", "تناسب اندازه، کیفیت ساخت، گارانتی، خدمات پس از فروش و شرایط بهداشتی (برای اقلام اجاره‌ای) را پیش از انتخاب بررسی کنید.")
            },
            "پیش از خرید یا اجاره، نیاز سالمند و فضای منزل را در نظر بگیرید و شرایط بهداشتی و گارانتی تجهیزات دست‌دوم را دقیق بررسی کنید.",
            new[]
            {
                Q("اجارهٔ تجهیزات پزشکی مقرون‌به‌صرفه است؟", "برای دوره‌های کوتاه‌مدت مانند نقاهت پس از عمل، اجاره اقتصادی‌تر از خرید است."),
                Q("تجهیزات اجاره‌ای ضدعفونی می‌شوند؟", "تأمین‌کنندگان معتبر تجهیزات اجاره‌ای را پیش از تحویل ضدعفونی می‌کنند؛ این موضوع را پیش از اجاره بپرسید."),
                Q("امکان تحویل در منزل وجود دارد؟", "بسیاری از تأمین‌کنندگان امکان تحویل و نصب در منزل را فراهم می‌کنند."),
                Q("گارانتی تجهیزات نو چقدر است؟", "بسته به محصول و تأمین‌کننده متفاوت است و در آگهی ذکر می‌شود."),
                Q("برای اجاره ودیعه لازم است؟", "برخی تأمین‌کنندگان ودیعهٔ بازگشت‌پذیر دریافت می‌کنند.")
            }));

        Add("medical-equipment-sale", new AdCategorySeedContent(
            "فروش تجهیزات پزشکی | سالمندیار",
            "آگهی‌های فروش تجهیزات پزشکی و مراقبتی نو و کارکرده. خرید تجهیزات پزشکی از فروشندگان معتبر در سالمندیار.",
            "فروش تجهیزات پزشکی",
            "فروش تجهیزات پزشکی",
            "در این دسته فروشندگان تجهیزات پزشکی و مراقبتی، محصولات خود را برای سالمندان، بیماران و مراکز درمانی عرضه می‌کنند.",
            new[]
            {
                H("محصولات پرعرضه", "تخت بیمارستانی، ویلچر، واکر، عصا، تشک مواج و تجهیزات مراقبتی از محصولات پرعرضه در این دسته است."),
                H("نکات خرید", "مشخصات فنی، گارانتی، خدمات پس از فروش و مطابقت محصول با نیاز بیمار را پیش از خرید بررسی کنید.")
            },
            null,
            new[]
            {
                Q("امکان خرید اقساطی وجود دارد؟", "برخی فروشندگان امکان خرید اقساطی فراهم می‌کنند و در آگهی ذکر می‌شود."),
                Q("ارسال به شهرهای دیگر انجام می‌شود؟", "بسیاری از فروشندگان امکان ارسال به سراسر کشور را دارند."),
                Q("تجهیزات کارکرده هم فروخته می‌شود؟", "بله، در برخی آگهی‌ها تجهیزات کارکرده نیز عرضه می‌شود.")
            }));

        Add("medical-equipment-purchase", new AdCategorySeedContent(
            "خرید تجهیزات پزشکی | سالمندیار",
            "آگهی‌های خرید تجهیزات پزشکی و درخواست خرید اقلام مراقبتی. اعلام نیاز به تجهیزات در سالمندیار.",
            "خرید تجهیزات پزشکی",
            "خرید تجهیزات پزشکی",
            "این دسته برای اعلام نیاز به خرید تجهیزات پزشکی و ملزومات مراقبتی است؛ مراکز درمانی و خانواده‌ها می‌توانند درخواست خرید خود را ثبت کنند.",
            new[]
            {
                H("کاربرد این دسته", "اعلام نیاز به خرید انبوه تجهیزات برای مراکز درمانی، یا خرید تک‌قلم برای منزل در این دسته انجام می‌شود."),
                H("نکات ثبت درخواست خرید", "نوع، تعداد، مشخصات فنی و بودجهٔ موردنظر را ذکر کنید تا فروشندگان پیشنهاد دقیق‌تری ارائه دهند.")
            },
            null,
            new[]
            {
                Q("ثبت درخواست خرید هزینه دارد؟", "ثبت درخواست پایه رایگان است."),
                Q("امکان خرید عمده وجود دارد؟", "بله، برای مراکز درمانی خرید عمده قابل درخواست است."),
                Q("چند پیشنهاد دریافت می‌کنم؟", "فروشندگان مرتبط با نیاز شما می‌توانند پیشنهاد خود را ارائه دهند.")
            }));

        Add("hospital-bed-rental", new AdCategorySeedContent(
            "اجاره تخت بیمارستانی | سالمندیار",
            "اجارهٔ تخت بیمارستانی سه‌شکن و الکتریکی برای منزل. اجاره تخت بیمارستانی در سالمندیار.",
            "اجاره تخت بیمارستانی",
            "اجاره تخت بیمارستانی",
            "اجارهٔ تخت بیمارستانی برای سالمندان و بیماران کم‌تحرک، امکان مراقبت راحت‌تر در منزل را فراهم می‌کند؛ این دسته ویژهٔ اجارهٔ تخت است.",
            new[]
            {
                H("انواع تخت بیمارستانی", "تخت‌های سه‌شکن، پنج‌شکن و الکتریکی برای جابه‌جایی راحت‌تر بیمار و تسهیل مراقبت در منزل مناسب است."),
                H("ملاحظات اجاره", "طول مدت اجاره، هزینهٔ حمل و نصب، شرایط بهداشتی و تعمیر در دورهٔ اجاره را پیش از توافق بررسی کنید.")
            },
            null,
            new[]
            {
                Q("هزینهٔ اجاره تخت بیمارستانی چقدر است؟", "بر اساس نوع تخت و مدت اجاره متفاوت است."),
                Q("نصب تخت در منزل انجام می‌شود؟", "بسیاری از تأمین‌کنندگان حمل و نصب را ارائه می‌دهند."),
                Q("تخت‌ها ضدعفونی می‌شوند؟", "تأمین‌کنندگان معتبر تخت را پیش از تحویل ضدعفونی می‌کنند.")
            }));

        Add("oxygen-concentrator-rental", new AdCategorySeedContent(
            "اجاره اکسیژن‌ساز | سالمندیار",
            "اجارهٔ اکسیژن‌ساز خانگی و پرتابل برای بیماران تنفسی. اجاره اکسیژن‌ساز در سالمندیار.",
            "اجاره اکسیژن‌ساز",
            "اجاره اکسیژن‌ساز",
            "برای بیماران با مشکلات تنفسی و سالمندان نیازمند اکسیژن، اجارهٔ اکسیژن‌ساز خانگی گزینه‌ای اقتصادی و ضروری است.",
            new[]
            {
                H("انواع اکسیژن‌ساز", "اکسیژن‌ساز خانگی، پرتابل و کپسول اکسیژن بسته به میزان نیاز بیمار ارائه می‌شود."),
                H("تنظیم دبی اکسیژن", "میزان دبی اکسیژن باید دقیقاً بر اساس تجویز پزشک تنظیم شود؛ تنظیم نادرست می‌تواند خطرناک باشد.")
            },
            null,
            new[]
            {
                Q("اکسیژن‌ساز چطور کار می‌کند؟", "با تغلیظ اکسیژن هوا، اکسیژن با غلظت بالا را برای تنفس بیمار فراهم می‌کند."),
                Q("مصرف برق آن زیاد است؟", "مصرف برق اکسیژن‌ساز خانگی معمولاً معقول است اما به‌طور مداوم کار می‌کند."),
                Q("برای سفر هم مناسب است؟", "برای سفر معمولاً اکسیژن‌ساز پرتابل یا کپسول توصیه می‌شود.")
            }));

        Add("wheelchair-rental", new AdCategorySeedContent(
            "اجاره ویلچر | سالمندیار",
            "اجارهٔ ویلچر تاشو، ویلچر برقی و واکر برای سالمند و بیمار. اجاره ویلچر در سالمندیار.",
            "اجاره ویلچر",
            "اجاره ویلچر",
            "اجارهٔ ویلچر برای دورهٔ نقاهت یا استفادهٔ موقت، راهکاری مقرون‌به‌صرفه برای جابه‌جایی سالمند و بیمار است.",
            new[]
            {
                H("انواع ویلچر", "ویلچر تاشو دستی، ویلچر برقی، ویلچر حمام و ویلچر مخصوص بیماران از گزینه‌های موجود است."),
                H("نکات انتخاب ویلچر", "عرض صندلی، وزن بیمار، اندازهٔ چرخ‌ها و ابعاد درب‌های منزل را در انتخاب ویلچر در نظر بگیرید.")
            },
            null,
            new[]
            {
                Q("هزینهٔ اجاره ویلچر چقدر است؟", "بسته به نوع ویلچر (دستی یا برقی) و مدت اجاره متفاوت است."),
                Q("ویلچر برقی برای منزل مناسب است؟", "برای مسیرهای هموار مناسب است اما در فضاهای تنگ ممکن است دستی راحت‌تر باشد."),
                Q("ویلچر حمام هم اجاره داده می‌شود؟", "بله، ویلچر مخصوص حمام نیز معمولاً موجود است.")
            }));

        Add("anti-bedsore-mattress-rental", new AdCategorySeedContent(
            "اجاره تشک مواج | سالمندیار",
            "اجارهٔ تشک مواج ضد زخم فشاری برای بیماران کم‌تحرک. اجاره تشک مواج در سالمندیار.",
            "اجاره تشک مواج",
            "اجاره تشک مواج",
            "تشک مواج با تغییر مداوم نقاط فشار، خطر زخم بستر را در بیماران کم‌تحرک به‌شکل چشمگیری کاهش می‌دهد و برای دورهٔ بستری در منزل ضروری است.",
            new[]
            {
                H("نقش تشک مواج در پیشگیری از زخم", "بیماران بستری و کم‌تحرک در معرض زخم فشاری هستند؛ تشک مواج با توزیع فشار، این خطر را کاهش می‌دهد."),
                H("ملاحظات استفاده", "تنظیم صحیح فشار، نگهداری منظم و رعایت نظافت رویهٔ تشک برای عملکرد مؤثر اهمیت دارد.")
            },
            null,
            new[]
            {
                Q("تشک مواج چه تفاوتی با تشک معمولی دارد؟", "سلول‌های متحرک آن فشار را مداوم جابه‌جا می‌کنند و از زخم بستر پیشگیری می‌کنند."),
                Q("برای همهٔ بیماران لازم است؟", "برای بیماران کم‌تحرک و بستری طولانی‌مدت توصیه می‌شود."),
                Q("هزینهٔ اجاره چقدر است؟", "بر اساس نوع تشک و مدت اجاره متفاوت است.")
            }));

        Add("rehabilitation-equipment", new AdCategorySeedContent(
            "تجهیزات توان‌بخشی | سالمندیار",
            "خرید و اجارهٔ تجهیزات توان‌بخشی و فیزیوتراپی خانگی. تجهیزات بازتوانی در سالمندیار.",
            "تجهیزات توان‌بخشی",
            "تجهیزات توان‌بخشی",
            "تجهیزات توان‌بخشی به سالمندان و بیماران کمک می‌کند تمرین‌های بازتوانی را در منزل و به‌صورت منظم انجام دهند.",
            new[]
            {
                H("اقلام رایج", "پارالل بار، تراکشن، توپ‌های تعادلی، وزنه‌های تمرینی و وسایل کمک‌حرکتی از اقلام پرکاربرد توان‌بخشی است."),
                H("اهمیت تمرین خانگی", "تداوم تمرین بین جلسات فیزیوتراپی، سرعت بازیابی حرکتی را افزایش می‌دهد.")
            },
            null,
            new[]
            {
                Q("آیا تجهیزات توان‌بخشی برای منزل مناسب است؟", "بله، بسیاری از اقلام به‌صورت خانگی و قابل استفاده در فضای محدود طراحی شده‌اند."),
                Q("چه تجهیزاتی برای سالمند مناسب‌تر است؟", "بسته به برنامهٔ درمانی که فیزیوتراپیست تعیین می‌کند متفاوت است."),
                Q("امکان اجاره وجود دارد؟", "بله، برخی تجهیزات قابل اجاره هستند.")
            }));

        Add("home-care-equipment", new AdCategorySeedContent(
            "تجهیزات مراقبت در منزل | سالمندیار",
            "خرید و اجارهٔ تجهیزات مراقبت از سالمند و بیمار در منزل. تجهیزات مراقبتی خانگی در سالمندیار.",
            "تجهیزات مراقبت در منزل",
            "تجهیزات مراقبت در منزل",
            "تجهیزات مراقبت در منزل شامل اقلامی است که مراقبت از سالمند و بیمار را در خانه ایمن‌تر و راحت‌تر می‌کند.",
            new[]
            {
                H("اقلام پرکاربرد", "دستگیرهٔ حمام، صندلی حمام، تشک ضد زخم، تخت، ویلچر و وسایل کمک‌حرکتی از اقلام اصلی این دسته است."),
                H("ایمن‌سازی منزل", "نصب دستگیره، رفع موانع حرکتی و استفاده از وسایل کمک‌حرکتی، خطر زمین‌خوردن سالمند را کاهش می‌دهد.")
            },
            null,
            new[]
            {
                Q("برای ایمن‌سازی منزل از کجا شروع کنم؟", "از سرویس بهداشتی و مسیرهای رفت‌وآمد و با نصب دستگیره و رفع موانع."),
                Q("تجهیزات را می‌توان اجاره کرد؟", "برخی اقلام مانند تخت و ویلچر قابل اجاره هستند."),
                Q("چه تجهیزاتی برای سالمند کم‌تحرک لازم است؟", "تشک مواج، تخت مناسب و وسایل کمک‌حرکتی بیشترین کاربرد را دارند.")
            }));

        Add("medical-consumables", new AdCategorySeedContent(
            "ملزومات مصرفی پزشکی | سالمندیار",
            "خرید ملزومات و لوازم مصرفی پزشکی و مراقبتی مانند پانسمان، پوشک، سرنگ و محلول‌های ضدعفونی. ملزومات مصرفی در سالمندیار.",
            "ملزومات مصرفی پزشکی",
            "ملزومات مصرفی پزشکی",
            "ملزومات مصرفی پزشکی اقلام پرمصرف مراقبت از سالمند و بیمار هستند که تأمین منظم آن‌ها بخش مهمی از مراقبت خانگی است.",
            new[]
            {
                H("اقلام پرکاربرد", "پانسمان و چسب زخم، پوشک، پد، سرنگ، محلول‌های ضدعفونی و اقلام بهداشتی از پرکاربردترین ملزومات مصرفی است."),
                H("تأمین منظم", "برای بیماران بستری در منزل، تأمین دوره‌ای و انبوه ملزومات مصرفی بسیار مقرون‌به‌صرفه‌تر و کم‌دغدغه‌تر است.")
            },
            null,
            new[]
            {
                Q("امکان خرید عمده وجود دارد؟", "بله، برای مراکز و مصرف طولانی‌مدت، خرید عمده مناسب‌تر است."),
                Q("کیفیت اقلام چگونه تأمین می‌شود؟", "توصیه می‌شود اقلام را از فروشندگان معتبر با تأییدیهٔ بهداشت تهیه کنید."),
                Q("ارسال سریع دارید؟", "بسیاری از فروشندگان ارسال سریع به شهرهای مختلف دارند.")
            }));

        // ===== دستهٔ اصلی: همکاری و مشارکت =====
        Add("cooperation", new AdCategorySeedContent(
            "همکاری، نمایندگی و معرفی مراکز سلامت | سالمندیار",
            "فرصت‌های همکاری، نمایندگی و معرفی مراکز و کسب‌وکارهای حوزه سلامت و سالمندی. همکاری در سالمندیار.",
            "همکاری و مشارکت در حوزه سلامت و سالمندی",
            "همکاری و نمایندگی حوزه سلامت",
            "در این دسته فرصت‌های همکاری، نمایندگی، مشارکت تجاری و معرفی مراکز درمانی و کسب‌وکارهای حوزه سلامت و سالمندی گردآوری می‌شود.",
            new[]
            {
                H("انواع فرصت‌های همکاری", "همکاری با مراکز پرستاری، کلینیک‌ها، بیمارستان‌ها، پزشکان، پرستاران و شرکت‌های تجهیزات پزشکی از رایج‌ترین قالب‌های همکاری است."),
                H("نمایندگی و مشارکت تجاری", "درخواست نمایندگی و مشارکت تجاری در حوزه سلامت برای مجموعه‌هایی که به‌دنبال گسترش فعالیت خود هستند، در این دسته قابل پیگیری است."),
                H("معرفی مراکز", "مراکز درمانی و خدماتی سالمندی می‌توانند مرکز خود را معرفی کنند تا کاربران بیشتری آن‌ها را بشناسند.")
            },
            "برای همکاری مؤثر، هدف، دامنهٔ فعالیت، منطقه و شرایط موردنظر را شفاف شرح دهید تا پیشنهادهای مرتبط دریافت کنید.",
            new[]
            {
                Q("انواع همکاری در سالمندیار چیست؟", "همکاری خدمات، نمایندگی، مشارکت تجاری و معرفی مرکز از رایج‌ترین انواع همکاری است."),
                Q("برای ثبت فرصت همکاری چه اطلاعاتی لازم است؟", "معرفی مجموعه، نوع همکاری موردنظر، منطقهٔ فعالیت و شرایط پیشنهادی."),
                Q("آیا همکاری برای مراکز شهرهای کوچک هم ممکن است؟", "بله، فرصت‌های همکاری در سطح شهرهای مختلف قابل ثبت است."),
                Q("معرفی مرکز چه مزیتی دارد؟", "معرفی مرکز باعث دیده‌شدن بیشتر در میان کاربران جست‌وجوکنندهٔ خدمات سالمندی می‌شود."),
                Q("آیا سالمندیار اعتبارسنجی مراکز را انجام می‌دهد؟", "آگهی‌ها بررسی می‌شوند اما توصیه می‌شود پیش از همکاری، مجوزها و مدارک مجموعه را مستقیم بررسی کنید.")
            }));

        Add("nursing-center-cooperation", new AdCategorySeedContent(
            "همکاری با مراکز پرستاری | سالمندیار",
            "فرصت‌های همکاری با مراکز پرستاری و مراقبت در منزل. جذب نیرو و مشارکت مراکز پرستاری در سالمندیار.",
            "همکاری با مراکز پرستاری",
            "همکاری با مراکز پرستاری",
            "این دسته برای مراکز پرستاری و سرویس‌های مراقبت در منزل ایجاد شده است تا فرصت‌های همکاری، جذب نیرو و مشارکت خود را منتشر کنند.",
            new[]
            {
                H("زمینه‌های همکاری", "جذب پرستار و مراقب، همکاری خدمات مراقبتی، ارجاع متقابل بیمار و مشارکت در پوشش مناطق مختلف از زمینه‌های رایج است."),
                H("برای مراکز پرستاری", "با ثبت فرصت همکاری، مرکز شما در دسترس پرستاران و مجموعه‌های همکار بیشتری قرار می‌گیرد.")
            },
            null,
            new[]
            {
                Q("همکاری مراکز پرستاری شامل چه می‌شود؟", "از جذب نیروی پرستاری تا همکاری در ارائهٔ خدمات مراقبت در منزل."),
                Q("آیا امکان ارجاع بیمار بین مراکز وجود دارد؟", "بله، همکاری متقابل و ارجاع از زمینه‌های رایج همکاری است."),
                Q("برای ثبت همکاری چه مدرکی لازم است؟", "معرفی مجموعه و مجوزهای فعالیت به اعتماد بیشتر کمک می‌کند.")
            }));

        Add("clinic-cooperation", new AdCategorySeedContent(
            "همکاری با کلینیک‌ها | سالمندیار",
            "فرصت‌های همکاری و مشارکت با کلینیک‌های درمانی. جذب خدمات و همکاری کلینیک در سالمندیار.",
            "همکاری با کلینیک‌ها",
            "همکاری با کلینیک‌ها",
            "کلینیک‌ها می‌توانند از طریق این دسته فرصت‌های همکاری در حوزهٔ خدمات، نیروی انسانی، جذب بیمار و معرفی خدمات خود را منتشر کنند.",
            new[]
            {
                H("فرصت‌های همکاری کلینیک‌ها", "همکاری با پزشکان و متخصصان، معرفی خدمات کلینیک، مشارکت در ارجاع بیمار و تأمین تجهیزات از زمینه‌های اصلی است."),
                H("مزایای معرفی کلینیک", "معرفی و دیده‌شدن کلینیک، جذب مراجعان محلی و گسترش همکاری‌های حرفه‌ای را آسان‌تر می‌کند.")
            },
            null,
            new[]
            {
                Q("کلینیک‌ها با چه هدفی همکاری می‌کنند؟", "جذب بیمار، همکاری با متخصصان و معرفی خدمات."),
                Q("آیا معرفی کلینیک رایگان است؟", "ثبت پایه رایگان است و امکانات معرفی بیشتر نیز وجود دارد."),
                Q("همکاری با کلینیک‌های شهرستان‌ها ممکن است؟", "بله، در همهٔ شهرها قابل ثبت است.")
            }));

        Add("hospital-cooperation", new AdCategorySeedContent(
            "همکاری با بیمارستان‌ها | سالمندیار",
            "فرصت‌های همکاری و تأمین نیرو برای بیمارستان‌ها. همکاری بیمارستانی در سالمندیار.",
            "همکاری با بیمارستان‌ها",
            "همکاری با بیمارستان‌ها",
            "بیمارستان‌ها می‌توانند فرصت‌های همکاری در حوزهٔ تأمین نیرو، خدمات پشتیبان و مشارکت حرفه‌ای را در این دسته منتشر کنند.",
            new[]
            {
                H("زمینه‌های همکاری", "تأمین نیروی درمانی و پشتیبان، همکاری با شرکت‌های تجهیزات، خدمات پشتیبانی و مشارکت در برنامه‌های درمانی از زمینه‌های اصلی است."),
                H("برای مجموعه‌های خدماتی", "شرکت‌ها و مراکزی که می‌توانند به بیمارستان خدمات یا نیرو ارائه دهند، می‌توانند فرصت‌های همکاری خود را ثبت کنند.")
            },
            null,
            new[]
            {
                Q("بیمارستان‌ها چه نوع همکاری‌ای پیشنهاد می‌دهند؟", "از تأمین نیرو تا خدمات پشتیبان و تأمین تجهیزات."),
                Q("آیا همکاری بلندمدت هم وجود دارد؟", "بله، بسیاری از همکاری‌ها بلندمدت و قراردادی است."),
                Q("چگونه نیروی مناسب جذب می‌شود؟", "از طریق آگهی‌های استخدام و فرصت‌های همکاری قابل پیگیری است.")
            }));

        Add("physician-cooperation", new AdCategorySeedContent(
            "همکاری با پزشکان | سالمندیار",
            "فرصت‌های همکاری با پزشکان عمومی و متخصص. مشارکت حرفه‌ای پزشکان در سالمندیار.",
            "همکاری با پزشکان",
            "همکاری با پزشکان",
            "این دسته برای همکاری حرفه‌ای با پزشکان و هماهنگی ارائهٔ خدمات مشترک درمانی و مراقبتی طراحی شده است.",
            new[]
            {
                H("قالب‌های همکاری", "ویزیت در منزل، همکاری با مراکز مراقبتی، مشاورهٔ تخصصی و پروژه‌های درمانی از قالب‌های رایج همکاری با پزشکان است."),
                H("برای پزشکان", "با مشخص‌کردن تخصص، شهر و نوع همکاری می‌توانید فرصت‌های متناسب را دریافت کنید.")
            },
            null,
            new[]
            {
                Q("همکاری پزشکان در چه حوزه‌ای است؟", "ویزیت، مشاوره و همکاری با مراکز مراقبتی سالمندان."),
                Q("آیا همکاری غیرحضوری هم ممکن است؟", "بله، مشاورهٔ غیرحضوری نیز قابل تعریف است."),
                Q("برای همکاری، معرفی تخصص لازم است؟", "بله، ذکر تخصص و سابقه به اعتماد بیشتر کمک می‌کند.")
            }));

        Add("nurse-cooperation", new AdCategorySeedContent(
            "همکاری با پرستاران | سالمندیار",
            "فرصت‌های همکاری با پرستاران و مراکز پرستاری. مدیریت همکاری پرستاری در سالمندیار.",
            "همکاری با پرستاران",
            "همکاری با پرستاران",
            "این دسته برای مدیریت همکاری سازمان‌یافته با پرستاران و ایجاد ارتباط پایدار میان مراکز و نیروهای پرستاری طراحی شده است.",
            new[]
            {
                H("اهداف همکاری", "تشکیل تیم پرستاری، پوشش شیفت‌ها، ارجاع پرستار به مراکز و همکاری بلندمدت از اهداف اصلی است."),
                H("برای پرستاران", "پرستاران می‌توانند با تکمیل پروفایل و سابقه، فرصت‌های همکاری متناسب را دریافت کنند.")
            },
            null,
            new[]
            {
                Q("همکاری با پرستاران برای مراکز چیست؟", "تأمین پایدار نیروی پرستاری و همکاری بلندمدت."),
                Q("آیا پرستاران آزاد می‌توانند همکاری کنند؟", "بله، پرستاران مستقل و مراکز هر دو می‌توانند همکاری خود را اعلام کنند."),
                Q("برای همکاری چه اطلاعاتی لازم است؟", "مدرک، سابقه و حوزهٔ تخصصی پرستار.")
            }));

        Add("medical-equipment-company-cooperation", new AdCategorySeedContent(
            "همکاری با شرکت‌های تجهیزات پزشکی | سالمندیار",
            "فرصت‌های همکاری و نمایندگی شرکت‌های تجهیزات پزشکی. مشارکت تجهیزات پزشکی در سالمندیار.",
            "همکاری با شرکت‌های تجهیزات پزشکی",
            "همکاری با شرکت‌های تجهیزات پزشکی",
            "شرکت‌های تجهیزات پزشکی می‌توانند فرصت‌های نمایندگی، توزیع و همکاری با مراکز درمانی را در این دسته منتشر کنند.",
            new[]
            {
                H("فرصت‌های همکاری", "نمایندگی فروش، توزیع تجهیزات، تأمین برای مراکز درمانی و همکاری خدماتی-فنی از زمینه‌های اصلی است."),
                H("برای شرکت‌ها", "با معرفی محصولات و شرایط همکاری، دسترسی به مراکز و مشتریان بیشتر فراهم می‌شود.")
            },
            null,
            new[]
            {
                Q("نمایندگی تجهیزات پزشکی چگونه است؟", "با توافق شرکت و نماینده، شرایط فروش و توزیع در منطقهٔ مشخص تعیین می‌شود."),
                Q("آیا همکاری فنی و خدمات پس از فروش هم وجود دارد؟", "بله، همکاری در خدمات فنی و تعمیرات نیز رایج است."),
                Q("برای نمایندگی چه شرایطی لازم است؟", "شرایط بسته به هر شرکت متفاوت است و در آگهی ذکر می‌شود.")
            }));

        Add("agency-request", new AdCategorySeedContent(
            "درخواست نمایندگی | سالمندیار",
            "ثبت درخواست نمایندگی و عاملیت خدمات حوزه سلامت. دریافت نمایندگی در سالمندیار.",
            "درخواست نمایندگی",
            "درخواست نمایندگی",
            "این دسته برای اعلام درخواست نمایندگی و عاملیت خدمات حوزهٔ سلامت و سالمندی طراحی شده است تا مجموعه‌ها و افراد علاقه‌مند به نمایندگی، درخواست خود را ثبت کنند.",
            new[]
            {
                H("انواع نمایندگی", "نمایندگی فروش تجهیزات، نمایندگی خدمات مراقبتی و عاملیت معرفی خدمات از رایج‌ترین انواع است."),
                H("ثبت درخواست", "منطقهٔ فعالیت، ظرفیت و تجربهٔ خود را در درخواست ذکر کنید تا صاحب برند بتواند بررسی دقیق‌تری انجام دهد.")
            },
            null,
            new[]
            {
                Q("برای نمایندگی چه مدارکی لازم است؟", "بسته به نوع نمایندگی متفاوت است و معمولاً مجوز کسب‌وکار کمک‌کننده است."),
                Q("آیا نمایندگی محدود به یک شهر است؟", "معمولاً منطقهٔ فعالیت مشخص می‌شود و در آگهی ذکر می‌گردد."),
                Q("درآمد نمایندگی چگونه است؟", "بر اساس قرارداد و درصد سود فروش یا خدمات تعیین می‌شود.")
            }));

        Add("health-business-partnership", new AdCategorySeedContent(
            "مشارکت تجاری در حوزه سلامت | سالمندیار",
            "فرصت‌های مشارکت تجاری و سرمایه‌گذاری در کسب‌وکارهای حوزه سلامت. مشارکت در سالمندیار.",
            "مشارکت تجاری حوزه سلامت",
            "مشارکت تجاری در حوزه سلامت",
            "این دسته برای گسترش کسب‌وکارهای حوزهٔ سلامت از طریق مشارکت تجاری، سرمایه‌گذاری و همکاری راهبردی طراحی شده است.",
            new[]
            {
                H("قالب‌های مشارکت", "مشارکت سرمایه‌ای، همکاری در راه‌اندازی شعبه، مشارکت در بازاریابی و توسعهٔ خدمات از قالب‌های رایج است."),
                H("نکات مهم", "اهداف، سهم‌ها، تعهدات و نحوهٔ تقسیم درآمد را پیش از هر توافق مکتوب مشخص کنید.")
            },
            null,
            new[]
            {
                Q("مشارکت تجاری چه هدفی دارد؟", "توسعهٔ کسب‌وکار و ورود به بازارهای جدید با همکاری شرکای معتبر."),
                Q("چه افرادی می‌توانند درخواست دهند؟", "مجموعه‌ها و فعالان حوزهٔ سلامت که به دنبال مشارکت هستند."),
                Q("آیا مشارکت نیاز به قرارداد دارد؟", "بله، توصیه می‌شود توافق به‌صورت مکتوب و شفاف انجام شود.")
            }));

        Add("nursing-center-introduction", new AdCategorySeedContent(
            "معرفی مرکز پرستاری | سالمندیار",
            "معرفی مراکز پرستاری و خدمات مراقبت در منزل. ثبت معرفی مرکز پرستاری در سالمندیار.",
            "معرفی مرکز پرستاری",
            "معرفی مرکز پرستاری",
            "مراکز پرستاری می‌توانند از طریق این دسته مرکز و خدمات خود را معرفی کنند تا خانواده‌ها و بیماران بیشتری آن‌ها را بشناسند.",
            new[]
            {
                H("چه چیزی معرفی می‌شود؟", "حوزهٔ خدمات، منطقهٔ پوشش، تیم پرستاری، سابقهٔ فعالیت و امکانات مرکز از موارد قابل معرفی است."),
                H("مزایای معرفی", "معرفی درست و شفاف، اعتماد کاربران را جلب و شانس انتخاب مرکز شما را افزایش می‌دهد.")
            },
            null,
            new[]
            {
                Q("معرفی مرکز پرستاری چه مزیتی دارد؟", "دیده‌شدن بیشتر در میان کاربران جست‌وجوکنندهٔ خدمات پرستاری."),
                Q("چه اطلاعاتی در معرفی ذکر شود؟", "حوزهٔ خدمات، منطقهٔ پوشش و سابقهٔ مرکز."),
                Q("آیا معرفی رایگان است؟", "ثبت معرفی پایه رایگان است.")
            }));

        Add("elderly-care-center-introduction", new AdCategorySeedContent(
            "معرفی مرکز مراقبت سالمندان | سالمندیار",
            "معرفی خانه‌ها و مراکز مراقبت از سالمندان. ثبت معرفی مرکز مراقبت در سالمندیار.",
            "معرفی مرکز مراقبت سالمندان",
            "معرفی مرکز مراقبت سالمندان",
            "خانه‌ها و مراکز نگهداری و مراقبت از سالمندان می‌توانند از طریق این دسته مرکز و امکانات خود را به خانواده‌ها معرفی کنند.",
            new[]
            {
                H("اطلاعات قابل معرفی", "ظرفیت، امکانات اقامتی، خدمات درمانی و پرستاری، منطقه و شرایط پذیرش از موارد مهم معرفی است."),
                H("برای خانواده‌ها", "پیش از انتخاب مرکز، بازدید حضوری و بررسی مجوز و شرایط بهداشتی توصیه می‌شود.")
            },
            null,
            new[]
            {
                Q("چه معیارهایی برای انتخاب مرکز مهم است؟", "مجوز فعالیت، وضعیت بهداشتی، امکانات و کیفیت مراقبت."),
                Q("امکان بازدید قبلی وجود دارد؟", "بله، پیش از پذیرش توصیه می‌شود از مرکز بازدید کنید."),
                Q("معرفی مرکز هزینه دارد؟", "ثبت معرفی پایه رایگان است.")
            }));

        Add("clinic-introduction", new AdCategorySeedContent(
            "معرفی کلینیک | سالمندیار",
            "معرفی کلینیک‌ها و خدمات درمانی آن‌ها. ثبت معرفی کلینیک در سالمندیار.",
            "معرفی کلینیک",
            "معرفی کلینیک",
            "کلینیک‌های درمانی می‌توانند از این دسته برای معرفی خدمات، تخصص‌ها و امکانات خود به کاربران جست‌وجوکنندهٔ خدمات استفاده کنند.",
            new[]
            {
                H("چه اطلاعاتی معرفی شود؟", "تخصص‌ها، پزشکان، ساعات کاری، خدمات و موقعیت مکانی کلینیک از موارد کلیدی معرفی است."),
                H("برای کاربران", "پیش از مراجعه، تخصص و ساعات کاری کلینیک را بررسی و در صورت نیاز نوبت بگیرید.")
            },
            null,
            new[]
            {
                Q("معرفی کلینیک شامل چه خدماتی است؟", "معرفی تخصص‌ها، پزشکان و خدمات کلینیک."),
                Q("آیا معرفی باعث جذب بیمار می‌شود؟", "بله، معرفی درست به دیده‌شدن و جذب مراجعان کمک می‌کند."),
                Q("هزینهٔ معرفی چقدر است؟", "ثبت معرفی پایه رایگان است.")
            }));

        Add("physiotherapy-center-introduction", new AdCategorySeedContent(
            "معرفی مرکز فیزیوتراپی | سالمندیار",
            "معرفی مراکز فیزیوتراپی و خدمات توان‌بخشی. ثبت معرفی مرکز فیزیوتراپی در سالمندیار.",
            "معرفی مرکز فیزیوتراپی",
            "معرفی مرکز فیزیوتراپی",
            "مراکز فیزیوتراپی می‌توانند خدمات، تجهیزات و تخصص‌های خود را در این دسته معرفی کنند تا بیماران نیازمند توان‌بخشی آن‌ها را پیدا کنند.",
            new[]
            {
                H("اطلاعات معرفی", "حوزه‌های تخصصی فیزیوتراپی، تجهیزات، تیم درمانی و منطقه از موارد مهم معرفی است."),
                H("برای بیماران", "پیش از انتخاب مرکز، تجربه و تخصص تیم فیزیوتراپی در بیماری موردنظر خود را بررسی کنید.")
            },
            null,
            new[]
            {
                Q("معرفی مرکز فیزیوتراپی چه مزیتی دارد؟", "دیده‌شدن بیشتر و جذب بیماران نیازمند توان‌بخشی."),
                Q("چه تخصص‌هایی معرفی شود؟", "توان‌بخشی سالمندان، پس از سکته و ورزشی از تخصص‌های پرتقاضا است."),
                Q("امکان معرفی خدمات در منزل وجود دارد؟", "بله، اگر مرکز خدمات در منزل ارائه می‌دهد می‌تواند ذکر کند.")
            }));

        Add("rehabilitation-center-introduction", new AdCategorySeedContent(
            "معرفی مرکز توان‌بخشی | سالمندیار",
            "معرفی مراکز توان‌بخشی و خدمات بازتوانی. ثبت معرفی مرکز توان‌بخشی در سالمندیار.",
            "معرفی مرکز توان‌بخشی",
            "معرفی مرکز توان‌بخشی",
            "مراکز توان‌بخشی می‌توانند خدمات خود در حوزهٔ بازتوانی حرکتی، گفتاری و شناختی را در این دسته معرفی کنند.",
            new[]
            {
                H("خدمات قابل معرفی", "فیزیوتراپی، کاردرمانی، گفتاردرمانی و بازتوانی شناختی از خدمات اصلی مراکز توان‌بخشی است."),
                H(" برای بیماران و خانواده‌ها", "انتخاب مرکز توان‌بخشی مناسب نقش مهمی در بازیابی استقلال بیمار دارد؛ برنامهٔ درمانی و تیم متخصص را بررسی کنید.")
            },
            null,
            new[]
            {
                Q("مرکز توان‌بخشی چه خدماتی ارائه می‌دهد؟", "فیزیوتراپی، کاردرمانی، گفتاردرمانی و بازتوانی شناختی."),
                Q("برای سالمندان پس از سکته مناسب است؟", "بله، مراکز توان‌بخشی برای بازتوانی پس از سکته بسیار مؤثرند."),
                Q("معرفی مرکز هزینه دارد؟", "ثبت معرفی پایه رایگان است.")
            }));

        return map;
    }

    private const string DefaultPublicSiteBaseUrl = "https://salmandyarapp.ir";

    /// <summary>کد آگهی نمونهٔ مراقبتی که همراه قالب بله سید می‌شود.</summary>
    private const string SampleAdCode = "996362";

    /// <summary>
    /// قالب پیش‌فرض پیام انتشار در بله. تمام بخش‌ها از اطلاعات فرم آگهی پر می‌شوند و
    /// خطوطی که مقدارشان خالی است به‌صورت خودکار حذف می‌شوند.
    /// </summary>
    private const string DefaultBaleTemplateBody =
@"🔴 **{{title}}**

📂 **دسته‌بندی:** {{category}}
🏷 **نوع آگهی:** {{subCategoryOrType}}

{{salaryLine}}

{{careBlock}}

📍 **محدوده خدمت:** {{location}}

{{cooperationBlock}}

{{dutiesBlock}}

━━━━━━━━━━━━━━

📞 **راه ارتباطی و اعلام آمادگی**

{{phoneLine}}
{{baleIdLine}}

🧾 **کد آگهی: {{code}}**
🌱 **سالمندیار | همراه مراقبت از عزیزان شما**

{{siteLine}}";

    /// <summary>
    /// داده‌های پایهٔ ماژول نیازمندی‌ها: تنظیمات بله، قالب پیش‌فرض پیام بله و یک آگهی نمونهٔ کامل.
    /// Idempotent است؛ در صورت وجود داده، هیچ تغییری اعمال نمی‌شود. بنابراین محیط سرور نیز
    /// دقیقاً همان قالب و آگهی نمونهٔ محیط توسعه را خواهد داشت.
    /// </summary>
    private static async Task SeedAdsAsync(ApplicationDbContext context)
    {
        var now = DateTime.UtcNow;

        // ۱) تنظیمات بله (بدون توکن) تا آدرس پایه سایت برای ساخت لینک و خط دامنه در پیام موجود باشد.
        if (!context.AdBaleSettings.Any())
        {
            context.AdBaleSettings.Add(new AdBaleSettings
            {
                Id = 1,
                ChannelEnabled = false,
                GroupEnabled = false,
                Signature = null,
                ShowPhoneNumber = true,
                ShowAdCode = true,
                ShowDetailsLink = true,
                SendFeaturedImage = false,
                PublicSiteBaseUrl = DefaultPublicSiteBaseUrl,
                DryRun = false,
                CreatedAt = now
            });
            await context.SaveChangesAsync();
        }

        var careCategory = await context.AdCategories.FirstOrDefaultAsync(c => c.Slug == "care");
        var caregiverRequestCategory = await context.AdCategories
            .FirstOrDefaultAsync(c => c.Slug == "elderly-caregiver-request");

        // ۲) قالب پیش‌فرض پیام بله
        if (!context.AdBaleTemplates.Any())
        {
            context.AdBaleTemplates.Add(new AdBaleTemplate
            {
                Title = "قالب استاندارد درخواست مراقبت (سالمند / بیمار)",
                CategoryId = careCategory?.Id,
                AdType = AdType.Care,
                Body = DefaultBaleTemplateBody,
                IsDefault = true,
                IsActive = true,
                CreatedAt = now
            });
            await context.SaveChangesAsync();
        }

        // ۳) آگهی نمونهٔ کامل (درخواست مراقب سالمند)
        if (careCategory == null || await context.AdListings.AnyAsync(a => a.Code == SampleAdCode))
        {
            return;
        }

        var city = await context.Cities.FirstOrDefaultAsync(c => c.Name == "تهران");
        const string title = "درخواست مراقب سالمند خانم در تهران";

        var listing = new AdListing
        {
            Code = SampleAdCode,
            Slug = AdHelpers.BuildSlug(title, SampleAdCode),
            Title = title,
            CategoryId = careCategory.Id,
            SubCategoryId = caregiverRequestCategory?.Id,
            Type = AdType.Care,
            Summary = "نیاز به مراقب خانم شیفت ۱۲ ساعته روزانه برای سالمند ۷۸ ساله مبتلا به آلزایمر در شهرک غرب تهران.",
            Description =
                "خانواده محترم ساکن شهرک غرب تهران به دنبال مراقب خانم، مسئولیت‌پذیر و خوش‌برخورد برای " +
                "مراقبت روزانه از مادر ۷۸ ساله خود هستند. سالمند هوشیار است اما به دلیل ابتلا به آلزایمر/دمانس " +
                "در حرکت و امور شخصی به کمک نیاز دارد. شیفت کاری ۱۲ ساعته روزانه است و رسیدگی به داروها، " +
                "بهداشت فردی، تحرک، تغذیه و امور منزل بخشی از وظایف مراقب خواهد بود.",
            Status = AdStatus.Published,
            IsFeatured = false,
            IsContactPhonePublic = true,
            Province = "تهران",
            CityId = city?.Id,
            Region = "منطقه ۵، شهرک غرب",
            Neighborhood = "شهرک غرب",
            AdvertiserName = "خانواده محترم",
            PublicPhone = "09128718237",
            BaleUsername = "salmandyar_support",
            ValidFrom = now,
            ExpiresAt = now.AddDays(90),
            ApprovedAt = now,
            PublishedAt = now,
            CreatedAt = now,
            UpdatedAt = now,
            CareRecipientDetail = new AdCareRecipientDetail
            {
                RecipientType = AdCareRecipientType.Elderly,
                Gender = AdGenderRequirement.Female,
                ApproximateAge = 78,
                ConsciousnessLevel = AdConsciousnessLevel.Alert,
                MobilityStatus = AdMobilityStatus.NeedsAssistance,
                CanWalk = true,
                NeedsWheelchair = false,
                NeedsBedCare = false,
                NeedsDiaper = false,
                HasAlzheimerOrDementia = true,
                NeedsNightCare = false,
                NeedsSpecializedCare = false,
                RecipientCount = 1,
                ExtraNotes = "همراهی و مراقبت عمومی سالمند"
            },
            EmploymentDetail = new AdEmploymentDetail
            {
                JobTitle = "مراقب سالمند",
                RequiredCount = 1,
                GenderRequirement = AdGenderRequirement.Female,
                CooperationType = AdCooperationType.Shift12Hours,
                Skills = "مسئولیت‌پذیر و خوش‌برخورد",
                SalaryType = AdSalaryType.Negotiable,
                SalaryUnit = AdSalaryUnit.Monthly,
                ExtraNotes = "ترجیحاً ساکن مناطق غرب تهران"
            },
            Duties = new List<AdDuty>
            {
                new() { DutyType = AdDutyType.MedicationManagement },
                new() { DutyType = AdDutyType.BathingAssistance },
                new() { DutyType = AdDutyType.MobilityAssistance },
                new() { DutyType = AdDutyType.FeedingAssistance },
                new() { DutyType = AdDutyType.Cooking },
                new() { DutyType = AdDutyType.Housekeeping },
                new() { DutyType = AdDutyType.DailyStatusReport },
                new() { DutyType = AdDutyType.ElderlyCompanionship },
                new() { DutyType = AdDutyType.GeneralCare }
            }
        };

        context.AdListings.Add(listing);
        await context.SaveChangesAsync();
    }

    /// <summary>
    /// آگهی‌های نمونهٔ تکمیلی برای پوشش هر چهار نوع آگهی (استخدام، خدمات پزشکی، تجهیزات و همکاری).
    /// همراه با آگهی نمونهٔ اصلی، مجموعاً ۵ آگهی منتشرشده در محیط توسعه ساخته می‌شود.
    /// Idempotent است و بر اساس <c>Code</c> بررسی می‌کند.
    /// </summary>
    private static async Task SeedAdditionalSampleAdsAsync(ApplicationDbContext context)
    {
        var now = DateTime.UtcNow;
        var city = await context.Cities.FirstOrDefaultAsync(c => c.Name == "تهران");

        var employmentCategory = await context.AdCategories.FirstOrDefaultAsync(c => c.Slug == "employment");
        var employmentSub = await context.AdCategories.FirstOrDefaultAsync(c => c.Slug == "nurse-recruitment");
        var medicalCategory = await context.AdCategories.FirstOrDefaultAsync(c => c.Slug == "medical");
        var medicalSub = await context.AdCategories.FirstOrDefaultAsync(c => c.Slug == "home-injection");
        var equipmentCategory = await context.AdCategories.FirstOrDefaultAsync(c => c.Slug == "equipment");
        var equipmentSub = await context.AdCategories.FirstOrDefaultAsync(c => c.Slug == "wheelchair-rental");
        var cooperationCategory = await context.AdCategories.FirstOrDefaultAsync(c => c.Slug == "cooperation");
        var cooperationSub = await context.AdCategories.FirstOrDefaultAsync(c => c.Slug == "nursing-center-cooperation");

        var extraAds = new List<AdListing>();

        if (employmentCategory != null && !await context.AdListings.AnyAsync(a => a.Code == "996363"))
        {
            const string title = "استخدام پرستار شیفت شب برای مرکز مراقبت در تهران";
            extraAds.Add(new AdListing
            {
                Code = "996363",
                Slug = AdHelpers.BuildSlug(title, "996363"),
                Title = title,
                CategoryId = employmentCategory.Id,
                SubCategoryId = employmentSub?.Id,
                Type = AdType.Employment,
                Summary = "مرکز مراقبت در تهران به یک پرستار با سابقه برای شیفت شب نیازمند است.",
                Description = "مرکز مراقبت از سالمندان در غرب تهران برای تکمیل تیم پرستاری خود، یک پرستار شیفت شب با حداقل ۲ سال سابقه استخدام می‌کند. بیمه و مزایا طبق قانون کار ارائه می‌شود.",
                Status = AdStatus.Published,
                IsContactPhonePublic = true,
                Province = "تهران",
                CityId = city?.Id,
                Region = "منطقه ۲۲",
                AdvertiserName = "مرکز مراقبت نمونه",
                PublicPhone = "02188776655",
                ValidFrom = now,
                ExpiresAt = now.AddDays(90),
                ApprovedAt = now,
                PublishedAt = now,
                CreatedAt = now,
                UpdatedAt = now,
                EmploymentDetail = new AdEmploymentDetail
                {
                    JobTitle = "پرستار شیفت شب",
                    RequiredCount = 1,
                    GenderRequirement = AdGenderRequirement.Any,
                    MinAge = 24,
                    MaxAge = 50,
                    EducationLevel = "کارشناسی پرستاری",
                    ProfessionalCertificate = "پروانه کار پرستاری",
                    WorkExperience = "حداقل ۲ سال",
                    Skills = "مراقبت از سالمند، کنترل علائم حیاتی",
                    CooperationType = AdCooperationType.Shift12Hours,
                    AccommodationProvided = false,
                    InsuranceProvided = true,
                    SalaryType = AdSalaryType.Negotiable,
                    SalaryUnit = AdSalaryUnit.Monthly,
                    ExtraNotes = "ترجیحاً ساکن تهران"
                },
                Duties = new List<AdDuty>
                {
                    new() { DutyType = AdDutyType.MedicationManagement },
                    new() { DutyType = AdDutyType.DailyStatusReport },
                    new() { DutyType = AdDutyType.GeneralCare }
                }
            });
        }

        if (medicalCategory != null && !await context.AdListings.AnyAsync(a => a.Code == "996364"))
        {
            const string title = "خدمات تزریقات و سرم‌تراپی در منزل — تهران";
            extraAds.Add(new AdListing
            {
                Code = "996364",
                Slug = AdHelpers.BuildSlug(title, "996364"),
                Title = title,
                CategoryId = medicalCategory.Id,
                SubCategoryId = medicalSub?.Id,
                Type = AdType.MedicalService,
                Summary = "ارائه خدمات تزریقات، سرم‌تراپی و پانسمان در محل بیمار به‌صورت آنی.",
                Description = "تیم پرستاری سیار ما خدمات تزریقات، سرم‌تراپی، سونداژ و پانسمان را در منزل بیمار و در سریع‌ترین زمان ارائه می‌دهد. امکان رزرو آنلاین از طریق یار بازار فراهم است.",
                Status = AdStatus.Published,
                IsContactPhonePublic = true,
                Province = "تهران",
                CityId = city?.Id,
                AdvertiserName = "تیم پرستاری سیار",
                PublicPhone = "09123456701",
                ValidFrom = now,
                ExpiresAt = now.AddDays(60),
                ApprovedAt = now,
                PublishedAt = now,
                CreatedAt = now,
                UpdatedAt = now,
                ServiceDetail = new AdServiceDetail
                {
                    ServiceType = "تزریقات و سرم‌تراپی",
                    ServicePlace = AdServicePlace.Home,
                    SessionCount = 1,
                    PatientStatus = "پایدار",
                    PaymentType = AdPaymentType.Cash,
                    ExtraNotes = "پوشش ۲۴ ساعته در سطح تهران"
                }
            });
        }

        if (equipmentCategory != null && !await context.AdListings.AnyAsync(a => a.Code == "996365"))
        {
            const string title = "اجاره تخت بیمارستانی و ویلچر";
            extraAds.Add(new AdListing
            {
                Code = "996365",
                Slug = AdHelpers.BuildSlug(title, "996365"),
                Title = title,
                CategoryId = equipmentCategory.Id,
                SubCategoryId = equipmentSub?.Id,
                Type = AdType.Equipment,
                Summary = "اجاره تخت بیمارستانی، ویلچر و تشک مواج با تحویل و نصب در محل.",
                Description = "تجهیزات پزشکی نو و کارکرده شامل تخت بیمارستانی، ویلچر، تشک مواج و اکسیژن‌ساز به‌صورت اجاره‌ای با تحویل سریع در تهران ارائه می‌شود.",
                Status = AdStatus.Published,
                IsContactPhonePublic = true,
                Province = "تهران",
                CityId = city?.Id,
                AdvertiserName = "فروشگاه تجهیزات پزشکی",
                PublicPhone = "02166554433",
                ValidFrom = now,
                ExpiresAt = now.AddDays(120),
                ApprovedAt = now,
                PublishedAt = now,
                CreatedAt = now,
                UpdatedAt = now,
                EquipmentDetail = new AdEquipmentDetail
                {
                    ProductName = "تخت بیمارستانی سه‌شکن",
                    Brand = "ایران‌مد",
                    Condition = AdEquipmentCondition.New,
                    TransactionType = AdEquipmentTransactionType.Rent,
                    Price = 1_800_000m,
                    IsRentable = true,
                    RentDuration = "ماهانه",
                    DeliveryTerms = "تحویل و نصب در محل، تهران",
                    ExtraNotes = "امکان اجارهٔ ویلچر و تشک مواج نیز وجود دارد."
                }
            });
        }

        if (cooperationCategory != null && !await context.AdListings.AnyAsync(a => a.Code == "996366"))
        {
            const string title = "فراخوان همکاری با مراکز پرستاری و مراکز سالمندان";
            extraAds.Add(new AdListing
            {
                Code = "996366",
                Slug = AdHelpers.BuildSlug(title, "996366"),
                Title = title,
                CategoryId = cooperationCategory.Id,
                SubCategoryId = cooperationSub?.Id,
                Type = AdType.Cooperation,
                Summary = "پذیرش همکاری و نمایندگی از مراکز پرستاری و مراکز مراقبت از سالمندان.",
                Description = "پلتفرم سالمندیار از مراکز پرستاری، کلینیک‌ها و مراکز مراقبت از سالمندان برای همکاری و ارائه خدمات مشترک دعوت می‌کند. شرایط همکاری به‌صورت توافقی تعیین می‌شود.",
                Status = AdStatus.Published,
                IsContactPhonePublic = true,
                Province = "تهران",
                CityId = city?.Id,
                AdvertiserName = "سالمندیار",
                PublicPhone = "09128718237",
                BaleUsername = "salmandyar_support",
                ValidFrom = now,
                ExpiresAt = now.AddDays(180),
                ApprovedAt = now,
                PublishedAt = now,
                CreatedAt = now,
                UpdatedAt = now,
                CooperationDetail = new AdCooperationDetail
                {
                    CenterName = "مرکز پرستاری همکار",
                    CenterType = "مرکز پرستاری در منزل",
                    CooperationKind = "همکاری و نمایندگی",
                    ActivityScope = "تهران و کرج",
                    ServicesOffered = "پرستاری، مراقبت از سالمند، فیزیوتراپی",
                    Capacity = 50,
                    ContactPhone = "09128718237",
                    ExtraNotes = "ارسال درخواست همکاری از طریق پنل سازمان."
                }
            });
        }

        if (extraAds.Count > 0)
        {
            context.AdListings.AddRange(extraAds);
            await context.SaveChangesAsync();
        }
    }

    private sealed record SeedAdContent(string Title, string Summary, string Description);

    /// <summary>عنوان مرجع هر دستهٔ اصلی برای ساخت آگهی‌های نمونهٔ سئو-محور.</summary>
    private static readonly Dictionary<string, string> SeedAdPrimaryHeadlines = new(StringComparer.Ordinal)
    {
        ["employment"] = "استخدام نیروی متخصص حوزه سلامت",
        ["care"] = "درخواست پرستار و مراقب سالمند",
        ["medical"] = "خدمات پزشکی و پرستاری",
        ["equipment"] = "تجهیزات و ملزومات پزشکی",
        ["cooperation"] = "همکاری با مراکز و کسب‌وکارهای سلامت"
    };

    private static readonly Dictionary<AdType, string> SeedAdAdvertiserNames = new()
    {
        [AdType.Employment] = "مرکز درمانی معتبر",
        [AdType.Care] = "خانوادهٔ محترم",
        [AdType.MedicalService] = "تیم پرستاری سیار سالمندیار",
        [AdType.Equipment] = "فروشگاه تجهیزات پزشکی",
        [AdType.Cooperation] = "مرکز همکار سالمندیار"
    };

    private static readonly string[] SeedAdPreferredCities = { "تهران", "کرج", "اصفهان", "شیراز", "مشهد" };

    /// <summary>
    /// آگهی‌های منتشرشدهٔ حرفه‌ای و سئو-محور برای هر دسته و زیردستهٔ آگهی (۳ آگهی برای هر گره).
    /// عنوان و خلاصهٔ هر آگهی بر پایهٔ عنوان همان دسته و شهر توزیع‌شده ساخته می‌شود تا کلیدواژهٔ
    /// «دسته + شهر» پوشش داده شود. Idempotent است (بر اساس Code) و در همهٔ محیط‌ها اجرا می‌شود؛
    /// بنابراین هنگام استقرار روی سرور این آگهی‌ها نیز به‌صورت خودکار درج می‌شوند.
    /// </summary>
    private static async Task SeedAdListingsForAllCategoriesAsync(ApplicationDbContext context)
    {
        var categories = await context.AdCategories
            .AsNoTracking()
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Id)
            .ToListAsync();

        if (categories.Count == 0)
        {
            return;
        }

        var cities = await context.Cities.AsNoTracking().ToListAsync();
        if (cities.Count == 0)
        {
            return;
        }

        // ترتیب ترجیحی شهرها؛ اگر شهری نبود از بقیهٔ شهرهای موجود استفاده می‌شود.
        var cityPool = new List<City>();
        foreach (var name in SeedAdPreferredCities)
        {
            var match = cities.FirstOrDefault(c => c.Name == name);
            if (match != null && !cityPool.Contains(match)) cityPool.Add(match);
        }
        foreach (var city in cities)
        {
            if (!cityPool.Contains(city)) cityPool.Add(city);
        }
        if (cityPool.Count == 0)
        {
            return;
        }

        var byId = categories.ToDictionary(c => c.Id);
        var existingCodes = (await context.AdListings.Select(a => a.Code).ToListAsync())
            .ToHashSet(StringComparer.Ordinal);
        var now = DateTime.UtcNow;
        var newAds = new List<AdListing>();

        for (var nodeIndex = 0; nodeIndex < categories.Count; nodeIndex++)
        {
            var node = categories[nodeIndex];
            if (!node.IsActive || node.AdType is null)
            {
                continue;
            }

            AdCategory? parent = null;
            if (node.ParentId.HasValue && byId.TryGetValue(node.ParentId.Value, out var foundParent))
            {
                parent = foundParent;
            }

            var rootId = parent?.Id ?? node.Id;
            var headline = ResolveSeedAdHeadline(node);

            for (var variant = 0; variant < 3; variant++)
            {
                var code = (900000 + node.Id * 3 + variant).ToString();
                if (existingCodes.Contains(code))
                {
                    continue;
                }

                var city = cityPool[(nodeIndex + variant) % cityPool.Count];
                var content = BuildSeedAdContent(node.AdType.Value, headline, city.Name, variant);

                var listing = new AdListing
                {
                    Code = code,
                    Slug = AdHelpers.BuildSlug(content.Title, code),
                    Title = content.Title,
                    CategoryId = rootId,
                    SubCategoryId = parent != null ? node.Id : null,
                    Type = node.AdType.Value,
                    Summary = content.Summary,
                    Description = content.Description,
                    Status = AdStatus.Published,
                    IsFeatured = node.IsPrimary && variant == 0,
                    IsContactPhonePublic = true,
                    Province = city.Province,
                    CityId = city.Id,
                    AdvertiserName = SeedAdAdvertiserNames.TryGetValue(node.AdType.Value, out var advertiser)
                        ? advertiser
                        : "سالمندیار",
                    PublicPhone = "09128718237",
                    BaleUsername = "salmandyar_support",
                    ValidFrom = now.AddDays(-1),
                    ExpiresAt = now.AddDays(120),
                    ApprovedAt = now,
                    PublishedAt = now.AddMinutes(-(nodeIndex * 3 + variant)),
                    CreatedAt = now,
                    UpdatedAt = now
                };

                ApplySeedAdDetails(listing, node.AdType.Value, headline, variant, city.Name);
                newAds.Add(listing);
            }
        }

        if (newAds.Count > 0)
        {
            context.AdListings.AddRange(newAds);
            await context.SaveChangesAsync();
        }
    }

    /// <summary>عنوان مرجع یک گرهٔ دسته‌بندی؛ برای دسته‌های اصلی از عنوان اختصاصی و برای زیردسته‌ها از عنوان خودشان.</summary>
    private static string ResolveSeedAdHeadline(AdCategory node)
    {
        if (node.IsPrimary && SeedAdPrimaryHeadlines.TryGetValue(node.Slug, out var subject))
        {
            return subject;
        }

        return node.Title?.Trim() ?? string.Empty;
    }

    /// <summary>در پایان عنوان، نام شهر را با حرف‌اضافهٔ مناسب اضافه می‌کند (برای عبارت‌های «در منزل/در محل» از خط تیره استفاده می‌شود).</summary>
    private static string SeedCitySuffix(string text, string city) =>
        text.Contains(" در منزل") || text.Contains(" در محل") ? $" — {city}" : $" در {city}";

    private static SeedAdContent BuildSeedAdContent(AdType type, string headline, string city, int variant)
    {
        var hc = $"{headline}{SeedCitySuffix(headline, city)}";

        switch (type)
        {
            case AdType.Employment:
                {
                    var b0 = $"{headline} با بیمه و مزایای کامل";
                    var b1 = $"{headline} با شیفت شبانه و حقوق توافقی";
                    var b2 = $"{headline} تمام‌وقت با فرصت رشد شغلی";
                    return variant switch
                    {
                        0 => new SeedAdContent(
                            b0 + SeedCitySuffix(b0, city),
                            $"آگهی {hc} با بیمه، مزایای قانونی و محیط کاری استاندارد. شرایط استخدام و جزئیات شیفت را در سالمندیار ببینید و بدون واسطه با کارفرما ارتباط بگیرید.",
                            $"فرصت شغلی «{headline}» در {city} با بیمه، مزایای قانونی و محیط کاری استاندارد فراهم است. شرایط استخدام، سابقه و مهارت‌های موردنیاز در همین صفحه آمده است. برای ثبت درخواست، از طریق سالمندیار بدون واسطه با کارفرما ارتباط بگیرید."),
                        1 => new SeedAdContent(
                            b1 + SeedCitySuffix(b1, city),
                            $"فرصت {hc} در شیفت شبانه با حقوق توافقی و پرداخت منظم. شرایط شیفت، مزایا و نحوهٔ درخواست را در سالمندیار مشاهده کنید.",
                            $"مرکزی در {city} برای پوشش شیفت شبانه، «{headline}» را در اولویت استخدام قرار داده است. این موقعیت با نوبت‌کاری شبانه، حقوق توافقی و پرداخت منظم ارائه می‌شود. جزئیات ساعت کار و مزایا را بررسی کرده و درخواست خود را ثبت کنید."),
                        _ => new SeedAdContent(
                            b2 + SeedCitySuffix(b2, city),
                            $"فرصت شغلی تمام‌وقت {hc} با فرصت رشد شغلی و مزایای مکمل. جزئیات کامل را در سالمندیار بخوانید.",
                            $"فرصت شغلی تمام‌وقت «{headline}» در {city} با برنامهٔ آموزشی، فرصت رشد شغلی و مزایای مکمل فراهم شده است. برای آشنایی با وظایف و شرایط، شرح کامل آگهی را مطالعه کنید و از طریق سالمندیار درخواست بفرستید.")
                    };
                }

            case AdType.Care:
                {
                    var b0 = $"{headline} با حقوق توافقی";
                    var b1 = $"{headline} با شرایط انعطاف‌پذیر";
                    var b2 = $"{headline} با نیروی مجرب و کارآزموده";
                    return variant switch
                    {
                        0 => new SeedAdContent(
                            b0 + SeedCitySuffix(b0, city),
                            $"{hc}؛ خانواده‌ای محترم به نیرویی مسئولیت‌پذیر و دلسوز نیازمند است. شرح وظایف، شیفت و حقوق را در سالمندیار ببینید.",
                            $"خانواده‌ای محترم در {city} برای «{headline}» به نیرویی مسئولیت‌پذیر، دلسوز و خوش‌برخورد نیازمند است. شرح وظایف، شرایط شیفت و نحوهٔ هماهنگی در همین صفحه آمده است. برای ارتباط، از طریق سالمندیار درخواست خود را ثبت کنید."),
                        1 => new SeedAdContent(
                            b1 + SeedCitySuffix(b1, city),
                            $"{hc} با شرایط انعطاف‌پذیر و حقوق توافقی؛ مناسب نیروهایی که به دنبال همکاری بلندمدت هستند. جزئیات را در سالمندیار ببینید.",
                            $"نیاز به «{headline}» در {city} با شرایط انعطاف‌پذیر و حقوق توافقی؛ مناسب نیروهایی که به دنبال همکاری بلندمدت هستند. جزئیات وظایف و شرایط همکاری را مطالعه کرده و درخواست خود را ثبت کنید."),
                        _ => new SeedAdContent(
                            b2 + SeedCitySuffix(b2, city),
                            $"{hc} با اولویت تجربه و سابقهٔ مراقبت. شرح کامل وظایف و شرایط را در سالمندیار مطالعه کنید.",
                            $"درخواست «{headline}» در {city} با اولویت تجربه و سابقهٔ مراقبت. مراقبی مجرب و مسئولیت‌پذیر برای همراهی و رسیدگی به سالمند موردنیاز است. برای بررسی شرایط، شرح کامل آگهی را در سالمندیار بخوانید.")
                    };
                }

            case AdType.MedicalService:
                {
                    var b0 = $"{headline} با اعزام پرستار به محل";
                    var b1 = $"{headline} با رزرو آنی و پوشش ۲۴ ساعته";
                    var b2 = $"{headline} تخصصی با تعرفهٔ شفاف";
                    return variant switch
                    {
                        0 => new SeedAdContent(
                            b0 + SeedCitySuffix(b0, city),
                            $"{hc} توسط پرستار مجرب و با رعایت اصول بهداشتی؛ اعزام به محل و پوشش تمام مناطق. برای رزرو در سالمندیار اقدام کنید.",
                            $"ارائهٔ «{headline}» در {city} توسط پرستار مجرب و با رعایت کامل اصول بهداشتی. اعزام به محل و پوشش تمام مناطق با هماهنگی قبلی انجام می‌شود. برای رزرو، از طریق سالمندیار درخواست خود را ثبت کنید."),
                        1 => new SeedAdContent(
                            b1 + SeedCitySuffix(b1, city),
                            $"{hc} با رزرو آنی و پشتیبانی ۲۴ ساعته؛ حضور سریع در محل و تعرفهٔ شفاف. برای رزرو در سالمندیار اقدام کنید.",
                            $"خدمات «{headline}» در {city} با رزرو آنی و پشتیبانی ۲۴ ساعته. تیم پرستاری ما در کوتاه‌ترین زمان در محل حاضر می‌شود. تعرفهٔ شفاف و بدون هزینهٔ پنهان؛ برای رزرو اقدام کنید."),
                        _ => new SeedAdContent(
                            b2 + SeedCitySuffix(b2, city),
                            $"{hc} با تعرفهٔ شفاف و توسط کادر مجرب؛ کیفیت خدمات و پیگیری وضعیت بیمار در اولویت است.",
                            $"«{headline}» به‌صورت تخصصی در {city} با تعرفهٔ شفاف و توسط کادر مجرب ارائه می‌شود. کیفیت خدمات، رعایت بهداشت و پیگیری وضعیت بیمار در اولویت ماست. برای دریافت مشاوره و رزرو، با سالمندیار در تماس باشید.")
                    };
                }

            case AdType.Equipment:
                {
                    var b0 = $"{headline} با تحویل و نصب در محل";
                    var b1 = $"{headline} نو و کارکرده";
                    var b2 = $"{headline} با قیمت مناسب و تضمین کیفیت";
                    return variant switch
                    {
                        0 => new SeedAdContent(
                            b0 + SeedCitySuffix(b0, city),
                            $"{hc} با تحویل و نصب در محل، بازدید حضوری و مشاورهٔ تخصصی. قیمت رقابتی و تضمین کیفیت؛ برای درخواست در سالمندیار اقدام کنید.",
                            $"آگهی «{headline}» در {city} با امکان تحویل و نصب در محل، بازدید حضوری و مشاورهٔ تخصصی. تجهیزات با تضمین کیفیت و قیمت رقابتی عرضه می‌شوند. برای ثبت درخواست، از طریق سالمندیار اقدام کنید."),
                        1 => new SeedAdContent(
                            b1 + SeedCitySuffix(b1, city),
                            $"{hc} به‌صورت نو و کارکرده؛ با امکان بازدید، بررسی سلامت دستگاه و تحویل در محل. برای اطلاع از قیمت در سالمندیار اقدام کنید.",
                            $"«{headline}» به‌صورت نو و کارکرده در {city} عرضه می‌شود. امکان بازدید، بررسی سلامت دستگاه و تحویل در محل فراهم است. برای اطلاع از قیمت و موجودی، درخواست خود را ثبت کنید."),
                        _ => new SeedAdContent(
                            b2 + SeedCitySuffix(b2, city),
                            $"{hc} با قیمت مناسب، تضمین کیفیت و پشتیبانی پس از فروش. برای مشاوره و ثبت درخواست با سالمندیار در تماس باشید.",
                            $"«{headline}» در {city} با قیمت مناسب و تضمین کیفیت ارائه می‌شود. انتخاب گسترده‌ای از تجهیزات و ملزومات پزشکی با پشتیبانی پس از فروش در دسترس است. برای مشاوره و ثبت درخواست با سالمندیار در تماس باشید.")
                    };
                }

            default:
                {
                    var b0 = $"{headline} — فرصت همکاری";
                    var b1 = $"{headline} با شرایط توافقی";
                    var b2 = $"{headline} با امکان رشد مشترک";
                    return variant switch
                    {
                        0 => new SeedAdContent(
                            b0 + SeedCitySuffix(b0, city),
                            $"{hc}؛ فرصت همکاری برای مراکز، کلینیک‌ها و کسب‌وکارهای حوزهٔ سلامت با شرایط انعطاف‌پذیر. برای دریافت جزئیات درخواست دهید.",
                            $"فرصت «{headline}» در {city} برای مراکز، کلینیک‌ها و کسب‌وکارهای حوزهٔ سلامت. همکاری در ارائهٔ خدمات مشترک با شرایط انعطاف‌پذیر فراهم است. برای دریافت جزئیات، درخواست همکاری خود را ثبت کنید."),
                        1 => new SeedAdContent(
                            b1 + SeedCitySuffix(b1, city),
                            $"{hc} با شرایط توافقی؛ مناسب مراکزی که به دنبال گسترش همکاری و ارائهٔ خدمات مکمل هستند. برای شروع در سالمندیار درخواست دهید.",
                            $"«{headline}» در {city} با شرایط توافقی؛ مناسب مراکزی که به دنبال گسترش همکاری و ارائهٔ خدمات مکمل هستند. جزئیات همکاری در همین صفحه آمده است؛ برای شروع، درخواست خود را ثبت کنید."),
                        _ => new SeedAdContent(
                            b2 + SeedCitySuffix(b2, city),
                            $"{hc} با هدف رشد مشترک و ارائهٔ خدمات باکیفیت؛ مناسب کسب‌وکارهای حوزهٔ سلامت سالمندان.",
                            $"«{headline}» در {city} با هدف رشد مشترک و ارائهٔ خدمات باکیفیت. این فرصت برای مراکز و کسب‌وکارهای فعال در حوزهٔ سلامت سالمندان مناسب است. برای بررسی شرایط، درخواست همکاری خود را ارسال کنید.")
                    };
                }
        }
    }

    private static void ApplySeedAdDetails(AdListing listing, AdType type, string headline, int variant, string city)
    {
        switch (type)
        {
            case AdType.Employment:
                listing.EmploymentDetail = new AdEmploymentDetail
                {
                    JobTitle = headline,
                    RequiredCount = 1,
                    GenderRequirement = AdGenderRequirement.Any,
                    MinAge = 22,
                    MaxAge = 55,
                    EducationLevel = "دیپلم تا کارشناسی",
                    WorkExperience = "حداقل ۱ سال سابقه",
                    Skills = "مسئولیت‌پذیری، نظم کاری و مهارت ارتباطی",
                    CooperationType = variant == 1 ? AdCooperationType.NightShift : AdCooperationType.FullTime,
                    WorkingDays = "شنبه تا پنجشنبه",
                    ShiftStartTime = variant == 1 ? "20:00" : "08:00",
                    ShiftEndTime = variant == 1 ? "08:00" : "16:00",
                    AccommodationProvided = false,
                    InsuranceProvided = true,
                    Benefits = "بیمه، مزایای قانونی و امکان رشد شغلی",
                    SalaryType = AdSalaryType.Negotiable,
                    SalaryUnit = AdSalaryUnit.Monthly,
                    ExtraNotes = $"محل کار: {city}"
                };
                listing.Duties = new List<AdDuty>
                {
                    new() { DutyType = AdDutyType.GeneralCare },
                    new() { DutyType = AdDutyType.DailyStatusReport }
                };
                break;

            case AdType.Care:
                listing.CareRecipientDetail = new AdCareRecipientDetail
                {
                    RecipientType = AdCareRecipientType.Elderly,
                    Gender = AdGenderRequirement.Any,
                    ApproximateAge = 78,
                    ConsciousnessLevel = AdConsciousnessLevel.Alert,
                    MobilityStatus = AdMobilityStatus.NeedsAssistance,
                    CanWalk = true,
                    NeedsNightCare = variant != 1,
                    NeedsSpecializedCare = false,
                    RecipientCount = 1,
                    ExtraNotes = $"موضوع درخواست: {headline}"
                };
                listing.Duties = new List<AdDuty>
                {
                    new() { DutyType = AdDutyType.GeneralCare },
                    new() { DutyType = AdDutyType.MedicationManagement },
                    new() { DutyType = AdDutyType.ElderlyCompanionship }
                };
                break;

            case AdType.MedicalService:
                listing.ServiceDetail = new AdServiceDetail
                {
                    ServiceType = headline,
                    ServicePlace = AdServicePlace.Home,
                    SessionCount = 1,
                    PatientStatus = "پایدار",
                    PaymentType = AdPaymentType.Cash,
                    ExtraNotes = $"پوشش خدمات در {city} و حومه"
                };
                break;

            case AdType.Equipment:
                listing.EquipmentDetail = new AdEquipmentDetail
                {
                    ProductName = headline,
                    Condition = AdEquipmentCondition.New,
                    TransactionType = AdEquipmentTransactionType.Sale,
                    IsRentable = true,
                    RentDuration = "ماهانه",
                    DeliveryTerms = $"تحویل و نصب در {city}",
                    ExtraNotes = "امکان مشاورهٔ تخصصی و بازدید حضوری"
                };
                break;

            case AdType.Cooperation:
                listing.CooperationDetail = new AdCooperationDetail
                {
                    CenterName = "مرکز همکار سالمندیار",
                    CenterType = "مرکز مراقبت و خدمات سلامت",
                    CooperationKind = "همکاری و مشارکت",
                    ActivityScope = city,
                    ServicesOffered = "خدمات پرستاری، مراقبت از سالمند و توانبخشی",
                    Capacity = 50,
                    ContactPhone = "09128718237",
                    ExtraNotes = $"ثبت درخواست همکاری برای {city}"
                };
                break;
        }
    }

    private static async Task SeedContentReferenceDataAsync(ApplicationDbContext context)
    {
        // 1. Seed Authors
        if (!context.Authors.Any())
        {
            var authors = new List<Author>
            {
                new()
                {
                    FirstName = "دکتر سارا",
                    LastName = "رضایی",
                    Title = "متخصص داخلی و سالمندان",
                    Specialization = "پزشک متخصص داخلی با تمرکز بر بیماری‌های مزمن سالمندی و مراقبت در منزل",
                    Biography = "دکتر رضایی با بیش از ۱۵ سال سابقه درمانی در بیمارستان‌های تهران، در زمینه بیماری‌های قلبی، دیابت و آلزایمر فعالیت تخصصی دارد. به عنوان Medical Reviewer ارشد محتوای پزشکی سالمندیار را بررسی می‌کند.",
                    ExperienceSummary = "استادیار دانشگاه علوم پزشکی شهید بهشتی · متخصص داخلی · فلوشیپ سالمندی",
                    YearsOfExperience = 15,
                    ProfileImageUrl = "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=400&auto=format&fit=crop",
                    MedicalLicenseNumber = "45678",
                    Email = "s.rezaei@salmandyar.com",
                    Slug = "dr-sara-rezaei",
                    MetaTitle = "دکتر سارا رضایی | متخصص سالمندی سالمندیار",
                    MetaDescription = "مشاهده مقالات و محتوای پزشکی تاییدشده توسط دکتر سارا رضایی، متخصص داخلی و سالمندان در پلتفرم سالمندیار.",
                    IsMedicalReviewer = true,
                    IsActive = true,
                    CreatedAt = UtcDate(2025, 1, 15)
                },
                new()
                {
                    FirstName = "نسترن",
                    LastName = "کاظمی",
                    Title = "کارشناس ارشد پرستاری ICU",
                    Specialization = "پرستار متخصص مراقبت‌های ویژه و ICU در منزل با تمرکز بر بیماران ونتیلاتور و تراکئوستومی",
                    Biography = "خانم کاظمی با ۱۲ سال سابقه در بخش ICU بیمارستان نمازی و ۶ سال ارائه خدمات پرستاری ویژه در منزل، نویسنده بخش عمده محتوای آموزشی پرستاری سالمندیار است.",
                    ExperienceSummary = "کارشناس ارشد پرستاری ICU · سابقه سرپرستی بخش ICU · مدرس دوره‌های پرستاری",
                    YearsOfExperience = 12,
                    ProfileImageUrl = "https://images.unsplash.com/photo-1594824476967-48c8b964273f?w=400&auto=format&fit=crop",
                    MedicalLicenseNumber = "N-98234",
                    Email = "n.kazemi@salmandyar.com",
                    Slug = "nastaran-kazemi",
                    MetaTitle = "نسترن کاظمی | کارشناس پرستاری ICU سالمندیار",
                    MetaDescription = "مطالعه راهنماهای پرستاری تخصصی و ابزارهای مراقبتی نوشته‌شده توسط نسترن کاظمی، کارشناس ارشد پرستاری ICU.",
                    IsMedicalReviewer = true,
                    IsActive = true,
                    CreatedAt = UtcDate(2025, 1, 16)
                },
                new()
                {
                    FirstName = "مریم",
                    LastName = "امینی",
                    Title = "فیزیوتراپیست ارشد",
                    Specialization = "فیزیوتراپیست متخصص توانبخشی عصبی و اسکلتی-عضلانی سالمندان",
                    Biography = "خانم امینی با دکترای فیزیوتراپی و ۱۰ سال سابقه، بر بخش محتوای توانبخشی و حرکتی سالمندیار نظارت می‌کند و تمرینات درمانی را طراحی می‌نماید.",
                    ExperienceSummary = "دکترای فیزیوتراپی دانشگاه تربیت مدرس · فلوشیپ توانبخشی عصبی",
                    YearsOfExperience = 10,
                    ProfileImageUrl = "https://images.unsplash.com/photo-1596464716127-f2a82984de30?w=400&auto=format&fit=crop",
                    MedicalLicenseNumber = "PT-12453",
                    Email = "m.amini@salmandyar.com",
                    Slug = "maryam-amini",
                    MetaTitle = "مریم امینی | فیزیوتراپیست ارشد سالمندیار",
                    MetaDescription = "بررسی راهنماهای توانبخشی و تمرینات فیزیوتراپی اختصاصی سالمندان توسط مریم امینی، دکترای فیزیوتراپی.",
                    IsMedicalReviewer = false,
                    IsActive = true,
                    CreatedAt = UtcDate(2025, 2, 1)
                },
                new()
                {
                    FirstName = "علی",
                    LastName = "محمدی",
                    Title = "مدیر محتوا و سلامت دیجیتال",
                    Specialization = "تولید محتوای بهداشتی-درمانی و سئوی پزشکی",
                    Biography = "علی محمدی با مدرک بهداشت عمومی و ۷ سال تجربه در حوزه تولید محتوا در پلتفرم‌های سلامت، مسئول استراتژی محتوایی سئوی سالمندیار است.",
                    ExperienceSummary = "کارشناس ارشد بهداشت عمومی · سئوی متخصص پزشکی · Content Strategist",
                    YearsOfExperience = 7,
                    ProfileImageUrl = "https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=400&auto=format&fit=crop",
                    Email = "a.mohammadi@salmandyar.com",
                    Slug = "ali-mohammadi",
                    MetaTitle = "علی محمدی | مدیر محتوای سالمندیار",
                    MetaDescription = "استراتژی و تولید محتوای سئوپزشکی در سالمندیار توسط علی محمدی، کارشناس بهداشت عمومی و مدیر محتوا.",
                    IsMedicalReviewer = false,
                    IsActive = true,
                    CreatedAt = UtcDate(2025, 2, 10)
                }
            };
            context.Authors.AddRange(authors);
            await context.SaveChangesAsync();
        }

        // 2. Seed Content Categories
        // دسته‌بندی‌ها ایدمپوتنت (بر اساس Slug) اضافه می‌شوند؛ روی دیتابیس‌های نیمه‌پر که
        // فقط بخشی از دسته‌ها را دارند (مثلاً دستهٔ «همکاری و استخدام» که از CMS ساخته شده)
        // باید دسته‌های پایهٔ موردنیاز مقاله‌ها ساخته شوند.
        var requiredCategorySlugs = new[] { "elderly-care", "chronic-diseases", "specialized-nursing", "rehabilitation", "mental-health", "elderly-nutrition" };
        var existingCategorySlugs = await context.ContentCategories.Select(c => c.Slug).ToListAsync();
        if (requiredCategorySlugs.Any(s => !existingCategorySlugs.Contains(s)))
        {
            var categories = new List<ContentCategory>
            {
                new()
                {
                    Name = "مراقبت از سالمند",
                    Slug = "elderly-care",
                    Description = "مقالات تخصصی در زمینه مراقبت روزمره از سالمند، تغذیه، خواب، ایمنی در منزل و پیشگیری از سقوط.",
                    DisplayOrder = 1,
                    MetaTitle = "مراقبت از سالمند در منزل | مقالات تخصصی سالمندیار",
                    MetaDescription = "بهترین راهنماهای علمی و عملی برای مراقبت ایمن و حرفه‌ای از سالمند در منزل؛ شامل تغذیه، بهداشت و روان.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1581579438747-1dc8d17bbce4?w=1200&auto=format&fit=crop",
                    ShowInMenu = true,
                    IsActive = true
                },
                new()
                {
                    Name = "بیماری‌های مزمن",
                    Slug = "chronic-diseases",
                    Description = "مقالات مرتبط با مدیریت بیماری‌های مزمن سالمندی شامل دیابت، فشار خون، آلزایمر، پارکینسون و نارسایی قلبی.",
                    DisplayOrder = 2,
                    MetaTitle = "بیماری‌های مزمن سالمندی | راهنمای مدیریت و درمان در منزل",
                    MetaDescription = "آشنایی با بیماری‌های شایع سالمندی و بهترین روش‌های کنترل و مراقبت در خانه با محتوای تاییدشده پزشکی.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1200&auto=format&fit=crop",
                    ShowInMenu = true,
                    IsActive = true
                },
                new()
                {
                    Name = "پرستاری تخصصی",
                    Slug = "specialized-nursing",
                    Description = "مقالات مرتبط با پرستاری ICU، تزریقات، ساکشن، پانسمان تخصصی زخم، تراکئوستومی و مراقبت ونتیلاتور.",
                    DisplayOrder = 3,
                    MetaTitle = "پرستاری تخصصی در منزل | مقالات پرستاری سالمندیار",
                    MetaDescription = "آموزش عملی مراقبت‌های پرستاری ویژه در منزل؛ از پانسمان زخم تا مدیریت بیمار ونتیلاتور با پرستار باتجربه.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=1200&auto=format&fit=crop",
                    ShowInMenu = true,
                    IsActive = true
                },
                new()
                {
                    Name = "توانبخشی",
                    Slug = "rehabilitation",
                    Description = "راهنماهای فیزیوتراپی، کاردرمانی، توانبخشی عصبی بعد از سکته مغزی، و حفظ تحرک سالمندان.",
                    DisplayOrder = 4,
                    MetaTitle = "توانبخشی سالمندان در منزل | تمرینات فیزیوتراپی",
                    MetaDescription = "تمرینات اثبات‌شده توانبخشی و فیزیوتراپی برای سالمندان؛ ریکاوری سریع‌تر بعد از عمل و سکته مغزی در خانه.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=1200&auto=format&fit=crop",
                    ShowInMenu = true,
                    IsActive = true
                },
                new()
                {
                    Name = "سلامت روان",
                    Slug = "mental-health",
                    Description = "مقالاتی درباره افسردگی سالمندی، اضطراب، تنهایی، شناخت، خواب و حفظ سلامت عصبی-روانی در سنین بالا.",
                    DisplayOrder = 5,
                    MetaTitle = "سلامت روان سالمندان | راهنمای پیشگیری و درمان",
                    MetaDescription = "راهکارهای علمی برای تقویت سلامت روان سالمندان؛ مقابله با افسردگی، فراموشی و تنهایی در سنین پیری.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=1200&auto=format&fit=crop",
                    ShowInMenu = true,
                    IsActive = true
                },
                new()
                {
                    Name = "تغذیه سالمندی",
                    Slug = "elderly-nutrition",
                    Description = "برنامه‌های غذایی، مکمل‌ها، نکات تغذیه در بیماری‌های خاص و مدیریت وزن سالمندان.",
                    DisplayOrder = 6,
                    MetaTitle = "تغذیه سالمندی | برنامه غذایی سالمند در منزل",
                    MetaDescription = "اصول تغذیه صحیح برای سالمندان؛ برنامه غذایی متعادل، مکمل‌های ضروری و رژیم در بیماری‌های مزمن.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=1200&auto=format&fit=crop",
                    ShowInMenu = true,
                    IsActive = true
                }
            };
            context.ContentCategories.AddRange(categories.Where(c => !existingCategorySlugs.Contains(c.Slug)));
            await context.SaveChangesAsync();
        }

        // 3. Seed Content Tags
        // تگ‌ها نیز بر اساس Slug به‌صورت ایدمپوتنت اضافه می‌شوند تا روی دیتابیس‌های نیمه‌پر تکمیل شوند.
        var requiredTagSlugs = new[] { "alzheimer", "diabetes", "stroke", "pressure-ulcer", "wound-care", "hypertension", "heart-disease", "fall-prevention", "home-nurse", "home-icu" };
        var existingTagSlugs = await context.ContentTags.Select(t => t.Slug).ToListAsync();
        if (requiredTagSlugs.Any(s => !existingTagSlugs.Contains(s)))
        {
            var tags = new List<ContentTag>
            {
                new() { Name = "آلزایمر", Slug = "alzheimer", MetaTitle = "آلزایمر سالمندی", MetaDescription = "تمام مقالات مربوط به بیماری آلزایمر، علائم، درمان و مراقبت." },
                new() { Name = "دیابت", Slug = "diabetes", MetaTitle = "دیابت در سالمندان", MetaDescription = "کنترل قند خون، رژیم غذایی و عوارض دیابت در سالمندی." },
                new() { Name = "سکته مغزی", Slug = "stroke", MetaTitle = "سکته مغزی سالمندی", MetaDescription = "علائم سکته مغزی، توانبخشی و مراقبت پس از سکته." },
                new() { Name = "زخم بستر", Slug = "pressure-ulcer", MetaTitle = "پیشگیری و درمان زخم بستر", MetaDescription = "راهکارهای اثبات‌شده برای پیشگیری و درمان زخم بستر در بیماران بستری." },
                new() { Name = "پانسمان", Slug = "wound-care", MetaTitle = "آموزش پانسمان در منزل", MetaDescription = "نکات تخصصی پانسمان و تعویض پانسمان زخم در منزل." },
                new() { Name = "فشار خون", Slug = "hypertension", MetaTitle = "فشار خون بالا", MetaDescription = "کنترل و مدیریت فشار خون بالا در سالمندان با رژیم و دارو." },
                new() { Name = "قلب", Slug = "heart-disease", MetaTitle = "بیماری‌های قلبی سالمندی", MetaDescription = "پیشگیری و مراقبت از بیماران قلبی در منزل." },
                new() { Name = "پیشگیری از سقوط", Slug = "fall-prevention", MetaTitle = "پیشگیری از سقوط سالمند", MetaDescription = "راهکارهای ایمن‌سازی منزل و کاهش خطر سقوط در سالمندان." },
                new() { Name = "پرستار در منزل", Slug = "home-nurse", MetaTitle = "خدمات پرستار در منزل", MetaDescription = "معرفی خدمات پرستاری در منزل، روند درخواست و هزینه آن." },
                new() { Name = "ICU", Slug = "home-icu", MetaTitle = "ICU در منزل", MetaDescription = "خدمات ICU و پرستاری ویژه بیماران بستری در خانه." }
            };
            context.ContentTags.AddRange(tags.Where(t => !existingTagSlugs.Contains(t.Slug)));
            await context.SaveChangesAsync();
        }
    }

    /// <summary>
    /// ابزارهای سلامت بخشی از قابلیت‌های اصلی سایت هستند (نه دادهٔ نمونه)؛ بنابراین باید در همه
    /// محیط‌ها از جمله Production در دیتابیس موجود باشند تا مگا‌منوی «ابزارهای سلامت» و صفحات
    /// ‎/tools‎ کار کنند. این متد بر اساس Slug عمل می‌کند تا روی دیتابیس‌های نیمه‌پر نیز
    /// ابزارهای جاافتاده تکمیل شوند.
    /// </summary>
    private static async Task SeedHealthToolsAsync(ApplicationDbContext context, JsonSerializerOptions jsonOptions)
    {
        // نامک قدیمی «braden-scale» در نسخه‌های قبلی ذخیره شده بود؛ فرانت‌اند از
        // «braden-scale-pressure-ulcer-risk» استفاده می‌کند و در غیر این صورت ابزار نمایش داده نمی‌شود.
        var legacyBraden = await context.HealthTools.FirstOrDefaultAsync(t => t.Slug == "braden-scale");
        if (legacyBraden != null && !await context.HealthTools.AnyAsync(t => t.Slug == "braden-scale-pressure-ulcer-risk"))
        {
            legacyBraden.Slug = "braden-scale-pressure-ulcer-risk";
            legacyBraden.CanonicalUrl = "https://salmandyar.com/tools/braden-scale-pressure-ulcer-risk";
            legacyBraden.UpdatedAt = DateTime.UtcNow;
            await context.SaveChangesAsync();
        }

        var existingSlugs = await context.HealthTools.Select(t => t.Slug).ToListAsync();

        var tools = new List<HealthTool>
        {
            new()
            {
                Name = "محاسبه توده بدنی BMI اختصاصی سالمندان",
                Slug = "bmi-calculator",
                ShortDescription = "ابزار رایگان و آنلاین محاسبه BMI با مقیاس اصلاح‌شده برای افراد بالای ۶۵ سال؛ محدوده ایده‌آل ۲۲ تا ۲۷ BMI",
                Description = "شاخص توده بدنی (BMI Body Mass Index) نسبت وزن به قد فرد است. برای سالمندان بالای ۶۵ سال محدوده طبیعی ایده‌آل طبق دستورالعمل‌های انجمن تغذیه آمریکا و انجمن سالمندی ۲۰۲۳ کمی بالاتر از جمعیت عمومی تعیین شده است. محدوده BMI بین ۲۲ تا ۲۷ برای سالمندان بیشترین بقای ۵ ساله را نشان می‌دهد و کمتر از ۲۲ نشان‌دهنده ریسک سوءتغذیه و بالای ۳۰ نشان‌دهنده خطرات قلبی-متابولیک است. این ابزار براساس آخرین استانداردهای پزشکی برای سالمندان طراحی شده است.",
                ToolType = HealthToolType.Calculator,
                ToolConfigurationJson = JsonSerializer.Serialize(new { elderlyIdealRange = new { min = 22.0, max = 27.0 }, generalIdealRange = new { min = 18.5, max = 24.9 } }, jsonOptions),
                HowToUse = "۱. قد را به سانتی‌متر (بدون کفش) وارد کنید. ۲. وزن را به کیلوگرم با لباس کم و قبل از ناهار وارد کنید. ۳. سن سال‌های کامل را وارد کنید. ۴. جنسیت و گروه جمعیت (سالمند/زن/مرد) را انتخاب کنید. ۵. روی محاسبه کلیک کنید و نتیجه را تفسیر کنید.",
                InterpretationGuide = "زیر ۲۰: کمبود وزن جدی → ریسک سوءتغذیه و پوکی استخوان. ۲۰ تا ۲۲: کمبود وزن خفیف نیاز به مشورت با متخصص تغذیه. ۲۲ تا ۲۷: محدوده ایده‌آل سالمندی. ۲۷ تا ۳۰: اضافه وزن نیاز به مدیریت رژیم. ۳۰ به بالا: چاقی درجه یک و بالاتر. ۳۵ به بالا: چاقی موربید همراه با عوارض.",
                Disclaimers = "این ابزار صرفاً برای اطلاع‌رسانی عمومی است و به هیچ عنوان جایگزین مشاوره پزشکی یا پزشک متخصص نمی‌باشد. BMI در افراد عضلانی، افراد کم‌قد (May stature) و یا کسانی که زخم بستر یا التهاب مزمن دارند به درستی عمل نمی‌کند. برای تشخیص دقیق وضعیت تغذیه با متخصص تغذیه بالینی سالمندیار تماس حاصل فرمایید.",
                CoverImageUrl = "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=1200&auto=format&fit=crop",
                OgImageUrl = "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=1200&auto=format&fit=crop",
                MetaTitle = "محاسبه BMI سالمندان | ابزار توده بدنی آنلاین رایگان",
                MetaDescription = "محاسبه توده بدنی با استاندارد جدید سالمندی؛ محدوده ایده‌آل ۲۲ تا ۲۷ BMI برای افراد بالای ۶۵ سال با تفسیر پزشکی اختصاصی.",
                PrimaryKeyword = "محاسبه BMI سالمند",
                SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "BMI ایده‌آل سالمند ۷۰ ساله", "فرمول BMI قد و وزن", "شاخص توده بدنی پایین در سالمند", "چاقی در سالمندان", "سوءتغذیه در سالمند تشخیص" }, jsonOptions),
                CanonicalUrl = "https://salmandyar.com/tools/bmi-calculator",
                IsActive = true,
                DisplayOrder = 1,
                ViewCount = 3421,
                UsageCount = 1876
            },
            new()
            {
                Name = "محاسبه کمای گلاسگو GCS برای سالمندان",
                Slug = "gcs-calculator",
                ShortDescription = "ابزار فوری محاسبه امتیاز GCS جهت ارزیابی سطح هوشیاری بیمار سالمند بر اساس سه معیار چشم، گفتار و واکنش حرکتی.",
                Description = "مقیاس کمای گلاسگو (Glasgow Coma Scale - GCS) پرکاربردترین ابزار بالینی برای اندازه‌گیری سریع سطح هوشیاری است که در بخش‌های اورژانس، ICU و همچنین مراقبت در منزل بیماران نورولوژیک استفاده می‌شود. این ابزار از سه جزء ۴ تایی چشم (Eye)، ۵ تایی گفتار (Verbal) و ۶ تایی حرکتی (Motor) تشکیل شده است. مجموع امتیاز از ۳ تا ۱۵ متغیر است. امتیاز ≤ ۸ نشان‌دهنده کما شدید (Severe)، ۹ تا ۱۲ کما متوسط (Moderate) و ۱۳ تا ۱۵ اختلال خفیف (Mild) می‌باشد.",
                ToolType = HealthToolType.Assessment,
                ToolConfigurationJson = JsonSerializer.Serialize(new { scales = new { E = 4, V = 5, M = 6 } }, jsonOptions),
                HowToUse = "۱. بیمار را با صدای بلند صدا بزنید و در صورت بی‌پاسخ لمس دردناک (نیشگن روی ناخن یا فشار روی ماستوئید) را اعمال کنید. ۲. بهترین پاسخ چشم، گفتار و حرکتی را در هر سه جزء ثبت کنید. ۳. روی دکمه محاسبه کلیک کنید و تفسیر شدت و اقدام پرستاری را بخوانید.",
                InterpretationGuide = "GCS ≤ 8: کما شدید → نیاز به حمایت راه هوایی و انتقال فوری به ICU. GCS 9-12: متوسط → نیاز به مانیتورینگ نزدیک و معاینه عصبی مکرر. GCS 13-15: خفیف → ارزیابی علل زمینه‌ای مثل هیپوگلیسمی یا عفونت.",
                Disclaimers = "این محاسبه صرفاً برای آموزش و کمک تصمیم‌گیری است. هرگونه افت ناگهانی یک نقطه GCS یا ثابت ماندن زیر ۹ نیازمند انتقال فوری به اورژانس عصب و پزشک متخصص نورولوژی است. در بیماران تراکئوستومی یا لارنگکتومی، جزء گفتار با حرف T جایگزین می‌شود.",
                CoverImageUrl = "https://images.unsplash.com/photo-1551076805-e1869033e561?w=1200&auto=format&fit=crop",
                OgImageUrl = "https://images.unsplash.com/photo-1551076805-e1869033e561?w=1200&auto=format&fit=crop",
                MetaTitle = "محاسبه GCS کمای گلاسگو | مقیاس هوشیاری آنلاین",
                MetaDescription = "محاسبه امتیاز کمای گلاسگو (E4V5M6) برای ارزیابی سریع سطح هوشیاری بیمار سالمند در منزل با تفسیر شدت و اقدامات پرستاری فوری.",
                PrimaryKeyword = "محاسبه GCS در منزل",
                SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "مقیاس گلاسگو چیست", "GCS 15 یعنی چه", "GCS کمای شدید چقدر است", "ارزیابی سطح هوشیاری سالمند", "نوار مغزی و GCS بیمار" }, jsonOptions),
                CanonicalUrl = "https://salmandyar.com/tools/gcs-calculator",
                IsActive = true,
                DisplayOrder = 2,
                ViewCount = 2891,
                UsageCount = 1432
            },
            new()
            {
                Name = "محاسبه قطره سرم (Drip Rate) در پرستاری",
                Slug = "drip-rate-calculator",
                ShortDescription = "ابزار محاسبه دقیق سرعت انفوزیون سرم بر اساس حجم، زمان و نوع ست (ماکرو ۲۰، میکرو ۶۰، بیورتی ۶۰) برای پرستاران و مراقبان.",
                Description = "محاسبه سرعت قطره سرم (Drip Rate یا Drop Factor) یکی از محاسبات مهم روزانه پرستاران در مراقبت در منزل است. قطره در دقیقه gtt/min بر اساس سه متغیر حجم انفوزیون (mL)، زمان انفوزیون (min یا hr) و ضریب قطره Drop Factor تعیین می‌شود. ست‌های ماکرو (Macro Drip) برای سرعت‌های بالا و بالغین دارای ضریب ۱۰، ۱۵ یا ۲۰ و ست‌های میکرو (Micro Drip / Burette / Soluset) برای نوزادان، کودکان و بیماران حساس با ضریب ۶۰ قطره بر میلی‌لیتر هستند.",
                ToolType = HealthToolType.Calculator,
                ToolConfigurationJson = JsonSerializer.Serialize(new { dropFactors = new { macro = 20, micro = 60, burette = 60 } }, jsonOptions),
                HowToUse = "۱. حجم کل سرم یا دارو را بر حسب میلی‌لیتر وارد کنید. ۲. مدت زمان انفوزیون را بر حسب ساعت یا دقیقه وارد کنید. ۳. نوع ست سرم (ماکرو/میکرو/بیورتی) را انتخاب کنید. ۴. روی دکمه محاسبه کلیک کنید و قطره در دقیقه را روی رگولاتور چرخ تنظیم کنید.",
                InterpretationGuide = "سرعت‌های کمتر از ۱۰ قطره در دقیقه معمولاً نیاز به پمپ اینفوزیون دارند. سرعت‌های بیش از ۱۲۰ قطره در دقیقه برای ماکرو در بیماران قلبی نیازمند احتیاط و همراهی با پزشک است.",
                Disclaimers = "این محاسبه صرفاً کمکی است و نباید جایگزین مداومت بالینی پرستار باتجربه باشد. در داروهای خاص (وازوپرسورها، کاتکولامین‌ها، انسولین IV، داروهای شیمی‌درمانی) حتماً باید از پمپ انفوزیون حجمی استفاده شود.",
                CoverImageUrl = "https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=1200&auto=format&fit=crop",
                OgImageUrl = "https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=1200&auto=format&fit=crop",
                MetaTitle = "محاسبه قطره سرم (Drip Rate) | فرمول و ابزار پرستاری",
                MetaDescription = "محاسبه سرعت قطره سرم (gtt/min) بر اساس حجم، زمان و نوع ست ماکرو/میکرو؛ ابزار رایگان پرستاری سالمندیار برای استفاده در منزل.",
                PrimaryKeyword = "محاسبه قطره سرم در منزل",
                SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "فرمول قطره سرم", "قطره در دقیقه ماکرو ۲۰ میکرو ۶۰", "سرعت تزریق سرم", "محاسبه cc در ساعت سرم", "چگونه رگولاتور سرم را تنظیم کنیم" }, jsonOptions),
                CanonicalUrl = "https://salmandyar.com/tools/drip-rate-calculator",
                IsActive = true,
                DisplayOrder = 3,
                ViewCount = 2187,
                UsageCount = 1654
            },
            new()
            {
                Name = "مقیاس برادن ارزیابی ریسک زخم بستر",
                Slug = "braden-scale-pressure-ulcer-risk",
                ShortDescription = "ابزار استاندارد ۶ پارامتره پیش‌بینی ریسک زخم بستر در بیماران بستری؛ امتیازدهی ۶ تا ۲۳ با برنامه پیشگیری طبق هر سطح ریسک.",
                Description = "مقیاس برادن (Braden Scale for Predicting Pressure Ulcer Risk) استاندارد جهانی برای پیش‌بینی زخم بستر در بیماران مسن و بستری است که توسط وزارت بهداشت آمریکا و NPUAP تأیید شده است. این مقیاس شش زیرمقیاس حسی، رطوبت، فعالیت، تحرک، تغذیه و اصطکاک/برش را اندازه‌گیری می‌کند. مجموع امتیاز از ۶ (بسیار پرخطر) تا ۲۳ (بدون خطر) متغیر است. هر بیمار با امتیاز ≤ ۱۸ در اولویت برنامه پیشگیری قرار می‌گیرد.",
                ToolType = HealthToolType.Assessment,
                ToolConfigurationJson = JsonSerializer.Serialize(new { thresholds = new { veryHigh = 9, high = 12, moderate = 14, mild = 18 } }, jsonOptions),
                HowToUse = "۱. بیمار را در یک روز معمولی از نظر هر شش جنبه ارزیابی کنید. ۲. در هر پارامتر گزینه مناسب را انتخاب نماید. ۳. مجموع امتیاز را ببینید و طبق برنامه پیشگیری پیشنهادی عمل کنید. تکرار ارزیابی هر ۲۴ ساعت برای بیماران پرخطر.",
                InterpretationGuide = "≥ 19: بی خطر → ارزیابی هفتگی. 15-18: خطر کم → برنامه استاندارد. 13-14: خطر متوسط → افزودن تشک هوا + چرخش ۲ ساعته. 10-12: خطر بالا → سیستم بستر Low Air Loss + برنامه تغذیه پر پروتئین. ≤ 9: بسیار بالا → اورژانسی + ویزیت متخصص زخم در ۴۸ ساعت.",
                Disclaimers = "این ابزار برای تربیت پرستار و مراقبان خانه تهیه شده است. بیمارانی که در گروه پرخطر قرار می‌گیرند باید توسط پرستار متخصص سالمندیار دیده شوند و برنامه مدیریت تهیه گردد.",
                CoverImageUrl = "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1200&auto=format&fit=crop",
                OgImageUrl = "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1200&auto=format&fit=crop",
                MetaTitle = "مقیاس برادن Braden Scale | ارزیابی ریسک زخم بستر",
                MetaDescription = "محاسبه استاندارد ریسک زخم بستر با ابزار ۶ پارامتره برادن؛ تفسیر امتیاز و برنامه پیشگیری علمی برای بیمار بستری در منزل.",
                PrimaryKeyword = "مقیاس برادن زخم بستر",
                SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "امتیاز ایده‌آل برادن چقدر است", "زیرمقیاس‌های برادن چیست", "چرخش بیمار هر چند ساعت", "تشک هوا برای ریسک زخم بستر", "برنامه پیشگیری زخم بستر" }, jsonOptions),
                CanonicalUrl = "https://salmandyar.com/tools/braden-scale-pressure-ulcer-risk",
                IsActive = true,
                DisplayOrder = 4,
                ViewCount = 1543,
                UsageCount = 872
            },
            new()
            {
                Name = "چک‌لیست مراقبت روزانه بیمار سالمند در منزل",
                Slug = "daily-care-checklist",
                ShortDescription = "چک‌لیست جامع ۳۲ آیتمی ۸ بخشی مراقبت روزانه از سالمند بستری؛ قابل ذخیره، پرینت و دنبال‌کردن تکمیل روزانه با درصد پیشرفت.",
                Description = "چک‌لیست مراقبت روزانه ابزار اصلی مدیریت کیفیت مراقبت در منزل است. این چک لیست بر اساس استانداردهای سازمان جهانی بهداشت (WHO) و انجمن پرستاران آمریکا (ANA) ۲۰۲۳ در هشت بخش مراقبت‌های صبحگاهی، تغذیه، بهداشت شخصی، دارو، پوست و تخت، فیزیوتراپی، سلامت روان و مراقبت‌های شبانه تهیه شده است. هر آیتم به صورت دوتایی (انجام شده / انجام نشده) بررسی می‌شود و درصد پیشرفت روزانه محاسبه می‌گردد.",
                ToolType = HealthToolType.Checklist,
                ToolConfigurationJson = JsonSerializer.Serialize(new { sectionsCount = 8, itemsCount = 32 }, jsonOptions),
                HowToUse = "۱. چک‌لیست را هر روز صبح پس از بیدار شدن باز کنید. ۲. مطابق ترتیب بخش‌ها را تکمیل کنید. ۳. هر آیتم اجراشده را با کلیک روی مربع علامت بزنید. ۴. نوار پیشرفت را دنبال کنید تا به ۱۰۰ درصد برسد. ۵. در پایان روز می‌توانید یادداشت روزانه را پر کرده و نتیجه را به صورت PDF چاپ کنید.",
                InterpretationGuide = "درصد تکمیل زیر ۷۰٪ در روزهای پیاپی نشان‌دهنده نیاز به بازبینی برنامه مراقبتی و احتمالاً درخواست حضور پرستار روزانه یا شبانه‌روزی در خانه است.",
                Disclaimers = "این چک‌لیست صرفاً سازمان‌دهنده برنامه مراقبتی است و جایگزین ویزیت دکتر یا پرستار متخصص نمی‌باشد. در صورت بروز علائم اورژانسی مانند تنگی نفس، درد قفسه سینه یا افت ناگهانی هوشیاری حتماً با اورژانس ۱۱۵ تماس بگیرید.",
                CoverImageUrl = "https://images.unsplash.com/photo-1551076805-e1869033e561?w=1200&auto=format&fit=crop",
                OgImageUrl = "https://images.unsplash.com/photo-1551076805-e1869033e561?w=1200&auto=format&fit=crop",
                MetaTitle = "چک‌لیست مراقبت روزانه بیمار سالمند در منزل",
                MetaDescription = "برنامه جامع ۳۲ آیتمی مراقبت روزانه از سالمند بستری؛ ۸ بخش تغذیه، بهداشت، دارو، پوست، فیزیوتراپی و سلامت روان با ذخیره و چاپ.",
                PrimaryKeyword = "چک لیست مراقبت روزانه از سالمند",
                SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "برنامه روزانه سالمند در خانه", "چک لیست دارو روزانه", "مراقبت پوستی سالمند", "بهداشت بیمار بستری", "یادداشت پرستاری روزانه" }, jsonOptions),
                CanonicalUrl = "https://salmandyar.com/tools/daily-care-checklist",
                IsActive = true,
                DisplayOrder = 5,
                ViewCount = 1872,
                UsageCount = 1121
            },
            new()
            {
                Name = "ماشین حساب محاسبات دارویی پرستاری و ICU",
                Slug = "drug-dosage-calculator",
                ShortDescription = "مجموعه ۱۳ ماشین‌حساب دارویی تخصصی برای دوپامین، هپارین، اپی‌نفرین، نیتروگلیسیرین، آمیودارون، میدازولام، فنتانیل، پنتاپرازول و سایر داروهای ICU همراه با فرمول و واحد اختصاصی هر دارو.",
                Description = "محاسبات دارویی یکی از پرتکرارترین و حساس‌ترین وظایف پرستاران در بخش‌های ویژه، اورژانس و مراقبت در منزل است. این مجموعه شامل ۱۳ ماشین‌حساب اختصاصی برای داروهای انفوزیون وریدی بر اساس وزن بیمار و سرعت تجویز (mcg/kg/min، واحد/ساعت، mg/ساعت) است و در کنار هر دارو، فرمول، واحد، محدوده مصرف، عوارض و نکات ایمنی آن ارائه می‌شود. همچنین مبدل واحد و محاسبه‌گر عمومی برای سایر داروها در دسترس است.",
                ToolType = HealthToolType.Calculator,
                ToolConfigurationJson = JsonSerializer.Serialize(new { calculatorsCount = 13 }, jsonOptions),
                HowToUse = "۱. داروی مورد نظر را از فهرست سمت راست انتخاب کنید. ۲. وزن بیمار، مقدار دارو (mg یا واحد) و حجم سرم را وارد کنید. ۳. سرعت تجویز پزشک را بر اساس واحد همان دارو (mcg/kg/min یا واحد/ساعت) وارد کنید. ۴. روی محاسبه کلیک کنید. ۵. عدد نهایی (cc/hr یا قطره در دقیقه) را روی پمپ انفوزیون یا رگولاتور تنظیم کنید.",
                InterpretationGuide = "مقدار محاسبه‌شده همیشه باید با دستور پزشک و پروتکل بخش تطبیق داده شود. اگر سرعت محاسبه‌شده خارج از محدوده درمانی ذکرشده در کارت همان دارو باشد، پیش از تنظیم پمپ با پزشک تماس بگیرید. برای داروهای وازواکتیو، هر تغییر سرعت باید با پایش فشار خون و ضربان قلب همراه باشد.",
                Disclaimers = "این ماشین‌حساب‌ها ابزار کمکی آموزشی برای پرستاران و دانشجویان علوم پزشکی هستند و جایگزین دستور پزشک، پروتکل بیمارستان یا دارونامه رسمی نمی‌شوند. در داروهای با پنجره درمانی باریک (هپارین، انسولین، وازوپرسورها) محاسبه باید دو بار و توسط دو پرستار بازبینی شود. مسئولیت نهایی دوز تجویز شده بر عهده پزشک معالج است.",
                CoverImageUrl = "https://images.unsplash.com/photo-1585435557343-3b092031a831?w=1200&auto=format&fit=crop",
                OgImageUrl = "https://images.unsplash.com/photo-1585435557343-3b092031a831?w=1200&auto=format&fit=crop",
                MetaTitle = "ماشین حساب محاسبات دارویی | ۱۳ ابزار پرستاری و ICU",
                MetaDescription = "۱۳ ماشین‌حساب دارویی برای دوپامین، هپارین، اپی نفرین، نیتروگلیسیرین، میدازولام، فنتانیل، پنتاپرازول، قطره سرم و مبدل واحد؛ رایگان و بدون ثبت نام.",
                PrimaryKeyword = "ماشین حساب محاسبات دارویی",
                SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "محاسبه دوز دارو", "محاسبه دوپامین", "محاسبه هپارین", "محاسبه اپی نفرین", "سرعت پمپ انفوزیون" }, jsonOptions),
                CanonicalUrl = "https://salmandyar.com/tools/drug-dosage-calculator",
                IsActive = true,
                DisplayOrder = 6,
                ViewCount = 1320,
                UsageCount = 968
            }
        };

        var missing = tools.Where(t => !existingSlugs.Contains(t.Slug)).ToList();
        if (missing.Count > 0)
        {
            context.HealthTools.AddRange(missing);
            await context.SaveChangesAsync();
        }
    }

    /// <summary>
    /// شهرهای استان‌های کشور (هم‌راستا با فهرست استان/شهر فرانت‌اند) برای تکمیل انتخاب در فرم آگهی.
    /// </summary>
    private static readonly (string Province, string[] CityNames)[] IranProvinceCities =
    {
        ("آذربایجان شرقی", new[] { "تبریز", "مراغه", "مرند", "اهر", "اسفهلان", "لاهیجان", "خسروشاه", "باسمنج", "سردرود", "مهربان", "سراب", "شربیان", "دوزدوزان", "خداجو(خراجو)", "دیزج حسین بیگ", "زنوز", "کشکسرای", "یامچی", "بناب مرند", "میانه", "ترکمانچای", "آقکند", "ترک", "اچاچی", "هشترود", "نظرکهریزی", "بناب", "خوشه مهر", "کردکندی", "بستان آباد", "تیکمه داش", "نظرلو", "تسوج", "خامنه", "شبستر", "شرفخانه", "صوفیان", "شندآباد", "سیس", "وایقان", "کوزه کنان", "داریان", "علیشاه", "کلیبر", "آبش احمد", "هریس", "خواجه", "زرنق", "بخشایش", "کلوانق", "اربطان", "جلفا", "هادیشهر", "سیه رود", "ملکان", "مبارک شهر", "آذرشهر", "گوگان", "ممقان", "تیمورلو", "اسکو", "ایلخچی", "سهند", "قره آغاج", "ورزقان", "خاروانا", "عجب شیر", "جوان قلعه", "خمارلو", "عاشقلو", "لاریجان", "هوراند", "لیلان" }),
        ("آذربایجان غربی", new[] { "ارومیه", "خوی", "مهاباد", "بوکان", "قوشچی", "نوشین", "سیلوانه", "سرو", "پیرانشهر", "لاجان", "فیرورق", "دیزج دیز", "قطور", "ایواوغلی", "زرآباد", "سردشت", "ربط", "نلاس", "تازه شهر", "سلماس", "ماکو", "بازرگان", "خلیفان", "گوگ تپه", "بکتاش", "میاندوآب", "محمدیار", "نقده", "سیمینه", "شاهین دژ", "کشاورز", "محمودآباد", "تکاب", "تخت سلیمان", "اشنویه", "نالوس", "سیه چشمه", "آواجیق", "پلدشت", "نازک علیا", "قره ضیاءالدین", "حاجیلار", "شوط", "مرگنلر", "یولاگلدی", "چهاربرج", "باروق", "میرآباد" }),
        ("اردبیل", new[] { "اردبیل", "پارس‌آباد", "مشگین‌شهر", "خلخال", "هیر", "ثمرین", "آراللو", "بیله سوار", "جعفرآباد", "هشتجین", "کلور", "رضی", "لاهرود", "فخراباد", "مرادلو", "قصابه", "النی", "گرمی", "زهرا", "اولتان", "مغان سر", "اسلام اباد", "فیروزآباد", "گیوی", "نمین", "آبی بیگلو", "عنبران", "نیر", "کوراییم", "سرعین", "اردیموسی", "بران علیا", "اصلاندوز", "زیوه", "تازه کندانگوت" }),
        ("اصفهان", new[] { "اصفهان", "کاشان", "نجف‌آباد", "خمینی‌شهر", "اردستان", "زواره", "مهاباد", "قهجاورستان", "بهارستان", "زیار", "درچه", "کوشک", "اصغرآباد", "ویست", "خوانسار", "سمیرم", "حنا", "ونک", "کمه", "بیده", "فتح آباد", "داران", "دامنه", "فریدونشهر", "برف انبار", "طاد", "بوستان زر", "فلاورجان", "کلیشاد و سودرجان", "قهدریجان", "پیربکران", "ابریشم", "بهاران شهر", "اشترجان", "زازران", "مینادشت", "شهرضا", "منظریه", "قمصر", "نیاسر", "جوشقان قالی", "برزک", "مشکات", "کامو و چوگان", "گلپایگان", "گوگد", "گلشهر", "باغ بهادران", "چمگردان", "زرین شهر", "سده لنجان", "ورنامخواست", "چرمهین", "فولادشهر", "زاینده رود", "باغشاد", "انارک", "نایین", "بافران", "دهق", "علویجه", "جوزدان", "گلدشت", "کهریزسنگ", "بادرود", "نطنز", "خالدآباد", "طرق رود", "شاهین شهر", "گزبرخوار", "میمه", "وزوان", "گرگاب", "لای بید", "مبارکه", "مجلسی", "دیزیچه", "طالخونچه", "کرکوند", "زیباشهر", "ده سرخ", "آران و بیدگل", "ابوزیدآباد", "نوش آباد", "سفید شهر", "تیران", "عسگران", "رضوانشهر", "چادگان", "رزوه", "دهاقان", "گلشن", "حبیب آباد", "خورزوق", "دستگرد", "دولت آباد", "شاپورآباد", "کمشچه", "سین", "خور", "فرخی", "جندق", "بویین و میاندشت", "افوس", "کوهپایه", "سجزی", "تودشک", "نیک آباد", "حسن اباد", "محمدآباد", "نصرآباد", "ورزنه", "هرند", "اژیه" }),
        ("البرز", new[] { "کرج", "فردیس", "نظرآباد", "هشتگرد", "آسارا", "ماهدشت", "کمال شهر", "محمدشهر", "گرمدره", "گلسار", "کوهسار", "مهستان", "تنکمان", "طالقان", "اشتهارد", "پلنگ آباد", "مشکین‌دشت", "چهارباغ" }),
        ("ایلام", new[] { "ایلام", "دهلران", "ایوان", "آبدانان", "جعفراباد", "دره شهر", "ماژین", "دشت عباس", "میمه", "موسیان", "پهله", "سرابله", "آسمان آباد", "شباب", "بلاوه", "صالح آباد", "مهران", "سراب باغ", "مورموری", "زرنه", "ارکواز", "دلگشا", "مهر", "لومار", "بدره", "چشمه شیرین", "توحید", "چوار" }),
        ("بوشهر", new[] { "بوشهر", "برازجان", "گناوه", "کنگان", "خارک", "چغادک", "عالی شهر", "اهرم", "دلوار", "آباد", "سعد آباد", "شبانکاره", "آب پخش", "دالکی", "وحدتیه", "تنگ ارم", "کلمه", "بوشکان", "خورموج", "شنبه", "کاکی", "بادوله", "بندردیر", "بردخون", "آبدان", "بردستان", "دوراهک", "شیرینو", "بندرکنگان", "بنک", "سیراف", "بندرریگ", "بندرگناوه", "بندردیلم", "امام حسن", "انارستان", "جم", "ریز", "بهارستان", "عسلویه", "نخل تقی", "چاه مبارک", "بیدخون" }),
        ("تهران", new[] { "تهران", "ری", "شهریار", "اسلامشهر", "ورامین", "پردیس", "دماوند", "رودهن", "کیلان", "آبسرد", "آبعلی", "حسن‌آباد", "باقرشهر", "کهریزک", "قیام‌دشت", "قلعه‌نو", "فشم", "لواسان", "تجریش", "شمشک", "جوادآباد", "صباشهر", "وحیدیه", "شاهدشهر", "فردوسیه", "باغستان", "اندیشه", "چهاردانگه", "احمد‌آباد مستوفی", "رباط‌کریم", "نصیرشهر", "پرند", "پاکدشت", "شریف آباد", "فرون‌آباد", "فیروزکوه", "ارجمند", "قدس", "ملارد", "صفادشت", "پیشوا", "جلیل‌آباد", "نسیم شهر", "گلستان", "صالحیه", "سعیدآباد", "خسروآباد", "بومهن", "قرچک" }),
        ("چهارمحال و بختیاری", new[] { "شهرکرد", "بروجن", "فارسان", "لردگان", "بلداجی", "فرادبنه", "گندمان", "سفیددشت", "نقنه", "هفشجان", "سورشجان", "کیان", "طاقانک", "نافچ", "سودجان", "هارونی", "جونقان", "بآباحیدر", "پردنجان", "گوجان", "چلیچه", "فیل آباد", "منج", "سردشت", "اردل", "کاج", "دشتک", "سرخون", "چلگرد", "صمصامی", "بازفت", "شلمزار", "ناغان", "گهرو", "دستنا", "سامان", "هوره", "بن", "وردنجان", "یان چشمه", "آلونی", "مال خلیفه", "فرخ شهر" }),
        ("خراسان جنوبی", new[] { "بیرجند", "قائن", "فردوس", "طبس", "قهستان", "طبس مسینا", "اسدیه", "گزیک", "سربیشه", "مود", "درح", "خضری دشت بیاض", "اسفدن", "آرین شهر", "نیمبلوک", "نهبندان", "شوسف", "سرایان", "آیسک", "سه قلعه", "باغستان", "اسلامیه", "بشرویه", "ارسک", "حاجی آباد", "زهان", "آبیز", "ماژان", "خوسف", "عشق آباد", "دیهوک" }),
        ("خراسان رضوی", new[] { "مشهد", "نیشابور", "سبزوار", "تربت حیدریه", "تایباد", "کاریز", "مشهد ریزه", "نسر", "کدکن", "بایک", "رباط سنگ", "تربت جام", "احمدآباد صولت", "نصرآباد", "نیل شهر", "سمیع آباد", "لطف آباد", "درگز", "نوخندان", "چاپشلو", "روداب", "آلماجق", "شهر کهنه", "مزرج", "باجگیران", "قوچان", "فرگ قلعه", "کاشمر", "بیدخت", "کاخک", "گناباد", "روشناوند", "رضویه", "ملک آباد", "بار", "چکنه", "چناران", "رادکان", "سیدآباد", "سده", "خواف", "سنگان", "قاسم آباد", "نشتیفان", "سلامی", "سرخس", "مزدآوند", "فریمان", "قلندر آباد", "فرهادگرد", "سفید سنگ", "بردسکن", "شهرآباد", "انابد", "رشتخوار", "جنگل", "چنار", "حسن آباد", "کلات", "شهر زو", "خلیل آباد", "کندر", "عبدل آباد", "فیض آباد", "شادمهر", "بجستان", "یونسی", "شاندیز", "طرقبه", "گرماب", "همت آباد", "فیروزه", "جغتای", "ریواده", "دولت آباد", "چخماق", "نقاب", "حکم آباد", "باخرز", "قلعه نو علیا", "سلطان آباد", "مشکان", "نوده انقلاب", "داورزن", "ریوند", "صالح آباد", "جنت آباد", "ریوش", "درود", "قدمگاه", "خرو", "اسحق آباد", "شامکان", "ششتمد", "گلمکان", "گلبهار", "عشق آباد" }),
        ("خراسان شمالی", new[] { "بجنورد", "شیروان", "اسفراین", "جاجرم", "حصارگرمخان", "چناران شهر", "سنخواست", "شوقان", "خانلق", "لوجلی", "زیارت", "قوشخانه", "فاروج", "تیتکانلو", "آشخانه", "قاضی", "آوا", "ایور", "گرمه", "درق", "راز", "غلامان", "یکه سعود", "صفی آباد", "پیش قلعه" }),
        ("خوزستان", new[] { "اهواز", "آبادان", "دزفول", "ماهشهر", "اروندکنار", "چویبده", "اندیمشک", "حسینیه", "آزادی", "چم گلک", "بیدروبه", "الهایی", "ایذه", "بندر امام خمینی", "بندر ماهشهر", "چمران", "بهبهان", "سردشت", "منصوریه", "تشان", "خرمشهر", "مینوشهر", "مقاومت", "حمزه", "شمس آباد", "سالند", "شهر امام", "صفی آباد", "میانرود", "چغامیش", "سیاه منصور", "شهیون", "منتظران", "جندی شاپور", "بستان", "سوسنگرد", "کوت سیدنعیم", "ابوحمیظه", "باوج", "رامهرمز", "سلطان آباد", "رود زرد ماشین", "شادگان", "دارخوین", "خنافره", "شوشتر", "شرافت", "گوریه", "سرداران", "عرب حسن", "مسجدسلیمان", "گلگیر", "عنبر", "شوش", "حر", "فتح المبین", "باغ ملک", "قلعه تل", "میداود", "امیدیه", "جایزان", "میانکوه", "تراز", "لالی", "هندیجان", "زهره", "رامشیر", "مشراگه", "گتوند", "ترکالکی", "صالح شهر", "سماله", "جنت مکان", "قلعه خواجه", "آبژدان", "زاووت", "هفتگل", "هویزه", "رفیع", "ملاثانی", "ویس", "شیبان", "حمیدیه", "آغاجاری", "جولکی", "کوت عبداله", "شاوور", "الوان", "دهدز", "صیدون" }),
        ("زنجان", new[] { "زنجان", "ابهر", "خرمدره", "قیدار", "صایین قلعه", "هیدج", "سهرورد", "گرماب", "سجاس", "زرین رود", "کرسف", "نوربهار", "ارمغانخانه", "نیک پی", "زرین آباد", "حلب", "گیلوان", "آب بر", "چورزق", "ماه نشان", "دندی", "گوزلدره‌ سفلی", "سلطانیه" }),
        ("سمنان", new[] { "سمنان", "شاهرود", "دامغان", "گرمسار", "امیریه", "دیباج", "کلاته", "بسطام", "مجن", "کلاته خیج", "بیارجمند", "رودیان", "ایوانکی", "شهمیرزاد", "مهدی شهر", "درجزین", "آرادان", "کهن آباد", "میامی", "رضوان", "سرخه" }),
        ("سیستان و بلوچستان", new[] { "زاهدان", "زابل", "ایرانشهر", "چابهار", "بزمان", "چاه بهار", "پلان", "خاش", "ده رییس", "اسماعیل آباد", "بنجار", "نصرت آباد", "سرجنگل", "اسفندک", "سراوان", "محمدی", "گشت", "سیرکان", "چانف", "نیک شهر", "بنت", "راسک", "پیشین", "پارود", "کنارک", "زهک", "جزینک", "دوست محمد", "قرقری", "گلمورتی", "چگرد", "مهرستان", "آشار", "سیب", "سوران", "هیدوچ", "ادیمی", "علی اکبر", "محمدآباد", "لادیز", "میرجاوه", "ریگ ملک", "قصرقند", "ساربوک", "فنوج", "گتیج", "قاسم آباد", "محمدان", "بمپور", "نوک آباد", "بریس", "نگور", "سرباز", "جالق", "اسپکه", "زرآباد" }),
        ("فارس", new[] { "شیراز", "مرودشت", "کازرون", "لار", "آباده", "صغاد", "بهمن", "ایزدخواست", "سورمق", "استهبان", "رونیز", "ایج", "اقلید", "دژکرد", "حسن آباد", "سده", "جهرم", "قطب آباد", "دوزه", "پاسخن", "داراب", "فدامی", "دو برجی", "جنت شهر", "رستاق", "اردکان", "هماشهر", "شهر صدرا", "خانه زنیان", "داریان", "فسا", "زاهدشهر", "ششده", "نوبندگان", "قره بلاغ", "میانشهر", "فیروزآباد", "میمند", "خشت", "کنارتخته", "بالاده", "لطیفی", "بنارویه", "بیرم", "خور", "عماد شهر", "دهکویه", "فتح آباد", "رامجرد", "سیدان", "کامفیروز", "خانیمن", "فاروق", "زنگی آباد", "نورآباد", "خومه زار", "بابامنیر", "نی ریز", "قطرویه", "مشکان", "خیرگو", "لامرد", "اشکنان", "اهل", "علامرودشت", "چاه ورز", "بوانات", "مزایجان", "ارسنجان", "صفاشهر", "قادرآباد", "حاجی آباد", "شهرپیر", "دبیران", "قیر", "امام شهر", "مبارک آباد دیز", "کارزین/فتح آباد", "افزر", "مهر", "گله دار", "وراوی", "اسیر", "خوزی", "فال", "فراشبند", "دهرم", "نوجین", "سعادت شهر", "مادر سلیمان", "خنج", "محمله", "سروستان", "کوهنجان", "مصیری", "کوپن", "گراش", "ارد", "اکبرآباد", "مظفری", "کوار", "طسوج", "خرامه", "سلطان شهر", "معزآباد جابری", "خیرآباد", "رحمت آباد", "زرقان", "لپویی", "بیضا", "توجردی", "باغ صفا", "حسامی", "کره ای", "قایمیه", "نودان", "خاوران", "باب انار", "خواجه جمالی", "تم شولی", "آباده طشک", "کوره", "بیدشهر", "اوز", "بلغان", "جویم" }),
        ("قزوین", new[] { "قزوین", "الوند", "آبیک", "بوئین‌زهرا", "شال", "دانسفهان", "ارداق", "سگزآباد", "عصمت آباد", "تاکستان", "اسفرورین", "ضیاآباد", "خرمدشت", "نرجه", "اقبالیه", "محمودآبادنمونه", "معلم کلایه", "رازمیان", "کوهین", "سیردان", "خاکعلی", "زیاران", "قشلاق", "شریفیه", "محمدیه", "بیدستان", "آوج", "آبگرم" }),
        ("قم", new[] { "قم", "جعفرآباد", "قنوات", "کهک", "سلفچگان", "دستجرد", "قاهان", "جعفریه" }),
        ("کردستان", new[] { "سنندج", "سقز", "مریوان", "بانه", "آرمرده", "کانی سور", "بویین سفلی", "بیجار", "یاسوکند", "بابارشانی", "توپ آغاج", "پیرتاج", "صاحب", "سنته", "شویشه", "حسین آباد", "مالوجه", "سریش آباد", "قروه", "دلبران", "دزج", "کانی دینار", "چناره", "برده رشه", "دیواندره", "زرینه", "هزارکانیان", "کامیاران", "موچش", "سروآباد", "اورامان تخت", "دهگلان", "بلبان آباد" }),
        ("کرمان", new[] { "کرمان", "رفسنجان", "جیرفت", "سیرجان", "کشکوییه", "بافت", "بزنجان", "دهبکری", "بم", "بروات", "جبالبارز", "درب بهشت", "بلوک", "علی آباد", "صفاییه", "مس سرچشمه", "بهرمان", "جوادیه الهیه", "زرند", "خانوک", "ریحان", "یزدان شهر", "سیریز", "زیدآباد", "نجف شهر", "پاریز", "هماشهر", "خواجو شهر", "بلورد", "شهربابک", "خورسند", "جوزم", "خاتون آباد", "دهج", "راین", "شهداد", "گلباف", "جوپار", "ماهان", "چترود", "باغین", "محی آباد", "زنگی آباد", "کاظم آباد", "اختیارآباد", "اندوهجرد", "چاه مرید", "کهنوج", "ده کهان", "بردسیر", "لاله زار", "گلزار", "نگار", "دشتکار", "راور", "هجدک", "عنبرآباد", "مردهک", "دوساری", "منوجان", "نودژ", "کوهبنان", "کیانشهر", "رودبار", "قلعه گنج", "چاه دادخدا", "رمشک", "رحمت آباد", "عباس آباد سردار", "محمدآباد", "رابر", "هنزا", "دهنو اسلام آباد", "فهرج", "انار", "امین شهر", "نرماشیر", "نظام شهر", "پاسفید", "فاریاب", "ارزوییه", "گنبکی", "زهکلوت" }),
        ("کرمانشاه", new[] { "کرمانشاه", "اسلام‌آباد غرب", "سنقر", "هرسین", "حمیل", "رباط", "هلشی", "کوزران", "قلعه", "پاوه", "نودشه", "نوسود", "باینگان", "بانوره", "سرپل ذهاب", "سطر", "قصرشیرین", "سومار", "کنگاور", "گودین", "گیلانغرب", "سرمست", "جوانرود", "شروینه", "صحنه", "دینور", "بیستون", "تازه آباد", "ازگله", "میرآباد", "کرند", "گهواره", "ریجاب", "شاهو", "روانسر" }),
        ("کهگیلویه و بویراحمد", new[] { "یاسوج", "دوگنبدان", "دهدشت", "لیکک", "سپیدار", "چیتاب", "گراب سفلی", "سوق", "قلعه رییسی", "دیشموک", "سی سخت", "پاتاوه", "قلعه ممبی", "سرآسیاب یوسفی", "چرام", "سرفاریاب", "باشت", "بوستان", "لنده", "مارگون" }),
        ("گلستان", new[] { "گرگان", "گنبدکاووس", "علی‌آباد", "آق‌قلا", "بندرگز", "نوکنده", "بندرترکمن", "سیجوال", "فاضل آباد", "مزرعه", "سنگدوین", "کردکوی", "جلین", "سرخنکلاته", "قرق", "کرند", "اینچه برون", "القجر", "مینودشت", "دوزین", "انبار آلوم", "کلاله", "فراغی", "آزادشهر", "نوده خاندوز", "نگین شهر", "خان ببین", "رامیان", "دلند", "تاتار علیا", "مراوه", "گلیداغ", "گمیش تپه", "سیمین شهر", "ینقاق", "گالیکش", "صادق آباد" }),
        ("گیلان", new[] { "رشت", "انزلی", "لاهیجان", "آستارا", "لوندویل", "کیاشهر", "آستانه اشرفیه", "بندرانزلی", "هشتپر (تالش)", "لیسار", "اسالم", "حویق", "چوبر", "پیربازار", "خشکبیجار", "کوچصفهان", "لشت نشاء", "سنگر", "لولمان", "لوشان", "رودبار", "منجیل", "جیرنده", "رستم آباد", "توتکابن", "بره سر", "چابکسر", "رحیم آباد", "رودسر", "کلاچای", "واجارگاه", "طاهرگوراب", "ضیابر", "صومعه سرا", "مرجقل", "گوراب زرمیخ", "فومن", "ماسوله", "ماکلوان", "کومله", "لنگرود", "چاف و چمخاله", "شلمان", "اطاقور", "رودبنه", "شفت", "احمد سرگوراب", "املش", "رانکوه", "پره سر", "رضوانشهر", "سیاهکل", "دیلمان", "ماسال", "بازار جمعه", "چوکام", "خمام" }),
        ("لرستان", new[] { "خرم‌آباد", "بروجرد", "دورود", "کوهدشت", "تیتکان بزنوید", "الیگودرز", "شول آباد", "چمن سلطان", "شاهپوراباد", "اشترینان", "ونایی", "زاغه", "سپیددشت", "بیران شهر", "نورآباد", "هفت چشمه", "برخوردار", "چالانچولان", "گراب", "کوهنانی", "درب گنبد", "ازنا", "مومن آباد", "پلدختر", "سراب حمام", "الشتر", "فیروزآباد", "سراب دوره", "ویسیان", "چم پلک", "چقابل", "سوری", "معمولان" }),
        ("مازندران", new[] { "ساری", "بابل", "آمل", "قائم‌شهر", "رینه", "گزنک", "دابودشت", "امامزاده عبدالله", "بابکان", "امیرکلا", "خوش رودپی", "گلوگاه", "مرزیکلا", "زرگر", "گتاب", "بهشهر", "رستمکلا", "خلیل شهر", "شیرود", "تنکابن", "خرم آباد", "نشتارود", "دالخانی", "رامسر", "کتالم و سادات شهر", "اکند", "کیاسر", "فریم", "پایین هولار", "فرح آباد", "آلاشت", "پل سفید", "زیرآب", "ارطه", "نور", "رویان", "چمستان", "بلده", "ایزدشهر", "نوشهر", "پول", "کجور", "بابلسر", "بهنمیر", "هادی شهر", "محمودآباد", "سرخرود", "نکا", "چالوس", "مرزن آباد", "هچیرود", "لاریم", "جویبار", "کوهی خیل", "آستانه سرا", "فریدونکنار", "سلمان شهر", "عباس آباد", "کلارآباد", "سورک", "طبقده", "کیاکلا", "شیرگاه", "کلاردشت" }),
        ("مرکزی", new[] { "اراک", "ساوه", "خمین", "محلات", "کارچان", "ساروق", "داودآباد", "آشتیان", "تفرش", "قورچی باشی", "دلیجان", "نراق", "غرق آباد", "نوبران", "آوه", "آستانه", "شازند", "مهاجران", "هندودر", "توره", "شهباز", "نیمور", "زاویه", "مامونیه", "خشکرود", "پرندک", "رازقان", "کمیجان", "میلاجرد", "جاورسیان", "خنداب", "فرمهین", "خنجین", "تلخاب" }),
        ("هرمزگان", new[] { "بندرعباس", "قشم", "میناب", "بندر لنگه", "تنب بزرگ", "ابوموسی", "شمیل", "هرمز", "قلعه قاضی", "تخت", "فین", "تازیان پایین", "کنگ", "کیش", "چارک", "لمزان", "رمکان", "لافت", "سوزا", "درگهان", "طبل", "زهوکی", "کرگان", "هشتبندی", "سندرک", "تیرور", "بند زرک", "بندر جاسک", "لیردف", "دهبارز", "بیکاء", "زیارتعلی", "بالا شهر", "حاجی آباد", "سرگز", "فارغان", "بستک", "جناح", "هنگوییه", "کوهیچ", "کهورستان", "خمیر", "رویدر", "پل", "پارسیان", "کوشکنار", "دشتی", "سیریک", "گروک", "کوهستک", "سردشت", "گوهران" }),
        ("همدان", new[] { "همدان", "ملایر", "نهاوند", "کبودرآهنگ", "تویسرکان", "سرکان", "فرسفج", "علی آباددمق", "سامن", "ازندریان", "جوکار", "زنگنه", "اسلام شهر آق گل", "فیروزان", "برزول", "گیان", "مریانج", "جورقان", "قهاوند", "گل تپه", "شیرین سو", "اسدآباد", "آجین", "پالیز", "بهار", "لالجین", "صالح آباد", "مهاجران", "رزن", "دمق", "فامنین", "شاهنجرین", "قروه درگزین", "کرفس" }),
        ("یزد", new[] { "یزد", "میبد", "اردکان", "بافق", "احمد‌آباد", "عقدا", "خرانق", "تفت", "نیر", "بخ", "مهریز", "شاهدیه", "حمیدیا", "بفروییه", "ندوشن", "ابرکوه", "مهردشت", "اشکذر", "خضرآباد", "مجومرد", "هرات", "بهاباد", "مروست", "زارچ" }),
    };

    /// <summary>
    /// افزودن idempotent شهرهای مفقود بر اساس (استان، نام). شهرهای موجود و محتوای سئوی آن‌ها دست‌نخورده می‌مانند.
    /// </summary>
    private static async Task SeedAdditionalCitiesAsync(ApplicationDbContext context)
    {
        var existing = await context.Cities.AsNoTracking()
            .Select(c => new { c.Province, c.Name })
            .ToListAsync();

        var existingKeys = new HashSet<string>(
            existing.Select(c => $"{c.Province ?? string.Empty}|{c.Name}"), StringComparer.Ordinal);
        var usedSlugs = new HashSet<string>(
            await context.Cities.AsNoTracking().Select(c => c.Slug).ToListAsync(),
            StringComparer.OrdinalIgnoreCase);

        var order = await context.Cities.AnyAsync() ? await context.Cities.MaxAsync(c => c.DisplayOrder) : 0;
        if (order < 100) order = 100;

        var newCities = new List<City>();
        foreach (var (province, cityNames) in IranProvinceCities)
        {
            foreach (var name in cityNames)
            {
                if (!existingKeys.Add($"{province}|{name}")) continue;

                var baseSlug = SlugifyCity(name);
                var slug = baseSlug;
                var suffix = 1;
                while (!usedSlugs.Add(slug))
                {
                    suffix++;
                    slug = $"{baseSlug}-{suffix}";
                }

                newCities.Add(new City
                {
                    Name = name,
                    Slug = slug,
                    EnglishSlug = BuildCityEnglishSlug(name, slug),
                    Province = province,
                    IsActive = true,
                    DisplayOrder = order++
                });
            }
        }

        if (newCities.Count > 0)
        {
            context.Cities.AddRange(newCities);
            await context.SaveChangesAsync();
        }

        // تکمیل نامک انگلیسی شهرهای موجود که هنوز مقدار ندارند (idempotent).
        await BackfillCityEnglishSlugsAsync(context);
    }

    /// <summary>
    /// تکمیل نامک انگلیسی شهرهای فاقد مقدار. برای شهرهای بزرگ از تصحیح دستی و در غیر آن
    /// از ترانسیلریشن خودکار استفاده می‌شود تا هیچ شهری بی‌نامک انگلیسی نماند.
    /// </summary>
    private static async Task BackfillCityEnglishSlugsAsync(ApplicationDbContext context)
    {
        var pending = await context.Cities
            .Where(c => c.EnglishSlug == null || c.EnglishSlug == string.Empty)
            .ToListAsync();

        if (pending.Count == 0) return;

        foreach (var city in pending)
        {
            city.EnglishSlug = BuildCityEnglishSlug(city.Name, city.Slug);
        }

        await context.SaveChangesAsync();
    }

    /// <summary>
    /// نامک انگلیسی شهر: اولویت با تصحیح دستی شهرهای بزرگ، سپس نامک لاتین موجود شهر
    /// (مثل tehran/isfahan) و در نهایت ترانسیلریشن خودکار از نام فارسی.
    /// </summary>
    private static string BuildCityEnglishSlug(string name, string? existingSlug)
    {
        var trimmed = (name ?? string.Empty).Trim();
        if (MajorCityEnglishSlugs.TryGetValue(trimmed, out var manual)) return manual;

        if (!string.IsNullOrWhiteSpace(existingSlug) && IsLatinSlug(existingSlug!))
        {
            return existingSlug!.Trim().ToLowerInvariant();
        }

        var transliterated = TransliterateToLatin(trimmed);
        return string.IsNullOrEmpty(transliterated) ? "city" : transliterated;
    }

    /// <summary>آیا نامک صرفاً از حروف/ارقام لاتین و خط تیره ساخته شده است؟</summary>
    private static bool IsLatinSlug(string value)
    {
        var hasLetterOrDigit = false;
        foreach (var ch in value)
        {
            var lower = char.ToLowerInvariant(ch);
            if (lower is >= 'a' and <= 'z' or >= '0' and <= '9')
            {
                hasLetterOrDigit = true;
                continue;
            }

            if (lower != '-') return false;
        }

        return hasLetterOrDigit;
    }

    /// <summary>ترانسیلریشن سادهٔ حروف فارسی/عربی به لاتین برای ساخت نامک انگلیسی شهر.</summary>
    private static string TransliterateToLatin(string value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;

        var sb = new StringBuilder(value.Length * 2);
        foreach (var raw in value)
        {
            // حذف اعراب، کشیده و نویسه‌های کنترلی جهت متن.
            if (raw is '\u064B' or '\u064C' or '\u064D' or '\u064E' or '\u064F'
                or '\u0650' or '\u0651' or '\u0652' or '\u0640' or '\u200c' or '\u200e' or '\u200f')
            {
                continue;
            }

            if (raw is ' ' or '\u00A0') continue;

            if (PersianToLatinMap.TryGetValue(raw, out var mapped))
            {
                sb.Append(mapped);
                continue;
            }

            var lower = char.ToLowerInvariant(raw);
            if (lower is >= 'a' and <= 'z' or >= '0' and <= '9')
            {
                sb.Append(lower);
            }
        }

        var slug = sb.ToString();
        return slug.Length > 100 ? slug[..100] : slug;
    }

    private static readonly Dictionary<char, string> PersianToLatinMap = new()
    {
        ['ا'] = "a", ['آ'] = "a", ['أ'] = "a", ['إ'] = "a", ['ء'] = "", ['ب'] = "b",
        ['پ'] = "p", ['ت'] = "t", ['ث'] = "s", ['ج'] = "j", ['چ'] = "ch", ['ح'] = "h",
        ['خ'] = "kh", ['د'] = "d", ['ذ'] = "z", ['ر'] = "r", ['ز'] = "z", ['ژ'] = "zh",
        ['س'] = "s", ['ش'] = "sh", ['ص'] = "s", ['ض'] = "z", ['ط'] = "t", ['ظ'] = "z",
        ['ع'] = "", ['غ'] = "gh", ['ف'] = "f", ['ق'] = "gh", ['ک'] = "k", ['گ'] = "g",
        ['ل'] = "l", ['م'] = "m", ['ن'] = "n", ['و'] = "v", ['ه'] = "h", ['ی'] = "y",
        ['ي'] = "y", ['ك'] = "k", ['ى'] = "y", ['ة'] = "h", ['ئ'] = "y", ['ؤ'] = "o",
        ['۰'] = "0", ['۱'] = "1", ['۲'] = "2", ['۳'] = "3", ['۴'] = "4",
        ['۵'] = "5", ['۶'] = "6", ['۷'] = "7", ['۸'] = "8", ['۹'] = "9"
    };

    /// <summary>تصحیح دستی نامک انگلیسی شهرهای بزرگ و پرکاربرد (شکل رایج لاتین).</summary>
    private static readonly Dictionary<string, string> MajorCityEnglishSlugs = new(StringComparer.Ordinal)
    {
        ["تهران"] = "tehran",
        ["کرج"] = "karaj",
        ["اصفهان"] = "isfahan",
        ["مشهد"] = "mashhad",
        ["شیراز"] = "shiraz",
        ["تبریز"] = "tabriz",
        ["اهواز"] = "ahvaz",
        ["قم"] = "qom",
        ["کرمانشاه"] = "kermanshah",
        ["ارومیه"] = "urmia",
        ["رشت"] = "rasht",
        ["زاهدان"] = "zahedan",
        ["همدان"] = "hamedan",
        ["کرمان"] = "kerman",
        ["یزد"] = "yazd",
        ["اردبیل"] = "ardabil",
        ["بندرعباس"] = "bandar-abbas",
        ["اراک"] = "arak",
        ["اسلامشهر"] = "eslamshahr",
        ["زنجان"] = "zanjan",
        ["سنندج"] = "sanandaj",
        ["قزوین"] = "qazvin",
        ["خرم‌آباد"] = "khorramabad",
        ["گرگان"] = "gorgan",
        ["ساری"] = "sari",
        ["بابل"] = "babol",
        ["آمل"] = "amol",
        ["قائم‌شهر"] = "qaemshahr",
        ["ورامین"] = "varamin",
        ["نجف‌آباد"] = "najafabad",
        ["کاشان"] = "kashan",
        ["شهریار"] = "shahriar",
        ["دزفول"] = "dezful",
        ["آبادان"] = "abadan",
        ["بروجرد"] = "borujerd",
        ["بجنورد"] = "bojnord",
        ["بیرجند"] = "birjand",
        ["ایلام"] = "ilam",
        ["بوشهر"] = "bushehr",
        ["شهرکرد"] = "shahrekord",
        ["یاسوج"] = "yasuj",
        ["سمنان"] = "semnan",
        ["کاشمر"] = "kashmar",
        ["سبزوار"] = "sabzevar",
        ["نیشابور"] = "neyshabur",
        ["انزلی"] = "anzali",
        ["لاهیجان"] = "lahijan",
        ["مراغه"] = "maragheh",
        ["خوی"] = "khoy",
        ["مهاباد"] = "mahabad",
        ["بوکان"] = "bukan",
        ["سقز"] = "saqqez",
        ["مریوان"] = "marivan",
        ["رفسنجان"] = "rafsanjan",
        ["سیرجان"] = "sirjan",
        ["جیرفت"] = "jiroft",
        ["بم"] = "bam",
        ["زابل"] = "zabol",
        ["ایرانشهر"] = "iranshahr",
        ["چابهار"] = "chabahar",
        ["خرمشهر"] = "khorramshahr",
        ["بندر ماهشهر"] = "bandar-mahshahr",
        ["ماهشهر"] = "mahshahr",
        ["شوشتر"] = "shushtar",
        ["اندیمشک"] = "andimeshk",
        ["بهبهان"] = "behbahan",
        ["مرودشت"] = "marvdasht",
        ["کازرون"] = "kazerun",
        ["جهرم"] = "jahrom",
        ["فسا"] = "fasa",
        ["داراب"] = "darab",
        ["قشم"] = "qeshm",
        ["میناب"] = "minab",
        ["کیش"] = "kish",
        ["نطنز"] = "natanz",
        ["شهرضا"] = "shahreza",
        ["خمینی‌شهر"] = "khomeinishahr",
        ["فولادشهر"] = "fooladshahr",
        ["پاکدشت"] = "pakdasht",
        ["پردیس"] = "pardis",
        ["رباط‌کریم"] = "robatkarim",
        ["نسیم شهر"] = "nasimshahr",
        ["قدس"] = "qods",
        ["ملارد"] = "malard",
        ["گنبدکاووس"] = "gonbad-kavus",
        ["تربت حیدریه"] = "torbat-heydarieh",
        ["تربت جام"] = "torbat-jam",
        ["بندر لنگه"] = "bandar-lengeh"
    };

    /// <summary>ساخت نامک شهر از نام فارسی با حفظ حروف فارسی/ارقام (هم‌سو با الگوی نامک محتوای سایت).</summary>
    private static string SlugifyCity(string name)
    {
        var normalized = name.Trim().ToLowerInvariant().Replace('\u200c', '-').Replace(' ', '-');
        var sb = new StringBuilder(normalized.Length);
        var lastDash = false;
        foreach (var ch in normalized)
        {
            if (char.IsLetterOrDigit(ch))
            {
                sb.Append(ch);
                lastDash = false;
            }
            else if (ch == '-' && !lastDash && sb.Length > 0)
            {
                sb.Append('-');
                lastDash = true;
            }
        }

        var slug = sb.ToString().Trim('-');
        return string.IsNullOrEmpty(slug) ? "city" : slug;
    }

    // ==================== محتوای نمونهٔ شهرهای شاخص (تهران و کرج) ====================

    /// <summary>تصویر شاخص مرتبط برای شهر تهران (پرستار و مراقبت از سالمند در منزل) به‌صورت مسیر محلی معتبر.</summary>
    private const string TehranShowcaseImage = "/images/content/content-city-tehran.jpg";

    /// <summary>تصویر شاخص مرتبط برای شهر کرج (مراقب و سالمند در منزل) به‌صورت مسیر محلی معتبر.</summary>
    private const string KarajShowcaseImage = "/images/content/content-city-karaj.jpg";

    /// <summary>مناطق و محله‌های نمونهٔ تهران (۲۲ منطقهٔ شهرداری + محله‌های شناخته‌شده).</summary>
    private static readonly string[] TehranShowcaseAreas =
    {
        "منطقه ۱", "منطقه ۲", "منطقه ۳", "منطقه ۴", "منطقه ۵", "منطقه ۶", "منطقه ۷", "منطقه ۸",
        "منطقه ۹", "منطقه ۱۰", "منطقه ۱۱", "منطقه ۱۲", "منطقه ۱۳", "منطقه ۱۴", "منطقه ۱۵", "منطقه ۱۶",
        "منطقه ۱۷", "منطقه ۱۸", "منطقه ۱۹", "منطقه ۲۰", "منطقه ۲۱", "منطقه ۲۲",
        "نیاوران", "تجریش", "زعفرانیه", "ولنجک", "الهیه", "فرمانیه", "کامرانیه", "اقدسیه", "ازگل", "سوهانک",
        "شهرک غرب", "شهرک قدس", "شهرک نفت", "شهرک پرواز", "شهرک امید", "شهرک شهید محلاتی",
        "سعادت‌آباد", "پونک", "ونک", "جنت‌آباد", "پاسداران", "یوسف‌آباد", "میرداماد", "جردن", "امیرآباد",
        "گیشا (کوی نصر)", "شهرآرا", "کریم‌خان زند", "ولیعصر", "هفت‌تیر", "فردوسی", "جمهوری", "قیطریه",
        "بهارستان", "مولوی", "دروازه شمیران", "دروازه دولت", "نارمک", "هفت‌حوض", "تهران‌نو", "رسالت",
        "هنگام", "افسریه", "جوادیه", "خزانه", "شهرزیبا", "شهران", "اکباتان", "آیت‌الله سعیدی",
        "یافت‌آباد", "کن", "مهرآباد", "آذربایجان", "صادقیه", "تهرانسر", "بلوار فردوس", "حکیمیه", "لویزان",
        "استاد معین", "دولت‌آباد", "شهرک دانشگاه", "شهرک اکباتان",
    };

    /// <summary>مناطق و محله‌های نمونهٔ کرج (مناطق شهرداری + محله‌های شناخته‌شده).</summary>
    private static readonly string[] KarajShowcaseAreas =
    {
        "منطقه ۱", "منطقه ۲", "منطقه ۳", "منطقه ۴", "منطقه ۵", "منطقه ۶", "منطقه ۷", "منطقه ۸",
        "منطقه ۹", "منطقه ۱۰",
        "گوهردشت", "مهرشهر", "عظیمیه", "جهانشهر", "باغستان", "کیان‌مهر", "اسلام‌آباد", "هفت‌تیر",
        "دهقان‌ویلا", "مصطفی‌آباد", "وحدت", "کلاک", "آق‌تپه", "شمس‌آباد", "شهرک خاتم", "شهرک بنفشه",
        "رجایی‌شهر", "حصارک", "گلسار", "ماهدشت", "محمدشهر", "مشکین‌آباد", "خرمدشت", "سرحدآباد",
        "شهرک ابریشم", "فردیس", "گرمدره", "هشتگرد", "نظرآباد", "کمال‌شهر",
    };

    /// <summary>
    /// مشخصات خدمت شهری نمونه (برای اتصال خدمت پایه به شهر).
    /// <c>Code</c> کد معنایی خدمت (در دیتابیس‌های جدید) و <c>Title</c> عنوان فارسی خدمت پایه است؛
    /// اتصال ابتدا با کد و در صورت نبود، با عنوان انجام می‌شود تا با همهٔ نسخه‌های دیتابیس سازگار باشد.
    /// </summary>
    private sealed record ShowcaseServiceSpec(
        string Code, string Title, string CityTitle, string CityDescription, string ServiceType,
        decimal? MinPrice, string? PriceUnit, bool ShowPrice,
        int ResponseMinutes, bool Has24h, bool Featured);

    /// <summary>خدمات نمونهٔ شهر تهران.</summary>
    private static readonly ShowcaseServiceSpec[] TehranShowcaseServices =
    {
        new("ELDER", "سالمندیار", "پرستار و مراقب سالمند در منزل تهران",
            "مراقبت شبانه‌روزی و شیفتی از سالمند در منزل؛ کمک در فعالیت‌های روزمره، مدیریت دارو، پایش علائم حیاتی و همراهی بیمار در تمام مناطق تهران.",
            "حضوری", 350000m, "shift", true, 45, true, true),
        new("ICU", "پرستار ICU در منزل", "پرستار ICU در منزل تهران",
            "مراقبت ویژه از بیماران بستری در منزل؛ ونتیلاتور، تراکئوستومی، PEG و پایش مداوم توسط پرستار متخصص ICU.",
            "حضوری", 5500000m, "daily", true, 60, true, true),
        new("WOUND", "پانسمان", "پانسمان تخصصی زخم در منزل تهران",
            "پانسمان زخم بستر، زخم دیابتی و زخم جراحی با جدیدترین پوشش‌های پزشکی توسط پرستار متخصص زخم.",
            "حضوری", 550000m, "session", true, 60, false, true),
        new("INJECTION", "تزریقات", "تزریقات و سرم‌تراپی در منزل تهران",
            "تزریق عضلانی و وریدی و سرم‌تراپی در منزل با رعایت کامل اصول استریل توسط پرستار.",
            "حضوری", null, null, false, 45, true, false),
        new("PHYSIO", "فیزیوتراپی", "فیزیوتراپی در منزل تهران",
            "توانبخشی حرکتی و فیزیوتراپی در منزل برای سالمندان و بیماران پس از عمل با فیزیوتراپیست مجرب.",
            "حضوری", null, null, false, 90, false, false),
        new("CATHETER", "تعویض سوند", "تعویض سوند در منزل تهران",
            "تعویض سوند ادراری در منزل به‌صورت ایمن و استریل توسط پرستار.",
            "حضوری", null, null, false, 60, false, false),
        new("DOCTOR", "ویزیت پزشک عمومی", "ویزیت پزشک عمومی در منزل تهران",
            "ویزیت و معاینهٔ بیمار در منزل توسط پزشک عمومی با صدور نسخه و درخواست آزمایش.",
            "حضوری", null, null, false, 120, false, false),
        new("SUCTION", "ساکشن", "ساکشن در منزل تهران",
            "ساکشن ترشحات تنفسی در منزل برای بیماران با نیاز تنفسی.",
            "حضوری", null, null, false, 60, false, false),
        new("", "حمام بیمار", "حمام و استحمام بیمار در منزل تهران",
            "کمک در استحمام بیمار و سالمند کم‌تحرک در منزل توسط مراقب آموزش‌دیده با رعایت اصول بهداشت و ایمنی.",
            "حضوری", null, null, false, 90, false, false),
    };

    /// <summary>خدمات نمونهٔ شهر کرج.</summary>
    private static readonly ShowcaseServiceSpec[] KarajShowcaseServices =
    {
        new("ELDER", "سالمندیار", "پرستار و مراقب سالمند در منزل کرج",
            "مراقبت شبانه‌روزی و شیفتی از سالمند در منزل؛ کمک در فعالیت‌های روزمره، مدیریت دارو و همراهی بیمار در مناطق و شهرک‌های کرج.",
            "حضوری", 350000m, "shift", true, 45, true, true),
        new("ICU", "پرستار ICU در منزل", "پرستار ICU در منزل کرج",
            "مراقبت ویژه از بیماران بستری در منزل؛ ونتیلاتور، تراکئوستومی و پایش مداوم توسط پرستار متخصص ICU.",
            "حضوری", 5500000m, "daily", true, 60, true, true),
        new("WOUND", "پانسمان", "پانسمان تخصصی زخم در منزل کرج",
            "پانسمان زخم بستر، زخم دیابتی و زخم جراحی با جدیدترین پوشش‌های پزشکی توسط پرستار متخصص زخم.",
            "حضوری", 550000m, "session", true, 60, false, true),
        new("INJECTION", "تزریقات", "تزریقات و سرم‌تراپی در منزل کرج",
            "تزریق عضلانی و وریدی و سرم‌تراپی در منزل با رعایت کامل اصول استریل توسط پرستار.",
            "حضوری", null, null, false, 45, true, false),
        new("PHYSIO", "فیزیوتراپی", "فیزیوتراپی در منزل کرج",
            "توانبخشی حرکتی و فیزیوتراپی در منزل برای سالمندان و بیماران پس از عمل با فیزیوتراپیست مجرب.",
            "حضوری", null, null, false, 90, false, false),
        new("CATHETER", "تعویض سوند", "تعویض سوند در منزل کرج",
            "تعویض سوند ادراری در منزل به‌صورت ایمن و استریل توسط پرستار.",
            "حضوری", null, null, false, 60, false, false),
        new("DOCTOR", "ویزیت پزشک عمومی", "ویزیت پزشک عمومی در منزل کرج",
            "ویزیت و معاینهٔ بیمار در منزل توسط پزشک عمومی با صدور نسخه و درخواست آزمایش.",
            "حضوری", null, null, false, 120, false, false),
        new("SUCTION", "ساکشن", "ساکشن در منزل کرج",
            "ساکشن ترشحات تنفسی در منزل برای بیماران با نیاز تنفسی.",
            "حضوری", null, null, false, 60, false, false),
        new("", "حمام بیمار", "حمام و استحمام بیمار در منزل کرج",
            "کمک در استحمام بیمار و سالمند کم‌تحرک در منزل توسط مراقب آموزش‌دیده با رعایت اصول بهداشت و ایمنی.",
            "حضوری", null, null, false, 90, false, false),
    };

    /// <summary>
    /// تکمیل idempotent محتوای غنی و سئو-محور شهرهای شاخص (تهران و کرج) به‌عنوان الگوی سایر شهرها.
    /// محتوای متنی فقط در «نخستین اجرا» (وقتی HeroTitle خالی است) نوشته می‌شود تا ویرایش‌های بعدی
    /// ادمین بازنویسی نشوند؛ اما مناطق و خدمات شهری همیشه به‌صورت idempotent تکمیل می‌شوند.
    /// </summary>
    private static async Task SeedShowcaseCitiesAsync(ApplicationDbContext context)
    {
        var jsonOptions = CreateContentJsonOptions();
        var now = DateTime.UtcNow;

        var definitions = await context.ServiceDefinitions.AsNoTracking().ToListAsync();

        // تطبیق خدمات نمونه با تعریف‌های خدمت پایه؛ ابتدا با «کد» و در صورت نبود با «عنوان فارسی».
        // این کار سامانه را با هر دو نوع دیتابیس (کدهای معنایی و کدهای قدیمی legacy) سازگار می‌کند.
        var defByCode = new Dictionary<string, ServiceDefinition>(StringComparer.OrdinalIgnoreCase);
        var defByTitle = new Dictionary<string, ServiceDefinition>(StringComparer.Ordinal);
        foreach (var def in definitions)
        {
            if (!string.IsNullOrWhiteSpace(def.Code))
                defByCode[def.Code.Trim()] = def;
            var title = def.Title?.Trim();
            if (!string.IsNullOrWhiteSpace(title) && !defByTitle.ContainsKey(title))
                defByTitle[title] = def;
        }

        // نقشهٔ «شناسهٔ خدمت پایه → نامک لندینگ سئو» برای ساختن نشانی مقصد (LandingUrl) خدمات شهری.
        var landingByDefId = new Dictionary<int, string>();
        var landingProfiles = await context.ServiceSeoProfiles.AsNoTracking()
            .Select(p => new { p.ServiceDefinitionId, p.Slug })
            .ToListAsync();
        foreach (var p in landingProfiles)
        {
            if (!string.IsNullOrWhiteSpace(p.Slug))
                landingByDefId[p.ServiceDefinitionId] = p.Slug.Trim();
        }

        foreach (var slug in new[] { "tehran", "karaj" })
        {
            var city = await context.Cities
                .Include(c => c.Areas)
                .Include(c => c.CityServices)
                .FirstOrDefaultAsync(c => c.Slug == slug);
            if (city == null) continue;

            if (string.IsNullOrWhiteSpace(city.HeroTitle))
            {
                if (slug == "tehran") ApplyTehranShowcaseContent(city, jsonOptions, now);
                else ApplyKarajShowcaseContent(city, jsonOptions, now);
            }

            // اطمینان از درستی تصویر شاخص؛ اگر خالی یا آدرس تولید تصویر بیرونی (ناتوان) باشد، با مسیر محلی جایگزین می‌شود.
            EnsureShowcaseImage(city, slug == "tehran" ? TehranShowcaseImage : KarajShowcaseImage);

            EnsureShowcaseAreas(city, slug == "tehran" ? TehranShowcaseAreas : KarajShowcaseAreas, slug == "tehran", now);
            EnsureShowcaseServices(
                city,
                slug == "tehran" ? TehranShowcaseServices : KarajShowcaseServices,
                defByCode,
                defByTitle,
                landingByDefId,
                now);
        }

        await context.SaveChangesAsync();
    }

    /// <summary>محتوای کامل و سئو-محور شهر تهران.</summary>
    private static void ApplyTehranShowcaseContent(City city, JsonSerializerOptions json, DateTime now)
    {
        city.Province = "تهران";
        city.ShortDescription =
            "مرکز خدمات پرستاری و مراقبت از سالمند در منزل تهران؛ پوشش ۲۲ منطقه با پرستار متخصص، مراقب سالمند، تزریقات، پانسمان و فیزیوتراپی در منزل.";
        city.AboutRegion =
            "<p>تهران، پایتخت ایران و پرجمعیت‌ترین شهر کشور، بزرگ‌ترین بازار خدمات پرستاری و مراقبت از سالمند در منزل را دارد. در این کلان‌شهر، خانواده‌ها برای نگهداری از والدین سالمند خود بیش از هر جای دیگری به خدمات پرستاری در منزل نیاز پیدا می‌کنند. سالمندیار با شبکه‌ای از پرستاران و مراقبان تأییدشده، این خدمات را در تمام ۲۲ منطقهٔ شهرداری تهران و شهرهای پیرامون ارائه می‌دهد.</p>" +
            "<h2>خدمات پرستاری و مراقبت از سالمند در تهران</h2>" +
            "<p>خدمات سالمندیار در تهران شامل پرستار و مراقب سالمند، مراقبت شبانه‌روزی، پرستار بیمار و ICU در منزل، تزریقات و سرم‌تراپی، پانسمان تخصصی زخم، تعویض سوند، فیزیوتراپی و ویزیت پزشک در منزل است. تمام خدمات توسط نیروهای آموزش‌دیده و دارای مدارک معتبر و با رعایت اصول استریل و ایمنی ارائه می‌شوند.</p>" +
            "<h2>پوشش مناطق تهران</h2>" +
            "<p>تیم سالمندیار در مناطق شمالی از جمله نیاوران، تجریش، زعفرانیه، ولنجک، الهیه و شهرک غرب؛ در مناطق مرکزی مانند سعادت‌آباد، پونک، ونک، جنت‌آباد، پاسداران، یوسف‌آباد و میرداماد؛ و در مناطق جنوبی و شرقی مانند ری، جوادیه، خزانه، افسریه، تهران‌پارس و حکیمیه فعال است. فهرست کامل مناطق و محله‌های تحت پوشش در بخش «مناطق تحت پوشش» همین صفحه آمده است.</p>" +
            "<h2>چرا سالمندیار را انتخاب کنیم؟</h2>" +
            "<ul><li>نیروهای تأییدشده و دارای مدارک هویتی و حرفه‌ای</li><li>پاسخ‌گویی و اعزام سریع در سطح تهران</li><li>شفافیت در هزینه‌ها و مشاورهٔ رایگان پیش از انتخاب پرستار</li><li>پشتیبانی ۲۴ ساعته و امکان تغییر نیرو در صورت نارضایتی</li><li>امکان ثبت آگهی برای خانواده‌ها و ارائه‌دهندگان خدمات</li></ul>" +
            "<h2>هزینهٔ پرستار و مراقب سالمند در تهران</h2>" +
            "<p>هزینهٔ خدمات پرستاری در تهران به نوع خدمت، شیفت کاری (ساعتی، روزانه، شبانه و شبانه‌روزی) و سطح تخصص نیرو بستگی دارد. برای دریافت برآورد دقیق و شفاف، کافی است درخواست خود را ثبت کنید تا کارشناسان سالمندیار با شما تماس بگیرند.</p>" +
            "<h2>ثبت درخواست خدمات در تهران</h2>" +
            "<p>برای دریافت پرستار یا مراقب سالمند در تهران، فرم «ثبت درخواست خدمات» را تکمیل کنید یا با شمارهٔ تماس ما در ارتباط باشید. همچنین می‌توانید آگهی نیاز خود را ثبت کنید تا ارائه‌دهندگان فعال تهران آن را ببینند.</p>";
        city.HeroTitle = "خدمات پرستاری و مراقبت از سالمند در تهران";
        city.HeroSubtitle = "درخواست پرستار و مراقب سالمند، تزریقات و پانسمان در منزل به‌همراه مشاهدهٔ آگهی‌های مراقبتی در تمام مناطق تهران";
        city.HeroDescription = "سالمندیار با تیمی از پرستاران و مراقبان تأییدشده، خدمات مراقبت از سالمند را در ۲۲ منطقهٔ شهرداری تهران و شهرهای پیرامون ارائه می‌دهد. کافی است درخواست خود را ثبت کنید تا کارشناسان ما در کوتاه‌ترین زمان با شما تماس بگیرند.";
        city.HeroPrimaryButtonText = "ثبت درخواست خدمات";
        city.HeroPrimaryButtonUrl = "/portal/home-care/request";
        city.HeroSecondaryButtonText = "مشاهدهٔ آگهی‌های تهران";
        city.HeroSecondaryButtonUrl = "/ads?prov=تهران";
        city.ShowHeroPrimaryButton = true;
        city.ShowHeroSecondaryButton = true;
        city.ShowHeroStats = true;
        city.ShowCityServices = true;
        city.ShowCityAds = true;
        city.MetaTitle = "پرستار و مراقب سالمند در منزل تهران | خدمات ۲۴ ساعتهٔ سالمندیار";
        city.MetaDescription = "خدمات پرستاری و مراقبت از سالمند در منزل تهران؛ پوشش تمام ۲۲ منطقه با پرستار و مراقب سالمند، تزریقات، پانسمان و فیزیوتراپی. ثبت درخواست سریع و مشاهدهٔ آگهی‌های مراقبتی تهران.";
        city.PrimaryKeyword = "پرستار در منزل تهران";
        city.SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
        {
            "مراقب سالمند در تهران", "پرستار سالمند تهران", "تزریقات در منزل تهران", "پانسمان در منزل تهران",
            "فیزیوتراپی در منزل تهران", "استخدام پرستار در تهران", "خدمات پرستاری شبانه‌روزی تهران", "هزینه پرستار در منزل تهران"
        }, json);
        city.CanonicalUrl = "https://salmandyar.com/cities/tehran";
        city.OgTitle = "پرستار و مراقب سالمند در منزل تهران | سالمندیار";
        city.OgDescription = city.MetaDescription;
        city.TwitterCardType = "summary_large_image";
        city.CoverImageUrl = TehranShowcaseImage;
        city.OgImageUrl = TehranShowcaseImage;
        city.TwitterImageUrl = TehranShowcaseImage;
        city.PhoneNumber = string.IsNullOrWhiteSpace(city.PhoneNumber) ? "021-91009000" : city.PhoneNumber;
        city.CoveredAreas = JsonSerializer.Serialize(new[]
        {
            "تمام ۲۲ منطقهٔ شهرداری تهران", "شمال تهران: نیاوران، تجریش، زعفرانیه، ولنجک",
            "مرکز تهران: سعادت‌آباد، ونک، پونک، یوسف‌آباد", "جنوب و شرق تهران: ری، جوادیه، افسریه، تهران‌پارس",
            "شهرهای پیرامون: شهریار، اسلامشهر، پردیس"
        }, json);
        city.LocalFAQs = JsonSerializer.Serialize(new[]
        {
            new { q = "چگونه در تهران پرستار یا مراقب سالمند در منزل دریافت کنم؟", a = "کافی است فرم «ثبت درخواست خدمات» همین صفحه را پر کنید یا با شمارهٔ ۰۲۱-۹۱۰۰۹۰۰۰ تماس بگیرید؛ کارشناسان ما نوع خدمت، شیفت و منطقهٔ شما را ثبت و پرستار مناسب را معرفی می‌کنند." },
            new { q = "سالمندیار در کدام مناطق تهران خدمات ارائه می‌دهد؟", a = "خدمات سالمندیار تمام ۲۲ منطقهٔ شهرداری تهران و بسیاری از محله‌های شمال، مرکز و جنوب شهر را پوشش می‌دهد. فهرست کامل مناطق در همین صفحه آمده است." },
            new { q = "هزینهٔ پرستار و مراقب سالمند در تهران چقدر است؟", a = "هزینه بر اساس نوع خدمت و شیفت (ساعتی، روزانه، شبانه و شبانه‌روزی) متفاوت است. برای دریافت برآورد دقیق، درخواست خود را ثبت کنید تا کارشناسان ما قیمت شفاف اعلام کنند." },
            new { q = "آیا خدمات شبانه‌روزی و ۲۴ ساعته در تهران دارید؟", a = "بله. بخشی از خدمات مانند مراقبت از سالمند و پرستار ICU به‌صورت ۲۴ ساعته و در تمام روزهای هفته از جمله تعطیلات ارائه می‌شود." },
            new { q = "آیا می‌توانم پرستار یا مراقب را خودم انتخاب کنم؟", a = "در صورت وجود گزینه‌های متعدد در منطقهٔ شما، تیم پشتیبانی سالمندیار مشخصات چند پرستار یا مراقب تأییدشده را برای انتخاب شما ارائه می‌کند." },
            new { q = "برای ثبت آگهی استخدام پرستار در تهران چه کنم؟", a = "از بخش «ثبت آگهی» می‌توانید آگهی نیاز خود به پرستار یا مراقب را رایگان ثبت کنید تا پرستاران فعال تهران آن را ببینند." }
        }, json);
        city.MarketStatus = CityMarketStatus.FullyOperational;
        city.AcceptsServiceRequests = true;
        city.AcceptsAdListings = true;
        city.AcceptsNurseRecruitment = true;
        city.ProvidesDispatchedServices = true;
        city.AdOnlyMarket = false;
        city.ShowInPublicList = true;
        city.PublishStatus = CityPublishStatus.Published;
        city.IsNoIndex = false;
        city.IsNoFollow = false;
        city.IsActive = true;
        city.Latitude = 35.6892;
        city.Longitude = 51.3890;
        city.PublishedAt ??= now;
        city.UpdatedAt = now;
    }

    /// <summary>محتوای کامل و سئو-محور شهر کرج.</summary>
    private static void ApplyKarajShowcaseContent(City city, JsonSerializerOptions json, DateTime now)
    {
        city.Province = "البرز";
        city.ShortDescription =
            "خدمات پرستاری و مراقبت از سالمند در منزل کرج؛ پوشش مناطق، محله‌ها و شهرک‌ها با پرستار و مراقب سالمند، تزریقات، پانسمان و فیزیوتراپی در منزل.";
        city.AboutRegion =
            "<p>کرج، مرکز استان البرز، یکی از پرجمعیت‌ترین شهرهای ایران و از بازارهای مهم خدمات پرستاری و مراقبت از سالمند در منزل است. نزدیکی کرج به تهران و مهاجرت گسترده به این شهر، تقاضا برای مراقبت از سالمندان را در سال‌های اخیر افزایش داده است. سالمندیار با شبکه‌ای از پرستاران و مراقبان تأییدشده، خدمات مراقبتی را در مناطق، محله‌ها و شهرک‌های کرج و شهرهای پیرامون ارائه می‌دهد.</p>" +
            "<h2>خدمات پرستاری و مراقبت از سالمند در کرج</h2>" +
            "<p>خدمات سالمندیار در کرج شامل پرستار و مراقب سالمند، مراقبت شبانه‌روزی، پرستار بیمار و ICU در منزل، تزریقات و سرم‌تراپی، پانسمان تخصصی زخم، تعویض سوند، فیزیوتراپی و ویزیت پزشک در منزل است. خدمات توسط نیروهای آموزش‌دیده و دارای مدارک معتبر و با رعایت اصول ایمنی و استریل ارائه می‌شوند.</p>" +
            "<h2>پوشش مناطق کرج</h2>" +
            "<p>تیم سالمندیار در محله‌ها و شهرک‌های کرج از جمله گوهردشت، مهرشهر، عظیمیه، جهانشهر، باغستان، کیان‌مهر، هفت‌تیر، دهقان‌ویلا و همچنین شهرهای پیرامون مانند فردیس، گرمدره، ماهدشت، محمدشهر، هشتگرد و نظرآباد فعال است. فهرست کامل مناطق در بخش «مناطق تحت پوشش» همین صفحه آمده است.</p>" +
            "<h2>چرا سالمندیار در کرج؟</h2>" +
            "<ul><li>نیروهای تأییدشده و دارای مدارک هویتی و حرفه‌ای</li><li>پوشش مناطق و شهرک‌های مختلف کرج</li><li>شفافیت در هزینه‌ها و مشاورهٔ رایگان پیش از انتخاب پرستار</li><li>پشتیبانی ۲۴ ساعته و امکان تغییر نیرو در صورت نارضایتی</li><li>امکان ثبت آگهی برای خانواده‌ها و ارائه‌دهندگان خدمات</li></ul>" +
            "<h2>هزینهٔ پرستار و مراقب سالمند در کرج</h2>" +
            "<p>هزینهٔ خدمات پرستاری در کرج به نوع خدمت، شیفت کاری و سطح تخصص نیرو بستگی دارد. برای دریافت برآورد دقیق و شفاف، درخواست خود را ثبت کنید تا کارشناسان سالمندیار با شما تماس بگیرند.</p>" +
            "<h2>ثبت درخواست خدمات در کرج</h2>" +
            "<p>برای دریافت پرستار یا مراقب سالمند در کرج، فرم «ثبت درخواست خدمات» را تکمیل کنید یا با شمارهٔ تماس ما در ارتباط باشید. همچنین می‌توانید آگهی نیاز خود را ثبت کنید تا ارائه‌دهندگان فعال کرج آن را ببینند.</p>";
        city.HeroTitle = "خدمات پرستاری و مراقبت از سالمند در کرج";
        city.HeroSubtitle = "درخواست پرستار و مراقب سالمند، تزریقات و پانسمان در منزل به‌همراه مشاهدهٔ آگهی‌های مراقبتی در مناطق و شهرک‌های کرج";
        city.HeroDescription = "سالمندیار با تیمی از پرستاران و مراقبان تأییدشده، خدمات مراقبت از سالمند را در مناطق و شهرک‌های کرج و شهرهای پیرامون ارائه می‌دهد. کافی است درخواست خود را ثبت کنید تا کارشناسان ما با شما تماس بگیرند.";
        city.HeroPrimaryButtonText = "ثبت درخواست خدمات";
        city.HeroPrimaryButtonUrl = "/portal/home-care/request";
        city.HeroSecondaryButtonText = "مشاهدهٔ آگهی‌های کرج";
        city.HeroSecondaryButtonUrl = "/ads?prov=البرز";
        city.ShowHeroPrimaryButton = true;
        city.ShowHeroSecondaryButton = true;
        city.ShowHeroStats = true;
        city.ShowCityServices = true;
        city.ShowCityAds = true;
        city.MetaTitle = "پرستار و مراقب سالمند در منزل کرج | خدمات ۲۴ ساعتهٔ سالمندیار";
        city.MetaDescription = "خدمات پرستاری و مراقبت از سالمند در منزل کرج؛ پوشش مناطق و شهرک‌های کرج با پرستار و مراقب سالمند، تزریقات، پانسمان و فیزیوتراپی. ثبت درخواست سریع و مشاهدهٔ آگهی‌ها.";
        city.PrimaryKeyword = "پرستار در منزل کرج";
        city.SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
        {
            "مراقب سالمند در کرج", "پرستار سالمند کرج", "تزریقات در منزل کرج", "پانسمان در منزل کرج",
            "فیزیوتراپی در منزل کرج", "استخدام پرستار در کرج", "خدمات پرستاری شبانه‌روزی کرج", "هزینه پرستار در منزل کرج"
        }, json);
        city.CanonicalUrl = "https://salmandyar.com/cities/karaj";
        city.OgTitle = "پرستار و مراقب سالمند در منزل کرج | سالمندیار";
        city.OgDescription = city.MetaDescription;
        city.TwitterCardType = "summary_large_image";
        city.CoverImageUrl = KarajShowcaseImage;
        city.OgImageUrl = KarajShowcaseImage;
        city.TwitterImageUrl = KarajShowcaseImage;
        city.PhoneNumber = string.IsNullOrWhiteSpace(city.PhoneNumber) ? "026-91009000" : city.PhoneNumber;
        city.CoveredAreas = JsonSerializer.Serialize(new[]
        {
            "مناطق ۱ تا ۱۰ کرج", "گوهردشت، مهرشهر، عظیمیه، جهانشهر",
            "باغستان، کیان‌مهر، هفت‌تیر، دهقان‌ویلا", "فردیس، گرمدره، ماهدشت، محمدشهر",
            "هشتگرد، نظرآباد، کمال‌شهر"
        }, json);
        city.LocalFAQs = JsonSerializer.Serialize(new[]
        {
            new { q = "چگونه در کرج پرستار یا مراقب سالمند در منزل دریافت کنم؟", a = "فرم «ثبت درخواست خدمات» همین صفحه را پر کنید یا با شمارهٔ ۰۲۶-۹۱۰۰۹۰۰۰ تماس بگیرید؛ کارشناسان ما نوع خدمت، شیفت و منطقهٔ شما را ثبت و پرستار مناسب را معرفی می‌کنند." },
            new { q = "سالمندیار در کدام مناطق کرج خدمات ارائه می‌دهد؟", a = "خدمات سالمندیار در مناطق و شهرک‌های مختلف کرج از جمله گوهردشت، مهرشهر، عظیمیه، جهانشهر، باغستان و کیان‌مهر و همچنین شهرهای پیرامون ارائه می‌شود. فهرست کامل در همین صفحه آمده است." },
            new { q = "هزینهٔ پرستار و مراقب سالمند در کرج چقدر است؟", a = "هزینه بر اساس نوع خدمت و شیفت (ساعتی، روزانه، شبانه و شبانه‌روزی) متفاوت است. برای دریافت برآورد دقیق، درخواست خود را ثبت کنید تا کارشناسان ما قیمت شفاف اعلام کنند." },
            new { q = "آیا خدمات شبانه‌روزی در کرج دارید؟", a = "بله. بخشی از خدمات مانند مراقبت از سالمند و پرستار ICU به‌صورت ۲۴ ساعته و در تمام روزهای هفته از جمله تعطیلات ارائه می‌شود." },
            new { q = "برای ثبت آگهی استخدام پرستار در کرج چه کنم؟", a = "از بخش «ثبت آگهی» می‌توانید آگهی نیاز خود به پرستار یا مراقب را رایگان ثبت کنید تا پرستاران فعال کرج آن را ببینند." }
        }, json);
        city.MarketStatus = CityMarketStatus.FullyOperational;
        city.AcceptsServiceRequests = true;
        city.AcceptsAdListings = true;
        city.AcceptsNurseRecruitment = true;
        city.ProvidesDispatchedServices = true;
        city.AdOnlyMarket = false;
        city.ShowInPublicList = true;
        city.PublishStatus = CityPublishStatus.Published;
        city.IsNoIndex = false;
        city.IsNoFollow = false;
        city.IsActive = true;
        city.Latitude = 35.8327;
        city.Longitude = 50.9915;
        city.PublishedAt ??= now;
        city.UpdatedAt = now;
    }

    /// <summary>
    /// اطمینان از اینکه تصویر شاخص شهر به یک مسیر معتبر اشاره می‌کند.
    /// اگر تصویر پوشش خالی باشد یا به آدرس تولید تصویر بیرونی (که دیگر پاسخ نمی‌دهد) اشاره کند،
    /// با مسیر محلی صحیح جایگزین می‌شود؛ در غیر این صورت مقدار فعلی (ویرایش ادمین) دست‌نخورده می‌ماند.
    /// </summary>
    private static void EnsureShowcaseImage(City city, string image)
    {
        static bool IsBrokenOrEmpty(string? url) =>
            string.IsNullOrWhiteSpace(url) || url.Contains("coresg-normal.trae.ai", StringComparison.OrdinalIgnoreCase);

        if (IsBrokenOrEmpty(city.CoverImageUrl)) city.CoverImageUrl = image;
        if (IsBrokenOrEmpty(city.OgImageUrl)) city.OgImageUrl = image;
        if (IsBrokenOrEmpty(city.TwitterImageUrl)) city.TwitterImageUrl = image;
    }

    /// <summary>افزودن idempotent مناطق یک شهر (بدون ایجاد تکراری).</summary>
    private static void EnsureShowcaseAreas(City city, string[] areaNames, bool supportsDispatch, DateTime now)
    {
        var existing = new HashSet<string>(city.Areas.Select(a => a.Name), StringComparer.Ordinal);
        var order = city.Areas.Count == 0 ? 0 : city.Areas.Max(a => a.DisplayOrder);

        foreach (var areaName in areaNames)
        {
            if (!existing.Add(areaName)) continue;
            city.Areas.Add(new CityArea
            {
                Name = areaName,
                IsCovered = true,
                SupportsDispatch = supportsDispatch,
                IsActive = true,
                DisplayOrder = ++order,
                CreatedAt = now
            });
        }
    }

    /// <summary>
    /// افزودن idempotent خدمات یک شهر با اتصال به ServiceDefinition (بدون ایجاد خدمت تکراری).
    /// اتصال ابتدا با <c>Code</c> و در صورت نبود با <c>Title</c> فارسی انجام می‌شود تا با دیتابیس‌های
    /// قدیمی (کدهای SERVICE-N) هم سازگار باشد. نشانی مقصد از نامک لندینگ سئو ساخته می‌شود.
    /// </summary>
    private static void EnsureShowcaseServices(
        City city,
        ShowcaseServiceSpec[] specs,
        Dictionary<string, ServiceDefinition> defByCode,
        Dictionary<string, ServiceDefinition> defByTitle,
        Dictionary<int, string> landingByDefId,
        DateTime now)
    {
        var existingDefIds = new HashSet<int>(city.CityServices.Select(cs => cs.ServiceDefinitionId));
        var order = city.CityServices.Count == 0 ? 0 : city.CityServices.Max(cs => cs.DisplayOrder);

        foreach (var spec in specs)
        {
            ServiceDefinition? def = null;
            if (!string.IsNullOrWhiteSpace(spec.Code))
                defByCode.TryGetValue(spec.Code, out def);
            if (def == null && !string.IsNullOrWhiteSpace(spec.Title))
                defByTitle.TryGetValue(spec.Title, out def);
            if (def == null) continue;
            if (!existingDefIds.Add(def.Id)) continue;

            // نشانی لندینگ فقط وقتی ساخته می‌شود که نامک واقعی (نه لندینگ جایگزین service-landing-*) داشته باشیم.
            string? landingUrl = null;
            if (landingByDefId.TryGetValue(def.Id, out var landingSlug) &&
                !landingSlug.StartsWith("service-landing-", StringComparison.OrdinalIgnoreCase))
            {
                landingUrl = "/services/" + landingSlug;
            }

            city.CityServices.Add(new CityService
            {
                ServiceDefinitionId = def.Id,
                IsActive = true,
                CityTitle = spec.CityTitle,
                CityDescription = spec.CityDescription,
                ServiceType = spec.ServiceType,
                MinPrice = spec.MinPrice,
                PriceUnit = spec.PriceUnit,
                ShowPricePublicly = spec.ShowPrice,
                EstimatedResponseMinutes = spec.ResponseMinutes,
                Has24HourService = spec.Has24h,
                IsFeatured = spec.Featured,
                RequestUrl = "/portal/home-care/request",
                LandingUrl = landingUrl,
                DisplayOrder = ++order,
                CreatedAt = now
            });
        }
    }

    private static async Task SeedContentPlatformAsync(ApplicationDbContext context, bool includeSampleContent = true)
    {
        var jsonOptions = CreateContentJsonOptions();

        // داده‌های پایه پلتفرم محتوا (نویسندگان، دسته‌بندی‌ها و تگ‌ها) پیش از داده‌های نمونه ایجاد می‌شوند
        // تا در محیط تولید نیز امکان ساخت و ویرایش مقاله وجود داشته باشد.
        await SeedContentReferenceDataAsync(context);

        var medicalReviewer = await context.Authors.FirstOrDefaultAsync(a => a.Slug == "dr-sara-rezaei");
        var nurseAuthor = await context.Authors.FirstOrDefaultAsync(a => a.Slug == "nastaran-kazemi");
        var physiotherapist = await context.Authors.FirstOrDefaultAsync(a => a.Slug == "maryam-amini");
        var contentManager = await context.Authors.FirstOrDefaultAsync(a => a.Slug == "ali-mohammadi");

        var elderlyCareCat = await context.ContentCategories.FirstAsync(c => c.Slug == "elderly-care");
        var chronicCat = await context.ContentCategories.FirstAsync(c => c.Slug == "chronic-diseases");
        var nursingCat = await context.ContentCategories.FirstAsync(c => c.Slug == "specialized-nursing");
        var rehabCat = await context.ContentCategories.FirstAsync(c => c.Slug == "rehabilitation");
        var mentalCat = await context.ContentCategories.FirstAsync(c => c.Slug == "mental-health");
        var nutritionCat = await context.ContentCategories.FirstAsync(c => c.Slug == "elderly-nutrition");

        // 4. Seed Diseases
        if (includeSampleContent && !context.Diseases.Any())
        {
            var diseases = new List<Disease>
            {
                new()
                {
                    Name = "بیماری آلزایمر",
                    Slug = "alzheimer",
                    ShortDescription = "آلزایمر شایع‌ترین نوع دمانس است که به تدریج حافظه و توانایی‌های شناختی سالمند را از بین می‌برد و نیازمند مراقبت تخصصی ۲۴ ساعته است.",
                    Definition = "آلزایمر یک اختلال نورودژنراتیو پیشرونده است که با از بین رفتن تدریجی سلول‌های عصبی مغز، منجر به زوال شناختی، فراموشی و در نهایت ناتوانی کامل در فعالیت‌های روزمره می‌شود.",
                    Causes = JsonSerializer.Serialize(new[]{ "پیر شدن", "عامل ژنتیکی و سابقه خانوادگی", "هیپرتانسیون طولانی‌مدت", "دیابت کنترل‌نشده", "چاقی و سبک زندگی تحرک‌ناپذیر", "سطح پایین تحصیلات و فعالیت ذهنی" }, jsonOptions),
                    Symptoms = JsonSerializer.Serialize(new[]{ "فراموشی مکرر اطلاعات تازه", "سردرگمی در زمان و مکان", "مشکل در صحبت کردن و انتخاب کلمات", "پخش شدن وسایل شخصی", "تغییرات خلقی و رفتاری", "کاهش قضاوت و تصمیم‌گیری" }, jsonOptions),
                    RiskFactors = JsonSerializer.Serialize(new[]{ "سن بالای ۶۵ سال", "سابقه خانوادگی آلزایمر", "سندرم داون", "کمبود ویتامین B12", "استرس مزمن", "آپنه خواب درمان‌نشده" }, jsonOptions),
                    Diagnosis = "تشخیص آلزایمر با معاینه بالینی، آزمون‌های روان‌شناختی، آزمایش خون (برای رد علل برگشت‌پذیر)، MRI مغز و PET اسکن صورت می‌گیرد.",
                    Treatment = "درمان دارویی با داروهای کولین استراز (Donepezil, Rivastigmine, Galantamine) در مراحل خفیف تا متوسط و Memantin در مرحله شدید، همراه با مداخلات غیردارویی شامل حافظه‌سازی، ورزش منظم و محیط ساختاریافته.",
                    Prevention = "ورزش منظم ۱۵۰ دقیقه در هفته، تغذیه مدیترانه‌ای، کنترل قند و فشار خون، خواب کافی، آموختن مهارت‌های تازه، تعامل اجتماعی فعال و مدیریت استرس.",
                    HomeCareInstructions = "ایجاد یک روتین روزانه منظم، استفاده از نشانه‌های بصری برای یادآوری زمان، قفل درب‌ها و قطع برند پخت‌وپز برای جلوگیری از آسیب، نگهداری دفترچه تاریخچه دارو، تحریک ذهنی با بازی‌های فکری و مهارت‌های حیاتی.",
                    Complications = "سوءتغذیه، پنومونی آسپیراسیون، عفونت ادراری، زخم بستر در ناحیه سکروم، افتادن و شکستگی لگن، پرخاشگری و روان‌پریشی در مراحل انتهایی.",
                    Prognosis = "میانگین بقا پس از تشخیص ۳ تا ۱۱ سال است. مرگ معمولاً ناشی از عوارض مانند پنومونی یا عفونت‌ها در مراحل انتهایی می‌باشد.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200&auto=format&fit=crop",
                    MetaTitle = "آلزایمر در سالمندان | علائم، درمان و مراقبت در منزل",
                    MetaDescription = "راهنمای کامل بیماری آلزایمر؛ علائم، مراحل، داروها، روش‌های مراقبت تخصصی در منزل و پیشگیری از پیشرفت دمانس سالمندی.",
                    PrimaryKeyword = "آلزایمر در سالمندان",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "علائم آلزایمر زودرس", "درمان آلزایمر", "مراقبت از بیمار آلزایمر در منزل", "مراحل آلزایمر", "داروی آلزایمر" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/diseases/alzheimer",
                    Icd10Code = "G30.9",
                    SeverityLevel = 85,
                    PrevalenceRank = 1,
                    RequiresImmediateMedicalAttention = false,
                    IsActive = true,
                    DisplayOrder = 1,
                    MedicalReviewerId = medicalReviewer?.Id,
                    ViewCount = 2145
                },
                new()
                {
                    Name = "سکته مغزی",
                    Slug = "stroke",
                    ShortDescription = "سکته مغزی وقتی رخ می‌دهد که خون‌رسانی به بخشی از مغز قطع یا کاهش یابد و منجر به فلج یک‌طرفه بدن، اختلال گفتار یا تشنج می‌شود.",
                    Definition = "سکته مغزی (Stroke) یک اورژانس پزشکی است که به دلیل انسداد (ایسکمیک، ۸۵٪) یا پارگی (هموراژیک، ۱۵٪) رگ مغزی رخ می‌دهد و در عرض چند دقیقه منجر به مرگ سلول‌های عصبی می‌گردد.",
                    Causes = JsonSerializer.Serialize(new[]{ "لخته خون مسدودکننده رگ مغزی (ایسکمیک)", "خونریزی داخل مغزی به دلیل پارگی رگ", "حمله ایسکمیک گذرا (TIA) به عنوان هشدار", "آترواسکلروز و تنگی شریان کاروتید", "فیبریلاسیون دهلیزی قلبی" }, jsonOptions),
                    Symptoms = JsonSerializer.Serialize(new[]{ "افتادگی یک طرف صورت (Face drooping)", "ضعف یا فلج یک دست یا پا (Arm weakness)", "لرزیدن زبان و اختلال در گفتار (Speech difficulty)", "سردرد شدید ناگهانی", "از دست دادن تعادل و هماهنگی", "دید تار یا کوری یک چشم" }, jsonOptions),
                    RiskFactors = JsonSerializer.Serialize(new[]{ "فشار خون بالا کنترل‌نشده", "دیابت مللیتوس", "چربی خون بالا", "سیگار و قلیان", "فیبریلاسیون دهلیزی", "چاقی شکمی", "مصرف زیاد الکل" }, jsonOptions),
                    Diagnosis = "تشخیص با معاینه عصبی فوری، CT اسکن بدون تضاد (برای تمایز خونریزی از ایسکمی) و MRI مغز همراه با آنژیوگرافی و داپلر کاروتید صورت می‌گیرد.",
                    Treatment = "در سکته ایسکمیک حاد: تزریق داروی ضد انعقاد (Alteplase) در پنجره طلایی ۴.۵ ساعت و Thrombectomy مکانیکی در ۶ تا ۲۴ ساعت. در سکته هموراژیک: کنترل فشار خون، مدیریت ICP و گاهی جراحی.",
                    Prevention = "کنترل فشار خون زیر ۱۳۰/۸۰، مصرف قرص آسپرین در افراد پرخطر بر اساس تجویز پزشک، کنترل قند خون و کلسترول، توقف سیگار، ورزش منظم و رژیم کم‌نمک.",
                    HomeCareInstructions = "تزریق منظم داروهای ضد انعقاد با کنترل INR، انجام روزانه تمرینات توانبخشی حرکتی و گفتار، تغییر موقعیت هر ۲ ساعت برای جلوگیری از زخم بستر، آموزش تغذیه با ضخیم‌کننده در صورت مشق بلع.",
                    Complications = "فلج دائمی یک طرف بدن (همی‌پلژی)، دیسفاژی و آسپیراسیون، افسردگی پس از سکته (۳۰٪)، درد شانه، اسپاستیسیته عضلانی، زخم بستر، عفونت ادراری و عفونت ریه.",
                    Prognosis = "۲۵٪ در ماه اول می‌میرند. ۵۰٪ ناتوانی دائمی جدی دارند. با توانبخشی زودهنگام ۶ ماهه ۷۰٪ به استقلال نسبی در فعالیت‌های روزانه دست می‌یابند.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=1200&auto=format&fit=crop",
                    MetaTitle = "سکته مغزی (Stroke) | علائم فوری، درمان و توانبخشی در منزل",
                    MetaDescription = "شناخت نشانه‌های سکته مغزی با قانون F.A.S.T، درمان فوری در بیمارستان و بهترین برنامه توانبخشی حرکتی و گفتار در منزل برای سالمندان.",
                    PrimaryKeyword = "سکته مغزی در سالمندان",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "علائم سکته مغزی زودرس", "توانبخشی بعد از سکته مغزی", "فیزیوتراپی سکته مغزی در منزل", "پیشگیری از سکته مغزی", "مراقبت از بیمار سکته شده در منزل" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/diseases/stroke",
                    Icd10Code = "I63.9",
                    SeverityLevel = 95,
                    PrevalenceRank = 2,
                    RequiresImmediateMedicalAttention = true,
                    IsActive = true,
                    DisplayOrder = 2,
                    MedicalReviewerId = medicalReviewer?.Id,
                    ViewCount = 1897
                },
                new()
                {
                    Name = "دیابت نوع دوم",
                    Slug = "diabetes",
                    ShortDescription = "دیابت نوع دو با عدم پاسخ بدن به انسولین یا کاهش ترشح آن مشخص می‌شود و در صورت کنترل‌نشده منجر به عوارض کلیوی، عصبی و قلبی می‌گردد.",
                    Definition = "دیابت ملیتوس نوع دو یک اختلال متابولیک مزمن است که در آن سلول‌های بدن نسبت به اثر انسولین مقاومت می‌کنند (انسولین رزیستانس) و یا لانگرهانس بتا به اندازه کافی انسولین تولید نمی‌کند، در نتیجه قند خون به طور مزمن بالا می‌رود.",
                    Causes = JsonSerializer.Serialize(new[]{ "چاقی و چربی احشایی شکمی", "عدم تحرک بدنی", "سابقه ژنتیکی و خانوادگی", "سن بالای ۴۰ سال", "پیش دیابت تشخیص‌داده‌نشده", "تغذیه پر قند و چربی ترانس" }, jsonOptions),
                    Symptoms = JsonSerializer.Serialize(new[]{ "تشنگی مفرط و خشکی دهان", "تکرر ادرار مخصوصاً در شب", "گرسنگی شدید حتی بعد از صرف غذا", "کاهش وزن بدون دلیل", "خستگی و ضعف عمومی", "تاری دید", "تاخیر در التیام زخم‌ها" }, jsonOptions),
                    RiskFactors = JsonSerializer.Serialize(new[]{ "BMI بالای ۳۰", "دور کمر بزرگ (مردان >94cm زنان >80cm)", "سابقه GDM در زنان", "سندرم تخمدان پلی کیستیک", "فشار خون بالا", "کلسترول بد LDL بالا و HDL پایین" }, jsonOptions),
                    Diagnosis = "FBS ≥ ۱۲۶، قند خون تصادفی ≥ ۲۰۰ همراه با علائم، تست تحمل گلوکز ۲ ساعته ≥ ۲۰۰ و یا HbA1c ≥ ۶.۵ درصد در دو نوبت جداگانه.",
                    Treatment = "اصلاح سبک زندگی رکن اصلی است. داروهای خوراکی شامل Metformin (ردیف اول)، Sulfonylureas، DPP-4 inhibitors، GLP-1 agonists و SGLT2 inhibitors. در مراحل پیشرفته انسولین درمانی ترکیبی یا مزوال موردنیاز است.",
                    Prevention = "کاهش ۵ تا ۷ درصد وزن بدن با ورزش ۱۵۰ دقیقه در هفته و تغییر تغذیه (افزایش فیبر، کاهش قندهای ساده و کربوهیدرات تصفیه‌شده).",
                    HomeCareInstructions = "اندازه‌گیری روزانه قند خون ناشتا و ۲ ساعت بعد از غذا، تزریق انسولین طبق روتین تعیین‌شده، پایش روزانه پاها برای جلوگیری از زخم دیابتیک، دفترچه ثبت نتایج تست و کنترل مکرر فشار خون.",
                    Complications = "نفروپاتی و نارسایی مزمن کلیه، نوروپاتی محیطی و درد زخم پا، رتینوپاتی و کوری، ماکروپاتی و IHD/MI، سکته مغزی، آمپوتاسیون اندام تحتانی.",
                    Prognosis = "با کنترل دقیق و مداوم HbA1c زیر ۷ درصد، عوارض میکروواسکولار به میزان ۵۰٪ کاهش می‌یابد. امید به زندگی در صورت کنترل خوب ۱۰ تا ۱۵ سال بعد از تشخیص طبیعی است.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?w=1200&auto=format&fit=crop",
                    MetaTitle = "دیابت نوع دوم سالمندی | علائم، کنترل و رژیم غذایی در منزل",
                    MetaDescription = "راهنمای جامع مدیریت دیابت در سالمندان؛ پایش قند خون، رژیم غذایی دیابتی، داروها و پیشگیری از زخم پا و عوارض عصبی-کلیوی.",
                    PrimaryKeyword = "دیابت در سالمندان",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "رژیم غذایی دیابت", "اندازه گیری قند خون در منزل", "انسولین درمانی", "عوارض دیابت در پا", "HbA1c طبیعی" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/diseases/diabetes",
                    Icd10Code = "E11.9",
                    SeverityLevel = 75,
                    PrevalenceRank = 3,
                    RequiresImmediateMedicalAttention = false,
                    IsActive = true,
                    DisplayOrder = 3,
                    MedicalReviewerId = medicalReviewer?.Id,
                    ViewCount = 1654
                },
                new()
                {
                    Name = "پارکینسون",
                    Slug = "parkinson",
                    ShortDescription = "بیماری پارکینسون از سیستم عصبی حرکتی با لرزش استراحت، سختی عضلات، کندی حرکت و اختلال تعادل مشخص می‌شود.",
                    Definition = "پارکینسون یک اختلال نورودژنراتیو مزمن است که به دلیل از بین رفتن سلول‌های داپامینرژیک در ماده سیاه (Substantia Nigra) مغز می‌باشد و منجر به ۴ علامت کلاسیک لرزش، رژیدیتی، برادیکینزی و اختلال راه رفتن می‌گردد.",
                    Causes = JsonSerializer.Serialize(new[]{ "عامل ژنتیکی در ۱۰ تا ۱۵٪ موارد (لوسی SNCA، LRRK2)", "عوامل محیطی شامل سموم شیمیایی، آفت‌کش‌ها", "تروما سر مکرر", "آپپتوزیس سلول‌ها و استرس اکسیداتیو", "کاهش تدریجی دوپامین با افزایش سن" }, jsonOptions),
                    Symptoms = JsonSerializer.Serialize(new[]{ "لرزش استراحت انگشتان به شکل Rolling Pill", "سفتی و سختی عضلات رژیدیتی Cogwheel", "کند شدن حرکات و کاهش پلک زدن Masked Face", "خم شدن کمر و شابلون رفتن Gait", "کاهش و کوچک شدن دستخط Micrographia", "اختلال بلع و بی‌حوصلگی در مقطع انتهایی", "افت فشار خون هنگام ایستادن Ortostatik" }, jsonOptions),
                    RiskFactors = JsonSerializer.Serialize(new[]{ "سن بالای ۶۰ سال", "جنس مردانه (۱.۵ برابر)", "سابقه خانوادگی", "تماس با سموم کشاورزی", "هیپوتانسیون ارتواستاتیک", "سابقه یبوست مزمن" }, jsonOptions),
                    Diagnosis = "تشخیص عمدتاً بالینی بر اساس وجود حداقل ۲ علامت چهارگانه اصلی و پاسخ به درمان لوودوپا. آزمایش DaT-Scan Dopamine Transporter Imaging برای تأیید کاربرد دارد.",
                    Treatment = "لوودوپا به همراه بوسریدین (داروی ردیف اول) و در مراحل بعدی افزودن آمانتادین، MAO-B inhibitors (راساژیلین) و DBS تحریک عمیق مغز در افراد واجد شرایط.",
                    Prevention = "ورزش هوازی منظم، دریافت کافئین و آنتی‌اکسیدان‌ها، مصرف ویتامین D کافی، کنترل استرس و پرهیز از سموم محیطی.",
                    HomeCareInstructions = "آموزش تکنیک‌های حرکتی برای کمک به بلند شدن از صندلی با کف دست، مبلمان سفت و کم‌ارتفاع، تمرینات تقویتی روزانه، چک کردن دوزهای دقیق دارو و دفترچه ثبت پاسخ دارویی.",
                    Complications = "افتادن و شکستگی (۳۰٪ در سال)، Dysphagia و آسپیراسیون پنومونی، افسردگی و اضطراب (۵۰٪)، دمانس در ۸۰٪ در ۲۰ سال اول، یبوست مزمن و ناهنجاری‌های خواب.",
                    Prognosis = "پیشرفت بیماری در طول ۱۰ تا ۲۰ سال رخ می‌دهد. امید به زندگی حدود ۸۰ درصد افراد سالم هم‌سن است. دلیل مرگ معمولاً پنومونی، سکته یا عفونت است.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?w=1200&auto=format&fit=crop",
                    MetaTitle = "بیماری پارکینسون سالمندی | علائم، درمان و حرکات درمانی",
                    MetaDescription = "شناخت علائم اولیه پارکینسون، مدیریت دارویی لوودوپا و بهترین تمرینات توانبخشی حرکتی برای بهبود کیفیت زندگی سالمند در منزل.",
                    PrimaryKeyword = "بیماری پارکینسون در سالمندان",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "داروی پارکینسون لوودوپا", "تمرینات فیزیوتراپی پارکینسون", "رژیم غذایی پارکینسون", "راه رفتن پارکینسون", "زندگی با پارکینسون" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/diseases/parkinson",
                    Icd10Code = "G20",
                    SeverityLevel = 80,
                    PrevalenceRank = 4,
                    RequiresImmediateMedicalAttention = false,
                    IsActive = true,
                    DisplayOrder = 4,
                    MedicalReviewerId = medicalReviewer?.Id,
                    ViewCount = 1342
                },
                new()
                {
                    Name = "نارسایی قلبی",
                    Slug = "heart-failure",
                    ShortDescription = "نارسایی قلبی به معنی ضعیف شدن پمپاژ خون قلب است که باعث تنگی نفس، ادم پا و خستگی در سالمندان می‌گردد.",
                    Definition = "نارسایی قلبی (Heart Failure) سندرم پیچیده‌ای است که در آن قلب قادر نیست خون کافی برای پاسخ به نیاز متابولیک بافت‌ها پمپاژ نماید و یا این کار با افزایش فشارهای داخل قلب همراه است. به دو شکل HFpEF با EF حفظ‌شده و HFrEF با EF کاهش‌یافته طبقه‌بندی می‌شود.",
                    Causes = JsonSerializer.Serialize(new[]{ "حمله قلبی قبلی و انفارکتوس میوکارد", "پرفشاری خون کنترل‌نشده طولانی‌مدت", "بیماری دریچه‌های قلبی", "کاردیومیوپاتی اتساعی یا هیپرتروفیک", "نارسایی دیاستولیک در سالمندان HFpEF (۵۰٪)", "تاکی‌آریتمی‌های مزمن مانند فیبریلاسیون دهلیزی" }, jsonOptions),
                    Symptoms = JsonSerializer.Serialize(new[]{ "تنگی نفس در هنگام فعالیت یا خوابیدن دراز Orthopnea", "سرفه خشک یا فوم‌دار صبحگاهی", "ورم پا، مچ پا و ساق پا (ادم پیتینگ)", "افزایش وزن سریع بیش از ۲ کیلوگرم در هفته", "خستگی و عدم تحمل فعالیت", "نفخ شکم (آسیت) در مرحله پیشرفته" }, jsonOptions),
                    RiskFactors = JsonSerializer.Serialize(new[]{ "فشار خون بالا", "حمله قلبی قبلی", "دیابت نوع دو", "چاقی", "آپنه انسدادی خواب OSA", "مصرف زیاد نمک و مایعات", "مصرف داروهای ضد التهابی NSAID" }, jsonOptions),
                    Diagnosis = "سونوکاردیوگرافی Echo برای اندازه‌گیری EF، آزمایش خون BNP و NT-proBNP، EKG، رادیوگرافی قفسه سینه، آزمایش تمرین و گاهی کاتتریزاسیون.",
                    Treatment = "در HFrEF سه‌گانه طلایی شامل ACEi یا ARNI، بتا بلاکر و MRA (اسپرونولاکتون) به علاوه SGLT2i (دارپاگلیفلوزین) در هر دو فرم. درمان با دیورتیک‌های لوپ برای کنترل ادم.",
                    Prevention = "کنترل فشار خون زیر ۱۳۰/۸۰، مدیریت پس از حمله قلبی، کاهش وزن، محدودیت نمک کمتر از ۲ گرم در روز، ورزش قلبی-تنفسی تحت نظارت و ترخیص از برنامه کاردیاک ری هابیلیتیشن.",
                    HomeCareInstructions = "وزن‌کشی روزانه صبحگاهی روی ترازو یکسان، ثبت دقیق ادم پا و مقدار ادرار، محدودیت شدید نمک، اندازه‌گیری فشار خون و نبض ۲ بار در روز، شناخت علائم تجدید حاد برای مراجعه فوری.",
                    Complications = "ادم ریوی حاد (کاردیوژنیک)، فیبریلاسیون دهلیزی و لخته‌سازی، نارسایی کلیه قلبی کاردیو رنال، سکته مغزی آمبولیک، هپاتوز کاندژستیو و در نهایت شوک کاردیوژنیک.",
                    Prognosis = "۳۰٪ در اولین سال پس از تشخیص بیماری حاد بستری، مرگ می‌کنند. ۵ ساله بقای حدود ۵۰ درصد است. با مدیریت مداوم و داروهای هدفمند بهبود چشمگیر دارد.",
                    CoverImageUrl = "https://images.unsplash.com/photo-1551076805-e1869033e561?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1551076805-e1869033e561?w=1200&auto=format&fit=crop",
                    MetaTitle = "نارسایی قلبی HF | علائم، دارو و مراقبت در منزل",
                    MetaDescription = "مدیریت بیمار نارسایی قلبی در خانه؛ پایش وزن روزانه، محدودیت نمک، داروهای سه‌گانه طلایی و تشخیص زودهنگام علائم تشدید حاد.",
                    PrimaryKeyword = "نارسایی قلبی در سالمندان",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "تنگی نفس قلبی در خواب", "داروی نارسایی قلبی", "ادم پا در سالمندان", "محیط کم نمک برای قلب", "BNP طبیعی چقدر است" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/diseases/heart-failure",
                    Icd10Code = "I50.9",
                    SeverityLevel = 90,
                    PrevalenceRank = 5,
                    RequiresImmediateMedicalAttention = false,
                    IsActive = true,
                    DisplayOrder = 5,
                    MedicalReviewerId = medicalReviewer?.Id,
                    ViewCount = 1189
                }
            };
            context.Diseases.AddRange(diseases);
            await context.SaveChangesAsync();
        }

        // در محیط تولید (بدون دادهٔ نمونه) ممکن است بیماری‌ها وجود نداشته باشند؛ لذا به صورت اختیاری خوانده می‌شوند.
        var alzheimer = await context.Diseases.FirstOrDefaultAsync(d => d.Slug == "alzheimer");
        var stroke = await context.Diseases.FirstOrDefaultAsync(d => d.Slug == "stroke");
        var diabetes = await context.Diseases.FirstOrDefaultAsync(d => d.Slug == "diabetes");
        var parkinson = await context.Diseases.FirstOrDefaultAsync(d => d.Slug == "parkinson");

        // 5. Seed Guides
        if (includeSampleContent && !context.Guides.Any())
        {
            var guides = new List<Guide>
            {
                new()
                {
                    Title = "راهنمای کامل مراقبت از بیمار بعد از عمل قلب در منزل",
                    Slug = "post-surgery-care",
                    ShortDescription = "۱۰ گام اثبات‌شده برای توانبخشی ایمن و سریع بعد از عمل قلب یا بای‌پس در خانه؛ شامل دارو، تحرک، تغذیه و علائم خطر.",
                    Content = "مراقبت بعد از عمل قلب (CABG یا Valve Replacement) یک چرخه ۶ تا ۱۲ هفته‌ای است که انطباق دقیق با دستورالعمل‌های پزشکی در آن از اهمیت ویژه‌ای برخوردار است. بیمار باید در هفته اول پس از ترخیص، استراحت مطلق نسبی داشته باشد و تدریجی طبق برنامه کاردیاک ری هابیلیتیشن فعالیت خود را افزایش دهد. کنترل دقیق درد با داروهای تجویزشده، پانسمان صحیح زخم جراحی، و پایش روزانه علائم حیاتی بخش اصلی این فرایند است. مشکل‌سازی در صورت بروز تب بیش از ۳۸.۵، قرمزی یا ترشح از محل برش، تنگی نفس ناگهانی، درد قفسه سینه شدید و خون‌ریزی است. در طول دوره نقاهت نباید رانندگی کرد، بالای ۵ کیلوگرم بلند کرد و یا فعالیت‌های سنگین انجام داد. هماهنگی با کاردیولوژیست برای دیت‌های پیگیری هفتگی و ماهانه ضروری است.",
                    StepByStepInstructions = JsonSerializer.Serialize(new[] {
                        new { order = 1, title = "آماده‌سازی اتاق قبل از بازگشت بیمار", details = "تمیز کردن و ضدعفونی محیط، آماده کردن تخت راحت با بالشتک‌های حمایتی، قرار دادن ترازوی دیجیتال، فشارسنج و اکسی‌متر کنار تخت." },
                        new { order = 2, title = "رویین و دوز صحیح داروها", details = "تهیه دفترچه دارو با برنامه ساعت‌بندی، استفاده از باکس دارو برای جلوگیری از اشتباه، یادآوری دقیق مصرف آنتی‌کوآگولانت‌ها." },
                        new { order = 3, title = "مراقبت از زخم جراحی و پانسمان", details = "استحمام با دوش آب گرم پس از ۴۸ ساعت، لمس نکردن Staples، تعویض پانسمان با تکنیک آسپتیک." },
                        new { order = 4, title = "برنامه تحرک روزانه ۶ دقیقه‌ای", details = "پیاده‌روی کوتاه ۳ بار در روز، افزایش تدریجی مسافت، حفظ عمودیت ستون فقرات هنگام حرکت." },
                        new { order = 5, title = "برنامه رژیم غذایی قلبی سالم", details = "محدودیت نمک زیر ۲ گرم، افزایش فیبر، ماهی سالمون ۲ بار در هفته، پرهیز از چربی‌های اشباع." },
                        new { order = 6, title = "پایش علائم حیاتی دو مرتبه در روز", details = "ثبت فشار خون، نبض، اکسیژن خون، دمای بدن و وزن روزانه." },
                        new { order = 7, title = "شناخت زودهنگام علائم هشدار", details = "تب، ترشح زخم، ادم، تنگی نفس، آریتمی و درد قفسه سینه." },
                        new { order = 8, title = "مراجعات منظم به کاردیولوژیست", details = "ویزیت ۷ روزه اول، ۳۰ روزه دوم، اکو ۳ ماهه و تست ورزش ۶ ماهگی." },
                        new { order = 9, title = "حمایت روانی و مدیریت استرس", details = "آموزش تکنیک‌های تنفس عمیق، مهمان‌دوزی منظم و ممانعت از تنهایی طولانی." },
                        new { order = 10, title = "بازگشت تدریجی به زندگی عادی", details = "رانندگی بعد از ۴ تا ۶ هفته، بازگشت به کار سبک بعد از ۸ هفته، رابطه زناشویی پس از ۳ تا ۶ هفته." }
                    }, jsonOptions),
                    ToolsRequired = JsonSerializer.Serialize(new[]{ "فشارسنج آنروید (ATRTECH یا OMRON)", "اکسی‌متر انگشتی", "ترازوی دیجیتال دقیق", "ترمومتر دیجیتال زیرزبانی", "جعبه دارو روزانه ۷ روزه", "پوش Zyderm یا Hydrocolloid برای زخم" }, jsonOptions),
                    Precautions = "• نباید تا ۶ هفته بالای ۵ کیلوگرم جسم را بلند کرد. • رانندگی ممنوع است تا پزشک اجازه دهد. • دوش آب گرم زیر ۱۰ دقیقه. • زخم جراحی را با صابون نشکن شسته و با دستمال تمیز خشک کنید. • مکمل‌های گیاهی و داروی گیاهی را فقط با اجازه کاردیولوژیست مصرف کنید.",
                    WhenToSeekMedicalHelp = "اگر دمای بدن بالای ۳۸.۵ درجه بود، در صورت تنگی نفس استراحت، درد قفسه سینه بیش از ۱۰ دقیقه، خون‌ریزی از محل برش، ادم ناگهانی پاها یا خستگی بیش از حد حتماً به اورژانس قلبی مراجعه کنید.",
                    DifficultyLevel = 3,
                    EstimatedTimeMinutes = 45,
                    CoverImageUrl = "https://images.unsplash.com/photo-1538108149393-fbbd81895907?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1538108149393-fbbd81895907?w=1200&auto=format&fit=crop",
                    MetaTitle = "مراقبت بعد از عمل قلب در منزل | راهنمای گام‌به‌گام",
                    MetaDescription = "دستورالعمل اثبات‌شده برای مراقبت ایمن از بیمار عمل قلب یا بای‌پس در منزل؛ برنامه دارویی، توانبخشی و علائم خطر فوری.",
                    PrimaryKeyword = "مراقبت بعد از عمل قلب در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "توانبخشی بعد از عمل قلب", "پانسمان زخم جراحی قلب", "رژیم غذایی بعد از عمل قلب", "قیمت پرستار بعد از عمل", "چه زمانی بعد از عمل قلب بیمارستان را ترک می‌کنیم" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/guides/post-surgery-care",
                    CategoryId = nursingCat.Id,
                    RelatedDiseaseId = alzheimer == null ? null : 5, // heart failure
                    AuthorId = nurseAuthor?.Id,
                    IsActive = true,
                    DisplayOrder = 1,
                    ViewCount = 987
                },
                new()
                {
                    Title = "آموزش پانسمان زخم بستر (Pressure Ulcer) در خانه",
                    Slug = "wound-care-guide",
                    ShortDescription = "نحوه صحیح پانسمان زخم بستر در ۴ مرحله؛ انتخاب درست وسایل، تمیز کردن جراحی، انتخاب Dressings بر اساس مرحله زخم و کاهش فشار روی نواحی استخوانی.",
                    Content = "زخم بستر یکی از شایع‌ترین عوارض در سالمندان تحرک‌ناپذیر است. طبق جدیدترین راهنمای NPUAP/EPUAP ۲۰۲۳ پیشگیری مهم‌ترین بخش مدیریت است. زخم بستر به ۴ مرحله تقسیم‌بندی می‌شود؛ مرحله ۱ با قرمزی پوست، مرحله ۲ با تاول و تخریب اپیدرم، مرحله ۳ با نفوذ به چربی زیرپوستی و مرحله ۴ با رسیدن به استخوان و عضله مشخص می‌گردد. انتخاب پوشش بر اساس نوع زخم، میزان ترشحات، وجود نکروز و عفونت تعیین می‌شود. Hydrocolloid برای زخم‌های سطحی کم‌ترشح، Alginate برای زخم‌های پرترشح، هیدروژل برای نکروز خشک و فوم پلی‌یوریتان برای زخم‌های عفونی مدرج درمانند.",
                    StepByStepInstructions = JsonSerializer.Serialize(new[] {
                        new { order = 1, title = "آماده‌سازی محیط و وسایل", details = "شستن دست‌ها با آب و صابون به مدت ۲۰ ثانیه، آماده‌سازی ساش سیل، پوشش‌های استریل، سرنگ ۲۰ سی‌سی با N/S ۰.۹٪، دستکش بی‌استریل و استریل." },
                        new { order = 2, title = "حذف پانسمان قدیمی", details = "لبخند مرطوب، کندن آهسته در جهت موها، بررسی نوع و مقدار ترشح، بو و رنگ زخم، ثبت در دفترچه." },
                        new { order = 3, title = "آماده‌سازی و تمیز کردن", details = "آماده‌سازی در محل با Normal Saline ۰.۹٪ داغ در سرنگ ۲۰ سی‌سی و سوزن ۱۸، تمیز کردن مرکز به سمت اطراف به صورت مدور." },
                        new { order = 4, title = "انتخاب و اعمال پوشش جدید", details = "برای زخم مرحله ۱: فویل ترنسپارنت یا سوکره. برای مرحله ۲: هیدروکلوئید. برای مرحله ۳: آلژینات یا کلاژن. برای مرحله ۴: دبریدمن جراحی یا آنزیمی." }
                    }, jsonOptions),
                    ToolsRequired = JsonSerializer.Serialize(new[]{ "سرنگ ۲۰ سی‌سی استریل", "سر سوزن 18G Angiocath", "سرم نرمال سالین ۰.۹٪ ۲۰ میلی‌لیتر", "گازهای استریل ۱۰×۱۰", "دستکش بی‌استریل", "دستکش استریل سایز مناسب", "پوش هیدروکلوئید Comfeel", "پوش آلژینات Kaltostat", "چسب Hypafix یا Mefix" }, jsonOptions),
                    Precautions = "• هرگز از بوتیدین، هیپوکلریت، پوویدون ید یا آب اکسیژنه روی زخم استفاده نکنید → منجر به فیبروبلاست توکسیسیته می‌شود. • تعویض پانسمان هیدروکلوئید معمولاً هر ۳ تا ۵ روز، آلژینات هر ۲۴ تا ۴۸ ساعت. • در صورت وجود بافت نکروتیک اطراف لبه‌ها باید دبریدمن توسط پرستار انجام شود.",
                    WhenToSeekMedicalHelp = "اگر زخم عطر نامطبوع پیدا کرد، قرمزی لبه‌ای بیش از ۲ سانتی‌متر داشت، ترشح چرکی خالص شد، یا بیمار تب بالای ۳۸ داشت، حتماً پزشک یا پرستار متخصص زخم تماس بگیرید.",
                    DifficultyLevel = 5,
                    EstimatedTimeMinutes = 30,
                    CoverImageUrl = "https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=1200&auto=format&fit=crop",
                    MetaTitle = "پانسمان زخم بستر در منزل | آموزش تصویری و تمرکز",
                    MetaDescription = "پانسمان صحیح زخم بستر ۴ مرحله‌ای با انتخاب پوشش بر اساس مرحله زخم؛ راهنمای به‌روز NPUAP سال ۱۴۰۴ برای خانواده و پرستار.",
                    PrimaryKeyword = "پانسمان زخم بستر در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "مراحل زخم بستر", "بهترین پوشش زخم بستر", "پیشگیری از زخم بستر در بیمار بستری", "قیمت پانسمان زخم", "دبریدمن زخم در منزل" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/guides/wound-care-guide",
                    CategoryId = nursingCat.Id,
                    AuthorId = nurseAuthor?.Id,
                    IsActive = true,
                    DisplayOrder = 2,
                    ViewCount = 876
                },
                new()
                {
                    Title = "۱۰ اصل خواب عمیق و سالم برای سالمندان بالای ۷۰",
                    Slug = "elderly-sleep-guide",
                    ShortDescription = "راهکارهای اثبات‌شده بر اساس مطالعات ۲۰۲۳ برای بهبود کیفیت خواب سالمندان؛ بدون نیازی به داروی خواب‌آور با عوارض جانبی.",
                    Content = "اختلال خواب در ۶۰ تا ۷۰ درصد افراد بالای ۶۵ سال دیده می‌شود و شامل دشواری در شروع خواب، بیداری‌های مکرر شبانه، خواب قطعه‌قطعه و خواب‌آلودگی روز است. تغییرات فیزیولوژیک سن شامل کاهش ترشح ملاتونین، تغییر چرخه ۲۴ ساعته سیرکادیان، آپنه انسدادی خواب، سندرم پاهای بی‌قرار و ادرار شبانه مکرر عوامل اصلی در پیدایش آن هستند. عدم دریافت خواب کافی در سالمندان منجر به افت شناختی ۲ برابری، افزایش ۳ برابری سقوط، کاهش فعالیت سلول‌های ایمنی بدن و افزایش افسردگی می‌گردد. بر اساس دستورالعمل‌های انجمن پزشکی خواب آمریکا (AASM) ۲۰۲۳ سالمندان به ۷ تا ۸ ساعت خواب پیوسته شبانه نیاز دارند.",
                    StepByStepInstructions = JsonSerializer.Serialize(new[] {
                        new { order = 1, title = "ایجاد برنامه ساعت خواب ثابت ۷ روز هفته", details = "ورود به رختخواب دقیقاً در ساعت ۲۲:۳۰ و بیدار شدن ساعت ۶:۳۰ صبح حتی در روزهای تعطیل. جهت تنظیم ساعت درونی بدن." },
                        new { order = 2, title = "روتین آرامش‌بخش قبل از خواب ۴۵ دقیقه‌ای", details = "حمام آب ولرم (کاهش یک درجه دمای مرکزی بدن)، دمنوش بابونه، خواندن کتاب کاغذی، دوری از صفحه نمایش موبایل یا تلویزیون." },
                        new { order = 3, title = "غیرفعال‌سازی نورهای آبی اتاق", details = "استفاده از پرده تیره Blackout، نصب نور قرمز کم‌روشن راهرو، بستن LEDهای دستگاه با چسب مات، حذف ساعت دیجیتال از دید مستقیم." },
                        new { order = 4, title = "کنترل دما و رطوبت محیط", details = "دمای ۱۸ تا ۲۰ درجه سانتیگراد، رطوبت ۴۰ تا ۵۰ درصد، استفاده از کولر گازی Inverter یا بخور سرد در هوا خشک." },
                        new { order = 5, title = "محدودیت مصرف کافئین بعد از ساعت ۲ بعدازظهر", details = "قهوه، چای سیاه، شکلات تلخ، نوشابه‌های انرژی‌زا و داروهای ضد سرمگی حاوی کافئین را در نیمه دوم روز حذف کنید." },
                        new { order = 6, title = "ورزش هوازی صبحگاهی ۳۰ دقیقه‌ای", details = "پیاده‌روی سریع یا تای چی در ساعات اولیه روز؛ ترشح آدنوزین برای شب. ورزش سنگین تا ۳ ساعت قبل از خواب ممنوع." },
                        new { order = 7, title = "درمان آپنه خواب با CPAP در صورت نیاز", details = "در صورت داشتن آپنه درمان‌نشده، تست خواب Polysomnography و استفاده از دستگاه CPAP باعث بهبود ۵۰٪ خواب و کاهش ۳ برابری سکته می‌شود." },
                        new { order = 8, title = "محدودیت مایعات ۳ ساعت قبل از خواب", details = "کاهش ادرار مکرر شب (Nocturia)، پرهیز از الکل که کیفیت مرحله Deep REM را از بین می‌برد." },
                        new { order = 9, title = "تمرین تکنیک ریلکسیشن پیشرفته جاکوبسون", details = "کشیدن و رها کردن تدریجی ۱۶ گروه عضلانی بدن با زمان‌بندی ۵ ثانیه کشش و ۱۰ ثانیه رها." },
                        new { order = 10, title = "اجتناب از چرت‌های طولانی بعدازظهر", details = "چرت‌گاه بین ۲۰ تا ۳۰ دقیقه در ساعت ۱۳ تا ۱۴ برای افزایش هوشیاری بعدازظهر و کاهش خطر بهم‌ریختگی خواب شبانه." }
                    }, jsonOptions),
                    ToolsRequired = JsonSerializer.Serialize(new[]{ "ماشین خواب بسته‌بندی شده (Sleep Mask)", "پرده تیره اتاق Blackout", "ساعت اعلان صبح بدون نور آبی", "دستگاه بخور سرد با رطوبت‌سنج", "دماسنج اتاق دیجیتال" }, jsonOptions),
                    Precautions = "• هرگز به صورت روزمره از بنزودیازپین‌ها (دیکپام، لورا، آتیولان) به عنوان خواب‌آور استفاده نکنید؛ منجر به افزایش ۵۰٪ خطر دمانس می‌شوند. • ملاتونین در دوزهای کم (۰.۵ تا ۱ میلی‌گرم) ۹۰ دقیقه قبل از خواب بی‌خطر است. • داروهای آنتی هیستامین خواب‌آور مانند سی‌هیستادول برای مصرف طولانی‌مدت مناسب نیستند.",
                    WhenToSeekMedicalHelp = "اگر با تمام این تغییرات سبک زندگی هنوز هم خواب ندارید، یا بیدار شدن مکرر شب با تنگی نفس همراه دارد، یا در هنگام خواب پاهایتان لرزش دارد، به پزشک متخصص خواب (Somnologist) مراجعه کنید.",
                    DifficultyLevel = 2,
                    EstimatedTimeMinutes = 20,
                    CoverImageUrl = "https://images.unsplash.com/photo-1520205206007-3504a2ee9125?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1520205206007-3504a2ee9125?w=1200&auto=format&fit=crop",
                    MetaTitle = "خواب سالم برای سالمندان | ۱۰ راهکار علمی بدون دارو",
                    MetaDescription = "اصلاحات اثبات‌شده سبک زندگی برای درمان بی‌خوابی در سالمندان؛ روتین شبانه، تکنیک‌های ریلکسیشن و خواب عمیق ۷ تا ۸ ساعته بدون عوارض دارو.",
                    PrimaryKeyword = "رفع بی‌خوابی در سالمندان",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "میزان خواب سالمند ۷۰ ساله", "خواب ناپیوسته سالمند", "داروی خواب سالمند بدون عوارض", "افزایش ملاتونین طبیعی", "چرا سالمندان زود می‌خوابند" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/guides/elderly-sleep-guide",
                    CategoryId = mentalCat.Id,
                    AuthorId = contentManager?.Id,
                    IsActive = true,
                    DisplayOrder = 3,
                    ViewCount = 1123
                }
            };
            context.Guides.AddRange(guides);
            await context.SaveChangesAsync();
        }

        // 6. Seed Health Tools
        await SeedHealthToolsAsync(context, jsonOptions);

        // 7. Seed Cities
        if (!context.Cities.Any())
        {
            var cities = new List<City>
            {
                new()
                {
                    Name = "تهران",
                    Slug = "tehran",
                    Province = "تهران",
                    ShortDescription = "پایتخت ایران، مرکز ارائه پرستاری در منزل سالمندیار؛ دارای تیم تخصصی پرستار ICU، فیزیوتراپیست و سالمندیار با پوشش تمام ۲۲ منطقه شهرداری.",
                    AboutRegion = "تهران بزرگ‌ترین شهر ایران با جمعیتی بالغ بر ۹ میلیون نفر است. مراکز درمانی سطح کشور از جمله بیمارستان‌های امام، نمازی، ولیعصر، شریعتی، ایران، لر و ... در این شهر واقع شده‌اند. تیم سالمندیار با بیش از ۱۲۰ نیروی پرستار فعال در تمام نقاط تهران آماده ارائه خدمات ۲۴ ساعته می‌باشد. شبکه پرستاری ما در مناطق شمالی شهر (شهرک غرب، ونک، زعفرانیه، نیاوران، جنت‌آباد)، مناطق مرکزی (لاله‌زار، منیریه، اسوه، پاسداران، ونک) و مناطق جنوبی (شهر ری، اسلامی‌شهر، پردیس، کهریزک) پوشش کامل دارد.",
                    CoveredAreas = JsonSerializer.Serialize(new[] { "منطقه ۱ تا ۲۲ کلانشهر تهران", "کرج جاده كربلا (Karaj SpecialZone)", "شهر‌های جدید پردیس، پاکدشت، قم‌سر", "اسلام‌شهر، گلسار", "کهریزک، ورامین", "ملارد، محمدشهر" }, jsonOptions),
                    LocalFAQs = JsonSerializer.Serialize(new[] {
                        new { q = "زمان رسیدن پرستار سالمندیار در تهران چند دقیقه است؟", a = "در اکثر نقاط تهران پرستار در کمتر از ۶۰ دقیقه به محل مراجعه می‌کند. برای خدمات هوشمندانه و ساعتی این زمان ۳۰ تا ۴۵ دقیقه است." },
                        new { q = "آیا شب‌ها خدمات پرستاری ویژه ICU در تهران ارائه می‌شود؟", a = "بله. تیم سالمندیار ۲۴ ساعته ۷ روز هفته از جمله ایام تعطیل شامل شب و تعطیلات رسمی خدمات ارائه می‌دهد." },
                        new { q = "هزینه پرستار روزانه در تهران چقدر است؟", a = "هزینه بر اساس نوع خدمت (تزریقات، پانسمان، ICU و...) و شیفت کاری (ساعتی، روزانه، شبانه، شبانه‌روزی) متفاوت است. برای دریافت پیش‌فاکتور دقیق با واحد مشاوره سالمندیار تماس بگیرید." }
                    }, jsonOptions),
                    PhoneNumber = "021-91009000",
                    CoverImageUrl = "https://images.unsplash.com/photo-1545893835-abaa50cbe628?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1545893835-abaa50cbe628?w=1200&auto=format&fit=crop",
                    MetaTitle = "خدمات پرستاری در منزل تهران | تیم ۲۴ ساعته سالمندیار",
                    MetaDescription = "پرستار در منزل تهران؛ پوشش ۲۲ منطقه با پرستار متخصص ICU، پانسمان تخصصی، فیزیوتراپی، سالمندیار ۲۴ ساعته با ۶۰ دقیقه پاسخگویی.",
                    PrimaryKeyword = "پرستار در منزل تهران",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "هزینه پرستار در منزل تهران", "پرستار ICU در منزل تهران", "فیزیوتراپی در منزل تهران", "سالمندیار شبانه‌روزی تهران", "خدمات پرستاری غرب تهران" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/cities/tehran",
                    Latitude = 35.6892,
                    Longitude = 51.3890,
                    IsActive = true,
                    DisplayOrder = 1,
                    Population = 9134000,
                    ViewCount = 4521
                },
                new()
                {
                    Name = "کرج",
                    Slug = "karaj",
                    Province = "البرز",
                    ShortDescription = "مرکز استان البرز، پوشش کامل مناطق ۱ تا ۱۰ کرج، شهرک‌های پردیسان، گلشهر، گوهردشت، هشتگرد و بخش‌های مرکزی با تیم پرستار ۲۴ ساعته سالمندیار.",
                    AboutRegion = "کرج با جمعیت حدود ۲ میلیون نفر در ۴۵ کیلومتری غرب تهران واقع شده است. بیمارستان‌های شهدای کرج، آیت‌الله مظاهری، مددکار، لقمان حکیم و ... از مراکز اصلی درمانی این شهر می‌باشند. تیم پرستاری سالمندیار کرج با ۳۵ نیروی پرستار و ۸ فیزیوتراپیست فعال است و خدمات خود را در تمام مناطق و شهرک‌های اطراف ارائه می‌دهد.",
                    CoveredAreas = JsonSerializer.Serialize(new[] { "مناطق ۱ تا ۱۰ کلانشهر کرج", "شهرک پردیسان، گلشهر", "گوهردشت، هشتگرد", "ماهدشت، سرآزادگان", "گرمسیر، مهمانسرا", "شهرهای جدید فردیس، نکا", "کمربندی کرج-تهران" }, jsonOptions),
                    LocalFAQs = JsonSerializer.Serialize(new[] {
                        new { q = "خدمات پرستاری سالمندیار در کدام نقاط کرج ارائه می‌شود؟", a = "تیم ما تمام مناطق ۱ تا ۱۰ کرج، شهرهای فردیس، نکا، هشتگرد و شهرک پردیسان و گلشهر را شامل می‌شود." },
                        new { q = "آیا خدمات پانسمان زخم بستر در منزل کرج دارید؟", a = "بله، پانسمان زخم‌های مرحله ۲ تا ۴ به‌وسیله پرستار متخصص زخم سالمندیار در خانه شما انجام می‌پذیرد." },
                        new { q = "برای درخواست سالمندیار شبانه‌روزی در کرج چه کار کنم؟", a = "از طریق فرم درخواست خدمت همین صفحه یا تماس با مرکز مشاوره ۰۲۶-۹۱۰۰۹۰۰۰، درخواست خود را ثبت کنید." }
                    }, jsonOptions),
                    PhoneNumber = "026-91009000",
                    CoverImageUrl = "https://images.unsplash.com/photo-1519046904884-53103b34b206?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1519046904884-53103b34b206?w=1200&auto=format&fit=crop",
                    MetaTitle = "پرستار در منزل کرج | خدمات پرستاری سالمندیار",
                    MetaDescription = "پرستار و سالمندیار در منزل کرج؛ پوشش کامل شهرک‌های پردیسان، گلشهر، هشتگرد، گوهردشت با پرستار متخصص ۲۴ ساعته و قیمت شفاف.",
                    PrimaryKeyword = "پرستار در منزل کرج",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "سالمندیار شبانه‌روزی کرج", "هزینه پرستار روزانه کرج", "پانسمان زخم در کرج", "فیزیوتراپی کرج در منزل", "ICU در منزل کرج" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/cities/karaj",
                    Latitude = 35.8327,
                    Longitude = 50.9915,
                    IsActive = true,
                    DisplayOrder = 2,
                    Population = 1973000,
                    ViewCount = 2312
                },
                new()
                {
                    Name = "اصفهان",
                    Slug = "isfahan",
                    Province = "اصفهان",
                    ShortDescription = "پایگاه پرستاری سالمندیار اصفهان؛ پوشش مناطق ۱ تا ۱۴، خاوران، کوهسنگی، ابریشم، شهرک‌های پردیس و پرند، تیم پرستار و فیزیوتراپیست.",
                    AboutRegion = "اصفهان با جمعیت حدود ۲ میلیون نفر مرکز استان اصفهان و یکی از قطب‌های درمانی مرکز کشور است. بیمارستان‌های شهید بهشتی، آیت‌الله کاشانی، سیدالشهدا، امام رضا (ع) و چلبی‌اوغلو از مراکز اصلی هستند. تیم سالمندیار اصفهان با ۲۸ نیروی پرستار در تمام مناطق شهری و محورهای جاده‌ای آماده ارائه خدمات در منزل می‌باشد.",
                    CoveredAreas = JsonSerializer.Serialize(new[] { "مناطق ۱ تا ۱۴ اصفهان", "شهرک‌های خاوران، کوهسنگی، ابریشم", "نظرآباد، صوفی‌خان", "پردیس اندیشه و پرند", "زاینده‌رود، رحیم‌آباد", "قهدریجان، گزور", "محورهای جاده‌ای کرک‌شیراز و کرک-تهران" }, jsonOptions),
                    LocalFAQs = JsonSerializer.Serialize(new[] {
                        new { q = "آیا برای ترخیص از بیمارستان کاشانی اصفهان پرستار شبانه‌روزی در منزل می‌گیرید؟", a = "بله، هماهنگی‌های ضروری قبل از ترخیص توسط تیم ما انجام می‌شود و پرستار در زمان مقرر در منزل حضور خواهد یافت." },
                        new { q = "محدوده زمانی پوشش پرستاری در اصفهان چیست؟", a = "همانند سایر پایگاه‌ها ۲۴ ساعته ۷ روز هفته شامل تعطیلات رسمی." }
                    }, jsonOptions),
                    PhoneNumber = "031-91009000",
                    CoverImageUrl = "https://images.unsplash.com/photo-1548013146-72479768bada?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1548013146-72479768bada?w=1200&auto=format&fit=crop",
                    MetaTitle = "پرستار در منزل اصفهان | خدمات سالمندیار استان اصفهان",
                    MetaDescription = "خدمات پرستاری در منزل اصفهان؛ پرستار ICU، فیزیوتراپی، پانسمان، سالمندیار با پوشش تمام مناطق ۱ تا ۱۴ و شهرک‌های پیرامونی.",
                    PrimaryKeyword = "پرستار در منزل اصفهان",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "هزینه پرستار در اصفهان", "پانسمان زخم اصفهان", "خودمراقبتی اصفهان", "پرستار شبانه اصفهان", "پرستار بیمارستان اصفهان" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/cities/isfahan",
                    Latitude = 32.6546,
                    Longitude = 51.6680,
                    IsActive = true,
                    DisplayOrder = 3,
                    Population = 1961000,
                    ViewCount = 1834
                },
                new()
                {
                    Name = "شیراز",
                    Slug = "shiraz",
                    Province = "فارس",
                    ShortDescription = "پایگاه پرستاری سالمندیار شیراز؛ پوشش مناطق شهری شیراز، مرودشت، سعدی، اطراف بیمارستان‌های نمازی، مظفری و شفا با پرستار ۲۴ ساعته.",
                    AboutRegion = "شیراز با جمعیت نزدیک ۱.۵ میلیون نفر مرکز استان فارس است. بیمارستان‌های نمازی، مظفری، شفا، امام رضا، چمران و دکتر ساسولی از مراکز پزشکی اصلی هستند. تیم پرستاری سالمندیار شیراز با ۲۰ نیروی پرستار و ۶ فیزیوتراپیست خدمات درمانی-پرستاری را در منزل ساکنین شیراز ارائه می‌دهد.",
                    CoveredAreas = JsonSerializer.Serialize(new[] { "مناطق ۱ تا ۱۱ شیراز", "شهرک‌های سعدی، زین‌الدین", "معروفیان، اطراف نمازی", "استاد معین، بلوار سطر", "مرودشت و سروستان", "محور اصفهان شیراز" }, jsonOptions),
                    LocalFAQs = JsonSerializer.Serialize(new[] {
                        new { q = "آیا در نقاط اطراف شیراز مثل مرودشت هم پرستار می‌فرستید؟", a = "بله، شهر مرودشت و مناطق باحده ۵۰ کیلومتری شیراز در محدوده پوشش تیم ما قرار دارند." }
                    }, jsonOptions),
                    PhoneNumber = "071-91009000",
                    CoverImageUrl = "https://images.unsplash.com/photo-1513415756790-2ac1db1297d0?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1513415756790-2ac1db1297d0?w=1200&auto=format&fit=crop",
                    MetaTitle = "پرستار در منزل شیراز | سالمندیار استان فارس",
                    MetaDescription = "پرستار و سالمندیار در منزل شیراز؛ پوشش مناطق شهری و مرودشت با پرستار متخصص ICU، پانسمان و فیزیوتراپی ۲۴ ساعته.",
                    PrimaryKeyword = "پرستار در منزل شیراز",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "هزینه پرستار در شیراز", "پرستار ICU شیراز", "پانسمان زخم شیراز در منزل", "سالمندیار شیراز شبانه‌روزی", "خدمات پرستاری فارس" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/cities/shiraz",
                    Latitude = 29.5918,
                    Longitude = 52.5836,
                    IsActive = true,
                    DisplayOrder = 4,
                    Population = 1460000,
                    ViewCount = 1643
                },
                new()
                {
                    Name = "مشهد",
                    Slug = "mashhad",
                    Province = "خراسان رضوی",
                    ShortDescription = "پایگاه پرستاری سالمندیار مشهد؛ پوشش مناطق ۱ تا ۱۳، قدس، احمدآباد، سینا، اطراف بیمارستان‌های شریعتی، قائم و امام رضا.",
                    AboutRegion = "مشهد با حدود ۳.۳ میلیون نفر جمعیت دومین شهر پرجمعیت ایران و قطب مهم درمانی شرق کشور است. بیمارستان‌های شریعتی، قائم، امام رضا (ع)، دکتر شریعتی و ابن سینا اصلی‌ترین مراکز درمانی هستند. تیم پرستاری سالمندیار مشهد با ۴۵ نیروی فعال در تمام مناطق آماده ارائه خدمات پرستاری در منزل می‌باشد.",
                    CoveredAreas = JsonSerializer.Serialize(new[] { "مناطق ۱ تا ۱۳ کلانشهر مشهد", "بلوارهای قدس، احمدآباد، سینا", "شهرک‌های مجتمع اقلیمی", "جاده نور و انقلاب اسلامی", "میانه و جوادالحکیم", "رحیم‌آباد و خوشابی", "طرح گلشن و صنایع" }, jsonOptions),
                    LocalFAQs = JsonSerializer.Serialize(new[] {
                        new { q = "آیا برای سالمندانی که در نزدیکی حرم مشهد زندگی می‌کنند سرویس دارید؟", a = "بله، تمام مناطق مرکزی مشهد از جمله پیرامون حرم، بلوارهای قدس و احمدآباد و اطراف بیمارستان‌های قائم و شریعتی در پوشش ما هستند." }
                    }, jsonOptions),
                    PhoneNumber = "051-91009000",
                    CoverImageUrl = "https://images.unsplash.com/photo-1564769676198-9789626fa739?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1564769676198-9789626fa739?w=1200&auto=format&fit=crop",
                    MetaTitle = "پرستار در منزل مشهد | خدمات پرستاری سالمندیار خراسان",
                    MetaDescription = "پرستار و سالمندیار در منزل مشهد با پوشش تمام مناطق ۱ تا ۱۳، پرستار متخصص ICU، سالمندیار شبانه‌روزی و فیزیوتراپی ۲۴ ساعته.",
                    PrimaryKeyword = "پرستار در منزل مشهد",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "هزینه پرستار روزانه مشهد", "پرستار ICU در منزل مشهد", "پانسمان زخم مشهد", "فیزیوتراپی مشهد در منزل", "خودمراقبتی سالمند مشهد" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/cities/mashhad",
                    Latitude = 36.2605,
                    Longitude = 59.6168,
                    IsActive = true,
                    DisplayOrder = 5,
                    Population = 3302000,
                    ViewCount = 2845
                }
            };
            context.Cities.AddRange(cities);
            await context.SaveChangesAsync();
        }

        // افزودن idempotent شهرهای سایر استان‌های کشور (برای انتخاب درست «استان ↔ شهر» در فرم آگهی).
        await SeedAdditionalCitiesAsync(context);

        var homeCareService = await context.ServiceDefinitions.FirstOrDefaultAsync(s => s.Code == "ELDER");
        var woundService = await context.ServiceDefinitions.FirstOrDefaultAsync(s => s.Code == "WOUND");
        var icuService = await context.ServiceDefinitions.FirstOrDefaultAsync(s => s.Code == "ICU");

        // 8. Seed Articles
        if (includeSampleContent && !context.Articles.Any())
        {
            var articles = new List<Article>
            {
                new()
                {
                    Title = "۱۰ علائم اولیه آلزایمر در سالمندان که ۷۰٪ خانواده نادیده می‌گیرند",
                    Slug = "early-signs-alzheimer-elderly",
                    Content = "آلزایمر شایع‌ترین دمانس در سنین میانسالی و سالمندی است که با وجود اینکه در ۶۰ تا ۸۰ درصد موارد پیشرفت تدریجی دارد، اما زودهنگام تشخیص آن می‌تواند سرعت تخریب عصبی را تا ۴۰٪ کند کند. طبق جدیدترین گزارش انجمن آلزایمر آمریکا ۲۰۲۳، ۴۲ میلیون نفر در سراسر جهان با دمانس زندگی می‌کنند و این رقم تا سال ۲۰۵۰ به ۱۵۲ میلیون نفر خواهد رسید. در ایران حدود ۱.۲ میلیون نفر مبتلا به دمانس تشخیص داده شده‌اند که از این میان ۶۷٪ آلزایمر هستند. شناخت علائم اولیه می‌تواند از پیشرفت و هزینه‌های سنگین درمان جلوگیری کند.",
                    ShortAnswer = "شایع‌ترین علائم اولیه آلزایمر شامل فراموشی مکرر اطلاعات تازه، سردرگمی در زمان و مکان، تغییرات خلقی و رفتاری، کاهش قضاوت، انزواگری اجتماعی، تکرار پرسش‌ها، پخش شدن وسایل شخصی، مشکل در تکمیل فعالیت‌های روزمره و تغییر در سلیقه پوشیدن غذاهاست.",
                    Excerpt = "شناخت این ۱۰ نشانه هشدار اولیه آلزایمر می‌تواند منجر به تشخیص زودهنگام در فاز خفیف و کاهش ۴۰٪ سرعت پیشرفت بیماری با درمان مناسب شود. خانواده باید چه چیزهایی را جدی بگیرند؟",
                    EstimatedReadingTimeMinutes = 12,
                    FeaturedImageUrl = "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=1200&auto=format&fit=crop",
                    TwitterImageUrl = "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=1200&auto=format&fit=crop",
                    MetaTitle = "۱۰ علائم اولیه آلزایمر سالمندی | سالمندیار",
                    MetaDescription = "علائم هشدار اولیه آلزایمر در مراحل خفیف؛ فراموشی، سردرگمی، تغییرات خلقی — راهکار تشخیص زودهنگام و درمان توسط متخصص مغز و اعصاب.",
                    PrimaryKeyword = "علائم اولیه آلزایمر در سالمندان",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "فراموشی سالمند آلزایمر", "تشخیص زودهنگام آلزایمر", "آزمون روان‌شناختی آلزایمر", "تفاوت آلزایمر با فراموشی سنی", "نقشه مغزی آلزایمر" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/articles/early-signs-alzheimer-elderly",
                    Status = ArticleStatus.Published,
                    Version = 1,
                    PublishedAt = UtcDate(2025, 12, 5),
                    LastUpdatedAt = UtcDate(2025, 12, 5),
                    AuthorId = medicalReviewer?.Id ?? 1,
                    CategoryId = chronicCat.Id,
                    DiseaseId = alzheimer?.Id,
                    ViewCount = 4213,
                    IsMedicalContent = true,
                    IsFactChecked = true,
                    IsFeatured = true,
                    AllowComments = true,
                    CreatedAt = UtcDate(2025, 12, 1)
                },
                new()
                {
                    Title = "مراقبت از بیمار سکته مغزی در منزل؛ ۷ گام توانبخشی سریع",
                    Slug = "stroke-home-care-recovery",
                    Content = "ترکیب درمان دقیق و توانبخشی زودهنگام برای بیمار سکته مغزی باعث می‌شود ۷۰ درصد افراد در عرض ۶ ماه به فعالیت‌های عادی خود بازگردند. این هفت گام شامل کنترل دقیق داروهای ضد انعقاد، برنامه تمرین فیزیوتراپی روزانه، نظارت بر تغذیه و مدیریت ریسک خفگی، پایش علائم حیاتی، تحریک شناختی، حمایت روانی و برنامه‌های معاینات منظم پیگیری است. در این مقاله به تفصیل هر مرحله را با دستورالعمل‌های علمی بررسی می‌کنیم.",
                    ShortAnswer = "مراقبت از بیمار سکته در خانه با چرخش بدن هر ۲ ساعت، تمرینات پسیو حرکتی ۴ بار در روز، تزریق منظم داروهای ضد لخته، تغذیه با ضخیم‌کننده مایعات در صورت دیسفاژی، و ویزیت ماهانه متخصص مغز انجام می‌پذیرد.",
                    Excerpt = "۷ اصل کلیدی توانبخشی موفق بعد از سکته در خانه؛ از مدیریت داروهای ضد لخته تا برنامه تمرین فیزیوتراپی روزانه و روانشناسی خانواده.",
                    EstimatedReadingTimeMinutes = 15,
                    FeaturedImageUrl = "https://images.unsplash.com/photo-1519415943484-9fa1873496d4?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1519415943484-9fa1873496d4?w=1200&auto=format&fit=crop",
                    TwitterImageUrl = "https://images.unsplash.com/photo-1519415943484-9fa1873496d4?w=1200&auto=format&fit=crop",
                    MetaTitle = "مراقبت از بیمار سکته مغزی در منزل | ۷ گام توانبخشی",
                    MetaDescription = "راهنمای اثبات‌شده برای مراقبت و توانبخشی سریع بیمار سکته شده در منزل؛ دارو، فیزیوتراپی، تغذیه معاینات منظم به همراه پرستار سالمندیار.",
                    PrimaryKeyword = "مراقبت از بیمار سکته در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "توانبخشی سکته مغزی", "فیزیوتراپی سکته در منزل", "تزریق داروی ضد لخته", "خفگی بعد از سکته", "زندگی بعد از سکته مغزی" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/articles/stroke-home-care-recovery",
                    Status = ArticleStatus.Published,
                    Version = 1,
                    PublishedAt = UtcDate(2025, 12, 10),
                    LastUpdatedAt = UtcDate(2025, 12, 12),
                    AuthorId = nurseAuthor?.Id ?? 2,
                    CategoryId = nursingCat.Id,
                    DiseaseId = stroke?.Id,
                    ViewCount = 3987,
                    IsMedicalContent = true,
                    IsFactChecked = true,
                    IsFeatured = true,
                    CreatedAt = UtcDate(2025, 12, 6)
                },
                new()
                {
                    Title = "برنامه غذایی دیابتی سالمند ۱۴۰۴؛ ۱۰۰ ایده وعده بدون افزایش قند",
                    Slug = "diabetes-meal-plan-elderly-1404",
                    Content = "رژیم غذایی سالمند دیابتی با تفاوت‌های جالبی نسبت به جمعیت عمومی همراه است. کاهش احساس تشنگی و تشنگی، کاهش قدرت بویایی و چشایی، کمبود دندان، مشکلات گوارشی و تداخل داروها همه در انتخاب غذاها مؤثر هستند. در این مقاله از شاخص گلیسمیک پایین (GI<۵۵)، تأمین کافی پروتئین ۱ تا ۱.۲ گرم بر کیلوگرم وزن، افزایش فیبر رژیمی ۳۰ گرم در روز و مکمل‌های ویتامینی مهم برای سالمند دیابتی صحبت خواهیم کرد.",
                    ShortAnswer = "برنامه غذایی ایده‌آل سالمند دیابتی شامل صبحانه پرپروتئین با تخم‌مرغ، نان سنگک، پنیر کم‌چرب؛ میان وعده آجیل؛ ناهار با کباب و سبزیجات بخارپز؛ میان وعده بعدازظهر سیب؛ شام با ماهی یا مرغ بخار و سالاد است.",
                    Excerpt = "جدیدترین رژیم غذایی سالمندیار برای دیابت ۱۴۰۴ با تأکید بر پروتئین بالا، فیبر زیاد و GI پایین؛ ۱۰۰ ایده وعده متنوع برای ۴ هفته کامل.",
                    EstimatedReadingTimeMinutes = 10,
                    FeaturedImageUrl = "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=1200&auto=format&fit=crop",
                    MetaTitle = "رژیم غذایی دیابت سالمند ۱۴۰۴ | برنامه ۴ هفته‌ای",
                    MetaDescription = "جدیدترین دستورالعمل تغذیه دیابت برای سالمند بالای ۶۵؛ برنامه ۴ هفته‌ای ۱۰۰ وعده، جدول GI غذاها و مکمل‌های ضروری برای کنترل قند خون.",
                    PrimaryKeyword = "رژیم غذایی دیابت سالمند",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "شاخص گلیسمیک پایین غذاها", "مکمل ویتامین دیابت", "شکلات برای دیابتی سالمند", "گلایکمیک فود چیست", "کنترل قند خون بدون دارو" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/articles/diabetes-meal-plan-elderly-1404",
                    Status = ArticleStatus.Published,
                    Version = 1,
                    PublishedAt = UtcDate(2025, 11, 28),
                    LastUpdatedAt = UtcDate(2025, 12, 1),
                    AuthorId = contentManager?.Id ?? 4,
                    CategoryId = nutritionCat.Id,
                    DiseaseId = diabetes?.Id,
                    ViewCount = 5120,
                    IsMedicalContent = true,
                    IsFactChecked = true,
                    CreatedAt = UtcDate(2025, 11, 20)
                },
                new()
                {
                    Title = "پیشگیری از سقوط در سالمندان؛ ۱۲ راهکار ایمن‌سازی منزل",
                    Slug = "fall-prevention-elderly-home-safety",
                    Content = "سقوط در بین سالمندان بالای ۷۵ سال یکی از اصلی‌ترین علل مرگ ناشی از آسیب در سراسر جهان و در ایران است. هر سال ۳۰٪ افراد بالای ۶۵ سال و ۵۰٪ افراد بالای ۸۰ سال حداقل یک بار سقوط را تجربه می‌کنند. ۲۰ تا ۳۰٪ این موارد منجر به آسیب جدی مانند شکستگی لگن، ضربه مغزی یا هماتوم ساب‌درال می‌شود. در این مقاله ۱۲ اصل کلیدی برای ایمن‌سازی منزل را با استناد به دستورالعمل‌های سازمان بهداشت جهانی ارائه می‌دهیم.",
                    ShortAnswer = "کلیدهای پیشگیری از سقوط شامل: دستگیره در سرویس بهداشت، نورپردازی کافی راهروها، برداشتن فرش‌های لغزنده، کفش پاچه مناسب، دوش آب گرم به همراه نیمکت، نردبان دستی کنار تخت و پایش فشار خون هنگام ایستادن Ortostatik است.",
                    Excerpt = "۱۲ اصل اثبات‌شده سازمان جهانی بهداشت برای کاهش ۵۰٪ خطر سقوط در خانه سالمندان؛ از نورپردازی راهروها تا دستگیره‌های حمام.",
                    EstimatedReadingTimeMinutes = 9,
                    FeaturedImageUrl = "https://images.unsplash.com/photo-1559757175-82d2c0b721a6?w=1200&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1559757175-82d2c0b721a6?w=1200&auto=format&fit=crop",
                    MetaTitle = "پیشگیری از سقوط سالمندان | ۱۲ راهکار ایمن‌سازی خانه",
                    MetaDescription = "۱۲ راهکار بهداشت عمومی برای کاهش ۵۰ درصد خطر سقوط در سالمندان؛ ایمن‌سازی حمام، راهرو، تختخواب و پایش بیماری‌های زمینه‌ای مانند فشار خون ارتواستاتیک.",
                    PrimaryKeyword = "پیشگیری از سقوط در سالمندان",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "شکستگی لگن در سالمند", "ایمن‌سازی خانه برای سالمند", "دستگیره حمام", "کفش پاچه سالمند", "ضربه مغزی بعد از سقوط" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/articles/fall-prevention-elderly-home-safety",
                    Status = ArticleStatus.Published,
                    Version = 1,
                    PublishedAt = UtcDate(2025, 12, 1),
                    LastUpdatedAt = UtcDate(2025, 12, 8),
                    AuthorId = physiotherapist?.Id ?? 3,
                    CategoryId = elderlyCareCat.Id,
                    ViewCount = 4532,
                    IsMedicalContent = true,
                    IsFactChecked = true,
                    CreatedAt = UtcDate(2025, 11, 25)
                }
            };
            context.Articles.AddRange(articles);
            await context.SaveChangesAsync();
        }

        // 9. Seed Article Tags (Many to Many)
        if (includeSampleContent && !context.Set<ArticleTag>().Any())
        {
            var alzheimerArticle = await context.Articles.FirstAsync(a => a.Slug == "early-signs-alzheimer-elderly");
            var strokeArticle = await context.Articles.FirstAsync(a => a.Slug == "stroke-home-care-recovery");
            var diabetesArticle = await context.Articles.FirstAsync(a => a.Slug == "diabetes-meal-plan-elderly-1404");
            var fallArticle = await context.Articles.FirstAsync(a => a.Slug == "fall-prevention-elderly-home-safety");

            var alzheimerTag = await context.ContentTags.FirstAsync(t => t.Slug == "alzheimer");
            var diabetesTag = await context.ContentTags.FirstAsync(t => t.Slug == "diabetes");
            var strokeTag = await context.ContentTags.FirstAsync(t => t.Slug == "stroke");
            var woundTag = await context.ContentTags.FirstAsync(t => t.Slug == "pressure-ulcer");
            var fallTag = await context.ContentTags.FirstAsync(t => t.Slug == "fall-prevention");
            var heartTag = await context.ContentTags.FirstAsync(t => t.Slug == "heart-disease");
            var bpTag = await context.ContentTags.FirstAsync(t => t.Slug == "hypertension");

            var articleTags = new List<ArticleTag>
            {
                new() { ArticleId = alzheimerArticle.Id, ContentTagId = alzheimerTag.Id },
                new() { ArticleId = alzheimerArticle.Id, ContentTagId = heartTag.Id },
                new() { ArticleId = strokeArticle.Id, ContentTagId = strokeTag.Id },
                new() { ArticleId = strokeArticle.Id, ContentTagId = bpTag.Id },
                new() { ArticleId = strokeArticle.Id, ContentTagId = heartTag.Id },
                new() { ArticleId = diabetesArticle.Id, ContentTagId = diabetesTag.Id },
                new() { ArticleId = diabetesArticle.Id, ContentTagId = woundTag.Id },
                new() { ArticleId = fallArticle.Id, ContentTagId = fallTag.Id },
                new() { ArticleId = fallArticle.Id, ContentTagId = bpTag.Id }
            };
            context.Set<ArticleTag>().AddRange(articleTags);
            await context.SaveChangesAsync();
        }

        // 10. Seed Service SEO Profiles
        if (!context.ServiceSeoProfiles.Any() && homeCareService != null)
        {
            var profiles = new List<ServiceSeoProfile>();
            if (homeCareService != null)
            {
                profiles.Add(new ServiceSeoProfile
                {
                    ServiceDefinitionId = homeCareService.Id,
                    Slug = "home-nursing",
                    LongDescription = "خدمات سالمندیار یا پرستار سالمند در منزل شامل مراقبت ۲۴ ساعته از سالمند در خانه شما است. این خدمات توسط پرستار و مراقب باتجربه و دارای مدارک معتبر ارایه می‌شود و شامل کمک در فعالیت‌های روزمره (ADL)، پایش علائم حیاتی، همراهی بیمار، مدیریت دارو، نظارت بر تغذیه و روان سالمند و نظارت بر ایمنی منزل است. تیم سالمندیار با بیش از ۲۰۰ پرستار فعال در تهران، کرج، مشهد، اصفهان، شیراز و شهرهای دیگر آماده ارائه خدمات در ۳ شیفت ساعتی، روزانه، شبانه و شبانه‌روزی است.",
                    HeroImageUrl = "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?w=1600&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?w=1600&auto=format&fit=crop",
                    MetaTitle = "پرستار سالمند در منزل | خدمات سالمندیار ۲۴ ساعته",
                    MetaDescription = "سالمندیار ۲۴ ساعته در منزل؛ پرستار باتجربه و معتبر برای مراقبت شبانه‌روزی سالمند در خانه شما با قیمت شفاف و تضمین کیفیت خدمات.",
                    PrimaryKeyword = "پرستار سالمند در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "سالمندیار شبانه‌روزی در منزل", "هزینه سالمندیار در منزل", "سالمندیار ماهانه", "خدمات مراقبت از سالمند در خانه", "قیمت پرستار روزانه سالمند" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/services/home-nursing",
                    PrimaryCtaText = "درخواست پرستار سالمند همین الان",
                    PrimaryCtaLink = "/portal/home-care/request",
                    StartingPrice = 350000,
                    PriceRangeText = "از ۳۵۰ هزار تومان در شیفت ۸ ساعته",
                    ShowInHomePage = true,
                    IsFeatured = true,
                    DisplayOrder = 1,
                    ViewCount = 6789
                });
            }

            if (woundService != null)
            {
                profiles.Add(new ServiceSeoProfile
                {
                    ServiceDefinitionId = woundService.Id,
                    Slug = "wound-care",
                    LongDescription = "خدمات پانسمان تخصصی زخم در منزل توسط پرستار متخصص زخم سالمندیار انجام می‌پذیرد. این شامل تعویض پانسمان زخم بستر، زخم دیابتیک پا، زخم‌های جراحی، سوختگی‌های درجه یک تا دو، زخم ناشی از شیمی‌درمانی و نوتروپنیک و زخم وریدهای واریسی است. ما از جدیدترین پوشش‌های مدرن (هیدروکلوئید، آلژینات، هیدروژل، فوم، کلاژن) بر اساس مرحله و نوع زخم استفاده می‌کنیم.",
                    HeroImageUrl = "https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=1600&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=1600&auto=format&fit=crop",
                    MetaTitle = "پانسمان تخصصی در منزل | خدمات زخم سالمندیار",
                    MetaDescription = "پانسمان زخم بستر، پا دیابتیک و زخم جراحی در منزل به‌وسیله پرستار متخصص زخم سالمندیار با استفاده از جدیدترین پوشش‌های پزشکی.",
                    PrimaryKeyword = "پانسمان در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "پانسمان زخم بستر در منزل", "هزینه پانسمان در منزل", "پرستار پانسمان تهران", "پزشک متخصص زخم", "بهترین پوشش زخم بستر" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/services/wound-care",
                    PrimaryCtaText = "درخواست پانسمان تخصصی",
                    PrimaryCtaLink = "/portal/home-care/request",
                    StartingPrice = 550000,
                    PriceRangeText = "از ۵۵۰ هزار تومان در هر مرتبه پانسمان",
                    ShowInHomePage = true,
                    IsFeatured = true,
                    DisplayOrder = 2,
                    ViewCount = 5234
                });
            }

            if (icuService != null)
            {
                profiles.Add(new ServiceSeoProfile
                {
                    ServiceDefinitionId = icuService.Id,
                    Slug = "icu-home-care",
                    LongDescription = "خدمات پرستار ICU در منزل برای بیماران بستری با نیاز به مراقبت‌های ویژه شامل: بیماران تراکئوستومی، بیماران متصل به ونتیلاتور، بیماران با PEG/نگدست، بیماران GCS پایین، بیماران نارسایی قلبی مرحله انتهایی، بیماران نارسایی تنفسی و ... . تیم ICU سالمندیار شامل پرستاران متخصص ویژه با حداقل ۵ سال سابقه در بخش ICU بیمارستان‌های لیک۱ کشور است و امکان مانیتورینگ کامل و پشتیبانی دستگاه‌های ویژه را در منزل فراهم می‌کند.",
                    HeroImageUrl = "https://images.unsplash.com/photo-1551076805-e1869033e561?w=1600&auto=format&fit=crop",
                    OgImageUrl = "https://images.unsplash.com/photo-1551076805-e1869033e561?w=1600&auto=format&fit=crop",
                    MetaTitle = "ICU در منزل | پرستار ویژه ۲۴ ساعته سالمندیار",
                    MetaDescription = "خدمات ICU و پرستاری ویژه ونتیلاتور، تراکئوستومی و PEG در منزل توسط پرستار متخصص ICU با حداقل ۵ سال تجربه و تجهیزات کامل.",
                    PrimaryKeyword = "ICU در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]{ "پرستار ICU در منزل", "هزینه ICU در منزل", "ونتیلاتور در منزل", "تراکئوستومی در منزل", "مراقبت از بیمار بستری در خانه" }, jsonOptions),
                    CanonicalUrl = "https://salmandyar.com/services/icu-home-care",
                    PrimaryCtaText = "درخواست پرستار ICU ۲۴ ساعته",
                    PrimaryCtaLink = "/portal/home-care/request",
                    StartingPrice = 5500000,
                    PriceRangeText = "از ۵.۵ میلیون تومان برای هر شبانه‌روی ۲۴ ساعته",
                    ShowInHomePage = true,
                    IsFeatured = true,
                    DisplayOrder = 3,
                    ViewCount = 4521
                });
            }

            if (profiles.Count > 0)
            {
                context.ServiceSeoProfiles.AddRange(profiles);
                await context.SaveChangesAsync();
            }
        }

        // 11. برای هر خدمتی که لندینگ ندارد، یک لندینگ سئو قابل ویرایش بساز
        var definitionsWithoutLanding = await context.ServiceDefinitions
            .Where(s => !context.ServiceSeoProfiles.Any(p => p.ServiceDefinitionId == s.Id))
            .OrderBy(s => s.Id)
            .ToListAsync();

        if (definitionsWithoutLanding.Count > 0)
        {
            var nextOrder = 1;
            if (await context.ServiceSeoProfiles.AnyAsync())
            {
                nextOrder = (await context.ServiceSeoProfiles.MaxAsync(p => p.DisplayOrder)) + 1;
            }

            foreach (var definition in definitionsWithoutLanding)
            {
                context.ServiceSeoProfiles.Add(BuildServiceLandingSeed(definition, nextOrder, jsonOptions));
                nextOrder++;
            }

            await context.SaveChangesAsync();
        }

        // 12. انتشار مقاله‌ی «همکاری با ما» به صورت ایدمپوتنت (برای دیتابیس‌های موجود هم اجرا می‌شود)
        await SeedCooperationArticleAsync(context, jsonOptions, contentManager);

        // 13. منوی پیش‌فرض سایت (منوی اصلی هدر) به صورت ایدمپوتنت
        await SeedDefaultNavigationMenuAsync(context);

        // 14. تکمیل محتوای غنی سئو-محور و مناطق تهران و کرج به‌عنوان الگوی نمونهٔ سایر شهرها (ایدِمپوتنت).
        // متن‌ها فقط در نخستین اجرا (وقتی HeroTitle خالی است) نوشته می‌شوند تا ویرایش ادمین بازنویسی نشود؛
        // مناطق و خدمات هر بار به‌صورت ایدِمپوتنت تکمیل می‌شوند.
        await SeedShowcaseCitiesAsync(context);
    }

    /// <summary>
    /// درج منوی پیش‌فرض سایت (منوی اصلی هدر) به‌صورت ایدمپوتنت.
    /// ساختار این منو دقیقاً بر اساس منوی ثابت فعلی سایت ساخته می‌شود و آیتم‌های زیرمنو به
    /// محتوای واقعی CMS (لندینگ خدمات، دسته‌بندی مقالات، ابزارهای سلامت و شهرها) متصل می‌شوند
    /// تا با تغییر عنوان یا نامک محتوا، منو خودکار به‌روز بماند.
    /// </summary>
    private static async Task SeedDefaultNavigationMenuAsync(ApplicationDbContext context)
    {
        const string menuKey = "main-header";

        var menu = await context.WebMenus.FirstOrDefaultAsync(m => m.Key == menuKey);
        if (menu == null)
        {
            menu = new WebMenu
            {
                Title = "منوی اصلی سایت",
                Key = menuKey,
                Description = "منوی پیش‌فرض هدر سالمندیار: خدمات، مجله سلامت، ابزارهای سلامت، بازی‌ها، شهرها، همکاری با ما و درباره ما.",
                Location = MenuLocation.Header,
                IsActive = true,
                ShowOnMobile = true,
                ShowOnTablet = true,
                ShowOnDesktop = true,
                DisplayOrder = 0,
                CreatedAt = DateTime.UtcNow
            };
            context.WebMenus.Add(menu);
            await context.SaveChangesAsync();
        }

        // اگر منو از قبل آیتم دارد، ساختار ادمین دست‌نخورده می‌ماند؛ فقط لینک‌های ثابت
        // جاافتادهٔ سطح اول (یار بازار، آگهی‌ها) در صورت نبود تکمیل می‌شوند تا هیچ قابلیتی حذف نشود.
        if (await context.WebMenuItems.AnyAsync(i => i.MenuId == menu.Id))
        {
            await EnsureStaticHeaderRootsAsync(context, menu.Id);
            return;
        }

        var now = DateTime.UtcNow;

        // ---------- ۱) خدمات + لندینگ‌های خدمات ----------
        // لندینگ‌های جایگزین/غیرواقعی (مثل service-landing-8) در مدیریت محتوا صفحه‌ای ندارند
        // و نباید به‌عنوان آیتم منو ساخته شوند؛ چون به مقصد ناموجود لینک می‌دهند.
        var services = await context.ServiceSeoProfiles.AsNoTracking()
            .Where(s => !s.Slug.StartsWith("service-landing-"))
            .OrderBy(s => s.DisplayOrder).ThenBy(s => s.Id)
            .Take(8)
            .Select(s => new { s.Id, s.Slug, Title = s.ServiceDefinition.Title })
            .ToListAsync();

        // ---------- ۲) مجله سلامت + دسته‌بندی مقالات ----------
        var categories = await context.ContentCategories.AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.DisplayOrder).ThenBy(c => c.Id)
            .Take(10)
            .Select(c => new { c.Id, c.Slug, c.Name })
            .ToListAsync();

        // ---------- ۳) ابزارهای سلامت (کامل؛ دقیقاً ابزارهای فعال فعلی سایت) ----------
        var toolSlugs = new[]
        {
            "bmi-calculator",
            "gcs-calculator",
            "drip-rate-calculator",
            "daily-care-checklist",
            "braden-scale-pressure-ulcer-risk",
            "drug-dosage-calculator"
        };
        var tools = (await context.HealthTools.AsNoTracking()
                .Where(t => t.IsActive && toolSlugs.Contains(t.Slug))
                .Select(t => new { t.Id, t.Slug, t.Name })
                .ToListAsync())
            .OrderBy(t => Array.IndexOf(toolSlugs, t.Slug))
            .ToList();

        // ---------- ۵) شهرهای تحت پوشش ----------
        var citySlugs = new[] { "tehran", "karaj", "isfahan", "shiraz", "mashhad" };
        var cities = (await context.Cities.AsNoTracking()
                .Where(c => c.IsActive && citySlugs.Contains(c.Slug))
                .Select(c => new { c.Id, c.Slug, c.Name })
                .ToListAsync())
            .OrderBy(c => Array.IndexOf(citySlugs, c.Slug))
            .ToList();

        // ---------- ساخت آیتم‌های ریشه (سطح اول) ----------
        var servicesRoot = NewRoot(menu.Id, "خدمات", "/services", "Stethoscope", 0, now);
        var articlesRoot = NewRoot(menu.Id, "مجله سلامت", "/articles", "BookOpen", 1, now);
        var toolsRoot = NewRoot(menu.Id, "ابزارهای سلامت", "/tools", "Wrench", 2, now);
        var gamesRoot = NewRoot(menu.Id, "بازی‌های سالمندیار", "/games/memory", "Dices", 3, now);
        var citiesRoot = NewRoot(menu.Id, "شهرها", "/cities", "MapPin", 4, now);
        var marketplaceRoot = NewRoot(menu.Id, "یار بازار", "/marketplace", "ShoppingBag", 5, now);
        var adsRoot = NewRoot(menu.Id, "آگهی‌ها", "/ads", "Tag", 6, now);
        var cooperationRoot = NewRoot(menu.Id, "همکاری با ما", "/cooperation", "HandHeart", 7, now);
        var aboutRoot = NewRoot(menu.Id, "درباره ما", "/about", "Info", 8, now);

        context.WebMenuItems.AddRange(
            servicesRoot, articlesRoot, toolsRoot, gamesRoot, citiesRoot,
            marketplaceRoot, adsRoot, cooperationRoot, aboutRoot);
        await context.SaveChangesAsync();

        // ---------- ساخت زیرمنوها (سطح دوم) ----------
        var children = new List<WebMenuItem>();
        var order = 0;

        foreach (var s in services)
        {
            children.Add(NewChild(menu.Id, servicesRoot.Id, s.Title, MenuLinkType.ServiceLanding, s.Id, s.Slug, "Stethoscope", order++, now));
        }

        order = 0;
        foreach (var c in categories)
        {
            children.Add(NewChild(menu.Id, articlesRoot.Id, c.Name, MenuLinkType.ArticleCategory, c.Id, c.Slug, "BookOpen", order++, now));
        }

        order = 0;
        foreach (var t in tools)
        {
            children.Add(NewChild(menu.Id, toolsRoot.Id, t.Name, MenuLinkType.HealthTool, t.Id, t.Slug, "Calculator", order++, now));
        }

        // بازی فعلی سایت (تنها بازی فعال)
        children.Add(NewChild(menu.Id, gamesRoot.Id, "بازی تقویت حافظه سالمندان", MenuLinkType.Custom, null, null, "Brain", 0, now, url: "/games/memory"));

        order = 0;
        foreach (var c in cities)
        {
            children.Add(NewChild(menu.Id, citiesRoot.Id, c.Name, MenuLinkType.City, c.Id, c.Slug, "MapPin", order++, now));
        }

        context.WebMenuItems.AddRange(children);
        await context.SaveChangesAsync();
    }

    /// <summary>
    /// لینک‌های ثابت سطح اول که باید در منوی هدر وجود داشته باشند تا با حذف منوی ثابت فرانت‌اند،
    /// هیچ صفحه‌ای از دسترس خارج نشود. ادمین می‌تواند آن‌ها را جابه‌جا یا غیرفعال کند.
    /// </summary>
    private static readonly (string Title, string Url, string Icon, int Order)[] StaticHeaderRoots =
    {
        ("یار بازار", "/marketplace", "ShoppingBag", 5),
        ("آگهی‌ها", "/ads", "Tag", 6),
    };

    /// <summary>
    /// تکمیل ایدمپوتنت لینک‌های ثابت سطح اول در منوی هدر موجود، بدون دست‌زدن به سایر آیتم‌ها.
    /// فقط لینک‌هایی که کاملاً وجود ندارند افزوده می‌شوند؛ اگر ادمین آن‌ها را حذف/غیرفعال کرده باشد، دوباره ساخته نمی‌شوند.
    /// </summary>
    private static async Task EnsureStaticHeaderRootsAsync(ApplicationDbContext context, int menuId)
    {
        var existingUrls = await context.WebMenuItems.AsNoTracking()
            .Where(i => i.MenuId == menuId && i.ParentId == null)
            .Select(i => i.LinkUrl)
            .ToListAsync();
        var urls = new HashSet<string>(existingUrls.Where(u => !string.IsNullOrEmpty(u)).Select(u => u!));

        var now = DateTime.UtcNow;
        var added = false;
        foreach (var (title, url, icon, order) in StaticHeaderRoots)
        {
            if (urls.Contains(url)) continue;
            context.WebMenuItems.Add(NewRoot(menuId, title, url, icon, order, now));
            added = true;
        }

        if (added) await context.SaveChangesAsync();
    }

    private static WebMenuItem NewRoot(int menuId, string title, string url, string icon, int order, DateTime now) => new()
    {
        MenuId = menuId,
        Title = title,
        LinkType = MenuLinkType.Custom,
        LinkUrl = url,
        IconName = icon,
        DisplayOrder = order,
        IsActive = true,
        ShowOnMobile = true,
        ShowOnTablet = true,
        ShowOnDesktop = true,
        CreatedAt = now
    };

    private static WebMenuItem NewChild(
        int menuId, int parentId, string? title, MenuLinkType type, int? targetId, string? slug,
        string? icon, int order, DateTime now, string? url = null) => new()
    {
        MenuId = menuId,
        ParentId = parentId,
        Title = title,
        LinkType = type,
        LinkUrl = url,
        TargetId = targetId,
        TargetSlug = slug,
        IconName = icon,
        DisplayOrder = order,
        IsActive = true,
        ShowOnMobile = true,
        ShowOnTablet = true,
        ShowOnDesktop = true,
        CreatedAt = now
    };

    private static async Task SeedCooperationArticleAsync(
        ApplicationDbContext context,
        JsonSerializerOptions jsonOptions,
        Author? contentManager)
    {
        const string articleSlug = "salmandyar-career-opportunity";
        const string categorySlug = "careers";

        // اگر مقاله قبلاً منتشر شده باشد، دوباره ایجاد نمی‌شود
        if (await context.Articles.AnyAsync(a => a.Slug == articleSlug))
        {
            return;
        }

        var category = await context.ContentCategories.FirstOrDefaultAsync(c => c.Slug == categorySlug);
        if (category is null)
        {
            category = new ContentCategory
            {
                Name = "همکاری و استخدام",
                Slug = categorySlug,
                Description = "فرصت‌های همکاری، استخدام و کسب درآمد در سالمندیار برای پرستاران، کمک‌پرستاران، فیزیوتراپیست‌ها و مراقبان سالمند.",
                DisplayOrder = 7,
                MetaTitle = "همکاری و استخدام در سالمندیار | فرصت کسب درآمد",
                MetaDescription = "فرصت‌های همکاری و استخدام در سالمندیار برای پرستار، کمک‌پرستار، فیزیوتراپیست و مراقب سالمند؛ با درآمد متناسب با شرایط همکاری.",
                CoverImageUrl = SeoImage("team of iranian caregivers and nurses collaborating in a warm home care company"),
                ShowInMenu = true,
                IsActive = true
            };
            context.ContentCategories.Add(category);
            await context.SaveChangesAsync();
        }

        var author = contentManager ?? await context.Authors.FirstOrDefaultAsync();
        if (author is null)
        {
            return;
        }

        var publishedAt = UtcDate(2026, 10, 22);
        var image = SeoImage("kind iranian nurse assisting a smiling elderly man at home warm natural light teal accents realistic photo");

        var article = new Article
        {
            Title = "سالمندیار؛ فرصتی برای خدمت به سالمندان و کسب درآمد",
            Slug = articleSlug,
            Content = """
<p>سالمندی و مراقبت از عزیزان، یکی از بزرگ‌ترین دغدغه‌های خانواده‌های ایرانی است. هر روز تعداد خانواده‌هایی که به دنبال یک مراقب آموزش‌دیده، پرستار باتجربه یا همراهی قابل اعتماد برای پدر و مادر خود هستند بیشتر می‌شود. در سوی دیگر، بسیاری از پرستاران، کمک‌پرستاران، فیزیوتراپیست‌ها و مراقبان حرفه‌ای به دنبال فرصتی هستند تا مهارت خود را در فضایی محترمانه و منصفانه به خدمت بگیرند و از آن درآمد پایدار به دست آورند. سالمندیار دقیقاً در همین نقطه شکل گرفته است؛ پلی میان خانواده‌هایی که به مراقبت نیاز دارند و افرادی که این مراقبت را حرفه‌ای و دلسوزانه انجام می‌دهند.</p>

<h2 style="color:#0f766e">سالمندیار چه فرصتی برای شما ایجاد می‌کند؟</h2>
<p>سالمندیار یک پلتفرم جامع مراقبت در منزل است که خدماتی مانند پرستاری تخصصی، مراقبت روزمره از سالمند، فیزیوتراپی و پایش ۲۴ ساعته بیمار را به خانواده‌ها ارائه می‌دهد. برای تحقق این خدمات، سالمندیار به تیمی از افراد متخصص و مسئولیت‌پذیر نیاز دارد. اگر شما در حوزه مراقبت و سلامت مهارت دارید، می‌توانید بخشی از این تیم باشید و به‌صورت مستقیم در بهبود کیفیت زندگی سالمندان و بیماران نقش ایفا کنید.</p>
<p>مزیت اصلی همکاری با سالمندیار این است که شما با یک ساختار حرفه‌ای کار می‌کنید؛ درخواست‌ها سازمان‌دهی‌شده به شما تخصیص داده می‌شود، پشتیبانی تیم همراه شماست و فرآیند ارزیابی، قرارداد و پرداخت شفاف است. بنابراین به‌جای آنکه وقت خود را صرف پیدا کردن بیمار و مذاکره‌های بی‌نتیجه کنید، روی کاری تمرکز می‌کنید که در آن تخصص دارید.</p>

<h2 style="color:#0d9488">چرا همکاری با سالمندیار جذاب است؟</h2>
<ul>
<li><strong>کسب درآمد متناسب با شرایط شما:</strong> میزان درآمد بر اساس مهارت، نوع خدمت، تعداد شیفت و سابقه کاری تعیین می‌شود؛ نه بر اساس یک عدد ثابت.</li>
<li><strong>انعطاف در انتخاب شیفت:</strong> امکان انتخاب شیفت‌های روزانه، شبانه، شبانه‌روزی یا جبرانی به شما اجازه می‌دهد همکاری را با زندگی شخصی خود هماهنگ کنید.</li>
<li><strong>آموزش و رشد حرفه‌ای:</strong> دسترسی به آکادمی آموزشی سالمندیار و دوره‌های تخصصی به شما کمک می‌کند مهارت‌های خود را ارتقا دهید و سطح درآمدی خود را بالا ببرید.</li>
<li><strong>پشتیبانی و همراهی تیم:</strong> سوپروایزرها و کارشناسان سالمندیار در تمام مراحل همکاری پاسخگوی سؤالات شما هستند و در شرایط دشوار تنها نمی‌مانید.</li>
<li><strong>قرارداد و پرداخت شفاف:</strong> تکلیف همکاری، سابقه و حقوق شما مستند و شفاف است تا با اطمینان خاطر فعالیت کنید.</li>
<li><strong>رضایت حرفه‌ای و معنوی:</strong> خدمت به سالمندان و خانواده‌های آنان، احساس ارزشمندی و رضایتی به همراه دارد که کمتر شغلی آن را ارائه می‌دهد.</li>
</ul>

<h2 style="color:#0f766e">چه کسانی می‌توانند در سالمندیار همکاری کنند؟</h2>
<h3>پرستار</h3>
<p>اگر پرستار دارای مدرک و پروانه کار هستید، می‌توانید در خدمات تخصصی مانند تزریقات، سرم‌تراپی، پانسمان زخم، مراقبت از بیماران ICU و ونتیلاتور، ساکشن و مراقبت‌های پس از جراحی در منزل فعالیت کنید. این خدمات نیازمند دقت، دانش تخصصی و مسئولیت‌پذیری بالاست و در سالمندیار از پرستاران باتجربه برای آن استفاده می‌شود.</p>
<h3>کمک‌پرستار</h3>
<p>کمک‌پرستاران در همراهی بیمار و سالمند، کمک به فعالیت‌های روزمره، کنترل علائم حیاتی و مراقبت پایه نقش کلیدی دارند. این نقش برای افرادی مناسب است که تجربه مراقبت دارند و به دنبال ورود حرفه‌ای به این حوزه هستند.</p>
<h3>سالمندیار (مراقب سالمند)</h3>
<p>مراقبان سالمند وظیفه همراهی روزمره، کمک به تحرک، تغذیه، بهداشت و ایجاد محیطی امن و آرام برای سالمند را بر عهده دارند. صبر، مهربانی و مسئولیت‌پذیری مهم‌ترین ویژگی‌های این نقش است.</p>
<h3>فیزیوتراپیست</h3>
<p>فیزیوتراپیست‌ها با ارائه تمرینات توانبخشی، بازتوانی پس از سکته مغزی و جراحی‌های ارتوپدی و کمک به حفظ تحرک سالمندان، بخش مهمی از خدمات سالمندیار را پوشش می‌دهند.</p>

<h2 style="color:#0d9488">درآمد همکاری در سالمندیار؛ شفاف و منصفانه</h2>
<div style="background:linear-gradient(135deg,#ecfdf5 0%,#f0fdfa 100%);border-right:4px solid #0d9488;border-radius:16px;padding:18px 20px;margin:22px 0">
<p style="margin:0;color:#0f172a">درآمد همکاری در سالمندیار به‌صورت «درآمد تا ۶۰ میلیون تومان، وابسته به شرایط همکاری» است. این مبلغ یک سقف تقریبی است و عواملی مانند تخصص، تعداد و نوع شیفت، شبانه‌روزی بودن خدمت، سابقه کاری و مناطق تحت پوشش بر آن اثر می‌گذارند. این عدد به معنای حقوق قطعی یا تضمین‌شده نیست و پس از بررسی مدارک و شرایط، جزئیات دقیق به شما اعلام می‌شود.</p>
</div>
<p>سالمندیار تلاش می‌کند سهم شما از هر خدمت منصفانه و شفاف باشد. هزینه خدمت پیش از شروع برای خانواده مشخص می‌شود و سهم همکار نیز بر اساس شرایط توافق‌شده پرداخت می‌گردد. همین شفافیت باعث می‌شود هم خانواده با اطمینان تصمیم بگیرد و هم شما بدانید در ازای فعالیت خود چه دریافتی خواهید داشت.</p>

<h2 style="color:#0f766e">مسیر همکاری با سالمندیار در ۴ گام</h2>
<ol>
<li><strong>ثبت‌نام و انتخاب نقش:</strong> در صفحه ثبت‌نام، نقش حرفه‌ای خود را انتخاب و حساب کاربری ایجاد کنید.</li>
<li><strong>تکمیل پروفایل همکاری:</strong> اطلاعات هویتی، مهارت‌ها، سابقه کاری و مدارک خود را در پروفایل استخدامی بارگذاری کنید.</li>
<li><strong>بررسی و تأیید:</strong> کارشناسان سالمندیار مدارک و مهارت‌های شما را بررسی می‌کنند و نتیجه را به شما اعلام می‌دارند.</li>
<li><strong>شروع همکاری و کسب درآمد:</strong> پس از تأیید، خدمات متناسب با تخصص و شرایط شما تخصیص داده می‌شود و همکاری آغاز می‌گردد.</li>
</ol>

<h2 style="color:#0d9488">سالمندیار برای چه افرادی مناسب است؟</h2>
<ul>
<li>پرستاران و کمک‌پرستاران دارای مدرک و تجربه</li>
<li>فیزیوتراپیست‌ها و کارشناسان توانبخشی</li>
<li>مراقبان سالمند با سابقه و علاقه‌مند به کار در منزل</li>
<li>افرادی که به دنبال همکاری نیمه‌وقت یا تمام‌وقت با انعطاف زمانی هستند</li>
<li>کسانی که به خدمت دلسوزانه به سالمندان و خانواده‌هایشان علاقه دارند</li>
</ul>

<h2 style="color:#0f766e">جمع‌بندی؛ خدمتی که برای شما هم ارزشمند است</h2>
<p>همکاری با سالمندیار فرصتی است برای آنکه در کنار کسب درآمد، به سالمندان و خانواده‌هایشان خدمتی انسانی و ارزشمند ارائه دهید. اگر پرستار، کمک‌پرستار، فیزیوتراپیست یا مراقب سالمند هستید، همین امروز ثبت‌نام کنید و پروفایل همکاری خود را تکمیل کنید تا کارشناسان سالمندیار با شما تماس بگیرند. سالمندیار با آموزش، پشتیبانی و شفافیت مالی، مسیر همکاری را برای شما هموار می‌کند.</p>
<p>به خانواده سالمندیار بپیوندید و در مسیر مراقبت از سالمندان، همراه ما باشید.</p>
""",
            ShortAnswer = "سالمندیار فرصت همکاری و کسب درآمد برای پرستار، کمک‌پرستار، فیزیوتراپیست و مراقب سالمند فراهم می‌کند؛ با درآمد تا ۶۰ میلیون تومان، وابسته به شرایط همکاری. برای شروع کافی است در سایت ثبت‌نام کنید و پروفایل استخدامی خود را تکمیل نمایید.",
            Excerpt = "اگر پرستار، کمک‌پرستار، فیزیوتراپیست یا مراقب سالمند هستید، سالمندیار فرصتی واقعی برای خدمت به سالمندان و کسب درآمد فراهم می‌کند. در این مقاله مزایای همکاری، نقش‌های شغلی، مسیر ۴ گامی و شفافیت درآمد را بررسی می‌کنیم.",
            EstimatedReadingTimeMinutes = 7,
            FeaturedImageUrl = image,
            FeaturedImageAlt = "همکاری پرستار و مراقب سالمند در سالمندیار",
            OgImageUrl = image,
            TwitterImageUrl = image,
            MetaTitle = "سالمندیار؛ فرصتی برای خدمت به سالمندان و کسب درآمد",
            MetaDescription = "فرصت همکاری و استخدام در سالمندیار برای پرستار، کمک‌پرستار، فیزیوتراپیست و مراقب سالمند؛ درآمد تا ۶۰ میلیون تومان، وابسته به شرایط همکاری، همراه با آموزش و پشتیبانی.",
            PrimaryKeyword = "همکاری با سالمندیار",
            SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
            {
                "استخدام پرستار در منزل",
                "کسب درآمد پرستاری",
                "شغل مراقب سالمند",
                "همکاری فیزیوتراپیست",
                "فرصت شغلی سالمندیار"
            }, jsonOptions),
            CanonicalUrl = $"https://salmandyar.com/articles/{articleSlug}",
            Status = ArticleStatus.Published,
            Version = 1,
            PublishedAt = publishedAt,
            LastUpdatedAt = publishedAt,
            AuthorId = author.Id,
            CategoryId = category.Id,
            ViewCount = 0,
            IsMedicalContent = false,
            IsFactChecked = true,
            IsFeatured = true,
            AllowComments = true,
            CreatedAt = publishedAt,
            UpdatedAt = publishedAt
        };

        context.Articles.Add(article);
        await context.SaveChangesAsync();
    }

    private static string SeoImage(string prompt)
    {
        // تصاویر پیش‌فرض باید مسیر محلی معتبر باشند؛ آدرس‌های تولید تصویر بیرونی دیگر پاسخ نمی‌دهند.
        var p = prompt.ToLowerInvariant();

        if (p.Contains("injection")) return "/images/content/content-professional-nurse-preparing-injection-home-setting.jpg";
        if (p.Contains("wound dressing")) return "/images/content/content-professional-nurse-wound-care-dressing-change.jpg";
        if (p.Contains("suction")) return "/images/content/content-icu-nurse-home-care-ventilator-patient.jpg";
        if (p.Contains("stethoscope")) return "/images/content/content-professional-doctor-portrait-iranian-man-friendly.jpg";
        if (p.Contains("physiotherapist")) return "/images/content/content-physiotherapist-working-elderly-patient-home-rehabilitation.jpg";
        if (p.Contains("catheter")) return "/images/content/content-nurse-monitoring-elderly-patient-vital-signs.jpg";
        if (p.Contains("bathing")) return "/images/content/content-safe-elderly-home-grab-bars-bathroom.jpg";
        if (p.Contains("team of iranian")) return "/images/content/content-category-elderly-care.jpg";

        return "/images/content/content-professional-elderly-home-care-nurse-helping.jpg";
    }

    private static ServiceBenefit Benefit(string title, string description, string iconName, string colorClass, int order)
        => new()
        {
            Title = title,
            Description = description,
            IconName = iconName,
            ColorClass = colorClass,
            DisplayOrder = order,
        };

    private static ServiceTargetPatient TargetPatient(string title, string description, int order)
        => new()
        {
            Title = title,
            Description = description,
            DisplayOrder = order,
        };

    private static ServiceCoverageArea CoverageArea(string areaName, string? district, bool has24HourService, int order)
        => new()
        {
            AreaName = areaName,
            District = district,
            Has24HourService = has24HourService,
            DisplayOrder = order,
        };

    private static ServiceTestimonial Testimonial(string clientFullName, string clientRole, string content, int rating, string? highlight, int order)
        => new()
        {
            ClientFullName = clientFullName,
            ClientRole = clientRole,
            Content = content,
            Rating = rating,
            Highlight = highlight,
            DisplayOrder = order,
            IsApproved = true,
            IsFeatured = true,
            TestimonialDate = DateTime.UtcNow.AddDays(-30),
        };

    private static ServiceSeoProfile BuildServiceLandingSeed(ServiceDefinition definition, int displayOrder, JsonSerializerOptions jsonOptions)
    {
        var title = definition.Title.Trim();
        var description = string.IsNullOrWhiteSpace(definition.Description) ? null : definition.Description.Trim();

        ServiceSeoProfile profile;

        switch (title)
        {
            case "تزریقات":
                profile = new ServiceSeoProfile
                {
                    Slug = "injection-at-home",
                    MetaTitle = "تزریقات در منزل | تزریق عضلانی و وریدی با پرستار مجرب",
                    MetaDescription = "تزریقات در منزل توسط پرستار دارای مجوز؛ تزریق عضلانی، وریدی و زیرجلدی با رعایت کامل اصول استریل، حضور سریع و قیمت شفاف. همین حالا درخواست دهید.",
                    PrimaryKeyword = "تزریقات در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
                    {
                        "تزریق عضلانی در منزل", "هزینه تزریقات در منزل", "پرستار تزریقات در منزل", "تزریق آمپول در منزل"
                    }, jsonOptions),
                    LongDescription = "خدمات تزریقات در منزل شامل تزریق عضلانی، وریدی و زیرجلدی توسط پرستاران دارای پروانه کار و با رعایت کامل اصول استریل انجام می‌شود. پرستار در ساعت تعیین‌شده در منزل شما حاضر می‌شود، نسخه و دارو را بررسی می‌کند و پس از تزریق وضعیت بیمار را پایش می‌کند.",
                    HeroImageUrl = SeoImage("nurse giving intramuscular injection to elderly patient at home sterile gloves bright clean room"),
                    OgImageUrl = SeoImage("nurse giving intramuscular injection to elderly patient at home sterile gloves bright clean room"),
                    CanonicalUrl = "https://salmandyar.com/services/injection-at-home",
                    PrimaryCtaText = "درخواست تزریقات در منزل",
                    PrimaryCtaLink = "/guest-request",
                    StartingPrice = 90000,
                    PriceRangeText = "از ۹۰ هزار تومان به همراه ویزیت",
                    ShowInHomePage = true,
                    IsFeatured = true,
                    DisplayOrder = displayOrder,
                };
                profile.Benefits.Add(Benefit("پرستار دارای مجوز", "تمامی پرستاران دارای مدرک و پروانه کار معتبر هستند.", "ShieldCheck", "bg-teal-100 text-teal-600", 1));
                profile.Benefits.Add(Benefit("رعایت کامل اصول استریل", "استفاده از وسایل استریل یکبارمصرف و پروتکل کنترل عفونت.", "Syringe", "bg-blue-100 text-blue-600", 2));
                profile.Benefits.Add(Benefit("حضور سریع در محل", "امکان اعزام پرستار در کوتاه‌ترین زمان ممکن.", "Clock", "bg-orange-100 text-orange-600", 3));
                profile.Benefits.Add(Benefit("قیمت شفاف", "اعلام دقیق هزینه پیش از ارائه خدمت و بدون هزینه پنهان.", "ClipboardCheck", "bg-green-100 text-green-600", 4));
                profile.TargetPatients.Add(TargetPatient("بیماران نیازمند تزریق دارو", "تزریق داروهای تجویزشده توسط پزشک در منزل.", 1));
                profile.TargetPatients.Add(TargetPatient("سالمندان با محدودیت حرکتی", "افرادی که امکان مراجعه به درمانگاه را ندارند.", 2));
                profile.TargetPatients.Add(TargetPatient("بیماران پس از ترخیص", "ادامه درمان دارویی پس از ترخیص از بیمارستان.", 3));
                profile.CoverageAreas.Add(CoverageArea("تهران", "تمامی مناطق", true, 1));
                profile.CoverageAreas.Add(CoverageArea("کرج", "مرکز و حومه", true, 2));
                profile.CoverageAreas.Add(CoverageArea("مشهد", null, false, 3));
                profile.Testimonials.Add(Testimonial("خانم احمدی", "فرزند بیمار", "پرستار دقیقاً سر وقت آمد و تزریق را با آرامش کامل انجام داد. برخوردشان بسیار حرفه‌ای بود.", 5, "حضور سر وقت", 1));
                profile.Testimonials.Add(Testimonial("آقای کریمی", "بیمار", "برای تزریق‌های هفتگی مادرم دیگر نیازی به رفتن به درمانگاه نداریم.", 5, "صرفه‌جویی در رفت‌وآمد", 2));
                break;

            case "پانسمان":
                profile = new ServiceSeoProfile
                {
                    Slug = "wound-dressing-at-home",
                    MetaTitle = "پانسمان و درمان زخم در منزل | پرستار متخصص زخم",
                    MetaDescription = "پانسمان تخصصی زخم در منزل شامل زخم بستر، زخم پای دیابتی، زخم جراحی و سوختگی توسط پرستار متخصص زخم با جدیدترین پوشش‌های پزشکی و قیمت شفاف.",
                    PrimaryKeyword = "پانسمان در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
                    {
                        "پانسمان زخم بستر در منزل", "هزینه پانسمان در منزل", "پرستار متخصص زخم", "درمان زخم دیابتی در منزل"
                    }, jsonOptions),
                    LongDescription = "خدمات پانسمان تخصصی زخم در منزل توسط پرستاران متخصص زخم انجام می‌شود و شامل تعویض پانسمان زخم بستر، زخم پای دیابتی، زخم‌های جراحی و سوختگی است. انتخاب پوشش مناسب (هیدروکلوئید، آلژینات، فوم و کلاژن) بر اساس نوع و مرحله زخم صورت می‌گیرد.",
                    HeroImageUrl = SeoImage("specialist nurse changing wound dressing for elderly patient at home sterile medical supplies bright clean room"),
                    OgImageUrl = SeoImage("specialist nurse changing wound dressing for elderly patient at home sterile medical supplies bright clean room"),
                    CanonicalUrl = "https://salmandyar.com/services/wound-dressing-at-home",
                    PrimaryCtaText = "درخواست پانسمان تخصصی",
                    PrimaryCtaLink = "/guest-request",
                    StartingPrice = 550000,
                    PriceRangeText = "از ۵۵۰ هزار تومان در هر مرتبه پانسمان",
                    ShowInHomePage = true,
                    IsFeatured = true,
                    DisplayOrder = displayOrder,
                };
                profile.Benefits.Add(Benefit("پوشش‌های مدرن زخم", "استفاده از جدیدترین پوشش‌های پزشکی متناسب با نوع زخم.", "ShieldCheck", "bg-teal-100 text-teal-600", 1));
                profile.Benefits.Add(Benefit("پرستار متخصص زخم", "ارزیابی و درمان زخم توسط پرستار با تجربه تخصصی.", "Stethoscope", "bg-blue-100 text-blue-600", 2));
                profile.Benefits.Add(Benefit("پایش روند بهبود", "بررسی مستمر روند ترمیم و بهبودی زخم.", "Activity", "bg-green-100 text-green-600", 3));
                profile.Benefits.Add(Benefit("کاهش درد و خطر عفونت", "اجرای پروتکل‌های کنترل عفونت و مدیریت درد.", "HeartPulse", "bg-orange-100 text-orange-600", 4));
                profile.TargetPatients.Add(TargetPatient("زخم بستر و زخم فشاری", "بیماران بستری در منزل با زخم فشاری.", 1));
                profile.TargetPatients.Add(TargetPatient("زخم پای دیابتی", "بیماران دیابتی دارای زخم پا و نیازمند پانسمان تخصصی.", 2));
                profile.TargetPatients.Add(TargetPatient("زخم جراحی و سوختگی", "بیماران پس از جراحی و سوختگی نیازمند پانسمان.", 3));
                profile.CoverageAreas.Add(CoverageArea("تهران", "تمامی مناطق", true, 1));
                profile.CoverageAreas.Add(CoverageArea("کرج", "مرکز و حومه", true, 2));
                profile.CoverageAreas.Add(CoverageArea("اصفهان", null, false, 3));
                profile.Testimonials.Add(Testimonial("خانم رضایی", "دختر بیمار", "زخم بستر مادرم پس از چند جلسه پانسمان توسط پرستار سالمندیار به‌طور چشمگیری بهتر شد.", 5, "بهبود چشمگیر زخم", 1));
                profile.Testimonials.Add(Testimonial("آقای نوری", "بیمار", "برای پانسمان پای دیابتی‌ام دیگر لازم نیست هر هفته به درمانگاه بروم.", 5, "راحتی بیمار", 2));
                break;

            case "ساکشن":
                profile = new ServiceSeoProfile
                {
                    Slug = "suction-at-home",
                    MetaTitle = "ساکشن ترشحات در منزل | پرستار مجرب و تجهیزات استریل",
                    MetaDescription = "ساکشن ترشحات تنفسی در منزل برای بیماران تراکئوستومی و بستری، توسط پرستار مجرب با تجهیزات استریل، پروتکل کنترل عفونت و پشتیبانی ۲۴ ساعته.",
                    PrimaryKeyword = "ساکشن در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
                    {
                        "ساکشن ترشحات در منزل", "هزینه ساکشن در منزل", "پرستار ساکشن", "ساکشن تراکئوستومی در منزل"
                    }, jsonOptions),
                    LongDescription = "خدمات ساکشن ترشحات تنفسی در منزل برای بیماران دارای لوله تراشه، تراکئوستومی و بیماران بستری انجام می‌شود. پرستار با تجهیزات استریل و رعایت پروتکل‌های کنترل عفونت، راه هوایی بیمار را باز نگه می‌دارد و وضعیت تنفسی او را پایش می‌کند.",
                    HeroImageUrl = SeoImage("nurse performing airway suctioning for patient at home with sterile equipment professional medical care"),
                    OgImageUrl = SeoImage("nurse performing airway suctioning for patient at home with sterile equipment professional medical care"),
                    CanonicalUrl = "https://salmandyar.com/services/suction-at-home",
                    PrimaryCtaText = "درخواست ساکشن در منزل",
                    PrimaryCtaLink = "/guest-request",
                    StartingPrice = 150000,
                    PriceRangeText = "از ۱۵۰ هزار تومان در هر مرتبه",
                    ShowInHomePage = false,
                    IsFeatured = true,
                    DisplayOrder = displayOrder,
                };
                profile.Benefits.Add(Benefit("تجهیزات استریل", "استفاده از ست ساکشن استریل و یکبارمصرف.", "ShieldCheck", "bg-teal-100 text-teal-600", 1));
                profile.Benefits.Add(Benefit("پرستار آموزش‌دیده تنفسی", "پرستار با تجربه مراقبت از بیماران تنفسی.", "Stethoscope", "bg-blue-100 text-blue-600", 2));
                profile.Benefits.Add(Benefit("پایش مداوم تنفس", "کنترل و پایش وضعیت تنفسی بیمار در هر نوبت.", "Activity", "bg-green-100 text-green-600", 3));
                profile.Benefits.Add(Benefit("پشتیبانی ۲۴ ساعته", "امکان هماهنگی و اعزام پرستار در تمام ساعات.", "Clock", "bg-orange-100 text-orange-600", 4));
                profile.TargetPatients.Add(TargetPatient("بیماران تراکئوستومی", "بیماران دارای تراکئوستومی نیازمند ساکشن منظم.", 1));
                profile.TargetPatients.Add(TargetPatient("بیماران بستری در منزل", "بیماران نیازمند ساکشن ترشحات به‌صورت مکرر.", 2));
                profile.TargetPatients.Add(TargetPatient("بیماران با ترشحات زیاد", "بیمارانی که قادر به تخلیه ترشحات نیستند.", 3));
                profile.CoverageAreas.Add(CoverageArea("تهران", "تمامی مناطق", true, 1));
                profile.CoverageAreas.Add(CoverageArea("کرج", null, true, 2));
                profile.Testimonials.Add(Testimonial("خانم صادقی", "همسر بیمار", "پرستار سالمندیار با صبر و دقت ساکشن را انجام داد و وضعیت تنفسی همسرم بسیار بهتر شد.", 5, "دقت و صبر", 1));
                break;

            case "ویزیت پزشک عمومی":
                profile = new ServiceSeoProfile
                {
                    Slug = "doctor-visit-at-home",
                    MetaTitle = "ویزیت پزشک عمومی در منزل | معاینه، نسخه و پیگیری",
                    MetaDescription = "ویزیت پزشک عمومی در منزل برای سالمندان و بیماران کم‌تحرک؛ معاینه کامل، بررسی علائم حیاتی، تنظیم نسخه و آموزش مراقبت به خانواده در منزل شما.",
                    PrimaryKeyword = "ویزیت پزشک در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
                    {
                        "ویزیت پزشک عمومی در منزل", "هزینه ویزیت پزشک در منزل", "معاینه پزشک در خانه", "پزشک در منزل برای سالمند"
                    }, jsonOptions),
                    LongDescription = "ویزیت پزشک عمومی در منزل برای سالمندان، بیماران کم‌تحرک و افرادی که امکان مراجعه به مطب را ندارند انجام می‌شود. پزشک ضمن معاینه کامل، علائم حیاتی را بررسی می‌کند، در صورت نیاز نسخه تنظیم می‌کند و برنامه مراقبتی و پیگیری درمان را به خانواده آموزش می‌دهد.",
                    HeroImageUrl = SeoImage("general practitioner doctor examining elderly patient at home with stethoscope warm professional medical visit"),
                    OgImageUrl = SeoImage("general practitioner doctor examining elderly patient at home with stethoscope warm professional medical visit"),
                    CanonicalUrl = "https://salmandyar.com/services/doctor-visit-at-home",
                    PrimaryCtaText = "درخواست ویزیت پزشک",
                    PrimaryCtaLink = "/guest-request",
                    StartingPrice = 450000,
                    PriceRangeText = "از ۴۵۰ هزار تومان در هر ویزیت",
                    ShowInHomePage = false,
                    IsFeatured = true,
                    DisplayOrder = displayOrder,
                };
                profile.Benefits.Add(Benefit("پزشک دارای پروانه طبابت", "ویزیت توسط پزشک عمومی دارای پروانه معتبر.", "Stethoscope", "bg-teal-100 text-teal-600", 1));
                profile.Benefits.Add(Benefit("معاینه و بررسی علائم حیاتی", "معاینه کامل و کنترل فشار، نبض و تب.", "Activity", "bg-blue-100 text-blue-600", 2));
                profile.Benefits.Add(Benefit("تنظیم نسخه و دستور دارویی", "در صورت نیاز تنظیم نسخه و توضیح داروها.", "FileText", "bg-green-100 text-green-600", 3));
                profile.Benefits.Add(Benefit("آموزش مراقبت به خانواده", "آموزش نکات مراقبتی و پیگیری درمان.", "HeartHandshake", "bg-orange-100 text-orange-600", 4));
                profile.TargetPatients.Add(TargetPatient("سالمندان کم‌تحرک", "سالمندانی که امکان مراجعه به مطب را ندارند.", 1));
                profile.TargetPatients.Add(TargetPatient("بیماران پس از ترخیص", "بیماران نیازمند پیگیری درمان پس از ترخیص.", 2));
                profile.TargetPatients.Add(TargetPatient("بیماران بیماری‌های مزمن", "بیماران نیازمند ویزیت و پایش دوره‌ای.", 3));
                profile.CoverageAreas.Add(CoverageArea("تهران", "تمامی مناطق", true, 1));
                profile.CoverageAreas.Add(CoverageArea("کرج", "مرکز و حومه", true, 2));
                profile.CoverageAreas.Add(CoverageArea("مشهد", null, false, 3));
                profile.Testimonials.Add(Testimonial("خانم محمدی", "دختر بیمار", "پزشک با حوصله پدرم را معاینه کرد و همه نکات دارویی را برای ما توضیح داد.", 5, "توضیح کامل داروها", 1));
                profile.Testimonials.Add(Testimonial("آقای اسدی", "بیمار", "ویزیت در منزل واقعاً برای من که نمی‌توانم جابه‌جا شوم نجات‌بخش بود.", 5, "آسایش بیمار", 2));
                break;

            case "فیزیوتراپی":
                profile = new ServiceSeoProfile
                {
                    Slug = "physiotherapy-at-home",
                    MetaTitle = "فیزیوتراپی در منزل | توانبخشی و بازتوانی حرکتی",
                    MetaDescription = "فیزیوتراپی در منزل توسط فیزیوتراپیست مجرب؛ برنامه تمرینی اختصاصی برای بازیابی حرکت، کاهش درد و توانبخشی پس از سکته مغزی و جراحی.",
                    PrimaryKeyword = "فیزیوتراپی در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
                    {
                        "فیزیوتراپی در منزل تهران", "هزینه فیزیوتراپی در منزل", "توانبخشی حرکتی در خانه", "فیزیوتراپیست در منزل"
                    }, jsonOptions),
                    LongDescription = "فیزیوتراپی در منزل با برنامه اختصاصی برای هر بیمار انجام می‌شود. فیزیوتراپیست پس از ارزیابی اولیه، تمرینات حرکتی و قدرتی و تکنیک‌های کاهش درد را در منزل اجرا می‌کند؛ مناسب برای توانبخشی پس از سکته مغزی، جراحی ارتوپدی و بیماری‌های عصبی-عضلانی.",
                    HeroImageUrl = SeoImage("physiotherapist helping elderly patient with rehabilitation exercises at home professional therapy session"),
                    OgImageUrl = SeoImage("physiotherapist helping elderly patient with rehabilitation exercises at home professional therapy session"),
                    CanonicalUrl = "https://salmandyar.com/services/physiotherapy-at-home",
                    PrimaryCtaText = "درخواست فیزیوتراپی در منزل",
                    PrimaryCtaLink = "/guest-request",
                    StartingPrice = 300000,
                    PriceRangeText = "از ۳۰۰ هزار تومان در هر جلسه",
                    ShowInHomePage = true,
                    IsFeatured = true,
                    DisplayOrder = displayOrder,
                };
                profile.Benefits.Add(Benefit("فیزیوتراپیست مجرب", "ارائه خدمت توسط فیزیوتراپیست دارای پروانه.", "Stethoscope", "bg-teal-100 text-teal-600", 1));
                profile.Benefits.Add(Benefit("برنامه تمرینی اختصاصی", "طراحی برنامه تمرینی بر اساس وضعیت هر بیمار.", "Activity", "bg-blue-100 text-blue-600", 2));
                profile.Benefits.Add(Benefit("کاهش درد و بهبود حرکت", "تکنیک‌های تخصصی برای کاهش درد و افزایش دامنه حرکتی.", "HeartPulse", "bg-green-100 text-green-600", 3));
                profile.Benefits.Add(Benefit("پیگیری روند بهبودی", "ثبت و پایش پیشرفت درمان در هر جلسه.", "LineChart", "bg-orange-100 text-orange-600", 4));
                profile.TargetPatients.Add(TargetPatient("بیماران پس از سکته مغزی", "بازتوانی حرکتی بیماران پس از سکته.", 1));
                profile.TargetPatients.Add(TargetPatient("بیماران ارتوپدی پس از جراحی", "توانبخشی پس از جراحی‌های ارتوپدی.", 2));
                profile.TargetPatients.Add(TargetPatient("سالمندان با محدودیت حرکتی", "بهبود تعادل و پیشگیری از زمین‌خوردن.", 3));
                profile.CoverageAreas.Add(CoverageArea("تهران", "تمامی مناطق", false, 1));
                profile.CoverageAreas.Add(CoverageArea("کرج", null, false, 2));
                profile.Testimonials.Add(Testimonial("آقای بهرامی", "بیمار", "پس از سکته، با جلسات فیزیوتراپی در منزل توانستم دوباره راه بروم.", 5, "بازیابی حرکت", 1));
                profile.Testimonials.Add(Testimonial("خانم یوسفی", "دختر بیمار", "فیزیوتراپیست بسیار حرفه‌ای و صبور بود و مادرم پیشرفت خوبی داشت.", 5, "برخورد حرفه‌ای", 2));
                break;

            case "تعویض سوند":
                profile = new ServiceSeoProfile
                {
                    Slug = "catheter-change-at-home",
                    MetaTitle = "تعویض سوند ادراری در منزل | پرستار مجرب و استریل",
                    MetaDescription = "تعویض سوند ادراری در منزل توسط پرستار مجرب با رعایت کامل اصول استریل، آموزش مراقبت از سوند و پایش بیمار و کاهش خطر عفونت.",
                    PrimaryKeyword = "تعویض سوند در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
                    {
                        "تعویض سوند ادراری در منزل", "هزینه تعویض سوند", "پرستار سوند در منزل", "مراقبت از سوند ادراری"
                    }, jsonOptions),
                    LongDescription = "تعویض سوند ادراری در منزل توسط پرستاران مجرب و با رعایت کامل اصول استریل انجام می‌شود. پرستار پس از تعویض، نحوه مراقبت از سوند، علائم هشداردهنده عفونت و نکات پیشگیری را به بیمار و خانواده آموزش می‌دهد.",
                    HeroImageUrl = SeoImage("nurse changing urinary catheter for patient at home with sterile medical kit professional care"),
                    OgImageUrl = SeoImage("nurse changing urinary catheter for patient at home with sterile medical kit professional care"),
                    CanonicalUrl = "https://salmandyar.com/services/catheter-change-at-home",
                    PrimaryCtaText = "درخواست تعویض سوند",
                    PrimaryCtaLink = "/guest-request",
                    StartingPrice = 250000,
                    PriceRangeText = "از ۲۵۰ هزار تومان در هر مرتبه",
                    ShowInHomePage = false,
                    IsFeatured = true,
                    DisplayOrder = displayOrder,
                };
                profile.Benefits.Add(Benefit("رعایت کامل اصول استریل", "استفاده از ست سوند استریل و پروتکل کنترل عفونت.", "ShieldCheck", "bg-teal-100 text-teal-600", 1));
                profile.Benefits.Add(Benefit("پرستار مجرب", "تعویض سوند توسط پرستار با تجربه.", "Stethoscope", "bg-blue-100 text-blue-600", 2));
                profile.Benefits.Add(Benefit("آموزش مراقبت از سوند", "آموزش نکات نگهداری و هشدارهای عفونت.", "FileText", "bg-green-100 text-green-600", 3));
                profile.Benefits.Add(Benefit("کاهش خطر عفونت", "اجرای دقیق پروتکل‌های پیشگیری از عفونت ادراری.", "HeartPulse", "bg-orange-100 text-orange-600", 4));
                profile.TargetPatients.Add(TargetPatient("بیماران نیازمند سوند ادراری", "بیماران دارای سوند نیازمند تعویض دوره‌ای.", 1));
                profile.TargetPatients.Add(TargetPatient("سالمندان بستری در منزل", "سالمندان کم‌تحرک دارای سوند ادراری.", 2));
                profile.TargetPatients.Add(TargetPatient("بیماران پس از جراحی", "بیماران نیازمند سوند در دوره پس از جراحی.", 3));
                profile.CoverageAreas.Add(CoverageArea("تهران", "تمامی مناطق", true, 1));
                profile.CoverageAreas.Add(CoverageArea("کرج", null, false, 2));
                profile.Testimonials.Add(Testimonial("خانم اکبری", "همسر بیمار", "تعویض سوند همسرم در منزل انجام شد و هیچ درد یا مشکلی نداشت.", 5, "بدون درد و استرس", 1));
                break;

            case "حمام بیمار":
                profile = new ServiceSeoProfile
                {
                    Slug = "patient-bathing-at-home",
                    MetaTitle = "حمام و استحمام بیمار در منزل | مراقب آموزش‌دیده",
                    MetaDescription = "کمک در استحمام بیمار و سالمند در منزل توسط مراقب آموزش‌دیده با رعایت اصول بهداشت و ایمنی؛ مناسب بیماران کم‌تحرک و بستری.",
                    PrimaryKeyword = "حمام بیمار در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
                    {
                        "کمک در استحمام سالمند", "حمام کردن بیمار در منزل", "مراقب حمام بیمار", "هزینه حمام بیمار در منزل"
                    }, jsonOptions),
                    LongDescription = "خدمات حمام بیمار در منزل برای سالمندان و بیماران کم‌تحرکی است که به‌تنهایی قادر به استحمام نیستند. مراقب با رعایت اصول بهداشتی و ایمنی و حفظ کرامت بیمار، در استحمام، تعویض لباس و نظافت به او کمک می‌کند.",
                    HeroImageUrl = SeoImage("caregiver assisting elderly patient with bathing in adapted home bathroom safe respectful care"),
                    OgImageUrl = SeoImage("caregiver assisting elderly patient with bathing in adapted home bathroom safe respectful care"),
                    CanonicalUrl = "https://salmandyar.com/services/patient-bathing-at-home",
                    PrimaryCtaText = "درخواست حمام بیمار در منزل",
                    PrimaryCtaLink = "/guest-request",
                    StartingPrice = 200000,
                    PriceRangeText = "از ۲۰۰ هزار تومان در هر مرتبه",
                    ShowInHomePage = false,
                    IsFeatured = false,
                    DisplayOrder = displayOrder,
                };
                profile.Benefits.Add(Benefit("مراقب آموزش‌دیده", "ارائه خدمت توسط مراقب آموزش‌دیده و باتجربه.", "ShieldCheck", "bg-teal-100 text-teal-600", 1));
                profile.Benefits.Add(Benefit("رعایت اصول بهداشت و ایمنی", "پیشگیری از زمین‌خوردن و رعایت کامل بهداشت.", "Sparkles", "bg-blue-100 text-blue-600", 2));
                profile.Benefits.Add(Benefit("حفظ کرامت بیمار", "رفتار محترمانه و حفظ حریم شخصی بیمار.", "HeartHandshake", "bg-green-100 text-green-600", 3));
                profile.Benefits.Add(Benefit("انعطاف در زمان خدمت", "هماهنگی زمان خدمت مطابق نیاز خانواده.", "Clock", "bg-orange-100 text-orange-600", 4));
                profile.TargetPatients.Add(TargetPatient("سالمندان کم‌تحرک", "سالمندانی که به‌تنهایی قادر به استحمام نیستند.", 1));
                profile.TargetPatients.Add(TargetPatient("بیماران بستری در منزل", "بیماران نیازمند کمک در بهداشت شخصی.", 2));
                profile.TargetPatients.Add(TargetPatient("بیماران پس از جراحی", "بیماران دارای محدودیت حرکتی موقت.", 3));
                profile.CoverageAreas.Add(CoverageArea("تهران", "تمامی مناطق", true, 1));
                profile.CoverageAreas.Add(CoverageArea("کرج", null, false, 2));
                profile.Testimonials.Add(Testimonial("خانم حسینی", "دختر بیمار", "مراقب با مهربانی و رعایت کامل حریم مادرم را حمام کرد؛ بسیار راضی بودیم.", 5, "برخورد محترمانه", 1));
                break;

            default:
                var genericTitle = title;
                var genericDescription = description ?? $"خدمات {genericTitle} در منزل";
                profile = new ServiceSeoProfile
                {
                    Slug = $"service-landing-{definition.Id}",
                    MetaTitle = $"{genericTitle} در منزل | خدمات تخصصی سالمندیار",
                    MetaDescription = $"ارائه {genericTitle} در منزل توسط تیم مجرب سالمندیار؛ با قیمت شفاف، پشتیبانی ۲۴ ساعته و امکان درخواست آنلاین.",
                    PrimaryKeyword = $"{genericTitle} در منزل",
                    SecondaryKeywordsJson = JsonSerializer.Serialize(new[]
                    {
                        $"هزینه {genericTitle} در منزل", $"پرستار {genericTitle}", $"خدمات {genericTitle} در منزل"
                    }, jsonOptions),
                    LongDescription = $"{genericDescription} تیم سالمندیار این خدمت را توسط پرستاران دارای مجوز و باتجربه و با رعایت کامل استانداردهای مراقبتی در منزل شما ارائه می‌دهد.",
                    HeroImageUrl = SeoImage("home healthcare nurse providing professional care to elderly patient at home bright clean room"),
                    OgImageUrl = SeoImage("home healthcare nurse providing professional care to elderly patient at home bright clean room"),
                    CanonicalUrl = $"https://salmandyar.com/services/service-landing-{definition.Id}",
                    PrimaryCtaText = $"درخواست {genericTitle} در منزل",
                    PrimaryCtaLink = "/guest-request",
                    ShowInHomePage = false,
                    IsFeatured = false,
                    DisplayOrder = displayOrder,
                };
                profile.Benefits.Add(Benefit("پرستار دارای مجوز", "تمامی پرستاران دارای مدرک و پروانه کار معتبر هستند.", "ShieldCheck", "bg-teal-100 text-teal-600", 1));
                profile.Benefits.Add(Benefit("قیمت شفاف", "اعلام دقیق هزینه پیش از ارائه خدمت و بدون هزینه پنهان.", "ClipboardCheck", "bg-green-100 text-green-600", 2));
                profile.Benefits.Add(Benefit("پشتیبانی ۲۴ ساعته", "پاسخگویی و هماهنگی در تمام ساعات شبانه‌روز.", "Clock", "bg-orange-100 text-orange-600", 3));
                profile.TargetPatients.Add(TargetPatient("سالمندان و بیماران کم‌تحرک", "افرادی که امکان مراجعه به مراکز درمانی را ندارند.", 1));
                profile.TargetPatients.Add(TargetPatient("بیماران پس از ترخیص", "ادامه مراقبت پس از ترخیص از بیمارستان.", 2));
                profile.CoverageAreas.Add(CoverageArea("تهران", "تمامی مناطق", true, 1));
                profile.CoverageAreas.Add(CoverageArea("کرج", null, false, 2));
                profile.Testimonials.Add(Testimonial("خانم موسوی", "فرزند بیمار", "خدمات سالمندیار دقیق و به‌موقع بود و از برخورد پرستار بسیار راضی بودیم.", 5, "برخورد حرفه‌ای", 1));
                break;
        }

        profile.ServiceDefinitionId = definition.Id;
        profile.UpdatedAt = DateTime.UtcNow;

        return profile;
    }

    private static async Task SeedHealthTestForms(ApplicationDbContext context)
    {
        var jsonOptions = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping
        };

        var targetTypes = new List<AssessmentType> { AssessmentType.Patient, AssessmentType.PatientFamily, AssessmentType.Elderly };
        var targetTypesJson = JsonSerializer.Serialize(targetTypes.Select(t => (int)t), jsonOptions);

        var tests = new List<AssessmentForm>();

        var formElderlyHealth = new AssessmentForm
        {
            Code = "elderly-health",
            Title = "تست سلامت کلی سالمند",
            Description = "بررسی کلی و جامع وضعیت حافظه، تحرک، تغذیه، ایمنی و مدیریت دارو برای شناسایی زودهنگام نیاز به مراقبت.",
            Type = AssessmentType.Elderly,
            TargetTypesJson = targetTypesJson,
            Workflow = AssessmentFormWorkflow.HealthTestPublic,
            Version = 1,
            IsActive = true,
            IsDefault = true,
            IntroTitle = "تست سلامت کلی سالمند",
            IntroDescription = "در حدود ۵ دقیقه، وضعیت کلی سلامت سالمند خانواده‌تان را ارزیابی کنید: حافظه، تحرک، دارو، تغذیه و ایمنی منزل. رایگان، بدون ثبت‌نام و نتایج قابل فهم.",
            EstimatedDurationMinutes = 5,
            LayoutJson = JsonSerializer.Serialize(new
            {
                healthTest = new
                {
                    slug = "elderly-health",
                    metaTitle = "تست سلامت کلی سالمند آنلاین رایگان | سالمندیار",
                    metaDescription = "در حدود ۵ دقیقه، وضعیت کلی سلامت سالمند خانواده‌تان را ارزیابی کنید: حافظه، تحرک، دارو، تغذیه و ایمنی منزل. رایگان، بدون ثبت‌نام و نتایج قابل فهم.",
                    metaKeywords = new[] { "تست سلامت سالمند", "ارزیابی سلامت سالمند", "آزمایش سلامت سالمند", "چک لیست سلامت سالمند", "ارزیابی جامع سالمند" },
                    iconName = "HeartPulse",
                    accentGradientFrom = "from-rose-500",
                    accentGradientTo = "to-orange-500",
                    categories = new[] { "elderly-general" },
                    featured = true,
                    stages = new[]
                    {
                        new { kind = "start", title = "شروع", startQuestionIndex = 0, endQuestionIndexExclusive = 3 },
                        new { kind = "awareness", title = "شناخت", startQuestionIndex = 3, endQuestionIndexExclusive = 7 },
                        new { kind = "evaluation", title = "بررسی", startQuestionIndex = 7, endQuestionIndexExclusive = 12 },
                        new { kind = "result", title = "نتیجه", startQuestionIndex = 12, endQuestionIndexExclusive = 12 }
                    },
                    scoring = new { thresholds = new { low = 49, mid = 74 } },
                    recommendations = new
                    {
                        low = new
                        {
                            level = "low",
                            title = "وضعیت مطلوب؛ ادامه همین سبک زندگی",
                            description = "براساس پاسخ‌ها، وضعیت کلی سالمند خانواده در محدوده مطلوبی قرار دارد. پیشنهاد می‌کنیم این تست را هر ۳ تا ۶ ماه تکرار کنید تا تغییرات کوچک را زودتر متوجه شوید.",
                            primaryCtaLabel = "آشنایی با خدمات پیشگیرانه سالمندیار",
                            primaryCtaHref = "/services"
                        },
                        medium = new
                        {
                            level = "medium",
                            title = "نیازمند توجه و نظارت دوره‌ای",
                            description = "ممکن است مراقبت و نظارت دوره‌ای برای سالمند شما مفید باشد. مراقبتی روزانه یا ویژیت نیم‌روزه می‌تواند به حفظ استقلال و کیفیت زندگی کمک کند.",
                            primaryCtaLabel = "مشاهده خدمات مراقبت در منزل",
                            primaryCtaHref = "/services"
                        },
                        high = new
                        {
                            level = "high",
                            title = "به حمایت و مراقبت بیشتری نیاز دارد",
                            description = "به نظر می‌رسد سالمند شما ممکن است به حمایت بیشتری در زندگی روزمره، مدیریت دارو یا ایمنی منزل نیاز داشته باشد. مشاوره رایگان تیم سالمندیار می‌تواند به انتخاب سطح مناسب کمک کند.",
                            primaryCtaLabel = "درخواست مشاوره رایگان و فوری پرستار",
                            primaryCtaHref = "/portal/home-care/request"
                        }
                    },
                    relatedLinks = new[]
                    {
                        new { label = "خدمات مراقبت در منزل", href = "/services" },
                        new { label = "مقاله مراقبت از سالمند آلزایمر", href = "/articles" }
                    },
                    faqs = new[]
                    {
                        new { id = 1, question = "نتیجه این تست پزشکی محسوب می‌شود؟", answer = "خیر؛ این تست صرفاً ابزاری آموزشی و غربالگری است و هرگز جایگزین معاینه، تشخیص و درمان پزشک یا متخصص نمی‌شود.", displayOrder = 1 },
                        new { id = 2, question = "آیا داده‌های این تست ذخیره می‌شود؟", answer = "پاسخ‌ها فقط روی دستگاه خود شما (در مرورگر) و برای تکمیل تست نگه داشته می‌شوند و به سرور سالمندیار ارسال نمی‌شوند.", displayOrder = 2 }
                    }
                }
            }, jsonOptions),
            Questions = new List<AssessmentQuestion>
            {
                new() { Order = 1, Text = "در یک روز معمولی، سالمند چگونه راه می‌رود؟", Description = "به‌طور متوسط و بدون کمک گرفتن از دیوار یا چیزهای دیگر.", Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "mobility" }, Options = BuildScoredOptions(("راحت و بدون کمک", 5), ("آهسته یا کمی احتیاط می‌کند", 4), ("با عصا یا وسیله کمکی", 3), ("با کمک فرد دیگر", 2), ("تقریباً ناتوان از راه رفتن", 1)) },
                new() { Order = 2, Text = "آیا به یاد آوردن رویدادهای اخیر برایش دشوار است؟", Description = "مثل جایی که وسایل را گذاشته، یا برنامه روز.", Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "memory" }, Options = BuildScoredOptions(("تقریباً هرگز نه", 5), ("گاهی گاهی فراموشی‌های کوچک", 4), ("چند بار در هفته مشکل دارد", 3), ("تقریباً هر روز", 2), ("نمی‌تواند رویدادهای همین روز را بیاد بیاورد", 1)) },
                new() { Order = 3, Text = "داروهای روزانه خود را به‌درستی و در زمان درست مصرف می‌کند؟", Description = "بدون فراموشی یا مقدار اشتباه.", Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "medication" }, Options = BuildScoredOptions(("همیشه بدون نیاز به یادآوری", 5), ("کم کم نیاز به یادآوری دارد", 4), ("لازم است کسی یادآوری کند", 3), ("کسی باید به او کمک کند درست مصرف کند", 2), ("کاملاً به دیگران وابسته است", 1)) },
                new() { Order = 4, Text = "اشتها و میل به خوردن غذا چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "nutrition" }, Options = BuildScoredOptions(("عالی و متعادل", 5), ("اکثراً خوب، گاهی کم اشتها", 4), ("باید تشویق شود غذا بخورد", 3), ("به ندرت و کم کم غذا می‌خورد", 2), ("کمتر از دو وعده کامل در روز", 1)) },
                new() { Order = 5, Text = "برای لباس‌پوشیدن و حمام کردن چه‌قدر مستقل است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "daily_living" }, Options = BuildScoredOptions(("کاملاً مستقل", 5), ("کم کم در موارد خاص کمک نیاز دارد", 4), ("برای حمام یا لباس‌پوشیدن کمک لازم است", 3), ("اکثر مراحل را دیگران انجام می‌دهند", 2), ("کاملاً وابسته", 1)) },
                new() { Order = 6, Text = "در ۶ ماه گذشته تجربه سقوط یا سرخوردن داشته؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "mobility" }, Options = BuildScoredOptions(("اصلاً خیر", 5), ("یک‌بار سر خوردن بدون آسیب", 4), ("یک‌بار سقوط بدون آسیب جدی", 3), ("دو بار یا بیشتر سقوط", 2), ("سقوط منجر به آسیب یا بستری", 1)) },
                new() { Order = 7, Text = "حمام و راهروهای خانه دارای نور کافی و دستگیره ایمنی هستند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "home_safety" }, Options = BuildScoredOptions(("همه موارد مناسب هستند", 5), ("اکثراً مناسب است، جزئیات کم دارد", 4), ("نور کافی ولی دستگیره کم است", 3), ("هم نور کم و هم دستگیره ندارند", 2), ("فرش سر خورده و محیط ناامن", 1)) },
                new() { Order = 8, Text = "در یک هفته معمولی، چقدر احساس خوشحالی، انرژی و اشتیاق دارد؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "mood" }, Options = BuildScoredOptions(("اکثر روزها خوشحال و با انرژی", 5), ("گاهی بی‌حال ولی به سرعت بهتر می‌شود", 4), ("چند روز در هفته بی‌حال و کم‌رو", 3), ("اکثر روزها بی‌انگیزه یا غمگین", 2), ("کمتر در تعامل با دیگران است و بی‌علاقه", 1)) },
                new() { Order = 9, Text = "بینایی و شنوایی برای برقراری ارتباط چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "senses" }, Options = BuildScoredOptions(("عالی یا با عینک/سمعک مناسب", 5), ("اخیراً کمی ضعیف‌تر شده", 4), ("گاهی در گفتگو یا دیدن TV مشکل دارد", 3), ("به سختی می‌شنود یا می‌بیند", 2), ("تقریباً ناتوان از دیدن یا شنیدن", 1)) },
                new() { Order = 10, Text = "یادآوری نام نزدیکان و وقایع مهم گذشته چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "memory" }, Options = BuildScoredOptions(("به خوبی سال‌های قبل را به یاد می‌آورد", 5), ("نام‌ها را کم کم اشتباه می‌گوید", 4), ("با چند سوال به یاد می‌آورد", 3), ("نام بعضی بستگان را فراموش کرده", 2), ("به سختی افراد را می‌شناسد", 1)) },
                new() { Order = 11, Text = "تعداد داروهای روزانه چند عدد است؟", Description = "شامل قرص، کپسول و قطره‌های روتین (بدون مصرف موقت).", Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "medication" }, Options = BuildScoredOptions(("هیچ یا ۱ تا ۲ عدد", 5), ("۳ تا ۴ عدد", 4), ("۵ تا ۶ عدد", 3), ("۷ تا ۹ عدد", 2), ("۱۰ عدد یا بیشتر", 1)) },
                new() { Order = 12, Text = "آیا قادر است مدیریت خانه (خرید، صورت‌حساب‌ها و تلفن) را به‌تنهایی انجام دهد؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "daily_living" }, Options = BuildScoredOptions(("کاملاً بدون مشکل", 5), ("کم کم برای خرید یا محاسبه نیاز به کمک دارد", 4), ("باید کسی همراهی کند", 3), ("اکثر امور را دیگران انجام می‌دهند", 2), ("کاملاً غیرقابل انجام", 1)) }
            }
        };
        tests.Add(formElderlyHealth);

        var formMemory = new AssessmentForm
        {
            Code = "memory",
            Title = "تست حافظه و عملکرد شناختی",
            Description = "بررسی اولیه حافظه کوتاه‌مدت و بلندمدت، جهت‌یابی زمان و مکان، و مهارت‌های شناختی روزمره.",
            Type = AssessmentType.Elderly,
            TargetTypesJson = targetTypesJson,
            Workflow = AssessmentFormWorkflow.HealthTestPublic,
            Version = 1,
            IsActive = true,
            IsDefault = false,
            IntroTitle = "تست حافظه و عملکرد شناختی",
            IntroDescription = "تست غربالگری حافظه سالمند برای بررسی سریع عملکرد شناختی، جهت‌یابی و حافظه کوتاه‌مدت. بدون ثبت‌نام، رایگان و نتایج قابل فهم.",
            EstimatedDurationMinutes = 3,
            LayoutJson = JsonSerializer.Serialize(new
            {
                healthTest = new
                {
                    slug = "memory",
                    metaTitle = "تست حافظه سالمند آنلاین رایگان | ارزیابی شناختی",
                    metaDescription = "تست غربالگری حافظه سالمند برای بررسی سریع عملکرد شناختی، جهت‌یابی و حافظه کوتاه‌مدت. بدون ثبت‌نام، رایگان و نتایج قابل فهم.",
                    metaKeywords = new string[0],
                    iconName = "Brain",
                    accentGradientFrom = "from-violet-500",
                    accentGradientTo = "to-fuchsia-600",
                    categories = new[] { "elderly-cognitive" },
                    featured = false,
                    scoring = new { thresholds = new { low = 49, mid = 74 } },
                    recommendations = new
                    {
                        low = new
                        {
                            level = "low",
                            title = "عملکرد شناختی در محدوده مطلوب",
                            description = "فعالیت‌های ذهنی روزمره مثل مطالعه، بازی فکری و تعامل اجتماعی می‌تواند تداوم این وضعیت را کمک کند.",
                            primaryCtaLabel = "مقالات تندرستی ذهنی سالمندان",
                            primaryCtaHref = "/articles"
                        },
                        medium = new
                        {
                            level = "medium",
                            title = "برای اطمینان بیشتر مشاوره خوب است",
                            description = "بررسی منظم حافظه و حضور در فعالیت‌های فکری، همراه با مشاوره متخصص، می‌تواند در این مرحله مفید باشد.",
                            primaryCtaLabel = "آشنایی با خدمات سالمندیار",
                            primaryCtaHref = "/services"
                        },
                        high = new
                        {
                            level = "high",
                            title = "توصیه می‌شود به‌سرعت با متخصص مشورت شود",
                            description = "برخی پاسخ‌ها نشان می‌دهد بهتر است عملکرد شناختی سالمند بیشتر بررسی شود. در صورت تمایل می‌توانید از مشاوره رایگان تیم سالمندیار استفاده کنید.",
                            primaryCtaLabel = "درخواست مشاوره فوری پرستار",
                            primaryCtaHref = "/portal/home-care/request"
                        }
                    }
                }
            }, jsonOptions),
            Questions = new List<AssessmentQuestion>
            {
                new() { Order = 1, Text = "آیا نام روز و ماه جاری را بدون فکر کردن زیاد می‌گوید؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "memory" }, Options = BuildScoredOptions(("همیشه درست", 4), ("گاهی در روز یا ماه اشتباه می‌کند", 3), ("باید یادآوری شود", 2), ("تقریباً نمی‌تواند", 1)) },
                new() { Order = 2, Text = "چقدر وسایل روزمره‌اش مثل عینک یا کلید را پیدا می‌کند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "memory" }, Options = BuildScoredOptions(("معمولاً می‌داند کجاست", 4), ("گاهی جست‌وجو می‌کند ولی پیدا می‌کند", 3), ("خودش پیدا نمی‌کند", 2), ("چند بار در روز گم می‌کند", 1)) },
                new() { Order = 3, Text = "آیا داستان یا خبر تازه را به‌صورت معنادار نقل می‌کند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "memory" }, Options = BuildScoredOptions(("به خوبی و با جزئیات", 4), ("کم کم تکرار می‌کند", 3), ("جزئیات را فراموش می‌کند", 2), ("تقریباً نمی‌تواند نقل کند", 1)) },
                new() { Order = 4, Text = "چند بار اخیراً در آشپزی یا برق/گاز فراموشی کرده؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "memory" }, Options = BuildScoredOptions(("اصلاً خیر", 4), ("خیلی کم", 3), ("چند بار ماه گذشته", 2), ("چند بار در هفته اخیر", 1)) },
                new() { Order = 5, Text = "افراد آشنا را چقدر می‌شناسد؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "memory" }, Options = BuildScoredOptions(("همه بستگان و همسایه‌ها", 4), ("فقط نزدیکان", 3), ("گاهی در تشخیص اشتباه می‌کند", 2), ("کمی سختی در شناخت دارد", 1)) },
                new() { Order = 6, Text = "در یک گفتگوی طولانی، چقدر تمرکز و دنبال سؤال می‌ماند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "memory" }, Options = BuildScoredOptions(("کاملاً دنبال می‌کند", 4), ("گاهی تمرکزش پخش می‌شود", 3), ("باید سؤال تکرار شود", 2), ("به سختی با گفتگو همراه می‌شود", 1)) }
            }
        };
        tests.Add(formMemory);

        var formFallRisk = new AssessmentForm
        {
            Code = "fall-risk",
            Title = "تست ارزیابی خطر سقوط سالمند",
            Description = "تخمین سریع خطر سقوط بر اساس تعادل، سابقه سقوط، مصرف دارو و محیط خانه.",
            Type = AssessmentType.Elderly,
            TargetTypesJson = targetTypesJson,
            Workflow = AssessmentFormWorkflow.HealthTestPublic,
            Version = 1,
            IsActive = true,
            IsDefault = false,
            IntroTitle = "تست ارزیابی خطر سقوط سالمند",
            IntroDescription = "خطر سقوط سالمند را بر اساس تعادل، سرعت راه رفتن، نیاز به وسیله کمکی و سابقه سقوط تخمین بزنید. بدون ثبت‌نام.",
            EstimatedDurationMinutes = 3,
            LayoutJson = JsonSerializer.Serialize(new
            {
                healthTest = new
                {
                    slug = "fall-risk",
                    metaTitle = "تست خطر سقوط سالمند | غربالگری سریع آنلاین رایگان",
                    metaDescription = "خطر سقوط سالمند را بر اساس تعادل، سرعت راه رفتن، نیاز به وسیله کمکی و سابقه سقوط تخمین بزنید. بدون ثبت‌نام.",
                    metaKeywords = new string[0],
                    iconName = "Footprints",
                    accentGradientFrom = "from-amber-500",
                    accentGradientTo = "to-rose-500",
                    categories = new[] { "elderly-mobility" },
                    featured = false,
                    scoring = new { thresholds = new { low = 49, mid = 74 } },
                    recommendations = new
                    {
                        low = new
                        {
                            level = "low",
                            title = "خطر سقوط در محدوده پایین",
                            description = "ادامه رعایت نکات ایمنی منزل و معاینات دوره‌ای پیشنهاد می‌شود.",
                            primaryCtaLabel = "مقاله ایمنی منزل برای سالمندان",
                            primaryCtaHref = "/articles"
                        },
                        medium = new
                        {
                            level = "medium",
                            title = "نیازمند تدابیر ایمنی و نظارت بیشتر",
                            description = "اصلاح مسیر خانه، دستگیره حمام، نوار لغزنده و همراهی هنگام راه رفتن می‌تواند بسیار کمک کند.",
                            primaryCtaLabel = "مشاهده خدمات مراقبت روزانه",
                            primaryCtaHref = "/services"
                        },
                        high = new
                        {
                            level = "high",
                            title = "خطر سقوط بالا؛ اقدام فوری توصیه می‌شود",
                            description = "به نظر می‌رسد نیازمند تدابیر فوری ایمنی، نوارهای پشتیبان، نورپردازی و حضور همدم در منزل است.",
                            primaryCtaLabel = "درخواست مشاوره فوری و همدم روزانه",
                            primaryCtaHref = "/portal/home-care/request"
                        }
                    }
                }
            }, jsonOptions),
            Questions = new List<AssessmentQuestion>
            {
                new() { Order = 1, Text = "در یک‌تایی و بدون گرفتن، چند ثانیه ایستاده می‌ماند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "mobility" }, Options = BuildScoredOptions(("بیش از ۱۰ ثانیه بدون مشکل", 4), ("حدود ۵ تا ۱۰ ثانیه", 3), ("کمتر از ۵ ثانیه یا احتیاط زیاد", 2), ("بدون کمک نمی‌تواند بایستد", 1)) },
                new() { Order = 2, Text = "سرعت راه رفتن در مسیر صاف چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "mobility" }, Options = BuildScoredOptions(("عادی و با ثبات", 4), ("کمی آهسته‌تر از قبل", 3), ("خیلی آهسته و با تکان", 2), ("به سختی حرکت می‌کند", 1)) },
                new() { Order = 3, Text = "آیا در شش ماه گذشته سقوط داشته؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "mobility" }, Options = BuildScoredOptions(("خیر", 4), ("یک‌بار بدون آسیب", 3), ("دو بار یا بیشتر بدون آسیب", 2), ("حداقل یک‌بار با آسیب/بستری", 1)) },
                new() { Order = 4, Text = "آیا داروهایی که خواب‌آور یا افت فشار خون ایجاد می‌کنند مصرف می‌کند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "medication" }, Options = BuildScoredOptions(("نمی‌داند یا خیر", 4), ("شاید یکی دو مورد", 3), ("بله، چند مورد تحت نظر پزشک", 2), ("بله و گاهی سرگیجه یا خواب‌آلودگی زیاد", 1)) },
                new() { Order = 5, Text = "برای بالا و پایین رفتن از چند پله چه‌قدر مشکل دارد؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "mobility" }, Options = BuildScoredOptions(("کاملاً بدون مشکل", 4), ("کم کم به دستگیره یا عصا نیاز دارد", 3), ("باید فرد دیگر همراه و کمک کند", 2), ("تقریباً غیرممکن است", 1)) },
                new() { Order = 6, Text = "فرش‌ها، سنگفرش و مسیر حرکت در خانه چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "home_safety" }, Options = BuildScoredOptions(("صاف، ثابت و سر خورده ندارند", 4), ("اکثراً خوب، چند قسمت نازک", 3), ("چند فرش سر خورده یا چراغ کم", 2), ("اغلب مسیر ناامن و تاریک", 1)) }
            }
        };
        tests.Add(formFallRisk);

        var formCareNeeds = new AssessmentForm
        {
            Code = "care-needs",
            Title = "تست نیاز به مراقبت و کمک روزانه",
            Description = "ارزیابی استقلال در فعالیت‌های اساسی زندگی روزمره (ADL) و ابزاری (IADL).",
            Type = AssessmentType.PatientFamily,
            TargetTypesJson = targetTypesJson,
            Workflow = AssessmentFormWorkflow.HealthTestPublic,
            Version = 1,
            IsActive = true,
            IsDefault = false,
            IntroTitle = "تست نیاز به مراقبت و کمک روزانه",
            IntroDescription = "به کمک این تست، میزان نیاز سالمند به کمک در فعالیت‌های روزمره (حمام، تغذیه، دارو، خانه) را تخمین بزنید.",
            EstimatedDurationMinutes = 4,
            LayoutJson = JsonSerializer.Serialize(new
            {
                healthTest = new
                {
                    slug = "care-needs",
                    metaTitle = "تست نیاز به مراقبت سالمند | میزان حمایت روزانه چقدر؟",
                    metaDescription = "به کمک این تست، میزان نیاز سالمند به کمک در فعالیت‌های روزمره (حمام، تغذیه، دارو، خانه) را تخمین بزنید.",
                    metaKeywords = new string[0],
                    iconName = "HandHeart",
                    accentGradientFrom = "from-teal-500",
                    accentGradientTo = "to-sky-600",
                    categories = new[] { "elderly-care" },
                    featured = false,
                    scoring = new { thresholds = new { low = 49, mid = 74 } },
                    recommendations = new
                    {
                        low = new
                        {
                            level = "low",
                            title = "استقلال خوب؛ فقط نظارت دوره‌ای کافی است",
                            description = "برای حفظ استقلال، بازدیدهای دوره‌ای همدم یا پرستار می‌تواند خیال خانواده را راحت کند.",
                            primaryCtaLabel = "دیدن بسته‌های ویژیت نیم‌روزه",
                            primaryCtaHref = "/services"
                        },
                        medium = new
                        {
                            level = "medium",
                            title = "مراقبت روزانه یا چند ساعت در روز مفید است",
                            description = "حضور پرستار یا مراقب در شیفت روزانه می‌تواند کیفیت زندگی را بهبود و فشار خانواده را کاهش دهد.",
                            primaryCtaLabel = "مشاهده شیفت‌های روزانه مراقبت در منزل",
                            primaryCtaHref = "/services"
                        },
                        high = new
                        {
                            level = "high",
                            title = "نیاز به حضور مداوم یا شبانه‌روزی",
                            description = "به احتمال زیاد سالمند شما برای فعالیت‌های روزمره به کمک مداوم نیاز دارد. مشاوره رایگان سالمندیار می‌تواند سطح مناسب را انتخاب کند.",
                            primaryCtaLabel = "درخواست مشاوره فوری پرستار ۲۴ ساعته",
                            primaryCtaHref = "/portal/home-care/request"
                        }
                    }
                }
            }, jsonOptions),
            Questions = new List<AssessmentQuestion>
            {
                new() { Order = 1, Text = "حمام کردن و پاکی بدن را چقدر مستقل انجام می‌دهد؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "daily_living" }, Options = BuildScoredOptions(("کاملاً خودش", 4), ("کمک کم برای ورود/خروج از حمام", 3), ("باید بدنش را کسی بشوید", 2), ("کاملاً وابسته", 1)) },
                new() { Order = 2, Text = "لباس‌پوشیدن و بستن دکمه، زیپ و بند کفش چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "daily_living" }, Options = BuildScoredOptions(("کاملاً مستقل", 4), ("کم کم برای دکمه یا بند کفش", 3), ("اکثر لباس را دیگران می‌پوشانند", 2), ("کاملاً وابسته", 1)) },
                new() { Order = 3, Text = "رفتن به دستشویی و پاکی آن چقدر به کمک نیاز دارد؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "daily_living" }, Options = BuildScoredOptions(("کاملاً مستقل", 4), ("تنها برای بلند شدن یا نشستن کمک", 3), ("باید همراه باشد", 2), ("کاملاً وابسته یا با تشت", 1)) },
                new() { Order = 4, Text = "خوردن غذا و نوشیدنی چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "nutrition" }, Options = BuildScoredOptions(("خودش غذا می‌خورد و درست انتخاب می‌کند", 4), ("کم کم برای برش یا ریختن کمک می‌خواهد", 3), ("باید کنارش بنشینند و کمکی کنند", 2), ("تقریباً باید تغذیه شود", 1)) },
                new() { Order = 5, Text = "جابجایی از تخت به صندلی و برعکس چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "daily_living" }, Options = BuildScoredOptions(("کاملاً مستقل", 4), ("کم کم به وسیله یا دست کمک", 3), ("باید کسی کمک کند", 2), ("با کمک هم یا lift مخصوص", 1)) },
                new() { Order = 6, Text = "مدیریت داروهای روزانه چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "medication" }, Options = BuildScoredOptions(("خودش جعبه دارو چیده و مصرف می‌کند", 4), ("کسی یادآوری می‌کند", 3), ("باید کسی درست کند و تحویل بدهد", 2), ("کسی باید کمک کند مصرف کند", 1)) },
                new() { Order = 7, Text = "برای خرید، پرداخت قبض و امور خانه چقدر مستقل است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "daily_living" }, Options = BuildScoredOptions(("همه کارها را خودش", 4), ("خرید سنگین را دیگران انجام می‌دهند", 3), ("باید همراه و کمک مالی کند", 2), ("کل امور را دیگران انجام می‌دهند", 1)) }
            }
        };
        tests.Add(formCareNeeds);

        var formNutrition = new AssessmentForm
        {
            Code = "nutrition",
            Title = "تست وضعیت تغذیه سالمند",
            Description = "ارزیابی سریع کمبود وزن ناخواسته، اشتها، تنوع وعده‌های غذایی و مشکلات بلع.",
            Type = AssessmentType.Elderly,
            TargetTypesJson = targetTypesJson,
            Workflow = AssessmentFormWorkflow.HealthTestPublic,
            Version = 1,
            IsActive = true,
            IsDefault = false,
            IntroTitle = "تست وضعیت تغذیه سالمند",
            IntroDescription = "وضعیت تغذیه سالمند را از نظر اشتها، وزن، تنوع غذا، مشکل جویدن و دریافت مایعات بررسی کنید.",
            EstimatedDurationMinutes = 3,
            LayoutJson = JsonSerializer.Serialize(new
            {
                healthTest = new
                {
                    slug = "nutrition",
                    metaTitle = "تست تغذیه سالمند | ارزیابی سریع انرژی و وزن",
                    metaDescription = "وضعیت تغذیه سالمند را از نظر اشتها، وزن، تنوع غذا، مشکل جویدن و دریافت مایعات بررسی کنید.",
                    metaKeywords = new string[0],
                    iconName = "UtensilsCrossed",
                    accentGradientFrom = "from-lime-500",
                    accentGradientTo = "to-emerald-600",
                    categories = new[] { "elderly-nutrition" },
                    featured = false,
                    scoring = new { thresholds = new { low = 49, mid = 74 } },
                    recommendations = new
                    {
                        low = new
                        {
                            level = "low",
                            title = "وضعیت تغذیه در محدوده مطلوب",
                            description = "ادامه وعده‌های منظم و تنوع‌دار همراه با بررسی دوره‌ای وزن پیشنهاد می‌شود.",
                            primaryCtaLabel = "مقالات تغذیه سالمندان",
                            primaryCtaHref = "/articles"
                        },
                        medium = new
                        {
                            level = "medium",
                            title = "برنامه غذایی و نظارت هفتگی مفید خواهد بود",
                            description = "برنامه غذایی مناسب سن و بیماری‌ها همراه با نظارت پرستار در روزهای مشخص می‌تواند به جذب بهتر کمک کند.",
                            primaryCtaLabel = "مشاهده خدمات پرستاری شامل برنامه تغذیه",
                            primaryCtaHref = "/services"
                        },
                        high = new
                        {
                            level = "high",
                            title = "ممکن است به ارزیابی تخصصی تغذیه نیاز باشد",
                            description = "کاهش وزن ناگهانی یا مشکل در بلع، نیازمند بررسی سریع توسط پزشک یا متخصص تغذیه است. در صورت تمایل همدم مراقبت روزانه می‌تواند به درست کردن غذا و تغذیه کمک کند.",
                            primaryCtaLabel = "درخواست مشاوره رایگان با کارشناس",
                            primaryCtaHref = "/portal/home-care/request"
                        }
                    }
                }
            }, jsonOptions),
            Questions = new List<AssessmentQuestion>
            {
                new() { Order = 1, Text = "در ۳ ماه گذشته، وزنش چگونه تغییر کرده؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "nutrition" }, Options = BuildScoredOptions(("بدون تغییر یا کمی بالا", 4), ("کمتر از ۲ کیلوگرم کاهش", 3), ("حدود ۲ تا ۵ کیلوگرم کاهش", 2), ("بیش از ۵ کیلوگرم کاهش یا بسیار ناگهانی", 1)) },
                new() { Order = 2, Text = "طیف غذاها و تنوع وعده‌ها چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "nutrition" }, Options = BuildScoredOptions(("شامل گوشت/حبوبات، سبزی، میوه، لبنیات و غلات", 4), ("اکثراً تنوع دارد", 3), ("همیشه چند غذا یکسان و کم تنوع", 2), ("تقریباً فقط سوپ یا نرم‌غذا", 1)) },
                new() { Order = 3, Text = "در طول روز چه‌قدر آب و مایع مفید می‌نوشد؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "nutrition" }, Options = BuildScoredOptions(("حداقل ۶ تا ۸ لیوان", 4), ("حدود ۴ تا ۶ لیوان", 3), ("کمتر از ۴ لیوان", 2), ("باید تشویق شود مایع بنوشد", 1)) },
                new() { Order = 4, Text = "جویدن غذا سخت و بلعیدن چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "nutrition" }, Options = BuildScoredOptions(("هیچ مشکلی ندارد", 4), ("فقط برای غذاهای خیلی سخت", 3), ("باید غذا نرم یا رنده شود", 2), ("هنگام بلع گلو می‌گیرد یا سرفه می‌کند", 1)) },
                new() { Order = 5, Text = "علت اصلی کم خوردن اگر وجود دارد چیست؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "nutrition" }, Options = BuildScoredOptions(("اشتها خوب و دلیل خاصی نیست", 4), ("دندان یا گلو گاهی درد می‌کند", 3), ("دل‌درد، تهوع یا یبوست زیاد", 2), ("کم اشتهای مداوم و دل‌بستگی", 1)) },
                new() { Order = 6, Text = "چقدر به تنهایی قادر به آماده کردن وعده غذای کامل است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "nutrition" }, Options = BuildScoredOptions(("کاملاً مستقل", 4), ("کم کم برای خرید یا برش مواد", 3), ("باید آماده تحویل بگیرند یا کسی بپزد", 2), ("کاملاً به دیگران وابسته است", 1)) }
            }
        };
        tests.Add(formNutrition);

        var formHomeSafety = new AssessmentForm
        {
            Code = "home-safety",
            Title = "تست ایمنی منزل برای سالمند",
            Description = "چک لیست ایمنی سراسری منزل برای کاهش خطر سقوط، سوختگی و حوادث دیگر.",
            Type = AssessmentType.PatientFamily,
            TargetTypesJson = targetTypesJson,
            Workflow = AssessmentFormWorkflow.HealthTestPublic,
            Version = 1,
            IsActive = true,
            IsDefault = false,
            IntroTitle = "تست ایمنی منزل برای سالمند",
            IntroDescription = "ایمنی حمام، پله‌ها، نورپردازی، لوازم برقی و مبلمان منزل از نظر سالمند را با این تست بررسی کنید.",
            EstimatedDurationMinutes = 3,
            LayoutJson = JsonSerializer.Serialize(new
            {
                healthTest = new
                {
                    slug = "home-safety",
                    metaTitle = "چک لیست ایمنی منزل سالمند | سالمندیار",
                    metaDescription = "ایمنی حمام، پله‌ها، نورپردازی، لوازم برقی و مبلمان منزل از نظر سالمند را با این تست بررسی کنید.",
                    metaKeywords = new string[0],
                    iconName = "Home",
                    accentGradientFrom = "from-indigo-500",
                    accentGradientTo = "to-blue-600",
                    categories = new[] { "elderly-home" },
                    featured = false,
                    scoring = new { thresholds = new { low = 49, mid = 74 } },
                    recommendations = new
                    {
                        low = new
                        {
                            level = "low",
                            title = "خانه تا حد زیادی ایمن است",
                            description = "بررسی سالانه نرده‌ها، شیرآلات و سنسورها برای حفظ ایمنی پیشنهاد می‌شود.",
                            primaryCtaLabel = "مقاله کامل راه‌اندازی خانه سالمندی",
                            primaryCtaHref = "/articles"
                        },
                        medium = new
                        {
                            level = "medium",
                            title = "اصلاحات ایمنی ساده می‌تواند خطر را کاهش دهد",
                            description = "نصب دستگیره حمام، پاشنه لغزنده، چراغ سنسوری و نردبان پله را در اولویت قرار دهید. همدم روزانه می‌تواند به چک کردن ایمنی روزانه کمک کند.",
                            primaryCtaLabel = "مشاهده خدمات بازدید دوره‌ای و ایمن‌سازی منزل",
                            primaryCtaHref = "/services"
                        },
                        high = new
                        {
                            level = "high",
                            title = "نیاز به ایمن‌سازی فوری و نظارت",
                            description = "برخی موارد خانه خطرساز هستند؛ پیشنهاد می‌شود قبل از هر کاری برای دستگیره، نور، سنسور گاز و آتش و نرده اقدام کنید. در صورت تمایل، حضور مداوم پرستار در منزل می‌تواند خیال خانواده را راحت کند.",
                            primaryCtaLabel = "درخواست مشاوره فوری برای مراقبت در منزل",
                            primaryCtaHref = "/portal/home-care/request"
                        }
                    }
                }
            }, jsonOptions),
            Questions = new List<AssessmentQuestion>
            {
                new() { Order = 1, Text = "مسیر حرکت بین اتاق‌ها عاری از فرش سرخورده، سیم و وسایل است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "home_safety" }, Options = BuildScoredOptions(("کاملاً تمیز و عاری از مانع", 4), ("اکثر مسیرها خوب، یک دو مورد جزئی", 3), ("چند مانع یا فرش سر خورده", 2), ("اغلب مسیر دارای مانع", 1)) },
                new() { Order = 2, Text = "حمام و دستشویی دارای دستگیره و پاشنه لغزنده هستند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "home_safety" }, Options = BuildScoredOptions(("همه موارد موجود است", 4), ("فقط یکی از دو دستگیره یا پاشنه", 3), ("هیچ‌کدام ندارند ولی حمام کمی خطر دارد", 2), ("حمام بسیار لغزنده و بدون دستگیره", 1)) },
                new() { Order = 3, Text = "پله‌ها دارای نردبان، دستگیره و نور مناسب هستند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "home_safety" }, Options = BuildScoredOptions(("همه موارد کامل", 4), ("نور یا دستگیره کمی ضعیف", 3), ("نردبان یا نور کم و چوب نازک", 2), ("بدون دستگیره، نور کم و ناامن", 1)) },
                new() { Order = 4, Text = "لوله گاز، شیرآلات و وسایل گرمایشی دوره‌ای بررسی می‌شوند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "home_safety" }, Options = BuildScoredOptions(("بله، توسط کارشناس هر سال", 4), ("گاهی توسط خود خانواده", 3), ("بیش از دو سال نیست بررسی شده", 2), ("هیچ‌گاه توسط متخصص بررسی نشده", 1)) },
                new() { Order = 5, Text = "آیا دزدگیر، اعلان حریق یا دتکتور گاز نصب است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "home_safety" }, Options = BuildScoredOptions(("حداقل دو مورد نصب و فعال", 4), ("یک مورد نصب و فعال", 3), ("نصب شده ولی فعال یا سالم نیست", 2), ("هیچ‌کدام ندارند", 1)) },
                new() { Order = 6, Text = "کلید، تلفن، آبخوری و دفترچه دارو در دسترس راحت هستند؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "home_safety" }, Options = BuildScoredOptions(("همه در نزدیکی تخت و مبل اصلی در دسترس", 4), ("اکثر موارد در دسترس", 3), ("باید چند قدم راه برود", 2), ("در دسترس راحت نیستند", 1)) },
                new() { Order = 7, Text = "نورپردازی راهرو و اطراف تخت برای شب چگونه است؟", Description = null, Type = QuestionType.MultipleChoice, Weight = 1, Tags = new List<string> { "home_safety" }, Options = BuildScoredOptions(("چراغ خواب یا سنسور حرکتی مناسب", 4), ("چراغ کم نور دارد", 3), ("باید مسیر را لمسی بیابد", 2), ("کاملاً تاریک و ناامن", 1)) }
            }
        };
        tests.Add(formHomeSafety);

        foreach (var test in tests)
        {
            var exists = await context.AssessmentForms
                .AnyAsync(f => f.Code == test.Code);
            if (!exists)
            {
                context.AssessmentForms.Add(test);
            }
        }

        await context.SaveChangesAsync();
    }

    private static List<AssessmentOption> BuildScoredOptions(params (string Label, int Score)[] items) =>
        items.Select((item, index) => new AssessmentOption
        {
            Text = item.Label,
            ScoreValue = item.Score,
            Order = index + 1
        }).ToList();

    private static List<AssessmentOption> BuildOptions(params string[] items) =>
        items.Select((item, index) => new AssessmentOption
        {
            Text = item,
            ScoreValue = index,
            Order = index
        }).ToList();
}

public sealed record SeedAdminUserOptions(
    string? Email,
    string? PhoneNumber,
    string? Password,
    string? FirstName,
    string? LastName);
