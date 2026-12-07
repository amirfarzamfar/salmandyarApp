using Microsoft.AspNetCore.Http;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.MultiTenancy.Services;
using Salmandyar.Infrastructure.Persistence;
using Xunit;

namespace Salmandyar.API.Tests;

/// <summary>
/// تست‌های جداسازی اطلاعات بین سازمان‌ها (Multi-Tenant Isolation).
/// این تست‌ها سرویس‌های واقعی جداسازی (محافظ دسترسی، Audit سازمانی و نمای سراسری) را
/// با دیتابیس SQLite در حافظه اجرا می‌کنند تا رفتار واقعی محدوده سازمان اعتبارسنجی شود.
/// </summary>
public sealed class MultiTenancyIsolationTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ApplicationDbContext _db;

    public MultiTenancyIsolationTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:;Foreign Keys=True");
        _connection.Open();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(_connection)
            .Options;
        _db = new ApplicationDbContext(options);
        _db.Database.EnsureCreated();
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Dispose();
    }

    // ------------------------------------------------------------- ابزار کمکی

    /// <summary>Context سازمانی قابل تغییر برای شبیه‌سازی کاربران مختلف.</summary>
    private sealed class MutableTenantContext : ITenantContext
    {
        public string? UserId { get; set; }
        public int? OrganizationId { get; set; }
        public string? OrganizationSlug { get; set; }
        public string? OrganizationRole { get; set; }
        public bool IsAuthenticated { get; set; }
        public bool IsSuperAdmin { get; set; }
        public bool HasOrganizationContext => OrganizationId.HasValue;
        public IReadOnlyCollection<string> Roles { get; set; } = Array.Empty<string>();
        public bool IsImpersonating { get; set; }
        public string? ImpersonationReason { get; set; }
    }

    private User SeedUser(string id)
    {
        var user = new User
        {
            Id = id,
            UserName = id,
            NormalizedUserName = id.ToUpperInvariant(),
            FirstName = "کاربر",
            LastName = id,
            Email = $"{id}@example.ir",
            IsActive = true,
        };
        _db.Users.Add(user);
        _db.SaveChanges();
        return user;
    }

    private Organization SeedOrganization(string name, string slug)
    {
        var org = new Organization
        {
            Name = name,
            Slug = slug,
            Type = OrganizationType.NursingInstitute,
            Status = OrganizationStatus.Active,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Organizations.Add(org);
        _db.SaveChanges();
        return org;
    }

    private OrganizationRole SeedRole(int organizationId, string name)
    {
        var role = new OrganizationRole
        {
            OrganizationId = organizationId,
            Name = name,
            NormalizedName = name.ToUpperInvariant(),
            IsActive = true,
        };
        _db.OrganizationRoles.Add(role);
        _db.SaveChanges();
        return role;
    }

    private OrganizationMember SeedMember(int organizationId, string userId, OrganizationMemberStatus status,
        int? roleId = null, bool isOwner = false)
    {
        var member = new OrganizationMember
        {
            OrganizationId = organizationId,
            UserId = userId,
            Status = status,
            OrganizationRoleId = roleId,
            IsOwner = isOwner,
            JoinedAt = DateTime.UtcNow,
        };
        _db.OrganizationMembers.Add(member);
        _db.SaveChanges();
        return member;
    }

    private void GrantRolePermission(OrganizationRole role, string permissionKey)
    {
        _db.OrganizationRolePermissions.Add(new OrganizationRolePermission
        {
            OrganizationRoleId = role.Id,
            PermissionKey = permissionKey,
        });
        _db.SaveChanges();
    }

    private void SeedAudit(int? organizationId, string action, string entityName, string? description = null)
    {
        _db.OrganizationAuditLogs.Add(new OrganizationAuditLog
        {
            OrganizationId = organizationId,
            UserId = "actor",
            Action = action,
            EntityName = entityName,
            EntityId = "1",
            Description = description,
            OccurredAt = DateTime.UtcNow,
        });
        _db.SaveChanges();
    }

    private OrganizationAccessGuard Guard(ITenantContext tenant) => new(tenant, _db);

    // ================================================== RequireOrganizationContext

    // سناریو ۱: کاربر بدون Context سازمان نمی‌تواند شناسه سازمان را دریافت کند.
    [Fact]
    public void RequireOrganizationContext_WithoutContext_Throws()
    {
        var tenant = new MutableTenantContext { IsAuthenticated = true };
        Assert.Throws<OrganizationAccessDeniedException>(() => Guard(tenant).RequireOrganizationContext());
    }

    // سناریو ۲: با Context معتبر، شناسه سازمان بازگردانده می‌شود.
    [Fact]
    public void RequireOrganizationContext_WithContext_ReturnsId()
    {
        var tenant = new MutableTenantContext { IsAuthenticated = true, OrganizationId = 42 };
        Assert.Equal(42, Guard(tenant).RequireOrganizationContext());
    }

    // ================================================== EnsureAccessAsync

    // سناریو ۳: کاربر احراز هویت‌نشده رد می‌شود.
    [Fact]
    public async Task EnsureAccess_Unauthenticated_Throws()
    {
        var tenant = new MutableTenantContext { IsAuthenticated = false };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() => Guard(tenant).EnsureAccessAsync(1));
    }

    // سناریو ۴: Super Admin به هر سازمانی دسترسی دارد.
    [Fact]
    public async Task EnsureAccess_SuperAdmin_Allowed()
    {
        var tenant = new MutableTenantContext { IsAuthenticated = true, IsSuperAdmin = true };
        await Guard(tenant).EnsureAccessAsync(999); // بدون عضویت نیز مجاز است
    }

    // سناریو ۵: عضو فعال سازمان به همان سازمان دسترسی دارد.
    [Fact]
    public async Task EnsureAccess_ActiveMember_Allowed()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        SeedUser("user-1");
        SeedMember(org.Id, "user-1", OrganizationMemberStatus.Active);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Guard(tenant).EnsureAccessAsync(org.Id);
    }

    // سناریو ۶: عضویت در سازمان دیگر، اجازه دسترسی به این سازمان را نمی‌دهد.
    [Fact]
    public async Task EnsureAccess_MemberOfDifferentOrganization_Denied()
    {
        var orgA = SeedOrganization("سازمان الف", "org-a");
        var orgB = SeedOrganization("سازمان ب", "org-b");
        SeedUser("user-1");
        SeedMember(orgA.Id, "user-1", OrganizationMemberStatus.Active);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() => Guard(tenant).EnsureAccessAsync(orgB.Id));
    }

    // سناریو ۷: عضویت تعلیق‌شده اجازه دسترسی ندارد.
    [Fact]
    public async Task EnsureAccess_SuspendedMembership_Denied()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        SeedUser("user-1");
        SeedMember(org.Id, "user-1", OrganizationMemberStatus.Suspended);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() => Guard(tenant).EnsureAccessAsync(org.Id));
    }

    // سناریو ۸: عضویت در انتظار پذیرش اجازه دسترسی ندارد.
    [Fact]
    public async Task EnsureAccess_PendingMembership_Denied()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        SeedUser("user-1");
        SeedMember(org.Id, "user-1", OrganizationMemberStatus.Pending);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() => Guard(tenant).EnsureAccessAsync(org.Id));
    }

    // سناریو ۹: کاربر بدون هیچ عضویتی رد می‌شود.
    [Fact]
    public async Task EnsureAccess_NoMembership_Denied()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        SeedUser("user-1");

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() => Guard(tenant).EnsureAccessAsync(org.Id));
    }

    // ================================================== EnsureManageAccessAsync

    // سناریو ۱۰: Super Admin به عملیات مدیریتی هر سازمان دسترسی دارد.
    [Fact]
    public async Task EnsureManageAccess_SuperAdmin_Allowed()
    {
        var tenant = new MutableTenantContext { IsAuthenticated = true, IsSuperAdmin = true };
        await Guard(tenant).EnsureManageAccessAsync(999);
    }

    // سناریو ۱۱: مالک سازمان اجازه مدیریت دارد.
    [Fact]
    public async Task EnsureManageAccess_Owner_Allowed()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        SeedUser("owner-1");
        SeedMember(org.Id, "owner-1", OrganizationMemberStatus.Active, isOwner: true);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "owner-1" };
        await Guard(tenant).EnsureManageAccessAsync(org.Id);
    }

    // سناریو ۱۲: نقش OrganizationAdmin اجازه مدیریت دارد.
    [Fact]
    public async Task EnsureManageAccess_AdminRole_Allowed()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        var role = SeedRole(org.Id, "OrganizationAdmin");
        SeedUser("admin-1");
        SeedMember(org.Id, "admin-1", OrganizationMemberStatus.Active, role.Id);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "admin-1" };
        await Guard(tenant).EnsureManageAccessAsync(org.Id);
    }

    // سناریو ۱۳: نقش OrganizationOwner اجازه مدیریت دارد.
    [Fact]
    public async Task EnsureManageAccess_OwnerRole_Allowed()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        var role = SeedRole(org.Id, "OrganizationOwner");
        SeedUser("owner-2");
        SeedMember(org.Id, "owner-2", OrganizationMemberStatus.Active, role.Id);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "owner-2" };
        await Guard(tenant).EnsureManageAccessAsync(org.Id);
    }

    // سناریو ۱۴: عضو عادی (نقش پرستار) اجازه عملیات مدیریتی ندارد.
    [Fact]
    public async Task EnsureManageAccess_RegularMember_Denied()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        var role = SeedRole(org.Id, "Nurse");
        SeedUser("nurse-1");
        SeedMember(org.Id, "nurse-1", OrganizationMemberStatus.Active, role.Id);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "nurse-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() => Guard(tenant).EnsureManageAccessAsync(org.Id));
    }

    // سناریو ۱۵: غیرعضو اجازه عملیات مدیریتی ندارد.
    [Fact]
    public async Task EnsureManageAccess_NonMember_Denied()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        SeedUser("outsider");

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "outsider" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() => Guard(tenant).EnsureManageAccessAsync(org.Id));
    }

    // ================================================== EnsurePermission

    // سناریو ۱۶: Super Admin همیشه مجاز است.
    [Fact]
    public async Task EnsurePermission_SuperAdmin_AlwaysAllowed()
    {
        var tenant = new MutableTenantContext { IsAuthenticated = true, IsSuperAdmin = true };
        await Guard(tenant).EnsurePermissionAsync(999, "org.patients.view"); // بدون عضویت و مجوز صریح
    }

    // سناریو ۱۷: کاربر دارای مجوز نقش سازمانی، تأیید می‌شود.
    [Fact]
    public async Task EnsurePermission_RolePermission_Allowed()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        var role = SeedRole(org.Id, "Nurse");
        GrantRolePermission(role, "org.patients.view");
        SeedUser("user-1");
        SeedMember(org.Id, "user-1", OrganizationMemberStatus.Active, role.Id);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Guard(tenant).EnsurePermissionAsync(org.Id, "org.patients.view");
    }

    // سناریو ۱۸: کاربر بدون مجوز مشخص، رد می‌شود (پنهان‌کردن دکمه کافی نیست).
    [Fact]
    public async Task EnsurePermission_MissingPermission_Denied()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        var role = SeedRole(org.Id, "Nurse");
        SeedUser("user-1");
        SeedMember(org.Id, "user-1", OrganizationMemberStatus.Active, role.Id);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(
            () => Guard(tenant).EnsurePermissionAsync(org.Id, "org.patients.delete"));
    }

    // ================================================== OrganizationAuditService

    private OrganizationAuditService AuditService(ITenantContext tenant) =>
        new(_db, new HttpContextAccessor(), Guard(tenant), tenant);

    // سناریو ۱۹: غیر Super Admin نمی‌تواند نمای سراسری Audit را ببیند.
    [Fact]
    public async Task Audit_GlobalView_NonSuperAdmin_Denied()
    {
        var org = SeedOrganization("سازمان الف", "org-a");
        SeedUser("user-1");
        SeedMember(org.Id, "user-1", OrganizationMemberStatus.Active);

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() =>
            AuditService(tenant).GetPagedAsync(null, new OrganizationAuditQueryFilter()));
    }

    // سناریو ۲۰: Super Admin می‌تواند نمای سراسری Audit (همه سازمان‌ها) را ببیند.
    [Fact]
    public async Task Audit_GlobalView_SuperAdmin_Allowed()
    {
        var orgA = SeedOrganization("سازمان الف", "org-a");
        var orgB = SeedOrganization("سازمان ب", "org-b");
        SeedAudit(orgA.Id, "Create", "Patient");
        SeedAudit(orgB.Id, "Update", "Patient");

        var tenant = new MutableTenantContext { IsAuthenticated = true, IsSuperAdmin = true };
        var result = await AuditService(tenant).GetPagedAsync(null, new OrganizationAuditQueryFilter());

        Assert.Equal(2, result.TotalCount);
    }

    // سناریو ۲۱: عضو سازمان فقط رویدادهای همان سازمان را می‌بیند (جداسازی داده).
    [Fact]
    public async Task Audit_OrganizationScoped_OnlyOwnOrganization()
    {
        var orgA = SeedOrganization("سازمان الف", "org-a");
        var orgB = SeedOrganization("سازمان ب", "org-b");
        SeedUser("user-1");
        SeedMember(orgA.Id, "user-1", OrganizationMemberStatus.Active);
        SeedAudit(orgA.Id, "Create", "Patient");
        SeedAudit(orgA.Id, "Update", "Nurse");
        SeedAudit(orgB.Id, "Create", "Patient"); // نباید دیده شود

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1", OrganizationId = orgA.Id };
        var result = await AuditService(tenant).GetPagedAsync(orgA.Id, new OrganizationAuditQueryFilter());

        Assert.Equal(2, result.TotalCount);
        Assert.All(result.Items, item => Assert.Equal(orgA.Id, item.OrganizationId));
    }

    // سناریو ۲۲: غیرعضو نمی‌تواند Audit سازمان دیگر را ببیند.
    [Fact]
    public async Task Audit_OtherOrganization_NonMember_Denied()
    {
        var orgA = SeedOrganization("سازمان الف", "org-a");
        var orgB = SeedOrganization("سازمان ب", "org-b");
        SeedUser("user-1");
        SeedMember(orgA.Id, "user-1", OrganizationMemberStatus.Active);
        SeedAudit(orgB.Id, "Create", "Patient");

        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() =>
            AuditService(tenant).GetPagedAsync(orgB.Id, new OrganizationAuditQueryFilter()));
    }

    // ================================================== GlobalDirectoryService

    private GlobalDirectoryService DirectoryService(ITenantContext tenant) => new(_db, tenant);

    // سناریو ۲۳: نمای سراسری بیماران فقط برای Super Admin مجاز است.
    [Fact]
    public async Task GlobalDirectory_Patients_NonSuperAdmin_Denied()
    {
        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() =>
            DirectoryService(tenant).GetPatientsAsync(new GlobalPatientQueryFilter()));
    }

    // سناریو ۲۴: نمای سراسری پرسنل فقط برای Super Admin مجاز است.
    [Fact]
    public async Task GlobalDirectory_Employees_NonSuperAdmin_Denied()
    {
        var tenant = new MutableTenantContext { IsAuthenticated = true, UserId = "user-1" };
        await Assert.ThrowsAsync<OrganizationAccessDeniedException>(() =>
            DirectoryService(tenant).GetEmployeesAsync(new GlobalEmployeeQueryFilter()));
    }

    // سناریو ۲۵: Super Admin به نمای سراسری بیماران و پرسنل دسترسی دارد.
    [Fact]
    public async Task GlobalDirectory_SuperAdmin_Allowed()
    {
        var tenant = new MutableTenantContext { IsAuthenticated = true, IsSuperAdmin = true };
        var patients = await DirectoryService(tenant).GetPatientsAsync(new GlobalPatientQueryFilter());
        var employees = await DirectoryService(tenant).GetEmployeesAsync(new GlobalEmployeeQueryFilter());

        Assert.NotNull(patients);
        Assert.NotNull(employees);
    }
}
