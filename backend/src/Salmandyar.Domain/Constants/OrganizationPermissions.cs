namespace Salmandyar.Domain.Constants;

/// <summary>کلیدهای Claim مربوط به Context چندسازمانی در توکن.</summary>
public static class TenantClaims
{
    /// <summary>شناسه سازمان فعال.</summary>
    public const string OrganizationId = "organization_id";

    /// <summary>نام یکتای سازمان فعال.</summary>
    public const string OrganizationSlug = "organization_slug";

    /// <summary>نام نقش کاربر در سازمان فعال.</summary>
    public const string OrganizationRole = "organization_role";

    /// <summary>آیا دسترسی مدیریتی Super Admin به این سازمان برقرار است؟</summary>
    public const string Impersonation = "org_impersonation";

    /// <summary>دلیل دسترسی مدیریتی ثبت‌شده.</summary>
    public const string ImpersonationReason = "org_impersonation_reason";
}

/// <summary>
/// کاتالوگ مجوزهای سطح سازمان.
/// هر ماژول هشت کنش استاندارد دارد و کلید مجوز به شکل <c>org.{module}.{action}</c> ساخته می‌شود.
/// </summary>
public static class OrganizationPermissions
{
    /// <summary>همان ClaimType پروژه برای مجوزها تا بررسی‌های موجود نیز کار کنند.</summary>
    public const string ClaimType = Permissions.ClaimType;

    public const string Prefix = "org.";

    public static class Actions
    {
        public const string View = "view";
        public const string Create = "create";
        public const string Edit = "edit";
        public const string Delete = "delete";
        public const string Approve = "approve";
        public const string Export = "export";
        public const string Assign = "assign";
        public const string Manage = "manage";
    }

    public static IReadOnlyList<string> AllActions { get; } = new[]
    {
        Actions.View, Actions.Create, Actions.Edit, Actions.Delete,
        Actions.Approve, Actions.Export, Actions.Assign, Actions.Manage
    };

    public static string Build(string moduleKey, string action) => $"{Prefix}{moduleKey}.{action}";

    public static IReadOnlyList<string> ForModule(string moduleKey) =>
        AllActions.Select(action => Build(moduleKey, action)).ToList();

    /// <summary>تمام مجوزهای ممکن روی همه ماژول‌ها.</summary>
    public static IReadOnlyList<string> All { get; } =
        OrganizationModules.AllKeys.SelectMany(ForModule).ToList();

    // ------------ مجوزهای سطح سازمان (فراتر از ماژول‌ها) ------------
    public static class Organization
    {
        public const string View = "org.organization.view";
        public const string Edit = "org.organization.edit";
        public const string ManageMembers = "org.organization.manage_members";
        public const string ManageRoles = "org.organization.manage_roles";
        public const string ManageModules = "org.organization.manage_modules";
        public const string ManageBranding = "org.organization.manage_branding";
        public const string ManageSubscription = "org.organization.manage_subscription";
        public const string ViewFinance = "org.organization.view_finance";
        public const string ViewAudit = "org.organization.view_audit";
        public const string ManageSettings = "org.organization.manage_settings";
    }

    /// <summary>مجوزهای سطح سازمان که مستقل از ماژول‌ها هستند.</summary>
    public static IReadOnlyList<string> OrganizationScoped { get; } = new[]
    {
        Organization.View, Organization.Edit, Organization.ManageMembers, Organization.ManageRoles,
        Organization.ManageModules, Organization.ManageBranding, Organization.ManageSubscription,
        Organization.ViewFinance, Organization.ViewAudit, Organization.ManageSettings
    };

    /// <summary>کل فهرست مجوزهای قابل تخصیص در سطح سازمان.</summary>
    public static IReadOnlyList<string> Assignable { get; } =
        All.Concat(OrganizationScoped).Distinct(StringComparer.OrdinalIgnoreCase).ToList();

    public static bool IsOrganizationPermission(string key) =>
        !string.IsNullOrWhiteSpace(key) && key.StartsWith(Prefix, StringComparison.OrdinalIgnoreCase);

    /// <summary>ساختار نمایشی مجوزها برای استفاده در رابط کاربری.</summary>
    public static IReadOnlyList<PermissionDefinition> Catalog { get; } =
        OrganizationScoped
            .Select(key => new PermissionDefinition(key, "organization", "مدیریت سازمان", Humanize(key), string.Empty))
            .Concat(OrganizationModules.All.SelectMany(module =>
                ForModule(module.Key).Select(action =>
                    new PermissionDefinition(action, module.Key, module.DisplayName, Humanize(action), module.Description))))
            .ToList();

    private static string Humanize(string permissionKey)
    {
        var lastDot = permissionKey.LastIndexOf('.');
        var action = lastDot >= 0 && lastDot < permissionKey.Length - 1
            ? permissionKey[(lastDot + 1)..]
            : permissionKey;

        return action switch
        {
            Actions.View => "مشاهده",
            Actions.Create => "ایجاد",
            Actions.Edit => "ویرایش",
            Actions.Delete => "حذف",
            Actions.Approve => "تأیید",
            Actions.Export => "خروجی",
            Actions.Assign => "تخصیص",
            Actions.Manage => "مدیریت کامل",
            _ => action
        };
    }
}
