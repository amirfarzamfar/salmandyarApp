using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Services.Media;

/// <summary>
/// مدیریت ردیابی «محل استفاده» رسانه. ترکیب (MediaFileId, EntityType, EntityId, FieldName)
/// یکتاست، بنابراین ارتباط تکراری هرگز ثبت نمی‌شود. پس از هر تغییر، شمارنده UsageCount
/// بازمحاسبه می‌شود تا فیلتر «تصاویر بدون استفاده» دقیق بماند.
/// </summary>
public sealed class MediaUsageService
{
    private readonly ApplicationDbContext _db;

    public MediaUsageService(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task LinkAsync(
        Guid mediaFileId,
        string entityType,
        string entityId,
        string fieldName,
        string? contextLabel = null,
        string? contextUrl = null,
        string? contextRoute = null,
        CancellationToken ct = default)
    {
        if (mediaFileId == Guid.Empty || string.IsNullOrWhiteSpace(entityType) ||
            string.IsNullOrWhiteSpace(entityId) || string.IsNullOrWhiteSpace(fieldName))
            return;

        var exists = await _db.MediaUsages.AnyAsync(u =>
            u.MediaFileId == mediaFileId &&
            u.EntityType == entityType &&
            u.EntityId == entityId &&
            u.FieldName == fieldName, ct);

        if (!exists)
        {
            _db.MediaUsages.Add(new MediaUsage
            {
                MediaFileId = mediaFileId,
                EntityType = entityType,
                EntityId = entityId,
                FieldName = fieldName,
                ContextLabel = Trim(contextLabel, 200),
                ContextUrl = Trim(contextUrl, 500),
                ContextRoute = Trim(contextRoute, 200)
            });
        }
        else
        {
            var existing = await _db.MediaUsages.FirstAsync(u =>
                u.MediaFileId == mediaFileId &&
                u.EntityType == entityType &&
                u.EntityId == entityId &&
                u.FieldName == fieldName, ct);

            existing.ContextLabel = Trim(contextLabel, 200) ?? existing.ContextLabel;
            existing.ContextUrl = Trim(contextUrl, 500) ?? existing.ContextUrl;
            existing.ContextRoute = Trim(contextRoute, 200) ?? existing.ContextRoute;
        }

        await _db.SaveChangesAsync(ct);
        await RecomputeUsageCountAsync(mediaFileId, ct);
    }

    public async Task UnlinkAsync(Guid mediaFileId, string entityType, string entityId, string fieldName, CancellationToken ct = default)
    {
        var links = await _db.MediaUsages.Where(u =>
            u.MediaFileId == mediaFileId &&
            u.EntityType == entityType &&
            u.EntityId == entityId &&
            u.FieldName == fieldName).ToListAsync(ct);

        if (links.Count == 0) return;

        _db.MediaUsages.RemoveRange(links);
        await _db.SaveChangesAsync(ct);
        await RecomputeUsageCountAsync(mediaFileId, ct);
    }

    /// <summary>حذف همه ارتباط‌های یک رکورد (مثلاً هنگام حذف مقاله یا تغییر تصویر).</summary>
    public async Task UnlinkAllForEntityAsync(string entityType, string entityId, CancellationToken ct = default)
    {
        var links = await _db.MediaUsages.Where(u =>
            u.EntityType == entityType && u.EntityId == entityId).ToListAsync(ct);

        if (links.Count == 0) return;

        var affected = links.Select(l => l.MediaFileId).Distinct().ToList();
        _db.MediaUsages.RemoveRange(links);
        await _db.SaveChangesAsync(ct);

        foreach (var id in affected)
            await RecomputeUsageCountAsync(id, ct);
    }

    /// <summary>جایگزینی اتمیک ارتباط یک فیلد مشخص (اگر mediaId خالی باشد فقط حذف می‌شود).</summary>
    public async Task SetEntityLinkAsync(
        string entityType,
        string entityId,
        string fieldName,
        Guid? mediaFileId,
        string? contextLabel = null,
        string? contextUrl = null,
        string? contextRoute = null,
        CancellationToken ct = default)
    {
        var existing = await _db.MediaUsages.Where(u =>
            u.EntityType == entityType &&
            u.EntityId == entityId &&
            u.FieldName == fieldName).ToListAsync(ct);

        var affected = existing.Select(l => l.MediaFileId).Distinct().ToList();
        if (existing.Count > 0) _db.MediaUsages.RemoveRange(existing);
        await _db.SaveChangesAsync(ct);

        if (mediaFileId.HasValue && mediaFileId.Value != Guid.Empty)
        {
            await LinkAsync(mediaFileId.Value, entityType, entityId, fieldName, contextLabel, contextUrl, contextRoute, ct);
        }

        foreach (var id in affected)
            await RecomputeUsageCountAsync(id, ct);
    }

    public async Task RecomputeUsageCountAsync(Guid mediaFileId, CancellationToken ct = default)
    {
        var count = await _db.MediaUsages.CountAsync(u => u.MediaFileId == mediaFileId, ct);
        var media = await _db.MediaFiles.FirstOrDefaultAsync(m => m.Id == mediaFileId, ct);
        if (media != null && media.UsageCount != count)
        {
            media.UsageCount = count;
            await _db.SaveChangesAsync(ct);
        }
    }

    private static string? Trim(string? value, int max) =>
        string.IsNullOrWhiteSpace(value) ? null : (value.Length > max ? value[..max] : value);
}
