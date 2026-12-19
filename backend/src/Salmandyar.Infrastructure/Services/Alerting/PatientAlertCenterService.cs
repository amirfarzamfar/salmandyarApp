using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Medications;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Application.Services.Medications;
using Salmandyar.Application.Services.Users;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Infrastructure.Services.Organizations;
using MedicationNotificationRecord = Salmandyar.Domain.Entities.Medications.MedicationNotificationRecord;
using NotificationDeliveryLog = Salmandyar.Domain.Entities.NotificationDeliveryLog;
using ServiceNotificationChannel = Salmandyar.Domain.Entities.ServiceNotificationChannel;
using ServiceNotificationRecord = Salmandyar.Domain.Entities.ServiceNotificationRecord;
using ServiceNotificationStatus = Salmandyar.Domain.Entities.ServiceNotificationStatus;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>
/// سرویس پرس‌وجو/فرمان «مرکز مدیریت هشدار و ارتباطات بیمار».
/// تمام خواندن/نوشتن‌ها با ایزوله‌سازی سازمانی (<see cref="OrganizationScopeExtensions.VisibleCareRecipientIds"/>)
/// و ثبت AuditLog برای تغییرات قاعده/گیرنده/محدوده انجام می‌شود.
/// </summary>
public class PatientAlertCenterService : IPatientAlertCenterService
{
    private const string AuditEntityRule = "PatientAlertRule";
    private const string AuditEntityRecipient = "PatientAlertRecipient";
    private const string AuditEntityBaseline = "PatientBaselineRange";
    private const string AuditEntityProfile = "PatientNotificationProfile";
    private const string AuditEntityAssignment = "PatientAlertTemplateAssignment";

    private static readonly JsonSerializerOptions MedicationNotificationJsonOptions = new(JsonSerializerDefaults.Web);

    private readonly ApplicationDbContext _db;
    private readonly ITenantContext _tenant;
    private readonly IAlertRuleResolver _resolver;
    private readonly IAuditLogService _audit;
    private readonly IMedicationNotificationDispatcher _medicationNotificationDispatcher;
    private readonly IMedicationNotificationComposer _recipientComposer;

    public PatientAlertCenterService(
        ApplicationDbContext db,
        ITenantContext tenant,
        IAlertRuleResolver resolver,
        IAuditLogService audit,
        IMedicationNotificationDispatcher medicationNotificationDispatcher,
        IMedicationNotificationComposer recipientComposer)
    {
        _db = db;
        _tenant = tenant;
        _resolver = resolver;
        _audit = audit;
        _medicationNotificationDispatcher = medicationNotificationDispatcher;
        _recipientComposer = recipientComposer;
    }

    // ======================= نمای کلی / پروفایل =======================

    public async Task<AlertCenterOverviewDto> GetOverviewAsync(int patientId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var profile = await _db.PatientNotificationProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CareRecipientId == patientId, ct);

        var dto = new AlertCenterOverviewDto
        {
            CareRecipientId = patientId,
            ProfileExists = profile is not null,
            IsEnabled = profile?.IsEnabled ?? false,
            InAppEnabled = profile?.InAppEnabled ?? true,
            SmsEnabled = profile?.SmsEnabled ?? true,
            EmailEnabled = profile?.EmailEnabled ?? true,
            ConsentStatus = profile?.ConsentStatus ?? AlertConsentStatus.Unknown
        };

        if (profile is not null)
        {
            dto.ActiveRuleCount = await _db.PatientAlertRules.AsNoTracking()
                .CountAsync(r => r.ProfileId == profile.Id && r.IsActive, ct);
            dto.AssignedTemplateCount = await _db.PatientAlertTemplateAssignments.AsNoTracking()
                .CountAsync(a => a.ProfileId == profile.Id && a.IsActive, ct);
            dto.ActiveRecipientCount = await _db.PatientAlertRecipients.AsNoTracking()
                .CountAsync(r => r.ProfileId == profile.Id && r.IsActive, ct);
            dto.ActiveVitalSignRuleCount = await _db.PatientAlertRules.AsNoTracking()
                .CountAsync(r => r.ProfileId == profile.Id && r.IsActive
                                 && r.SourceType == AlertEventSourceType.VitalSign, ct);
            dto.GlobalMedicationNotificationsEnabled = profile.GlobalMedicationNotificationsEnabled;
        }

        // ---- شمارنده‌های یکپارچه: خدمات، دارو و وضعیت ارتباطی ----
        var channels = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        // اعلان‌های خدماتی بیمار (در انتظار ارسال)
        dto.ActiveServiceNotificationCount = await _db.ServiceNotificationRecords.AsNoTracking()
            .CountAsync(r => r.CareService.CareRecipientId == patientId
                             && r.Status == ServiceNotificationStatus.Scheduled, ct);

        // قواعد فعال اعلان دارو: قاعدهٔ عمومی بیمار + قواعد اختصاصی داروها
        var medicationRuleCount = 0;
        var globalCards = profile is null
            ? new List<MedicationNotificationDto>()
            : DeserializeMedicationNotifications(profile.GlobalMedicationNotificationsJson);
        if (dto.GlobalMedicationNotificationsEnabled)
        {
            medicationRuleCount += globalCards.Count;
            foreach (var card in globalCards)
            {
                foreach (var channel in ResolveMedicationCardChannels(card)) channels.Add(channel);
            }
        }

        var medicationJsonList = await _db.PatientMedications.AsNoTracking()
            .Where(m => m.CareRecipientId == patientId)
            .Select(m => m.NotificationsJson)
            .ToListAsync(ct);

        foreach (var json in medicationJsonList)
        {
            var cards = DeserializeMedicationNotifications(json);
            medicationRuleCount += cards.Count;
            foreach (var card in cards)
            {
                foreach (var channel in ResolveMedicationCardChannels(card)) channels.Add(channel);
            }
        }

        dto.ActiveMedicationNotificationCount = medicationRuleCount;

        // کانال‌های ارتباطی درگیر: قواعد هشدار، گیرندگان، اعلان دارو و اعلان خدمات
        if (profile is not null)
        {
            var ruleChannels = await _db.PatientAlertRules.AsNoTracking()
                .Where(r => r.ProfileId == profile.Id && r.IsActive)
                .Select(r => r.ChannelsCsv)
                .ToListAsync(ct);
            foreach (var csv in ruleChannels)
            {
                foreach (var channel in AlertingHelpers.ParseChannels(csv)) channels.Add(channel.ToString());
            }

            var recipientChannels = await _db.PatientAlertRecipients.AsNoTracking()
                .Where(r => r.ProfileId == profile.Id && r.IsActive)
                .Select(r => r.AllowedChannelsCsv)
                .ToListAsync(ct);
            foreach (var csv in recipientChannels)
            {
                foreach (var channel in AlertingHelpers.ParseChannels(csv)) channels.Add(channel.ToString());
            }
        }

        var serviceChannels = await _db.ServiceNotificationRecords.AsNoTracking()
            .Where(r => r.CareService.CareRecipientId == patientId
                        && r.Status == ServiceNotificationStatus.Scheduled)
            .Select(r => r.Channel)
            .Distinct()
            .ToListAsync(ct);
        foreach (var channel in serviceChannels) channels.Add(channel.ToString());

        dto.CommunicationChannels = channels.OrderBy(x => x, StringComparer.Ordinal).ToList();

        var hasAnyRule = dto.ActiveRuleCount > 0 || dto.ActiveMedicationNotificationCount > 0
            || dto.ActiveServiceNotificationCount > 0;
        if (profile is null || (!hasAnyRule && dto.ActiveRecipientCount == 0))
        {
            dto.CommunicationStatus = "unconfigured";
        }
        else if (!dto.IsEnabled)
        {
            dto.CommunicationStatus = "disabled";
        }
        else if (hasAnyRule && dto.ActiveRecipientCount > 0)
        {
            dto.CommunicationStatus = "configured";
        }
        else
        {
            dto.CommunicationStatus = "partial";
        }

        dto.OpenEventCount = await _db.AlertEvents.AsNoTracking()
            .CountAsync(e => e.CareRecipientId == patientId
                             && (e.Status == AlertEventStatus.Open || e.Status == AlertEventStatus.Escalated), ct);

        var recentEvents = await _db.AlertEvents.AsNoTracking()
            .Where(e => e.CareRecipientId == patientId)
            .OrderByDescending(e => e.TriggeredAtUtc)
            .Take(10)
            .ToListAsync(ct);
        dto.RecentEvents = recentEvents.Select(ToEventDto).ToList();

        var recentDeliveries = await _db.NotificationDeliveries.AsNoTracking()
            .Where(d => d.CareRecipientId == patientId)
            .OrderByDescending(d => d.CreatedAtUtc)
            .Take(10)
            .ToListAsync(ct);
        dto.RecentDeliveries = recentDeliveries.Select(ToDeliveryDto).ToList();

        var resolved = await _resolver.ResolveAsync(patientId, ct);
        dto.Conflicts = resolved.Conflicts.Select(c => new AlertRuleConflictDto
        {
            SourceType = c.SourceType,
            MetricOrEventKey = c.MetricOrEventKey,
            Message = c.Message,
            Candidates = c.Candidates.Select(x => new AlertRuleConflictCandidateDto
            {
                Origin = x.Origin,
                Value = x.Value,
                Severity = x.Severity
            }).ToList()
        }).ToList();

        return dto;
    }

    public async Task<PatientNotificationProfileDto> GetProfileAsync(int patientId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var profile = await _db.PatientNotificationProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CareRecipientId == patientId, ct);

        if (profile is null)
        {
            return new PatientNotificationProfileDto
            {
                CareRecipientId = patientId,
                IsEnabled = false,
                InheritOrganizationSettings = true,
                InAppEnabled = true,
                SmsEnabled = true,
                EmailEnabled = true,
                ConsentStatus = AlertConsentStatus.Unknown
            };
        }

        var dto = new PatientNotificationProfileDto
        {
            CareRecipientId = patientId,
            IsEnabled = profile.IsEnabled,
            InheritOrganizationSettings = profile.InheritOrganizationSettings,
            InAppEnabled = profile.InAppEnabled,
            SmsEnabled = profile.SmsEnabled,
            EmailEnabled = profile.EmailEnabled,
            ConsentStatus = profile.ConsentStatus,
            Notes = profile.Notes,
            TemplateAssignments = await GetAssignmentsAsync(patientId, ct),
            BaselineRanges = await GetBaselineRangesAsync(patientId, ct)
        };

        return dto;
    }

    public async Task<PatientNotificationProfileDto> UpdateProfileAsync(
        int patientId, UpdateProfileRequest request, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var profile = await _db.PatientNotificationProfiles
            .FirstOrDefaultAsync(p => p.CareRecipientId == patientId, ct);

        if (profile is null)
        {
            profile = new PatientNotificationProfile
            {
                CareRecipientId = patientId,
                CreatedByUserId = actorUserId,
                CreatedAtUtc = DateTime.UtcNow
            };
            _db.PatientNotificationProfiles.Add(profile);
        }

        // به‌روزرسانی جزئی: فقط فیلدهایی که ارسال شده‌اند تغییر می‌کنند تا سوییچ
        // فعال/غیرفعال (که تنها isEnabled را می‌فرستد) رضایت/یادداشت را پاک نکند.
        if (request.IsEnabled.HasValue) profile.IsEnabled = request.IsEnabled.Value;
        if (request.InheritOrganizationSettings.HasValue)
            profile.InheritOrganizationSettings = request.InheritOrganizationSettings.Value;
        if (request.InAppEnabled.HasValue) profile.InAppEnabled = request.InAppEnabled.Value;
        if (request.SmsEnabled.HasValue) profile.SmsEnabled = request.SmsEnabled.Value;
        if (request.EmailEnabled.HasValue) profile.EmailEnabled = request.EmailEnabled.Value;
        if (request.ConsentStatus.HasValue) profile.ConsentStatus = request.ConsentStatus.Value;
        if (request.Notes is not null) profile.Notes = request.Notes;
        profile.UpdatedByUserId = actorUserId;
        profile.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Update", AuditEntityProfile, profile.Id.ToString(), patientId);

        return await GetProfileAsync(patientId, ct);
    }

    public async Task<EffectiveRulesResponseDto> GetEffectiveRulesAsync(int patientId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var resolved = await _resolver.ResolveAsync(patientId, ct);

        return new EffectiveRulesResponseDto
        {
            Rules = resolved.Rules.Select(r => new EffectiveRuleDto
            {
                Origin = r.Origin,
                RuleId = r.RuleId,
                TemplateItemId = r.TemplateItemId,
                TemplateName = r.TemplateName,
                Title = r.Title,
                SourceType = r.SourceType,
                EventKey = r.EventKey,
                Metric = r.Metric,
                ComparisonOperator = r.ComparisonOperator,
                ThresholdLow = r.ThresholdLow,
                ThresholdHigh = r.ThresholdHigh,
                Unit = r.Unit,
                Severity = r.Severity,
                SustainedMinutes = r.SustainedMinutes,
                ConfirmationCount = r.ConfirmationCount,
                CooldownMinutes = r.CooldownMinutes,
                Channels = r.Channels.Select(c => c.ToString()).ToList(),
                IsCriticalSafety = r.IsCriticalSafety
            }).ToList(),
            Conflicts = resolved.Conflicts.Select(c => new AlertRuleConflictDto
            {
                SourceType = c.SourceType,
                MetricOrEventKey = c.MetricOrEventKey,
                Message = c.Message,
                Candidates = c.Candidates.Select(x => new AlertRuleConflictCandidateDto
                {
                    Origin = x.Origin,
                    Value = x.Value,
                    Severity = x.Severity
                }).ToList()
            }).ToList()
        };
    }

    // ======================= تخصیص الگو =======================

    public async Task<List<AlertTemplateAssignmentDto>> GetAssignmentsAsync(int patientId, CancellationToken ct = default)
    {
        var profile = await _db.PatientNotificationProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CareRecipientId == patientId, ct);
        if (profile is null) return new List<AlertTemplateAssignmentDto>();

        var rows = await _db.PatientAlertTemplateAssignments.AsNoTracking()
            .Where(a => a.ProfileId == profile.Id)
            .OrderBy(a => a.Priority).ThenBy(a => a.Id)
            .Select(a => new
            {
                a.Id,
                a.TemplateId,
                a.IsActive,
                a.Priority,
                TemplateName = a.Template.Name,
                a.Template.Category,
                a.Template.Version
            })
            .ToListAsync(ct);

        return rows.Select(a => new AlertTemplateAssignmentDto
        {
            Id = a.Id,
            TemplateId = a.TemplateId,
            TemplateName = a.TemplateName,
            Category = a.Category,
            Priority = a.Priority,
            IsActive = a.IsActive,
            Version = a.Version
        }).ToList();
    }

    public async Task<AlertTemplateAssignmentDto> CreateAssignmentAsync(
        int patientId, CreateAssignmentRequest request, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var template = await _db.AlertRuleTemplates.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == request.TemplateId, ct)
            ?? throw new InvalidOperationException("الگوی انتخاب‌شده یافت نشد.");
        await EnsureTemplateVisibleAsync(template, ct);

        var profile = await GetOrCreateProfileAsync(patientId, actorUserId, ct);

        var assignment = new PatientAlertTemplateAssignment
        {
            ProfileId = profile.Id,
            TemplateId = template.Id,
            IsActive = true,
            Priority = request.Priority,
            AssignedByUserId = actorUserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        _db.PatientAlertTemplateAssignments.Add(assignment);
        await _db.SaveChangesAsync(ct);

        // هنگام تخصیص الگو، محدوده‌های پایهٔ بالینی مؤثر بیمار از قواعد شاخص‌های علائم حیاتی
        // همان الگو استخراج و — تنها برای شاخص‌هایی که قبلاً محدوده‌ای ندارند — ثبت می‌شوند.
        // محدوده‌های موجود (به‌ویژه موارد تأییدشدهٔ بالینی) هرگز بازنویسی نمی‌شوند.
        await SeedBaselineRangesFromTemplateAsync(profile, template.Id, template.Name, ct);

        await AuditAsync(actorUserId, "Create", AuditEntityAssignment, assignment.Id.ToString(), patientId);

        return new AlertTemplateAssignmentDto
        {
            Id = assignment.Id,
            TemplateId = template.Id,
            TemplateName = template.Name,
            Category = template.Category,
            Priority = assignment.Priority,
            IsActive = assignment.IsActive,
            Version = template.Version
        };
    }

    public async Task DeleteAssignmentAsync(int patientId, int id, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var assignment = await _db.PatientAlertTemplateAssignments
            .FirstOrDefaultAsync(a => a.Id == id && a.Profile.CareRecipientId == patientId, ct)
            ?? throw new InvalidOperationException("تخصیص الگو یافت نشد.");

        _db.PatientAlertTemplateAssignments.Remove(assignment);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Delete", AuditEntityAssignment, id.ToString(), patientId);
    }

    // ======================= قواعد بیمار =======================

    public async Task<List<PatientAlertRuleDto>> GetRulesAsync(int patientId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var rules = await _db.PatientAlertRules.AsNoTracking()
            .Where(r => r.CareRecipientId == patientId)
            .OrderBy(r => r.Title).ThenBy(r => r.Id)
            .ToListAsync(ct);

        return rules.Select(ToRuleDto).ToList();
    }

    public async Task<PatientAlertRuleDto> CreateRuleAsync(
        int patientId, SaveAlertRuleRequest request, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);
        var profile = await GetOrCreateProfileAsync(patientId, actorUserId, ct);

        var rule = new PatientAlertRule
        {
            ProfileId = profile.Id,
            CareRecipientId = patientId,
            CreatedByUserId = actorUserId,
            CreatedAtUtc = DateTime.UtcNow,
            ApprovalStatus = AlertApprovalStatus.Approved,
            ApprovedByUserId = actorUserId,
            ApprovedAtUtc = DateTime.UtcNow
        };

        ApplyRule(rule, request);
        _db.PatientAlertRules.Add(rule);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Create", AuditEntityRule, rule.Id.ToString(), patientId);

        return ToRuleDto(rule);
    }

    public async Task<PatientAlertRuleDto> UpdateRuleAsync(
        int patientId, int id, SaveAlertRuleRequest request, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var rule = await _db.PatientAlertRules
            .FirstOrDefaultAsync(r => r.Id == id && r.CareRecipientId == patientId, ct)
            ?? throw new InvalidOperationException("قاعده یافت نشد.");

        ApplyRule(rule, request);
        rule.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Update", AuditEntityRule, rule.Id.ToString(), patientId);

        return ToRuleDto(rule);
    }

    public async Task DeleteRuleAsync(int patientId, int id, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var rule = await _db.PatientAlertRules
            .FirstOrDefaultAsync(r => r.Id == id && r.CareRecipientId == patientId, ct)
            ?? throw new InvalidOperationException("قاعده یافت نشد.");

        _db.PatientAlertRules.Remove(rule);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Delete", AuditEntityRule, id.ToString(), patientId);
    }

    // ======================= گیرندگان =======================

    public async Task<List<PatientAlertRecipientDto>> GetRecipientsAsync(int patientId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        // برای بیماران بدون هیچ گیرندهٔ ثبت‌شده، گیرندگان پیش‌فرض (خود بیمار، سوپروایزرها و
        // مدیر ارشد/سوپرادمین) به‌صورت فعال ساخته می‌شوند تا ادمین تنها با تیک‌زدن/برداشتن تیک
        // ارسال پیام برای هرکدام را کنترل کند. تنها زمانی اجرا می‌شود که فهرست خالی باشد تا
        // هرگز با ویرایش‌های دستی کاربر (حذف/افزودن) تعارض پیدا نکند.
        await EnsureDefaultRecipientsAsync(patientId, ct);

        var recipients = await _db.PatientAlertRecipients.AsNoTracking()
            .Where(r => r.CareRecipientId == patientId)
            .OrderBy(r => r.Priority).ThenBy(r => r.Id)
            .ToListAsync(ct);

        return recipients.Select(ToRecipientDto).ToList();
    }

    public async Task<PatientAlertRecipientDto> CreateRecipientAsync(
        int patientId, SaveAlertRecipientRequest request, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);
        var profile = await GetOrCreateProfileAsync(patientId, actorUserId, ct);

        var recipient = new PatientAlertRecipient
        {
            ProfileId = profile.Id,
            CareRecipientId = patientId,
            CreatedAtUtc = DateTime.UtcNow
        };

        ApplyRecipient(recipient, request);
        _db.PatientAlertRecipients.Add(recipient);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Create", AuditEntityRecipient, recipient.Id.ToString(), patientId);

        return ToRecipientDto(recipient);
    }

    public async Task<PatientAlertRecipientDto> UpdateRecipientAsync(
        int patientId, int id, SaveAlertRecipientRequest request, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var recipient = await _db.PatientAlertRecipients
            .FirstOrDefaultAsync(r => r.Id == id && r.CareRecipientId == patientId, ct)
            ?? throw new InvalidOperationException("گیرنده یافت نشد.");

        ApplyRecipient(recipient, request);
        recipient.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Update", AuditEntityRecipient, recipient.Id.ToString(), patientId);

        return ToRecipientDto(recipient);
    }

    public async Task DeleteRecipientAsync(int patientId, int id, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var recipient = await _db.PatientAlertRecipients
            .FirstOrDefaultAsync(r => r.Id == id && r.CareRecipientId == patientId, ct)
            ?? throw new InvalidOperationException("گیرنده یافت نشد.");

        _db.PatientAlertRecipients.Remove(recipient);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Delete", AuditEntityRecipient, id.ToString(), patientId);
    }

    public async Task<ServiceNotificationRecipientCandidatesDto> GetRecipientCandidatesAsync(
        int patientId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);
        // همان منطق «ایجاد اعلان دارو (پیشرفته)»: بیمار، خانواده، پرستار مسئول/شیفت
        // جاری، مدیران/سوپروایزرها و مخاطبان سازمانی بیمار.
        return await _recipientComposer.GetRecipientCandidatesAsync(patientId, null, ct);
    }

    // ======================= محدوده‌های پایه/بحرانی =======================

    public async Task<List<PatientBaselineRangeDto>> GetBaselineRangesAsync(int patientId, CancellationToken ct = default)
    {
        var profile = await _db.PatientNotificationProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CareRecipientId == patientId, ct);
        if (profile is null) return new List<PatientBaselineRangeDto>();

        var ranges = await _db.PatientBaselineRanges.AsNoTracking()
            .Where(b => b.ProfileId == profile.Id)
            .OrderBy(b => b.Metric)
            .ToListAsync(ct);

        return ranges.Select(ToBaselineDto).ToList();
    }

    public async Task<List<PatientBaselineRangeDto>> UpdateBaselineRangesAsync(
        int patientId, List<PatientBaselineRangeDto> ranges, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);
        var profile = await GetOrCreateProfileAsync(patientId, actorUserId, ct);

        var existing = await _db.PatientBaselineRanges
            .Where(b => b.ProfileId == profile.Id)
            .ToListAsync(ct);

        // جایگزینی کامل: ردیف‌هایی که در درخواست نیستند (در پنل حذف شده‌اند) حذف می‌شوند؛
        // در غیر این صورت حذف/پاک‌کردن محدوده‌ها در سرور ذخیره نمی‌شد و پس از بازخوانی برمی‌گشت.
        var incomingKeys = ranges
            .Select(r => BaselineKey(r.Metric, r.MeasurementType))
            .ToHashSet();
        var stale = existing
            .Where(b => !incomingKeys.Contains(BaselineKey(b.Metric, b.MeasurementType)))
            .ToList();
        if (stale.Count > 0)
        {
            _db.PatientBaselineRanges.RemoveRange(stale);
            foreach (var removed in stale)
            {
                await AuditAsync(actorUserId, "Delete", AuditEntityBaseline, removed.Id.ToString(), patientId);
            }
        }

        foreach (var dto in ranges)
        {
            // تغییر حدود بحرانی ایمنی هرگز بدون تأیید بالینی صریح پذیرفته نمی‌شود.
            if ((dto.CriticalLower.HasValue || dto.CriticalUpper.HasValue) && !dto.IsClinicallyApproved)
            {
                throw new InvalidOperationException(
                    "تغییر حدود بحرانی ایمنی نیازمند تأیید بالینی صریح است.");
            }

            var range = existing.FirstOrDefault(b =>
                b.Metric == dto.Metric &&
                string.Equals(b.MeasurementType, dto.MeasurementType, StringComparison.OrdinalIgnoreCase));

            if (range is null)
            {
                range = new PatientBaselineRange
                {
                    ProfileId = profile.Id,
                    CareRecipientId = patientId,
                    Metric = dto.Metric,
                    MeasurementType = dto.MeasurementType,
                    CreatedAtUtc = DateTime.UtcNow
                };
                _db.PatientBaselineRanges.Add(range);
            }

            range.Unit = dto.Unit;
            range.TargetLower = dto.TargetLower;
            range.TargetUpper = dto.TargetUpper;
            range.AlertLower = dto.AlertLower;
            range.AlertUpper = dto.AlertUpper;
            range.CriticalLower = dto.CriticalLower;
            range.CriticalUpper = dto.CriticalUpper;
            range.BaselineValue = dto.BaselineValue;
            range.Notes = dto.Notes;
            range.UpdatedAtUtc = DateTime.UtcNow;

            if (dto.IsClinicallyApproved)
            {
                range.IsClinicallyApproved = true;
                range.ApprovedByUserId = actorUserId;
                range.ApprovedAtUtc = DateTime.UtcNow;
            }

            await AuditAsync(actorUserId, "Update", AuditEntityBaseline,
                range.Id == 0 ? patientId.ToString() : range.Id.ToString(), patientId);
        }

        await _db.SaveChangesAsync(ct);
        return await GetBaselineRangesAsync(patientId, ct);
    }

    // ======================= قاعدهٔ عمومی اعلان دارو =======================

    public async Task<GlobalMedicationNotificationRuleDto> GetGlobalMedicationNotificationsAsync(
        int patientId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var profile = await _db.PatientNotificationProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CareRecipientId == patientId, ct);

        return new GlobalMedicationNotificationRuleDto
        {
            CareRecipientId = patientId,
            IsEnabled = profile?.GlobalMedicationNotificationsEnabled ?? false,
            Notifications = DeserializeMedicationNotifications(profile?.GlobalMedicationNotificationsJson),
            GracePeriodMinutes = profile?.GlobalMedicationGracePeriodMinutes,
            BatchingEnabled = profile?.MedicationBatchingEnabled ?? false,
            BatchingWindowMinutes = profile?.MedicationBatchingWindowMinutes,
            BatchingDelayMinutes = profile?.MedicationBatchingDelayMinutes,
            BatchingTemplate = profile?.MedicationBatchingTemplate
        };
    }

    public async Task<GlobalMedicationNotificationRuleDto> UpdateGlobalMedicationNotificationsAsync(
        int patientId, GlobalMedicationNotificationRuleDto request, string? actorUserId, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var profile = await GetOrCreateProfileAsync(patientId, actorUserId, ct);

        var cards = request.Notifications?.Where(n => n is not null).ToList() ?? new List<MedicationNotificationDto>();

        profile.GlobalMedicationNotificationsEnabled = request.IsEnabled;
        profile.GlobalMedicationGracePeriodMinutes =
            request.GracePeriodMinutes is > 0 ? request.GracePeriodMinutes.Value : null;
        profile.GlobalMedicationNotificationsJson = cards.Count > 0
            ? JsonSerializer.Serialize(cards, MedicationNotificationJsonOptions)
            : null;

        // تنظیمات تجمیع پیامک هشدار دارو (Medication Notification Batching).
        profile.MedicationBatchingEnabled = request.BatchingEnabled;
        profile.MedicationBatchingWindowMinutes =
            request.BatchingWindowMinutes is > 0 ? request.BatchingWindowMinutes.Value : null;
        profile.MedicationBatchingDelayMinutes =
            request.BatchingDelayMinutes is > 0 ? request.BatchingDelayMinutes.Value : null;
        profile.MedicationBatchingTemplate = string.IsNullOrWhiteSpace(request.BatchingTemplate)
            ? null
            : request.BatchingTemplate.Trim();

        profile.UpdatedByUserId = actorUserId;
        profile.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        // پس از ذخیرهٔ قاعدهٔ عمومی، آن را برای همهٔ داروهای موجود بیمار نیز اعمال می‌کنیم تا
        // صرفِ «تنظیم قاعده» بدون نیاز به ذخیرهٔ دوبارهٔ هر دارو، اعلان‌ها (پیامک/ایمیل/داخل‌برنامه)
        // را برای داروهای فعلی زمان‌بندی/ارسال کند. اولویت قاعدهٔ اختصاصی هر دارو محفوظ می‌ماند
        // (Dispatcher خودش کارت‌های عمومیِ نبودِ معادلِ اختصاصی را اضافه می‌کند و اعلان تکراری نمی‌سازد).
        if (request.IsEnabled)
        {
            var medicationIds = await _db.PatientMedications.AsNoTracking()
                .Where(m => m.CareRecipientId == patientId)
                .Select(m => m.Id)
                .ToListAsync(ct);

            foreach (var medicationId in medicationIds)
            {
                try
                {
                    await _medicationNotificationDispatcher.DispatchAsync(
                        medicationId,
                        Array.Empty<MedicationNotificationDto>(),
                        actorUserId,
                        ct);
                }
                catch
                {
                    // عدم موفقیت در زمان‌بندی یک دارو نباید ذخیرهٔ قاعده را تحت تأثیر قرار دهد.
                }
            }
        }

        await AuditAsync(actorUserId, "UpdateGlobalMedicationNotifications", AuditEntityProfile,
            profile.Id.ToString(), patientId);

        return new GlobalMedicationNotificationRuleDto
        {
            CareRecipientId = patientId,
            IsEnabled = profile.GlobalMedicationNotificationsEnabled,
            Notifications = DeserializeMedicationNotifications(profile.GlobalMedicationNotificationsJson),
            GracePeriodMinutes = profile.GlobalMedicationGracePeriodMinutes,
            BatchingEnabled = profile.MedicationBatchingEnabled,
            BatchingWindowMinutes = profile.MedicationBatchingWindowMinutes,
            BatchingDelayMinutes = profile.MedicationBatchingDelayMinutes,
            BatchingTemplate = profile.MedicationBatchingTemplate
        };
    }

    // ======================= رویدادها / تحویل‌ها =======================

    public async Task<List<AlertEventDto>> GetEventsAsync(
        int patientId, AlertEventStatus? status, int take, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var query = _db.AlertEvents.AsNoTracking().Where(e => e.CareRecipientId == patientId);
        if (status.HasValue) query = query.Where(e => e.Status == status.Value);

        var events = await query
            .OrderByDescending(e => e.TriggeredAtUtc)
            .Take(Math.Clamp(take, 1, 200))
            .ToListAsync(ct);

        return events.Select(ToEventDto).ToList();
    }

    public async Task<AlertEventDto> AcknowledgeEventAsync(
        int patientId, long eventId, AcknowledgeEventRequest request, string? actorUserId, string? actorName,
        CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var alertEvent = await _db.AlertEvents
            .FirstOrDefaultAsync(e => e.Id == eventId && e.CareRecipientId == patientId, ct)
            ?? throw new InvalidOperationException("رویداد هشدار یافت نشد.");

        var now = DateTime.UtcNow;
        alertEvent.Status = AlertEventStatus.Acknowledged;
        alertEvent.AcknowledgedAtUtc = now;
        alertEvent.AcknowledgedByUserId = actorUserId;

        _db.AlertAcknowledgements.Add(new AlertAcknowledgement
        {
            AlertEventId = alertEvent.Id,
            UserId = actorUserId ?? string.Empty,
            UserName = actorName,
            Level = alertEvent.EscalationLevel,
            Note = request.Note,
            AcknowledgedAtUtc = now
        });

        await _db.SaveChangesAsync(ct);
        return ToEventDto(alertEvent);
    }

    public async Task<List<AlertDeliveryDto>> GetDeliveriesAsync(int patientId, int take, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);

        var deliveries = await _db.NotificationDeliveries.AsNoTracking()
            .Where(d => d.CareRecipientId == patientId)
            .OrderByDescending(d => d.CreatedAtUtc)
            .Take(Math.Clamp(take, 1, 200))
            .Include(d => d.Attempts)
            .ToListAsync(ct);

        return deliveries.Select(ToDeliveryDto).ToList();
    }

    // ======================= تاریخچهٔ یکپارچه =======================

    /// <summary>کلید رویداد پیام‌های خانواده در صف Outbox؛ برای تفکیک از ارسال‌های مستقل.</summary>
    private const string FamilyMessageEventKey = "family_message";

    /// <summary>
    /// تاریخچهٔ یکپارچهٔ همهٔ اعلان‌های بیمار. این متد فقط می‌خواند و صرفاً داده‌های
    /// موجود را ادغام می‌کند؛ هیچ اعلانی دوباره ساخته یا ارسال نمی‌شود.
    /// </summary>
    public async Task<List<UnifiedHistoryItemDto>> GetUnifiedHistoryAsync(
        int patientId, int take, CancellationToken ct = default)
    {
        await EnsureVisibleAsync(patientId, ct);
        var limit = Math.Clamp(take, 1, 200);

        // ۱) هشدارهای موتور به همراه تحویل‌های هر رویداد (منابع: علائم حیاتی/دارو/برنامه مراقبتی/سفارشی).
        var events = await _db.AlertEvents.AsNoTracking()
            .Where(e => e.CareRecipientId == patientId)
            .Include(e => e.Deliveries).ThenInclude(d => d.Attempts)
            .OrderByDescending(e => e.TriggeredAtUtc)
            .Take(limit)
            .ToListAsync(ct);

        // ۲) پیام‌های اختصاصی تیم درمان به خانواده.
        var familyMessages = await _db.PatientFamilyMessages.AsNoTracking()
            .Where(m => m.CareRecipientId == patientId)
            .Include(m => m.Recipients)
            .OrderByDescending(m => m.CreatedAtUtc)
            .Take(limit)
            .ToListAsync(ct);

        // ۳) ارسال‌های مستقل Outbox که به هشدار یا پیام خانواده متصل نیستند
        //    (اعلان‌های داخلی/پیامک/ایمیل تولیدشده توسط سایر ماژول‌های سامانه).
        var standaloneDeliveries = await _db.NotificationDeliveries.AsNoTracking()
            .Where(d => d.CareRecipientId == patientId
                        && d.AlertEventId == null
                        && d.EventKey != FamilyMessageEventKey)
            .Include(d => d.Attempts)
            .OrderByDescending(d => d.CreatedAtUtc)
            .Take(limit)
            .ToListAsync(ct);

        // ۴) اعلان‌های پیشرفتهٔ دارو (پیامک/ایمیل/درون‌برنامه) که از ویزارد ثبت دارو
        //    (Kardex) ارسال یا زمان‌بندی شده‌اند و در جدول مخصوص خود ثبت می‌شوند.
        var medicationNotifications = await _db.MedicationNotificationRecords.AsNoTracking()
            .Where(n => n.PatientMedication.CareRecipientId == patientId)
            .Include(n => n.PatientMedication)
            .OrderByDescending(n => n.CreatedAtUtc)
            .Take(limit)
            .ToListAsync(ct);

        // ۵) اعلان‌های مدیریت خدمات بیمار (پیامک/ایمیل/درون‌برنامه) که در جدول
        //    ServiceNotificationRecords ثبت می‌شوند.
        var serviceNotifications = await _db.ServiceNotificationRecords.AsNoTracking()
            .Where(n => n.CareService.CareRecipientId == patientId)
            .Include(n => n.CareService)
            .OrderByDescending(n => n.CreatedAtUtc)
            .Take(limit)
            .ToListAsync(ct);

        // ۶) گزارش ارسال سامانه (درون‌برنامه/پیامک/ایمیل) برای این بیمار. سرویس اعلان عمومی
        //    برای همهٔ ماژول‌ها (علائم حیاتی، وظایف برنامهٔ مراقبتی، موجودی دارو، خدمات و …)
        //    یک ردیف در NotificationDeliveryLogs ثبت می‌کند؛ بنابراین این منبع، اعلان‌هایی را
        //    پوشش می‌دهد که به‌صورت اختصاصی در جداول دارو/خدمات ثبت نشده‌اند.
        //    کلیدهایی که از قبل توسط منابع اختصاصی دارو/خدمات نمایش داده می‌شوند حذف می‌شوند
        //    تا قلم تکراری در تاریخچه ساخته نشود.
        var coveredEventKeys = medicationNotifications.Select(n => n.EventKey)
            .Concat(serviceNotifications.Select(n => n.EventKey))
            .Where(k => !string.IsNullOrWhiteSpace(k))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var deliveryLogs = await _db.NotificationDeliveryLogs.AsNoTracking()
            .Where(l => l.PatientId == patientId && !coveredEventKeys.Contains(l.EventKey))
            .OrderByDescending(l => l.CreatedAtUtc)
            .Take(limit)
            .ToListAsync(ct);

        var merged = events.Select(ToHistoryItem)
            .Concat(familyMessages.Select(ToHistoryItem))
            .Concat(standaloneDeliveries.Select(ToHistoryItem))
            .Concat(medicationNotifications.Select(ToHistoryItem))
            .Concat(serviceNotifications.Select(ToHistoryItem))
            .Concat(deliveryLogs.Select(ToHistoryItem))
            .OrderByDescending(i => i.CreatedAtUtc)
            .ToList();

        // انتخاب متوازن بین منابع تا یک منبع پرترافیک (مثلاً یادآورهای عدم مصرف دارو)
        // سهمیهٔ نمایش را پر نکند و سایر منابع (علائم حیاتی، برنامه مراقبتی، خدمات و …)
        // از تاریخچه حذف نشوند.
        return BalancedTake(merged, limit);
    }

    /// <summary>
    /// انتخاب متوازن اقلام تاریخچه. ابتدا به‌صورت چرخشی از هر منبع یک قلم برداشته می‌شود
    /// و در پایان نتیجه بر اساس زمان (جدیدترین اول) مرتب می‌شود؛ بنابراین همهٔ منابع
    /// تا رسیدن به سهمیهٔ نمایش، نماینده خواهند داشت.
    /// </summary>
    private static List<UnifiedHistoryItemDto> BalancedTake(List<UnifiedHistoryItemDto> items, int limit)
    {
        if (items.Count <= limit) return items;

        // ورودی از قبل بر اساس زمان نزولی مرتب است؛ پس در هر گروه هم ترتیب حفظ می‌شود
        // و گروه‌ها بر اساس جدیدترین قلم مرتب می‌شوند.
        var buckets = items
            .GroupBy(HistoryBucketKey)
            .OrderByDescending(g => g.First().CreatedAtUtc)
            .Select(g => new Queue<UnifiedHistoryItemDto>(g))
            .ToList();

        var selected = new List<UnifiedHistoryItemDto>(limit);
        while (selected.Count < limit)
        {
            var progressed = false;
            foreach (var bucket in buckets)
            {
                if (selected.Count >= limit) break;
                if (bucket.Count == 0) continue;
                selected.Add(bucket.Dequeue());
                progressed = true;
            }
            if (!progressed) break;
        }

        return selected.OrderByDescending(i => i.CreatedAtUtc).ToList();
    }

    /// <summary>کلید سبد منبع برای انتخاب متوازن؛ مبتنی بر نوع منبع و در نبود آن نوع قلم.</summary>
    private static string HistoryBucketKey(UnifiedHistoryItemDto item) =>
        item.SourceType.HasValue ? $"source:{item.SourceType}" : $"entry:{item.EntryType}";

    private static UnifiedHistoryItemDto ToHistoryItem(AlertEvent e)
    {
        var deliveries = e.Deliveries.Select(ToDeliveryDto).ToList();
        var sentTimes = deliveries.Where(d => d.SentAtUtc.HasValue).Select(d => d.SentAtUtc!.Value).ToList();
        return new UnifiedHistoryItemDto
        {
            Id = $"event:{e.Id}",
            EntryType = "alert",
            CareRecipientId = e.CareRecipientId,
            Title = e.Title,
            Message = e.Message,
            SourceType = e.SourceType,
            SourceLabel = BuildSourceLabel(e.SourceType, e.EventKey),
            EventKey = e.EventKey,
            Category = CategoryFor(e.SourceType),
            Severity = e.Severity,
            Metric = e.Metric,
            MeasuredValue = e.MeasuredValue,
            Unit = e.Unit,
            Channels = deliveries.Select(d => d.Channel).Distinct().ToList(),
            CreatedAtUtc = e.TriggeredAtUtc,
            SentAtUtc = sentTimes.Count > 0 ? sentTimes.Max() : null,
            DeliveryStatus = AggregateDeliveryStatus(deliveries),
            DeliveryCount = deliveries.Count,
            FailedCount = deliveries.Count(d => d.Status == AlertDeliveryStatus.Failed),
            EventStatus = e.Status,
            AcknowledgedByUserId = e.AcknowledgedByUserId,
            AcknowledgedAtUtc = e.AcknowledgedAtUtc,
            EventId = e.Id,
            ReferenceId = e.ReferenceId,
            Link = e.Link,
            Deliveries = deliveries
        };
    }

    private static UnifiedHistoryItemDto ToHistoryItem(PatientFamilyMessage m)
    {
        var firstRecipient = m.Recipients.FirstOrDefault();
        return new UnifiedHistoryItemDto
        {
            Id = $"family:{m.Id}",
            EntryType = "family",
            CareRecipientId = m.CareRecipientId,
            Title = string.IsNullOrWhiteSpace(m.Subject) ? "پیام تیم درمان به خانواده" : m.Subject!,
            Message = m.Body,
            SourceType = AlertEventSourceType.Custom,
            SourceLabel = string.IsNullOrWhiteSpace(m.SenderName)
                ? "پیام اختصاصی تیم درمان"
                : $"پیام اختصاصی تیم درمان — فرستنده: {m.SenderName}",
            EventKey = FamilyMessageEventKey,
            Category = AlertMessageCategory.FamilyMessage,
            Severity = AlertSeverity.Info,
            Recipient = firstRecipient?.DisplayName,
            RecipientName = firstRecipient?.DisplayName,
            Channel = m.Channel,
            Channels = new List<NotificationDeliveryChannel> { m.Channel },
            CreatedAtUtc = m.CreatedAtUtc,
            SentAtUtc = m.SentAtUtc,
            DeliveryStatus = m.Status,
            DeliveryCount = m.Recipients.Count,
            FailedCount = m.Recipients.Count(r => r.Status == AlertDeliveryStatus.Failed),
            ReferenceId = $"family:{m.Id}",
            Link = $"/dashboard/patients/{m.CareRecipientId}?tab=alerts"
        };
    }

    private static UnifiedHistoryItemDto ToHistoryItem(NotificationDelivery d)
    {
        var delivery = ToDeliveryDto(d);
        return new UnifiedHistoryItemDto
        {
            Id = $"delivery:{d.Id}",
            EntryType = "delivery",
            CareRecipientId = d.CareRecipientId ?? 0,
            Title = string.IsNullOrWhiteSpace(d.Subject) ? EventKeyLabel(d.EventKey) : d.Subject!,
            Message = d.Message,
            SourceType = null,
            SourceLabel = "اعلان خودکار سامانه",
            EventKey = d.EventKey,
            Category = AlertMessageCategory.Custom,
            Severity = ParseSeverity(d.Severity),
            Recipient = d.Recipient,
            RecipientName = d.RecipientName,
            Channel = d.Channel,
            Channels = new List<NotificationDeliveryChannel> { d.Channel },
            CreatedAtUtc = d.CreatedAtUtc,
            SentAtUtc = d.SentAtUtc,
            DeliveryStatus = d.Status,
            DeliveryCount = 1,
            FailedCount = d.Status == AlertDeliveryStatus.Failed ? 1 : 0,
            ReferenceId = d.ReferenceId,
            Link = d.Link,
            Deliveries = new List<AlertDeliveryDto> { delivery }
        };
    }

    /// <summary>اعلان پیشرفتهٔ دارو از ویزارد ثبت دارو؛ در تاریخچه با منبع دارو نمایش داده می‌شود.</summary>
    private static UnifiedHistoryItemDto ToHistoryItem(MedicationNotificationRecord n)
    {
        var channel = MapChannel(n.Channel);
        var recipientId = n.PatientMedication?.CareRecipientId;
        return new UnifiedHistoryItemDto
        {
            Id = $"mednotif:{n.Id}",
            EntryType = "medication",
            CareRecipientId = recipientId ?? 0,
            Title = string.IsNullOrWhiteSpace(n.Title) ? EventKeyLabel(n.EventKey) : n.Title,
            Message = n.Message,
            SourceType = AlertEventSourceType.Medication,
            SourceLabel = "اعلان دارو از ویزارد ثبت دارو (Kardex)",
            EventKey = n.EventKey,
            Category = AlertMessageCategory.MedicationAlert,
            Severity = null,
            Recipient = n.RecipientUserId ?? n.RecipientPhoneNumber ?? n.RecipientEmail,
            RecipientName = n.RecipientDisplayName,
            Channel = channel,
            Channels = new List<NotificationDeliveryChannel> { channel },
            CreatedAtUtc = n.CreatedAtUtc,
            SentAtUtc = n.SentAt,
            DeliveryStatus = MapServiceNotificationStatus(n.Status),
            DeliveryCount = 1,
            FailedCount = n.Status == ServiceNotificationStatus.Failed ? 1 : 0,
            ReferenceId = $"medication:{n.PatientMedicationId}",
            Link = recipientId.HasValue
                ? $"/dashboard/patients/{recipientId.Value}?tab=medications&medicationId={n.PatientMedicationId}"
                : null
        };
    }

    /// <summary>اعلان مدیریت خدمات بیمار؛ در تاریخچه با منبع «خدمات بیماران» نمایش داده می‌شود.</summary>
    private static UnifiedHistoryItemDto ToHistoryItem(ServiceNotificationRecord n)
    {
        var channel = MapChannel(n.Channel);
        var recipientId = n.CareService?.CareRecipientId;
        return new UnifiedHistoryItemDto
        {
            Id = $"svcnotif:{n.Id}",
            EntryType = "service",
            CareRecipientId = recipientId ?? 0,
            Title = string.IsNullOrWhiteSpace(n.Title) ? EventKeyLabel(n.EventKey) : n.Title,
            Message = n.Message,
            SourceType = null,
            SourceLabel = "اعلان از مدیریت خدمات بیمار",
            EventKey = n.EventKey,
            Category = AlertMessageCategory.CareTeamNotice,
            Severity = null,
            Recipient = n.RecipientUserId ?? n.RecipientPhoneNumber ?? n.RecipientEmail,
            RecipientName = n.RecipientDisplayName,
            Channel = channel,
            Channels = new List<NotificationDeliveryChannel> { channel },
            CreatedAtUtc = n.CreatedAtUtc,
            SentAtUtc = n.SentAt,
            DeliveryStatus = MapServiceNotificationStatus(n.Status),
            DeliveryCount = 1,
            FailedCount = n.Status == ServiceNotificationStatus.Failed ? 1 : 0,
            ReferenceId = $"service:{n.CareServiceId}",
            Link = $"/dashboard/admin/patient-services/{n.CareServiceId}"
        };
    }

    /// <summary>گزارش ارسال سامانه از سرویس اعلان عمومی؛ منبع علائم حیاتی و سایر ماژول‌ها.</summary>
    private static UnifiedHistoryItemDto ToHistoryItem(NotificationDeliveryLog l)
    {
        var sourceType = SourceTypeForEventKey(l.EventKey);
        var status = MapDeliveryStatus(l.Status);
        return new UnifiedHistoryItemDto
        {
            Id = $"log:{l.Id}",
            EntryType = "delivery",
            CareRecipientId = l.PatientId ?? 0,
            Title = string.IsNullOrWhiteSpace(l.Subject) ? EventKeyLabel(l.EventKey) : l.Subject!,
            Message = l.Message,
            SourceType = sourceType,
            SourceLabel = BuildSourceLabel(sourceType ?? AlertEventSourceType.Custom, l.EventKey),
            EventKey = l.EventKey,
            Category = CategoryFor(sourceType ?? AlertEventSourceType.Custom),
            Severity = ParseSeverity(l.Severity),
            Recipient = l.Recipient,
            RecipientName = l.RecipientName,
            Channel = l.Channel,
            Channels = new List<NotificationDeliveryChannel> { l.Channel },
            CreatedAtUtc = l.CreatedAtUtc,
            SentAtUtc = l.Status == NotificationDeliveryStatus.Succeeded ? l.CreatedAtUtc : null,
            DeliveryStatus = status,
            DeliveryCount = 1,
            FailedCount = l.Status == NotificationDeliveryStatus.Failed ? 1 : 0,
            ReferenceId = l.ReferenceId,
            Link = l.Link
        };
    }

    /// <summary>نگاشت کلید رویداد سامانه به نوع منبع مرکز (برای فیلتر دسته‌ها در تاریخچه).</summary>
    private static AlertEventSourceType? SourceTypeForEventKey(string? eventKey) => eventKey switch
    {
        NotificationEventKeys.VitalSignDanger => AlertEventSourceType.VitalSign,
        NotificationEventKeys.MedicationLowStock => AlertEventSourceType.Medication,
        NotificationEventKeys.MedicationMissedDose => AlertEventSourceType.Medication,
        NotificationEventKeys.MedicationNotification => AlertEventSourceType.Medication,
        NotificationEventKeys.CarePlanTaskReminder => AlertEventSourceType.CarePlan,
        NotificationEventKeys.CarePlanTaskOverdue => AlertEventSourceType.CarePlan,
        NotificationEventKeys.CarePlanTaskSkipped => AlertEventSourceType.CarePlan,
        NotificationEventKeys.CarePlanApprovalRequired => AlertEventSourceType.CarePlan,
        NotificationEventKeys.CarePlanChanged => AlertEventSourceType.CarePlan,
        NotificationEventKeys.CarePlanDailyReport => AlertEventSourceType.CarePlan,
        _ => null
    };

    /// <summary>نگاشت وضعیت تحویل سرویس اعلان عمومی به وضعیت تحویل مرکز.</summary>
    private static AlertDeliveryStatus MapDeliveryStatus(NotificationDeliveryStatus status) => status switch
    {
        NotificationDeliveryStatus.Succeeded => AlertDeliveryStatus.Succeeded,
        NotificationDeliveryStatus.Failed => AlertDeliveryStatus.Failed,
        NotificationDeliveryStatus.Skipped => AlertDeliveryStatus.Skipped,
        _ => AlertDeliveryStatus.Pending
    };

    /// <summary>نگاشت کانال اعلان خدمات/دارو به کانال استاندارد مرکز.</summary>
    private static NotificationDeliveryChannel MapChannel(ServiceNotificationChannel channel) => channel switch
    {
        ServiceNotificationChannel.Sms => NotificationDeliveryChannel.Sms,
        ServiceNotificationChannel.Email => NotificationDeliveryChannel.Email,
        // Push در مرکز معادل اعلان درون‌برنامه است.
        _ => NotificationDeliveryChannel.InApp
    };

    /// <summary>نگاشت وضعیت اعلان خدمات/دارو به وضعیت تحویل مرکز.</summary>
    private static AlertDeliveryStatus? MapServiceNotificationStatus(ServiceNotificationStatus status) => status switch
    {
        ServiceNotificationStatus.Sent => AlertDeliveryStatus.Succeeded,
        ServiceNotificationStatus.Delivered => AlertDeliveryStatus.Succeeded,
        ServiceNotificationStatus.Read => AlertDeliveryStatus.Succeeded,
        ServiceNotificationStatus.Failed => AlertDeliveryStatus.Failed,
        ServiceNotificationStatus.Scheduled => AlertDeliveryStatus.Queued,
        ServiceNotificationStatus.Draft => AlertDeliveryStatus.Pending,
        _ => null
    };

    private static AlertMessageCategory CategoryFor(AlertEventSourceType sourceType) => sourceType switch
    {
        AlertEventSourceType.VitalSign => AlertMessageCategory.VitalSignAlert,
        AlertEventSourceType.Medication => AlertMessageCategory.MedicationAlert,
        AlertEventSourceType.CarePlan => AlertMessageCategory.CarePlanAlert,
        _ => AlertMessageCategory.Custom
    };

    /// <summary>توضیح انسانی منبع تولید اعلان برای نمایش اینکه «این اعلان از کجا آمده است».</summary>
    private static string BuildSourceLabel(AlertEventSourceType sourceType, string? eventKey) => sourceType switch
    {
        AlertEventSourceType.VitalSign => "هشدار خودکار از پایش علائم حیاتی بیمار",
        AlertEventSourceType.Medication => eventKey == NotificationEventKeys.MedicationLowStock
            ? "هشدار از کمبود موجودی دارو در Kardex"
            : "هشدار از تنظیمات عدم مصرف دارو در Kardex",
        AlertEventSourceType.CarePlan => eventKey switch
        {
            NotificationEventKeys.CarePlanTaskOverdue => "هشدار از تأخیر/انجام‌نشدن وظیفهٔ برنامهٔ مراقبتی",
            NotificationEventKeys.CarePlanTaskSkipped => "هشدار از نادیده‌گرفتن وظیفهٔ برنامهٔ مراقبتی",
            NotificationEventKeys.CarePlanTaskReminder => "یادآور وظیفهٔ برنامهٔ مراقبتی",
            _ => "اعلان از برنامهٔ مراقبتی"
        },
        _ => "اعلان سفارشی"
    };

    private static string EventKeyLabel(string? eventKey) => eventKey switch
    {
        NotificationEventKeys.ServiceReminder => "یادآور خدمت",
        NotificationEventKeys.ServiceNotification => "اطلاع‌رسانی خدمت",
        NotificationEventKeys.VitalSignDanger => "هشدار علائم حیاتی",
        NotificationEventKeys.MedicationLowStock => "هشدار کمبود موجودی دارو",
        NotificationEventKeys.MedicationMissedDose => "هشدار عدم مصرف دارو",
        NotificationEventKeys.MedicationNotification => "اطلاع‌رسانی دارو",
        NotificationEventKeys.CarePlanTaskReminder => "یادآور وظیفهٔ مراقبتی",
        NotificationEventKeys.CarePlanTaskOverdue => "هشدار تأخیر وظیفهٔ مراقبتی",
        NotificationEventKeys.CarePlanTaskSkipped => "هشدار انجام‌نشدن وظیفه",
        NotificationEventKeys.CarePlanChanged => "تغییر برنامهٔ مراقبتی",
        FamilyMessageEventKey => "پیام خانواده",
        _ => "اعلان سامانه"
    };

    private static AlertSeverity? ParseSeverity(string? value) =>
        Enum.TryParse<AlertSeverity>(value, ignoreCase: true, out var severity) ? severity : null;

    private static AlertDeliveryStatus? AggregateDeliveryStatus(IReadOnlyCollection<AlertDeliveryDto> deliveries)
    {
        if (deliveries.Count == 0) return null;
        if (deliveries.Any(d => d.Status == AlertDeliveryStatus.Failed)) return AlertDeliveryStatus.Failed;
        if (deliveries.All(d => d.Status == AlertDeliveryStatus.Succeeded)) return AlertDeliveryStatus.Succeeded;
        if (deliveries.Any(d => d.Status == AlertDeliveryStatus.Pending)) return AlertDeliveryStatus.Pending;
        if (deliveries.Any(d => d.Status == AlertDeliveryStatus.Queued)) return AlertDeliveryStatus.Queued;
        return AlertDeliveryStatus.Skipped;
    }

    // ======================= کمکی‌ها =======================

    private async Task EnsureVisibleAsync(int patientId, CancellationToken ct)
    {
        var visible = await _db.VisibleCareRecipientIds(_tenant).AnyAsync(id => id == patientId, ct);
        if (!visible)
        {
            throw new UnauthorizedAccessException("دسترسی به این بیمار مجاز نیست.");
        }
    }

    /// <summary>
    /// گیرندگان پیش‌فرض بیمار را تنها در صورتی می‌سازد که هیچ گیرنده‌ای برای او ثبت نشده باشد.
    /// شامل خود بیمار (حساب کاربری متصل به پرونده)، سوپروایزرهای سازمان‌های بیمار و مدیران ارشد
    /// (SuperAdmin) است. همه به‌صورت فعال و با کانال درون‌برنامه (InApp) پیش‌فرض ساخته می‌شوند.
    /// </summary>
    private async Task EnsureDefaultRecipientsAsync(int patientId, CancellationToken ct)
    {
        var hasAny = await _db.PatientAlertRecipients.AnyAsync(r => r.CareRecipientId == patientId, ct);
        if (hasAny) return;

        var profile = await GetOrCreateProfileAsync(patientId, null, ct);

        var candidates = new List<DefaultRecipientCandidate>();

        // ۱) خود بیمار
        var patient = await _db.CareRecipients.AsNoTracking()
            .Where(cr => cr.Id == patientId)
            .Select(cr => new { cr.UserId, cr.FirstName, cr.LastName })
            .FirstOrDefaultAsync(ct);

        if (!string.IsNullOrWhiteSpace(patient?.UserId))
        {
            var contact = await _db.Users.AsNoTracking()
                .Where(u => u.Id == patient!.UserId)
                .Select(u => new { u.PhoneNumber, u.Email })
                .FirstOrDefaultAsync(ct);

            candidates.Add(new DefaultRecipientCandidate(
                AlertRecipientRelationship.Patient,
                patient!.UserId!,
                $"{patient.FirstName} {patient.LastName}".Trim(),
                contact?.PhoneNumber,
                contact?.Email,
                "گیرندهٔ پیش‌فرض — خود بیمار"));
        }

        // ۲) مخاطبان سازمانی بیمار: مالک، مدیر و سوپروایزر سازمان‌های متصل
        var orgRecipients = await OrganizationRecipientResolver.GetPatientOrganizationRecipientsAsync(_db, patientId, ct);
        foreach (var org in orgRecipients)
        {
            candidates.Add(new DefaultRecipientCandidate(
                AlertRecipientRelationship.OrganizationManager,
                org.UserId,
                org.FullName,
                org.PhoneNumber,
                org.Email,
                $"گیرندهٔ پیش‌فرض — {org.RoleLabel}"));
        }

        // ۳) مدیران ارشد (SuperAdmin)
        var superAdminIds = await (
            from u in _db.Users
            join ur in _db.UserRoles on u.Id equals ur.UserId
            join r in _db.Roles on ur.RoleId equals r.Id
            where u.IsActive && r.Name == Roles.SuperAdmin
            select u.Id).Distinct().ToListAsync(ct);

        var superAdminDetails = await _db.Users.AsNoTracking()
            .Where(u => superAdminIds.Contains(u.Id))
            .Select(u => new { u.Id, u.FirstName, u.LastName, u.PhoneNumber, u.Email })
            .ToListAsync(ct);

        foreach (var a in superAdminDetails)
        {
            if (candidates.Any(c => c.UserId == a.Id)) continue;
            candidates.Add(new DefaultRecipientCandidate(
                AlertRecipientRelationship.OrganizationManager,
                a.Id,
                $"{a.FirstName} {a.LastName}".Trim(),
                a.PhoneNumber,
                a.Email,
                "گیرندهٔ پیش‌فرض — مدیر ارشد (سوپرادمین)"));
        }

        if (candidates.Count == 0) return;

        var order = 1;
        foreach (var c in candidates)
        {
            _db.PatientAlertRecipients.Add(new PatientAlertRecipient
            {
                ProfileId = profile.Id,
                CareRecipientId = patientId,
                Relationship = c.Relationship,
                UserId = c.UserId,
                DisplayName = string.IsNullOrWhiteSpace(c.DisplayName) ? c.UserId : c.DisplayName,
                PhoneNumber = c.PhoneNumber,
                Email = c.Email,
                Priority = order,
                EscalationOrder = order,
                EscalationTimeoutMinutes = 15,
                // کانال درون‌برنامه به‌صورت پیش‌فرض فعال است؛ کانال‌های دیگر تنها با ویرایش صریح افزوده می‌شوند.
                AllowedChannelsCsv = AlertingHelpers.ChannelsCsv(new[] { NotificationDeliveryChannel.InApp }),
                AllowedSeveritiesCsv = AlertingHelpers.SeveritiesCsv(new[] { AlertSeverity.High, AlertSeverity.Critical }),
                ConsentStatus = AlertConsentStatus.Unknown,
                IsActive = true,
                Notes = c.Notes,
                CreatedAtUtc = DateTime.UtcNow
            });
            order++;
        }

        await _db.SaveChangesAsync(ct);
    }

    private sealed record DefaultRecipientCandidate(
        AlertRecipientRelationship Relationship,
        string UserId,
        string DisplayName,
        string? PhoneNumber,
        string? Email,
        string Notes);

    private Task EnsureTemplateVisibleAsync(AlertRuleTemplate template, CancellationToken ct)
    {
        if (template.OrganizationId is null) return Task.CompletedTask;
        var scopedOrg = _tenant.ScopedOrganizationId();
        if (scopedOrg != template.OrganizationId)
        {
            throw new UnauthorizedAccessException("این الگو برای سازمان جاری قابل دسترسی نیست.");
        }

        return Task.CompletedTask;
    }

    /// <summary>
    /// محدوده‌های پایهٔ بیمار را از قواعد علائم حیاتی یک الگو استخراج و — تنها برای شاخص‌هایی
    /// که هنوز محدوده‌ای ندارند — ثبت می‌کند. محدوده‌های موجود دست‌نخورده می‌مانند و
    /// محدوده‌های مشتق‌شده تا تأیید بالینی، «تأیید‌نشده» علامت می‌خورند.
    /// </summary>
    private async Task SeedBaselineRangesFromTemplateAsync(
        PatientNotificationProfile profile, int templateId, string templateName, CancellationToken ct)
    {
        var items = await _db.AlertRuleTemplateItems.AsNoTracking()
            .Where(i => i.TemplateId == templateId && i.SourceType == AlertEventSourceType.VitalSign)
            .ToListAsync(ct);
        if (items.Count == 0) return;

        var existing = await _db.PatientBaselineRanges
            .Where(b => b.ProfileId == profile.Id)
            .ToListAsync(ct);

        foreach (var group in items.GroupBy(i => (i.Metric, i.MeasurementType)))
        {
            var metric = group.Key.Metric;
            var measurementType = group.Key.MeasurementType;

            var alreadyDefined = existing.Any(b =>
                b.Metric == metric &&
                string.Equals(b.MeasurementType, measurementType, StringComparison.OrdinalIgnoreCase));
            if (alreadyDefined) continue;

            double? alertLower = null, alertUpper = null;
            double? criticalLower = null, criticalUpper = null, baselineValue = null;
            var unit = group.Select(i => i.Unit).FirstOrDefault(u => !string.IsNullOrWhiteSpace(u)) ?? string.Empty;

            foreach (var item in group)
            {
                var (lower, upper) = ThresholdBounds(item);
                if (item.IsCriticalSafety)
                {
                    criticalLower ??= lower;
                    criticalUpper ??= upper;
                }
                else
                {
                    alertLower ??= lower;
                    alertUpper ??= upper;
                }
                baselineValue ??= item.BaselineValue;
            }

            _db.PatientBaselineRanges.Add(new PatientBaselineRange
            {
                ProfileId = profile.Id,
                CareRecipientId = profile.CareRecipientId,
                Metric = metric,
                MeasurementType = measurementType,
                Unit = unit,
                AlertLower = alertLower,
                AlertUpper = alertUpper,
                CriticalLower = criticalLower,
                CriticalUpper = criticalUpper,
                BaselineValue = baselineValue,
                IsClinicallyApproved = false,
                Notes = $"استخراج‌شده از الگوی «{templateName}» — نیازمند تأیید بالینی.",
                CreatedAtUtc = DateTime.UtcNow
            });
        }

        await _db.SaveChangesAsync(ct);
    }

    /// <summary>حدود پایین/بالای یک قاعدهٔ شاخص را بر اساس عملگر و آستانه‌ها تعیین می‌کند.</summary>
    private static (double? Lower, double? Upper) ThresholdBounds(AlertRuleTemplateItem item) =>
        item.ComparisonOperator switch
        {
            AlertComparisonOperator.GreaterThan or AlertComparisonOperator.GreaterOrEqual
                => (null, item.ThresholdHigh ?? item.ThresholdLow),
            AlertComparisonOperator.LessThan or AlertComparisonOperator.LessOrEqual
                => (item.ThresholdLow ?? item.ThresholdHigh, null),
            _ => (item.ThresholdLow, item.ThresholdHigh)
        };

    private static List<MedicationNotificationDto> DeserializeMedicationNotifications(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<MedicationNotificationDto>();

        try
        {
            return JsonSerializer.Deserialize<List<MedicationNotificationDto>>(json, MedicationNotificationJsonOptions)
                   ?? new List<MedicationNotificationDto>();
        }
        catch
        {
            return new List<MedicationNotificationDto>();
        }
    }

    /// <summary>کانال‌های مؤثر یک کارت اعلان دارو (با رعایت تقدم <c>Channels</c> بر <c>Channel</c>).</summary>
    private static IEnumerable<string> ResolveMedicationCardChannels(MedicationNotificationDto card)
    {
        var resolved = (card.Channels ?? new List<ServiceNotificationChannel>()).ToList();
        if (resolved.Count == 0) resolved.Add(card.Channel);
        return resolved.Distinct().Select(c => c.ToString());
    }

    private async Task<PatientNotificationProfile> GetOrCreateProfileAsync(
        int patientId, string? actorUserId, CancellationToken ct)
    {
        var profile = await _db.PatientNotificationProfiles
            .FirstOrDefaultAsync(p => p.CareRecipientId == patientId, ct);

        if (profile is null)
        {
            profile = new PatientNotificationProfile
            {
                CareRecipientId = patientId,
                CreatedByUserId = actorUserId,
                CreatedAtUtc = DateTime.UtcNow
            };
            _db.PatientNotificationProfiles.Add(profile);
            await _db.SaveChangesAsync(ct);
        }

        return profile;
    }

    private async Task AuditAsync(string? actorUserId, string action, string entityName, string entityId, int patientId)
    {
        await _audit.LogAsync(actorUserId, action, entityName, entityId, $"PatientId={patientId}", null);
    }

    private static void ApplyRule(PatientAlertRule rule, SaveAlertRuleRequest request)
    {
        rule.Title = request.Title;
        rule.SourceType = request.SourceType;
        rule.EventKey = request.EventKey;
        rule.Metric = request.Metric;
        rule.MeasurementType = request.MeasurementType;
        rule.ComparisonOperator = request.ComparisonOperator;
        rule.ThresholdLow = request.ThresholdLow;
        rule.ThresholdHigh = request.ThresholdHigh;
        rule.BaselineValue = request.BaselineValue;
        rule.Unit = request.Unit;
        rule.Severity = request.Severity;
        rule.SustainedMinutes = request.SustainedMinutes;
        rule.ConfirmationCount = Math.Max(1, request.ConfirmationCount);
        rule.CooldownMinutes = Math.Max(1, request.CooldownMinutes);
        rule.RepeatIntervalMinutes = request.RepeatIntervalMinutes;
        rule.ActiveFromTime = request.ActiveFromTime;
        rule.ActiveToTime = request.ActiveToTime;
        rule.ChannelsCsv = AlertingHelpers.ChannelsCsv(ParseChannelNames(request.Channels));
        rule.MessageTemplateId = request.MessageTemplateId;
        rule.IsActive = request.IsActive;
        rule.IsCriticalSafety = request.IsCriticalSafety;
    }

    private static void ApplyRecipient(PatientAlertRecipient recipient, SaveAlertRecipientRequest request)
    {
        recipient.Relationship = request.Relationship;
        recipient.UserId = request.UserId;
        recipient.DisplayName = request.DisplayName;
        recipient.PhoneNumber = request.PhoneNumber;
        recipient.Email = request.Email;
        recipient.Priority = request.Priority;
        recipient.EscalationOrder = request.EscalationOrder;
        recipient.EscalationTimeoutMinutes = request.EscalationTimeoutMinutes;
        recipient.AllowedChannelsCsv = AlertingHelpers.ChannelsCsv(ParseChannelNames(request.AllowedChannels));
        recipient.AllowedSeveritiesCsv = AlertingHelpers.SeveritiesCsv(ParseSeverityNames(request.AllowedSeverities));
        recipient.ConsentStatus = request.ConsentStatus;
        recipient.IsActive = request.IsActive;
        recipient.Notes = request.Notes;
    }

    private static IEnumerable<NotificationDeliveryChannel> ParseChannelNames(IEnumerable<string>? values)
    {
        if (values is null) return Array.Empty<NotificationDeliveryChannel>();
        var result = new List<NotificationDeliveryChannel>();
        foreach (var value in values)
        {
            if (Enum.TryParse<NotificationDeliveryChannel>(value, ignoreCase: true, out var channel))
            {
                result.Add(channel);
            }
        }
        return result;
    }

    private static IEnumerable<AlertSeverity> ParseSeverityNames(IEnumerable<string>? values)
    {
        if (values is null) return Array.Empty<AlertSeverity>();
        var result = new List<AlertSeverity>();
        foreach (var value in values)
        {
            if (Enum.TryParse<AlertSeverity>(value, ignoreCase: true, out var severity))
            {
                result.Add(severity);
            }
        }
        return result;
    }

    private static PatientAlertRuleDto ToRuleDto(PatientAlertRule r) => new()
    {
        Id = r.Id,
        Title = r.Title,
        SourceType = r.SourceType,
        EventKey = r.EventKey,
        Metric = r.Metric,
        MeasurementType = r.MeasurementType,
        ComparisonOperator = r.ComparisonOperator,
        ThresholdLow = r.ThresholdLow,
        ThresholdHigh = r.ThresholdHigh,
        BaselineValue = r.BaselineValue,
        Unit = r.Unit,
        Severity = r.Severity,
        SustainedMinutes = r.SustainedMinutes,
        ConfirmationCount = r.ConfirmationCount,
        CooldownMinutes = r.CooldownMinutes,
        RepeatIntervalMinutes = r.RepeatIntervalMinutes,
        ActiveFromTime = r.ActiveFromTime,
        ActiveToTime = r.ActiveToTime,
        Channels = AlertingHelpers.ParseChannels(r.ChannelsCsv).Select(c => c.ToString()).ToList(),
        MessageTemplateId = r.MessageTemplateId,
        IsActive = r.IsActive,
        IsCriticalSafety = r.IsCriticalSafety,
        ApprovalStatus = r.ApprovalStatus,
        CreatedByUserId = r.CreatedByUserId,
        ApprovedByUserId = r.ApprovedByUserId,
        ApprovedAtUtc = r.ApprovedAtUtc,
        UpdatedAtUtc = r.UpdatedAtUtc
    };

    private static PatientAlertRecipientDto ToRecipientDto(PatientAlertRecipient r) => new()
    {
        Id = r.Id,
        Relationship = r.Relationship,
        UserId = r.UserId,
        DisplayName = r.DisplayName,
        PhoneNumber = r.PhoneNumber,
        Email = r.Email,
        Priority = r.Priority,
        EscalationOrder = r.EscalationOrder,
        EscalationTimeoutMinutes = r.EscalationTimeoutMinutes,
        AllowedChannels = AlertingHelpers.ParseChannels(r.AllowedChannelsCsv).Select(c => c.ToString()).ToList(),
        AllowedSeverities = AlertingHelpers.ParseSeverities(r.AllowedSeveritiesCsv).Select(s => s.ToString()).ToList(),
        ConsentStatus = r.ConsentStatus,
        IsActive = r.IsActive,
        Notes = r.Notes
    };

    /// <summary>کلید یکتای محدوده بر پایهٔ شاخص و نوع اندازه‌گیری (برای تطبیق/حذف).</summary>
    private static string BaselineKey(AlertMetric metric, string? measurementType) =>
        $"{(int)metric}|{(measurementType ?? string.Empty).Trim().ToLowerInvariant()}";

    private static PatientBaselineRangeDto ToBaselineDto(PatientBaselineRange b) => new()
    {
        Id = b.Id,
        Metric = b.Metric,
        MeasurementType = b.MeasurementType,
        Unit = b.Unit,
        TargetLower = b.TargetLower,
        TargetUpper = b.TargetUpper,
        AlertLower = b.AlertLower,
        AlertUpper = b.AlertUpper,
        CriticalLower = b.CriticalLower,
        CriticalUpper = b.CriticalUpper,
        BaselineValue = b.BaselineValue,
        IsClinicallyApproved = b.IsClinicallyApproved,
        ApprovedByUserId = b.ApprovedByUserId,
        ApprovedAtUtc = b.ApprovedAtUtc,
        Notes = b.Notes
    };

    private static AlertEventDto ToEventDto(AlertEvent e) => new()
    {
        Id = e.Id,
        CareRecipientId = e.CareRecipientId,
        SourceType = e.SourceType,
        EventKey = e.EventKey,
        Metric = e.Metric,
        MeasuredValue = e.MeasuredValue,
        Unit = e.Unit,
        Severity = e.Severity,
        Title = e.Title,
        Message = e.Message,
        Status = e.Status,
        EscalationLevel = e.EscalationLevel,
        TriggeredAtUtc = e.TriggeredAtUtc,
        AcknowledgedAtUtc = e.AcknowledgedAtUtc,
        AcknowledgedByUserId = e.AcknowledgedByUserId,
        EscalatedAtUtc = e.EscalatedAtUtc,
        ResolvedAtUtc = e.ResolvedAtUtc,
        ReferenceId = e.ReferenceId,
        Link = e.Link,
        RuleId = e.RuleId
    };

    private static AlertDeliveryDto ToDeliveryDto(NotificationDelivery d) => new()
    {
        Id = d.Id,
        Channel = d.Channel,
        Status = d.Status,
        Recipient = d.Recipient,
        RecipientName = d.RecipientName,
        Subject = d.Subject,
        Message = d.Message,
        Severity = d.Severity,
        Link = d.Link,
        AttemptCount = d.AttemptCount,
        MaxAttempts = d.MaxAttempts,
        ScheduledAtUtc = d.ScheduledAtUtc,
        SentAtUtc = d.SentAtUtc,
        DeliveredAtUtc = d.DeliveredAtUtc,
        FailedAtUtc = d.FailedAtUtc,
        Provider = d.Provider,
        ProviderMessageId = d.ProviderMessageId,
        ErrorMessage = d.ErrorMessage,
        CreatedAtUtc = d.CreatedAtUtc,
        Attempts = d.Attempts.Select(a => new AlertDeliveryAttemptDto
        {
            Id = a.Id,
            AttemptNumber = a.AttemptNumber,
            Status = a.Status,
            Provider = a.Provider,
            ProviderMessageId = a.ProviderMessageId,
            ErrorMessage = a.ErrorMessage,
            AttemptedAtUtc = a.AttemptedAtUtc
        }).ToList()
    };
}
