using System.Data;
using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Models.Media;
using Salmandyar.Domain.Entities.Media;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Services.Media;

/// <summary>خلاصهٔ ادغام یک گروه رسانهٔ تکراری.</summary>
public sealed record MediaMergeGroupResult(
    string Hash,
    Guid KeptId,
    int RemovedCount,
    long FreedBytes,
    int RewrittenReferences);

/// <summary>خلاصهٔ ادغام همهٔ گروه‌های تکراری.</summary>
public sealed record MediaMergeAllResult(
    int GroupCount,
    int RemovedCount,
    long FreedBytes,
    int RewrittenReferences,
    IReadOnlyList<MediaMergeGroupResult> Groups);

/// <summary>
/// ادغام تصاویر تکراری (بر مبنای SHA-256): یک نسخه نگه داشته می‌شود،
/// محل‌های استفاده و ارجاع‌های متنی (URL) در سراسر محتوا به نسخهٔ نگه‌داشته‌شده منتقل می‌شود
/// و بقیهٔ نسخه‌ها به‌طور کامل حذف می‌شوند. این عملیات ویژهٔ سوپرادمین است.
/// </summary>
public sealed class MediaDeduplicationService
{
    private const int MaxHashPreview = 16;

    private readonly ApplicationDbContext _db;
    private readonly MediaStorageService _storage;
    private readonly ILogger<MediaDeduplicationService> _logger;

    public MediaDeduplicationService(ApplicationDbContext db, MediaStorageService storage, ILogger<MediaDeduplicationService> logger)
    {
        _db = db;
        _storage = storage;
        _logger = logger;
    }

    /// <summary>ادغام یک گروه تکراری بر اساس هش. در صورت تعیین <paramref name="keepId"/> همان نسخه نگه داشته می‌شود.</summary>
    public async Task<(bool ok, string? error, MediaMergeGroupResult? result)> MergeGroupAsync(
        string hash, Guid? keepId, MediaActor actor, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(hash))
            return (false, "هش گروه نامعتبر است.", null);

        var files = await _db.MediaFiles
            .Include(m => m.FileTags)
            .Include(m => m.Variants)
            .Where(m => !m.IsDeleted && m.Sha256Hash == hash)
            .ToListAsync(ct);

        if (files.Count < 2)
            return (false, "گروه تکراری با این هش یافت نشد.", null);

        var result = await MergeAsync(files, keepId, actor, ct);
        return (true, null, result);
    }

    /// <summary>ادغام همهٔ گروه‌های تکراری؛ برای هر گروه یک نسخه نگه داشته می‌شود.</summary>
    public async Task<MediaMergeAllResult> MergeAllAsync(MediaActor actor, CancellationToken ct = default)
    {
        var hashes = await _db.MediaFiles.AsNoTracking()
            .Where(m => !m.IsDeleted && m.Sha256Hash != "")
            .GroupBy(m => m.Sha256Hash)
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToListAsync(ct);

        var groups = new List<MediaMergeGroupResult>();
        var removed = 0;
        long freed = 0;
        var rewritten = 0;

        foreach (var hash in hashes)
        {
            ct.ThrowIfCancellationRequested();

            var files = await _db.MediaFiles
                .Include(m => m.FileTags)
                .Include(m => m.Variants)
                .Where(m => !m.IsDeleted && m.Sha256Hash == hash)
                .ToListAsync(ct);
            if (files.Count < 2) continue;

            var r = await MergeAsync(files, null, actor, ct);
            groups.Add(r);
            removed += r.RemovedCount;
            freed += r.FreedBytes;
            rewritten += r.RewrittenReferences;
        }

        return new MediaMergeAllResult(groups.Count, removed, freed, rewritten, groups);
    }

    private async Task<MediaMergeGroupResult> MergeAsync(
        List<MediaFile> files, Guid? keepId, MediaActor actor, CancellationToken ct)
    {
        // انتخاب نسخهٔ نگه‌داشته‌شده: انتخاب صریح › پرمصرف‌ترین › قدیمی‌ترین.
        var keeper = (keepId.HasValue ? files.FirstOrDefault(f => f.Id == keepId.Value) : null)
            ?? files.OrderByDescending(f => f.UsageCount).ThenBy(f => f.UploadedAt).ThenBy(f => f.Id).First();

        var duplicates = files.Where(f => f.Id != keeper.Id).ToList();
        var dupIds = duplicates.Select(d => d.Id).ToList();

        // ---- ۱) انتقال محل‌های استفاده به نسخهٔ نگه‌داشته‌شده (با رعایت ایندکس یکتا) ----
        var usages = await _db.MediaUsages.Where(u => dupIds.Contains(u.MediaFileId)).ToListAsync(ct);
        var keeperKeys = new HashSet<string>(
            await _db.MediaUsages.Where(u => u.MediaFileId == keeper.Id)
                .Select(u => u.EntityType + "|" + u.EntityId + "|" + u.FieldName)
                .ToListAsync(ct),
            StringComparer.Ordinal);

        foreach (var usage in usages)
        {
            var key = usage.EntityType + "|" + usage.EntityId + "|" + usage.FieldName;
            if (keeperKeys.Contains(key))
            {
                _db.MediaUsages.Remove(usage);
            }
            else
            {
                usage.MediaFileId = keeper.Id;
                keeperKeys.Add(key);
            }
        }

        // ---- ۲) انتقال ارجاع‌های «تکراری از» به نسخهٔ نگه‌داشته‌شده ----
        var referencing = await _db.MediaFiles
            .Where(m => m.IsDuplicateOfMediaId != null && dupIds.Contains(m.IsDuplicateOfMediaId!.Value))
            .ToListAsync(ct);
        foreach (var r in referencing) r.IsDuplicateOfMediaId = keeper.Id;

        // ---- ۳) نگاشت URL برای جایگزینی در محتوا ----
        var pairs = BuildReplacements(duplicates, keeper);

        await _db.SaveChangesAsync(ct);

        // ---- ۴) جایگزینی ارجاع‌های متنی در سراسر محتوا ----
        var rewritten = await RewriteReferencesAsync(pairs, ct);

        // ---- ۵) حذف فیزیکی و رکورد نسخه‌های تکراری ----
        long freed = 0;
        foreach (var dup in duplicates)
        {
            freed += dup.SizeBytes;

            _storage.TryDeletePhysical(dup, dup.StoragePath);
            foreach (var variant in dup.Variants)
            {
                var variantFile = new MediaFile { AccessLevel = dup.AccessLevel };
                _storage.TryDeletePhysical(variantFile, variant.StoragePath);
            }

            _db.MediaVariants.RemoveRange(dup.Variants);
            _db.MediaFileTags.RemoveRange(dup.FileTags);
            _db.MediaFiles.Remove(dup);
        }

        await _db.SaveChangesAsync(ct);

        // ---- ۶) بازمحاسبهٔ شمارندهٔ استفاده و ثبت لاگ ----
        keeper.UsageCount = await _db.MediaUsages.CountAsync(u => u.MediaFileId == keeper.Id, ct);
        keeper.UpdatedAt = DateTime.UtcNow;

        _db.MediaActivityLogs.Add(new MediaActivityLog
        {
            MediaFileId = keeper.Id,
            Action = MediaActivityAction.Delete,
            Result = MediaActivityResult.Success,
            UserId = actor.UserId,
            UserName = Truncate(actor.Name, 200),
            IpAddress = Truncate(actor.Ip, 64),
            UserAgent = Truncate(actor.UserAgent, 400),
            Reason = $"ادغام {duplicates.Count} نسخهٔ تکراری و انتقال ارجاع‌ها (هش {HashPreview(keeper.Sha256Hash)})."
        });
        await _db.SaveChangesAsync(ct);

        return new MediaMergeGroupResult(keeper.Sha256Hash, keeper.Id, duplicates.Count, freed, rewritten);
    }

    /// <summary>ساخت جفت‌های «قدیمی → جدید» برای جایگزینی در محتوا.</summary>
    private static List<(string Old, string New)> BuildReplacements(List<MediaFile> duplicates, MediaFile keeper)
    {
        var pairs = new List<(string, string)>();

        void Add(string? oldValue, string? newValue)
        {
            if (!string.IsNullOrWhiteSpace(oldValue) && !string.IsNullOrWhiteSpace(newValue) &&
                !string.Equals(oldValue, newValue, StringComparison.Ordinal))
            {
                pairs.Add((oldValue!, newValue!));
            }
        }

        foreach (var dup in duplicates)
        {
            // مسیر عمومی کامل و مسیر بدون اسلش ابتدایی.
            Add(dup.PublicUrl, keeper.PublicUrl);
            if (!string.IsNullOrEmpty(dup.PublicUrl) && dup.PublicUrl.StartsWith('/'))
                Add(dup.PublicUrl[1..], keeper.PublicUrl?.TrimStart('/'));

            // لینک‌های شناسه‌محور (فایل‌های خصوصی).
            Add($"/api/media/file/{dup.Id}", $"/api/media/file/{keeper.Id}");
        }

        return pairs.Distinct().ToList();
    }

    /// <summary>
    /// جایگزینی رشته‌ای ارجاع‌های رسانه در ستون‌های متنی جداول محتوا با استفاده از اطلاعات
    /// <c>information_schema</c>. جداول داخلی رسانه، لاگ‌ها و جداول هویت نادیده گرفته می‌شوند.
    /// </summary>
    private async Task<int> RewriteReferencesAsync(IReadOnlyList<(string Old, string New)> pairs, CancellationToken ct)
    {
        if (pairs.Count == 0) return 0;

        var columns = await GetTextColumnsAsync(ct);
        if (columns.Count == 0) return 0;

        var connection = _db.Database.GetDbConnection();
        var openedHere = false;
        if (connection.State != ConnectionState.Open)
        {
            await connection.OpenAsync(ct);
            openedHere = true;
        }

        var rewritten = 0;
        try
        {
            foreach (var (table, column) in columns)
            {
                var qTable = QuoteIdentifier(table);
                var qColumn = QuoteIdentifier(column);

                foreach (var (oldValue, newValue) in pairs)
                {
                    ct.ThrowIfCancellationRequested();
                    try
                    {
                        await using var cmd = connection.CreateCommand();
                        cmd.CommandText =
                            $"UPDATE {qTable} SET {qColumn} = REPLACE({qColumn}, @old, @new) WHERE position(@old in {qColumn}) > 0";
                        AddParameter(cmd, "@old", oldValue);
                        AddParameter(cmd, "@new", newValue);
                        rewritten += await cmd.ExecuteNonQueryAsync(ct);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "جایگزینی ارجاع رسانه در {Table}.{Column} ناموفق بود.", table, column);
                    }
                }
            }
        }
        finally
        {
            if (openedHere) await connection.CloseAsync();
        }

        return rewritten;
    }

    private async Task<List<(string Table, string Column)>> GetTextColumnsAsync(CancellationToken ct)
    {
        var columns = new List<(string, string)>();

        var connection = _db.Database.GetDbConnection();
        var openedHere = false;
        if (connection.State != ConnectionState.Open)
        {
            await connection.OpenAsync(ct);
            openedHere = true;
        }

        try
        {
            await using var cmd = connection.CreateCommand();
            cmd.CommandText = @"
                SELECT table_name, column_name
                FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND data_type IN ('text', 'character varying', 'character')
                  AND table_name NOT LIKE 'AspNet%'
                  AND table_name NOT LIKE '%Media%'
                  AND table_name NOT LIKE '%Log%'
                  AND table_name NOT LIKE '%History%'
                  AND table_name NOT LIKE '%Notification%'";

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
                columns.Add((reader.GetString(0), reader.GetString(1)));
        }
        finally
        {
            if (openedHere) await connection.CloseAsync();
        }

        return columns;
    }

    private static void AddParameter(DbCommand cmd, string name, string value)
    {
        var p = cmd.CreateParameter();
        p.ParameterName = name;
        p.Value = value;
        cmd.Parameters.Add(p);
    }

    private static string QuoteIdentifier(string identifier) =>
        "\"" + identifier.Replace("\"", "\"\"") + "\"";

    private static string HashPreview(string hash) =>
        hash.Length > MaxHashPreview ? hash[..MaxHashPreview] : hash;

    private static string? Truncate(string? value, int max) =>
        string.IsNullOrWhiteSpace(value) ? null : (value.Length > max ? value[..max] : value);
}
