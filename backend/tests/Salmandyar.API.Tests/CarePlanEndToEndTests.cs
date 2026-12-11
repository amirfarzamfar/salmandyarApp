using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Application.Services.Patients.Dtos;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Infrastructure.Services.CarePlans;
using Xunit;

namespace Salmandyar.API.Tests;

/// <summary>
/// تست انتها-به-انتها سناریوی «برنامه مراقبتی» با سرویس‌های واقعی روی SQLite در حافظه:
/// ایجاد برنامه → ایجاد وظیفه روزانه → انتشار (تولید زمان‌بندی) → خواندن پورتال بیمار →
/// ثبت اجرا توسط بیمار → بازتاب در داشبورد پرستار.
/// </summary>
public sealed class CarePlanEndToEndTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ApplicationDbContext _db;
    private readonly MutableTenantContext _tenant;

    public CarePlanEndToEndTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:;Foreign Keys=True");
        _connection.Open();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(_connection)
            .Options;
        _db = new ApplicationDbContext(options);
        _db.Database.EnsureCreated();

        // دسترسی سراسری (Super Admin) بیمار بذرکاری‌شده را برای همه بازیگران (پرستار و بیمار) مرئی می‌کند؛
        // این یک Context سازمانی مشروع است و با محدودسازی داده مقابله نمی‌کند.
        _tenant = new MutableTenantContext { IsAuthenticated = true, IsSuperAdmin = true };
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Dispose();
    }

    // ------------------------------------------------------------- ابزار کمکی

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

    /// <summary>دوبل حداقلی IPatientService: تنها عضوی که مسیر happy-path ممکن است فراخوانی کند شبیه‌سازی می‌شود.</summary>
    private sealed class StubPatientService : IPatientService
    {
        public Task<bool> IsCaregiverAssignedToPatientNowAsync(string caregiverId, int patientId)
            => Task.FromResult(false);

        public Task<List<PatientListDto>> GetAllPatientsAsync(string? caregiverId = null) => throw new NotImplementedException();
        public Task<PatientDto?> GetPatientByIdAsync(int id, string? caregiverId = null) => throw new NotImplementedException();
        public Task<CurrentShiftNurseContactDto?> GetCurrentShiftNurseContactAsync(int patientId, string? caregiverId = null) => throw new NotImplementedException();
        public Task<PatientDto> CreatePatientAsync(CreatePatientDto dto) => throw new NotImplementedException();
        public Task CreatePatientForUserAsync(string userId, string firstName, string lastName) => throw new NotImplementedException();
        public Task<PatientDto> UpdatePatientAdminInfoAsync(int id, UpdatePatientAdminInfoDto dto) => throw new NotImplementedException();
        public Task RemovePatientFromListAsync(int patientId) => throw new NotImplementedException();
        public Task AddUserToPatientsListAsync(string userId, string firstName, string lastName) => throw new NotImplementedException();
        public Task<List<VitalSignDto>> GetVitalSignsAsync(int patientId) => throw new NotImplementedException();
        public Task<AddVitalSignResultDto> AddVitalSignAsync(string recorderId, CreateVitalSignDto dto) => throw new NotImplementedException();
        public Task<VitalSignAcknowledgementResultDto> AcknowledgeVitalSignAsync(int patientId, int vitalSignId, string userId, AcknowledgeVitalSignDto dto) => throw new NotImplementedException();
        public Task<List<CareServiceDto>> GetCareServicesAsync(int patientId) => throw new NotImplementedException();
        public Task AddCareServiceAsync(string performerId, CreateCareServiceDto dto) => throw new NotImplementedException();
        public Task<int> UpdateCareServiceAsync(int serviceId, UpdateCareServiceDto dto) => throw new NotImplementedException();
        public Task<int> DeleteCareServiceAsync(int serviceId) => throw new NotImplementedException();
        public Task<List<NursingReportDto>> GetNursingReportsAsync(int patientId, string? currentUserId = null, IReadOnlyList<string>? currentUserRoles = null, bool canEditAny = false, bool canDeleteAny = false) => throw new NotImplementedException();
        public Task AddNursingReportAsync(string authorId, CreateNursingReportDto dto) => throw new NotImplementedException();
        public Task<string?> GetCaregiverCurrentShiftForPatientAsync(string caregiverId, int patientId) => throw new NotImplementedException();
        public Task<IReadOnlyList<int>> GetActiveAssignedPatientIdsAsync(string caregiverId)
            => Task.FromResult<IReadOnlyList<int>>(Array.Empty<int>());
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

    private CareRecipient SeedRecipient(string patientUserId, string firstName, string lastName)
    {
        var recipient = new CareRecipient
        {
            UserId = patientUserId,
            FirstName = firstName,
            LastName = lastName,
            DateOfBirth = new DateTime(1950, 1, 1),
        };
        _db.CareRecipients.Add(recipient);
        _db.SaveChanges();
        return recipient;
    }

    private CareActionCategory SeedCategory()
    {
        var category = new CareActionCategory
        {
            Code = "VITALS",
            Title = "علائم حیاتی",
            IsSystem = true,
            IsActive = true,
            SortOrder = 1,
            CreatedAtUtc = DateTime.UtcNow,
        };
        _db.CareActionCategories.Add(category);
        _db.SaveChanges();
        return category;
    }

    // ================================================== سناریوی انتها-به-انتها

    [Fact]
    public async Task FullCarePlanLifecycle_FromCreationToPatientCompletion_IsConsistent()
    {
        var today = DateTime.UtcNow.Date;

        // ---- بذرکاری ----
        var patientUser = SeedUser("patient-1");
        var nurseUser = SeedUser("nurse-1");
        SeedUser("supervisor-1");
        var recipient = SeedRecipient(patientUser.Id, "علی", "محمدی");
        var category = SeedCategory();

        var supervisor = new CarePlanActor("supervisor-1", "سوپروایزر مراقبت", new[] { Roles.Supervisor });
        var patientActor = new CarePlanActor(patientUser.Id, "علی محمدی", new[] { Roles.Patient });

        var patientService = new StubPatientService();
        var taskService = new CareTaskService(_db, patientService, _tenant);
        var carePlanService = new CarePlanService(_db, patientService, _tenant, taskService);
        var portalService = new PortalCarePlanService(_db, patientService, _tenant);
        var dashboardService = new CarePlanDashboardService(_db, patientService, _tenant);

        // ---- گام ۱: ایجاد برنامه مراقبتی توسط بازیگر پرستار/سوپروایزر ----
        var plan = await carePlanService.CreateAsync(new CreateCarePlanDto
        {
            CareRecipientId = recipient.Id,
            Title = "برنامه مراقبتی روزانه",
            Description = "تست انتها-به-انتها",
            StartDate = today,
            EndDate = today.AddDays(30),
            PrimaryCaregiverId = nurseUser.Id,
            SupervisorId = supervisor.UserId,
        }, supervisor);

        Assert.True(plan.Id > 0);
        Assert.Equal(CarePlanStatus.Draft, plan.Status);
        Assert.Equal(recipient.Id, plan.CareRecipientId);
        Assert.Null(plan.PublishedAtUtc);

        // ---- گام ۲: ایجاد وظیفه با تکرار روزانه ----
        var task = await taskService.CreateTaskAsync(new CreateCareTaskDto
        {
            CarePlanId = plan.Id,
            CategoryId = category.Id,
            Title = "اندازه‌گیری فشار خون",
            Instructions = "فشار خون بیمار را اندازه بگیرید",
            AssignedToUserId = nurseUser.Id,
            TaskStartDate = today,
            ScheduledTime = "09:00",
            WindowMinutes = 60,
            RecurrenceType = CareTaskRecurrenceType.Daily,
            RecurrenceInterval = 1,
            OutputType = CareTaskOutputType.None,
            RequiresEvidence = false,
            RequiresSupervisorApproval = false,
            IsVisibleToPatient = true,
        }, supervisor);

        Assert.True(task.Id > 0);
        Assert.Equal(plan.Id, task.CarePlanId);
        Assert.Equal(CareTaskRecurrenceType.Daily, task.RecurrenceType);
        Assert.True(task.IsActive);

        // ---- گام ۳: انتشار برنامه (Draft → Active). این عملیات خودش زمان‌بندی را تولید می‌کند. ----
        var published = await carePlanService.ChangeStatusAsync(
            plan.Id, CarePlanStatus.Active, new CarePlanStatusChangeDto(), supervisor);

        Assert.Equal(CarePlanStatus.Active, published.Status);
        Assert.NotNull(published.PublishedAtUtc);

        // ---- گام ۴: وجود Occurrence برای امروز + idempotency تولید ----
        var todayOccurrences = await taskService.GetOccurrencesAsync(
            new CareTaskOccurrenceQueryDto { PlanId = plan.Id, Date = today }, supervisor);

        Assert.NotEmpty(todayOccurrences);
        Assert.Contains(todayOccurrences, o => o.ScheduledForUtc.Date == today);
        Assert.All(todayOccurrences, o => Assert.Equal(plan.Id, o.CarePlanId));
        Assert.All(todayOccurrences, o => Assert.Equal(CareTaskStatus.Pending, o.Status));

        var countBefore = await _db.CareTaskOccurrences
            .CountAsync(o => o.Task.CarePlanId == plan.Id && o.ScheduledForUtc >= today && o.ScheduledForUtc < today.AddDays(1));
        Assert.True(countBefore >= 1);

        // تولید مجدد نباید رکورد جدید بسازد.
        var regenerated = await taskService.GenerateOccurrencesAsync(plan.Id, today, today.AddDays(1), supervisor);
        Assert.Equal(0, regenerated);

        var countAfter = await _db.CareTaskOccurrences
            .CountAsync(o => o.Task.CarePlanId == plan.Id && o.ScheduledForUtc >= today && o.ScheduledForUtc < today.AddDays(1));
        Assert.Equal(countBefore, countAfter);

        // ---- گام ۵: بیمار برنامه فعال و وظیفه امروز خود را می‌بیند ----
        var active = await portalService.GetActiveAsync(patientActor);
        Assert.NotNull(active);
        Assert.Equal(plan.Id, active!.Id);
        Assert.Equal(CarePlanStatus.Active, active.Status);
        Assert.Contains(active.TodayTasks, t => t.Title == task.Title);

        var daily = await portalService.GetDailyAsync(today, patientActor);
        Assert.NotNull(daily);
        Assert.Equal(1, daily!.TotalTasks);
        Assert.Equal(0, daily.CompletedTasks);
        Assert.Equal(1, daily.RemainingTasks);

        // ---- گام ۶: بیمار مجاز به ثبت اجرا (CompleteOccurrence) است ----
        var occurrenceId = active.TodayTasks.Single(t => t.Title == task.Title).OccurrenceId;
        var completed = await taskService.CompleteOccurrenceAsync(occurrenceId, new CompleteCareTaskOccurrenceDto
        {
            Notes = "فشار خون ۱۲۰/۸۰",
            LateReason = "ثبت در بازه آزمون", // برای حالتی که اجرا خارج از پنجره مجاز باشد
        }, patientActor);

        Assert.Equal(occurrenceId, completed.Id);
        Assert.Equal(CareTaskStatus.Completed, completed.Status);
        Assert.Equal(patientActor.UserId, completed.CompletedByUserId);
        Assert.Equal(CareApprovalStatus.NotRequired, completed.ApprovalStatus);

        // ---- گام ۷: بازتاب در داشبورد پرستار ----
        var summary = await dashboardService.GetSummaryAsync(
            new CarePlanDashboardQueryDto { Date = today, PatientId = recipient.Id }, supervisor);

        Assert.Equal(1, summary.TotalTasks);
        Assert.Equal(1, summary.CompletedTasks);
        Assert.Equal(0, summary.RemainingTasks);
        Assert.Equal(100, summary.ProgressPercent);
        Assert.Contains(summary.Timeline, t => t.OccurrenceId == occurrenceId && t.Status == CareTaskStatus.Completed);
    }
}
