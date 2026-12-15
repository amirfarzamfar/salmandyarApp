using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Application.Services.Users;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>
/// CRUD و نسخه‌بندی کتابخانهٔ الگوهای قواعد هشدار و بانک الگوهای پیام.
/// هر ویرایشی که آستانه‌های بالینی را تغییر دهد، ردیف نسخهٔ جدید می‌سازد (Draft) و نسخهٔ قبلی
/// از حالت <c>IsLatest</c> خارج می‌شود؛ تأیید به‌صورت صریح ثبت می‌گردد.
/// </summary>
public class AlertTemplateLibraryService : IAlertTemplateLibraryService
{
    private const string AuditEntityRuleTemplate = "AlertRuleTemplate";
    private const string AuditEntityMessageTemplate = "NotificationMessageTemplate";

    private readonly ApplicationDbContext _db;
    private readonly ITenantContext _tenant;
    private readonly IAuditLogService _audit;

    public AlertTemplateLibraryService(ApplicationDbContext db, ITenantContext tenant, IAuditLogService audit)
    {
        _db = db;
        _tenant = tenant;
        _audit = audit;
    }

    // ======================= الگوهای قواعد =======================

    public async Task<List<AlertRuleTemplateDto>> GetTemplatesAsync(
        AlertRuleTemplateCategory? category, bool includeGlobal, CancellationToken ct = default)
    {
        var scopedOrg = _tenant.ScopedOrganizationId();
        var effectiveIncludeGlobal = includeGlobal || scopedOrg == null;

        var query = _db.AlertRuleTemplates.AsNoTracking().Where(t => t.IsLatest);
        query = query.Where(t =>
            (effectiveIncludeGlobal && t.OrganizationId == null) ||
            (scopedOrg != null && t.OrganizationId == scopedOrg));

        if (category.HasValue) query = query.Where(t => t.Category == category.Value);

        var templates = await query
            .OrderBy(t => t.Category).ThenBy(t => t.Name)
            .Include(t => t.Items)
            .ToListAsync(ct);

        return templates.Select(ToTemplateDto).ToList();
    }

    public async Task<AlertRuleTemplateDto> GetTemplateAsync(int id, CancellationToken ct = default)
    {
        var template = await _db.AlertRuleTemplates.AsNoTracking()
            .Include(t => t.Items)
            .FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new InvalidOperationException("الگو یافت نشد.");

        await EnsureVisibleAsync(template, ct);
        return ToTemplateDto(template);
    }

    public async Task<AlertRuleTemplateDto> CreateTemplateAsync(
        SaveAlertRuleTemplateRequest request, string? actorUserId, CancellationToken ct = default)
    {
        var scopedOrg = _tenant.ScopedOrganizationId();

        var template = new AlertRuleTemplate
        {
            TemplateGroupKey = Guid.NewGuid(),
            OrganizationId = scopedOrg,
            Code = request.Code,
            Name = request.Name,
            Description = request.Description,
            Category = request.Category,
            DiseaseTag = request.DiseaseTag,
            Version = 1,
            IsLatest = true,
            IsActive = request.IsActive,
            IsGlobal = scopedOrg is null,
            ApprovalStatus = AlertApprovalStatus.Draft,
            CreatedByUserId = actorUserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        ApplyTemplateItems(template, request.Items);
        _db.AlertRuleTemplates.Add(template);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Create", AuditEntityRuleTemplate, template.Id.ToString(), null);

        return ToTemplateDto(template);
    }

    public async Task<AlertRuleTemplateDto> UpdateTemplateAsync(
        int id, SaveAlertRuleTemplateRequest request, string? actorUserId, CancellationToken ct = default)
    {
        var current = await _db.AlertRuleTemplates
            .FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new InvalidOperationException("الگو یافت نشد.");
        await EnsureVisibleAsync(current, ct);

        // نسخهٔ قبلی از جریان خارج می‌شود.
        current.IsLatest = false;
        current.UpdatedAtUtc = DateTime.UtcNow;

        var next = new AlertRuleTemplate
        {
            TemplateGroupKey = current.TemplateGroupKey,
            OrganizationId = current.OrganizationId,
            Code = string.IsNullOrWhiteSpace(request.Code) ? current.Code : request.Code,
            Name = request.Name,
            Description = request.Description,
            Category = request.Category,
            DiseaseTag = request.DiseaseTag,
            Version = current.Version + 1,
            IsLatest = true,
            IsActive = request.IsActive,
            IsGlobal = current.IsGlobal,
            ApprovalStatus = AlertApprovalStatus.Draft,
            CreatedByUserId = actorUserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        ApplyTemplateItems(next, request.Items);
        _db.AlertRuleTemplates.Add(next);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Version", AuditEntityRuleTemplate, next.Id.ToString(), null);

        return ToTemplateDto(next);
    }

    public async Task<AlertRuleTemplateDto> CloneTemplateAsync(
        int id, string? actorUserId, CancellationToken ct = default)
    {
        var source = await _db.AlertRuleTemplates.AsNoTracking()
            .Include(t => t.Items)
            .FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new InvalidOperationException("الگو یافت نشد.");
        await EnsureVisibleAsync(source, ct);

        var clone = new AlertRuleTemplate
        {
            TemplateGroupKey = Guid.NewGuid(),
            OrganizationId = _tenant.ScopedOrganizationId(),
            Code = source.Code + "_copy",
            Name = source.Name + " (کپی)",
            Description = source.Description,
            Category = source.Category,
            DiseaseTag = source.DiseaseTag,
            Version = 1,
            IsLatest = true,
            IsActive = source.IsActive,
            IsGlobal = false,
            ApprovalStatus = AlertApprovalStatus.Draft,
            CreatedByUserId = actorUserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        foreach (var item in source.Items.OrderBy(i => i.SortOrder).ThenBy(i => i.Id))
        {
            clone.Items.Add(CopyItem(item));
        }

        _db.AlertRuleTemplates.Add(clone);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Clone", AuditEntityRuleTemplate, clone.Id.ToString(), null);

        return ToTemplateDto(clone);
    }

    public async Task<AlertRuleTemplateDto> ApproveTemplateAsync(
        int id, string? actorUserId, CancellationToken ct = default)
    {
        var template = await _db.AlertRuleTemplates
            .Include(t => t.Items)
            .FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new InvalidOperationException("الگو یافت نشد.");
        await EnsureVisibleAsync(template, ct);

        template.ApprovalStatus = AlertApprovalStatus.Approved;
        template.ApprovedByUserId = actorUserId;
        template.ApprovedAtUtc = DateTime.UtcNow;
        template.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Approve", AuditEntityRuleTemplate, template.Id.ToString(), null);

        return ToTemplateDto(template);
    }

    public async Task<List<AlertRuleTemplateDto>> GetTemplateVersionsAsync(
        Guid groupKey, CancellationToken ct = default)
    {
        var versions = await _db.AlertRuleTemplates.AsNoTracking()
            .Where(t => t.TemplateGroupKey == groupKey)
            .OrderByDescending(t => t.Version)
            .Include(t => t.Items)
            .ToListAsync(ct);

        return versions.Select(ToTemplateDto).ToList();
    }

    // ======================= الگوهای پیام =======================

    public async Task<List<NotificationMessageTemplateDto>> GetMessageTemplatesAsync(
        string? eventKey, AlertSeverity? severity, NotificationDeliveryChannel? channel,
        AlertEventSourceType? sourceType, CancellationToken ct = default)
    {
        var scopedOrg = _tenant.ScopedOrganizationId();

        var query = _db.NotificationMessageTemplates.AsNoTracking().Where(t => t.IsLatest);
        query = query.Where(t =>
            (scopedOrg == null && t.OrganizationId == null) ||
            (scopedOrg != null && (t.OrganizationId == null || t.OrganizationId == scopedOrg)));

        if (!string.IsNullOrWhiteSpace(eventKey)) query = query.Where(t => t.EventKey == eventKey);
        if (severity.HasValue) query = query.Where(t => t.Severity == severity.Value);
        if (channel.HasValue) query = query.Where(t => t.Channel == channel.Value);
        if (sourceType.HasValue) query = query.Where(t => t.SourceType == sourceType.Value);

        var templates = await query
            .OrderBy(t => t.Name)
            .ToListAsync(ct);

        return templates.Select(ToMessageTemplateDto).ToList();
    }

    public async Task<NotificationMessageTemplateDto> CreateMessageTemplateAsync(
        SaveNotificationMessageTemplateRequest request, string? actorUserId, CancellationToken ct = default)
    {
        var scopedOrg = _tenant.ScopedOrganizationId();

        var template = new NotificationMessageTemplate
        {
            TemplateGroupKey = Guid.NewGuid(),
            OrganizationId = scopedOrg,
            Code = request.Code,
            Name = request.Name,
            Category = request.Category,
            SourceType = request.SourceType,
            EventKey = request.EventKey,
            Severity = request.Severity,
            Channel = request.Channel,
            TargetRelationship = request.TargetRelationship,
            TargetRolesCsv = JoinRoles(request.TargetRoles),
            Title = request.Title,
            Body = request.Body,
            Version = 1,
            IsLatest = true,
            IsActive = request.IsActive,
            ApprovalStatus = AlertApprovalStatus.Draft,
            CreatedByUserId = actorUserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        _db.NotificationMessageTemplates.Add(template);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Create", AuditEntityMessageTemplate, template.Id.ToString(), null);

        return ToMessageTemplateDto(template);
    }

    public async Task<NotificationMessageTemplateDto> UpdateMessageTemplateAsync(
        int id, SaveNotificationMessageTemplateRequest request, string? actorUserId, CancellationToken ct = default)
    {
        var current = await _db.NotificationMessageTemplates
            .FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new InvalidOperationException("الگوی پیام یافت نشد.");
        await EnsureMessageVisibleAsync(current, ct);

        current.IsLatest = false;
        current.UpdatedAtUtc = DateTime.UtcNow;

        var next = new NotificationMessageTemplate
        {
            TemplateGroupKey = current.TemplateGroupKey,
            OrganizationId = current.OrganizationId,
            Code = string.IsNullOrWhiteSpace(request.Code) ? current.Code : request.Code,
            Name = request.Name,
            Category = request.Category,
            SourceType = request.SourceType,
            EventKey = request.EventKey,
            Severity = request.Severity,
            Channel = request.Channel,
            TargetRelationship = request.TargetRelationship,
            TargetRolesCsv = JoinRoles(request.TargetRoles),
            Title = request.Title,
            Body = request.Body,
            Version = current.Version + 1,
            IsLatest = true,
            IsActive = request.IsActive,
            ApprovalStatus = AlertApprovalStatus.Draft,
            CreatedByUserId = actorUserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        _db.NotificationMessageTemplates.Add(next);
        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Version", AuditEntityMessageTemplate, next.Id.ToString(), null);

        return ToMessageTemplateDto(next);
    }

    public async Task<NotificationMessageTemplateDto> ApproveMessageTemplateAsync(
        int id, string? actorUserId, CancellationToken ct = default)
    {
        var template = await _db.NotificationMessageTemplates
            .FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new InvalidOperationException("الگوی پیام یافت نشد.");
        await EnsureMessageVisibleAsync(template, ct);

        template.ApprovalStatus = AlertApprovalStatus.Approved;
        template.ApprovedByUserId = actorUserId;
        template.ApprovedAtUtc = DateTime.UtcNow;
        template.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
        await AuditAsync(actorUserId, "Approve", AuditEntityMessageTemplate, template.Id.ToString(), null);

        return ToMessageTemplateDto(template);
    }

    // ======================= کمکی‌ها =======================

    private void ApplyTemplateItems(AlertRuleTemplate template, List<AlertRuleTemplateItemDto>? items)
    {
        var order = 0;
        foreach (var item in items ?? new List<AlertRuleTemplateItemDto>())
        {
            template.Items.Add(new AlertRuleTemplateItem
            {
                SourceType = item.SourceType,
                EventKey = item.EventKey,
                Metric = item.Metric,
                MeasurementType = item.MeasurementType,
                ComparisonOperator = item.ComparisonOperator,
                ThresholdLow = item.ThresholdLow,
                ThresholdHigh = item.ThresholdHigh,
                BaselineValue = item.BaselineValue,
                Unit = item.Unit,
                Severity = item.Severity,
                SustainedMinutes = item.SustainedMinutes,
                ConfirmationCount = Math.Max(1, item.ConfirmationCount),
                CooldownMinutes = Math.Max(1, item.CooldownMinutes),
                RepeatIntervalMinutes = item.RepeatIntervalMinutes,
                AlertInstruction = item.AlertInstruction,
                IsCriticalSafety = item.IsCriticalSafety,
                SortOrder = item.SortOrder == 0 ? order : item.SortOrder,
                CreatedAtUtc = DateTime.UtcNow
            });
            order++;
        }
    }

    private static AlertRuleTemplateItem CopyItem(AlertRuleTemplateItem item) => new()
    {
        SourceType = item.SourceType,
        EventKey = item.EventKey,
        Metric = item.Metric,
        MeasurementType = item.MeasurementType,
        ComparisonOperator = item.ComparisonOperator,
        ThresholdLow = item.ThresholdLow,
        ThresholdHigh = item.ThresholdHigh,
        BaselineValue = item.BaselineValue,
        Unit = item.Unit,
        Severity = item.Severity,
        SustainedMinutes = item.SustainedMinutes,
        ConfirmationCount = item.ConfirmationCount,
        CooldownMinutes = item.CooldownMinutes,
        RepeatIntervalMinutes = item.RepeatIntervalMinutes,
        AlertInstruction = item.AlertInstruction,
        IsCriticalSafety = item.IsCriticalSafety,
        SortOrder = item.SortOrder,
        CreatedAtUtc = DateTime.UtcNow
    };

    private Task EnsureVisibleAsync(AlertRuleTemplate template, CancellationToken ct)
    {
        if (template.OrganizationId is null) return Task.CompletedTask;
        var scopedOrg = _tenant.ScopedOrganizationId();
        if (scopedOrg != template.OrganizationId)
        {
            throw new UnauthorizedAccessException("این الگو برای سازمان جاری قابل دسترسی نیست.");
        }
        return Task.CompletedTask;
    }

    private Task EnsureMessageVisibleAsync(NotificationMessageTemplate template, CancellationToken ct)
    {
        if (template.OrganizationId is null) return Task.CompletedTask;
        var scopedOrg = _tenant.ScopedOrganizationId();
        if (scopedOrg != template.OrganizationId)
        {
            throw new UnauthorizedAccessException("این الگوی پیام برای سازمان جاری قابل دسترسی نیست.");
        }
        return Task.CompletedTask;
    }

    private Task AuditAsync(string? actorUserId, string action, string entityName, string entityId, int? organizationId)
    {
        return _audit.LogAsync(actorUserId, action, entityName, entityId,
            organizationId.HasValue ? $"OrganizationId={organizationId}" : null, null);
    }

    private static string? JoinRoles(List<string>? roles) =>
        roles is null || roles.Count == 0 ? null : string.Join(",", roles.Distinct());

    private static List<string> SplitRoles(string? csv) =>
        string.IsNullOrWhiteSpace(csv)
            ? new List<string>()
            : csv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();

    private static AlertRuleTemplateDto ToTemplateDto(AlertRuleTemplate t) => new()
    {
        Id = t.Id,
        TemplateGroupKey = t.TemplateGroupKey,
        OrganizationId = t.OrganizationId,
        Code = t.Code,
        Name = t.Name,
        Description = t.Description,
        Category = t.Category,
        DiseaseTag = t.DiseaseTag,
        Version = t.Version,
        IsLatest = t.IsLatest,
        IsActive = t.IsActive,
        IsGlobal = t.IsGlobal,
        ApprovalStatus = t.ApprovalStatus,
        ApprovedByUserId = t.ApprovedByUserId,
        UpdatedAtUtc = t.UpdatedAtUtc,
        Items = t.Items.OrderBy(i => i.SortOrder).ThenBy(i => i.Id).Select(i => new AlertRuleTemplateItemDto
        {
            Id = i.Id,
            SourceType = i.SourceType,
            EventKey = i.EventKey,
            Metric = i.Metric,
            MeasurementType = i.MeasurementType,
            ComparisonOperator = i.ComparisonOperator,
            ThresholdLow = i.ThresholdLow,
            ThresholdHigh = i.ThresholdHigh,
            BaselineValue = i.BaselineValue,
            Unit = i.Unit,
            Severity = i.Severity,
            SustainedMinutes = i.SustainedMinutes,
            ConfirmationCount = i.ConfirmationCount,
            CooldownMinutes = i.CooldownMinutes,
            RepeatIntervalMinutes = i.RepeatIntervalMinutes,
            AlertInstruction = i.AlertInstruction,
            IsCriticalSafety = i.IsCriticalSafety,
            SortOrder = i.SortOrder
        }).ToList()
    };

    private static NotificationMessageTemplateDto ToMessageTemplateDto(NotificationMessageTemplate t) => new()
    {
        Id = t.Id,
        TemplateGroupKey = t.TemplateGroupKey,
        OrganizationId = t.OrganizationId,
        Code = t.Code,
        Name = t.Name,
        Category = t.Category,
        SourceType = t.SourceType,
        EventKey = t.EventKey,
        Severity = t.Severity,
        Channel = t.Channel,
        TargetRelationship = t.TargetRelationship,
        TargetRoles = SplitRoles(t.TargetRolesCsv),
        Title = t.Title,
        Body = t.Body,
        Version = t.Version,
        IsLatest = t.IsLatest,
        IsActive = t.IsActive,
        ApprovalStatus = t.ApprovalStatus,
        UpdatedAtUtc = t.UpdatedAtUtc
    };
}
