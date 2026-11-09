using Microsoft.AspNetCore.Http;
using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Models.Media;

/// <summary>هویت کنشگر برای ثبت در لاگ فعالیت (هرگز داده حساس در آن نیست).</summary>
public sealed record MediaActor(string? UserId, string? Name, string? Ip, string? UserAgent);

/// <summary>ورودی سرویس آپلود رسانه.</summary>
public sealed class MediaUploadCommand
{
    public required IFormFile File { get; init; }
    public string? PolicyCode { get; init; }
    public Guid? CategoryId { get; init; }
    public string? Title { get; init; }
    public string? AltText { get; init; }
    public string? Description { get; init; }
    public string? TagNames { get; init; }
    public MediaAccessLevel? AccessLevel { get; init; }
    public MediaSourceType Source { get; init; } = MediaSourceType.AdminUpload;
    public bool IsClinicalSensitive { get; init; }
    public string? StorageTarget { get; init; }
}

/// <summary>نتیجه آپلود رسانه.</summary>
public sealed record MediaUploadResult(
    Guid Id,
    bool Duplicate,
    string FileName,
    long SizeBytes,
    int? Width,
    int? Height,
    string MimeType,
    string AccessLevel,
    string ApprovalStatus,
    string? PublicUrl,
    string? ThumbnailUrl,
    string DisplayUrl);

/// <summary>فیلتر جستجوی کتابخانه رسانه.</summary>
public sealed class MediaQuery
{
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 24;
    public string? Search { get; init; }
    public Guid? CategoryId { get; init; }
    public string? AccessLevel { get; init; }
    public string? ApprovalStatus { get; init; }
    public string? Source { get; init; }
    public string? Extension { get; init; }
    public Guid? TagId { get; init; }
    public bool? UnusedOnly { get; init; }
    public bool? DuplicatesOnly { get; init; }
    public bool IncludeDeleted { get; init; }
    public string? Sort { get; init; }
}

/// <summary>ورودی به‌روزرسانی متادیتای رسانه.</summary>
public sealed class MediaUpdateCommand
{
    public string? Title { get; init; }
    public string? AltText { get; init; }
    public string? Description { get; init; }
    public Guid? CategoryId { get; init; }
    public bool ClearCategory { get; init; }
    public string? TagNames { get; init; }
    public MediaAccessLevel? AccessLevel { get; init; }
    public MediaRetentionPolicy? RetentionPolicy { get; init; }
    public bool? IsClinicalSensitive { get; init; }
}
