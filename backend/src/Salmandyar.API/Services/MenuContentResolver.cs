using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Entities.Content;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.API.Services;

/// <summary>اطلاعات به‌روز یک محتوای ارجاع‌شده در منو (نامک و عنوان فعلی).</summary>
public sealed record ResolvedContent(int Id, string Slug, string Title);

/// <summary>
/// اعتبارسنجی و بارگذاری محتوای ارجاع‌شده از آیتم‌های منو.
/// برای هر نوع منبع، محتوای مرتبط از دیتابیس خوانده می‌شود تا مشخص شود هنوز معتبر
/// (منتشرشده و فعال) است و نامک/عنوان به‌روزش به‌دست آید. بدین‌ترتیب منو هرگز به محتوای
/// حذف‌شده یا پیش‌نویس لینک نمی‌دهد و با تغییر عنوان/نامک محتوا، منو خودکار به‌روز می‌شود.
/// </summary>
public static class MenuContentResolver
{
    public static string KeyOf(MenuLinkType type, int targetId) => $"{(int)type}:{targetId}";

    /// <summary>ساخت نگاشت «نوع:شناسه» به محتوای معتبر و قابل نمایش.</summary>
    public static async Task<Dictionary<string, ResolvedContent>> LoadValidContentAsync(
        ApplicationDbContext db,
        IEnumerable<WebMenuItem> items)
    {
        var itemList = items.ToList();
        var map = new Dictionary<string, ResolvedContent>();

        var articleIds = IdsFor(itemList, MenuLinkType.Article);
        if (articleIds.Count > 0)
        {
            var rows = await db.Articles.AsNoTracking()
                .Where(a => articleIds.Contains(a.Id) && a.Status == ArticleStatus.Published && a.Slug != null)
                .Select(a => new { a.Id, a.Slug, a.Title })
                .ToListAsync();
            foreach (var r in rows) map[KeyOf(MenuLinkType.Article, r.Id)] = new ResolvedContent(r.Id, r.Slug!, r.Title);
        }

        var categoryIds = IdsFor(itemList, MenuLinkType.ArticleCategory);
        if (categoryIds.Count > 0)
        {
            var rows = await db.ContentCategories.AsNoTracking()
                .Where(c => categoryIds.Contains(c.Id) && c.IsActive)
                .Select(c => new { c.Id, c.Slug, c.Name })
                .ToListAsync();
            foreach (var r in rows) map[KeyOf(MenuLinkType.ArticleCategory, r.Id)] = new ResolvedContent(r.Id, r.Slug, r.Name);
        }

        var diseaseIds = IdsFor(itemList, MenuLinkType.Disease);
        if (diseaseIds.Count > 0)
        {
            var rows = await db.Diseases.AsNoTracking()
                .Where(d => diseaseIds.Contains(d.Id) && d.IsActive)
                .Select(d => new { d.Id, d.Slug, d.Name })
                .ToListAsync();
            foreach (var r in rows) map[KeyOf(MenuLinkType.Disease, r.Id)] = new ResolvedContent(r.Id, r.Slug, r.Name);
        }

        var cityIds = IdsFor(itemList, MenuLinkType.City);
        if (cityIds.Count > 0)
        {
            var rows = await db.Cities.AsNoTracking()
                .Where(c => cityIds.Contains(c.Id) && c.IsActive)
                .Select(c => new { c.Id, c.Slug, c.Name })
                .ToListAsync();
            foreach (var r in rows) map[KeyOf(MenuLinkType.City, r.Id)] = new ResolvedContent(r.Id, r.Slug, r.Name);
        }

        var toolIds = IdsFor(itemList, MenuLinkType.HealthTool);
        if (toolIds.Count > 0)
        {
            var rows = await db.HealthTools.AsNoTracking()
                .Where(t => toolIds.Contains(t.Id) && t.IsActive)
                .Select(t => new { t.Id, t.Slug, t.Name })
                .ToListAsync();
            foreach (var r in rows) map[KeyOf(MenuLinkType.HealthTool, r.Id)] = new ResolvedContent(r.Id, r.Slug, r.Name);
        }

        var serviceIds = IdsFor(itemList, MenuLinkType.ServiceLanding);
        if (serviceIds.Count > 0)
        {
            var rows = await db.ServiceSeoProfiles.AsNoTracking()
                .Include(s => s.ServiceDefinition)
                .Where(s => serviceIds.Contains(s.Id))
                .Select(s => new { s.Id, s.Slug, Title = s.ServiceDefinition.Title })
                .ToListAsync();
            foreach (var r in rows) map[KeyOf(MenuLinkType.ServiceLanding, r.Id)] = new ResolvedContent(r.Id, r.Slug, r.Title);
        }

        var guideIds = IdsFor(itemList, MenuLinkType.Guide);
        if (guideIds.Count > 0)
        {
            var rows = await db.Guides.AsNoTracking()
                .Where(g => guideIds.Contains(g.Id) && g.IsActive)
                .Select(g => new { g.Id, g.Slug, g.Title })
                .ToListAsync();
            foreach (var r in rows) map[KeyOf(MenuLinkType.Guide, r.Id)] = new ResolvedContent(r.Id, r.Slug, r.Title);
        }

        var authorIds = IdsFor(itemList, MenuLinkType.Author);
        if (authorIds.Count > 0)
        {
            var rows = await db.Authors.AsNoTracking()
                .Where(a => authorIds.Contains(a.Id) && a.IsActive && a.Slug != null)
                .Select(a => new { a.Id, a.Slug, a.FirstName, a.LastName })
                .ToListAsync();
            foreach (var r in rows)
                map[KeyOf(MenuLinkType.Author, r.Id)] = new ResolvedContent(r.Id, r.Slug!, $"{r.FirstName} {r.LastName}".Trim());
        }

        return map;
    }

    private static List<int> IdsFor(List<WebMenuItem> items, MenuLinkType type) =>
        items.Where(i => i.LinkType == type && i.TargetId.HasValue)
            .Select(i => i.TargetId!.Value)
            .Distinct()
            .ToList();
}
