using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.API.Services;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Content;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Controllers;

/// <summary>
/// مدیریت منوهای سایت (منوی اصلی، موبایل، فوتر و ...) از پنل ادمین.
/// دسترسی در سطح کنترلر با نقش‌های مدیریتی محدود شده است (نه صرفاً مخفی‌کردن دکمه در فرانت‌اند).
/// </summary>
[Authorize(Roles = Roles.SuperAdmin + "," + Roles.Admin + "," + Roles.Manager)]
[ApiController]
[Route("api/admin/menus")]
public class AdminMenuController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly ILogger<AdminMenuController> _logger;

    public AdminMenuController(ApplicationDbContext db, ILogger<AdminMenuController> logger)
    {
        _db = db;
        _logger = logger;
    }

    #region Menus

    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> ListMenus()
    {
        // ابتدا موجودیت‌ها را از دیتابیس می‌خوانیم و سپس در حافظه نگاشت می‌کنیم؛
        // تا از عدم ترجمه‌پذیری enum.ToString() در پروجکشن LINQ جلوگیری شود.
        var menus = await _db.WebMenus.AsNoTracking()
            .OrderBy(m => m.Location).ThenBy(m => m.DisplayOrder).ThenBy(m => m.Id)
            .ToListAsync();

        var counts = await _db.WebMenuItems.AsNoTracking()
            .GroupBy(i => i.MenuId)
            .Select(g => new
            {
                MenuId = g.Key,
                ItemCount = g.Count(),
                RootItemCount = g.Count(i => i.ParentId == null)
            })
            .ToListAsync();

        var countMap = counts.ToDictionary(c => c.MenuId, c => c);

        var result = menus.Select(m => new
        {
            m.Id, m.Title, m.Key, m.Description,
            Location = m.Location.ToString(),
            m.IsActive, m.ShowOnMobile, m.ShowOnTablet, m.ShowOnDesktop,
            m.DisplayOrder, m.CreatedAt, m.UpdatedAt,
            ItemCount = countMap.TryGetValue(m.Id, out var c) ? c.ItemCount : 0,
            RootItemCount = countMap.TryGetValue(m.Id, out var c2) ? c2.RootItemCount : 0
        }).ToList();

        return Ok(result);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetMenu(int id)
    {
        var menu = await _db.WebMenus.AsNoTracking().FirstOrDefaultAsync(m => m.Id == id);
        if (menu == null) return NotFound(new { message = "منو یافت نشد" });

        var items = await _db.WebMenuItems.AsNoTracking()
            .Where(i => i.MenuId == id)
            .ToListAsync();

        var slugMap = await MenuContentResolver.LoadValidContentAsync(_db, items);

        return Ok(new
        {
            menu.Id, menu.Title, menu.Key, menu.Description,
            Location = menu.Location.ToString(),
            menu.IsActive, menu.ShowOnMobile, menu.ShowOnTablet, menu.ShowOnDesktop,
            menu.DisplayOrder, menu.CreatedAt, menu.UpdatedAt,
            Items = BuildTree(items, null, slugMap, includeInvalid: true)
        });
    }

    [HttpPost]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateMenu([FromBody] UpsertMenuDto dto)
    {
        if (dto == null) return BadRequest(new { message = "اطلاعات منو نامعتبر است" });
        if (string.IsNullOrWhiteSpace(dto.Title))
            return BadRequest(new { message = "عنوان منو الزامی است" });

        var key = NormalizeKey(dto.Key, dto.Title);
        if (await _db.WebMenus.AnyAsync(m => m.Key == key))
            return Conflict(new { message = "منویی با این شناسه از قبل وجود دارد" });

        var location = MenuLocation.Header;
        if (!string.IsNullOrWhiteSpace(dto.Location) && !TryParseLocation(dto.Location, out location))
            return BadRequest(new { message = "محل نمایش منو نامعتبر است" });

        var maxOrder = await _db.WebMenus
            .Where(m => m.Location == location)
            .Select(m => (int?)m.DisplayOrder)
            .MaxAsync() ?? -1;

        var menu = new WebMenu
        {
            Title = dto.Title.Trim(),
            Key = key,
            Description = Trim(dto.Description),
            Location = location,
            IsActive = dto.IsActive ?? true,
            ShowOnMobile = dto.ShowOnMobile ?? true,
            ShowOnTablet = dto.ShowOnTablet ?? true,
            ShowOnDesktop = dto.ShowOnDesktop ?? true,
            DisplayOrder = dto.DisplayOrder ?? (maxOrder + 1),
            CreatedAt = DateTime.UtcNow
        };

        _db.WebMenus.Add(menu);
        await _db.SaveChangesAsync();

        return Ok(new { message = "منو با موفقیت ایجاد شد", id = menu.Id, key = menu.Key });
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateMenu(int id, [FromBody] UpsertMenuDto dto)
    {
        var menu = await _db.WebMenus.FirstOrDefaultAsync(m => m.Id == id);
        if (menu == null) return NotFound(new { message = "منو یافت نشد" });

        if (!string.IsNullOrWhiteSpace(dto.Title))
            menu.Title = dto.Title.Trim();

        if (!string.IsNullOrWhiteSpace(dto.Key))
        {
            var key = NormalizeKey(dto.Key, menu.Title);
            if (key != menu.Key && await _db.WebMenus.AnyAsync(m => m.Key == key && m.Id != id))
                return Conflict(new { message = "منویی با این شناسه از قبل وجود دارد" });
            menu.Key = key;
        }

        if (dto.Description != null) menu.Description = Trim(dto.Description);
        if (!string.IsNullOrWhiteSpace(dto.Location))
        {
            if (!TryParseLocation(dto.Location, out var location))
                return BadRequest(new { message = "محل نمایش منو نامعتبر است" });
            menu.Location = location;
        }
        if (dto.IsActive.HasValue) menu.IsActive = dto.IsActive.Value;
        if (dto.ShowOnMobile.HasValue) menu.ShowOnMobile = dto.ShowOnMobile.Value;
        if (dto.ShowOnTablet.HasValue) menu.ShowOnTablet = dto.ShowOnTablet.Value;
        if (dto.ShowOnDesktop.HasValue) menu.ShowOnDesktop = dto.ShowOnDesktop.Value;
        if (dto.DisplayOrder.HasValue) menu.DisplayOrder = dto.DisplayOrder.Value;
        menu.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(new { message = "منو با موفقیت به‌روزرسانی شد", id = menu.Id });
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteMenu(int id)
    {
        var menu = await _db.WebMenus.FirstOrDefaultAsync(m => m.Id == id);
        if (menu == null) return NotFound(new { message = "منو یافت نشد" });

        // آیتم‌ها و زیرمنوها در سطح دیتابیس با Cascade حذف می‌شوند؛ محتوای CMS دست‌نخورده می‌ماند.
        _db.WebMenus.Remove(menu);
        await _db.SaveChangesAsync();
        return Ok(new { message = "منو با موفقیت حذف شد", id });
    }

    #endregion

    #region Items

    [HttpPost("{menuId:int}/items")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateItem(int menuId, [FromBody] UpsertMenuItemDto dto)
    {
        if (dto == null) return BadRequest(new { message = "اطلاعات آیتم نامعتبر است" });

        if (!await _db.WebMenus.AnyAsync(m => m.Id == menuId))
            return NotFound(new { message = "منو یافت نشد" });

        var parentError = await ValidateParentAsync(menuId, dto.ParentId);
        if (parentError != null) return BadRequest(new { message = parentError });

        var linkType = MenuLinkType.Custom;
        if (!string.IsNullOrWhiteSpace(dto.LinkType) && !TryParseLinkType(dto.LinkType, out linkType))
            return BadRequest(new { message = "نوع منبع محتوا نامعتبر است" });

        var link = await ResolveLinkAsync(linkType, dto.TargetId, dto.TargetSlug, dto.LinkUrl);
        if (!link.Ok) return BadRequest(new { message = link.Error });

        var maxOrder = await _db.WebMenuItems
            .Where(i => i.MenuId == menuId && i.ParentId == dto.ParentId)
            .Select(i => (int?)i.DisplayOrder)
            .MaxAsync() ?? -1;

        var item = new WebMenuItem
        {
            MenuId = menuId,
            ParentId = dto.ParentId,
            Title = Trim(dto.Title),
            LinkType = linkType,
            LinkUrl = link.CustomUrl,
            TargetId = link.TargetId,
            TargetSlug = link.TargetSlug,
            IconName = Trim(dto.IconName),
            BadgeText = Trim(dto.BadgeText),
            DisplayOrder = dto.DisplayOrder ?? (maxOrder + 1),
            IsActive = dto.IsActive ?? true,
            ShowOnMobile = dto.ShowOnMobile ?? true,
            ShowOnTablet = dto.ShowOnTablet ?? true,
            ShowOnDesktop = dto.ShowOnDesktop ?? true,
            OpenInNewTab = dto.OpenInNewTab ?? false,
            CreatedAt = DateTime.UtcNow
        };

        _db.WebMenuItems.Add(item);
        await _db.SaveChangesAsync();

        return Ok(new { message = "آیتم منو با موفقیت ایجاد شد", id = item.Id });
    }

    [HttpPut("items/{itemId:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UpdateItem(int itemId, [FromBody] UpsertMenuItemDto dto)
    {
        var item = await _db.WebMenuItems.FirstOrDefaultAsync(i => i.Id == itemId);
        if (item == null) return NotFound(new { message = "آیتم منو یافت نشد" });

        if (dto.ParentId != item.ParentId)
        {
            if (dto.ParentId == itemId)
                return BadRequest(new { message = "یک آیتم نمی‌تواند والد خودش باشد" });

            var parentError = await ValidateParentAsync(item.MenuId, dto.ParentId, itemId);
            if (parentError != null) return BadRequest(new { message = parentError });
            item.ParentId = dto.ParentId;
        }

        var linkType = item.LinkType;
        if (!string.IsNullOrWhiteSpace(dto.LinkType) && !TryParseLinkType(dto.LinkType, out linkType))
            return BadRequest(new { message = "نوع منبع محتوا نامعتبر است" });

        if (linkType != item.LinkType || dto.TargetId != item.TargetId || dto.TargetSlug != item.TargetSlug || dto.LinkUrl != item.LinkUrl)
        {
            var link = await ResolveLinkAsync(linkType, dto.TargetId, dto.TargetSlug, dto.LinkUrl);
            if (!link.Ok) return BadRequest(new { message = link.Error });
            item.LinkType = linkType;
            item.LinkUrl = link.CustomUrl;
            item.TargetId = link.TargetId;
            item.TargetSlug = link.TargetSlug;
        }

        if (dto.Title != null) item.Title = Trim(dto.Title);
        if (dto.IconName != null) item.IconName = Trim(dto.IconName);
        if (dto.BadgeText != null) item.BadgeText = Trim(dto.BadgeText);
        if (dto.DisplayOrder.HasValue) item.DisplayOrder = dto.DisplayOrder.Value;
        if (dto.IsActive.HasValue) item.IsActive = dto.IsActive.Value;
        if (dto.ShowOnMobile.HasValue) item.ShowOnMobile = dto.ShowOnMobile.Value;
        if (dto.ShowOnTablet.HasValue) item.ShowOnTablet = dto.ShowOnTablet.Value;
        if (dto.ShowOnDesktop.HasValue) item.ShowOnDesktop = dto.ShowOnDesktop.Value;
        if (dto.OpenInNewTab.HasValue) item.OpenInNewTab = dto.OpenInNewTab.Value;
        item.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(new { message = "آیتم منو با موفقیت به‌روزرسانی شد", id = item.Id });
    }

    [HttpDelete("items/{itemId:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteItem(int itemId)
    {
        var item = await _db.WebMenuItems.FirstOrDefaultAsync(i => i.Id == itemId);
        if (item == null) return NotFound(new { message = "آیتم منو یافت نشد" });

        // زیرمنوها با Cascade حذف می‌شوند.
        _db.WebMenuItems.Remove(item);
        await _db.SaveChangesAsync();
        return Ok(new { message = "آیتم منو با موفقیت حذف شد", id = itemId });
    }

    /// <summary>مرتب‌سازی و جابه‌جایی گروهی آیتم‌ها (Drag &amp; Drop) در یک منو.</summary>
    [HttpPost("{menuId:int}/reorder")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ReorderItems(int menuId, [FromBody] List<ReorderMenuItemDto>? items)
    {
        if (items == null || items.Count == 0)
            return BadRequest(new { message = "فهرست مرتب‌سازی خالی است" });

        if (!await _db.WebMenus.AnyAsync(m => m.Id == menuId))
            return NotFound(new { message = "منو یافت نشد" });

        var menuItems = await _db.WebMenuItems.Where(i => i.MenuId == menuId).ToListAsync();
        var byId = menuItems.ToDictionary(i => i.Id);

        foreach (var change in items)
        {
            if (!byId.TryGetValue(change.Id, out var entity))
                return BadRequest(new { message = $"آیتم {change.Id} به این منو تعلق ندارد" });
            if (change.ParentId == change.Id)
                return BadRequest(new { message = "یک آیتم نمی‌تواند والد خودش باشد" });
            if (change.ParentId.HasValue && !byId.ContainsKey(change.ParentId.Value))
                return BadRequest(new { message = $"والد {change.ParentId} در این منو یافت نشد" });
        }

        // اعمال موقت تغییرات برای ارزیابی عمق واقعی درخت پس از جابه‌جایی
        foreach (var change in items)
        {
            var entity = byId[change.Id];
            entity.ParentId = change.ParentId;
            entity.DisplayOrder = change.DisplayOrder;
            entity.UpdatedAt = DateTime.UtcNow;
        }

        if (HasCycleOrOverflow(menuItems))
            return BadRequest(new { message = $"ساختار منو نامعتبر است؛ حداکثر عمق مجاز {MenuLinkResolver.MaxDepth + 1} سطح است." });

        await _db.SaveChangesAsync();
        return Ok(new { message = "ترتیب آیتم‌های منو ذخیره شد" });
    }

    #endregion

    #region ContentSources

    /// <summary>جست‌وجو در محتوای CMS برای انتخاب منبع یک آیتم منو.</summary>
    [HttpGet("content-sources")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> SearchContentSources(
        [FromQuery] string type,
        [FromQuery] string? q,
        [FromQuery] int take = 20)
    {
        if (!TryParseLinkType(type, out var linkType))
            return BadRequest(new { message = "نوع منبع محتوا نامعتبر است" });

        take = Math.Clamp(take, 1, 50);
        var term = string.IsNullOrWhiteSpace(q) ? null : q.Trim();

        if (linkType == MenuLinkType.StaticPage)
        {
            var pages = StaticPages
                .Where(p => term == null || p.Title.Contains(term, StringComparison.OrdinalIgnoreCase))
                .Take(take)
                .Select(p => new SourceItem(0, p.Title, p.Url, p.Url, "صفحه سایت"))
                .ToList();
            return Ok(new { items = pages });
        }

        List<SourceItem> result = linkType switch
        {
            MenuLinkType.Article => await _db.Articles.AsNoTracking()
                .Where(a => a.Status == ArticleStatus.Published && a.Slug != null &&
                            (term == null || a.Title.Contains(term) || a.Slug.Contains(term)))
                .OrderByDescending(a => a.PublishedAt)
                .Take(take)
                .Select(a => new SourceItem(a.Id, a.Title, a.Slug!, $"/articles/{a.Slug}", "مقاله"))
                .ToListAsync(),

            MenuLinkType.ArticleCategory => await _db.ContentCategories.AsNoTracking()
                .Where(c => c.IsActive && (term == null || c.Name.Contains(term) || c.Slug.Contains(term)))
                .OrderBy(c => c.DisplayOrder)
                .Take(take)
                .Select(c => new SourceItem(c.Id, c.Name, c.Slug, $"/articles/category/{c.Slug}", "دسته‌بندی مقالات"))
                .ToListAsync(),

            MenuLinkType.Disease => await _db.Diseases.AsNoTracking()
                .Where(d => d.IsActive && (term == null || d.Name.Contains(term) || d.Slug.Contains(term)))
                .OrderBy(d => d.DisplayOrder)
                .Take(take)
                .Select(d => new SourceItem(d.Id, d.Name, d.Slug, $"/diseases/{d.Slug}", "بیماری"))
                .ToListAsync(),

            MenuLinkType.City => await _db.Cities.AsNoTracking()
                .Where(c => c.IsActive && (term == null || c.Name.Contains(term) || c.Slug.Contains(term)))
                .OrderBy(c => c.DisplayOrder)
                .Take(take)
                .Select(c => new SourceItem(c.Id, c.Name, c.Slug, $"/cities/{c.Slug}", "شهر"))
                .ToListAsync(),

            MenuLinkType.HealthTool => await _db.HealthTools.AsNoTracking()
                .Where(t => t.IsActive && (term == null || t.Name.Contains(term) || t.Slug.Contains(term)))
                .OrderBy(t => t.DisplayOrder)
                .Take(take)
                .Select(t => new SourceItem(t.Id, t.Name, t.Slug, $"/tools/{t.Slug}", "ابزار سلامت"))
                .ToListAsync(),

            MenuLinkType.ServiceLanding => await _db.ServiceSeoProfiles.AsNoTracking()
                .Include(s => s.ServiceDefinition)
                .Where(s => term == null || s.ServiceDefinition.Title.Contains(term) || s.Slug.Contains(term))
                .OrderBy(s => s.DisplayOrder)
                .Take(take)
                .Select(s => new SourceItem(s.Id, s.ServiceDefinition.Title, s.Slug, $"/services/{s.Slug}", "لندینگ خدمات"))
                .ToListAsync(),

            MenuLinkType.Guide => await _db.Guides.AsNoTracking()
                .Where(g => g.IsActive && (term == null || g.Title.Contains(term) || g.Slug.Contains(term)))
                .OrderBy(g => g.DisplayOrder)
                .Take(take)
                .Select(g => new SourceItem(g.Id, g.Title, g.Slug, $"/guides/{g.Slug}", "راهنما"))
                .ToListAsync(),

            MenuLinkType.Author => await _db.Authors.AsNoTracking()
                .Where(a => a.IsActive && a.Slug != null &&
                            (term == null || a.FirstName.Contains(term) || a.LastName.Contains(term) || a.Slug.Contains(term)))
                .OrderBy(a => a.FirstName).ThenBy(a => a.LastName)
                .Take(take)
                .Select(a => new SourceItem(a.Id, a.FirstName + " " + a.LastName, a.Slug!, $"/authors/{a.Slug}", "نویسنده / پزشک"))
                .ToListAsync(),

            _ => new List<SourceItem>()
        };

        return Ok(new { items = result });
    }

    /// <summary>فهرست صفحات ثابت و منتشرشده سایت برای انتخاب به‌عنوان آیتم منو.</summary>
    [HttpGet("static-pages")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public IActionResult GetStaticPages()
    {
        var pages = StaticPages
            .Select(p => new { title = p.Title, url = p.Url })
            .ToList();
        return Ok(pages);
    }

    #endregion

    #region Helpers

    private static readonly (string Title, string Url)[] StaticPages =
    [
        ("مجله سلامت", "/articles"),
        ("همه خدمات", "/services"),
        ("درباره ما", "/about"),
        ("ابزارهای سلامت", "/tools"),
        ("تست‌های سلامت سالمند", "/health-tests"),
        ("بیماری‌ها", "/diseases"),
        ("شهرهای تحت پوشش", "/cities"),
        ("راهنماها", "/guides"),
        ("نویسندگان و پزشکان", "/authors"),
        ("بازی‌های سالمندیار", "/games/memory"),
        ("همکاری با ما", "/cooperation"),
        ("درخواست فوری پرستار", "/portal/home-care/request"),
        ("ثبت درخواست", "/guest-request"),
        ("ثبت‌نام", "/register"),
        ("ورود", "/login")
    ];

    private sealed record SourceItem(int Id, string Title, string Slug, string Url, string Subtitle);

    private static List<object> BuildTree(
        List<WebMenuItem> items,
        int? parentId,
        Dictionary<string, ResolvedContent> contentMap,
        bool includeInvalid)
    {
        var branch = new List<object>();
        foreach (var item in items.Where(i => i.ParentId == parentId)
                     .OrderBy(i => i.DisplayOrder).ThenBy(i => i.Id))
        {
            var contentValid = item.LinkType is MenuLinkType.Custom or MenuLinkType.StaticPage
                || (item.LinkType == MenuLinkType.ServiceLanding && !string.IsNullOrWhiteSpace(item.TargetSlug));
            string? slug = item.TargetSlug;
            string? resolvedTitle = null;

            if (!contentValid && item.TargetId.HasValue &&
                contentMap.TryGetValue(MenuContentResolver.KeyOf(item.LinkType, item.TargetId.Value), out var resolved))
            {
                contentValid = true;
                slug = resolved.Slug;
                resolvedTitle = resolved.Title;
            }

            if (!includeInvalid && !contentValid) continue;

            branch.Add(new
            {
                item.Id,
                item.MenuId,
                item.ParentId,
                item.Title,
                ResolvedTitle = !string.IsNullOrWhiteSpace(item.Title) ? item.Title : resolvedTitle,
                LinkType = item.LinkType.ToString(),
                item.LinkUrl,
                item.TargetId,
                TargetSlug = slug,
                item.IconName,
                item.BadgeText,
                Url = contentValid ? MenuLinkResolver.Resolve(item.LinkType, slug, item.LinkUrl) : null,
                ContentValid = contentValid,
                item.DisplayOrder,
                item.IsActive,
                item.ShowOnMobile,
                item.ShowOnTablet,
                item.ShowOnDesktop,
                item.OpenInNewTab,
                item.CreatedAt,
                item.UpdatedAt,
                Children = BuildTree(items, item.Id, contentMap, includeInvalid)
            });
        }
        return branch;
    }

    private async Task<string?> ValidateParentAsync(int menuId, int? parentId, int? movingItemId = null)
    {
        if (!parentId.HasValue) return null;

        var parent = await _db.WebMenuItems.AsNoTracking()
            .Where(i => i.Id == parentId.Value)
            .Select(i => new { i.MenuId, i.ParentId })
            .FirstOrDefaultAsync();
        if (parent == null) return "آیتم والد یافت نشد";
        if (parent.MenuId != menuId) return "آیتم والد به این منو تعلق ندارد";

        var depth = 1;
        var current = parent.ParentId;
        var guard = 0;
        while (current.HasValue && guard++ < 32)
        {
            if (movingItemId.HasValue && current.Value == movingItemId.Value)
                return "جابه‌جایی نامعتبر است؛ منجر به حلقه در ساختار منو می‌شود";
            var next = await _db.WebMenuItems.AsNoTracking()
                .Where(i => i.Id == current.Value)
                .Select(i => new { i.ParentId })
                .FirstOrDefaultAsync();
            if (next == null) break;
            depth++;
            current = next.ParentId;
        }

        if (depth > MenuLinkResolver.MaxDepth)
            return $"حداکثر عمق مجاز منو {MenuLinkResolver.MaxDepth + 1} سطح است";

        return null;
    }

    private static bool HasCycleOrOverflow(List<WebMenuItem> items)
    {
        var byId = items.ToDictionary(i => i.Id);
        foreach (var item in items)
        {
            var depth = 0;
            var current = item.ParentId;
            var guard = 0;
            while (current.HasValue && guard++ < 64)
            {
                depth++;
                if (!byId.TryGetValue(current.Value, out var parent)) return true;
                if (parent.Id == item.Id) return true;
                current = parent.ParentId;
            }
            if (depth > MenuLinkResolver.MaxDepth) return true;
        }
        return false;
    }

    private async Task<(bool Ok, string? Error, string? TargetSlug, int? TargetId, string? CustomUrl)> ResolveLinkAsync(
        MenuLinkType linkType, int? targetId, string? targetSlug, string? customUrl)
    {
        if (linkType is MenuLinkType.Custom or MenuLinkType.StaticPage)
        {
            var url = MenuLinkResolver.SanitizeUrl(customUrl);
            if (url == null) return (false, "لینک وارد‌شده نامعتبر است", null, null, null);
            return (true, null, null, null, url);
        }

        // لندینگ‌های خدمات علاوه بر رکوردهای دیتابیس، شامل فهرست پایه سایت هم هستند؛
        // بنابراین اعتبارسنجی این نوع بر اساس «نامک» انجام می‌شود نه شناسه.
        if (linkType == MenuLinkType.ServiceLanding)
        {
            if (MenuLinkResolver.BuildContentPath(MenuLinkType.ServiceLanding, targetSlug) == null)
                return (false, "انتخاب لندینگ خدمات الزامی است", null, null, null);

            var slug = targetSlug!.Trim();
            var landingId = await _db.ServiceSeoProfiles.AsNoTracking()
                .Where(s => s.Slug == slug)
                .Select(s => (int?)s.Id)
                .FirstOrDefaultAsync();
            return (true, null, slug, landingId, null);
        }

        if (!targetId.HasValue || targetId.Value <= 0)
            return (false, "انتخاب محتوای مرتبط الزامی است", null, null, null);

        var contentMap = await MenuContentResolver.LoadValidContentAsync(_db,
            new[] { new WebMenuItem { LinkType = linkType, TargetId = targetId } });

        if (!contentMap.TryGetValue(MenuContentResolver.KeyOf(linkType, targetId.Value), out var resolved))
            return (false, "محتوای انتخاب‌شده یافت نشد یا قابل نمایش نیست", null, null, null);

        return (true, null, resolved.Slug, targetId, null);
    }

    private static bool TryParseLinkType(string? value, out MenuLinkType type)
    {
        type = MenuLinkType.Custom;
        if (string.IsNullOrWhiteSpace(value)) return false;

        var normalized = value.Trim();
        if (int.TryParse(normalized, out var numeric))
        {
            if (!Enum.IsDefined(typeof(MenuLinkType), numeric)) return false;
            type = (MenuLinkType)numeric;
            return true;
        }

        return Enum.TryParse(normalized, ignoreCase: true, out type);
    }

    private static bool TryParseLocation(string? value, out MenuLocation location)
    {
        location = MenuLocation.Header;
        if (string.IsNullOrWhiteSpace(value)) return false;

        var normalized = value.Trim();
        if (int.TryParse(normalized, out var numeric))
        {
            if (!Enum.IsDefined(typeof(MenuLocation), numeric)) return false;
            location = (MenuLocation)numeric;
            return true;
        }

        return Enum.TryParse(normalized, ignoreCase: true, out location);
    }

    private static string NormalizeKey(string? key, string title)
    {
        var raw = string.IsNullOrWhiteSpace(key) ? title : key;
        var sb = new StringBuilder();
        foreach (var ch in raw.Trim().ToLowerInvariant())
        {
            if (char.IsLetterOrDigit(ch)) sb.Append(ch);
            else if (ch is ' ' or '-' or '_') sb.Append('-');
        }

        var result = sb.ToString().Trim('-');
        while (result.Contains("--", StringComparison.Ordinal))
            result = result.Replace("--", "-", StringComparison.Ordinal);

        if (string.IsNullOrEmpty(result))
            result = "menu-" + Guid.NewGuid().ToString("N")[..8];

        return result.Length > 100 ? result[..100] : result;
    }

    private static string? Trim(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    #endregion

    #region DTOs

    public record UpsertMenuDto(
        string? Title = null,
        string? Key = null,
        string? Description = null,
        string? Location = null,
        bool? IsActive = null,
        bool? ShowOnMobile = null,
        bool? ShowOnTablet = null,
        bool? ShowOnDesktop = null,
        int? DisplayOrder = null);

    public record UpsertMenuItemDto(
        int? ParentId = null,
        string? Title = null,
        string? LinkType = null,
        string? LinkUrl = null,
        int? TargetId = null,
        string? TargetSlug = null,
        string? IconName = null,
        string? BadgeText = null,
        int? DisplayOrder = null,
        bool? IsActive = null,
        bool? ShowOnMobile = null,
        bool? ShowOnTablet = null,
        bool? ShowOnDesktop = null,
        bool? OpenInNewTab = null);

    public record ReorderMenuItemDto(int Id, int? ParentId = null, int DisplayOrder = 0);

    #endregion
}
