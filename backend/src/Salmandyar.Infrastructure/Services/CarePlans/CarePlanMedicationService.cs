using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Entities.Medications;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

public class CarePlanMedicationService : CarePlanServiceBase, ICarePlanMedicationService
{
    private readonly ITenantContext _tenant;

    public CarePlanMedicationService(ApplicationDbContext context, IPatientService patientService, ITenantContext tenant)
        : base(context, patientService, tenant)
    {
        _tenant = tenant;
    }

    public async Task<List<CarePlanMedicationDto>> GetMedicationsAsync(int carePlanId, CarePlanActor actor, CancellationToken ct = default)
    {
        await RequirePlanReadAsync(carePlanId, actor, ct);
        return await LoadMedicationsAsync(carePlanId, ct);
    }

    public async Task<CarePlanMedicationDto> GetMedicationByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        var item = await Context.CarePlanMedicationItems.AsNoTracking()
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("قلم دارویی یافت نشد.");
        await RequirePlanReadAsync(item.CarePlanId, actor, ct);
        return await MapOneAsync(id, ct);
    }

    public async Task<CarePlanMedicationDto> CreateMedicationAsync(CreateCarePlanMedicationItemDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var plan = await RequirePlanWriteAsync(dto.CarePlanId, actor, ct);

        if (dto.PatientMedicationId.HasValue)
        {
            var linked = await Context.PatientMedications.AsNoTracking()
                .FirstOrDefaultAsync(x => x.Id == dto.PatientMedicationId.Value, ct);
            if (linked is null || linked.CareRecipientId != plan.CareRecipientId)
                throw CarePlanException.BadRequest("داروی انتخاب‌شده در کاردکس دارویی این بیمار یافت نشد.");
        }

        var item = new CarePlanMedicationItem
        {
            CarePlanId = dto.CarePlanId,
            PatientMedicationId = dto.PatientMedicationId,
            Name = dto.Name.Trim(),
            Dosage = dto.Dosage.Trim(),
            Unit = dto.Unit.Trim(),
            Route = dto.Route.Trim(),
            FrequencyType = dto.FrequencyType,
            FrequencyDetail = dto.FrequencyDetail?.Trim(),
            TimesPerDayJson = SerializeStringList(dto.TimesPerDay),
            StartDate = dto.StartDate,
            EndDate = dto.EndDate,
            Instructions = dto.Instructions?.Trim(),
            Source = dto.Source,
            OrderSourceText = dto.OrderSourceText?.Trim(),
            IsConfirmed = false,
            Status = CareMedicationStatus.Active,
            CreatedById = actor.UserId,
            CreatedAtUtc = DateTime.UtcNow
        };

        Context.CarePlanMedicationItems.Add(item);
        await SaveAsync(ct);

        AddChangeLog(dto.CarePlanId, nameof(CarePlanMedicationItem), item.Id.ToString(), "Create", null,
            System.Text.Json.JsonSerializer.Serialize(new { item.Name, item.Dosage, item.Source }, JsonOptions), null, actor);
        AddAudit(actor, "CreateCarePlanMedication", nameof(CarePlanMedicationItem), item.Id.ToString());
        await SaveAsync(ct);

        return await MapOneAsync(item.Id, ct);
    }

    public async Task<CarePlanMedicationDto> UpdateMedicationAsync(int id, UpdateCarePlanMedicationItemDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var item = await Context.CarePlanMedicationItems
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("قلم دارویی یافت نشد.");
        var plan = await RequirePlanWriteAsync(item.CarePlanId, actor, ct);

        var oldJson = System.Text.Json.JsonSerializer.Serialize(new { item.Name, item.Dosage, item.Unit, item.Route }, JsonOptions);

        item.Name = dto.Name.Trim();
        item.Dosage = dto.Dosage.Trim();
        item.Unit = dto.Unit.Trim();
        item.Route = dto.Route.Trim();
        item.FrequencyType = dto.FrequencyType;
        item.FrequencyDetail = dto.FrequencyDetail?.Trim();
        item.TimesPerDayJson = SerializeStringList(dto.TimesPerDay);
        item.StartDate = dto.StartDate;
        item.EndDate = dto.EndDate;
        item.Instructions = dto.Instructions?.Trim();
        item.Source = dto.Source;
        if (!string.IsNullOrWhiteSpace(dto.OrderSourceText)) item.OrderSourceText = dto.OrderSourceText!.Trim();
        if (dto.PatientMedicationId.HasValue) item.PatientMedicationId = dto.PatientMedicationId;
        item.Status = dto.Status;

        // تغییر دوز/دستور دارویی روی برنامه فعال → نسخه جدید
        if (plan.Status == CarePlanStatus.Active)
        {
            plan.Version += 1;
            plan.UpdatedById = actor.UserId;
            plan.UpdatedAtUtc = DateTime.UtcNow;
        }

        await SaveAsync(ct);

        if (plan.Status == CarePlanStatus.Active)
        {
            await WriteVersionAsync(plan, "تغییر دستور دارویی برنامه فعال", actor, ct);
            await SaveAsync(ct);
        }

        AddChangeLog(item.CarePlanId, nameof(CarePlanMedicationItem), item.Id.ToString(), "Update", oldJson,
            System.Text.Json.JsonSerializer.Serialize(new { item.Name, item.Dosage, item.Unit, item.Route }, JsonOptions), null, actor);
        await SaveAsync(ct);

        return await MapOneAsync(item.Id, ct);
    }

    public async Task DeactivateMedicationAsync(int id, CarePlanActor actor, CancellationToken ct = default)
    {
        var item = await Context.CarePlanMedicationItems
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("قلم دارویی یافت نشد.");
        await RequirePlanWriteAsync(item.CarePlanId, actor, ct);

        item.Status = CareMedicationStatus.Discontinued;
        await SaveAsync(ct);

        AddChangeLog(item.CarePlanId, nameof(CarePlanMedicationItem), item.Id.ToString(), "Deactivate",
            System.Text.Json.JsonSerializer.Serialize(new { Status = CareMedicationStatus.Active }, JsonOptions),
            System.Text.Json.JsonSerializer.Serialize(new { Status = item.Status }, JsonOptions), null, actor);
        await SaveAsync(ct);
    }

    public async Task<CarePlanMedicationDto> ConfirmMedicationAsync(int id, ConfirmCarePlanMedicationDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var item = await Context.CarePlanMedicationItems
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("قلم دارویی یافت نشد.");
        var plan = await RequirePlanWriteAsync(item.CarePlanId, actor, ct);

        if (string.IsNullOrWhiteSpace(dto.OrderSourceText))
            throw CarePlanException.BadRequest("منبع دستور (پزشک/نسخه) برای تأیید دارو الزامی است.");

        item.OrderSourceText = dto.OrderSourceText.Trim();
        item.IsConfirmed = true;
        item.ConfirmedByUserId = actor.UserId;
        item.ConfirmedAtUtc = DateTime.UtcNow;

        if (plan.Status == CarePlanStatus.Active)
        {
            plan.Version += 1;
            plan.UpdatedById = actor.UserId;
            plan.UpdatedAtUtc = DateTime.UtcNow;
        }

        await SaveAsync(ct);

        if (plan.Status == CarePlanStatus.Active)
        {
            await WriteVersionAsync(plan, "تأیید قلم دارویی برنامه فعال", actor, ct);
            await SaveAsync(ct);
        }

        AddChangeLog(item.CarePlanId, nameof(CarePlanMedicationItem), item.Id.ToString(), "Confirm", null,
            System.Text.Json.JsonSerializer.Serialize(new { item.OrderSourceText }, JsonOptions), null, actor);
        AddAudit(actor, "ConfirmCarePlanMedication", nameof(CarePlanMedicationItem), item.Id.ToString());
        await SaveAsync(ct);

        return await MapOneAsync(item.Id, ct);
    }

    public async Task<CarePlanMedicationDto> LinkToPatientMedicationAsync(int id, LinkCarePlanMedicationDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var item = await Context.CarePlanMedicationItems
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("قلم دارویی یافت نشد.");
        var plan = await RequirePlanWriteAsync(item.CarePlanId, actor, ct);

        if (!item.IsConfirmed)
            throw CarePlanException.BadRequest("اتصال به داروی بیمار تنها پس از تأیید قلم دارویی امکان‌پذیر است.");

        if (item.PatientMedicationId.HasValue)
            return await MapOneAsync(item.Id, ct);

        var existing = await Context.PatientMedications.FirstOrDefaultAsync(x =>
            x.CareRecipientId == plan.CareRecipientId
            && x.Name == item.Name
            && x.Dosage == item.Dosage
            && x.EndDate == null, ct);

        if (existing is null)
        {
            if (!dto.CreateIfMissing)
                throw CarePlanException.NotFound("داروی مرتبط در پرونده بیمار یافت نشد.");

            existing = new PatientMedication
            {
                CareRecipientId = plan.CareRecipientId,
                Name = item.Name,
                Form = dto.Form?.Trim() ?? string.Empty,
                Dosage = item.Dosage,
                Route = item.Route,
                FrequencyType = item.FrequencyType,
                FrequencyDetail = item.FrequencyDetail,
                StartDate = item.StartDate,
                EndDate = item.EndDate,
                Instructions = item.Instructions,
                GracePeriodMinutes = dto.GracePeriodMinutes ?? 30,
                TotalQuantity = dto.TotalQuantity ?? 0,
                DoseQuantity = dto.DoseQuantity ?? 1,
                AlertLimit = dto.AlertLimit ?? 0,
                CreatedAt = DateTime.UtcNow,
                CreatedByUserId = actor.UserId
            };
            Context.PatientMedications.Add(existing);
            await SaveAsync(ct);
        }

        item.PatientMedicationId = existing.Id;
        await SaveAsync(ct);

        AddChangeLog(item.CarePlanId, nameof(CarePlanMedicationItem), item.Id.ToString(), "LinkPatientMedication", null,
            System.Text.Json.JsonSerializer.Serialize(new { PatientMedicationId = existing.Id }, JsonOptions), null, actor);
        await SaveAsync(ct);

        return await MapOneAsync(item.Id, ct);
    }

    // ---------- کمکی ----------

    private async Task<List<CarePlanMedicationDto>> LoadMedicationsAsync(int carePlanId, CancellationToken ct)
    {
        var items = await Context.CarePlanMedicationItems.AsNoTracking()
            .Where(x => x.CarePlanId == carePlanId)
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .OrderBy(x => x.Id)
            .ToListAsync(ct);

        var confirmerIds = items.Where(x => x.ConfirmedByUserId != null).Select(x => x.ConfirmedByUserId!).Distinct().ToList();
        var names = confirmerIds.Count == 0
            ? new Dictionary<string, string>()
            : await Context.Users.AsNoTracking()
                .Where(u => confirmerIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => u.FirstName + " " + u.LastName, ct);

        return items.Select(x => MapEntity(x, x.ConfirmedByUserId != null && names.TryGetValue(x.ConfirmedByUserId, out var n) ? n : null)).ToList();
    }

    private async Task<CarePlanMedicationDto> MapOneAsync(int id, CancellationToken ct)
    {
        var item = await Context.CarePlanMedicationItems.AsNoTracking()
            .Where(x => Context.CarePlans.Any(p => p.Id == x.CarePlanId && Context.VisibleCareRecipientIds(_tenant).Contains(p.CareRecipientId)))
            .FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw CarePlanException.NotFound("قلم دارویی یافت نشد.");
        var name = await GetUserNameAsync(item.ConfirmedByUserId, ct);
        return MapEntity(item, name);
    }

    private static CarePlanMedicationDto MapEntity(CarePlanMedicationItem x, string? confirmedByName) => new()
    {
        Id = x.Id,
        CarePlanId = x.CarePlanId,
        PatientMedicationId = x.PatientMedicationId,
        Name = x.Name,
        Dosage = x.Dosage,
        Unit = x.Unit,
        Route = x.Route,
        FrequencyType = x.FrequencyType,
        FrequencyDetail = x.FrequencyDetail,
        TimesPerDay = TimesFromJson(x.TimesPerDayJson),
        StartDate = x.StartDate,
        EndDate = x.EndDate,
        Instructions = x.Instructions,
        Source = x.Source,
        OrderSourceText = x.OrderSourceText,
        HasSourceDocument = x.SourceDocumentPath != null,
        IsConfirmed = x.IsConfirmed,
        ConfirmedByUserId = x.ConfirmedByUserId,
        ConfirmedByName = confirmedByName,
        ConfirmedAtUtc = x.ConfirmedAtUtc,
        Status = x.Status,
        CreatedAtUtc = x.CreatedAtUtc
    };

    private async Task<string?> GetUserNameAsync(string? userId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(userId)) return null;
        return await Context.Users.AsNoTracking()
            .Where(x => x.Id == userId)
            .Select(x => x.FirstName + " " + x.LastName)
            .FirstOrDefaultAsync(ct);
    }
}
