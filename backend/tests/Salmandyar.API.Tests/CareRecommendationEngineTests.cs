using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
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
/// تست‌های موتور هوشمند تحلیل وضعیت و پیشنهاد برنامه مراقبتی (CareRecommendationService).
/// منطق قطعی قاعده‌محور با دیتابیس SQLite در حافظه و سرویس واقعی موتور اجرا می‌شود تا
/// قواعد تولید پیشنهاد، توضیح‌پذیری، جلوگیری از تکرار (DedupKey) و گردش کار رسیدگی اعتبارسنجی شوند.
/// </summary>
public sealed class CareRecommendationEngineTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ApplicationDbContext _db;
    private readonly CareRecommendationService _engine;

    /// <summary>عامل مدیریتی؛ از کنترل دسترسی مالکیت بیمار عبور می‌کند.</summary>
    private static readonly CarePlanActor Supervisor =
        new("supervisor-1", "سوپروایزر", new[] { Roles.SuperAdmin });

    public CareRecommendationEngineTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:;Foreign Keys=True");
        _connection.Open();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(_connection)
            .Options;
        _db = new ApplicationDbContext(options);
        _db.Database.EnsureCreated();
        _engine = new CareRecommendationService(_db, new StubPatientService());
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Dispose();
    }

    // ------------------------------------------------------------- ابزار کمکی

    /// <summary>پیاده‌سازی سبک IPatientService؛ موتور فقط از بررسی تخصیص پرستار استفاده می‌کند.</summary>
    private sealed class StubPatientService : IPatientService
    {
        public Task<bool> IsCaregiverAssignedToPatientNowAsync(string caregiverId, int patientId) => Task.FromResult(false);
        public Task<string?> GetCaregiverCurrentShiftForPatientAsync(string caregiverId, int patientId) => Task.FromResult<string?>(null);
        public Task<IReadOnlyList<int>> GetActiveAssignedPatientIdsAsync(string caregiverId)
            => Task.FromResult<IReadOnlyList<int>>(Array.Empty<int>());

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

    private CareRecipient SeedRecipient(string diagnosis = "", CareLevel level = CareLevel.Level2,
        string? userId = null, string? familyMemberId = null)
    {
        if (userId is not null) SeedUser(userId);
        if (familyMemberId is not null) SeedUser(familyMemberId);

        var recipient = new CareRecipient
        {
            FirstName = "بیمار",
            LastName = "نمونه",
            DateOfBirth = DateTime.UtcNow.AddYears(-78),
            PrimaryDiagnosis = diagnosis,
            CareLevel = level,
            CurrentStatus = "Stable",
            UserId = userId,
            FamilyMemberId = familyMemberId,
        };
        _db.CareRecipients.Add(recipient);
        _db.SaveChanges();
        return recipient;
    }

    private CarePlan SeedActivePlan(int careRecipientId, DateTime? updatedAt = null)
    {
        var plan = new CarePlan
        {
            CareRecipientId = careRecipientId,
            Title = "برنامه فعال",
            Status = CarePlanStatus.Active,
            CreatedAtUtc = DateTime.UtcNow,
            PublishedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = updatedAt,
        };
        _db.CarePlans.Add(plan);
        _db.SaveChanges();
        return plan;
    }

    private VitalSign SeedVital(int careRecipientId, int sys, int dia, int spo2 = 98, int pulse = 76,
        int resp = 16, double temp = 36.8, int? bloodSugar = null, DateTime? measuredAt = null)
    {
        var vital = new VitalSign
        {
            CareRecipientId = careRecipientId,
            RecordedAt = measuredAt ?? DateTime.UtcNow,
            MeasuredAt = measuredAt ?? DateTime.UtcNow.AddHours(-1),
            SystolicBloodPressure = sys,
            DiastolicBloodPressure = dia,
            PulseRate = pulse,
            RespiratoryRate = resp,
            BodyTemperature = temp,
            OxygenSaturation = spo2,
            BloodSugar = bloodSugar,
        };
        _db.VitalSigns.Add(vital);
        _db.SaveChanges();
        return vital;
    }

    private CarePlanTemplate SeedTemplate(string code, string[] tags, int? ageMin = null, int? ageMax = null,
        CareLevel? targetLevel = null)
    {
        var template = new CarePlanTemplate
        {
            Code = code,
            Title = $"تمپلیت {code}",
            Description = "تمپلیت نمونه",
            ConditionTagsJson = System.Text.Json.JsonSerializer.Serialize(tags),
            TargetAgeMin = ageMin,
            TargetAgeMax = ageMax,
            TargetCareLevel = targetLevel,
            IsSystem = true,
            IsActive = true,
        };
        _db.CarePlanTemplates.Add(template);
        _db.SaveChanges();
        return template;
    }

    private static GenerateRecommendationsDto Request(int careRecipientId, int? planId = null, bool persist = false) =>
        new() { CareRecipientId = careRecipientId, CarePlanId = planId, Persist = persist };

    // ================================================== قواعد تولید پیشنهاد

    // سناریو ۱: بیمار بدون برنامه فعال → پیشنهاد بازبینی برنامه با RuleKey «plan:none» و شدت High.
    [Fact]
    public async Task Generate_NoActivePlan_ProducesPlanNoneHigh()
    {
        var recipient = SeedRecipient();

        var result = await _engine.GenerateAsync(Request(recipient.Id), Supervisor);

        var rec = Assert.Single(result.Recommendations, r => r.RuleKey == "plan:none");
        Assert.Equal(CareRecommendationSeverity.High, rec.Severity);
        Assert.Equal(CareRecommendationType.PlanReview, rec.Type);
        Assert.False(string.IsNullOrWhiteSpace(rec.Reason));
        Assert.NotEmpty(rec.Evidence);
    }

    // سناریو ۲: فشار خون سیستول بحرانی (≥۱۸۰) → پیشنهاد «vital:bp-critical» با شدت Critical.
    [Fact]
    public async Task Generate_CriticalBloodPressure_ProducesBpCritical()
    {
        var recipient = SeedRecipient();
        SeedVital(recipient.Id, sys: 195, dia: 115, pulse: 88);

        var result = await _engine.GenerateAsync(Request(recipient.Id), Supervisor);

        var rec = Assert.Single(result.Recommendations, r => r.RuleKey == "vital:bp-critical");
        Assert.Equal(CareRecommendationSeverity.Critical, rec.Severity);
        Assert.Equal(CareRecommendationType.VitalTrend, rec.Type);
        Assert.Equal("BloodPressure", rec.RelatedMetric);
        Assert.NotEmpty(rec.Evidence);
    }

    // سناریو ۳: افت اشباع اکسیژن (SpO2 ≤ ۹۲) → پیشنهاد «vital:spo2-low».
    [Fact]
    public async Task Generate_LowSpo2_ProducesSpo2Low()
    {
        var recipient = SeedRecipient();
        SeedVital(recipient.Id, sys: 120, dia: 78, spo2: 90);

        var result = await _engine.GenerateAsync(Request(recipient.Id), Supervisor);

        var rec = Assert.Single(result.Recommendations, r => r.RuleKey == "vital:spo2-low");
        Assert.Equal(CareRecommendationType.MonitoringNeed, rec.Type);
        Assert.True(rec.Severity >= CareRecommendationSeverity.High);
        Assert.Equal("SpO2", rec.RelatedMetric);
    }

    // سناریو ۴: تشخیص دیابت ثبت‌شده اما نبود اقدام کنترل قند → تناقض «conflict:diabetes-no-glucose».
    [Fact]
    public async Task Generate_DiabetesWithoutGlucoseTask_ProducesDataConflict()
    {
        var recipient = SeedRecipient(diagnosis: "دیابت نوع ۲");
        var plan = SeedActivePlan(recipient.Id);

        var result = await _engine.GenerateAsync(Request(recipient.Id, plan.Id), Supervisor);

        var rec = Assert.Single(result.Recommendations, r => r.RuleKey == "conflict:diabetes-no-glucose");
        Assert.Equal(CareRecommendationType.DataConflict, rec.Type);
        Assert.Contains("diabetes", result.Summary.DetectedTags);
    }

    // سناریو ۵: تطابق تمپلیت با برچسب بیمار → پیشنهاد «template:{code}» در SuggestedTemplates.
    [Fact]
    public async Task Generate_MatchingTemplate_SuggestsTemplate()
    {
        var recipient = SeedRecipient(diagnosis: "دیابت کنترل‌شده");
        SeedTemplate("DM-BASE", new[] { "diabetes" });

        var result = await _engine.GenerateAsync(Request(recipient.Id), Supervisor);

        Assert.Contains(result.SuggestedTemplates, s => s.Code == "DM-BASE");
        var rec = Assert.Single(result.Recommendations, r => r.RuleKey == "template:DM-BASE");
        Assert.Equal(CareRecommendationType.TemplateSuggestion, rec.Type);
        Assert.Equal(CareRecommendationSource.Template, rec.Source);
    }

    // ================================================== تکرارزدایی (DedupKey)

    // سناریو ۶: تولید مکرر با Persist=true نباید پیشنهاد تکراری ایجاد کند (پایه DedupKey).
    [Fact]
    public async Task Generate_PersistTwice_DoesNotCreateDuplicates()
    {
        var recipient = SeedRecipient();

        await _engine.GenerateAsync(Request(recipient.Id, persist: true), Supervisor);
        await _engine.GenerateAsync(Request(recipient.Id, persist: true), Supervisor);

        var count = await _db.CareRecommendations
            .CountAsync(r => r.CareRecipientId == recipient.Id && r.RuleKey == "plan:none");
        Assert.Equal(1, count);
    }

    // ================================================== گردش کار رسیدگی

    // سناریو ۷: پیشنهاد تازه → رسیدگی پرستار وضعیت/مسئول رسیدگی را ثبت می‌کند.
    [Fact]
    public async Task Handle_NewRecommendation_RecordsStatusAndHandler()
    {
        var recipient = SeedRecipient();
        var entity = new CareRecommendation
        {
            CareRecipientId = recipient.Id,
            RuleKey = "plan:none",
            Title = "بیمار فاقد برنامه فعال",
            Reason = "دلیل",
            Status = CareRecommendationStatus.New,
            Severity = CareRecommendationSeverity.High,
            DedupKey = $"{recipient.Id}:0:plan:none",
        };
        _db.CareRecommendations.Add(entity);
        await _db.SaveChangesAsync();

        var handled = await _engine.HandleRecommendationAsync(entity.Id,
            new HandleRecommendationDto { Status = CareRecommendationStatus.Accepted, Note = "بررسی شد" }, Supervisor);

        Assert.Equal(CareRecommendationStatus.Accepted, handled.Status);
        Assert.Equal(Supervisor.UserId, (await _db.CareRecommendations.FindAsync(entity.Id))!.HandledById);
    }

    // سناریو ۸: رسیدگی دوباره به پیشنهاد قبلاً رسیدگی‌شده → خطای Conflict (۴۰۹).
    [Fact]
    public async Task Handle_AlreadyHandled_ThrowsConflict()
    {
        var recipient = SeedRecipient();
        var entity = new CareRecommendation
        {
            CareRecipientId = recipient.Id,
            RuleKey = "plan:none",
            Title = "بیمار فاقد برنامه فعال",
            Reason = "دلیل",
            Status = CareRecommendationStatus.Acknowledged,
            Severity = CareRecommendationSeverity.High,
            DedupKey = $"{recipient.Id}:0:plan:none",
        };
        _db.CareRecommendations.Add(entity);
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<CarePlanException>(() =>
            _engine.HandleRecommendationAsync(entity.Id,
                new HandleRecommendationDto { Status = CareRecommendationStatus.Accepted }, Supervisor));
        Assert.Equal(409, ex.StatusCode);
    }

    // ================================================== کنترل دسترسی

    // سناریو ۹: بیمار/خانواده فقط به پرونده خود دسترسی دارد؛ بیمار دیگر NotFound می‌گیرد.
    [Fact]
    public async Task GetSummary_PatientLikeActor_OtherPatient_ThrowsNotFound()
    {
        var recipient = SeedRecipient(userId: "owner-user");
        var stranger = new CarePlanActor("other-user", "بیمار دیگر", new[] { Roles.Patient });

        var ex = await Assert.ThrowsAsync<CarePlanException>(() =>
            _engine.GetSummaryAsync(recipient.Id, stranger));
        Assert.Equal(404, ex.StatusCode);
    }

    // سناریو ۱۰: بیمار مالک پرونده خود به خلاصه وضعیت دسترسی دارد.
    [Fact]
    public async Task GetSummary_PatientLikeActor_OwnPatient_Allowed()
    {
        var recipient = SeedRecipient(diagnosis: "دیابت", userId: "owner-user");
        var owner = new CarePlanActor("owner-user", "بیمار", new[] { Roles.Patient });

        var summary = await _engine.GetSummaryAsync(recipient.Id, owner);

        Assert.Equal(recipient.Id, summary.CareRecipientId);
        Assert.Contains("diabetes", summary.DetectedTags);
    }
}
