using Microsoft.AspNetCore.Identity;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Medications;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.DTOs.Users;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Application.Services.Medications;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Application.Services.Users;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Entities.Medications;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Infrastructure.Services.Alerting;
using Xunit;

namespace Salmandyar.API.Tests;

/// <summary>
/// تست‌های پذیرش «مرکز مدیریت هشدار و ارتباطات بیمار» روی SQLite در حافظه با سرویس‌های واقعی.
/// هر تست یکی از ۱۵ معیار پذیرش فاز ۱۱ را پوشش می‌دهد و سازگاری با منطق موجود،
/// ایزوله‌سازی سازمانی، رضایت گیرنده، ضدتکرار، تشدید و عبور از صف مرکزی اعلان را اعتبارسنجی می‌کند.
/// </summary>
public sealed class PatientAlertCenterTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ApplicationDbContext _db;
    private readonly MutableTenantContext _tenant;
    private readonly RecordingAuditLogService _audit = new();

    public PatientAlertCenterTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:;Foreign Keys=True");
        _connection.Open();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(_connection)
            .Options;
        _db = new ApplicationDbContext(options);
        _db.Database.EnsureCreated();

        _tenant = new MutableTenantContext { IsAuthenticated = true, IsSuperAdmin = true };
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Dispose();
    }

    // ------------------------------------------------------------- زیرساخت آزمون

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

    /// <summary>جایگزین سبک <see cref="IAuditLogService"/> که فراخوانی‌های ثبت Audit را نگه می‌دارد.</summary>
    private sealed class RecordingAuditLogService : IAuditLogService
    {
        public List<(string? UserId, string Action, string EntityName, string? EntityId)> Entries { get; } = new();

        public Task LogAsync(string? userId, string action, string entityName, string? entityId, string? details, string? ipAddress)
        {
            Entries.Add((userId, action, entityName, entityId));
            return Task.CompletedTask;
        }

        public Task<List<AuditLogDto>> GetLogsForUserAsync(string userId) => throw new NotImplementedException();
    }

    /// <summary>جایگزین بی‌اثر Dispatcher اعلان دارو برای تست‌های مرکز هشدار.</summary>
    private sealed class NoopMedicationNotificationDispatcher : IMedicationNotificationDispatcher
    {
        public Task DispatchAsync(
            int medicationId,
            IEnumerable<MedicationNotificationDto> notifications,
            string? currentUserId = null,
            CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task<int> ProcessDueScheduledNotificationsAsync(CancellationToken cancellationToken = default)
            => Task.FromResult(0);

        public Task<int> DeliverEventCardsAsync(
            int medicationId,
            string eventKey,
            DateTime? eventReferenceUtc = null,
            string? idempotencyScope = null,
            CancellationToken cancellationToken = default)
            => Task.FromResult(0);
    }

    /// <summary>جایگزین بی‌اثر Composer مخاطبان اعلان دارو برای تست‌های مرکز هشدار.</summary>
    private sealed class NoopMedicationNotificationComposer : IMedicationNotificationComposer
    {
        public Task<ServiceNotificationRecipientCandidatesDto> GetRecipientCandidatesAsync(
            int? careRecipientId = null,
            int? medicationId = null,
            CancellationToken cancellationToken = default)
            => Task.FromResult(new ServiceNotificationRecipientCandidatesDto());

        public Task<ServiceNotificationPreviewDto> PreviewAsync(
            MedicationNotificationPreviewRequestDto request,
            CancellationToken cancellationToken = default)
            => throw new NotImplementedException();
    }

    /// <summary>جایگزین حداقلی تنظیمات اعلان: بدون گیرندهٔ نقش (تا مسیر fallback کارکنان فعال نشود).</summary>
    private sealed class StubNotificationSettings : INotificationSettingsService
    {
        public Task<List<NotificationResolvedRecipientDto>> GetRoleRecipientsAsync(string eventKey)
            => Task.FromResult(new List<NotificationResolvedRecipientDto>());

        public Task<NotificationSettingsDto> GetSettingsAsync() => throw new NotImplementedException();
        public Task<NotificationSettingsDto> UpdateSettingsAsync(UpdateNotificationSettingsDto dto, string? updatedByUserId = null) => throw new NotImplementedException();
        public Task<NotificationEventConfigurationDto> GetEventConfigurationAsync(string eventKey) => throw new NotImplementedException();
        public Task<NotificationEventConfigurationDto?> TryGetEventConfigurationAsync(string eventKey) => throw new NotImplementedException();
        public Task<List<NotificationDeliveryLogDto>> GetDeliveryLogsAsync(int take = 200) => throw new NotImplementedException();
        public Task SendTestEmailAsync(NotificationTestMessageDto dto) => throw new NotImplementedException();
        public Task SendTestSmsAsync(NotificationTestMessageDto dto) => throw new NotImplementedException();
        public Task<NotificationSettings> GetSettingsEntityAsync() => throw new NotImplementedException();
    }

    // ------------------------------------------------------------- سازندهٔ سرویس‌ها

    private AlertRuleResolver Resolver() => new(_db);
    private AlertNotificationQueue Queue() => new(_db);

    private AlertEvaluationService Engine() => new(
        _db, Resolver(), new AlertMessageRenderer(), new StubNotificationSettings(),
        Queue(), _tenant, NullLogger<AlertEvaluationService>.Instance);

    private AlertEscalationService Escalation() =>
        new(_db, Queue(), NullLogger<AlertEscalationService>.Instance);

    private PatientAlertCenterService Center() => new(_db, _tenant, Resolver(), _audit, new NoopMedicationNotificationDispatcher(), new NoopMedicationNotificationComposer());

    private PatientFamilyMessageService Family() => new(_db, _tenant, Queue(), _audit);

    // ------------------------------------------------------------- بذرکاری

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

    /// <summary>کاربر را تنها در صورت نبودن بذر می‌کند (برای رعایت کلید خارجی گیرندگان).</summary>
    private void EnsureUser(string? id)
    {
        if (string.IsNullOrWhiteSpace(id)) return;
        var exists = _db.Users.Local.Any(u => u.Id == id) || _db.Users.Any(u => u.Id == id);
        if (!exists) SeedUser(id);
    }

    private CareRecipient SeedRecipient(string userId, string firstName, string lastName)
    {
        EnsureUser(userId);
        var recipient = new CareRecipient
        {
            UserId = userId,
            FirstName = firstName,
            LastName = lastName,
            DateOfBirth = new DateTime(1950, 1, 1),
        };
        _db.CareRecipients.Add(recipient);
        _db.SaveChanges();
        return recipient;
    }

    private PatientNotificationProfile AddProfile(int recipientId, bool isEnabled = true,
        AlertConsentStatus consent = AlertConsentStatus.Granted)
    {
        var profile = new PatientNotificationProfile
        {
            CareRecipientId = recipientId,
            IsEnabled = isEnabled,
            ConsentStatus = consent,
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.PatientNotificationProfiles.Add(profile);
        _db.SaveChanges();
        return profile;
    }

    private PatientAlertTemplateAssignment AssignTemplate(int profileId, int templateId, int priority = 1)
    {
        var assignment = new PatientAlertTemplateAssignment
        {
            ProfileId = profileId,
            TemplateId = templateId,
            IsActive = true,
            Priority = priority,
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.PatientAlertTemplateAssignments.Add(assignment);
        _db.SaveChanges();
        return assignment;
    }

    private PatientAlertRule AddRule(
        int profileId, int recipientId, string title,
        AlertEventSourceType source = AlertEventSourceType.VitalSign,
        string? eventKey = null,
        AlertMetric? metric = null,
        AlertComparisonOperator op = AlertComparisonOperator.GreaterOrEqual,
        double? thresholdLow = null,
        double? thresholdHigh = null,
        double? baseline = null,
        string unit = "",
        AlertSeverity severity = AlertSeverity.High,
        int cooldownMinutes = 30,
        bool isCriticalSafety = false,
        string channelsCsv = "0",
        int confirmationCount = 1,
        int sustainedMinutes = 0)
    {
        var rule = new PatientAlertRule
        {
            ProfileId = profileId,
            CareRecipientId = recipientId,
            Title = title,
            SourceType = source,
            EventKey = eventKey,
            Metric = metric,
            ComparisonOperator = op,
            ThresholdLow = thresholdLow,
            ThresholdHigh = thresholdHigh,
            BaselineValue = baseline,
            Unit = unit,
            Severity = severity,
            CooldownMinutes = cooldownMinutes,
            IsCriticalSafety = isCriticalSafety,
            ChannelsCsv = channelsCsv,
            ConfirmationCount = confirmationCount,
            SustainedMinutes = sustainedMinutes,
            IsActive = true,
            ApprovalStatus = AlertApprovalStatus.Approved,
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.PatientAlertRules.Add(rule);
        _db.SaveChanges();
        return rule;
    }

    private PatientAlertRecipient AddRecipient(
        int profileId, int recipientId, string displayName,
        string? userId = null, string? phone = null, string? email = null,
        AlertConsentStatus consent = AlertConsentStatus.Granted,
        string channelsCsv = "", string severitiesCsv = "",
        int priority = 1, int escalationOrder = 0, int? escalationTimeoutMinutes = null)
    {
        EnsureUser(userId);
        var recipient = new PatientAlertRecipient
        {
            ProfileId = profileId,
            CareRecipientId = recipientId,
            Relationship = AlertRecipientRelationship.Caregiver,
            UserId = userId,
            DisplayName = displayName,
            PhoneNumber = phone,
            Email = email,
            ConsentStatus = consent,
            AllowedChannelsCsv = channelsCsv,
            AllowedSeveritiesCsv = severitiesCsv,
            Priority = priority,
            EscalationOrder = escalationOrder,
            EscalationTimeoutMinutes = escalationTimeoutMinutes,
            IsActive = true,
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.PatientAlertRecipients.Add(recipient);
        _db.SaveChanges();
        return recipient;
    }

    private async Task<AlertRuleTemplate> SeedGlobalTemplateAsync(string code)
    {
        await AlertingContentSeeder.SeedAsync(_db);
        return await _db.AlertRuleTemplates.AsNoTracking().FirstAsync(t => t.Code == code);
    }

    // ================================================== معیار ۱

    [Fact]
    public async Task Criterion01_PatientWithGlobalTemplate_ReceivesDefaultRules()
    {
        var recipient = SeedRecipient("p1", "علی", "محمدی");
        var profile = AddProfile(recipient.Id);
        var template = await SeedGlobalTemplateAsync("alert_tpl_general_critical");
        AssignTemplate(profile.Id, template.Id);

        var resolved = await Resolver().ResolveAsync(recipient.Id);

        Assert.NotEmpty(resolved.Rules);
        Assert.Contains(resolved.Rules, r =>
            r.SourceType == AlertEventSourceType.VitalSign &&
            r.Metric == AlertMetric.SystolicBloodPressure &&
            r.ThresholdHigh == 180 &&
            r.IsCriticalSafety);
    }

    // ================================================== معیار ۲

    [Fact]
    public async Task Criterion02_MultipleTemplates_ResolveRulesForEachMetric()
    {
        var recipient = SeedRecipient("p2", "زهرا", "کریمی");
        var profile = AddProfile(recipient.Id);
        var general = await SeedGlobalTemplateAsync("alert_tpl_general_critical");
        var diabetes = await SeedGlobalTemplateAsync("alert_tpl_diabetes");
        AssignTemplate(profile.Id, general.Id, priority: 1);
        AssignTemplate(profile.Id, diabetes.Id, priority: 2);

        var resolved = await Resolver().ResolveAsync(recipient.Id);

        Assert.All(resolved.Rules, r => Assert.Equal("Template", r.Origin));
        // قاعدهٔ فشار خون از الگوی عمومی و قاعدهٔ قند خون از الگوی دیابت هر دو حاضر باشند.
        Assert.Contains(resolved.Rules, r => r.Metric == AlertMetric.SystolicBloodPressure && r.ThresholdHigh == 180);
        Assert.Contains(resolved.Rules, r => r.Metric == AlertMetric.BloodSugar && r.ThresholdHigh == 250 && r.Severity == AlertSeverity.High);
        Assert.Contains(resolved.Rules, r => r.Metric == AlertMetric.BloodSugar && r.ThresholdLow == 54 && r.IsCriticalSafety);
    }

    // ================================================== معیار ۳

    [Fact]
    public async Task Criterion03_ConflictingRules_AreSurfacedAndNotSilentlyResolved()
    {
        var recipient = SeedRecipient("p3", "حسن", "رضایی");
        var profile = AddProfile(recipient.Id);
        AddRule(profile.Id, recipient.Id, "سیستول بالا - نسخه الف", metric: AlertMetric.SystolicBloodPressure,
            op: AlertComparisonOperator.GreaterOrEqual, thresholdHigh: 170, unit: "mmHg", severity: AlertSeverity.High);
        AddRule(profile.Id, recipient.Id, "سیستول بالا - نسخه ب", metric: AlertMetric.SystolicBloodPressure,
            op: AlertComparisonOperator.GreaterOrEqual, thresholdHigh: 165, unit: "mmHg", severity: AlertSeverity.Medium);

        var resolved = await Resolver().ResolveAsync(recipient.Id);

        var conflict = Assert.Single(resolved.Conflicts, c => c.MetricOrEventKey == nameof(AlertMetric.SystolicBloodPressure));
        Assert.True(conflict.Candidates.Count >= 2);
    }

    // ================================================== معیار ۴

    [Fact]
    public async Task Criterion04_PatientRange_DoesNotSuppressCritical_ButNormalRulesStayOff()
    {
        var recipient = SeedRecipient("p4", "فاطمه", "احمدی");
        // پروفایل عادی خاموش است: قواعد غیربحرانی نباید ارزیابی شوند.
        var profile = AddProfile(recipient.Id, isEnabled: false);

        // قاعدهٔ عادی (غیربحرانی) روی ضربان قلب.
        AddRule(profile.Id, recipient.Id, "تاکی‌کاردی", metric: AlertMetric.PulseRate,
            op: AlertComparisonOperator.GreaterOrEqual, thresholdHigh: 110, unit: "bpm", severity: AlertSeverity.High);

        // محدودهٔ بحرانی ایمنی بیمار (تأییدشده) روی اکسیژن — باید مستقل از خاموش بودن پروفایل فعال بماند.
        _db.PatientBaselineRanges.Add(new PatientBaselineRange
        {
            ProfileId = profile.Id,
            CareRecipientId = recipient.Id,
            Metric = AlertMetric.OxygenSaturation,
            Unit = "%",
            CriticalLower = 90,
            IsClinicallyApproved = true,
            CreatedAtUtc = DateTime.UtcNow
        });
        _db.SaveChanges();

        var engine = Engine();

        // اندازه‌گیری عادی خارج از محدوده: چون پروفایل خاموش است، هیچ رویدادی نباید ساخته شود.
        var normal = await engine.EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.PulseRate,
            MeasuredValue = 135,
            Unit = "bpm",
            OccurredAtUtc = DateTime.UtcNow
        });
        Assert.Empty(normal);

        // اندازه‌گیری بحرانی: باید هشدار بحرانی صادر شود، حتی با خاموش بودن تنظیمات عادی.
        var critical = await engine.EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.OxygenSaturation,
            MeasuredValue = 85,
            Unit = "%",
            OccurredAtUtc = DateTime.UtcNow
        });

        var alertEvent = Assert.Single(critical);
        Assert.Equal(AlertSeverity.Critical, alertEvent.Severity);
        Assert.Equal(AlertMetric.OxygenSaturation, alertEvent.Metric);
    }

    // ================================================== معیار ۵

    [Fact]
    public async Task Criterion05_ChronicPatient_BaselineEquivalentMeasurement_DoesNotAlert()
    {
        var recipient = SeedRecipient("p5", "مریم", "نوری");
        var profile = AddProfile(recipient.Id);
        AddRecipient(profile.Id, recipient.Id, "پرستار مریم", userId: "nurse5");
        // قاعدهٔ «تغییر نسبت به پایه»: انحراف کمتر از ۲۰ واحد از پایهٔ ۱۷۰ نباید هشدار بدهد.
        AddRule(profile.Id, recipient.Id, "تغییر از پایه فشار سیستول",
            metric: AlertMetric.SystolicBloodPressure, op: AlertComparisonOperator.ChangeFromBaseline,
            baseline: 170, thresholdHigh: 20, unit: "mmHg", severity: AlertSeverity.High);

        var engine = Engine();

        var baselineEquivalent = await engine.EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.SystolicBloodPressure,
            MeasuredValue = 175,
            Unit = "mmHg",
            OccurredAtUtc = DateTime.UtcNow
        });
        Assert.Empty(baselineEquivalent);

        var meaningfulChange = await engine.EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.SystolicBloodPressure,
            MeasuredValue = 200,
            Unit = "mmHg",
            OccurredAtUtc = DateTime.UtcNow
        });
        Assert.Single(meaningfulChange);
    }

    // ================================================== معیار ۶

    [Fact]
    public async Task Criterion06_SameEvent_DoesNotCreateDuplicateAlerts()
    {
        var recipient = SeedRecipient("p6", "سعید", "یوسفی");
        var profile = AddProfile(recipient.Id);
        AddRecipient(profile.Id, recipient.Id, "پرستار سعید", userId: "nurse6");
        AddRule(profile.Id, recipient.Id, "سیستول بالا", metric: AlertMetric.SystolicBloodPressure,
            thresholdHigh: 160, unit: "mmHg", severity: AlertSeverity.High, cooldownMinutes: 30);

        var engine = Engine();
        var occurred = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var input = new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.SystolicBloodPressure,
            MeasuredValue = 170,
            Unit = "mmHg",
            OccurredAtUtc = occurred
        };

        var first = await engine.EvaluateAsync(input);
        var second = await engine.EvaluateAsync(input);

        Assert.Single(first);
        Assert.Empty(second);
        Assert.Equal(1, await _db.AlertEvents.CountAsync(e => e.CareRecipientId == recipient.Id));
    }

    // ================================================== معیار ۷

    [Fact]
    public async Task Criterion07_Alert_ReachesOnlyAuthorizedRecipients()
    {
        var recipient = SeedRecipient("p7", "نرگس", "صادقی");
        var profile = AddProfile(recipient.Id);
        AddRecipient(profile.Id, recipient.Id, "پرستار مجاز", userId: "nurse7", channelsCsv: "0", priority: 1);
        AddRecipient(profile.Id, recipient.Id, "مخاطب بدون رضایت", userId: "denied7",
            consent: AlertConsentStatus.Denied, channelsCsv: "0", priority: 2);
        AddRule(profile.Id, recipient.Id, "سیستول بالا", metric: AlertMetric.SystolicBloodPressure,
            thresholdHigh: 160, unit: "mmHg", severity: AlertSeverity.High);

        var created = await Engine().EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.SystolicBloodPressure,
            MeasuredValue = 175,
            Unit = "mmHg",
            OccurredAtUtc = DateTime.UtcNow
        });

        var alertEvent = Assert.Single(created);
        var deliveries = await _db.NotificationDeliveries
            .Where(d => d.AlertEventId == alertEvent.Id).ToListAsync();

        Assert.NotEmpty(deliveries);
        Assert.All(deliveries, d => Assert.Equal("nurse7", d.Recipient));
        Assert.DoesNotContain(deliveries, d => d.Recipient == "denied7");
    }

    // ================================================== معیار ۸

    [Fact]
    public async Task Criterion08_AlertsAndFamilyMessages_FlowThroughSameCentralQueue()
    {
        var recipient = SeedRecipient("p8", "اکبر", "مطلبی");
        var profile = AddProfile(recipient.Id);
        var caregiver = AddRecipient(profile.Id, recipient.Id, "مراقب اکبر", userId: "care8", phone: "09120000008");
        AddRule(profile.Id, recipient.Id, "سیستول بالا", metric: AlertMetric.SystolicBloodPressure,
            thresholdHigh: 160, unit: "mmHg", severity: AlertSeverity.High, channelsCsv: "0,1");

        await Engine().EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.SystolicBloodPressure,
            MeasuredValue = 180,
            Unit = "mmHg",
            OccurredAtUtc = DateTime.UtcNow
        });

        await Family().SendAsync(recipient.Id, new SendFamilyMessageRequest
        {
            RecipientIds = new List<long> { caregiver.Id },
            Channel = NotificationDeliveryChannel.Sms,
            Subject = "اطلاع‌رسانی",
            Body = "وضعیت بیمار پایدار است."
        }, senderUserId: "doctor8", senderName: "دکتر هشت");

        // هر دو مسیر (هشدار خودکار و پیام خانواده) در همان جدول صف مرکزی Outbox ثبت می‌شوند.
        var alertDeliveries = await _db.NotificationDeliveries.CountAsync(d => d.EventKey == NotificationEventKeys.VitalSignDanger);
        var familyDeliveries = await _db.NotificationDeliveries.CountAsync(d => d.EventKey == "family_message");

        Assert.True(alertDeliveries > 0);
        Assert.Equal(1, familyDeliveries);
    }

    // ================================================== معیار ۹

    [Fact]
    public async Task Criterion09_OutboxDelivery_IsReadyForRetryOnFailure()
    {
        var recipient = SeedRecipient("p9", "لیلا", "کاظمی");
        var profile = AddProfile(recipient.Id);
        AddRecipient(profile.Id, recipient.Id, "مراقب لیلا", userId: "care9");
        AddRule(profile.Id, recipient.Id, "سیستول بالا", metric: AlertMetric.SystolicBloodPressure,
            thresholdHigh: 160, unit: "mmHg", severity: AlertSeverity.High);

        await Engine().EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.SystolicBloodPressure,
            MeasuredValue = 170,
            Unit = "mmHg",
            OccurredAtUtc = DateTime.UtcNow
        });

        var delivery = await _db.NotificationDeliveries.FirstAsync(d => d.CareRecipientId == recipient.Id);

        Assert.Equal(AlertDeliveryStatus.Pending, delivery.Status);
        Assert.Equal(3, delivery.MaxAttempts);
        Assert.NotNull(delivery.NextAttemptAtUtc);
        Assert.NotNull(delivery.IdempotencyKey);
        Assert.NotEmpty(delivery.IdempotencyKey);
    }

    // ================================================== معیار ۱۰

    [Fact]
    public async Task Criterion10_UnacknowledgedAlert_EscalatesToNextRecipient()
    {
        var recipient = SeedRecipient("p10", "بهرام", "شریفی");
        var profile = AddProfile(recipient.Id);
        var levelOne = AddRecipient(profile.Id, recipient.Id, "سرپرستار", userId: "head10",
            escalationOrder: 1, escalationTimeoutMinutes: 1, channelsCsv: "0");

        var alertEvent = new AlertEvent
        {
            CareRecipientId = recipient.Id,
            OrganizationId = _tenant.OrganizationId,
            SourceType = AlertEventSourceType.VitalSign,
            EventKey = NotificationEventKeys.VitalSignDanger,
            Metric = AlertMetric.SystolicBloodPressure,
            MeasuredValue = 180,
            Unit = "mmHg",
            Severity = AlertSeverity.High,
            Title = "هشدار تأییدنشده",
            Message = "هشدار تأییدنشده آزمون",
            Status = AlertEventStatus.Open,
            TriggeredAtUtc = DateTime.UtcNow.AddMinutes(-10),
            Link = $"/dashboard/patients/{recipient.Id}?tab=alerts",
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.AlertEvents.Add(alertEvent);
        await _db.SaveChangesAsync();

        var escalated = await Escalation().ProcessEscalationsAsync();

        Assert.Equal(1, escalated);
        var refreshed = await _db.AlertEvents.FirstAsync(e => e.Id == alertEvent.Id);
        Assert.Equal(AlertEventStatus.Escalated, refreshed.Status);
        Assert.Equal(1, refreshed.EscalationLevel);

        var deliveryExists = await _db.NotificationDeliveries.AnyAsync(d =>
            d.AlertEventId == alertEvent.Id && d.Recipient == "head10");
        Assert.True(deliveryExists);
        Assert.Equal(1, levelOne.EscalationOrder);
    }

    // ================================================== معیار ۱۱

    [Fact]
    public async Task Criterion11_MedicationMissedDose_ProducesAlert()
    {
        var recipient = SeedRecipient("p11", "پروین", "قاسمی");
        var profile = AddProfile(recipient.Id);
        AddRecipient(profile.Id, recipient.Id, "پرستار دارو", userId: "nurse11");
        AddRule(profile.Id, recipient.Id, "مصرف‌نشدن دارو",
            source: AlertEventSourceType.Medication,
            eventKey: NotificationEventKeys.MedicationMissedDose,
            op: AlertComparisonOperator.GreaterOrEqual, severity: AlertSeverity.High);

        var created = await Engine().EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.Medication,
            EventKey = NotificationEventKeys.MedicationMissedDose,
            OccurredAtUtc = DateTime.UtcNow,
            ReferenceId = "dose:42"
        });

        var alertEvent = Assert.Single(created);
        Assert.Equal(AlertEventSourceType.Medication, alertEvent.SourceType);
        Assert.Equal(NotificationEventKeys.MedicationMissedDose, alertEvent.EventKey);
        Assert.Null(alertEvent.MeasuredValue);
        Assert.Equal("dose:42", alertEvent.ReferenceId);
    }

    // ================================================== معیار ۱۲

    [Fact]
    public async Task Criterion12_CarePlanTaskEvents_ProduceAlerts()
    {
        var recipient = SeedRecipient("p12", "جلال", "مرادی");
        var profile = AddProfile(recipient.Id);
        AddRecipient(profile.Id, recipient.Id, "پرستار مراقبت", userId: "nurse12");
        AddRule(profile.Id, recipient.Id, "تأخیر در وظیفه مراقبتی",
            source: AlertEventSourceType.CarePlan,
            eventKey: NotificationEventKeys.CarePlanTaskOverdue,
            op: AlertComparisonOperator.GreaterOrEqual, severity: AlertSeverity.Medium);
        AddRule(profile.Id, recipient.Id, "انجام‌نشدن وظیفه مراقبتی",
            source: AlertEventSourceType.CarePlan,
            eventKey: NotificationEventKeys.CarePlanTaskSkipped,
            op: AlertComparisonOperator.GreaterOrEqual, severity: AlertSeverity.High);

        var engine = Engine();

        var overdue = await engine.EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.CarePlan,
            EventKey = NotificationEventKeys.CarePlanTaskOverdue,
            OccurredAtUtc = DateTime.UtcNow,
            ReferenceId = "task:7:occ:99"
        });
        var skipped = await engine.EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.CarePlan,
            EventKey = NotificationEventKeys.CarePlanTaskSkipped,
            OccurredAtUtc = DateTime.UtcNow,
            ReferenceId = "skip:99"
        });

        var overdueEvent = Assert.Single(overdue);
        Assert.Equal("task:7:occ:99", overdueEvent.ReferenceId);
        var skippedEvent = Assert.Single(skipped);
        Assert.Equal(NotificationEventKeys.CarePlanTaskSkipped, skippedEvent.EventKey);
    }

    // ================================================== معیار ۱۳

    [Fact]
    public async Task Criterion13_FamilyMessage_IsRecordedInHistory()
    {
        var recipient = SeedRecipient("p13", "شهناز", "بهرامی");
        var profile = AddProfile(recipient.Id);
        var caregiver = AddRecipient(profile.Id, recipient.Id, "دختر بیمار", userId: "fam13", phone: "09120000013");

        var sent = await Family().SendAsync(recipient.Id, new SendFamilyMessageRequest
        {
            RecipientIds = new List<long> { caregiver.Id },
            Channel = NotificationDeliveryChannel.Sms,
            Body = "سلامت باشید؛ آزمایش‌ها طبیعی بود."
        }, senderUserId: "doctor13", senderName: "دکتر سیزده");

        Assert.Equal("دکتر سیزده", sent.SenderName);
        Assert.Single(sent.Recipients);

        var history = await Family().GetHistoryAsync(recipient.Id, take: 10);
        var record = Assert.Single(history);
        Assert.Equal("سلامت باشید؛ آزمایش‌ها طبیعی بود.", record.Body);
        Assert.Single(record.Recipients);
    }

    // ================================================== معیار ۱۴

    [Fact]
    public async Task Criterion14_CrossOrganization_DataAccessIsDenied()
    {
        var orgA = SeedOrganization("سازمان الف", "org-a");
        var orgB = SeedOrganization("سازمان ب", "org-b");
        SeedUser("staff14");
        SeedMember(orgA.Id, "staff14", OrganizationMemberStatus.Active);

        var patientA = SeedRecipient("patientA14", "الف", "بیمار");
        var patientB = SeedRecipient("patientB14", "ب", "بیمار");
        LinkPatientToOrganization(orgA.Id, patientA.Id);
        LinkPatientToOrganization(orgB.Id, patientB.Id);

        // Context سازمان الف (کاربر عادی، نه Super Admin).
        _tenant.IsSuperAdmin = false;
        _tenant.UserId = "staff14";
        _tenant.OrganizationId = orgA.Id;

        var center = Center();
        var overview = await center.GetOverviewAsync(patientA.Id);
        Assert.Equal(patientA.Id, overview.CareRecipientId);

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => center.GetOverviewAsync(patientB.Id));
    }

    // ================================================== معیار ۱۵

    [Fact]
    public async Task Criterion15_RuleAndRecipientChanges_AreAudited()
    {
        var recipient = SeedRecipient("p15", "محسن", "جعفری");
        _tenant.UserId = "admin15";
        SeedUser("nurse15");

        var center = Center();
        var rule = await center.CreateRuleAsync(recipient.Id, new SaveAlertRuleRequest
        {
            Title = "قاعدهٔ سیستول",
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.SystolicBloodPressure,
            ComparisonOperator = AlertComparisonOperator.GreaterOrEqual,
            ThresholdHigh = 160,
            Unit = "mmHg",
            Severity = AlertSeverity.High,
            IsActive = true
        }, actorUserId: "admin15");

        await center.UpdateRuleAsync(recipient.Id, rule.Id, new SaveAlertRuleRequest
        {
            Title = "قاعدهٔ سیستول (ویرایش‌شده)",
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.SystolicBloodPressure,
            ComparisonOperator = AlertComparisonOperator.GreaterOrEqual,
            ThresholdHigh = 165,
            Unit = "mmHg",
            Severity = AlertSeverity.High,
            IsActive = true
        }, actorUserId: "admin15");

        await center.CreateRecipientAsync(recipient.Id, new SaveAlertRecipientRequest
        {
            Relationship = AlertRecipientRelationship.ResponsibleNurse,
            UserId = "nurse15",
            DisplayName = "پرستار مسئول",
            Priority = 1,
            ConsentStatus = AlertConsentStatus.Granted,
            IsActive = true
        }, actorUserId: "admin15");

        Assert.Contains(_audit.Entries, e => e.Action == "Create" && e.EntityName == "PatientAlertRule");
        Assert.Contains(_audit.Entries, e => e.Action == "Update" && e.EntityName == "PatientAlertRule");
        Assert.Contains(_audit.Entries, e => e.Action == "Create" && e.EntityName == "PatientAlertRecipient");
        Assert.All(_audit.Entries, e => Assert.Equal("admin15", e.UserId));
    }

    // ================================================== معیار ۱۶

    [Fact]
    public async Task Criterion16_EmptyRecipientList_IsSeededWithPatientSupervisorAndSuperAdmin()
    {
        var org = SeedOrganization("سازمان پیش‌فرض", "org-def");
        var patient = SeedRecipient("patientDef", "حسین", "کریمی"); // حساب خود بیمار
        LinkPatientToOrganization(org.Id, patient.Id);

        // سوپروایزر عضو سازمان بیمار
        SeedUser("supDef");
        SeedRole("supDef", Roles.Supervisor);
        SeedMember(org.Id, "supDef", OrganizationMemberStatus.Active);

        // مدیر ارشد سراسری (SuperAdmin)
        SeedUser("rootDef");
        SeedRole("rootDef", Roles.SuperAdmin);

        var center = Center();
        var recipients = await center.GetRecipientsAsync(patient.Id);

        Assert.Contains(recipients, r => r.Relationship == AlertRecipientRelationship.Patient && r.UserId == "patientDef");
        Assert.Contains(recipients, r => r.UserId == "supDef");
        Assert.Contains(recipients, r => r.UserId == "rootDef");
        // همهٔ پیش‌فرض‌ها فعال‌اند و کانال «درون‌برنامه» دارند.
        Assert.All(recipients, r => Assert.True(r.IsActive));
        Assert.All(recipients, r => Assert.Contains(nameof(NotificationDeliveryChannel.InApp), r.AllowedChannels));

        // فراخوانی دوم نباید رکورد تکراری بسازد (idempotent).
        var again = await center.GetRecipientsAsync(patient.Id);
        Assert.Equal(recipients.Count, again.Count);
    }

    // ================================================== معیار ۱۷

    [Fact]
    public async Task Criterion17_MessageBank_CoversAllCategoriesAndSeverities()
    {
        await AlertingContentSeeder.SeedAsync(_db);

        var templates = await _db.NotificationMessageTemplates.AsNoTracking().ToListAsync();

        // همهٔ دسته‌های اصلی پیام در بانک حاضر باشند.
        foreach (var category in new[]
        {
            AlertMessageCategory.VitalSignAlert,
            AlertMessageCategory.MedicationAlert,
            AlertMessageCategory.CarePlanAlert,
            AlertMessageCategory.FamilyMessage,
        })
        {
            Assert.Contains(templates, t => t.Category == category);
        }

        // علائم حیاتی برای همهٔ سطوح شدت پیام دارد.
        foreach (var severity in new[]
        {
            AlertSeverity.Info, AlertSeverity.Low, AlertSeverity.Medium,
            AlertSeverity.High, AlertSeverity.Critical
        })
        {
            Assert.Contains(templates, t =>
                t.Category == AlertMessageCategory.VitalSignAlert && t.Severity == severity);
        }

        // «عدم مصرف دارو توسط بیمار» و «عدم ثبت مصرف توسط پرستار» دو الگوی مجزا برای دو مخاطب‌اند.
        Assert.Contains(templates, t =>
            t.EventKey == NotificationEventKeys.MedicationMissedDose &&
            t.TargetRelationship == AlertRecipientRelationship.Patient);
        Assert.Contains(templates, t =>
            t.EventKey == NotificationEventKeys.MedicationMissedDose &&
            t.TargetRelationship == AlertRecipientRelationship.ResponsibleNurse);

        // هیچ الگوی پیامی با متن خالی ثبت نشده باشد.
        Assert.All(templates, t => Assert.False(string.IsNullOrWhiteSpace(t.Body)));
    }

    // ================================================== معیار ۱۸ (تاریخچهٔ یکپارچه)

    [Fact]
    public async Task Criterion18_UnifiedHistory_IncludesMedicationAndServiceNotifications()
    {
        var recipient = SeedRecipient("p18", "گلناز", "فرهنگ");
        var profile = AddProfile(recipient.Id);
        AddRule(profile.Id, recipient.Id, "سیستول بالا", metric: AlertMetric.SystolicBloodPressure,
            thresholdHigh: 160, unit: "mmHg", severity: AlertSeverity.High);

        // ۱) هشدار موتور علائم حیاتی.
        await Engine().EvaluateAsync(new AlertEvaluationInput
        {
            CareRecipientId = recipient.Id,
            SourceType = AlertEventSourceType.VitalSign,
            Metric = AlertMetric.SystolicBloodPressure,
            MeasuredValue = 175,
            Unit = "mmHg",
            OccurredAtUtc = DateTime.UtcNow
        });

        // ۲) پیام اختصاصی خانواده.
        var caregiver = AddRecipient(profile.Id, recipient.Id, "دختر گلناز", userId: "fam18", phone: "09120000018");
        await Family().SendAsync(recipient.Id, new SendFamilyMessageRequest
        {
            RecipientIds = new List<long> { caregiver.Id },
            Channel = NotificationDeliveryChannel.Sms,
            Body = "سلامت باشید."
        }, senderUserId: "doctor18", senderName: "دکتر هجده");

        // ۳) اعلان پیشرفتهٔ دارو از ویزارد ثبت دارو (Kardex) — در جدول مستقل خود ثبت می‌شود.
        var medication = new PatientMedication
        {
            CareRecipientId = recipient.Id,
            Name = "متوپرولول",
            Form = "Tablet",
            Dosage = "50mg",
            Route = "Oral",
            FrequencyType = MedicationFrequencyType.Daily,
            StartDate = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        };
        _db.PatientMedications.Add(medication);
        await _db.SaveChangesAsync();

        _db.MedicationNotificationRecords.Add(new MedicationNotificationRecord
        {
            PatientMedicationId = medication.Id,
            Title = "یادآوری مصرف دارو",
            Message = "لطفاً داروی متوپرولول را مصرف کنید.",
            RecipientType = ServiceNotificationRecipientType.Patient,
            RecipientDisplayName = "گلناز فرهنگ",
            Channel = ServiceNotificationChannel.Sms,
            Status = ServiceNotificationStatus.Sent,
            EventKey = NotificationEventKeys.MedicationMissedDose,
            SentAt = DateTime.UtcNow,
            CreatedAtUtc = DateTime.UtcNow
        });

        // ۴) اعلان از مدیریت خدمات بیمار.
        var definition = new ServiceDefinition
        {
            Code = "svc18",
            Title = "تزریقات",
            Category = ServiceCategory.Nursing,
            IsActive = true
        };
        _db.ServiceDefinitions.Add(definition);
        await _db.SaveChangesAsync();

        var careService = new CareService
        {
            CareRecipientId = recipient.Id,
            ServiceDefinitionId = definition.Id,
            ScheduledDate = DateTime.UtcNow,
            Status = CareServiceStatus.Scheduled,
            Description = "سرویس آزمون",
            CreatedAt = DateTime.UtcNow
        };
        _db.CareServices.Add(careService);
        await _db.SaveChangesAsync();

        _db.ServiceNotificationRecords.Add(new ServiceNotificationRecord
        {
            CareServiceId = careService.Id,
            Title = "یادآوری سرویس",
            Message = "سرویس تزریقات فردا انجام می‌شود.",
            RecipientType = ServiceNotificationRecipientType.PatientFamily,
            RecipientDisplayName = "خانواده گلناز",
            Channel = ServiceNotificationChannel.Email,
            Status = ServiceNotificationStatus.Delivered,
            SentAt = DateTime.UtcNow,
            CreatedAtUtc = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();

        var history = await Center().GetUnifiedHistoryAsync(recipient.Id, take: 50);

        // همهٔ منابع (هشدار، خانواده، دارو، خدمات) در نمای واحد حاضر باشند.
        Assert.Contains(history, h => h.EntryType == "alert");
        Assert.Contains(history, h => h.EntryType == "family");

        var medItem = Assert.Single(history, h => h.EntryType == "medication");
        Assert.Equal("اعلان دارو از ویزارد ثبت دارو (Kardex)", medItem.SourceLabel);
        Assert.Equal($"medication:{medication.Id}", medItem.ReferenceId);
        Assert.Equal(NotificationDeliveryChannel.Sms, medItem.Channel);

        var svcItem = Assert.Single(history, h => h.EntryType == "service");
        Assert.Equal("اعلان از مدیریت خدمات بیمار", svcItem.SourceLabel);
        Assert.Equal($"service:{careService.Id}", svcItem.ReferenceId);
        Assert.Equal(NotificationDeliveryChannel.Email, svcItem.Channel);
    }

    // ------------------------------------------------------------- بذرکاری چندمستاجری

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

    private void SeedMember(int organizationId, string userId, OrganizationMemberStatus status)
    {
        _db.OrganizationMembers.Add(new OrganizationMember
        {
            OrganizationId = organizationId,
            UserId = userId,
            Status = status,
            JoinedAt = DateTime.UtcNow,
        });
        _db.SaveChanges();
    }

    private void SeedRole(string userId, string roleName)
    {
        var roleId = $"role-{roleName}";
        if (!_db.Roles.Any(r => r.Id == roleId))
        {
            _db.Roles.Add(new IdentityRole
            {
                Id = roleId,
                Name = roleName,
                NormalizedName = roleName.ToUpperInvariant(),
            });
            _db.SaveChanges();
        }

        _db.UserRoles.Add(new IdentityUserRole<string> { UserId = userId, RoleId = roleId });
        _db.SaveChanges();
    }

    private void LinkPatientToOrganization(int organizationId, int careRecipientId)
    {
        _db.PatientOrganizations.Add(new PatientOrganization
        {
            OrganizationId = organizationId,
            CareRecipientId = careRecipientId,
            Status = PatientOrganizationStatus.Active,
            IsPrimary = true,
            AccessLevel = PatientRecordAccessLevel.Full,
            LinkedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
        });
        _db.SaveChanges();
    }
}
