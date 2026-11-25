using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

public class CarePlanVitalMonitorService : CarePlanServiceBase, ICarePlanVitalMonitorService
{
    private readonly ITenantContext _tenant;

    public CarePlanVitalMonitorService(ApplicationDbContext context, IPatientService patientService, ITenantContext tenant)
        : base(context, patientService, tenant)
    {
        _tenant = tenant;
    }

    public async Task<List<CarePlanVitalMonitorDto>> GetMonitorsAsync(int carePlanId, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanReadAsync(carePlanId, actor, ct);
        return await Context.CarePlanVitalMonitors.AsNoTracking()
            .Where(x => x.CarePlanId == carePlanId)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderBy(x => x.Metric)
            .Select(x => new CarePlanVitalMonitorDto
            {
                Id = x.Id,
                CarePlanId = x.CarePlanId,
                Metric = x.Metric,
                IsEnabled = x.IsEnabled,
                FrequencyPerDay = x.FrequencyPerDay,
                AlertLowerBound = x.AlertLowerBound,
                AlertUpperBound = x.AlertUpperBound,
                AlertInstruction = x.AlertInstruction,
                OrderSourceText = x.OrderSourceText,
                OrderedByUserId = x.OrderedByUserId,
                CreatedAtUtc = x.CreatedAtUtc
            })
            .ToListAsync(ct);
    }

    public async Task<CarePlanVitalMonitorDto> UpsertMonitorAsync(int carePlanId, UpsertCarePlanVitalMonitorDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanWriteAsync(carePlanId, actor, ct);

        var monitor = await Context.CarePlanVitalMonitors
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.CarePlanId == carePlanId && x.Metric == dto.Metric, ct);

        var oldJson = monitor is null ? null : System.Text.Json.JsonSerializer.Serialize(
            new { monitor.IsEnabled, monitor.FrequencyPerDay, monitor.AlertLowerBound, monitor.AlertUpperBound }, JsonOptions);

        if (monitor is null)
        {
            monitor = new CarePlanVitalMonitor { CarePlanId = carePlanId, Metric = dto.Metric, CreatedAtUtc = DateTime.UtcNow };
            Context.CarePlanVitalMonitors.Add(monitor);
        }

        monitor.IsEnabled = dto.IsEnabled;
        monitor.FrequencyPerDay = dto.FrequencyPerDay;
        monitor.AlertLowerBound = dto.AlertLowerBound;
        monitor.AlertUpperBound = dto.AlertUpperBound;
        monitor.AlertInstruction = dto.AlertInstruction?.Trim();
        monitor.OrderSourceText = dto.OrderSourceText?.Trim();
        monitor.OrderedByUserId = actor.UserId;

        await SaveAsync(ct);

        AddChangeLog(carePlanId, nameof(CarePlanVitalMonitor), monitor.Id.ToString(),
            oldJson is null ? "Create" : "Update", oldJson,
            System.Text.Json.JsonSerializer.Serialize(
                new { monitor.IsEnabled, monitor.FrequencyPerDay, monitor.AlertLowerBound, monitor.AlertUpperBound }, JsonOptions),
            null, actor);
        await SaveAsync(ct);

        return Map(monitor);
    }

    public async Task DeleteMonitorAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        var monitor = await Context.CarePlanVitalMonitors
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("پیکربندی پایش یافت نشد.");

        await RequirePlanWriteAsync(monitor.CarePlanId, actor, ct);

        Context.CarePlanVitalMonitors.Remove(monitor);
        AddChangeLog(monitor.CarePlanId, nameof(CarePlanVitalMonitor), id.ToString(), "Delete",
            System.Text.Json.JsonSerializer.Serialize(new { monitor.Metric }, JsonOptions), null, null, actor);
        await SaveAsync(ct);
    }

    public async Task<List<CareVitalReadingDto>> GetReadingsAsync(int carePlanId, int metric, DateTime? from, DateTime? to, int take, CarePlanActor actor, CancellationToken ct = default)
    {
        var plan = await RequirePlanReadAsync(carePlanId, actor, ct);
        var metricEnum = (CareVitalMetric)metric;

        // شاخص‌هایی که منبع داده در VitalSign ندارند
        if (metricEnum is CareVitalMetric.Weight or CareVitalMetric.FluidIntake)
            return new List<CareVitalReadingDto>();

        var limit = take is < 1 or > 500 ? 100 : take;

        var q = Context.VitalSigns.AsNoTracking().Where(x => x.CareRecipientId == plan.CareRecipientId);
        if (from.HasValue) q = q.Where(x => x.MeasuredAt >= from.Value);
        if (to.HasValue) q = q.Where(x => x.MeasuredAt <= to.Value);

        var rows = await q
            .OrderByDescending(x => x.MeasuredAt)
            .Take(limit)
            .Select(x => new
            {
                x.Id,
                x.SystolicBloodPressure,
                x.DiastolicBloodPressure,
                x.PulseRate,
                x.RespiratoryRate,
                x.BodyTemperature,
                x.OxygenSaturation,
                x.BloodSugar,
                x.Note,
                x.MeasuredAt,
                x.RecordedAt,
                RecorderName = x.Recorder != null ? x.Recorder.FirstName + " " + x.Recorder.LastName : null
            })
            .ToListAsync(ct);

        return rows.Select(x => new CareVitalReadingDto
        {
            Id = x.Id,
            Metric = metricEnum,
            PrimaryValue = metricEnum switch
            {
                CareVitalMetric.BloodPressure => x.SystolicBloodPressure,
                CareVitalMetric.PulseRate => x.PulseRate,
                CareVitalMetric.BodyTemperature => x.BodyTemperature,
                CareVitalMetric.RespiratoryRate => x.RespiratoryRate,
                CareVitalMetric.SpO2 => x.OxygenSaturation,
                CareVitalMetric.BloodSugar => x.BloodSugar,
                _ => null
            },
            SecondaryValue = metricEnum == CareVitalMetric.BloodPressure ? x.DiastolicBloodPressure : null,
            Unit = metricEnum switch
            {
                CareVitalMetric.BloodPressure => "mmHg",
                CareVitalMetric.PulseRate => "bpm",
                CareVitalMetric.BodyTemperature => "°C",
                CareVitalMetric.RespiratoryRate => "/min",
                CareVitalMetric.SpO2 => "%",
                CareVitalMetric.BloodSugar => "mg/dL",
                _ => null
            },
            Note = x.Note,
            RecordedByName = x.RecorderName,
            MeasuredAt = x.MeasuredAt,
            RecordedAt = x.RecordedAt
        }).ToList();
    }

    private static CarePlanVitalMonitorDto Map(CarePlanVitalMonitor x) => new()
    {
        Id = x.Id,
        CarePlanId = x.CarePlanId,
        Metric = x.Metric,
        IsEnabled = x.IsEnabled,
        FrequencyPerDay = x.FrequencyPerDay,
        AlertLowerBound = x.AlertLowerBound,
        AlertUpperBound = x.AlertUpperBound,
        AlertInstruction = x.AlertInstruction,
        OrderSourceText = x.OrderSourceText,
        OrderedByUserId = x.OrderedByUserId,
        CreatedAtUtc = x.CreatedAtUtc
    };
}
