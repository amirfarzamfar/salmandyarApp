using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Services;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Entities.Content;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Entities.Seo;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Controllers;

[Authorize(Roles = Roles.SuperAdmin + "," + Roles.Admin + "," + Roles.Manager)]
[ApiController]
[Route("api/admin/content")]
public class AdminContentController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly IHostEnvironment _env;
    private readonly ILogger<AdminContentController> _logger;

    public AdminContentController(ApplicationDbContext db, IHostEnvironment env, ILogger<AdminContentController> logger)
    {
        _db = db;
        _env = env;
        _logger = logger;
    }

    /// <summary>
    /// تشخیص می‌دهد که آیا یک رشته، مسیر فایل/پوشه است (مثل «C:\\Users\\...» یا «/home/...»).
    /// این محافظ جلوی ذخیره‌ی مسیر پروژه به‌عنوان عنوان مقاله را می‌گیرد.
    /// </summary>
    private static readonly Regex FilePathLikePattern = new(
        @"(^[A-Za-z]:[\\/])|([\\/](Users|home|Desktop|AppData|salmandyar)[\\/])",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private static bool LooksLikeFilePath(string? value) =>
        !string.IsNullOrWhiteSpace(value) && FilePathLikePattern.IsMatch(value);

    #region ContentCategory

    [HttpGet("categories")]
    [AllowAnonymous]
    public async Task<ActionResult<List<object>>> GetCategories()
    {
        var categories = await _db.ContentCategories
            .AsNoTracking()
            .OrderBy(c => c.ParentId.HasValue).ThenBy(c => c.DisplayOrder).ThenBy(c => c.Id)
            .Select(c => new
            {
                c.Id, c.Name, c.Slug, c.Description,
                c.ParentId, c.DisplayOrder, c.IsActive, c.ShowInMenu,
                c.MetaTitle, c.MetaDescription, c.CanonicalUrl, c.CoverImageUrl,
                c.CreatedAt, c.UpdatedAt,
                ArticleCount = c.Articles.Count,
                ChildrenCount = c.Children.Count,
                ParentName = c.Parent != null ? c.Parent.Name : null
            })
            .ToListAsync();
        return Ok(categories);
    }

    [HttpGet("categories/{id:int}")]
    public async Task<ActionResult<object>> GetCategory(int id)
    {
        var cat = await _db.ContentCategories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id);
        if (cat == null) return NotFound(new { message = "دسته‌بندی یافت نشد" });
        return Ok(new { cat.Id, cat.Name, cat.Slug, cat.Description, cat.ParentId, cat.DisplayOrder,
                        cat.IsActive, cat.ShowInMenu, cat.MetaTitle, cat.MetaDescription,
                        cat.CanonicalUrl, cat.CoverImageUrl, cat.CreatedAt, cat.UpdatedAt });
    }

    [HttpPost("categories")]
    public async Task<IActionResult> CreateCategory([FromBody] CreateCategoryDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.Slug))
            return BadRequest(new { message = "نام و نامک الزامی است" });

        if (await _db.ContentCategories.AnyAsync(c => c.Slug == dto.Slug))
            return Conflict(new { message = "این نامک قبلاً ثبت شده است" });

        var cat = new ContentCategory
        {
            Name = dto.Name.Trim(),
            Slug = dto.Slug.Trim().ToLowerInvariant(),
            Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
            ParentId = dto.ParentId > 0 ? dto.ParentId : null,
            DisplayOrder = dto.DisplayOrder,
            IsActive = dto.IsActive,
            ShowInMenu = dto.ShowInMenu,
            MetaTitle = string.IsNullOrWhiteSpace(dto.MetaTitle) ? null : dto.MetaTitle.Trim(),
            MetaDescription = string.IsNullOrWhiteSpace(dto.MetaDescription) ? null : dto.MetaDescription.Trim(),
            CoverImageUrl = string.IsNullOrWhiteSpace(dto.CoverImageUrl) ? null : dto.CoverImageUrl.Trim()
        };
        _db.ContentCategories.Add(cat);
        await _db.SaveChangesAsync();
        return Ok(new { message = "دسته‌بندی با موفقیت ایجاد شد", id = cat.Id, name = cat.Name, slug = cat.Slug });
    }

    [HttpPut("categories/{id:int}")]
    public async Task<IActionResult> UpdateCategory(int id, [FromBody] UpdateCategoryDto dto)
    {
        var cat = await _db.ContentCategories.FirstOrDefaultAsync(c => c.Id == id);
        if (cat == null) return NotFound(new { message = "دسته‌بندی یافت نشد" });

        if (!string.IsNullOrWhiteSpace(dto.Slug) && dto.Slug.Trim().ToLowerInvariant() != cat.Slug)
        {
            if (await _db.ContentCategories.AnyAsync(c => c.Slug == dto.Slug.Trim().ToLowerInvariant() && c.Id != id))
                return Conflict(new { message = "این نامک قبلاً ثبت شده است" });
            cat.Slug = dto.Slug.Trim().ToLowerInvariant();
        }
        if (!string.IsNullOrWhiteSpace(dto.Name)) cat.Name = dto.Name.Trim();
        if (dto.Description != null) cat.Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim();
        if (dto.ParentId.HasValue) cat.ParentId = dto.ParentId > 0 ? dto.ParentId : null;
        if (dto.DisplayOrder.HasValue) cat.DisplayOrder = dto.DisplayOrder.Value;
        if (dto.IsActive.HasValue) cat.IsActive = dto.IsActive.Value;
        if (dto.ShowInMenu.HasValue) cat.ShowInMenu = dto.ShowInMenu.Value;
        if (dto.MetaTitle != null) cat.MetaTitle = string.IsNullOrWhiteSpace(dto.MetaTitle) ? null : dto.MetaTitle.Trim();
        if (dto.MetaDescription != null) cat.MetaDescription = string.IsNullOrWhiteSpace(dto.MetaDescription) ? null : dto.MetaDescription.Trim();
        if (dto.CoverImageUrl != null) cat.CoverImageUrl = string.IsNullOrWhiteSpace(dto.CoverImageUrl) ? null : dto.CoverImageUrl.Trim();
        cat.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(new { message = "دسته‌بندی با موفقیت به‌روزرسانی شد", id = cat.Id });
    }

    [HttpDelete("categories/{id:int}")]
    public async Task<IActionResult> DeleteCategory(int id)
    {
        var cat = await _db.ContentCategories.Include(c => c.Children).Include(c => c.Articles).FirstOrDefaultAsync(c => c.Id == id);
        if (cat == null) return NotFound(new { message = "دسته‌بندی یافت نشد" });
        if (cat.Children.Count > 0) return BadRequest(new { message = "ابتدا زیرمجموعه‌های این دسته‌بندی را حذف کنید" });
        if (cat.Articles.Count > 0) return BadRequest(new { message = "این دسته‌بندی دارای مقاله است و قابل حذف نیست" });
        _db.ContentCategories.Remove(cat);
        await _db.SaveChangesAsync();
        return Ok(new { message = "دسته‌بندی با موفقیت حذف شد", id });
    }

    public record CreateCategoryDto(string Name, string Slug, string? Description = null,
        int ParentId = 0, int DisplayOrder = 0, bool IsActive = true, bool ShowInMenu = true,
        string? MetaTitle = null, string? MetaDescription = null, string? CoverImageUrl = null);

    public record UpdateCategoryDto(string? Name = null, string? Slug = null, string? Description = null,
        int? ParentId = null, int? DisplayOrder = null, bool? IsActive = null, bool? ShowInMenu = null,
        string? MetaTitle = null, string? MetaDescription = null, string? CoverImageUrl = null);

    #endregion

    #region ContentTag

    [HttpGet("tags")]
    [AllowAnonymous]
    public async Task<ActionResult<List<object>>> GetTags()
    {
        var tags = await _db.ContentTags
            .AsNoTracking()
            .OrderByDescending(t => t.ArticleTags.Count).ThenBy(t => t.Name)
            .Select(t => new
            {
                t.Id, t.Name, t.Slug, t.Description, t.IsActive,
                t.MetaTitle, t.MetaDescription, t.CoverImageUrl,
                t.CreatedAt, t.UpdatedAt,
                ArticleCount = t.ArticleTags.Count
            })
            .ToListAsync();
        return Ok(tags);
    }

    [HttpGet("tags/{id:int}")]
    public async Task<ActionResult<object>> GetTag(int id)
    {
        var tag = await _db.ContentTags.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id);
        if (tag == null) return NotFound(new { message = "برچسب یافت نشد" });
        return Ok(new { tag.Id, tag.Name, tag.Slug, tag.Description, tag.IsActive,
                        tag.MetaTitle, tag.MetaDescription, tag.CoverImageUrl, tag.CreatedAt, tag.UpdatedAt });
    }

    [HttpPost("tags")]
    public async Task<IActionResult> CreateTag([FromBody] CreateTagDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.Slug))
            return BadRequest(new { message = "نام و نامک الزامی است" });

        if (await _db.ContentTags.AnyAsync(t => t.Slug == dto.Slug.Trim().ToLowerInvariant()))
            return Conflict(new { message = "این نامک قبلاً ثبت شده است" });

        var tag = new ContentTag
        {
            Name = dto.Name.Trim(),
            Slug = dto.Slug.Trim().ToLowerInvariant(),
            Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
            IsActive = dto.IsActive,
            MetaTitle = string.IsNullOrWhiteSpace(dto.MetaTitle) ? null : dto.MetaTitle.Trim(),
            MetaDescription = string.IsNullOrWhiteSpace(dto.MetaDescription) ? null : dto.MetaDescription.Trim(),
            CoverImageUrl = string.IsNullOrWhiteSpace(dto.CoverImageUrl) ? null : dto.CoverImageUrl.Trim()
        };
        _db.ContentTags.Add(tag);
        await _db.SaveChangesAsync();
        return Ok(new { message = "برچسب با موفقیت ایجاد شد", id = tag.Id, name = tag.Name, slug = tag.Slug });
    }

    [HttpPut("tags/{id:int}")]
    public async Task<IActionResult> UpdateTag(int id, [FromBody] UpdateTagDto dto)
    {
        var tag = await _db.ContentTags.FirstOrDefaultAsync(t => t.Id == id);
        if (tag == null) return NotFound(new { message = "برچسب یافت نشد" });

        if (!string.IsNullOrWhiteSpace(dto.Slug) && dto.Slug.Trim().ToLowerInvariant() != tag.Slug)
        {
            if (await _db.ContentTags.AnyAsync(t => t.Slug == dto.Slug.Trim().ToLowerInvariant() && t.Id != id))
                return Conflict(new { message = "این نامک قبلاً ثبت شده است" });
            tag.Slug = dto.Slug.Trim().ToLowerInvariant();
        }
        if (!string.IsNullOrWhiteSpace(dto.Name)) tag.Name = dto.Name.Trim();
        if (dto.Description != null) tag.Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim();
        if (dto.IsActive.HasValue) tag.IsActive = dto.IsActive.Value;
        if (dto.MetaTitle != null) tag.MetaTitle = string.IsNullOrWhiteSpace(dto.MetaTitle) ? null : dto.MetaTitle.Trim();
        if (dto.MetaDescription != null) tag.MetaDescription = string.IsNullOrWhiteSpace(dto.MetaDescription) ? null : dto.MetaDescription.Trim();
        if (dto.CoverImageUrl != null) tag.CoverImageUrl = string.IsNullOrWhiteSpace(dto.CoverImageUrl) ? null : dto.CoverImageUrl.Trim();
        tag.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(new { message = "برچسب با موفقیت به‌روزرسانی شد", id = tag.Id });
    }

    [HttpDelete("tags/{id:int}")]
    public async Task<IActionResult> DeleteTag(int id)
    {
        var tag = await _db.ContentTags.Include(t => t.ArticleTags).FirstOrDefaultAsync(t => t.Id == id);
        if (tag == null) return NotFound(new { message = "برچسب یافت نشد" });
        if (tag.ArticleTags.Count > 0) _db.ArticleTags.RemoveRange(tag.ArticleTags);
        _db.ContentTags.Remove(tag);
        await _db.SaveChangesAsync();
        return Ok(new { message = "برچسب با موفقیت حذف شد", id });
    }

    public record CreateTagDto(string Name, string Slug, string? Description = null,
        bool IsActive = true, string? MetaTitle = null, string? MetaDescription = null, string? CoverImageUrl = null);

    public record UpdateTagDto(string? Name = null, string? Slug = null, string? Description = null,
        bool? IsActive = null, string? MetaTitle = null, string? MetaDescription = null, string? CoverImageUrl = null);

    #endregion

    #region Author

    /// <summary>
    /// نرمال‌سازی نامک عضو تیم. حروف فارسی مطابق قرارداد پروژه (دسته‌بندی‌ها و بیماری‌ها) حفظ می‌شوند.
    /// </summary>
    private static string SlugifyAuthor(string value)
    {
        var slug = (value ?? string.Empty).Trim().ToLowerInvariant();
        slug = Regex.Replace(slug, @"[\s\u200c]+", "-");
        slug = Regex.Replace(slug, @"[^a-z0-9\-آ-ی]", string.Empty);
        slug = Regex.Replace(slug, "-+", "-").Trim('-');
        if (slug.Length > 100) slug = slug[..100].Trim('-');
        return slug;
    }

    /// <summary>ساخت نامک یکتا برای عضو تیم با پسوند عددی در صورت تکرار.</summary>
    private async Task<string> ResolveUniqueAuthorSlugAsync(string? requested, string firstName, string lastName, int? excludeId)
    {
        var baseSlug = SlugifyAuthor(string.IsNullOrWhiteSpace(requested) ? $"{firstName} {lastName}" : requested);
        if (string.IsNullOrWhiteSpace(baseSlug)) baseSlug = "author";

        var slug = baseSlug;
        var counter = 2;
        while (await _db.Authors.AnyAsync(a => a.Slug == slug && (excludeId == null || a.Id != excludeId)))
        {
            var suffix = "-" + counter;
            var head = baseSlug.Length + suffix.Length > 100 ? baseSlug[..(100 - suffix.Length)].Trim('-') : baseSlug;
            slug = head + suffix;
            counter++;
        }
        return slug;
    }

    private static string? CleanText(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    [HttpGet("authors")]
    public async Task<ActionResult<List<object>>> GetAuthors()
    {
        var authors = await _db.Authors
            .AsNoTracking()
            .OrderByDescending(a => a.IsActive)
            .ThenByDescending(a => a.YearsOfExperience)
            .ThenBy(a => a.Id)
            .Select(a => new
            {
                a.Id,
                a.FirstName,
                a.LastName,
                FullName = a.FirstName + " " + a.LastName,
                a.Title,
                a.Specialization,
                a.Biography,
                a.ExperienceSummary,
                a.YearsOfExperience,
                a.ProfileImageUrl,
                a.MedicalLicenseNumber,
                a.Email,
                a.Slug,
                a.MetaTitle,
                a.MetaDescription,
                a.IsMedicalReviewer,
                a.IsActive,
                a.CreatedAt,
                a.UpdatedAt,
                ArticleCount = _db.Articles.Count(art => art.AuthorId == a.Id),
                ReviewedCount = _db.ArticleMedicalReviews.Count(r => r.MedicalReviewerId == a.Id)
            })
            .ToListAsync();
        return Ok(authors);
    }

    [HttpGet("authors/{id:int}")]
    public async Task<ActionResult<object>> GetAuthor(int id)
    {
        var author = await _db.Authors.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id);
        if (author == null) return NotFound(new { message = "عضو تیم یافت نشد" });

        return Ok(new
        {
            author.Id,
            author.FirstName,
            author.LastName,
            FullName = author.FirstName + " " + author.LastName,
            author.Title,
            author.Specialization,
            author.Biography,
            author.ExperienceSummary,
            author.YearsOfExperience,
            author.ProfileImageUrl,
            author.MedicalLicenseNumber,
            author.Email,
            author.Slug,
            author.MetaTitle,
            author.MetaDescription,
            author.IsMedicalReviewer,
            author.IsActive,
            author.CreatedAt,
            author.UpdatedAt,
            ArticleCount = await _db.Articles.CountAsync(art => art.AuthorId == author.Id),
            ReviewedCount = await _db.ArticleMedicalReviews.CountAsync(r => r.MedicalReviewerId == author.Id)
        });
    }

    [HttpPost("authors")]
    public async Task<IActionResult> CreateAuthor([FromBody] CreateAuthorDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.FirstName) || string.IsNullOrWhiteSpace(dto.LastName))
            return BadRequest(new { message = "نام و نام خانوادگی الزامی است" });

        var firstName = dto.FirstName.Trim();
        var lastName = dto.LastName.Trim();
        var slug = await ResolveUniqueAuthorSlugAsync(dto.Slug, firstName, lastName, null);

        var author = new Author
        {
            FirstName = firstName,
            LastName = lastName,
            Title = CleanText(dto.Title),
            Specialization = CleanText(dto.Specialization),
            Biography = CleanText(dto.Biography),
            ExperienceSummary = CleanText(dto.ExperienceSummary),
            YearsOfExperience = dto.YearsOfExperience,
            ProfileImageUrl = CleanText(dto.ProfileImageUrl),
            MedicalLicenseNumber = CleanText(dto.MedicalLicenseNumber),
            Email = CleanText(dto.Email),
            Slug = slug,
            MetaTitle = CleanText(dto.MetaTitle),
            MetaDescription = CleanText(dto.MetaDescription),
            IsMedicalReviewer = dto.IsMedicalReviewer,
            IsActive = dto.IsActive,
            CreatedAt = DateTime.UtcNow
        };

        _db.Authors.Add(author);
        await _db.SaveChangesAsync();
        return Ok(new { message = "عضو تیم با موفقیت ایجاد شد", id = author.Id, slug = author.Slug });
    }

    [HttpPut("authors/{id:int}")]
    public async Task<IActionResult> UpdateAuthor(int id, [FromBody] UpdateAuthorDto dto)
    {
        var author = await _db.Authors.FirstOrDefaultAsync(a => a.Id == id);
        if (author == null) return NotFound(new { message = "عضو تیم یافت نشد" });

        if (!string.IsNullOrWhiteSpace(dto.FirstName)) author.FirstName = dto.FirstName.Trim();
        if (!string.IsNullOrWhiteSpace(dto.LastName)) author.LastName = dto.LastName.Trim();

        if (dto.Slug != null)
            author.Slug = await ResolveUniqueAuthorSlugAsync(dto.Slug, author.FirstName, author.LastName, id);
        else if (string.IsNullOrWhiteSpace(author.Slug))
            author.Slug = await ResolveUniqueAuthorSlugAsync(null, author.FirstName, author.LastName, id);

        if (dto.Title != null) author.Title = CleanText(dto.Title);
        if (dto.Specialization != null) author.Specialization = CleanText(dto.Specialization);
        if (dto.Biography != null) author.Biography = CleanText(dto.Biography);
        if (dto.ExperienceSummary != null) author.ExperienceSummary = CleanText(dto.ExperienceSummary);
        if (dto.YearsOfExperience.HasValue) author.YearsOfExperience = dto.YearsOfExperience;
        if (dto.ProfileImageUrl != null) author.ProfileImageUrl = CleanText(dto.ProfileImageUrl);
        if (dto.MedicalLicenseNumber != null) author.MedicalLicenseNumber = CleanText(dto.MedicalLicenseNumber);
        if (dto.Email != null) author.Email = CleanText(dto.Email);
        if (dto.MetaTitle != null) author.MetaTitle = CleanText(dto.MetaTitle);
        if (dto.MetaDescription != null) author.MetaDescription = CleanText(dto.MetaDescription);
        if (dto.IsMedicalReviewer.HasValue) author.IsMedicalReviewer = dto.IsMedicalReviewer.Value;
        if (dto.IsActive.HasValue) author.IsActive = dto.IsActive.Value;
        author.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(new { message = "عضو تیم با موفقیت به‌روزرسانی شد", id = author.Id, slug = author.Slug });
    }

    [HttpDelete("authors/{id:int}")]
    public async Task<IActionResult> DeleteAuthor(int id)
    {
        var author = await _db.Authors
            .Include(a => a.AuthoredArticles)
            .Include(a => a.MedicalReviews)
            .FirstOrDefaultAsync(a => a.Id == id);
        if (author == null) return NotFound(new { message = "عضو تیم یافت نشد" });
        if (author.AuthoredArticles.Count > 0)
            return BadRequest(new { message = "این عضو تیم دارای مقاله است و قابل حذف نیست؛ ابتدا مقالات را به نویسنده دیگری منتقل کنید" });
        if (author.MedicalReviews.Count > 0)
            return BadRequest(new { message = "این عضو تیم به‌عنوان بررسی‌کننده پزشکی روی مقاله ثبت شده است و قابل حذف نیست" });

        _db.Authors.Remove(author);
        await _db.SaveChangesAsync();
        return Ok(new { message = "عضو تیم با موفقیت حذف شد", id });
    }

    public record CreateAuthorDto(string FirstName, string LastName, string? Title = null,
        string? Specialization = null, string? Biography = null, string? ExperienceSummary = null,
        int? YearsOfExperience = null, string? ProfileImageUrl = null, string? MedicalLicenseNumber = null,
        string? Email = null, string? Slug = null, string? MetaTitle = null, string? MetaDescription = null,
        bool IsMedicalReviewer = false, bool IsActive = true);

    public record UpdateAuthorDto(string? FirstName = null, string? LastName = null, string? Title = null,
        string? Specialization = null, string? Biography = null, string? ExperienceSummary = null,
        int? YearsOfExperience = null, string? ProfileImageUrl = null, string? MedicalLicenseNumber = null,
        string? Email = null, string? Slug = null, string? MetaTitle = null, string? MetaDescription = null,
        bool? IsMedicalReviewer = null, bool? IsActive = null);

    #endregion

    #region ImageUpload

    [HttpPost("upload-image")]
    [RequestSizeLimit(ContentImageStorage.MaxImageUploadBytes)]
    public async Task<IActionResult> UploadImage(IFormFile? file, [FromForm] string use = "featured")
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "فایل تصویر ارسال نشده است" });

        if (!ContentImageStorage.IsAllowedImage(file.FileName))
            return BadRequest(new { message = "فرمت فایل مجاز نیست. فرمت‌های مجاز: JPG, PNG, WEBP, GIF, BMP" });

        if (file.Length > ContentImageStorage.MaxImageUploadBytes)
            return BadRequest(new { message = $"حجم فایل نباید بیشتر از {ContentImageStorage.MaxImageUploadBytes / 1024 / 1024} مگابایت باشد" });

        try
        {
            StoredContentImage stored;
            if (string.Equals(use, "inline", StringComparison.OrdinalIgnoreCase))
                stored = await ContentImageStorage.SaveInlineImageAsync(file, _env);
            else
                stored = await ContentImageStorage.SaveFeaturedImageAsync(file, _env);

            var baseUrl = $"{Request.Scheme}://{Request.Host}{Request.PathBase}";
            var fullUrl = baseUrl + stored.RelativeUrl;

            return Ok(new
            {
                url = stored.RelativeUrl,
                fullUrl,
                fileName = stored.FileName,
                sizeBytes = stored.SizeBytes,
                sizeKB = Math.Round(stored.SizeBytes / 1024.0, 1)
            });
        }
        catch (Exception ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError,
                new { message = "خطا در ذخیره تصویر: " + ex.Message });
        }
    }

    #endregion

    #region Articles

    [HttpGet("articles")]
    public async Task<ActionResult<object>> GetArticles(int page = 1, int pageSize = 20, string? search = null,
        int? categoryId = null, string? status = null, bool? onlyMedical = null)
    {
        var q = _db.Articles.AsNoTracking()
            .Include(a => a.Author)
            .Include(a => a.Category)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(a => a.Title.Contains(search) || (a.Excerpt != null && a.Excerpt.Contains(search)) ||
                             (a.Author != null && (a.Author.FirstName.Contains(search) || a.Author.LastName.Contains(search))) ||
                             a.Slug.Contains(search));
        if (categoryId.HasValue) q = q.Where(a => a.CategoryId == categoryId);
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<ArticleStatus>(status, true, out var s))
            q = q.Where(a => a.Status == s);
        if (onlyMedical.HasValue) q = q.Where(a => a.IsMedicalContent == onlyMedical);

        var total = await q.CountAsync();
        var items = await q
            .OrderByDescending(a => a.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(a => new
            {
                a.Id, a.Title, a.Slug, a.Status, a.Excerpt,
                a.FeaturedImageUrl, a.FeaturedImageAlt,
                a.ViewCount, a.IsFeatured, a.IsMedicalContent, a.IsFactChecked,
                a.EstimatedReadingTimeMinutes, a.CreatedAt, a.PublishedAt, a.UpdatedAt,
                Author = a.Author == null ? null : new { a.Author.Id, a.Author.FirstName, a.Author.LastName, a.Author.Title },
                Category = a.Category == null ? null : new { a.Category.Id, a.Category.Name, a.Category.Slug },
                a.AuthorId, a.CategoryId,
                a.DiseaseId, a.ServiceDefinitionId, a.ServiceLandingSlug,
            })
            .ToListAsync();

        _logger.LogDebug(
            "AdminArticles.List page={Page} pageSize={PageSize} search={Search} categoryId={CategoryId} status={Status} onlyMedical={OnlyMedical} total={Total} returned={Returned}",
            page, pageSize, search, categoryId, status, onlyMedical, total, items.Count);

        return Ok(new { total, page, pageSize, items });
    }

    [HttpGet("articles/{id:int}")]
    public async Task<ActionResult<object>> GetArticle(int id)
    {
        var a = await _db.Articles.AsNoTracking()
            .Include(a => a.Author).Include(a => a.Category)
            .Include(a => a.ArticleTags).ThenInclude(at => at.ContentTag)
            .FirstOrDefaultAsync(a => a.Id == id);

        if (a == null)
        {
            var articlesCount = await _db.Articles.CountAsync();
            _logger.LogWarning(
                "AdminArticles.GetById NOT FOUND id={Id}. ArticlesCountInDb={Count}",
                id, articlesCount);
            return NotFound(new { message = "مقاله یافت نشد" });
        }

        var response = new
        {
            a.Id, a.Title, a.Slug, a.Content, a.Excerpt, a.ShortAnswer,
            a.EstimatedReadingTimeMinutes, a.FeaturedImageUrl, a.FeaturedImageAlt,
            a.OgImageUrl, a.TwitterImageUrl,
            a.MetaTitle, a.MetaDescription, a.PrimaryKeyword, a.SecondaryKeywordsJson, a.CanonicalUrl,
            a.Status, a.Version, a.PublishedAt, a.LastUpdatedAt,
            a.AuthorId, a.CategoryId, a.ServiceDefinitionId, a.ServiceLandingSlug, a.DiseaseId,
            a.ViewCount, a.AllowComments, a.IsFeatured, a.IsMedicalContent, a.IsFactChecked,
            a.CreatedAt, a.UpdatedAt,
            Author = a.Author == null ? null : new
            {
                a.Author.Id, a.Author.FirstName, a.Author.LastName, a.Author.Title,
                a.Author.Slug, a.Author.ProfileImageUrl, a.Author.Specialization,
                a.Author.MedicalLicenseNumber, a.Author.IsMedicalReviewer,
                a.Author.Email, a.Author.Biography, a.Author.ExperienceSummary,
                a.Author.YearsOfExperience
            },
            Category = a.Category == null ? null : new
            {
                a.Category.Id, a.Category.Name, a.Category.Slug, a.Category.Description,
                a.Category.ParentId, a.Category.DisplayOrder, a.Category.IsActive,
                a.Category.ShowInMenu, a.Category.MetaTitle, a.Category.MetaDescription,
                a.Category.CoverImageUrl
            },
            Tags = a.ArticleTags.Select(at => at.ContentTag == null ? null : new { at.ContentTag.Id, at.ContentTag.Name, at.ContentTag.Slug }).ToList()
        };

        return Ok(response);
    }

    [HttpGet("articles/preview/{slug}")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetArticlePreviewBySlug(string slug)
    {
        var article = await _db.Articles
            .AsNoTracking()
            .AsSplitQuery()
            .Where(a => a.Slug == slug)
            .Include(a => a.Author)
            .Include(a => a.Category)
            .Include(a => a.RelatedDisease)
            .Include(a => a.RelatedService)
            .Include(a => a.ArticleTags).ThenInclude(t => t.ContentTag)
            .Include(a => a.MedicalReviews).ThenInclude(m => m.MedicalReviewer)
            .Include(a => a.Sources)
            .FirstOrDefaultAsync();

        if (article == null)
        {
            _logger.LogWarning("AdminArticles.Preview NOT FOUND slug={Slug}", slug);
            return NotFound($"Article with slug '{slug}' not found.");
        }

        var faqs = await _db.FAQs
            .AsNoTracking()
            .Where(f => f.EntityType == FAQEntityType.Article && f.EntityId == article.Id && f.IsActive)
            .OrderBy(f => f.DisplayOrder)
            .Select(f => new { f.Id, f.Question, f.Answer, f.DisplayOrder })
            .ToListAsync();

        var internalLinks = await _db.InternalLinks
            .AsNoTracking()
            .Where(l => l.SourceArticleId == article.Id && l.IsActive)
            .OrderBy(l => l.DisplayOrder)
            .Select(l => new
            {
                l.Id, l.AnchorText, l.Title, l.Description, l.TargetType,
                l.TargetServiceId, l.TargetDiseaseId, l.TargetGuideId, l.TargetToolId, l.TargetCityId, l.TargetArticleId, l.TargetCustomUrl
            })
            .ToListAsync();

        return Ok(new
        {
            article.Id, article.Title, article.Slug, article.Content, Excerpt = article.Excerpt,
            article.ShortAnswer, article.FeaturedImageUrl, GalleryImages = article.ImageGalleryJson,
            ReadingTime = article.EstimatedReadingTimeMinutes, article.PublishedAt, article.LastUpdatedAt,
            Version = article.Version, article.ViewCount, article.IsMedicalContent, article.IsFactChecked,
            article.MetaTitle, article.MetaDescription, article.CanonicalUrl, article.PrimaryKeyword, article.SecondaryKeywordsJson,
            OgImage = article.OgImageUrl, TwitterImage = article.TwitterImageUrl, article.Status,
            Category = article.Category == null ? null : new { article.Category.Id, article.Category.Name, article.Category.Slug },
            Author = new
            {
                article.Author.Id, article.Author.FirstName, article.Author.LastName, article.Author.Title,
                article.Author.Specialization, article.Author.ExperienceSummary, article.Author.YearsOfExperience,
                article.Author.ProfileImageUrl, article.Author.Slug, article.Author.MedicalLicenseNumber,
                article.Author.IsMedicalReviewer, article.Author.Email
            },
            RelatedDisease = article.RelatedDisease == null ? null : new { article.RelatedDisease.Id, article.RelatedDisease.Name, article.RelatedDisease.Slug },
            RelatedService = article.RelatedService == null ? null : new { article.RelatedService.Id, article.RelatedService.Code, article.RelatedService.Title },
            Tags = article.ArticleTags.Select(t => new { t.ContentTag.Id, t.ContentTag.Name, t.ContentTag.Slug }).ToList(),
            MedicalReviews = article.MedicalReviews.Select(r => new
            {
                r.Id, r.IsApproved, r.ReviewNotes, r.ReviewedAt, r.ExpiresAt,
                Reviewer = new
                {
                    r.MedicalReviewer.FirstName, r.MedicalReviewer.LastName, r.MedicalReviewer.Title,
                    r.MedicalReviewer.Slug, r.MedicalReviewer.MedicalLicenseNumber, r.MedicalReviewer.YearsOfExperience
                }
            }).ToList(),
            Sources = article.Sources.Select(s => new { s.Id, s.Title, s.Url, s.Publisher, s.PublicationYear, s.DisplayOrder }).ToList(),
            Faqs = faqs,
            InternalLinks = internalLinks
        });
    }

    [HttpPost("articles")]
    public async Task<IActionResult> CreateArticle([FromBody] CreateArticleDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.Slug))
            return BadRequest(new { message = "عنوان و نامک مقاله الزامی است" });
        if (dto.AuthorId <= 0) return BadRequest(new { message = "نویسنده الزامی است" });
        if (dto.CategoryId <= 0) return BadRequest(new { message = "دسته‌بندی الزامی است" });

        // محافظ: مسیر پروژه/فایل نباید به‌عنوان عنوان مقاله ذخیره شود
        if (LooksLikeFilePath(dto.Title))
        {
            _logger.LogWarning("AdminArticles.Create rejected: title looks like a file path. authorId={AuthorId} categoryId={CategoryId}",
                dto.AuthorId, dto.CategoryId);
            return BadRequest(new { message = "عنوان مقاله نامعتبر است و شبیه مسیر فایل است." });
        }

        if (await _db.Articles.AnyAsync(a => a.Slug == dto.Slug.Trim().ToLowerInvariant()))
            return Conflict(new { message = "این نامک مقاله قبلاً ثبت شده است" });
        if (!await _db.Authors.AnyAsync(au => au.Id == dto.AuthorId))
        {
            var authorsCount = await _db.Authors.CountAsync();
            _logger.LogWarning(
                "AdminArticles.Create failed: author {AuthorId} not found. AuthorsCountInDb={Count}",
                dto.AuthorId, authorsCount);
            return BadRequest(new { message = "نویسنده یافت نشد" });
        }
        if (!await _db.ContentCategories.AnyAsync(c => c.Id == dto.CategoryId))
        {
            var categoriesCount = await _db.ContentCategories.CountAsync();
            _logger.LogWarning(
                "AdminArticles.Create failed: category {CategoryId} not found. CategoriesCountInDb={Count}",
                dto.CategoryId, categoriesCount);
            return BadRequest(new { message = "دسته‌بندی یافت نشد" });
        }
        if (dto.DiseaseId is > 0 && !await _db.Diseases.AnyAsync(d => d.Id == dto.DiseaseId))
        {
            _logger.LogWarning("AdminArticles.Create failed: disease {DiseaseId} not found.", dto.DiseaseId);
            return BadRequest(new { message = "بیماری انتخاب‌شده یافت نشد" });
        }
        if (dto.ServiceDefinitionId is > 0 && !await _db.ServiceDefinitions.AnyAsync(s => s.Id == dto.ServiceDefinitionId))
        {
            _logger.LogWarning("AdminArticles.Create failed: service {ServiceDefinitionId} not found.", dto.ServiceDefinitionId);
            return BadRequest(new { message = "خدمت انتخاب‌شده یافت نشد" });
        }
        var serviceLandingSlug = string.IsNullOrWhiteSpace(dto.ServiceLandingSlug) ? null : dto.ServiceLandingSlug.Trim();
        // بخشی از لندینگ‌های خدمات (فهرست پایه‌ی سایت) در جدول ServiceSeoProfiles ذخیره نمی‌شوند؛
        // بنابراین نبودن نامک در این جدول خطا نیست و مقاله می‌تواند به آن صفحه لینک بخورد.
        if (serviceLandingSlug != null && !await _db.ServiceSeoProfiles.AnyAsync(sp => sp.Slug == serviceLandingSlug))
        {
            _logger.LogDebug("AdminArticles.Create: service landing {Slug} is a base site landing (not in DB).", serviceLandingSlug);
        }

        var status = ArticleStatus.Draft;
        if (!string.IsNullOrWhiteSpace(dto.Status))
        {
            if (Enum.TryParse<ArticleStatus>(dto.Status, ignoreCase: true, out var parsedStatus))
            {
                status = parsedStatus;
            }
            else
            {
                var sLower = dto.Status.ToLowerInvariant();
                if (sLower == "published") status = ArticleStatus.Published;
                else if (sLower == "pending" || sLower == "pendingreview" || sLower == "pending_review") status = ArticleStatus.PendingReview;
                else if (sLower == "archived" || sLower == "archive") status = ArticleStatus.Archived;
                else if (sLower == "draft") status = ArticleStatus.Draft;
            }
        }

        DateTime? publishedAt = null;
        if (dto.PublishedAt.HasValue)
        {
            publishedAt = dto.PublishedAt.Value.Kind == DateTimeKind.Unspecified
                ? DateTime.SpecifyKind(dto.PublishedAt.Value, DateTimeKind.Utc)
                : dto.PublishedAt.Value.ToUniversalTime();
        }
        else if (status == ArticleStatus.Published)
        {
            publishedAt = DateTime.UtcNow;
        }

        var article = new Article
        {
            Title = dto.Title.Trim(),
            Slug = dto.Slug.Trim().ToLowerInvariant(),
            Content = dto.Content ?? string.Empty,
            Excerpt = string.IsNullOrWhiteSpace(dto.Excerpt) ? null : dto.Excerpt.Trim(),
            ShortAnswer = string.IsNullOrWhiteSpace(dto.ShortAnswer) ? null : dto.ShortAnswer.Trim(),
            EstimatedReadingTimeMinutes = dto.EstimatedReadingTimeMinutes > 0 ? dto.EstimatedReadingTimeMinutes : null,
            FeaturedImageUrl = string.IsNullOrWhiteSpace(dto.FeaturedImageUrl) ? null : dto.FeaturedImageUrl.Trim(),
            FeaturedImageAlt = string.IsNullOrWhiteSpace(dto.FeaturedImageAlt) ? null : dto.FeaturedImageAlt.Trim(),
            OgImageUrl = string.IsNullOrWhiteSpace(dto.OgImageUrl) ? null : dto.OgImageUrl.Trim(),
            MetaTitle = string.IsNullOrWhiteSpace(dto.MetaTitle) ? null : dto.MetaTitle.Trim(),
            MetaDescription = string.IsNullOrWhiteSpace(dto.MetaDescription) ? null : dto.MetaDescription.Trim(),
            PrimaryKeyword = string.IsNullOrWhiteSpace(dto.PrimaryKeyword) ? null : dto.PrimaryKeyword.Trim(),
            SecondaryKeywordsJson = dto.SecondaryKeywordsJson,
            CanonicalUrl = string.IsNullOrWhiteSpace(dto.CanonicalUrl) ? null : dto.CanonicalUrl.Trim(),
            Status = status,
            PublishedAt = publishedAt,
            LastUpdatedAt = DateTime.UtcNow,
            AuthorId = dto.AuthorId,
            CategoryId = dto.CategoryId,
            ServiceDefinitionId = dto.ServiceDefinitionId > 0 ? dto.ServiceDefinitionId : null,
            ServiceLandingSlug = serviceLandingSlug,
            DiseaseId = dto.DiseaseId > 0 ? dto.DiseaseId : null,
            IsFeatured = dto.IsFeatured,
            IsMedicalContent = dto.IsMedicalContent,
            IsFactChecked = dto.IsFactChecked,
            AllowComments = dto.AllowComments
        };
        _db.Articles.Add(article);

        if (dto.TagIds != null && dto.TagIds.Count > 0)
        {
            foreach (var tid in dto.TagIds.Where(t => t > 0))
            {
                if (await _db.ContentTags.AnyAsync(ct => ct.Id == tid))
                    _db.ArticleTags.Add(new ArticleTag { Article = article, ContentTagId = tid });
            }
        }

        await _db.SaveChangesAsync();
        return Ok(new { message = "مقاله با موفقیت ایجاد شد", id = article.Id, title = article.Title, slug = article.Slug, status = article.Status.ToString() });
    }

    [HttpPut("articles/{id:int}")]
    public async Task<IActionResult> UpdateArticle(int id, [FromBody] UpdateArticleDto dto)
    {
        var article = await _db.Articles.Include(a => a.ArticleTags).FirstOrDefaultAsync(a => a.Id == id);
        if (article == null)
        {
            var articlesCount = await _db.Articles.CountAsync();
            _logger.LogWarning("AdminArticles.Update NOT FOUND id={Id}. ArticlesCountInDb={Count}", id, articlesCount);
            return NotFound(new { message = "مقاله یافت نشد" });
        }

        // محافظ: مسیر پروژه/فایل نباید به‌عنوان عنوان مقاله ذخیره شود
        if (!string.IsNullOrWhiteSpace(dto.Title) && LooksLikeFilePath(dto.Title))
        {
            _logger.LogWarning("AdminArticles.Update rejected: title looks like a file path. id={Id}", id);
            return BadRequest(new { message = "عنوان مقاله نامعتبر است و شبیه مسیر فایل است." });
        }

        if (dto.AuthorId.HasValue && dto.AuthorId > 0 && !await _db.Authors.AnyAsync(au => au.Id == dto.AuthorId))
        {
            _logger.LogWarning("AdminArticles.Update failed: author {AuthorId} not found. id={Id}", dto.AuthorId, id);
            return BadRequest(new { message = "نویسنده یافت نشد" });
        }
        if (dto.CategoryId.HasValue && dto.CategoryId > 0 && !await _db.ContentCategories.AnyAsync(c => c.Id == dto.CategoryId))
        {
            _logger.LogWarning("AdminArticles.Update failed: category {CategoryId} not found. id={Id}", dto.CategoryId, id);
            return BadRequest(new { message = "دسته‌بندی یافت نشد" });
        }
        if (dto.DiseaseId is > 0 && !await _db.Diseases.AnyAsync(d => d.Id == dto.DiseaseId))
        {
            _logger.LogWarning("AdminArticles.Update failed: disease {DiseaseId} not found. id={Id}", dto.DiseaseId, id);
            return BadRequest(new { message = "بیماری انتخاب‌شده یافت نشد" });
        }
        if (dto.ServiceDefinitionId is > 0 && !await _db.ServiceDefinitions.AnyAsync(s => s.Id == dto.ServiceDefinitionId))
        {
            _logger.LogWarning("AdminArticles.Update failed: service {ServiceDefinitionId} not found. id={Id}", dto.ServiceDefinitionId, id);
            return BadRequest(new { message = "خدمت انتخاب‌شده یافت نشد" });
        }
        var serviceLandingSlug = string.IsNullOrWhiteSpace(dto.ServiceLandingSlug) ? null : dto.ServiceLandingSlug.Trim();
        if (serviceLandingSlug != null && !await _db.ServiceSeoProfiles.AnyAsync(sp => sp.Slug == serviceLandingSlug))
        {
            _logger.LogDebug("AdminArticles.Update: service landing {Slug} is a base site landing (not in DB). id={Id}", serviceLandingSlug, id);
        }

        if (!string.IsNullOrWhiteSpace(dto.Slug) && dto.Slug.Trim().ToLowerInvariant() != article.Slug)
        {
            if (await _db.Articles.AnyAsync(a => a.Slug == dto.Slug.Trim().ToLowerInvariant() && a.Id != id))
                return Conflict(new { message = "این نامک مقاله قبلاً ثبت شده است" });
            article.Slug = dto.Slug.Trim().ToLowerInvariant();
        }
        if (!string.IsNullOrWhiteSpace(dto.Title)) article.Title = dto.Title.Trim();
        if (dto.Content != null) article.Content = dto.Content;
        if (dto.Excerpt != null) article.Excerpt = string.IsNullOrWhiteSpace(dto.Excerpt) ? null : dto.Excerpt.Trim();
        if (dto.ShortAnswer != null) article.ShortAnswer = string.IsNullOrWhiteSpace(dto.ShortAnswer) ? null : dto.ShortAnswer.Trim();
        if (dto.EstimatedReadingTimeMinutes.HasValue)
            article.EstimatedReadingTimeMinutes = dto.EstimatedReadingTimeMinutes > 0 ? dto.EstimatedReadingTimeMinutes : null;
        if (dto.FeaturedImageUrl != null)
        {
            var newUrl = string.IsNullOrWhiteSpace(dto.FeaturedImageUrl) ? null : dto.FeaturedImageUrl.Trim();
            if (newUrl != article.FeaturedImageUrl && !string.IsNullOrWhiteSpace(article.FeaturedImageUrl))
            {
                _ = Task.Run(() => ContentImageStorage.TryDeleteImage(_env, article.FeaturedImageUrl));
            }
            article.FeaturedImageUrl = newUrl;
        }
        if (dto.FeaturedImageAlt != null)
            article.FeaturedImageAlt = string.IsNullOrWhiteSpace(dto.FeaturedImageAlt) ? null : dto.FeaturedImageAlt.Trim();
        if (dto.OgImageUrl != null) article.OgImageUrl = string.IsNullOrWhiteSpace(dto.OgImageUrl) ? null : dto.OgImageUrl.Trim();
        if (dto.MetaTitle != null) article.MetaTitle = string.IsNullOrWhiteSpace(dto.MetaTitle) ? null : dto.MetaTitle.Trim();
        if (dto.MetaDescription != null) article.MetaDescription = string.IsNullOrWhiteSpace(dto.MetaDescription) ? null : dto.MetaDescription.Trim();
        if (dto.PrimaryKeyword != null) article.PrimaryKeyword = string.IsNullOrWhiteSpace(dto.PrimaryKeyword) ? null : dto.PrimaryKeyword.Trim();
        if (dto.SecondaryKeywordsJson != null) article.SecondaryKeywordsJson = dto.SecondaryKeywordsJson;
        if (dto.CanonicalUrl != null) article.CanonicalUrl = string.IsNullOrWhiteSpace(dto.CanonicalUrl) ? null : dto.CanonicalUrl.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Status))
        {
            var st = article.Status;
            if (Enum.TryParse<ArticleStatus>(dto.Status, ignoreCase: true, out var parsedStatus))
            {
                st = parsedStatus;
            }
            else
            {
                var sLower = dto.Status.ToLowerInvariant();
                if (sLower == "published") st = ArticleStatus.Published;
                else if (sLower == "pending" || sLower == "pendingreview" || sLower == "pending_review") st = ArticleStatus.PendingReview;
                else if (sLower == "archived" || sLower == "archive") st = ArticleStatus.Archived;
                else if (sLower == "draft") st = ArticleStatus.Draft;
            }
            if (st != article.Status)
            {
                article.Status = st;
                if (st == ArticleStatus.Published && article.PublishedAt == null)
                    article.PublishedAt = DateTime.UtcNow;
            }
        }
        if (dto.PublishedAt.HasValue)
        {
            article.PublishedAt = dto.PublishedAt.Value.Kind == DateTimeKind.Unspecified
                ? DateTime.SpecifyKind(dto.PublishedAt.Value, DateTimeKind.Utc)
                : dto.PublishedAt.Value.ToUniversalTime();
        }
        if (dto.AuthorId.HasValue && dto.AuthorId > 0) article.AuthorId = dto.AuthorId.Value;
        if (dto.CategoryId.HasValue && dto.CategoryId > 0) article.CategoryId = dto.CategoryId.Value;
        if (dto.ServiceDefinitionId.HasValue) article.ServiceDefinitionId = dto.ServiceDefinitionId > 0 ? dto.ServiceDefinitionId : null;
        if (dto.ServiceLandingSlug != null) article.ServiceLandingSlug = serviceLandingSlug;
        if (dto.DiseaseId.HasValue) article.DiseaseId = dto.DiseaseId > 0 ? dto.DiseaseId : null;
        if (dto.IsFeatured.HasValue) article.IsFeatured = dto.IsFeatured.Value;
        if (dto.IsMedicalContent.HasValue) article.IsMedicalContent = dto.IsMedicalContent.Value;
        if (dto.IsFactChecked.HasValue) article.IsFactChecked = dto.IsFactChecked.Value;
        if (dto.AllowComments.HasValue) article.AllowComments = dto.AllowComments.Value;
        article.UpdatedAt = DateTime.UtcNow;
        article.LastUpdatedAt = DateTime.UtcNow;

        if (dto.TagIds != null)
        {
            _db.ArticleTags.RemoveRange(article.ArticleTags);
            foreach (var tid in dto.TagIds.Where(t => t > 0))
            {
                if (await _db.ContentTags.AnyAsync(ct => ct.Id == tid))
                    _db.ArticleTags.Add(new ArticleTag { ArticleId = article.Id, ContentTagId = tid });
            }
        }

        await _db.SaveChangesAsync();
        return Ok(new { message = "مقاله با موفقیت به‌روزرسانی شد", id = article.Id, title = article.Title, status = article.Status.ToString() });
    }

    [HttpDelete("articles/{id:int}")]
    public async Task<IActionResult> DeleteArticle(int id)
    {
        var article = await _db.Articles.Include(a => a.ArticleTags).FirstOrDefaultAsync(a => a.Id == id);
        if (article == null) return NotFound(new { message = "مقاله یافت نشد" });
        if (article.ArticleTags.Count > 0) _db.ArticleTags.RemoveRange(article.ArticleTags);
        _db.Articles.Remove(article);
        await _db.SaveChangesAsync();
        return Ok(new { message = "مقاله با موفقیت حذف شد", id });
    }

    [HttpPost("articles/{id:int}/publish")]
    public async Task<IActionResult> PublishArticle(int id)
    {
        var a = await _db.Articles.FirstOrDefaultAsync(a => a.Id == id);
        if (a == null) return NotFound(new { message = "مقاله یافت نشد" });
        a.Status = ArticleStatus.Published;
        a.PublishedAt ??= DateTime.UtcNow;
        a.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(new { message = "مقاله منتشر شد", id, publishedAt = a.PublishedAt });
    }

    [HttpPost("articles/{id:int}/unpublish")]
    public async Task<IActionResult> UnpublishArticle(int id)
    {
        var a = await _db.Articles.FirstOrDefaultAsync(a => a.Id == id);
        if (a == null) return NotFound(new { message = "مقاله یافت نشد" });
        a.Status = ArticleStatus.Draft;
        a.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(new { message = "مقاله از حالت انتشار خارج شد", id });
    }

    public record CreateArticleDto(
        string Title, string Slug, int AuthorId, int CategoryId,
        string? Content = null, string? Excerpt = null, string? ShortAnswer = null,
        int EstimatedReadingTimeMinutes = 0,
        string? FeaturedImageUrl = null, string? FeaturedImageAlt = null, string? OgImageUrl = null,
        string? MetaTitle = null, string? MetaDescription = null,
        string? PrimaryKeyword = null, string? SecondaryKeywordsJson = null,
        string? CanonicalUrl = null, string Status = "Draft",
        DateTime? PublishedAt = null,
        int ServiceDefinitionId = 0, int DiseaseId = 0,
        string? ServiceLandingSlug = null,
        bool IsFeatured = false, bool IsMedicalContent = true, bool IsFactChecked = false,
        bool AllowComments = true, List<int>? TagIds = null);

    public record UpdateArticleDto(
        string? Title = null, string? Slug = null, int? AuthorId = null, int? CategoryId = null,
        string? Content = null, string? Excerpt = null, string? ShortAnswer = null,
        int? EstimatedReadingTimeMinutes = null,
        string? FeaturedImageUrl = null, string? FeaturedImageAlt = null, string? OgImageUrl = null,
        string? MetaTitle = null, string? MetaDescription = null,
        string? PrimaryKeyword = null, string? SecondaryKeywordsJson = null,
        string? CanonicalUrl = null, string? Status = null,
        DateTime? PublishedAt = null,
        int? ServiceDefinitionId = null, int? DiseaseId = null,
        string? ServiceLandingSlug = null,
        bool? IsFeatured = null, bool? IsMedicalContent = null, bool? IsFactChecked = null,
        bool? AllowComments = null, List<int>? TagIds = null);

    #endregion

    #region Diseases

    [HttpGet("diseases")]
    public async Task<ActionResult<object>> GetDiseases(int page = 1, int pageSize = 20, string? search = null,
        bool? isActive = null, bool? requiresImmediate = null, int? medicalReviewerId = null,
        int? severityMin = null, int? severityMax = null)
    {
        var q = _db.Diseases.AsNoTracking()
            .Include(d => d.MedicalReviewer)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(d => d.Name.Contains(search) ||
                             d.Slug.Contains(search) ||
                             (d.Icd10Code != null && d.Icd10Code.Contains(search)) ||
                             (d.ShortDescription != null && d.ShortDescription.Contains(search)));
        if (isActive.HasValue) q = q.Where(d => d.IsActive == isActive);
        if (requiresImmediate.HasValue) q = q.Where(d => d.RequiresImmediateMedicalAttention == requiresImmediate);
        if (medicalReviewerId.HasValue) q = q.Where(d => d.MedicalReviewerId == medicalReviewerId);
        if (severityMin.HasValue) q = q.Where(d => d.SeverityLevel != null && d.SeverityLevel >= severityMin);
        if (severityMax.HasValue) q = q.Where(d => d.SeverityLevel != null && d.SeverityLevel <= severityMax);

        var total = await q.CountAsync();
        var items = await q
            .OrderBy(d => d.DisplayOrder).ThenByDescending(d => d.Id)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(d => new
            {
                d.Id, d.Name, d.Slug, d.ShortDescription, d.CoverImageUrl,
                d.Icd10Code, d.SeverityLevel, d.PrevalenceRank,
                d.RequiresImmediateMedicalAttention, d.IsActive, d.DisplayOrder,
                d.ViewCount, d.CreatedAt, d.UpdatedAt,
                d.MedicalReviewerId,
                MedicalReviewer = d.MedicalReviewer == null ? null : new
                {
                    d.MedicalReviewer.Id, d.MedicalReviewer.FirstName,
                    d.MedicalReviewer.LastName, d.MedicalReviewer.Title
                },
                ArticleCount = d.RelatedArticles.Count
            })
            .ToListAsync();

        _logger.LogDebug(
            "AdminDiseases.List page={Page} pageSize={PageSize} search={Search} isActive={IsActive} total={Total} returned={Returned}",
            page, pageSize, search, isActive, total, items.Count);

        return Ok(new { total, page, pageSize, items });
    }

    [HttpGet("diseases/{id:int}")]
    public async Task<ActionResult<object>> GetDisease(int id)
    {
        var d = await _db.Diseases.AsNoTracking()
            .Include(x => x.MedicalReviewer)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (d == null) return NotFound(new { message = "بیماری یافت نشد" });

        var articleCount = await _db.Articles.CountAsync(a => a.DiseaseId == d.Id);

        return Ok(new
        {
            d.Id, d.Name, d.Slug, d.ShortDescription,
            d.Definition, d.Causes, d.Symptoms, d.RiskFactors, d.Diagnosis,
            d.Treatment, d.Prevention, d.HomeCareInstructions, d.Complications, d.Prognosis,
            d.RelatedServicesJson, d.CoverImageUrl, d.OgImageUrl,
            d.MetaTitle, d.MetaDescription, d.PrimaryKeyword, d.SecondaryKeywordsJson, d.CanonicalUrl,
            d.Icd10Code, d.SeverityLevel, d.PrevalenceRank, d.RequiresImmediateMedicalAttention,
            d.IsActive, d.DisplayOrder, d.ViewCount, d.CreatedAt, d.UpdatedAt,
            d.MedicalReviewerId,
            MedicalReviewer = d.MedicalReviewer == null ? null : new
            {
                d.MedicalReviewer.Id, d.MedicalReviewer.FirstName,
                d.MedicalReviewer.LastName, d.MedicalReviewer.Title
            },
            ArticleCount = articleCount
        });
    }

    [HttpPost("diseases")]
    public async Task<IActionResult> CreateDisease([FromBody] CreateDiseaseDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.Slug))
            return BadRequest(new { message = "نام و نامک بیماری الزامی است" });

        // محافظ: مسیر پروژه/فایل نباید به‌عنوان نام بیماری ذخیره شود
        if (LooksLikeFilePath(dto.Name))
            return BadRequest(new { message = "نام بیماری نامعتبر است و شبیه مسیر فایل است." });

        var slug = dto.Slug.Trim().ToLowerInvariant();
        if (await _db.Diseases.AnyAsync(d => d.Slug == slug))
            return Conflict(new { message = "این نامک بیماری قبلاً ثبت شده است" });

        if (dto.MedicalReviewerId > 0 && !await _db.Authors.AnyAsync(a => a.Id == dto.MedicalReviewerId))
            return BadRequest(new { message = "بررسی‌کننده پزشکی انتخاب‌شده یافت نشد" });

        var disease = new Disease
        {
            Name = dto.Name.Trim(),
            Slug = slug,
            ShortDescription = Trim(dto.ShortDescription),
            Definition = dto.Definition,
            Causes = dto.Causes,
            Symptoms = dto.Symptoms,
            RiskFactors = dto.RiskFactors,
            Diagnosis = dto.Diagnosis,
            Treatment = dto.Treatment,
            Prevention = dto.Prevention,
            HomeCareInstructions = dto.HomeCareInstructions,
            Complications = dto.Complications,
            Prognosis = dto.Prognosis,
            RelatedServicesJson = dto.RelatedServicesJson,
            CoverImageUrl = Trim(dto.CoverImageUrl),
            OgImageUrl = Trim(dto.OgImageUrl),
            MetaTitle = Trim(dto.MetaTitle),
            MetaDescription = Trim(dto.MetaDescription),
            PrimaryKeyword = Trim(dto.PrimaryKeyword),
            SecondaryKeywordsJson = dto.SecondaryKeywordsJson,
            CanonicalUrl = Trim(dto.CanonicalUrl),
            Icd10Code = Trim(dto.Icd10Code),
            SeverityLevel = ClampPercent(dto.SeverityLevel),
            PrevalenceRank = ClampPercent(dto.PrevalenceRank),
            RequiresImmediateMedicalAttention = dto.RequiresImmediateMedicalAttention,
            IsActive = dto.IsActive,
            DisplayOrder = dto.DisplayOrder,
            MedicalReviewerId = dto.MedicalReviewerId > 0 ? dto.MedicalReviewerId : null,
            CreatedAt = DateTime.UtcNow
        };
        _db.Diseases.Add(disease);
        await _db.SaveChangesAsync();
        return Ok(new { message = "بیماری با موفقیت ایجاد شد", id = disease.Id, name = disease.Name, slug = disease.Slug });
    }

    [HttpPut("diseases/{id:int}")]
    public async Task<IActionResult> UpdateDisease(int id, [FromBody] UpdateDiseaseDto dto)
    {
        var disease = await _db.Diseases.FirstOrDefaultAsync(d => d.Id == id);
        if (disease == null) return NotFound(new { message = "بیماری یافت نشد" });

        if (!string.IsNullOrWhiteSpace(dto.Name))
        {
            if (LooksLikeFilePath(dto.Name))
                return BadRequest(new { message = "نام بیماری نامعتبر است و شبیه مسیر فایل است." });
            disease.Name = dto.Name.Trim();
        }

        if (!string.IsNullOrWhiteSpace(dto.Slug) && dto.Slug.Trim().ToLowerInvariant() != disease.Slug)
        {
            var slug = dto.Slug.Trim().ToLowerInvariant();
            if (await _db.Diseases.AnyAsync(d => d.Slug == slug && d.Id != id))
                return Conflict(new { message = "این نامک بیماری قبلاً ثبت شده است" });
            disease.Slug = slug;
        }

        if (dto.MedicalReviewerId.HasValue)
        {
            if (dto.MedicalReviewerId > 0 && !await _db.Authors.AnyAsync(a => a.Id == dto.MedicalReviewerId))
                return BadRequest(new { message = "بررسی‌کننده پزشکی انتخاب‌شده یافت نشد" });
            disease.MedicalReviewerId = dto.MedicalReviewerId > 0 ? dto.MedicalReviewerId : null;
        }

        if (dto.CoverImageUrl != null)
        {
            var newUrl = Trim(dto.CoverImageUrl);
            if (newUrl != disease.CoverImageUrl && !string.IsNullOrWhiteSpace(disease.CoverImageUrl))
            {
                _ = Task.Run(() => ContentImageStorage.TryDeleteImage(_env, disease.CoverImageUrl));
            }
            disease.CoverImageUrl = newUrl;
        }

        if (dto.ShortDescription != null) disease.ShortDescription = Trim(dto.ShortDescription);
        if (dto.Definition != null) disease.Definition = string.IsNullOrWhiteSpace(dto.Definition) ? null : dto.Definition;
        if (dto.Causes != null) disease.Causes = string.IsNullOrWhiteSpace(dto.Causes) ? null : dto.Causes;
        if (dto.Symptoms != null) disease.Symptoms = string.IsNullOrWhiteSpace(dto.Symptoms) ? null : dto.Symptoms;
        if (dto.RiskFactors != null) disease.RiskFactors = string.IsNullOrWhiteSpace(dto.RiskFactors) ? null : dto.RiskFactors;
        if (dto.Diagnosis != null) disease.Diagnosis = string.IsNullOrWhiteSpace(dto.Diagnosis) ? null : dto.Diagnosis;
        if (dto.Treatment != null) disease.Treatment = string.IsNullOrWhiteSpace(dto.Treatment) ? null : dto.Treatment;
        if (dto.Prevention != null) disease.Prevention = string.IsNullOrWhiteSpace(dto.Prevention) ? null : dto.Prevention;
        if (dto.HomeCareInstructions != null) disease.HomeCareInstructions = string.IsNullOrWhiteSpace(dto.HomeCareInstructions) ? null : dto.HomeCareInstructions;
        if (dto.Complications != null) disease.Complications = string.IsNullOrWhiteSpace(dto.Complications) ? null : dto.Complications;
        if (dto.Prognosis != null) disease.Prognosis = string.IsNullOrWhiteSpace(dto.Prognosis) ? null : dto.Prognosis;
        if (dto.RelatedServicesJson != null) disease.RelatedServicesJson = dto.RelatedServicesJson;
        if (dto.OgImageUrl != null) disease.OgImageUrl = Trim(dto.OgImageUrl);
        if (dto.MetaTitle != null) disease.MetaTitle = Trim(dto.MetaTitle);
        if (dto.MetaDescription != null) disease.MetaDescription = Trim(dto.MetaDescription);
        if (dto.PrimaryKeyword != null) disease.PrimaryKeyword = Trim(dto.PrimaryKeyword);
        if (dto.SecondaryKeywordsJson != null) disease.SecondaryKeywordsJson = dto.SecondaryKeywordsJson;
        if (dto.CanonicalUrl != null) disease.CanonicalUrl = Trim(dto.CanonicalUrl);
        if (dto.Icd10Code != null) disease.Icd10Code = Trim(dto.Icd10Code);
        if (dto.SeverityLevel.HasValue) disease.SeverityLevel = ClampPercent(dto.SeverityLevel);
        if (dto.PrevalenceRank.HasValue) disease.PrevalenceRank = ClampPercent(dto.PrevalenceRank);
        if (dto.RequiresImmediateMedicalAttention.HasValue) disease.RequiresImmediateMedicalAttention = dto.RequiresImmediateMedicalAttention.Value;
        if (dto.IsActive.HasValue) disease.IsActive = dto.IsActive.Value;
        if (dto.DisplayOrder.HasValue) disease.DisplayOrder = dto.DisplayOrder.Value;
        disease.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(new { message = "بیماری با موفقیت به‌روزرسانی شد", id = disease.Id, name = disease.Name });
    }

    [HttpDelete("diseases/{id:int}")]
    public async Task<IActionResult> DeleteDisease(int id)
    {
        var disease = await _db.Diseases.FirstOrDefaultAsync(d => d.Id == id);
        if (disease == null) return NotFound(new { message = "بیماری یافت نشد" });

        // ارتباط مقالات با این بیماری در سطح دیتابیس به‌صورت SetNull تعریف شده است؛
        // بنابراین مقالات حذف نمی‌شوند و فقط ارتباطشان با بیماری پاک می‌شود.
        _db.Diseases.Remove(disease);
        await _db.SaveChangesAsync();
        return Ok(new { message = "بیماری با موفقیت حذف شد", id });
    }

    private static string? Trim(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static int? ClampPercent(int? value) =>
        value.HasValue ? Math.Clamp(value.Value, 0, 100) : null;

    public record CreateDiseaseDto(
        string Name, string Slug,
        string? ShortDescription = null, string? Definition = null, string? Causes = null,
        string? Symptoms = null, string? RiskFactors = null, string? Diagnosis = null,
        string? Treatment = null, string? Prevention = null, string? HomeCareInstructions = null,
        string? Complications = null, string? Prognosis = null, string? RelatedServicesJson = null,
        string? CoverImageUrl = null, string? OgImageUrl = null,
        string? MetaTitle = null, string? MetaDescription = null,
        string? PrimaryKeyword = null, string? SecondaryKeywordsJson = null, string? CanonicalUrl = null,
        string? Icd10Code = null, int? SeverityLevel = null, int? PrevalenceRank = null,
        bool RequiresImmediateMedicalAttention = false, bool IsActive = true, int DisplayOrder = 0,
        int MedicalReviewerId = 0);

    public record UpdateDiseaseDto(
        string? Name = null, string? Slug = null,
        string? ShortDescription = null, string? Definition = null, string? Causes = null,
        string? Symptoms = null, string? RiskFactors = null, string? Diagnosis = null,
        string? Treatment = null, string? Prevention = null, string? HomeCareInstructions = null,
        string? Complications = null, string? Prognosis = null, string? RelatedServicesJson = null,
        string? CoverImageUrl = null, string? OgImageUrl = null,
        string? MetaTitle = null, string? MetaDescription = null,
        string? PrimaryKeyword = null, string? SecondaryKeywordsJson = null, string? CanonicalUrl = null,
        string? Icd10Code = null, int? SeverityLevel = null, int? PrevalenceRank = null,
        bool? RequiresImmediateMedicalAttention = null, bool? IsActive = null, int? DisplayOrder = null,
        int? MedicalReviewerId = null);

    #endregion

    #region Cities

    [HttpGet("cities")]
    public async Task<ActionResult<object>> GetCities(int page = 1, int pageSize = 20,
        string? search = null, bool? isActive = null, string? province = null,
        string? publishStatus = null, string? marketStatus = null, string? indexStatus = null,
        string? sortBy = null, string? sortDir = null)
    {
        if (page < 1) page = 1;
        if (pageSize < 1) pageSize = 20;
        if (pageSize > 200) pageSize = 200;

        var q = _db.Cities.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(c => c.Name.Contains(search) ||
                             c.Slug.Contains(search) ||
                             (c.Province != null && c.Province.Contains(search)) ||
                             (c.PhoneNumber != null && c.PhoneNumber.Contains(search)));
        if (isActive.HasValue) q = q.Where(c => c.IsActive == isActive);
        if (!string.IsNullOrWhiteSpace(province)) q = q.Where(c => c.Province == province);

        if (!string.IsNullOrWhiteSpace(publishStatus) &&
            Enum.TryParse<CityPublishStatus>(publishStatus, true, out var ps))
            q = q.Where(c => c.PublishStatus == ps);

        if (!string.IsNullOrWhiteSpace(marketStatus) &&
            Enum.TryParse<CityMarketStatus>(marketStatus, true, out var ms))
            q = q.Where(c => c.MarketStatus == ms);

        if (!string.IsNullOrWhiteSpace(indexStatus))
        {
            if (string.Equals(indexStatus, "noindex", StringComparison.OrdinalIgnoreCase))
                q = q.Where(c => c.IsNoIndex);
            else if (string.Equals(indexStatus, "index", StringComparison.OrdinalIgnoreCase))
                q = q.Where(c => !c.IsNoIndex);
        }

        var sortDesc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
        q = (sortBy?.ToLowerInvariant()) switch
        {
            "name" => sortDesc ? q.OrderByDescending(c => c.Name) : q.OrderBy(c => c.Name),
            "createdat" => sortDesc ? q.OrderByDescending(c => c.CreatedAt) : q.OrderBy(c => c.CreatedAt),
            "updatedat" => sortDesc ? q.OrderByDescending(c => c.UpdatedAt) : q.OrderBy(c => c.UpdatedAt),
            "publishedat" => sortDesc ? q.OrderByDescending(c => c.PublishedAt) : q.OrderBy(c => c.PublishedAt),
            "servicecount" => sortDesc
                ? q.OrderByDescending(c => c.CityServices.Count(s => s.IsActive))
                : q.OrderBy(c => c.CityServices.Count(s => s.IsActive)),
            "areascount" => sortDesc
                ? q.OrderByDescending(c => c.Areas.Count(a => a.IsActive))
                : q.OrderBy(c => c.Areas.Count(a => a.IsActive)),
            _ => q.OrderBy(c => c.DisplayOrder).ThenBy(c => c.Id)
        };

        var now = DateTime.UtcNow;
        var total = await q.CountAsync();

        var raw = await q
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(c => new
            {
                c.Id, c.Name, c.Slug, c.EnglishSlug, c.Province, c.ShortDescription, c.CoverImageUrl,
                c.PhoneNumber, c.Population, c.IsActive, c.DisplayOrder, c.ViewCount,
                c.CoveredAreas, c.AboutRegion, c.LocalFAQs,
                c.HeroTitle, c.HeroSubtitle, c.MetaTitle, c.MetaDescription, c.CanonicalUrl,
                c.MarketStatus, c.PublishStatus, c.IsNoIndex, c.IsNoFollow,
                c.ShowInPublicList, c.AcceptsAdListings, c.AcceptsServiceRequests, c.AcceptsNurseRecruitment,
                c.ProvidesDispatchedServices, c.AdOnlyMarket, c.PublishedAt,
                c.CreatedAt, c.UpdatedAt,
                ServiceCount = c.CityServices.Count(s => s.IsActive),
                AreasCount = c.Areas.Count(a => a.IsActive)
            })
            .ToListAsync();

        var rawIds = raw.Select(c => c.Id).ToList();
        var cityNames = raw.Select(c => c.Name).Distinct().ToList();

        // آمار واقعی از دیتابیس: آگهی‌های فعال، درخواست‌های خدمات و ارائه‌دهندگان تأییدشده
        var adMap = (await _db.AdListings.AsNoTracking()
                .Where(a => a.CityId != null && rawIds.Contains(a.CityId.Value)
                            && !a.IsDeleted && a.Status == AdStatus.Published
                            && (a.ExpiresAt == null || a.ExpiresAt > now))
                .GroupBy(a => a.CityId!.Value)
                .Select(g => new { CityId = g.Key, Count = g.Count() })
                .ToListAsync())
            .ToDictionary(x => x.CityId, x => x.Count);

        var providerMap = (await _db.MarketplaceProviderProfiles.AsNoTracking()
                .Where(p => p.City != null && cityNames.Contains(p.City) && p.Status == MarketplaceProviderStatus.Verified)
                .GroupBy(p => p.City!)
                .Select(g => new { City = g.Key, Count = g.Count() })
                .ToListAsync())
            .ToDictionary(x => x.City, x => x.Count, StringComparer.OrdinalIgnoreCase);

        var requestMap = (await _db.MarketplaceServiceRequests.AsNoTracking()
                .Where(r => r.City != null && cityNames.Contains(r.City) && !r.IsDeleted)
                .GroupBy(r => r.City!)
                .Select(g => new { City = g.Key, Count = g.Count() })
                .ToListAsync())
            .ToDictionary(x => x.City, x => x.Count, StringComparer.OrdinalIgnoreCase);

        var items = raw.Select(c =>
        {
            var activeAds = adMap.TryGetValue(c.Id, out var ac) ? ac : 0;
            var verifiedProviders = providerMap.TryGetValue(c.Name, out var pc) ? pc : 0;
            var serviceRequests = requestMap.TryGetValue(c.Name, out var rc) ? rc : 0;
            var readiness = ComputeCityReadiness(new CityReadinessInput(
                MetaTitle: c.MetaTitle, HeroTitle: c.HeroTitle, MetaDescription: c.MetaDescription,
                ShortDescription: c.ShortDescription, AboutRegion: c.AboutRegion, CoverImageUrl: c.CoverImageUrl,
                PhoneNumber: c.PhoneNumber, CanonicalUrl: c.CanonicalUrl, LocalFaqs: c.LocalFAQs,
                CoveredAreas: c.CoveredAreas, AreasCount: c.AreasCount, ActiveServices: c.ServiceCount,
                ActiveAds: activeAds, AcceptsAds: c.AcceptsAdListings, AcceptsRequests: c.AcceptsServiceRequests,
                MarketStatus: c.MarketStatus, PublishStatus: c.PublishStatus));

            return new
            {
                c.Id, c.Name, c.Slug, c.EnglishSlug, c.Province, c.ShortDescription, c.CoverImageUrl,
                c.PhoneNumber, c.Population, c.IsActive, c.DisplayOrder, c.ViewCount,
                CoveredAreasCount = CityJsonList(c.CoveredAreas).Count,
                MarketStatus = c.MarketStatus.ToString(),
                PublishStatus = c.PublishStatus.ToString(),
                c.IsNoIndex, c.IsNoFollow, c.ShowInPublicList,
                c.AcceptsAdListings, c.AcceptsServiceRequests, c.AcceptsNurseRecruitment,
                c.ProvidesDispatchedServices, c.AdOnlyMarket,
                c.HeroTitle, c.HeroSubtitle, c.MetaTitle, c.MetaDescription,
                c.PublishedAt, c.CreatedAt, c.UpdatedAt,
                ServiceCount = c.ServiceCount,
                ActiveAdCount = activeAds,
                VerifiedProviderCount = verifiedProviders,
                ServiceRequestCount = serviceRequests,
                AreasCount = c.AreasCount,
                SeoScore = readiness.Score,
                ReadinessScore = readiness.Score,
                ReadinessLevel = readiness.Level
            };
        }).ToList();

        _logger.LogDebug(
            "AdminCities.List page={Page} pageSize={PageSize} search={Search} isActive={IsActive} province={Province} publish={Publish} market={Market} total={Total} returned={Returned}",
            page, pageSize, search, isActive, province, publishStatus, marketStatus, total, items.Count);

        return Ok(new { total, page, pageSize, items });
    }

    /// <summary>فهرست استان‌های موجود برای فیلتر لیست شهرها (فقط نام‌های غیرخالی).</summary>
    [HttpGet("cities/provinces")]
    public async Task<ActionResult<List<string>>> GetCityProvinces()
    {
        var provinces = await _db.Cities.AsNoTracking()
            .Where(c => c.Province != null && c.Province != "")
            .Select(c => c.Province!)
            .Distinct()
            .OrderBy(p => p)
            .ToListAsync();
        return Ok(provinces);
    }

    [HttpGet("cities/{id:int}")]
    public async Task<ActionResult<object>> GetCity(int id)
    {
        var city = await _db.Cities.AsNoTracking()
            .Include(c => c.CityServices)
            .Include(c => c.Areas)
            .FirstOrDefaultAsync(c => c.Id == id);
        if (city == null) return NotFound(new { message = "شهر یافت نشد" });

        var services = city.CityServices
            .OrderBy(s => s.DisplayOrder).ThenBy(s => s.Id)
            .Select(s => new
            {
                s.Id, s.ServiceDefinitionId, s.IsActive,
                s.CityTitle, s.CityDescription, s.ImageUrl, s.IconName, s.ServiceType,
                s.StartingPrice, s.MinPrice, s.MaxPrice, s.PriceUnit, s.PricingNotes,
                s.PriceUpdatedAt, s.PriceSource, s.ShowPricePublicly,
                s.EstimatedResponseMinutes, s.Has24HourService,
                CoveredAreaNames = CityJsonList(s.CoveredAreaNamesJson),
                s.DisplayOrder, s.IsFeatured, s.RequestUrl, s.LandingUrl
            })
            .ToList();

        var areas = city.Areas
            .OrderBy(a => a.DisplayOrder).ThenBy(a => a.Id)
            .Select(a => new
            {
                a.Id, a.Name, a.Neighborhood, a.Slug, a.Description,
                a.IsCovered, a.SupportsDispatch,
                Services = CityJsonList(a.ServicesJson),
                a.DisplayOrder, a.IsActive, a.CreatedAt
            })
            .ToList();

        var now = DateTime.UtcNow;
        var activeAds = await _db.AdListings.AsNoTracking()
            .CountAsync(a => a.CityId == id && !a.IsDeleted && a.Status == AdStatus.Published
                             && (a.ExpiresAt == null || a.ExpiresAt > now));
        var verifiedProviders = await _db.MarketplaceProviderProfiles.AsNoTracking()
            .CountAsync(p => p.City == city.Name && p.Status == MarketplaceProviderStatus.Verified);
        var serviceRequests = await _db.MarketplaceServiceRequests.AsNoTracking()
            .CountAsync(r => r.City == city.Name && !r.IsDeleted);
        var activeServices = city.CityServices.Count(s => s.IsActive);

        var readiness = ComputeCityReadiness(new CityReadinessInput(
            MetaTitle: city.MetaTitle, HeroTitle: city.HeroTitle, MetaDescription: city.MetaDescription,
            ShortDescription: city.ShortDescription, AboutRegion: city.AboutRegion, CoverImageUrl: city.CoverImageUrl,
            PhoneNumber: city.PhoneNumber, CanonicalUrl: city.CanonicalUrl, LocalFaqs: city.LocalFAQs,
            CoveredAreas: city.CoveredAreas, AreasCount: areas.Count(a => a.IsActive), ActiveServices: activeServices,
            ActiveAds: activeAds, AcceptsAds: city.AcceptsAdListings, AcceptsRequests: city.AcceptsServiceRequests,
            MarketStatus: city.MarketStatus, PublishStatus: city.PublishStatus));

        return Ok(new
        {
            city.Id, city.Name, city.Slug, city.EnglishSlug, city.Province,
            city.ShortDescription, city.AboutRegion,
            CoveredAreas = CityJsonList(city.CoveredAreas),
            LocalFAQs = CityJsonFaqs(city.LocalFAQs),
            city.PhoneNumber, city.CoverImageUrl, city.OgImageUrl,
            city.MetaTitle, city.MetaDescription, city.PrimaryKeyword,
            SecondaryKeywords = CityJsonList(city.SecondaryKeywordsJson),
            city.CanonicalUrl, city.Latitude, city.Longitude,
            city.IsActive, city.DisplayOrder, city.Population, city.ViewCount,
            city.CreatedAt, city.UpdatedAt,
            // وضعیت بازار
            MarketStatus = city.MarketStatus.ToString(),
            city.AcceptsServiceRequests, city.AcceptsAdListings, city.AcceptsNurseRecruitment,
            city.ProvidesDispatchedServices, city.AdOnlyMarket, city.ShowInPublicList,
            // انتشار و ایندکس
            PublishStatus = city.PublishStatus.ToString(),
            city.IsNoIndex, city.IsNoFollow, city.PublishedAt,
            // Hero
            city.HeroTitle, city.HeroSubtitle, city.HeroDescription,
            city.HeroPrimaryButtonText, city.HeroPrimaryButtonUrl,
            city.HeroSecondaryButtonText, city.HeroSecondaryButtonUrl,
            city.ShowHeroPrimaryButton, city.ShowHeroSecondaryButton, city.ShowHeroStats,
            city.ShowCityServices, city.ShowCityAds,
            // JSON بخش‌ها
            CtaButtonsJson = city.CtaButtonsJson, PageSectionsJson = city.PageSectionsJson,
            SectionSettingsJson = city.SectionSettingsJson, TrustSectionJson = city.TrustSectionJson,
            GrowthSettingsJson = city.GrowthSettingsJson,
            // OG/Twitter
            city.OgTitle, city.OgDescription, city.TwitterImageUrl, city.TwitterCardType,
            Services = services,
            Areas = areas,
            Stats = new
            {
                ActiveServices = activeServices,
                ActiveAds = activeAds,
                VerifiedProviders = verifiedProviders,
                ServiceRequests = serviceRequests,
                AreasCount = areas.Count(a => a.IsActive)
            },
            Readiness = readiness
        });
    }

    /// <summary>امتیاز و چک‌لیست آمادگی انتشار/ایندکس یک شهر (بدون انتشار خودکار).</summary>
    [HttpGet("cities/{id:int}/readiness")]
    public async Task<ActionResult<object>> GetCityReadiness(int id)
    {
        var city = await _db.Cities.AsNoTracking()
            .Include(c => c.CityServices)
            .Include(c => c.Areas)
            .FirstOrDefaultAsync(c => c.Id == id);
        if (city == null) return NotFound(new { message = "شهر یافت نشد" });

        var now = DateTime.UtcNow;
        var activeAds = await _db.AdListings.AsNoTracking()
            .CountAsync(a => a.CityId == id && !a.IsDeleted && a.Status == AdStatus.Published
                             && (a.ExpiresAt == null || a.ExpiresAt > now));
        var readiness = ComputeCityReadiness(new CityReadinessInput(
            MetaTitle: city.MetaTitle, HeroTitle: city.HeroTitle, MetaDescription: city.MetaDescription,
            ShortDescription: city.ShortDescription, AboutRegion: city.AboutRegion, CoverImageUrl: city.CoverImageUrl,
            PhoneNumber: city.PhoneNumber, CanonicalUrl: city.CanonicalUrl, LocalFaqs: city.LocalFAQs,
            CoveredAreas: city.CoveredAreas, AreasCount: city.Areas.Count(a => a.IsActive),
            ActiveServices: city.CityServices.Count(s => s.IsActive), ActiveAds: activeAds,
            AcceptsAds: city.AcceptsAdListings, AcceptsRequests: city.AcceptsServiceRequests,
            MarketStatus: city.MarketStatus, PublishStatus: city.PublishStatus));
        return Ok(readiness);
    }

    [HttpPost("cities")]
    public async Task<IActionResult> CreateCity([FromBody] CreateCityDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.Slug))
            return BadRequest(new { message = "نام و نامک شهر الزامی است" });

        // محافظ: مسیر پروژه/فایل نباید به‌عنوان نام شهر ذخیره شود
        if (LooksLikeFilePath(dto.Name))
            return BadRequest(new { message = "نام شهر نامعتبر است و شبیه مسیر فایل است." });

        var slug = dto.Slug.Trim().ToLowerInvariant();
        if (await _db.Cities.AnyAsync(c => c.Slug == slug))
            return Conflict(new { message = "این نامک شهر قبلاً ثبت شده است" });

        var city = new City
        {
            Name = dto.Name.Trim(),
            Slug = slug,
            EnglishSlug = Clean(dto.EnglishSlug),
            Province = Clean(dto.Province),
            ShortDescription = Clean(dto.ShortDescription),
            AboutRegion = string.IsNullOrWhiteSpace(dto.AboutRegion) ? null : dto.AboutRegion,
            CoveredAreas = SerializeCityJsonList(dto.CoveredAreas),
            LocalFAQs = SerializeCityFaqs(dto.LocalFAQs),
            PhoneNumber = Clean(dto.PhoneNumber),
            CoverImageUrl = Clean(dto.CoverImageUrl),
            OgImageUrl = Clean(dto.OgImageUrl),
            MetaTitle = Clean(dto.MetaTitle),
            MetaDescription = Clean(dto.MetaDescription),
            PrimaryKeyword = Clean(dto.PrimaryKeyword),
            SecondaryKeywordsJson = SerializeCityJsonList(dto.SecondaryKeywords),
            CanonicalUrl = Clean(dto.CanonicalUrl),
            Latitude = dto.Latitude,
            Longitude = dto.Longitude,
            IsActive = dto.IsActive,
            DisplayOrder = dto.DisplayOrder,
            Population = dto.Population,
            CreatedAt = DateTime.UtcNow
        };

        ApplyCityMarketFields(city, dto.MarketStatus, dto.AcceptsServiceRequests, dto.AcceptsAdListings,
            dto.AcceptsNurseRecruitment, dto.ProvidesDispatchedServices, dto.AdOnlyMarket, dto.ShowInPublicList);
        ApplyCityPublishFields(city, dto.PublishStatus, dto.IsNoIndex, dto.IsNoFollow);
        ApplyCityHeroFields(city, dto.HeroTitle, dto.HeroSubtitle, dto.HeroDescription,
            dto.HeroPrimaryButtonText, dto.HeroPrimaryButtonUrl, dto.HeroSecondaryButtonText, dto.HeroSecondaryButtonUrl,
            dto.ShowHeroPrimaryButton, dto.ShowHeroSecondaryButton, dto.ShowHeroStats, dto.ShowCityServices, dto.ShowCityAds);
        ApplyCityJsonFields(city, dto.CtaButtonsJson, dto.PageSectionsJson, dto.SectionSettingsJson,
            dto.TrustSectionJson, dto.GrowthSettingsJson);
        ApplyCityOgFields(city, dto.OgTitle, dto.OgDescription, dto.TwitterImageUrl, dto.TwitterCardType);

        _db.Cities.Add(city);
        await _db.SaveChangesAsync();

        await SyncCityServices(city.Id, dto.Services);
        await SyncCityAreas(city.Id, dto.Areas);

        _logger.LogInformation("AdminCities.Create id={Id} name={Name} slug={Slug}", city.Id, city.Name, city.Slug);
        return Ok(new { message = "شهر با موفقیت ایجاد شد", id = city.Id, name = city.Name, slug = city.Slug });
    }

    [HttpPut("cities/{id:int}")]
    public async Task<IActionResult> UpdateCity(int id, [FromBody] UpdateCityDto dto)
    {
        var city = await _db.Cities.FirstOrDefaultAsync(c => c.Id == id);
        if (city == null) return NotFound(new { message = "شهر یافت نشد" });

        if (!string.IsNullOrWhiteSpace(dto.Name))
        {
            if (LooksLikeFilePath(dto.Name))
                return BadRequest(new { message = "نام شهر نامعتبر است و شبیه مسیر فایل است." });
            city.Name = dto.Name.Trim();
        }

        // تغییر نامک → ثبت خودکار ریدایرکت ۳۰۱ از آدرس قبلی به جدید
        string? oldSlugForRedirect = null;
        if (!string.IsNullOrWhiteSpace(dto.Slug) && dto.Slug.Trim().ToLowerInvariant() != city.Slug)
        {
            var slug = dto.Slug.Trim().ToLowerInvariant();
            if (await _db.Cities.AnyAsync(c => c.Slug == slug && c.Id != id))
                return Conflict(new { message = "این نامک شهر قبلاً ثبت شده است" });
            oldSlugForRedirect = city.Slug;
            city.Slug = slug;
        }

        if (dto.EnglishSlug != null) city.EnglishSlug = Clean(dto.EnglishSlug);
        if (dto.Province != null) city.Province = Clean(dto.Province);
        if (dto.ShortDescription != null) city.ShortDescription = Clean(dto.ShortDescription);
        if (dto.AboutRegion != null) city.AboutRegion = string.IsNullOrWhiteSpace(dto.AboutRegion) ? null : dto.AboutRegion;
        if (dto.CoveredAreas != null) city.CoveredAreas = SerializeCityJsonList(dto.CoveredAreas);
        if (dto.LocalFAQs != null) city.LocalFAQs = SerializeCityFaqs(dto.LocalFAQs);
        if (dto.PhoneNumber != null) city.PhoneNumber = Clean(dto.PhoneNumber);
        if (dto.MetaTitle != null) city.MetaTitle = Clean(dto.MetaTitle);
        if (dto.MetaDescription != null) city.MetaDescription = Clean(dto.MetaDescription);
        if (dto.PrimaryKeyword != null) city.PrimaryKeyword = Clean(dto.PrimaryKeyword);
        if (dto.SecondaryKeywords != null) city.SecondaryKeywordsJson = SerializeCityJsonList(dto.SecondaryKeywords);
        if (dto.CanonicalUrl != null) city.CanonicalUrl = Clean(dto.CanonicalUrl);
        if (dto.Latitude.HasValue) city.Latitude = dto.Latitude;
        if (dto.Longitude.HasValue) city.Longitude = dto.Longitude;
        if (dto.IsActive.HasValue) city.IsActive = dto.IsActive.Value;
        if (dto.DisplayOrder.HasValue) city.DisplayOrder = dto.DisplayOrder.Value;
        if (dto.Population.HasValue) city.Population = dto.Population;

        ApplyCityMarketFields(city, dto.MarketStatus, dto.AcceptsServiceRequests, dto.AcceptsAdListings,
            dto.AcceptsNurseRecruitment, dto.ProvidesDispatchedServices, dto.AdOnlyMarket, dto.ShowInPublicList);
        ApplyCityPublishFields(city, dto.PublishStatus, dto.IsNoIndex, dto.IsNoFollow);
        ApplyCityHeroFields(city, dto.HeroTitle, dto.HeroSubtitle, dto.HeroDescription,
            dto.HeroPrimaryButtonText, dto.HeroPrimaryButtonUrl, dto.HeroSecondaryButtonText, dto.HeroSecondaryButtonUrl,
            dto.ShowHeroPrimaryButton, dto.ShowHeroSecondaryButton, dto.ShowHeroStats, dto.ShowCityServices, dto.ShowCityAds);
        ApplyCityJsonFields(city, dto.CtaButtonsJson, dto.PageSectionsJson, dto.SectionSettingsJson,
            dto.TrustSectionJson, dto.GrowthSettingsJson);
        ApplyCityOgFields(city, dto.OgTitle, dto.OgDescription, dto.TwitterImageUrl, dto.TwitterCardType);

        SyncImage(city.CoverImageUrl, dto.CoverImageUrl, url => city.CoverImageUrl = url);
        SyncImage(city.OgImageUrl, dto.OgImageUrl, url => city.OgImageUrl = url);

        city.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await SyncCityServices(city.Id, dto.Services);
        await SyncCityAreas(city.Id, dto.Areas);

        if (oldSlugForRedirect != null)
            await UpsertCitySlugRedirect(oldSlugForRedirect, city.Slug);

        return Ok(new { message = "شهر با موفقیت به‌روزرسانی شد", id = city.Id, name = city.Name, slug = city.Slug });
    }

    [HttpDelete("cities/{id:int}")]
    public async Task<IActionResult> DeleteCity(int id)
    {
        var city = await _db.Cities.FirstOrDefaultAsync(c => c.Id == id);
        if (city == null) return NotFound(new { message = "شهر یافت نشد" });

        // خدمات و مناطق مرتبط با شهر باید حذف شوند تا کلید خارجی معتبر بماند.
        var services = await _db.CityServices.Where(s => s.CityId == id).ToListAsync();
        if (services.Count > 0) _db.CityServices.RemoveRange(services);

        var areas = await _db.CityAreas.Where(a => a.CityId == id).ToListAsync();
        if (areas.Count > 0) _db.CityAreas.RemoveRange(areas);

        if (!string.IsNullOrWhiteSpace(city.CoverImageUrl))
            _ = Task.Run(() => ContentImageStorage.TryDeleteImage(_env, city.CoverImageUrl));

        _db.Cities.Remove(city);
        await _db.SaveChangesAsync();

        _logger.LogInformation("AdminCities.Delete id={Id} name={Name}", id, city.Name);
        return Ok(new { message = "شهر با موفقیت حذف شد", id });
    }

    /// <summary>عملیات گروهی روی چند شهر (فعال‌سازی/غیرفعال‌سازی/حذف).</summary>
    [HttpPost("cities/bulk")]
    public async Task<IActionResult> BulkCityAction([FromBody] CityBulkActionDto dto)
    {
        if (dto.Ids == null || dto.Ids.Count == 0)
            return BadRequest(new { message = "هیچ شهری انتخاب نشده است" });

        var action = (dto.Action ?? "").Trim().ToLowerInvariant();
        if (action != "delete" && action != "activate" && action != "deactivate")
            return BadRequest(new { message = "عملیات گروهی نامعتبر است" });

        var cities = await _db.Cities.Where(c => dto.Ids.Contains(c.Id)).ToListAsync();
        if (cities.Count == 0) return NotFound(new { message = "شهری یافت نشد" });

        if (action == "delete")
        {
            var ids = cities.Select(c => c.Id).ToList();
            var services = await _db.CityServices.Where(s => ids.Contains(s.CityId)).ToListAsync();
            if (services.Count > 0) _db.CityServices.RemoveRange(services);
            var areas = await _db.CityAreas.Where(a => ids.Contains(a.CityId)).ToListAsync();
            if (areas.Count > 0) _db.CityAreas.RemoveRange(areas);
            _db.Cities.RemoveRange(cities);
        }
        else
        {
            var active = action == "activate";
            foreach (var c in cities)
            {
                c.IsActive = active;
                c.UpdatedAt = DateTime.UtcNow;
            }
        }

        await _db.SaveChangesAsync();
        _logger.LogInformation("AdminCities.Bulk action={Action} count={Count}", action, cities.Count);
        return Ok(new { message = "عملیات گروهی با موفقیت انجام شد", affected = cities.Count, action });
    }

    /// <summary>همگام‌سازی خدمات مرتبط شهر با فهرست ارسالی (افزودن/به‌روزرسانی/حذف).</summary>
    private async Task SyncCityServices(int cityId, List<CityServiceInputDto>? services)
    {
        if (services == null) return;

        var incoming = services.Where(s => s.ServiceDefinitionId > 0)
            .GroupBy(s => s.ServiceDefinitionId)
            .Select(g => g.First())
            .ToList();

        var validServiceIds = (await _db.ServiceDefinitions.Select(sd => sd.Id).ToListAsync()).ToHashSet();
        incoming = incoming.Where(s => validServiceIds.Contains(s.ServiceDefinitionId)).ToList();

        var existing = await _db.CityServices.Where(s => s.CityId == cityId).ToListAsync();
        var incomingIds = incoming.Select(s => s.ServiceDefinitionId).ToHashSet();

        var toRemove = existing.Where(e => !incomingIds.Contains(e.ServiceDefinitionId)).ToList();
        if (toRemove.Count > 0) _db.CityServices.RemoveRange(toRemove);

        var order = 0;
        foreach (var input in incoming)
        {
            order++;
            var current = existing.FirstOrDefault(e => e.ServiceDefinitionId == input.ServiceDefinitionId);
            if (current == null)
            {
                current = new CityService
                {
                    CityId = cityId,
                    ServiceDefinitionId = input.ServiceDefinitionId,
                    CreatedAt = DateTime.UtcNow
                };
                _db.CityServices.Add(current);
            }

            ApplyCityServiceFields(current, input, order);
        }

        await _db.SaveChangesAsync();
    }

    /// <summary>اعمال تمام فیلدهای اختصاصی/قیمت خدمت شهر روی موجودیت.</summary>
    private static void ApplyCityServiceFields(CityService entity, CityServiceInputDto input, int order)
    {
        entity.IsActive = input.IsActive;
        entity.CityTitle = Clean(input.CityTitle);
        entity.CityDescription = string.IsNullOrWhiteSpace(input.CityDescription) ? null : input.CityDescription;
        entity.ImageUrl = Clean(input.ImageUrl);
        entity.IconName = Clean(input.IconName);
        entity.ServiceType = Clean(input.ServiceType);
        entity.StartingPrice = input.StartingPrice;
        entity.MinPrice = input.MinPrice;
        entity.MaxPrice = input.MaxPrice;
        entity.PriceUnit = Clean(input.PriceUnit);
        entity.PricingNotes = Clean(input.PricingNotes);
        entity.PriceUpdatedAt = input.PriceUpdatedAt;
        entity.PriceSource = Clean(input.PriceSource);
        entity.ShowPricePublicly = input.ShowPricePublicly ?? true;
        entity.EstimatedResponseMinutes = input.EstimatedResponseMinutes;
        entity.Has24HourService = input.Has24HourService;
        entity.CoveredAreaNamesJson = SerializeCityJsonList(input.CoveredAreas);
        entity.DisplayOrder = input.DisplayOrder ?? order;
        entity.IsFeatured = input.IsFeatured ?? false;
        entity.RequestUrl = Clean(input.RequestUrl);
        entity.LandingUrl = Clean(input.LandingUrl);
    }

    /// <summary>همگام‌سازی مناطق/محله‌های شهر؛ با جلوگیری از ثبت موارد تکراری.</summary>
    private async Task SyncCityAreas(int cityId, List<CityAreaInputDto>? areas)
    {
        if (areas == null) return;

        // حذف تکرارها بر اساس نام (بدون حساسیت به بزرگی/کوچکی و فاصله‌های اضافی)
        var incoming = areas
            .Where(a => !string.IsNullOrWhiteSpace(a.Name))
            .GroupBy(a => a.Name.Trim().ToLowerInvariant())
            .Select(g => g.First())
            .ToList();

        var existing = await _db.CityAreas.Where(a => a.CityId == cityId).ToListAsync();

        var incomingExistingIds = incoming.Where(a => a.Id > 0).Select(a => a.Id).ToHashSet();
        var incomingNames = incoming.Select(a => a.Name.Trim().ToLowerInvariant()).ToHashSet();

        var toRemove = existing.Where(e => !incomingExistingIds.Contains(e.Id)
                                           && !incomingNames.Contains(e.Name.Trim().ToLowerInvariant())).ToList();
        if (toRemove.Count > 0) _db.CityAreas.RemoveRange(toRemove);

        var order = 0;
        foreach (var input in incoming)
        {
            order++;
            CityArea? current = input.Id > 0 ? existing.FirstOrDefault(e => e.Id == input.Id) : null;
            current ??= existing.FirstOrDefault(e => e.Name.Trim().ToLowerInvariant() == input.Name.Trim().ToLowerInvariant());

            if (current == null)
            {
                current = new CityArea { CityId = cityId, CreatedAt = DateTime.UtcNow };
                _db.CityAreas.Add(current);
            }

            current.Name = input.Name.Trim();
            current.Neighborhood = Clean(input.Neighborhood);
            current.Slug = Clean(input.Slug);
            current.Description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description;
            current.IsCovered = input.IsCovered ?? true;
            current.SupportsDispatch = input.SupportsDispatch ?? true;
            current.ServicesJson = SerializeCityJsonList(input.Services);
            current.DisplayOrder = input.DisplayOrder ?? order;
            current.IsActive = input.IsActive ?? true;
        }

        await _db.SaveChangesAsync();
    }

    /// <summary>ثبت یا به‌روزرسانی ریدایرکت ۳۰۱ از نامک قدیمی شهر به نامک جدید.</summary>
    private async Task UpsertCitySlugRedirect(string oldSlug, string newSlug)
    {
        var from = "/cities/" + oldSlug.Trim().Trim('/').ToLowerInvariant();
        var to = "/cities/" + newSlug.Trim().Trim('/').ToLowerInvariant();
        if (from == to) return;

        var existing = await _db.SeoRedirects.FirstOrDefaultAsync(r => r.FromPath == from);
        if (existing == null)
        {
            _db.SeoRedirects.Add(new SeoRedirect
            {
                FromPath = from,
                ToPath = to,
                StatusCode = 301,
                IsActive = true,
                Notes = "ریدایرکت خودکار تغییر نامک شهر",
                CreatedAt = DateTime.UtcNow
            });
        }
        else
        {
            existing.ToPath = to;
            existing.StatusCode = 301;
            existing.IsActive = true;
            existing.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();
        _logger.LogInformation("AdminCities.SlugRedirect from={From} to={To}", from, to);
    }

    // ==================== اعمال فیلدهای شهر ====================

    private static void ApplyCityMarketFields(City city, string? marketStatus, bool? acceptsRequests,
        bool? acceptsAds, bool? acceptsRecruitment, bool? dispatched, bool? adOnly, bool? showInPublicList)
    {
        if (!string.IsNullOrWhiteSpace(marketStatus) &&
            Enum.TryParse<CityMarketStatus>(marketStatus, true, out var ms))
            city.MarketStatus = ms;
        if (acceptsRequests.HasValue) city.AcceptsServiceRequests = acceptsRequests.Value;
        if (acceptsAds.HasValue) city.AcceptsAdListings = acceptsAds.Value;
        if (acceptsRecruitment.HasValue) city.AcceptsNurseRecruitment = acceptsRecruitment.Value;
        if (dispatched.HasValue) city.ProvidesDispatchedServices = dispatched.Value;
        if (adOnly.HasValue) city.AdOnlyMarket = adOnly.Value;
        if (showInPublicList.HasValue) city.ShowInPublicList = showInPublicList.Value;
    }

    private static void ApplyCityPublishFields(City city, string? publishStatus, bool? isNoIndex, bool? isNoFollow)
    {
        if (!string.IsNullOrWhiteSpace(publishStatus) &&
            Enum.TryParse<CityPublishStatus>(publishStatus, true, out var ps))
        {
            city.PublishStatus = ps;
            if (ps is CityPublishStatus.Published or CityPublishStatus.PublishedNoIndex && city.PublishedAt == null)
                city.PublishedAt = DateTime.UtcNow;
        }

        if (isNoIndex.HasValue) city.IsNoIndex = isNoIndex.Value;
        if (isNoFollow.HasValue) city.IsNoFollow = isNoFollow.Value;
    }

    private static void ApplyCityHeroFields(City city, string? heroTitle, string? heroSubtitle, string? heroDescription,
        string? primaryText, string? primaryUrl, string? secondaryText, string? secondaryUrl,
        bool? showPrimary, bool? showSecondary, bool? showStats, bool? showServices, bool? showAds)
    {
        if (heroTitle != null) city.HeroTitle = Clean(heroTitle);
        if (heroSubtitle != null) city.HeroSubtitle = Clean(heroSubtitle);
        if (heroDescription != null) city.HeroDescription = string.IsNullOrWhiteSpace(heroDescription) ? null : heroDescription;
        if (primaryText != null) city.HeroPrimaryButtonText = Clean(primaryText);
        if (primaryUrl != null) city.HeroPrimaryButtonUrl = Clean(primaryUrl);
        if (secondaryText != null) city.HeroSecondaryButtonText = Clean(secondaryText);
        if (secondaryUrl != null) city.HeroSecondaryButtonUrl = Clean(secondaryUrl);
        if (showPrimary.HasValue) city.ShowHeroPrimaryButton = showPrimary.Value;
        if (showSecondary.HasValue) city.ShowHeroSecondaryButton = showSecondary.Value;
        if (showStats.HasValue) city.ShowHeroStats = showStats.Value;
        if (showServices.HasValue) city.ShowCityServices = showServices.Value;
        if (showAds.HasValue) city.ShowCityAds = showAds.Value;
    }

    private static void ApplyCityJsonFields(City city, string? cta, string? pageSections, string? sectionSettings,
        string? trust, string? growth)
    {
        if (cta != null) city.CtaButtonsJson = NormalizeCityJson(cta);
        if (pageSections != null) city.PageSectionsJson = NormalizeCityJson(pageSections);
        if (sectionSettings != null) city.SectionSettingsJson = NormalizeCityJson(sectionSettings);
        if (trust != null) city.TrustSectionJson = NormalizeCityJson(trust);
        if (growth != null) city.GrowthSettingsJson = NormalizeCityJson(growth);
    }

    private static void ApplyCityOgFields(City city, string? ogTitle, string? ogDescription, string? twitterImage, string? twitterCard)
    {
        if (ogTitle != null) city.OgTitle = Clean(ogTitle);
        if (ogDescription != null) city.OgDescription = Clean(ogDescription);
        if (twitterImage != null) city.TwitterImageUrl = Clean(twitterImage);
        if (twitterCard != null) city.TwitterCardType = Clean(twitterCard);
    }

    /// <summary>اعتبارسنجی و فشرده‌سازی یک رشته JSON (شیء یا آرایه)؛ در صورت نامعتبر بودن null برمی‌گرداند.</summary>
    private static string? NormalizeCityJson(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        try
        {
            using var doc = JsonDocument.Parse(raw);
            if (doc.RootElement.ValueKind != JsonValueKind.Object && doc.RootElement.ValueKind != JsonValueKind.Array)
                return null;
            return JsonSerializer.Serialize(doc.RootElement, CityJsonOptions);
        }
        catch
        {
            return null;
        }
    }

    public record CityReadinessResult(int Score, string Level, List<object> Checklist);

    private static readonly JsonSerializerOptions CityJsonOptions = new(JsonSerializerDefaults.Web)
    {
        // هم‌خوانی با داده‌های seed‌شده (DbInitializer.CreateContentJsonOptions) و خوانا ماندن JSON فارسی
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    /// <summary>تبدیل رشته‌ی JSON ذخیره‌شده به فهرست رشته‌ها؛ در صورت خرابی، فهرست خالی برمی‌گرداند.</summary>
    private static List<string> CityJsonList(string? json)
    {
        var list = new List<string>();
        if (string.IsNullOrWhiteSpace(json)) return list;
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Array) return list;
            foreach (var el in doc.RootElement.EnumerateArray())
            {
                if (el.ValueKind == JsonValueKind.String)
                {
                    var s = el.GetString();
                    if (!string.IsNullOrWhiteSpace(s)) list.Add(s!);
                }
            }
        }
        catch { /* داده‌ی نامعتبر نادیده گرفته می‌شود */ }
        return list;
    }

    private static string? SerializeCityJsonList(List<string>? values)
    {
        if (values == null) return null;
        var cleaned = values.Where(v => !string.IsNullOrWhiteSpace(v)).Select(v => v.Trim()).ToList();
        return cleaned.Count == 0 ? null : JsonSerializer.Serialize(cleaned, CityJsonOptions);
    }

    /// <summary>خواندن سوالات متداول شهر از JSON؛ هم کلیدهای question/answer و هم q/a پشتیبانی می‌شوند.</summary>
    private static List<object> CityJsonFaqs(string? json)
    {
        var result = new List<object>();
        if (string.IsNullOrWhiteSpace(json)) return result;
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Array) return result;
            var idx = 0;
            foreach (var el in doc.RootElement.EnumerateArray())
            {
                idx++;
                string? question = null, answer = null;
                var order = idx;
                if (el.ValueKind == JsonValueKind.Object)
                {
                    question = ReadCityJsonString(el, "question") ?? ReadCityJsonString(el, "q");
                    answer = ReadCityJsonString(el, "answer") ?? ReadCityJsonString(el, "a");
                    if (el.TryGetProperty("displayOrder", out var dp) && dp.ValueKind == JsonValueKind.Number)
                        order = dp.GetInt32();
                }
                else if (el.ValueKind == JsonValueKind.String)
                {
                    question = el.GetString();
                }
                result.Add(new { Question = question, Answer = answer, DisplayOrder = order });
            }
        }
        catch { /* داده‌ی نامعتبر نادیده گرفته می‌شود */ }
        return result;
    }

    private static string? ReadCityJsonString(JsonElement obj, string key) =>
        obj.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static string? SerializeCityFaqs(List<CityFaqDto>? faqs)
    {
        if (faqs == null) return null;
        var cleaned = faqs
            .Where(f => !string.IsNullOrWhiteSpace(f.Question))
            .Select((f, i) => new
            {
                question = f.Question.Trim(),
                answer = string.IsNullOrWhiteSpace(f.Answer) ? null : f.Answer!.Trim(),
                displayOrder = f.DisplayOrder != 0 ? f.DisplayOrder : i + 1
            })
            .ToList();
        return cleaned.Count == 0 ? null : JsonSerializer.Serialize(cleaned, CityJsonOptions);
    }

    public record CityServiceInputDto(
        int ServiceDefinitionId,
        bool IsActive = true,
        decimal? StartingPrice = null,
        string? PricingNotes = null,
        int EstimatedResponseMinutes = 60,
        bool Has24HourService = false,
        string? CityTitle = null,
        string? CityDescription = null,
        string? ImageUrl = null,
        string? IconName = null,
        string? ServiceType = null,
        decimal? MinPrice = null,
        decimal? MaxPrice = null,
        string? PriceUnit = null,
        DateTime? PriceUpdatedAt = null,
        string? PriceSource = null,
        bool? ShowPricePublicly = null,
        List<string>? CoveredAreas = null,
        int? DisplayOrder = null,
        bool? IsFeatured = null,
        string? RequestUrl = null,
        string? LandingUrl = null);

    public record CityAreaInputDto(
        int Id = 0,
        string Name = "",
        string? Neighborhood = null,
        string? Slug = null,
        string? Description = null,
        bool? IsCovered = null,
        bool? SupportsDispatch = null,
        List<string>? Services = null,
        int? DisplayOrder = null,
        bool? IsActive = null);

    public record CityBulkActionDto(List<int> Ids, string? Action = null);

    public record CityFaqDto(string Question, string? Answer = null, int DisplayOrder = 0);

    /// <summary>ورودی محاسبهٔ امتیاز آمادگی انتشار/ایندکس شهر.</summary>
    public record CityReadinessInput(
        string? MetaTitle, string? HeroTitle, string? MetaDescription, string? ShortDescription,
        string? AboutRegion, string? CoverImageUrl, string? PhoneNumber, string? CanonicalUrl,
        string? LocalFaqs, string? CoveredAreas, int AreasCount, int ActiveServices, int ActiveAds,
        bool AcceptsAds, bool AcceptsRequests, CityMarketStatus MarketStatus, CityPublishStatus PublishStatus);

    public record CreateCityDto(
        string Name, string Slug,
        string? EnglishSlug = null, string? Province = null,
        string? ShortDescription = null, string? AboutRegion = null,
        List<string>? CoveredAreas = null, List<CityFaqDto>? LocalFAQs = null,
        string? PhoneNumber = null, string? CoverImageUrl = null, string? OgImageUrl = null,
        string? MetaTitle = null, string? MetaDescription = null,
        string? PrimaryKeyword = null, List<string>? SecondaryKeywords = null, string? CanonicalUrl = null,
        double? Latitude = null, double? Longitude = null,
        bool IsActive = true, int DisplayOrder = 0, int? Population = null,
        List<CityServiceInputDto>? Services = null,
        // وضعیت بازار
        string? MarketStatus = null, bool? AcceptsServiceRequests = null, bool? AcceptsAdListings = null,
        bool? AcceptsNurseRecruitment = null, bool? ProvidesDispatchedServices = null,
        bool? AdOnlyMarket = null, bool? ShowInPublicList = null,
        // انتشار و ایندکس
        string? PublishStatus = null, bool? IsNoIndex = null, bool? IsNoFollow = null,
        // Hero
        string? HeroTitle = null, string? HeroSubtitle = null, string? HeroDescription = null,
        string? HeroPrimaryButtonText = null, string? HeroPrimaryButtonUrl = null,
        string? HeroSecondaryButtonText = null, string? HeroSecondaryButtonUrl = null,
        bool? ShowHeroPrimaryButton = null, bool? ShowHeroSecondaryButton = null, bool? ShowHeroStats = null,
        bool? ShowCityServices = null, bool? ShowCityAds = null,
        // JSON بخش‌ها
        string? CtaButtonsJson = null, string? PageSectionsJson = null, string? SectionSettingsJson = null,
        string? TrustSectionJson = null, string? GrowthSettingsJson = null,
        // OG/Twitter
        string? OgTitle = null, string? OgDescription = null, string? TwitterImageUrl = null, string? TwitterCardType = null,
        // مناطق
        List<CityAreaInputDto>? Areas = null);

    public record UpdateCityDto(
        string? Name = null, string? Slug = null,
        string? EnglishSlug = null, string? Province = null,
        string? ShortDescription = null, string? AboutRegion = null,
        List<string>? CoveredAreas = null, List<CityFaqDto>? LocalFAQs = null,
        string? PhoneNumber = null, string? CoverImageUrl = null, string? OgImageUrl = null,
        string? MetaTitle = null, string? MetaDescription = null,
        string? PrimaryKeyword = null, List<string>? SecondaryKeywords = null, string? CanonicalUrl = null,
        double? Latitude = null, double? Longitude = null,
        bool? IsActive = null, int? DisplayOrder = null, int? Population = null,
        List<CityServiceInputDto>? Services = null,
        // وضعیت بازار
        string? MarketStatus = null, bool? AcceptsServiceRequests = null, bool? AcceptsAdListings = null,
        bool? AcceptsNurseRecruitment = null, bool? ProvidesDispatchedServices = null,
        bool? AdOnlyMarket = null, bool? ShowInPublicList = null,
        // انتشار و ایندکس
        string? PublishStatus = null, bool? IsNoIndex = null, bool? IsNoFollow = null,
        // Hero
        string? HeroTitle = null, string? HeroSubtitle = null, string? HeroDescription = null,
        string? HeroPrimaryButtonText = null, string? HeroPrimaryButtonUrl = null,
        string? HeroSecondaryButtonText = null, string? HeroSecondaryButtonUrl = null,
        bool? ShowHeroPrimaryButton = null, bool? ShowHeroSecondaryButton = null, bool? ShowHeroStats = null,
        bool? ShowCityServices = null, bool? ShowCityAds = null,
        // JSON بخش‌ها
        string? CtaButtonsJson = null, string? PageSectionsJson = null, string? SectionSettingsJson = null,
        string? TrustSectionJson = null, string? GrowthSettingsJson = null,
        // OG/Twitter
        string? OgTitle = null, string? OgDescription = null, string? TwitterImageUrl = null, string? TwitterCardType = null,
        // مناطق
        List<CityAreaInputDto>? Areas = null);

    /// <summary>محاسبهٔ امتیاز آمادگی انتشار/ایندکس شهر (۰ تا ۱۰۰). امتیاز به‌تنهایی باعث انتشار خودکار نمی‌شود.</summary>
    private static CityReadinessResult ComputeCityReadiness(CityReadinessInput input)
    {
        var checks = new List<(string Key, string Label, bool Passed)>
        {
            ("title", "عنوان مناسب سئو", !string.IsNullOrWhiteSpace(input.MetaTitle) && input.MetaTitle!.Length >= 15),
            ("metaDescription", "توضیحات متا", !string.IsNullOrWhiteSpace(input.MetaDescription) && input.MetaDescription!.Length >= 50),
            ("content", "محتوای اختصاصی", (!string.IsNullOrWhiteSpace(input.AboutRegion) && input.AboutRegion!.Length >= 150)
                || (!string.IsNullOrWhiteSpace(input.ShortDescription) && input.ShortDescription!.Length >= 150)),
            ("local", "اطلاعات محلی/مناطق", input.AreasCount > 0 || CityJsonList(input.CoveredAreas).Count > 0),
            ("image", "تصویر اصلی", !string.IsNullOrWhiteSpace(input.CoverImageUrl)),
            ("services", "خدمات واقعی فعال", input.ActiveServices > 0),
            ("ads", "آگهی یا امکان ثبت آگهی", input.ActiveAds > 0 || input.AcceptsAds),
            ("requests", "امکان ثبت درخواست", input.AcceptsRequests),
            ("contact", "اطلاعات تماس معتبر", !string.IsNullOrWhiteSpace(input.PhoneNumber)),
            ("internalLink", "لینک داخلی/Canonical", !string.IsNullOrWhiteSpace(input.CanonicalUrl)),
            ("faq", "سوالات متداول", CityJsonFaqs(input.LocalFaqs).Count > 0),
            ("market", "وضعیت بازار مشخص", true),
        };

        var passed = checks.Count(c => c.Passed);
        var score = (int)Math.Round(passed * 100.0 / checks.Count);

        var level = score switch
        {
            >= 85 => "Excellent",
            >= 60 => "Good",
            >= 35 => "Fair",
            _ => "Weak"
        };

        var checklist = checks.Select(c => (object)new { c.Key, c.Label, c.Passed }).ToList();
        return new CityReadinessResult(score, level, checklist);
    }

    #endregion

    #region ServiceLanding

    [HttpGet("services")]
    public async Task<ActionResult<List<object>>> GetServiceLandings()
    {
        var items = await _db.ServiceSeoProfiles
            .AsNoTracking()
            .OrderBy(sp => sp.DisplayOrder).ThenBy(sp => sp.Id)
            .Select(sp => new
            {
                sp.Id,
                sp.Slug,
                sp.MetaTitle,
                sp.MetaDescription,
                sp.PrimaryKeyword,
                sp.HeroImageUrl,
                sp.OgImageUrl,
                sp.StartingPrice,
                sp.PriceRangeText,
                sp.IsFeatured,
                sp.ShowInHomePage,
                sp.DisplayOrder,
                sp.ViewCount,
                sp.CreatedAt,
                sp.UpdatedAt,
                Service = new
                {
                    sp.ServiceDefinition.Id,
                    sp.ServiceDefinition.Code,
                    sp.ServiceDefinition.Title,
                    sp.ServiceDefinition.Description,
                    Category = (int)sp.ServiceDefinition.Category,
                    sp.ServiceDefinition.IsActive
                },
                BenefitsCount = sp.Benefits.Count,
                TargetPatientsCount = sp.TargetPatients.Count,
                CoverageAreasCount = sp.CoverageAreas.Count,
                TestimonialsCount = sp.Testimonials.Count,
                ApprovedTestimonialsCount = sp.Testimonials.Count(t => t.IsApproved),
                TestimonialsRatingSum = sp.Testimonials.Sum(t => (int?)t.Rating) ?? 0
            })
            .ToListAsync();
        return Ok(items);
    }

    [HttpGet("services/available-definitions")]
    public async Task<ActionResult<List<object>>> GetAvailableServiceDefinitions([FromQuery] int? landingId = null)
    {
        var usedIds = await _db.ServiceSeoProfiles
            .AsNoTracking()
            .Where(sp => landingId == null || sp.Id != landingId.Value)
            .Select(sp => sp.ServiceDefinitionId)
            .ToListAsync();

        var items = await _db.ServiceDefinitions
            .AsNoTracking()
            .Where(sd => !usedIds.Contains(sd.Id))
            .OrderBy(sd => sd.Title)
            .Select(sd => new
            {
                sd.Id,
                sd.Code,
                sd.Title,
                sd.Description,
                Category = (int)sd.Category,
                sd.IsActive
            })
            .ToListAsync();
        return Ok(items);
    }

    [HttpGet("services/{id:int}")]
    public async Task<ActionResult<object>> GetServiceLanding(int id)
    {
        var sp = await _db.ServiceSeoProfiles
            .AsNoTracking()
            .Include(x => x.ServiceDefinition)
            .Include(x => x.Benefits)
            .Include(x => x.TargetPatients)
            .Include(x => x.CoverageAreas).ThenInclude(ca => ca.City)
            .Include(x => x.Testimonials)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (sp == null) return NotFound(new { message = "لندینگ یافت نشد" });

        return Ok(new
        {
            sp.Id,
            sp.ServiceDefinitionId,
            sp.Slug,
            sp.LongDescription,
            sp.HeroImageUrl,
            sp.OgImageUrl,
            sp.TwitterImageUrl,
            sp.MetaTitle,
            sp.MetaDescription,
            sp.PrimaryKeyword,
            sp.SecondaryKeywordsJson,
            sp.CanonicalUrl,
            sp.VideoPresentationUrl,
            sp.PrimaryCtaText,
            sp.PrimaryCtaLink,
            sp.StartingPrice,
            sp.PriceRangeText,
            sp.ShowInHomePage,
            sp.IsFeatured,
            sp.DisplayOrder,
            sp.ViewCount,
            sp.CreatedAt,
            sp.UpdatedAt,
            Service = new
            {
                sp.ServiceDefinition.Id,
                sp.ServiceDefinition.Code,
                sp.ServiceDefinition.Title,
                sp.ServiceDefinition.Description,
                Category = (int)sp.ServiceDefinition.Category
            },
            Benefits = sp.Benefits.OrderBy(b => b.DisplayOrder).ThenBy(b => b.Id)
                .Select(b => new { b.Id, b.Title, b.Description, b.IconName, b.ColorClass, b.DisplayOrder }).ToList(),
            TargetPatients = sp.TargetPatients.OrderBy(t => t.DisplayOrder).ThenBy(t => t.Id)
                .Select(t => new { t.Id, t.Title, t.Description, t.RelatedDiseaseId, t.DisplayOrder }).ToList(),
            CoverageAreas = sp.CoverageAreas.OrderBy(c => c.DisplayOrder).ThenBy(c => c.Id)
                .Select(c => new
                {
                    c.Id,
                    c.CityId,
                    CityName = c.City != null ? c.City.Name : null,
                    c.AreaName,
                    c.District,
                    c.Notes,
                    c.Has24HourService,
                    c.AdditionalCost,
                    c.DisplayOrder
                }).ToList(),
            Testimonials = sp.Testimonials.OrderByDescending(t => t.CreatedAt)
                .Select(t => new
                {
                    t.Id,
                    t.ClientFullName,
                    t.ClientRole,
                    t.ProfileImageUrl,
                    t.Rating,
                    t.Content,
                    t.Highlight,
                    t.TestimonialDate,
                    t.DisplayOrder,
                    t.IsApproved,
                    t.IsFeatured
                }).ToList()
        });
    }

    [HttpPost("services")]
    public async Task<IActionResult> CreateServiceLanding([FromBody] CreateServiceLandingDto dto)
    {
        var validationError = ValidateServiceLandingCreate(dto);
        if (validationError != null) return BadRequest(new { message = validationError });

        var slug = NormalizeSlug(dto.Slug);
        if (string.IsNullOrEmpty(slug))
            return BadRequest(new { message = "نامک (Slug) لندینگ الزامی است" });

        if (!await _db.ServiceDefinitions.AnyAsync(sd => sd.Id == dto.ServiceDefinitionId))
            return BadRequest(new { message = "سرویس انتخاب‌شده یافت نشد" });

        if (await _db.ServiceSeoProfiles.AnyAsync(sp => sp.Slug == slug))
            return Conflict(new { message = "این نامک قبلاً برای لندینگ دیگری ثبت شده است" });

        if (await _db.ServiceSeoProfiles.AnyAsync(sp => sp.ServiceDefinitionId == dto.ServiceDefinitionId))
            return Conflict(new { message = "برای این سرویس قبلاً یک لندینگ ساخته شده است" });

        var profile = new ServiceSeoProfile
        {
            ServiceDefinitionId = dto.ServiceDefinitionId,
            Slug = slug,
            LongDescription = Clean(dto.LongDescription),
            HeroImageUrl = Clean(dto.HeroImageUrl),
            OgImageUrl = Clean(dto.OgImageUrl),
            TwitterImageUrl = Clean(dto.TwitterImageUrl),
            MetaTitle = Clean(dto.MetaTitle),
            MetaDescription = Clean(dto.MetaDescription),
            PrimaryKeyword = Clean(dto.PrimaryKeyword),
            SecondaryKeywordsJson = Clean(dto.SecondaryKeywordsJson),
            CanonicalUrl = Clean(dto.CanonicalUrl),
            VideoPresentationUrl = Clean(dto.VideoPresentationUrl),
            PrimaryCtaText = Clean(dto.PrimaryCtaText),
            PrimaryCtaLink = Clean(dto.PrimaryCtaLink),
            StartingPrice = dto.StartingPrice,
            PriceRangeText = Clean(dto.PriceRangeText),
            ShowInHomePage = dto.ShowInHomePage,
            IsFeatured = dto.IsFeatured,
            DisplayOrder = dto.DisplayOrder,
            ViewCount = 0,
            CreatedAt = DateTime.UtcNow
        };

        ApplyBenefits(profile, dto.Benefits);
        ApplyTargetPatients(profile, dto.TargetPatients);
        ApplyCoverageAreas(profile, dto.CoverageAreas);
        ApplyTestimonials(profile, dto.Testimonials);

        _db.ServiceSeoProfiles.Add(profile);
        await _db.SaveChangesAsync();
        return Ok(new { message = "لندینگ خدمت با موفقیت ایجاد شد", id = profile.Id, slug = profile.Slug });
    }

    [HttpPut("services/{id:int}")]
    public async Task<IActionResult> UpdateServiceLanding(int id, [FromBody] UpdateServiceLandingDto dto)
    {
        var profile = await _db.ServiceSeoProfiles
            .Include(x => x.Benefits)
            .Include(x => x.TargetPatients)
            .Include(x => x.CoverageAreas)
            .Include(x => x.Testimonials)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (profile == null) return NotFound(new { message = "لندینگ یافت نشد" });

        var validationError = ValidateServiceLandingUpdate(dto);
        if (validationError != null) return BadRequest(new { message = validationError });

        if (dto.ServiceDefinitionId.HasValue && dto.ServiceDefinitionId.Value != profile.ServiceDefinitionId)
        {
            var newServiceId = dto.ServiceDefinitionId.Value;
            if (!await _db.ServiceDefinitions.AnyAsync(sd => sd.Id == newServiceId))
                return BadRequest(new { message = "سرویس انتخاب‌شده یافت نشد" });
            if (await _db.ServiceSeoProfiles.AnyAsync(sp => sp.ServiceDefinitionId == newServiceId && sp.Id != id))
                return Conflict(new { message = "برای این سرویس قبلاً یک لندینگ ساخته شده است" });
            profile.ServiceDefinitionId = newServiceId;
        }

        if (!string.IsNullOrWhiteSpace(dto.Slug))
        {
            var slug = NormalizeSlug(dto.Slug);
            if (string.IsNullOrEmpty(slug))
                return BadRequest(new { message = "نامک (Slug) لندینگ نامعتبر است" });
            if (slug != profile.Slug)
            {
                if (await _db.ServiceSeoProfiles.AnyAsync(sp => sp.Slug == slug && sp.Id != id))
                    return Conflict(new { message = "این نامک قبلاً برای لندینگ دیگری ثبت شده است" });
                profile.Slug = slug;
            }
        }

        if (dto.LongDescription != null) profile.LongDescription = Clean(dto.LongDescription);
        if (dto.MetaTitle != null) profile.MetaTitle = Clean(dto.MetaTitle);
        if (dto.MetaDescription != null) profile.MetaDescription = Clean(dto.MetaDescription);
        if (dto.PrimaryKeyword != null) profile.PrimaryKeyword = Clean(dto.PrimaryKeyword);
        if (dto.SecondaryKeywordsJson != null) profile.SecondaryKeywordsJson = Clean(dto.SecondaryKeywordsJson);
        if (dto.CanonicalUrl != null) profile.CanonicalUrl = Clean(dto.CanonicalUrl);
        if (dto.VideoPresentationUrl != null) profile.VideoPresentationUrl = Clean(dto.VideoPresentationUrl);
        if (dto.PrimaryCtaText != null) profile.PrimaryCtaText = Clean(dto.PrimaryCtaText);
        if (dto.PrimaryCtaLink != null) profile.PrimaryCtaLink = Clean(dto.PrimaryCtaLink);
        if (dto.PriceRangeText != null) profile.PriceRangeText = Clean(dto.PriceRangeText);
        if (dto.StartingPrice.HasValue) profile.StartingPrice = dto.StartingPrice;
        if (dto.ShowInHomePage.HasValue) profile.ShowInHomePage = dto.ShowInHomePage.Value;
        if (dto.IsFeatured.HasValue) profile.IsFeatured = dto.IsFeatured.Value;
        if (dto.DisplayOrder.HasValue) profile.DisplayOrder = dto.DisplayOrder.Value;

        SyncImage(profile.HeroImageUrl, dto.HeroImageUrl, url => profile.HeroImageUrl = url);
        SyncImage(profile.OgImageUrl, dto.OgImageUrl, url => profile.OgImageUrl = url);
        SyncImage(profile.TwitterImageUrl, dto.TwitterImageUrl, url => profile.TwitterImageUrl = url);

        if (dto.Benefits != null)
        {
            profile.Benefits.Clear();
            ApplyBenefits(profile, dto.Benefits);
        }
        if (dto.TargetPatients != null)
        {
            profile.TargetPatients.Clear();
            ApplyTargetPatients(profile, dto.TargetPatients);
        }
        if (dto.CoverageAreas != null)
        {
            profile.CoverageAreas.Clear();
            ApplyCoverageAreas(profile, dto.CoverageAreas);
        }
        if (dto.Testimonials != null)
        {
            profile.Testimonials.Clear();
            ApplyTestimonials(profile, dto.Testimonials);
        }

        profile.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(new { message = "لندینگ خدمت با موفقیت به‌روزرسانی شد", id = profile.Id, slug = profile.Slug });
    }

    [HttpDelete("services/{id:int}")]
    public async Task<IActionResult> DeleteServiceLanding(int id)
    {
        var profile = await _db.ServiceSeoProfiles.FirstOrDefaultAsync(x => x.Id == id);
        if (profile == null) return NotFound(new { message = "لندینگ یافت نشد" });

        var relatedFaqs = await _db.FAQs
            .Where(f => f.EntityType == FAQEntityType.Service && f.EntityId == id)
            .ToListAsync();
        if (relatedFaqs.Count > 0) _db.FAQs.RemoveRange(relatedFaqs);

        _db.ServiceSeoProfiles.Remove(profile);
        await _db.SaveChangesAsync();
        return Ok(new { message = "لندینگ خدمت با موفقیت حذف شد", id });
    }

    public record ServiceLandingBenefitDto(string Title, string? Description = null,
        string? IconName = null, string? ColorClass = null, int DisplayOrder = 0);

    public record ServiceLandingTargetPatientDto(string Title, string? Description = null,
        int? RelatedDiseaseId = null, int DisplayOrder = 0);

    public record ServiceLandingCoverageAreaDto(string AreaName, int? CityId = null,
        string? District = null, string? Notes = null, bool Has24HourService = false,
        decimal? AdditionalCost = null, int DisplayOrder = 0);

    public record ServiceLandingTestimonialDto(string ClientFullName, string Content,
        string? ClientRole = null, string? ProfileImageUrl = null, int Rating = 5,
        string? Highlight = null, DateTime? TestimonialDate = null, int DisplayOrder = 0,
        bool IsApproved = true, bool IsFeatured = false);

    public record CreateServiceLandingDto(
        int ServiceDefinitionId,
        string Slug,
        string? LongDescription = null,
        string? HeroImageUrl = null,
        string? OgImageUrl = null,
        string? TwitterImageUrl = null,
        string? MetaTitle = null,
        string? MetaDescription = null,
        string? PrimaryKeyword = null,
        string? SecondaryKeywordsJson = null,
        string? CanonicalUrl = null,
        string? VideoPresentationUrl = null,
        string? PrimaryCtaText = null,
        string? PrimaryCtaLink = null,
        decimal? StartingPrice = null,
        string? PriceRangeText = null,
        bool ShowInHomePage = false,
        bool IsFeatured = false,
        int DisplayOrder = 0,
        List<ServiceLandingBenefitDto>? Benefits = null,
        List<ServiceLandingTargetPatientDto>? TargetPatients = null,
        List<ServiceLandingCoverageAreaDto>? CoverageAreas = null,
        List<ServiceLandingTestimonialDto>? Testimonials = null);

    public record UpdateServiceLandingDto(
        int? ServiceDefinitionId = null,
        string? Slug = null,
        string? LongDescription = null,
        string? HeroImageUrl = null,
        string? OgImageUrl = null,
        string? TwitterImageUrl = null,
        string? MetaTitle = null,
        string? MetaDescription = null,
        string? PrimaryKeyword = null,
        string? SecondaryKeywordsJson = null,
        string? CanonicalUrl = null,
        string? VideoPresentationUrl = null,
        string? PrimaryCtaText = null,
        string? PrimaryCtaLink = null,
        decimal? StartingPrice = null,
        string? PriceRangeText = null,
        bool? ShowInHomePage = null,
        bool? IsFeatured = null,
        int? DisplayOrder = null,
        List<ServiceLandingBenefitDto>? Benefits = null,
        List<ServiceLandingTargetPatientDto>? TargetPatients = null,
        List<ServiceLandingCoverageAreaDto>? CoverageAreas = null,
        List<ServiceLandingTestimonialDto>? Testimonials = null);

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string NormalizeSlug(string? raw)
    {
        var s = (raw ?? string.Empty).Trim().ToLowerInvariant();
        s = Regex.Replace(s, @"[\s\u200c]+", "-");
        s = Regex.Replace(s, @"[^\p{L}\p{Nd}\-]", string.Empty);
        s = Regex.Replace(s, "-{2,}", "-").Trim('-');
        return s;
    }

    private static string? CheckMaxLengths(params (string Label, string? Value, int Max)[] fields)
    {
        foreach (var (label, value, max) in fields)
        {
            if (!string.IsNullOrEmpty(value) && value.Length > max)
                return $"{label} نباید بیشتر از {max} کاراکتر باشد";
        }
        return null;
    }

    private static string? ValidateScalarLengths(
        string? slug, string? longDescription, string? heroImageUrl, string? ogImageUrl, string? twitterImageUrl,
        string? metaTitle, string? metaDescription, string? primaryKeyword, string? canonicalUrl,
        string? videoPresentationUrl, string? primaryCtaText, string? primaryCtaLink, string? priceRangeText,
        decimal? startingPrice)
    {
        var lengthError = CheckMaxLengths(
            ("نامک (Slug)", slug, 100),
            ("توضیحات بلند", longDescription, 500),
            ("تصویر اصلی", heroImageUrl, 1000),
            ("تصویر OG", ogImageUrl, 1000),
            ("تصویر توییتر", twitterImageUrl, 1000),
            ("عنوان متا", metaTitle, 100),
            ("توضیحات متا", metaDescription, 500),
            ("کلمه کلیدی اصلی", primaryKeyword, 200),
            ("آدرس کانونیکال", canonicalUrl, 500),
            ("ویدیوی معرفی", videoPresentationUrl, 1000),
            ("متن دکمه فراخوان", primaryCtaText, 200),
            ("لینک دکمه فراخوان", primaryCtaLink, 500),
            ("متن بازه قیمت", priceRangeText, 100));
        if (lengthError != null) return lengthError;

        if (startingPrice.HasValue && (startingPrice.Value < 0 || startingPrice.Value > 1_000_000_000))
            return "قیمت شروع باید بین ۰ تا ۱,۰۰۰,۰۰۰,۰۰۰ باشد";
        return null;
    }

    private static string? ValidateBenefits(List<ServiceLandingBenefitDto>? items)
    {
        if (items == null) return null;
        foreach (var b in items)
        {
            if (string.IsNullOrWhiteSpace(b.Title)) return "عنوان هر مزیت (Benefit) الزامی است";
            var err = CheckMaxLengths(
                ("عنوان مزیت", b.Title, 200),
                ("توضیح مزیت", b.Description, 1000),
                ("نام آیکن مزیت", b.IconName, 100),
                ("کلاس رنگ مزیت", b.ColorClass, 100));
            if (err != null) return err;
        }
        return null;
    }

    private static string? ValidateTargetPatients(List<ServiceLandingTargetPatientDto>? items)
    {
        if (items == null) return null;
        foreach (var t in items)
        {
            if (string.IsNullOrWhiteSpace(t.Title)) return "عنوان هر بیمار هدف الزامی است";
            var err = CheckMaxLengths(
                ("عنوان بیمار هدف", t.Title, 200),
                ("توضیح بیمار هدف", t.Description, 500));
            if (err != null) return err;
        }
        return null;
    }

    private static string? ValidateCoverageAreas(List<ServiceLandingCoverageAreaDto>? items)
    {
        if (items == null) return null;
        foreach (var c in items)
        {
            if (string.IsNullOrWhiteSpace(c.AreaName)) return "نام هر منطقه تحت پوشش الزامی است";
            var err = CheckMaxLengths(
                ("نام منطقه", c.AreaName, 200),
                ("ناحیه", c.District, 100),
                ("توضیحات منطقه", c.Notes, 500));
            if (err != null) return err;
            if (c.AdditionalCost.HasValue && c.AdditionalCost.Value < 0)
                return "هزینه اضافه منطقه نمی‌تواند منفی باشد";
        }
        return null;
    }

    private static string? ValidateTestimonials(List<ServiceLandingTestimonialDto>? items)
    {
        if (items == null) return null;
        foreach (var t in items)
        {
            if (string.IsNullOrWhiteSpace(t.ClientFullName)) return "نام مشتری در هر نظر الزامی است";
            if (string.IsNullOrWhiteSpace(t.Content)) return "متن هر نظر الزامی است";
            if (t.Rating < 1 || t.Rating > 5) return "امتیاز هر نظر باید بین ۱ تا ۵ باشد";
            var err = CheckMaxLengths(
                ("نام مشتری", t.ClientFullName, 200),
                ("سمت مشتری", t.ClientRole, 200),
                ("تصویر مشتری", t.ProfileImageUrl, 1000),
                ("متن نظر", t.Content, 2000),
                ("نکته برجسته نظر", t.Highlight, 200));
            if (err != null) return err;
        }
        return null;
    }

    private static string? ValidateServiceLandingCreate(CreateServiceLandingDto dto)
    {
        if (dto.ServiceDefinitionId <= 0) return "انتخاب سرویس الزامی است";
        if (string.IsNullOrWhiteSpace(dto.Slug)) return "نامک (Slug) لندینگ الزامی است";

        return ValidateScalarLengths(dto.Slug, dto.LongDescription, dto.HeroImageUrl, dto.OgImageUrl, dto.TwitterImageUrl,
            dto.MetaTitle, dto.MetaDescription, dto.PrimaryKeyword, dto.CanonicalUrl,
            dto.VideoPresentationUrl, dto.PrimaryCtaText, dto.PrimaryCtaLink, dto.PriceRangeText, dto.StartingPrice)
            ?? ValidateBenefits(dto.Benefits)
            ?? ValidateTargetPatients(dto.TargetPatients)
            ?? ValidateCoverageAreas(dto.CoverageAreas)
            ?? ValidateTestimonials(dto.Testimonials);
    }

    private static string? ValidateServiceLandingUpdate(UpdateServiceLandingDto dto)
    {
        return ValidateScalarLengths(dto.Slug, dto.LongDescription, dto.HeroImageUrl, dto.OgImageUrl, dto.TwitterImageUrl,
            dto.MetaTitle, dto.MetaDescription, dto.PrimaryKeyword, dto.CanonicalUrl,
            dto.VideoPresentationUrl, dto.PrimaryCtaText, dto.PrimaryCtaLink, dto.PriceRangeText, dto.StartingPrice)
            ?? ValidateBenefits(dto.Benefits)
            ?? ValidateTargetPatients(dto.TargetPatients)
            ?? ValidateCoverageAreas(dto.CoverageAreas)
            ?? ValidateTestimonials(dto.Testimonials);
    }

    private void ApplyBenefits(ServiceSeoProfile profile, List<ServiceLandingBenefitDto>? items)
    {
        if (items == null) return;
        var order = 0;
        foreach (var b in items)
        {
            if (string.IsNullOrWhiteSpace(b.Title)) continue;
            profile.Benefits.Add(new ServiceBenefit
            {
                Title = b.Title.Trim(),
                Description = Clean(b.Description),
                IconName = Clean(b.IconName),
                ColorClass = Clean(b.ColorClass),
                DisplayOrder = b.DisplayOrder > 0 ? b.DisplayOrder : order,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            });
            order++;
        }
    }

    private void ApplyTargetPatients(ServiceSeoProfile profile, List<ServiceLandingTargetPatientDto>? items)
    {
        if (items == null) return;
        var order = 0;
        foreach (var t in items)
        {
            if (string.IsNullOrWhiteSpace(t.Title)) continue;
            profile.TargetPatients.Add(new ServiceTargetPatient
            {
                Title = t.Title.Trim(),
                Description = Clean(t.Description),
                RelatedDiseaseId = t.RelatedDiseaseId > 0 ? t.RelatedDiseaseId : null,
                DisplayOrder = t.DisplayOrder > 0 ? t.DisplayOrder : order,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            });
            order++;
        }
    }

    private void ApplyCoverageAreas(ServiceSeoProfile profile, List<ServiceLandingCoverageAreaDto>? items)
    {
        if (items == null) return;
        var order = 0;
        foreach (var c in items)
        {
            if (string.IsNullOrWhiteSpace(c.AreaName)) continue;
            profile.CoverageAreas.Add(new ServiceCoverageArea
            {
                CityId = c.CityId > 0 ? c.CityId : null,
                AreaName = c.AreaName.Trim(),
                District = Clean(c.District),
                Notes = Clean(c.Notes),
                Has24HourService = c.Has24HourService,
                AdditionalCost = c.AdditionalCost,
                DisplayOrder = c.DisplayOrder > 0 ? c.DisplayOrder : order,
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            });
            order++;
        }
    }

    private void ApplyTestimonials(ServiceSeoProfile profile, List<ServiceLandingTestimonialDto>? items)
    {
        if (items == null) return;
        var order = 0;
        foreach (var t in items)
        {
            if (string.IsNullOrWhiteSpace(t.ClientFullName) || string.IsNullOrWhiteSpace(t.Content)) continue;
            profile.Testimonials.Add(new ServiceTestimonial
            {
                ClientFullName = t.ClientFullName.Trim(),
                ClientRole = Clean(t.ClientRole),
                ProfileImageUrl = Clean(t.ProfileImageUrl),
                Rating = t.Rating is >= 1 and <= 5 ? t.Rating : 5,
                Content = t.Content.Trim(),
                Highlight = Clean(t.Highlight),
                TestimonialDate = t.TestimonialDate,
                DisplayOrder = t.DisplayOrder > 0 ? t.DisplayOrder : order,
                IsApproved = t.IsApproved,
                IsFeatured = t.IsFeatured,
                CreatedAt = DateTime.UtcNow
            });
            order++;
        }
    }

    private void SyncImage(string? currentUrl, string? incomingUrl, Action<string?> assign)
    {
        if (incomingUrl == null) return;
        var newUrl = Clean(incomingUrl);
        if (newUrl == currentUrl) return;
        if (!string.IsNullOrWhiteSpace(currentUrl))
        {
            _ = Task.Run(() => ContentImageStorage.TryDeleteImage(_env, currentUrl));
        }
        assign(newUrl);
    }

    #endregion

    #region ServiceLandingOverride

    private static readonly JsonSerializerOptions OverrideJsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    private static string? SerializeOverrideList<T>(List<T>? items) =>
        items == null ? null : JsonSerializer.Serialize(items, OverrideJsonOptions);

    private static List<T>? DeserializeOverrideList<T>(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try { return JsonSerializer.Deserialize<List<T>>(json, OverrideJsonOptions); }
        catch { return null; }
    }

    private static int? OverrideListCount(string? json)
    {
        var list = DeserializeOverrideList<JsonElement>(json);
        return list?.Count;
    }

    /// <summary>لیست بازنویسی‌های محتوای مقالات لندینگ (بر اساس نامک، مستقل از مدیریت خدمات)</summary>
    [HttpGet("service-landings")]
    public async Task<ActionResult<List<object>>> GetServiceLandingOverrides()
    {
        var rows = await _db.ServiceLandingOverrides
            .AsNoTracking()
            .OrderBy(o => o.Slug)
            .ToListAsync();

        var items = rows.Select(o => new
        {
            o.Id,
            o.Slug,
            o.HeroImageUrl,
            o.OgImageUrl,
            o.MetaTitle,
            o.MetaDescription,
            o.PrimaryKeyword,
            o.StartingPrice,
            o.PriceRangeText,
            o.IsFeatured,
            o.ShowInHomePage,
            o.IsActive,
            o.DisplayOrder,
            o.CreatedAt,
            o.UpdatedAt,
            BenefitsCount = OverrideListCount(o.BenefitsJson),
            TargetPatientsCount = OverrideListCount(o.TargetPatientsJson),
            CoverageAreasCount = OverrideListCount(o.CoverageAreasJson),
            TestimonialsCount = OverrideListCount(o.TestimonialsJson),
            SeoSectionsCount = OverrideListCount(o.SeoSectionsJson),
            FaqsCount = OverrideListCount(o.FaqsJson)
        }).ToList();

        return Ok(items);
    }

    /// <summary>جزئیات کامل بازنویسی یک مقالهٔ لندینگ بر اساس نامک</summary>
    [HttpGet("service-landings/{slug}")]
    public async Task<ActionResult<object>> GetServiceLandingOverride(string slug)
    {
        var normalized = NormalizeSlug(slug);
        if (string.IsNullOrEmpty(normalized))
            return BadRequest(new { message = "نامک (Slug) نامعتبر است" });

        var o = await _db.ServiceLandingOverrides
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Slug == normalized);

        if (o == null) return NotFound(new { message = "برای این لندینگ هنوز تغییری ثبت نشده است" });

        return Ok(BuildServiceLandingOverrideDetail(o));
    }

    /// <summary>ثبت یا به‌روزرسانی بازنویسی محتوای مقالهٔ لندینگ (Upsert بر اساس نامک)</summary>
    [HttpPut("service-landings/{slug}")]
    public async Task<IActionResult> UpsertServiceLandingOverride(string slug, [FromBody] UpsertServiceLandingOverrideDto dto)
    {
        var normalized = NormalizeSlug(slug);
        if (string.IsNullOrEmpty(normalized))
            return BadRequest(new { message = "نامک (Slug) لندینگ نامعتبر است" });

        var validationError = ValidateServiceLandingOverride(dto);
        if (validationError != null) return BadRequest(new { message = validationError });

        var o = await _db.ServiceLandingOverrides.FirstOrDefaultAsync(x => x.Slug == normalized);
        if (o == null)
        {
            o = new ServiceLandingOverride { Slug = normalized, CreatedAt = DateTime.UtcNow };
            _db.ServiceLandingOverrides.Add(o);
        }

        if (dto.LongDescription != null) o.LongDescription = Clean(dto.LongDescription);
        if (dto.MetaTitle != null) o.MetaTitle = Clean(dto.MetaTitle);
        if (dto.MetaDescription != null) o.MetaDescription = Clean(dto.MetaDescription);
        if (dto.PrimaryKeyword != null) o.PrimaryKeyword = Clean(dto.PrimaryKeyword);
        if (dto.CanonicalUrl != null) o.CanonicalUrl = Clean(dto.CanonicalUrl);
        if (dto.VideoPresentationUrl != null) o.VideoPresentationUrl = Clean(dto.VideoPresentationUrl);
        if (dto.PrimaryCtaText != null) o.PrimaryCtaText = Clean(dto.PrimaryCtaText);
        if (dto.PrimaryCtaLink != null) o.PrimaryCtaLink = Clean(dto.PrimaryCtaLink);
        if (dto.PriceRangeText != null) o.PriceRangeText = Clean(dto.PriceRangeText);
        if (dto.SecondaryKeywords != null) o.SecondaryKeywordsJson = SerializeOverrideList(dto.SecondaryKeywords);
        if (dto.StartingPrice.HasValue) o.StartingPrice = dto.StartingPrice;
        if (dto.IsFeatured.HasValue) o.IsFeatured = dto.IsFeatured.Value;
        if (dto.ShowInHomePage.HasValue) o.ShowInHomePage = dto.ShowInHomePage.Value;
        if (dto.IsActive.HasValue) o.IsActive = dto.IsActive.Value;
        if (dto.DisplayOrder.HasValue) o.DisplayOrder = dto.DisplayOrder.Value;

        SyncImage(o.HeroImageUrl, dto.HeroImageUrl, url => o.HeroImageUrl = url);
        SyncImage(o.OgImageUrl, dto.OgImageUrl, url => o.OgImageUrl = url);
        SyncImage(o.TwitterImageUrl, dto.TwitterImageUrl, url => o.TwitterImageUrl = url);

        if (dto.Benefits != null) o.BenefitsJson = SerializeOverrideList(dto.Benefits);
        if (dto.TargetPatients != null) o.TargetPatientsJson = SerializeOverrideList(dto.TargetPatients);
        if (dto.CoverageAreas != null) o.CoverageAreasJson = SerializeOverrideList(dto.CoverageAreas);
        if (dto.Testimonials != null) o.TestimonialsJson = SerializeOverrideList(dto.Testimonials);
        if (dto.SeoSections != null) o.SeoSectionsJson = SerializeOverrideList(dto.SeoSections);
        if (dto.Faqs != null) o.FaqsJson = SerializeOverrideList(dto.Faqs);
        if (dto.RelatedServicesSlugs != null) o.RelatedServicesSlugsJson = SerializeOverrideList(dto.RelatedServicesSlugs);

        o.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(new { message = "محتوای لندینگ با موفقیت ذخیره شد", slug = o.Slug });
    }

    /// <summary>حذف بازنویسی و بازگشت لندینگ به محتوای پیش‌فرض</summary>
    [HttpDelete("service-landings/{slug}")]
    public async Task<IActionResult> ResetServiceLandingOverride(string slug)
    {
        var normalized = NormalizeSlug(slug);
        var o = await _db.ServiceLandingOverrides.FirstOrDefaultAsync(x => x.Slug == normalized);
        if (o == null) return NotFound(new { message = "بازنویسی یافت نشد" });

        foreach (var url in new[] { o.HeroImageUrl, o.OgImageUrl, o.TwitterImageUrl })
        {
            var target = url;
            if (!string.IsNullOrWhiteSpace(target))
                _ = Task.Run(() => ContentImageStorage.TryDeleteImage(_env, target));
        }

        _db.ServiceLandingOverrides.Remove(o);
        await _db.SaveChangesAsync();
        return Ok(new { message = "محتوای لندینگ به حالت پیش‌فرض بازگشت", slug = normalized });
    }

    private object BuildServiceLandingOverrideDetail(ServiceLandingOverride o) => new
    {
        o.Id,
        o.Slug,
        o.LongDescription,
        o.HeroImageUrl,
        o.OgImageUrl,
        o.TwitterImageUrl,
        o.MetaTitle,
        o.MetaDescription,
        o.PrimaryKeyword,
        SecondaryKeywords = DeserializeOverrideList<string>(o.SecondaryKeywordsJson),
        o.CanonicalUrl,
        o.VideoPresentationUrl,
        o.PrimaryCtaText,
        o.PrimaryCtaLink,
        o.StartingPrice,
        o.PriceRangeText,
        o.IsFeatured,
        o.ShowInHomePage,
        o.IsActive,
        o.DisplayOrder,
        o.CreatedAt,
        o.UpdatedAt,
        Benefits = DeserializeOverrideList<ServiceLandingBenefitDto>(o.BenefitsJson),
        TargetPatients = DeserializeOverrideList<ServiceLandingTargetPatientDto>(o.TargetPatientsJson),
        CoverageAreas = DeserializeOverrideList<ServiceLandingCoverageAreaDto>(o.CoverageAreasJson),
        Testimonials = DeserializeOverrideList<ServiceLandingTestimonialDto>(o.TestimonialsJson),
        SeoSections = DeserializeOverrideList<ServiceLandingSeoSectionDto>(o.SeoSectionsJson),
        Faqs = DeserializeOverrideList<ServiceLandingFaqDto>(o.FaqsJson),
        RelatedServicesSlugs = DeserializeOverrideList<string>(o.RelatedServicesSlugsJson)
    };

    private static string? ValidateServiceLandingOverride(UpsertServiceLandingOverrideDto dto)
    {
        var lengthError = CheckMaxLengths(
            ("توضیحات بلند", dto.LongDescription, 20000),
            ("تصویر اصلی", dto.HeroImageUrl, 1000),
            ("تصویر OG", dto.OgImageUrl, 1000),
            ("تصویر توییتر", dto.TwitterImageUrl, 1000),
            ("عنوان متا", dto.MetaTitle, 200),
            ("توضیحات متا", dto.MetaDescription, 1000),
            ("کلمه کلیدی اصلی", dto.PrimaryKeyword, 300),
            ("آدرس کانونیکال", dto.CanonicalUrl, 500),
            ("ویدیوی معرفی", dto.VideoPresentationUrl, 1000),
            ("متن دکمه فراخوان", dto.PrimaryCtaText, 200),
            ("لینک دکمه فراخوان", dto.PrimaryCtaLink, 500),
            ("متن بازه قیمت", dto.PriceRangeText, 300));
        if (lengthError != null) return lengthError;

        if (dto.StartingPrice.HasValue && (dto.StartingPrice.Value < 0 || dto.StartingPrice.Value > 1_000_000_000))
            return "قیمت شروع باید بین ۰ تا ۱,۰۰۰,۰۰۰,۰۰۰ باشد";

        return ValidateBenefits(dto.Benefits)
            ?? ValidateTargetPatients(dto.TargetPatients)
            ?? ValidateCoverageAreas(dto.CoverageAreas)
            ?? ValidateTestimonials(dto.Testimonials)
            ?? ValidateSeoSections(dto.SeoSections)
            ?? ValidateFaqItems(dto.Faqs);
    }

    private static string? ValidateSeoSections(List<ServiceLandingSeoSectionDto>? items)
    {
        if (items == null) return null;
        foreach (var s in items)
        {
            if (string.IsNullOrWhiteSpace(s.Heading)) return "عنوان هر بخش مقاله الزامی است";
            var err = CheckMaxLengths(
                ("عنوان بخش مقاله", s.Heading, 500),
                ("متن بخش مقاله", s.Content, 50000));
            if (err != null) return err;
        }
        return null;
    }

    private static string? ValidateFaqItems(List<ServiceLandingFaqDto>? items)
    {
        if (items == null) return null;
        foreach (var f in items)
        {
            if (string.IsNullOrWhiteSpace(f.Question)) return "متن پرسش هر سوال متداول الزامی است";
            if (string.IsNullOrWhiteSpace(f.Answer)) return "متن پاسخ هر سوال متداول الزامی است";
            var err = CheckMaxLengths(
                ("متن پرسش", f.Question, 1000),
                ("متن پاسخ", f.Answer, 5000));
            if (err != null) return err;
        }
        return null;
    }

    public record ServiceLandingSeoSectionDto(int Id = 0, string Heading = "", string? Content = null, int DisplayOrder = 0);

    public record ServiceLandingFaqDto(int Id = 0, string Question = "", string Answer = "", int DisplayOrder = 0);

    public record UpsertServiceLandingOverrideDto(
        string? LongDescription = null,
        string? HeroImageUrl = null,
        string? OgImageUrl = null,
        string? TwitterImageUrl = null,
        string? MetaTitle = null,
        string? MetaDescription = null,
        string? PrimaryKeyword = null,
        List<string>? SecondaryKeywords = null,
        string? CanonicalUrl = null,
        string? VideoPresentationUrl = null,
        string? PrimaryCtaText = null,
        string? PrimaryCtaLink = null,
        decimal? StartingPrice = null,
        string? PriceRangeText = null,
        bool? IsFeatured = null,
        bool? ShowInHomePage = null,
        bool? IsActive = null,
        int? DisplayOrder = null,
        List<ServiceLandingBenefitDto>? Benefits = null,
        List<ServiceLandingTargetPatientDto>? TargetPatients = null,
        List<ServiceLandingCoverageAreaDto>? CoverageAreas = null,
        List<ServiceLandingTestimonialDto>? Testimonials = null,
        List<ServiceLandingSeoSectionDto>? SeoSections = null,
        List<ServiceLandingFaqDto>? Faqs = null,
        List<string>? RelatedServicesSlugs = null);

    #endregion
}
