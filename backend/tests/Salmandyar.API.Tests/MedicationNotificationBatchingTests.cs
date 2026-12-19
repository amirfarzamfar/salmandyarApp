using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Entities.Medications;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Infrastructure.Services.Medications;
using Xunit;

namespace Salmandyar.API.Tests;

/// <summary>
/// تست‌های پذیرش «تجمیع پیامک‌های هشدار دارو» روی SQLite در حافظه با سرویس واقعی
/// <see cref="MedicationNotificationBatchingService"/>. رفتارهای زیر پوشش داده می‌شود:
/// تجمیع چند داروی هم‌بازه در یک پیامک، جلوگیری از ارسال تکراری (اجرای مجدد Job / چند Worker)،
/// ثبت تاریخچهٔ مستقل هر دارو پیش از ارسال، تفکیک دریافت‌کنندگان، نادیده‌گرفتن داروهای
/// متوقف/خارج‌شده و اعلان‌های اختصاصی، و حفظ رفتار در حالت غیرفعال بودن تجمیع.
/// </summary>
public sealed class MedicationNotificationBatchingTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ApplicationDbContext _db;

    public MedicationNotificationBatchingTests()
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

    // ------------------------------------------------------------- زیرساخت آزمون

    /// <summary>سرویس اعلان ثبت‌کننده که پیامک‌های ارسالی را برای بازرسی نگه می‌دارد.</summary>
    private sealed class RecordingNotificationService : INotificationService
    {
        public List<(string Phone, string Message, NotificationSendContext? Context)> Sms { get; } = new();
        public int SmsAttempts { get; private set; }
        public bool ThrowOnSend { get; set; }

        public Task SendSmsAsync(string phoneNumber, string message, NotificationSendContext? context = null)
        {
            SmsAttempts++;
            if (ThrowOnSend) throw new InvalidOperationException("simulated sms failure");
            Sms.Add((phoneNumber, message, context));
            return Task.CompletedTask;
        }

        public Task SendEmailAsync(string email, string subject, string body, NotificationSendContext? context = null)
            => Task.CompletedTask;
    }

    private MedicationNotificationBatchingService Service(RecordingNotificationService notifications)
        => new(_db, notifications);

    // ------------------------------------------------------------- بذرکاری

    private CareRecipient SeedRecipient(string firstName, string lastName)
    {
        var recipient = new CareRecipient
        {
            FirstName = firstName,
            LastName = lastName,
            DateOfBirth = new DateTime(1950, 1, 1),
        };
        _db.CareRecipients.Add(recipient);
        _db.SaveChanges();
        return recipient;
    }

    private PatientNotificationProfile AddProfile(
        int careRecipientId,
        bool batchingEnabled = true,
        bool isEnabled = true,
        int? windowMinutes = null,
        int? delayMinutes = null,
        string? template = null)
    {
        var profile = new PatientNotificationProfile
        {
            CareRecipientId = careRecipientId,
            IsEnabled = isEnabled,
            MedicationBatchingEnabled = batchingEnabled,
            MedicationBatchingWindowMinutes = windowMinutes,
            MedicationBatchingDelayMinutes = delayMinutes,
            MedicationBatchingTemplate = template,
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.PatientNotificationProfiles.Add(profile);
        _db.SaveChanges();
        return profile;
    }

    private PatientMedication AddMedication(
        int careRecipientId,
        string name,
        bool isPaused = false,
        DateTime? endDate = null)
    {
        var medication = new PatientMedication
        {
            CareRecipientId = careRecipientId,
            Name = name,
            Form = "Tablet",
            Dosage = "500mg",
            Route = "Oral",
            FrequencyType = MedicationFrequencyType.Daily,
            StartDate = DateTime.UtcNow.AddDays(-10),
            EndDate = endDate,
            IsPaused = isPaused,
        };
        _db.PatientMedications.Add(medication);
        _db.SaveChanges();
        return medication;
    }

    private MedicationNotificationRecord AddRecord(
        int patientMedicationId,
        DateTime scheduledSendAtUtc,
        bool isGlobalRule = true,
        string? phone = "09120000000",
        ServiceNotificationChannel channel = ServiceNotificationChannel.Sms,
        ServiceNotificationStatus status = ServiceNotificationStatus.Scheduled,
        ServiceNotificationRecipientType recipientType = ServiceNotificationRecipientType.Patient,
        string? recipientUserId = null,
        string displayName = "بیمار",
        string? eventKey = null)
    {
        var record = new MedicationNotificationRecord
        {
            PatientMedicationId = patientMedicationId,
            Title = "هشدار دارو",
            Message = "زمان مصرف دارو",
            RecipientType = recipientType,
            RecipientUserId = recipientUserId,
            RecipientDisplayName = displayName,
            RecipientPhoneNumber = phone,
            Channel = channel,
            Status = status,
            EventKey = eventKey ?? NotificationEventKeys.MedicationNotification,
            IsGlobalRule = isGlobalRule,
            ScheduledSendAt = scheduledSendAtUtc,
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.MedicationNotificationRecords.Add(record);
        _db.SaveChanges();
        return record;
    }

    private Task<MedicationNotificationRecord?> ReloadRecordAsync(int id) =>
        _db.MedicationNotificationRecords.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id);

    private Task<List<MedicationNotificationBatch>> BatchesAsync() =>
        _db.MedicationNotificationBatches.AsNoTracking().OrderBy(b => b.Id).ToListAsync();

    // ================================================== تجمیع پایه

    [Fact]
    public async Task Batching_MergesSameSlotSmsIntoSingleMessage()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("علی", "محمدی");
        AddProfile(recipient.Id);

        var medA = AddMedication(recipient.Id, "آسپرین");
        var medB = AddMedication(recipient.Id, "متوپرولول");
        var recA = AddRecord(medA.Id, slot);
        var recB = AddRecord(medB.Id, slot);

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(1, sent);
        Assert.Single(notifications.Sms);
        var message = notifications.Sms[0].Message;
        Assert.Contains("آسپرین", message);
        Assert.Contains("متوپرولول", message);

        var batches = await BatchesAsync();
        Assert.Single(batches);
        Assert.Equal(2, batches[0].MedicationCount);
        Assert.Equal(ServiceNotificationStatus.Sent, batches[0].Status);

        var reloadedA = await ReloadRecordAsync(recA.Id);
        var reloadedB = await ReloadRecordAsync(recB.Id);
        Assert.Equal(batches[0].Id, reloadedA!.BatchId);
        Assert.Equal(batches[0].Id, reloadedB!.BatchId);
        Assert.Equal(ServiceNotificationStatus.Sent, reloadedA.Status);
        Assert.Equal(ServiceNotificationStatus.Sent, reloadedB.Status);
    }

    [Fact]
    public async Task Batching_MessageContainsMedicationNameAndTime()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("زهرا", "کریمی");
        AddProfile(recipient.Id);
        var med = AddMedication(recipient.Id, "لوزارتان");
        AddRecord(med.Id, slot);

        var notifications = new RecordingNotificationService();
        await Service(notifications).ProcessDueBatchesAsync();

        var message = Assert.Single(notifications.Sms).Message;
        Assert.Contains("لوزارتان", message);
        Assert.Matches(@"ساعت \d{2}:\d{2}", message);
        Assert.Contains("زهرا", message);
    }

    // ================================================== ضدتکرار

    [Fact]
    public async Task Batching_SecondRunDoesNotResend()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("مریم", "حسینی");
        AddProfile(recipient.Id);
        var medA = AddMedication(recipient.Id, "آسپرین");
        var medB = AddMedication(recipient.Id, "امپرازول");
        AddRecord(medA.Id, slot);
        AddRecord(medB.Id, slot);

        var notifications = new RecordingNotificationService();
        var service = Service(notifications);

        var first = await service.ProcessDueBatchesAsync();
        var second = await service.ProcessDueBatchesAsync();

        Assert.Equal(1, first);
        Assert.Equal(0, second);
        Assert.Single(notifications.Sms);
        Assert.Single(await BatchesAsync());
    }

    [Fact]
    public async Task Batching_SkipsResendWhenBatchAlreadyClaimed()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("حسن", "رضایی");
        AddProfile(recipient.Id);
        var med = AddMedication(recipient.Id, "آتورواستاتین");
        var record = AddRecord(med.Id, slot);

        var notifications = new RecordingNotificationService();
        var service = Service(notifications);

        // اجرای نخست: تصاحب تجمیع و ارسال پیامک.
        await service.ProcessDueBatchesAsync();
        Assert.Single(notifications.Sms);

        // شبیه‌سازی ورود دوبارهٔ همان رکورد به صف (مثلاً Worker هم‌زمان که کمی دیرتر اجرا شد)
        // در حالی که تجمیع مشابه قبلاً ساخته شده است.
        _db.ChangeTracker.Clear();
        var entity = await _db.MedicationNotificationRecords.FirstAsync(r => r.Id == record.Id);
        entity.BatchId = null;
        entity.Status = ServiceNotificationStatus.Scheduled;
        await _db.SaveChangesAsync();

        var sent = await service.ProcessDueBatchesAsync();

        // پیامک تکراری ارسال نشد و رکورد صرفاً به تجمیع موجود متصل شد.
        Assert.Equal(0, sent);
        Assert.Single(notifications.Sms);
        var batch = Assert.Single(await BatchesAsync());
        var reloaded = await ReloadRecordAsync(record.Id);
        Assert.Equal(batch.Id, reloaded!.BatchId);
    }

    // ================================================== تفکیک گیرندگان

    [Fact]
    public async Task Batching_SeparatesDistinctRecipients()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("سارا", "احمدی");
        AddProfile(recipient.Id);
        var med = AddMedication(recipient.Id, "آسپرین");

        AddRecord(med.Id, slot, phone: "09121111111",
            recipientType: ServiceNotificationRecipientType.Patient, displayName: "بیمار");
        AddRecord(med.Id, slot, phone: "09122222222",
            recipientType: ServiceNotificationRecipientType.PatientFamily, displayName: "همراه");

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(2, sent);
        Assert.Equal(2, notifications.Sms.Count);
        Assert.Equal(2, (await BatchesAsync()).Count);
    }

    [Fact]
    public async Task Batching_SeparatesDistinctSlots()
    {
        var now = DateTime.UtcNow;
        var recipient = SeedRecipient("نرگس", "موسوی");
        AddProfile(recipient.Id);
        var med = AddMedication(recipient.Id, "آسپرین");

        AddRecord(med.Id, now.AddHours(-4));
        AddRecord(med.Id, now.AddHours(-2));

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(2, sent);
        Assert.Equal(2, notifications.Sms.Count);
    }

    // ================================================== فیلتر واجدین شرط

    [Fact]
    public async Task Batching_IncludesSpecificRuleRecords()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("فاطمه", "نوری");
        AddProfile(recipient.Id);

        var medA = AddMedication(recipient.Id, "آسپرین");
        var medB = AddMedication(recipient.Id, "متوپرولول");
        var specificA = AddRecord(medA.Id, slot, isGlobalRule: false);
        var specificB = AddRecord(medB.Id, slot, isGlobalRule: false);

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(1, sent);
        var message = Assert.Single(notifications.Sms).Message;
        Assert.Contains("آسپرین", message);
        Assert.Contains("متوپرولول", message);

        var batch = Assert.Single(await BatchesAsync());
        Assert.Equal(batch.Id, (await ReloadRecordAsync(specificA.Id))!.BatchId);
        Assert.Equal(batch.Id, (await ReloadRecordAsync(specificB.Id))!.BatchId);
    }

    [Fact]
    public async Task Batching_MergesEventDrivenMissedDoseAlerts()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("حمید", "رستمی");
        AddProfile(recipient.Id);

        var medA = AddMedication(recipient.Id, "آسپرین");
        var medB = AddMedication(recipient.Id, "متوپرولول");
        var recA = AddRecord(medA.Id, slot, isGlobalRule: false,
            eventKey: NotificationEventKeys.MedicationMissedDose);
        var recB = AddRecord(medB.Id, slot, isGlobalRule: false,
            eventKey: NotificationEventKeys.MedicationMissedDose);

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(1, sent);
        var batch = Assert.Single(await BatchesAsync());
        Assert.Equal(NotificationEventKeys.MedicationMissedDose, batch.EventKey);
        Assert.Equal(batch.Id, (await ReloadRecordAsync(recA.Id))!.BatchId);
        Assert.Equal(batch.Id, (await ReloadRecordAsync(recB.Id))!.BatchId);
    }

    [Fact]
    public async Task Batching_KeepsDistinctEventTypesSeparate()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("سعید", "کاظمی");
        AddProfile(recipient.Id);

        var medA = AddMedication(recipient.Id, "آسپرین");
        var medB = AddMedication(recipient.Id, "متوپرولول");
        AddRecord(medA.Id, slot, eventKey: NotificationEventKeys.MedicationNotification);
        AddRecord(medB.Id, slot, eventKey: NotificationEventKeys.MedicationMissedDose);

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(2, sent);
        Assert.Equal(2, notifications.Sms.Count);
        var batches = await BatchesAsync();
        Assert.Equal(2, batches.Count);
        Assert.Contains(batches, b => b.EventKey == NotificationEventKeys.MedicationNotification);
        Assert.Contains(batches, b => b.EventKey == NotificationEventKeys.MedicationMissedDose);
    }

    [Fact]
    public async Task Batching_ExcludesPausedAndEndedMedications()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("کاظم", "شریفی");
        AddProfile(recipient.Id);

        var active = AddMedication(recipient.Id, "آسپرین");
        var paused = AddMedication(recipient.Id, "متوپرولول", isPaused: true);
        var ended = AddMedication(recipient.Id, "امپرازول", endDate: now.AddDays(-1));

        var activeRecord = AddRecord(active.Id, slot);
        var pausedRecord = AddRecord(paused.Id, slot);
        var endedRecord = AddRecord(ended.Id, slot);

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(1, sent);
        var message = Assert.Single(notifications.Sms).Message;
        Assert.Contains("آسپرین", message);
        Assert.DoesNotContain("متوپرولول", message);
        Assert.DoesNotContain("امپرازول", message);

        Assert.Null((await ReloadRecordAsync(pausedRecord.Id))!.BatchId);
        Assert.Null((await ReloadRecordAsync(endedRecord.Id))!.BatchId);
        Assert.NotNull((await ReloadRecordAsync(activeRecord.Id))!.BatchId);
    }

    [Fact]
    public async Task Batching_IgnoresNonSmsAndAlreadyHandledRecords()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("لیلا", "صادقی");
        AddProfile(recipient.Id);
        var med = AddMedication(recipient.Id, "آسپرین");

        AddRecord(med.Id, slot, channel: ServiceNotificationChannel.Email);
        AddRecord(med.Id, slot, status: ServiceNotificationStatus.Sent);

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(0, sent);
        Assert.Empty(notifications.Sms);
    }

    // ================================================== تأخیر ارسال

    [Fact]
    public async Task Batching_RespectsDelayBeforeSending()
    {
        var now = DateTime.UtcNow;
        var recipient = SeedRecipient("بهرام", "قاسمی");
        AddProfile(recipient.Id, delayMinutes: 120);
        var med = AddMedication(recipient.Id, "آسپرین");
        AddRecord(med.Id, now.AddMinutes(-5));

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(0, sent);
        Assert.Empty(notifications.Sms);
        Assert.Empty(await BatchesAsync());
    }

    // ================================================== حالت غیرفعال

    [Fact]
    public async Task Batching_DoesNothingWhenDisabled()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("رامش", "ایزدی");
        AddProfile(recipient.Id, batchingEnabled: false);
        var med = AddMedication(recipient.Id, "آسپرین");
        var record = AddRecord(med.Id, slot);

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(0, sent);
        Assert.Empty(notifications.Sms);
        var reloaded = await ReloadRecordAsync(record.Id);
        Assert.Null(reloaded!.BatchId);
        Assert.Equal(ServiceNotificationStatus.Scheduled, reloaded.Status);
    }

    [Fact]
    public async Task Batching_DoesNothingWhenProfileDisabled()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("پروین", "مهدوی");
        AddProfile(recipient.Id, batchingEnabled: true, isEnabled: false);
        var med = AddMedication(recipient.Id, "آسپرین");
        AddRecord(med.Id, slot);

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(0, sent);
        Assert.Empty(notifications.Sms);
    }

    // ================================================== قالب سفارشی

    [Fact]
    public async Task Batching_UsesCustomTemplate()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("شیرین", "فرهادی");
        AddProfile(recipient.Id, template: "سلام {PatientName}، یادآوری دارو:\n{MedicationList}");
        var med = AddMedication(recipient.Id, "آسپرین");
        AddRecord(med.Id, slot);

        var notifications = new RecordingNotificationService();
        await Service(notifications).ProcessDueBatchesAsync();

        var message = Assert.Single(notifications.Sms).Message;
        Assert.StartsWith("سلام شیرین", message);
        Assert.Contains("آسپرین", message);
    }

    // ================================================== شمارهٔ نامعتبر

    [Fact]
    public async Task Batching_MarksRecordFailedWhenPhoneMissing()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("وحید", "جعفری");
        AddProfile(recipient.Id);
        var med = AddMedication(recipient.Id, "آسپرین");
        var record = AddRecord(med.Id, slot, phone: null);

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(0, sent);
        Assert.Empty(notifications.Sms);
        var reloaded = await ReloadRecordAsync(record.Id);
        Assert.Equal(ServiceNotificationStatus.Failed, reloaded!.Status);
        Assert.Null(reloaded.BatchId);
    }

    // ================================================== تاریخچهٔ مستقل + پیوند

    [Fact]
    public async Task Batching_LinksEveryMedicationHistoryBeforeSending()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("مرتضی", "اکبری");
        AddProfile(recipient.Id);

        var records = new List<MedicationNotificationRecord>();
        for (var i = 0; i < 3; i++)
        {
            var med = AddMedication(recipient.Id, $"دارو-{i}");
            records.Add(AddRecord(med.Id, slot));
        }

        var notifications = new RecordingNotificationService();
        await Service(notifications).ProcessDueBatchesAsync();

        var batch = Assert.Single(await BatchesAsync());
        Assert.Equal(3, batch.MedicationCount);
        foreach (var record in records)
        {
            var reloaded = await ReloadRecordAsync(record.Id);
            Assert.Equal(batch.Id, reloaded!.BatchId);
            Assert.Equal(ServiceNotificationStatus.Sent, reloaded.Status);
        }
    }

    [Fact]
    public async Task Batching_PersistsHistoryWhenSmsFails()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("نازنین", "توکلی");
        AddProfile(recipient.Id);
        var med = AddMedication(recipient.Id, "آسپرین");
        var record = AddRecord(med.Id, slot);

        var notifications = new RecordingNotificationService { ThrowOnSend = true };
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(0, sent);
        Assert.Equal(1, notifications.SmsAttempts);

        var batch = Assert.Single(await BatchesAsync());
        Assert.Equal(ServiceNotificationStatus.Failed, batch.Status);
        var reloaded = await ReloadRecordAsync(record.Id);
        Assert.Equal(batch.Id, reloaded!.BatchId);
        Assert.Equal(ServiceNotificationStatus.Failed, reloaded.Status);
    }

    // ================================================== محدودیت طول پیام

    [Fact]
    public async Task Batching_KeepsSmsWithinLengthLimit()
    {
        var now = DateTime.UtcNow;
        var slot = now.AddHours(-2);
        var recipient = SeedRecipient("امیر", "نجفی");
        AddProfile(recipient.Id);

        for (var i = 0; i < 30; i++)
        {
            var med = AddMedication(recipient.Id, $"داروی شماره {i} با نام بسیار طولانی آزمایشی");
            AddRecord(med.Id, slot);
        }

        var notifications = new RecordingNotificationService();
        var sent = await Service(notifications).ProcessDueBatchesAsync();

        Assert.Equal(1, sent);
        var message = Assert.Single(notifications.Sms).Message;
        Assert.True(message.Length <= MedicationNotificationBatchingService.MaxBatchSmsLength,
            $"length={message.Length}");
        Assert.Contains("داروی دیگر", message);
    }
}
