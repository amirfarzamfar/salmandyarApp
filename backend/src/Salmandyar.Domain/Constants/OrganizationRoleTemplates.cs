namespace Salmandyar.Domain.Constants;

/// <summary>تعریف یک نقش سیستمی قابل seed برای هر سازمان.</summary>
public sealed record OrganizationRoleTemplate(
    string Name,
    string DisplayName,
    string Description,
    bool IsDefault,
    int SortOrder,
    IReadOnlyList<string> Permissions);

/// <summary>
/// قالب نقش‌های سیستمی سازمانی.
/// هنگام ایجاد هر سازمان، این نقش‌ها به صورت خودکار ساخته می‌شوند و
/// مدیر سازمان می‌تواند نقش‌های سفارشی دیگری نیز اضافه کند.
/// </summary>
public static class OrganizationRoleTemplates
{
    public static class Names
    {
        public const string Owner = "OrganizationOwner";
        public const string Admin = "OrganizationAdmin";
        public const string Supervisor = "Supervisor";
        public const string DepartmentManager = "DepartmentManager";
        public const string Nurse = "Nurse";
        public const string AssistantNurse = "AssistantNurse";
        public const string Caregiver = "Caregiver";
        public const string Physiotherapist = "Physiotherapist";
        public const string Pharmacist = "Pharmacist";
        public const string LaboratoryStaff = "LaboratoryStaff";
        public const string HospitalStaff = "HospitalStaff";
        public const string Patient = "Patient";
        public const string Elderly = "Elderly";
        public const string FamilyMember = "FamilyMember";
    }

    private static readonly string[] CareModules =
    {
        OrganizationModules.Dashboard,
        OrganizationModules.PatientManagement,
        OrganizationModules.ElderlyManagement,
        OrganizationModules.NursingManagement,
        OrganizationModules.MedicalRecords,
        OrganizationModules.Kardex,
        OrganizationModules.MedicationManagement,
        OrganizationModules.VitalSigns,
        OrganizationModules.Laboratory,
        OrganizationModules.CarePlans,
        OrganizationModules.NursingReports,
        OrganizationModules.ShiftManagement,
        OrganizationModules.ServiceRequests,
        OrganizationModules.Assessments,
        OrganizationModules.DocumentManagement,
        OrganizationModules.Notifications,
        OrganizationModules.Analytics
    };

    private static IReadOnlyList<string> Grant(IEnumerable<string> modules, params string[] actions) =>
        modules.SelectMany(m => actions.Select(a => OrganizationPermissions.Build(m, a)))
               .Distinct(StringComparer.OrdinalIgnoreCase)
               .ToList();

    /// <summary>تمام مجوزهای ممکن در سطح سازمان.</summary>
    public static IReadOnlyList<string> AllPermissions => OrganizationPermissions.Assignable;

    public static IReadOnlyList<OrganizationRoleTemplate> All { get; } = new List<OrganizationRoleTemplate>
    {
        new(Names.Owner, "مالک سازمان", "دسترسی کامل به تمام امکانات، اشتراک و تنظیمات سازمان.", false, 10, AllPermissions),

        new(Names.Admin, "مدیر سازمان", "مدیریت کامل عملیات، پرسنل، بیماران و تنظیمات سازمان.", true, 20,
            AllPermissions),

        new(Names.Supervisor, "سوپروایزر", "نظارت بر پرستاران، برنامه‌های مراقبتی و گزارش‌ها.", false, 30,
            Grant(CareModules, OrganizationPermissions.Actions.View, OrganizationPermissions.Actions.Create,
                OrganizationPermissions.Actions.Edit, OrganizationPermissions.Actions.Approve,
                OrganizationPermissions.Actions.Assign, OrganizationPermissions.Actions.Export)
            .Concat(new[]
            {
                OrganizationPermissions.Organization.View,
                OrganizationPermissions.Build(OrganizationModules.EmployeeManagement, OrganizationPermissions.Actions.View),
                OrganizationPermissions.Build(OrganizationModules.EmployeeManagement, OrganizationPermissions.Actions.Assign)
            }).Distinct(StringComparer.OrdinalIgnoreCase).ToList()),

        new(Names.DepartmentManager, "مدیر بخش", "مدیریت کامل یک بخش یا دپارتمان.", false, 40,
            Grant(CareModules, OrganizationPermissions.Actions.View, OrganizationPermissions.Actions.Create,
                OrganizationPermissions.Actions.Edit, OrganizationPermissions.Actions.Delete,
                OrganizationPermissions.Actions.Approve, OrganizationPermissions.Actions.Assign,
                OrganizationPermissions.Actions.Export, OrganizationPermissions.Actions.Manage)
            .Concat(new[]
            {
                OrganizationPermissions.Organization.View,
                OrganizationPermissions.Build(OrganizationModules.EmployeeManagement, OrganizationPermissions.Actions.View)
            }).Distinct(StringComparer.OrdinalIgnoreCase).ToList()),

        new(Names.Nurse, "پرستار", "ثبت و پیگیری مراقبت، دارو، علائم حیاتی و گزارش‌ها.", false, 50,
            Grant(CareModules, OrganizationPermissions.Actions.View, OrganizationPermissions.Actions.Create,
                OrganizationPermissions.Actions.Edit, OrganizationPermissions.Actions.Assign)
            .Concat(new[]
            {
                OrganizationPermissions.Build(OrganizationModules.PatientManagement, OrganizationPermissions.Actions.Export)
            }).Distinct(StringComparer.OrdinalIgnoreCase).ToList()),

        new(Names.AssistantNurse, "کمک‌پرستار", "ثبت علائم حیاتی و اجرای وظایف مراقبتی.", false, 60,
            Grant(new[]
            {
                OrganizationModules.Dashboard, OrganizationModules.PatientManagement, OrganizationModules.ElderlyManagement,
                OrganizationModules.VitalSigns, OrganizationModules.CarePlans, OrganizationModules.ServiceRequests
            }, OrganizationPermissions.Actions.View, OrganizationPermissions.Actions.Create)),

        new(Names.Caregiver, "مراقب / سالمندیار", "اجرای وظایف روزانه مراقبت از سالمند.", false, 70,
            Grant(new[]
            {
                OrganizationModules.Dashboard, OrganizationModules.ElderlyManagement, OrganizationModules.VitalSigns,
                OrganizationModules.CarePlans, OrganizationModules.ServiceRequests
            }, OrganizationPermissions.Actions.View, OrganizationPermissions.Actions.Create)),

        new(Names.Physiotherapist, "فیزیوتراپیست", "ارزیابی، برنامه توان‌بخشی و ثبت پیشرفت.", false, 80,
            Grant(new[]
            {
                OrganizationModules.Dashboard, OrganizationModules.PatientManagement, OrganizationModules.ElderlyManagement,
                OrganizationModules.MedicalRecords, OrganizationModules.CarePlans, OrganizationModules.Assessments,
                OrganizationModules.DocumentManagement
            }, OrganizationPermissions.Actions.View, OrganizationPermissions.Actions.Create, OrganizationPermissions.Actions.Edit)),

        new(Names.Pharmacist, "داروساز", "مدیریت دارو، کاردکس و موجودی دارویی.", false, 90,
            Grant(new[]
            {
                OrganizationModules.Dashboard, OrganizationModules.Kardex, OrganizationModules.MedicationManagement,
                OrganizationModules.MedicalRecords, OrganizationModules.PatientManagement
            }, OrganizationPermissions.Actions.View, OrganizationPermissions.Actions.Create,
                OrganizationPermissions.Actions.Edit, OrganizationPermissions.Actions.Manage)),

        new(Names.LaboratoryStaff, "کارشناس آزمایشگاه", "ثبت و مدیریت آزمایش‌ها و نتایج.", false, 100,
            Grant(new[]
            {
                OrganizationModules.Dashboard, OrganizationModules.Laboratory, OrganizationModules.MedicalRecords,
                OrganizationModules.PatientManagement
            }, OrganizationPermissions.Actions.View, OrganizationPermissions.Actions.Create,
                OrganizationPermissions.Actions.Edit, OrganizationPermissions.Actions.Export)),

        new(Names.HospitalStaff, "کارمند بیمارستان", "دسترسی بالینی به پرونده، علائم حیاتی و گزارش‌ها.", false, 110,
            Grant(new[]
            {
                OrganizationModules.Dashboard, OrganizationModules.PatientManagement, OrganizationModules.MedicalRecords,
                OrganizationModules.VitalSigns, OrganizationModules.Laboratory, OrganizationModules.NursingReports
            }, OrganizationPermissions.Actions.View, OrganizationPermissions.Actions.Create, OrganizationPermissions.Actions.Edit)),

        new(Names.Patient, "بیمار", "دسترسی پورتال بیمار به پرونده و برنامه مراقبتی خود.", false, 200,
            Grant(new[] { OrganizationModules.Dashboard, OrganizationModules.CarePlans, OrganizationModules.VitalSigns },
                OrganizationPermissions.Actions.View)),

        new(Names.Elderly, "سالمند", "دسترسی پورتال سالمند به پرونده و برنامه مراقبتی خود.", false, 210,
            Grant(new[] { OrganizationModules.Dashboard, OrganizationModules.CarePlans, OrganizationModules.VitalSigns },
                OrganizationPermissions.Actions.View)),

        new(Names.FamilyMember, "خانواده بیمار", "مشاهده وضعیت و برنامه مراقبتی بیمار.", false, 220,
            Grant(new[] { OrganizationModules.Dashboard, OrganizationModules.CarePlans, OrganizationModules.VitalSigns },
                OrganizationPermissions.Actions.View))
    };

    public static IReadOnlyDictionary<string, OrganizationRoleTemplate> ByName { get; } =
        All.ToDictionary(x => x.Name, x => x, StringComparer.OrdinalIgnoreCase);

    /// <summary>نقش پیش‌فرض اعضای جدید سازمان.</summary>
    public const string DefaultRoleName = Names.Admin;

    /// <summary>
    /// نگاشت نام نقش سازمانی به نقش هویتی Identity؛ مبنای تعیین مسیر ورود و دسترسی پنل کاربر.
    /// مالک و مدیر سازمان به نقش‌های هویتی اختصاصی نگاشت می‌شوند تا فقط به پنل سازمان خودشان
    /// دسترسی داشته باشند و به پنل اصلی (پلتفرم) سالمندیار راه نیابند.
    /// </summary>
    public static string ToIdentityRoleName(string? organizationRoleName) => organizationRoleName switch
    {
        Names.Owner => Roles.OrganizationOwner,
        Names.Admin => Roles.OrganizationAdmin,
        Names.Supervisor => Roles.Supervisor,
        Names.DepartmentManager => Roles.Manager,
        Names.Nurse => Roles.Nurse,
        Names.AssistantNurse => Roles.AssistantNurse,
        Names.Physiotherapist => Roles.Physiotherapist,
        Names.Caregiver => Roles.ElderlyCareAssistant,
        _ => Roles.Staff
    };

    /// <summary>
    /// اولویت نگاشت نقش‌های هویتی به نقش سازمانی متناظر (از مدیریتی به عملیاتی).
    /// برای هم‌راستاسازی نقش سازمانی عضو با نقش واقعی کاربر استفاده می‌شود.
    /// </summary>
    private static readonly (string IdentityRole, string OrganizationRole)[] IdentityRolePriority =
    {
        (Roles.OrganizationOwner, Names.Owner),
        (Roles.OrganizationAdmin, Names.Admin),
        (Roles.Admin, Names.Admin),
        (Roles.Manager, Names.DepartmentManager),
        (Roles.Supervisor, Names.Supervisor),
        (Roles.Nurse, Names.Nurse),
        (Roles.AssistantNurse, Names.AssistantNurse),
        (Roles.Physiotherapist, Names.Physiotherapist),
        (Roles.ElderlyCareAssistant, Names.Caregiver),
        (Roles.Staff, Names.Caregiver)
    };

    /// <summary>
    /// نگاشت نقش‌های هویتی کاربر به نام نقش سازمانی متناظر (معکوس <see cref="ToIdentityRoleName"/>).
    /// در صورت نبود نگاشت مقدار null برمی‌گرداند تا فراخوان به نقش پیش‌فرض برگردد.
    /// </summary>
    public static string? ToOrganizationRoleName(IReadOnlyCollection<string> identityRoles)
    {
        if (identityRoles.Count == 0)
        {
            return null;
        }

        foreach (var (identityRole, organizationRole) in IdentityRolePriority)
        {
            if (identityRoles.Contains(identityRole, StringComparer.OrdinalIgnoreCase))
            {
                return organizationRole;
            }
        }

        return null;
    }
}
