using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

/// <summary>
/// پایه مشترک سرویس‌های ماژول برنامه مراقبتی: کنترل دسترسی، ثبت تاریخچه/Audit،
/// نسخه‌بندی (Snapshot + Hash) و ذخیره‌سازی ایمن.
/// </summary>
public abstract class CarePlanServiceBase
{
    protected readonly ApplicationDbContext Context;
    protected readonly IPatientService PatientService;

    // Context سازمانی برای ایزوله‌سازی داده. برای زیرکلاس‌های غیرحساس (مثل کاتالوگ دسته‌ها)
    // ممکن است null باشد که در آن حالت محدودسازی انجام نمی‌شود.
    private readonly ITenantContext? _tenant;

    protected static readonly JsonSerializerOptions JsonOptions = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    protected CarePlanServiceBase(ApplicationDbContext context, IPatientService patientService, ITenantContext? tenant = null)
    {
        Context = context;
        PatientService = patientService;
        _tenant = tenant;
    }

    // ---------- کنترل دسترسی ----------

    /// <summary>آیا کاربر به این بیمار دسترسی دارد (مالکیت بیمار/خانواده یا تخصیص فعال پرستار)؟</summary>
    protected async Task<bool> HasPatientAccessAsync(string userId, int careRecipientId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(userId)) return false;

        var isOwnPatient = await Context.CareRecipients.AsNoTracking()
            .AnyAsync(x => x.Id == careRecipientId && (x.UserId == userId || x.FamilyMemberId == userId), ct);
        if (isOwnPatient) return true;

        return await PatientService.IsCaregiverAssignedToPatientNowAsync(userId, careRecipientId);
    }

    /// <summary>
    /// شناسهٔ بیمارانی که این پرستار در بازهٔ تخصیص فعال جاری (تا یک ساعت پس از پایان شیفت) به آن‌ها دسترسی دارد.
    /// </summary>
    protected Task<IReadOnlyList<int>> GetShiftActivePatientIdsAsync(string caregiverId)
        => PatientService.GetActiveAssignedPatientIdsAsync(caregiverId);

    /// <summary>
    /// اعمال سیاست دسترسی شیفت‌محور پرستار (نقش مراقبتی): دسترسی به بیمار فقط در بازهٔ شیفت جاری و
    /// تا یک ساعت پس از پایان آن — هم‌سیاست با پرونده بیمار و گزارش پرستاری.
    /// مدیر/سوپروایزر و بیمار/خانواده از این محدودیت مستثنا هستند.
    /// </summary>
    protected async Task EnsureCaregiverShiftAccessAsync(int careRecipientId, CarePlanActor actor, CancellationToken ct)
    {
        if (actor.IsSupervisorLike || actor.IsPatientLike || !actor.IsCaregiverRole) return;
        if (!await HasPatientAccessAsync(actor.UserId, careRecipientId, ct))
            throw CarePlanException.Forbidden("دسترسی به این بیمار تنها در بازهٔ شیفت جاری و تا یک ساعت پس از پایان آن مجاز است.");
    }

    /// <summary>بارگذاری برنامه با کنترل دسترسی (خواندن).</summary>
    protected async Task<CarePlan> RequirePlanReadAsync(int planId, CarePlanActor actor, CancellationToken ct)
    {
        var query = Context.CarePlans.Include(x => x.CareRecipient).AsQueryable();
        if (_tenant is { } tenant)
            query = query.Where(x => Context.VisibleCareRecipientIds(tenant).Contains(x.CareRecipientId));

        var plan = await query
            .FirstOrDefaultAsync(x => x.Id == planId, ct)
            ?? throw CarePlanException.NotFound("برنامه مراقبتی یافت نشد.");

        await EnsurePlanAccessAsync(plan, actor, ct);
        return plan;
    }

    /// <summary>بارگذاری برنامه با کنترل دسترسی (نوشتن) — فقط نقش‌های مدیریتی/سوپروایزر یا مسئول برنامه.</summary>
    protected async Task<CarePlan> RequirePlanWriteAsync(int planId, CarePlanActor actor, CancellationToken ct)
    {
        var query = Context.CarePlans.Include(x => x.CareRecipient).AsQueryable();
        if (_tenant is { } tenant)
            query = query.Where(x => Context.VisibleCareRecipientIds(tenant).Contains(x.CareRecipientId));

        var plan = await query
            .FirstOrDefaultAsync(x => x.Id == planId, ct)
            ?? throw CarePlanException.NotFound("برنامه مراقبتی یافت نشد.");

        if (actor.IsSupervisorLike) return plan;

        await EnsureCaregiverShiftAccessAsync(plan.CareRecipientId, actor, ct);

        var allowed = plan.PrimaryCaregiverId == actor.UserId
                      || await HasPatientAccessAsync(actor.UserId, plan.CareRecipientId, ct);
        if (!allowed) throw CarePlanException.Forbidden("دسترسی به این برنامه مراقبتی مجاز نیست.");

        return plan;
    }

    protected async Task EnsurePlanAccessAsync(CarePlan plan, CarePlanActor actor, CancellationToken ct)
    {
        // مدیریت و سوپروایزر بدون محدودیت مالکیت (با مجوز نقش در کنترلر).
        if (actor.IsSupervisorLike) return;

        if (actor.IsPatientLike)
        {
            var owns = plan.CareRecipient.UserId == actor.UserId || plan.CareRecipient.FamilyMemberId == actor.UserId;
            if (owns) return;
            throw CarePlanException.NotFound("برنامه مراقبتی یافت نشد.");
        }

        await EnsureCaregiverShiftAccessAsync(plan.CareRecipientId, actor, ct);

        var ok = plan.PrimaryCaregiverId == actor.UserId
                 || plan.SupervisorId == actor.UserId
                 || await HasPatientAccessAsync(actor.UserId, plan.CareRecipientId, ct);
        if (!ok) throw CarePlanException.Forbidden("دسترسی به این برنامه مراقبتی مجاز نیست.");
    }

    // ---------- ثبت تاریخچه و Audit ----------

    protected void AddChangeLog(
        int carePlanId,
        string entityName,
        string? entityId,
        string action,
        string? oldValueJson,
        string? newValueJson,
        string? reason,
        CarePlanActor actor,
        string? ipAddress = null)
    {
        Context.CarePlanChangeLogs.Add(new CarePlanChangeLog
        {
            CarePlanId = carePlanId,
            EntityName = entityName,
            EntityId = entityId,
            Action = action,
            OldValueJson = oldValueJson,
            NewValueJson = newValueJson,
            Reason = reason,
            ActorUserId = actor.UserId,
            ActorName = actor.DisplayName,
            ActorRole = actor.PrimaryRole,
            IpAddress = ipAddress,
            CreatedAtUtc = DateTime.UtcNow
        });
    }

    protected void AddAudit(CarePlanActor actor, string action, string entityName, string? entityId, string? details = null, string? ipAddress = null)
    {
        Context.AuditLogs.Add(new AuditLog
        {
            UserId = actor.UserId,
            Action = action,
            EntityName = entityName,
            EntityId = entityId,
            Details = details,
            IpAddress = ipAddress,
            CreatedAt = DateTime.UtcNow
        });
    }

    // ---------- ذخیره‌سازی ایمن ----------

    protected async Task SaveAsync(CancellationToken ct)
    {
        try
        {
            await Context.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw CarePlanException.Conflict("اطلاعات هم‌زمان تغییر کرده است؛ لطفاً بازخوانی کنید.");
        }
        catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "23505" })
        {
            throw CarePlanException.Conflict("رکورد تکراری است؛ عملیات مجدداً امکان‌پذیر نیست.");
        }
    }

    // ---------- نسخه‌بندی ----------

    protected async Task<CarePlanVersion> WriteVersionAsync(CarePlan plan, string changeSummary, CarePlanActor actor, CancellationToken ct)
    {
        var snapshot = await BuildSnapshotAsync(plan.Id, ct);
        var hash = ComputeSha256(snapshot);

        var version = new CarePlanVersion
        {
            CarePlanId = plan.Id,
            VersionNumber = plan.Version,
            SnapshotJson = snapshot,
            ContentHash = hash,
            ChangeSummary = changeSummary,
            ChangedById = actor.UserId,
            ChangedByName = actor.DisplayName,
            ChangedAtUtc = DateTime.UtcNow
        };
        Context.CarePlanVersions.Add(version);
        return version;
    }

    protected async Task<string> BuildSnapshotAsync(int carePlanId, CancellationToken ct)
    {
        var plan = await Context.CarePlans.AsNoTracking().FirstAsync(x => x.Id == carePlanId, ct);
        var assessment = await Context.CarePlanAssessments.AsNoTracking()
            .Where(x => x.CarePlanId == carePlanId)
            .OrderByDescending(x => x.RecordedAtUtc)
            .FirstOrDefaultAsync(ct);
        var goals = await Context.CareGoals.AsNoTracking().Where(x => x.CarePlanId == carePlanId)
            .OrderBy(x => x.OrderIndex).ToListAsync(ct);
        var tasks = await Context.CareTasks.AsNoTracking().Where(x => x.CarePlanId == carePlanId)
            .OrderBy(x => x.OrderIndex).ToListAsync(ct);
        var medications = await Context.CarePlanMedicationItems.AsNoTracking().Where(x => x.CarePlanId == carePlanId).ToListAsync(ct);
        var monitors = await Context.CarePlanVitalMonitors.AsNoTracking().Where(x => x.CarePlanId == carePlanId).ToListAsync(ct);

        var snapshot = new
        {
            Plan = new { plan.Id, plan.CareRecipientId, plan.Title, plan.Description, plan.StartDate, plan.EndDate, plan.Status, plan.Version, plan.PrimaryCaregiverId, plan.SupervisorId },
            Assessment = assessment,
            Goals = goals,
            Tasks = tasks,
            Medications = medications,
            VitalMonitors = monitors,
            GeneratedAtUtc = DateTime.UtcNow
        };

        return JsonSerializer.Serialize(snapshot, JsonOptions);
    }

    protected static string ComputeSha256(string content)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(content));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    // ---------- کمکی‌های تبدیل ----------

    protected static string FormatTime(TimeSpan time) => time.ToString(@"hh\:mm");

    protected static TimeSpan ParseTime(string value) =>
        TimeSpan.TryParseExact(value?.Trim(), @"hh\:mm", null, out var ts)
            ? ts
            : TimeSpan.Zero;

    protected static List<string> DeserializeStringList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<string>();
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();
        }
        catch
        {
            return new List<string>();
        }
    }

    protected static string SerializeStringList(IEnumerable<string>? values)
    {
        var list = values?.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct().ToList()
                   ?? new List<string>();
        return JsonSerializer.Serialize(list, JsonOptions);
    }

    protected static List<string> TimesFromJson(string? json) => DeserializeStringList(json);

    /// <summary>تبدیل روزهای هفته (نام کامل یا مخفف انگلیسی) به <see cref="DayOfWeek"/>.</summary>
    protected static HashSet<DayOfWeek> ParseWeekDays(IEnumerable<string>? tokens)
    {
        var result = new HashSet<DayOfWeek>();
        if (tokens is null) return result;

        foreach (var token in tokens)
        {
            if (string.IsNullOrWhiteSpace(token)) continue;
            var t = token.Trim();
            var match = t.Length >= 3
                ? t[..3]
                : t;
            if (Enum.TryParse<DayOfWeek>(match, true, out var dow) == false) continue;
            result.Add(dow);
        }
        return result;
    }

    /// <summary>تولید لیست تاریخ‌های نمونه برای تکرار یک وظیفه در بازه مشخص.</summary>
    protected static IEnumerable<DateTime> EnumerateOccurrenceDates(CareTask task, DateTime fromUtc, DateTime toUtc)
    {
        var interval = task.RecurrenceInterval is > 0 ? task.RecurrenceInterval!.Value : 1;
        var startDate = task.TaskStartDate.Date;
        var endDate = (task.TaskEndDate?.Date) ?? toUtc.Date;
        var hardEnd = endDate < toUtc.Date ? endDate : toUtc.Date;
        var cursorStart = fromUtc.Date < startDate ? startDate : fromUtc.Date;

        switch (task.RecurrenceType)
        {
            case CareTaskRecurrenceType.Once:
                if (startDate >= fromUtc.Date && startDate <= hardEnd)
                    yield return startDate;
                break;

            case CareTaskRecurrenceType.Daily:
                for (var d = cursorStart; d <= hardEnd; d = d.AddDays(1))
                {
                    var diff = (d - startDate).Days;
                    if (diff < 0) continue;
                    if (diff % interval == 0) yield return d;
                }
                break;

            case CareTaskRecurrenceType.Weekly:
                for (var d = cursorStart; d <= hardEnd; d = d.AddDays(1))
                {
                    if (d.DayOfWeek != startDate.DayOfWeek) continue;
                    var weeks = ((d - startDate).Days) / 7;
                    if (weeks < 0) continue;
                    if (weeks % interval == 0) yield return d;
                }
                break;

            case CareTaskRecurrenceType.SelectedWeekDays:
                var days = ParseWeekDays(DeserializeStringList(task.WeekDaysJson));
                if (days.Count == 0) break;
                for (var d = cursorStart; d <= hardEnd; d = d.AddDays(1))
                {
                    if (days.Contains(d.DayOfWeek)) yield return d;
                }
                break;

            case CareTaskRecurrenceType.Monthly:
                var dom = task.DayOfMonth ?? startDate.Day;
                for (var d = cursorStart; d <= hardEnd; d = d.AddDays(1))
                {
                    if (d.Day != dom) continue;
                    var months = ((d.Year - startDate.Year) * 12) + (d.Month - startDate.Month);
                    if (months < 0) continue;
                    if (months % interval == 0) yield return d;
                }
                break;
        }
    }
}
