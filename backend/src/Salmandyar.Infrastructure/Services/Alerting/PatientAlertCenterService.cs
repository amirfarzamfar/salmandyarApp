using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Application.Services.Users;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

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

    private readonly ApplicationDbContext _db;
    private readonly ITenantContext _tenant;
    private readonly IAlertRuleResolver _resolver;
    private readonly IAuditLogService _audit;

    public PatientAlertCenterService(
        ApplicationDbContext db,
        ITenantContext tenant,
        IAlertRuleResolver resolver,
        IAuditLogService audit)
    {
        _db = db;
        _tenant = tenant;
        _resolver = resolver;
        _audit = audit;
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
                ConsentStatus = AlertConsentStatus.Unknown
            };
        }

        var dto = new PatientNotificationProfileDto
        {
            CareRecipientId = patientId,
            IsEnabled = profile.IsEnabled,
            InheritOrganizationSettings = profile.InheritOrganizationSettings,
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

        profile.IsEnabled = request.IsEnabled;
        profile.InheritOrganizationSettings = request.InheritOrganizationSettings;
        profile.ConsentStatus = request.ConsentStatus;
        profile.Notes = request.Notes;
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

        // ۲) سوپروایزرهای سازمان‌های بیمار
        var organizationIds = await _db.PatientOrganizations.AsNoTracking()
            .Where(po => po.CareRecipientId == patientId && po.UnlinkedAt == null)
            .Select(po => po.OrganizationId)
            .Distinct()
            .ToListAsync(ct);

        if (organizationIds.Count > 0)
        {
            var supervisorIds = await (
                from u in _db.Users
                join ur in _db.UserRoles on u.Id equals ur.UserId
                join r in _db.Roles on ur.RoleId equals r.Id
                where u.IsActive && r.Name == Roles.Supervisor &&
                      (_db.OrganizationMembers.Any(m => m.RemovedAt == null && organizationIds.Contains(m.OrganizationId) && m.UserId == u.Id) ||
                       _db.EmployeeOrganizations.Any(e => e.LeftAt == null && organizationIds.Contains(e.OrganizationId) && e.UserId == u.Id))
                select u.Id).Distinct().ToListAsync(ct);

            var supervisorDetails = await _db.Users.AsNoTracking()
                .Where(u => supervisorIds.Contains(u.Id))
                .Select(u => new { u.Id, u.FirstName, u.LastName, u.PhoneNumber, u.Email })
                .ToListAsync(ct);

            foreach (var s in supervisorDetails)
            {
                candidates.Add(new DefaultRecipientCandidate(
                    AlertRecipientRelationship.OrganizationManager,
                    s.Id,
                    $"{s.FirstName} {s.LastName}".Trim(),
                    s.PhoneNumber,
                    s.Email,
                    "گیرندهٔ پیش‌فرض — سوپروایزر"));
            }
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
