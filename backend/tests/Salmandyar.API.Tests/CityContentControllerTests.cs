using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Salmandyar.API.Controllers;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Content;
using Salmandyar.Infrastructure.Persistence;
using Xunit;

namespace Salmandyar.API.Tests;

/// <summary>
/// تست‌های یکپارچه‌ی مدیریت شهرها (ایجاد، ویرایش، فعال/غیرفعال، حذف، فهرست و جزئیات)
/// روی همان کنترلر و DbContext واقعی با بانک SQLite در حافظه.
/// هدف: اطمینان از ذخیره و بازخوانی صحیح همه‌ی فیلدهای ویرایشگر شهر و عدم آسیب
/// به سایر بخش‌ها هنگام حذف یک شهر.
/// </summary>
public sealed class CityContentControllerTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ApplicationDbContext _db;

    public CityContentControllerTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(_connection)
            .Options;
        _db = new ApplicationDbContext(options);
        _db.Database.EnsureCreated();
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Dispose();
    }

    private AdminContentController CreateAdminController() =>
        new(_db, new TestHostEnvironment(), NullLogger<AdminContentController>.Instance);

    private PublicContentController CreatePublicController() => new(_db);

    private static JsonElement Json(object? value) =>
        JsonDocument.Parse(JsonSerializer.Serialize(value)).RootElement.Clone();

    private ServiceDefinition SeedServiceDefinition(string code = "nursing", string title = "پرستاری در منزل")
    {
        var sd = new ServiceDefinition { Code = code, Title = title, Description = "توضیح" };
        _db.ServiceDefinitions.Add(sd);
        _db.SaveChanges();
        return sd;
    }

    private Author SeedAuthor(string slug = "dr-test")
    {
        var author = new Author { FirstName = "سارا", LastName = "رضایی", Slug = slug, IsActive = true };
        _db.Authors.Add(author);
        _db.SaveChanges();
        return author;
    }

    private ContentCategory SeedCategory(string slug = "home-care")
    {
        var category = new ContentCategory { Name = "مراقبت در منزل", Slug = slug, IsActive = true };
        _db.ContentCategories.Add(category);
        _db.SaveChanges();
        return category;
    }

    private City SeedCity(string name = "کرج", string slug = "karaj", bool isActive = true, int displayOrder = 0)
    {
        var city = new City { Name = name, Slug = slug, IsActive = isActive, DisplayOrder = displayOrder };
        _db.Cities.Add(city);
        _db.SaveChanges();
        return city;
    }

    private static AdminContentController.CreateCityDto BuildFullCreateDto(
        string name = "تهران", string slug = "tehran", List<AdminContentController.CityServiceInputDto>? services = null) =>
        new(
            Name: name,
            Slug: slug,
            EnglishSlug: "tehran",
            Province: "تهران",
            ShortDescription: "ارائه خدمات مراقبت در منزل در تهران",
            AboutRegion: "<h2>درباره تهران</h2><p>متن <strong>غنی</strong> درباره شهر تهران</p>",
            CoveredAreas: new List<string> { "سعادت‌آباد", "ونک", "نیاوران" },
            LocalFAQs: new List<AdminContentController.CityFaqDto>
            {
                new("ساعت کاری شما در تهران چگونه است؟", "به صورت شبانه‌روزی", 1),
                new("هزینه خدمات چقدر است؟", "بسته به نوع خدمت", 2),
            },
            PhoneNumber: "02112345678",
            CoverImageUrl: "/uploads/tehran-cover.jpg",
            OgImageUrl: "/uploads/tehran-og.jpg",
            MetaTitle: "مراقبت در منزل تهران",
            MetaDescription: "خدمات مراقبت در منزل در تهران با کادر مجرب",
            PrimaryKeyword: "پرستار در منزل تهران",
            SecondaryKeywords: new List<string> { "مراقب سالمند", "پرستار شبانه" },
            CanonicalUrl: "/cities/tehran",
            Latitude: 35.6892,
            Longitude: 51.3890,
            IsActive: true,
            DisplayOrder: 3,
            Population: 8700000,
            // شهر منتشرشده؛ چون صفحهٔ عمومی فقط شهرهای منتشرشده/باNoindex را برمی‌گرداند.
            PublishStatus: "Published",
            Services: services);

    // ----------------------------------------------------------- Create + Fields

    [Fact]
    public async Task CreateCity_PersistsAllEditorFields_AndRoundTripsViaGetCity()
    {
        var sd = SeedServiceDefinition();
        var controller = CreateAdminController();

        var createResult = await controller.CreateCity(BuildFullCreateDto(
            services: new List<AdminContentController.CityServiceInputDto>
            {
                new(sd.Id, IsActive: true, StartingPrice: 250000m,
                    PricingNotes: "شروع از", EstimatedResponseMinutes: 45, Has24HourService: true)
            }));

        var created = Assert.IsType<OkObjectResult>(createResult);
        var newId = Json(created.Value).GetProperty("id").GetInt32();

        // اطمینان از ذخیره‌شدن واقعی در دیتابیس
        var saved = await _db.Cities.Include(c => c.CityServices).SingleAsync(c => c.Id == newId);
        Assert.Equal("تهران", saved.Name);
        Assert.Equal("tehran", saved.Slug);
        Assert.Equal("تهران", saved.Province);
        Assert.Equal("tehran", saved.EnglishSlug);
        Assert.Equal(8700000, saved.Population);
        Assert.Equal(3, saved.DisplayOrder);
        Assert.Equal(35.6892, saved.Latitude);
        Assert.Equal(51.3890, saved.Longitude);
        Assert.True(saved.IsActive);
        Assert.Contains("درباره تهران", saved.AboutRegion);
        Assert.Contains("سعادت‌آباد", saved.CoveredAreas);
        Assert.Contains("ساعت کاری", saved.LocalFAQs);
        Assert.Contains("پرستار شبانه", saved.SecondaryKeywordsJson);
        Assert.Single(saved.CityServices);

        // بازخوانی کامل از طریق همان اندپوینت ویرایشگر (شبیه رفرش صفحه)
        var getResult = await controller.GetCity(newId);
        var ok = Assert.IsType<OkObjectResult>(getResult.Result);
        var json = Json(ok.Value);

        Assert.Equal("تهران", json.GetProperty("Name").GetString());
        Assert.Equal("tehran", json.GetProperty("Slug").GetString());
        Assert.Equal("مراقبت در منزل تهران", json.GetProperty("MetaTitle").GetString());
        Assert.Equal("پرستار در منزل تهران", json.GetProperty("PrimaryKeyword").GetString());

        var covered = json.GetProperty("CoveredAreas").EnumerateArray().Select(x => x.GetString()).ToList();
        Assert.Equal(3, covered.Count);
        Assert.Contains("ونک", covered);

        var faqs = json.GetProperty("LocalFAQs").EnumerateArray().ToList();
        Assert.Equal(2, faqs.Count);
        Assert.Equal("ساعت کاری شما در تهران چگونه است؟", faqs[0].GetProperty("Question").GetString());

        var keywords = json.GetProperty("SecondaryKeywords").EnumerateArray().Select(x => x.GetString()).ToList();
        Assert.Contains("مراقب سالمند", keywords);

        var services = json.GetProperty("Services").EnumerateArray().ToList();
        Assert.Single(services);
        Assert.Equal(sd.Id, services[0].GetProperty("ServiceDefinitionId").GetInt32());
        Assert.Equal(45, services[0].GetProperty("EstimatedResponseMinutes").GetInt32());
        Assert.True(services[0].GetProperty("Has24HourService").GetBoolean());
    }

    [Fact]
    public async Task CreateCity_SkipsUnknownServiceDefinitions()
    {
        var controller = CreateAdminController();

        var result = await controller.CreateCity(BuildFullCreateDto(
            services: new List<AdminContentController.CityServiceInputDto>
            {
                new(9999, IsActive: true) // شناسه‌ی خدمت ناموجود
            }));

        var ok = Assert.IsType<OkObjectResult>(result);
        var newId = Json(ok.Value).GetProperty("id").GetInt32();
        Assert.Empty(await _db.CityServices.Where(cs => cs.CityId == newId).ToListAsync());
    }

    [Fact]
    public async Task CreateCity_ReturnsBadRequest_WhenNameIsAFilePath()
    {
        var controller = CreateAdminController();

        var result = await controller.CreateCity(
            new AdminContentController.CreateCityDto(@"C:\Users\amirFarzam\Desktop\salmandyar-main", "path-city"));

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_db.Cities);
    }

    [Fact]
    public async Task CreateCity_ReturnsConflict_WhenSlugExists()
    {
        SeedCity("کرج", "karaj");
        var controller = CreateAdminController();

        var result = await controller.CreateCity(new AdminContentController.CreateCityDto("کرج ۲", "karaj"));

        Assert.IsType<ConflictObjectResult>(result);
        Assert.Equal(1, await _db.Cities.CountAsync());
    }

    [Fact]
    public async Task CreateCity_ReturnsBadRequest_WhenNameOrSlugMissing()
    {
        var controller = CreateAdminController();

        var result = await controller.CreateCity(new AdminContentController.CreateCityDto("", ""));

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_db.Cities);
    }

    // ------------------------------------------------------------------ Update

    [Fact]
    public async Task UpdateCity_UpdatesFieldsAndTogglesActiveStatus()
    {
        var city = SeedCity("کرج", "karaj", isActive: true);
        var controller = CreateAdminController();

        var result = await controller.UpdateCity(city.Id, new AdminContentController.UpdateCityDto(
            Name: "کرج جدید",
            ShortDescription: "توضیح به‌روزشده",
            AboutRegion: "<p>متن جدید</p>",
            IsActive: false,
            DisplayOrder: 9,
            CoveredAreas: new List<string> { "منطقه ۱" }));

        Assert.IsType<OkObjectResult>(result);
        var saved = await _db.Cities.SingleAsync(c => c.Id == city.Id);
        Assert.Equal("کرج جدید", saved.Name);
        Assert.False(saved.IsActive);
        Assert.Equal(9, saved.DisplayOrder);
        Assert.Contains("منطقه ۱", saved.CoveredAreas);
        Assert.NotNull(saved.UpdatedAt);
    }

    [Fact]
    public async Task UpdateCity_SyncsServices_AddUpdateAndRemove()
    {
        var sd1 = SeedServiceDefinition("a", "خدمت الف");
        var sd2 = SeedServiceDefinition("b", "خدمت ب");
        var controller = CreateAdminController();

        // ایجاد با یک خدمت
        var createResult = await controller.CreateCity(BuildFullCreateDto(
            services: new List<AdminContentController.CityServiceInputDto> { new(sd1.Id, StartingPrice: 100) }));
        var cityId = Json(((OkObjectResult)createResult).Value).GetProperty("id").GetInt32();

        // ویرایش: حذف خدمت اول و افزودن خدمت دوم
        var updateResult = await controller.UpdateCity(cityId, new AdminContentController.UpdateCityDto(
            Services: new List<AdminContentController.CityServiceInputDto>
            {
                new(sd2.Id, IsActive: false, StartingPrice: 500, EstimatedResponseMinutes: 30)
            }));

        Assert.IsType<OkObjectResult>(updateResult);
        var services = await _db.CityServices.Where(cs => cs.CityId == cityId).ToListAsync();
        Assert.Single(services);
        Assert.Equal(sd2.Id, services[0].ServiceDefinitionId);
        Assert.Equal(500m, services[0].StartingPrice);
        Assert.Equal(30, services[0].EstimatedResponseMinutes);
        Assert.False(services[0].IsActive);
    }

    [Fact]
    public async Task UpdateCity_ReturnsNotFound_WhenCityDoesNotExist()
    {
        var controller = CreateAdminController();
        var result = await controller.UpdateCity(4242, new AdminContentController.UpdateCityDto(Name: "نام"));
        Assert.IsType<NotFoundObjectResult>(result);
    }

    [Fact]
    public async Task UpdateCity_ReturnsBadRequest_WhenNameIsAFilePath()
    {
        var city = SeedCity();
        var controller = CreateAdminController();

        var result = await controller.UpdateCity(city.Id,
            new AdminContentController.UpdateCityDto(Name: @"C:\Users\amirFarzam\Desktop"));

        Assert.IsType<BadRequestObjectResult>(result);
        var saved = await _db.Cities.SingleAsync(c => c.Id == city.Id);
        Assert.Equal("کرج", saved.Name);
    }

    // ------------------------------------------------------------------ Delete

    [Fact]
    public async Task DeleteCity_RemovesCityAndItsServices_ButKeepsOtherContent()
    {
        var sd = SeedServiceDefinition();
        var author = SeedAuthor();
        var category = SeedCategory();
        _db.Articles.Add(new Article
        {
            Title = "مقاله آزمایشی", Slug = "sample-article", Content = "<p>x</p>",
            AuthorId = author.Id, CategoryId = category.Id, Status = ArticleStatus.Published,
            CreatedAt = DateTime.UtcNow,
        });
        _db.FAQs.Add(new FAQ
        {
            EntityType = FAQEntityType.City, EntityId = 999, Question = "سوال سایر بخش", Answer = "پاسخ"
        });
        _db.SaveChanges();

        var controller = CreateAdminController();
        var createResult = await controller.CreateCity(BuildFullCreateDto(
            services: new List<AdminContentController.CityServiceInputDto> { new(sd.Id) }));
        var cityId = Json(((OkObjectResult)createResult).Value).GetProperty("id").GetInt32();

        var deleteResult = await controller.DeleteCity(cityId);

        Assert.IsType<OkObjectResult>(deleteResult);
        Assert.Null(await _db.Cities.FirstOrDefaultAsync(c => c.Id == cityId));
        Assert.Empty(await _db.CityServices.Where(cs => cs.CityId == cityId).ToListAsync());

        // سایر بخش‌ها باید دست‌نخورده بمانند
        Assert.Equal(1, await _db.Articles.CountAsync());
        Assert.Equal(1, await _db.Authors.CountAsync());
        Assert.Equal(1, await _db.ContentCategories.CountAsync());
        Assert.Equal(1, await _db.ServiceDefinitions.CountAsync());
        Assert.Equal(1, await _db.FAQs.CountAsync());
    }

    [Fact]
    public async Task DeleteCity_ReturnsNotFound_WhenCityDoesNotExist()
    {
        var controller = CreateAdminController();
        var result = await controller.DeleteCity(777);
        Assert.IsType<NotFoundObjectResult>(result);
    }

    // -------------------------------------------------------------------- List

    [Fact]
    public async Task GetCities_SupportsSearchFilterAndPagination()
    {
        SeedCity("تهران", "tehran", isActive: true, displayOrder: 1);
        SeedCity("کرج", "karaj", isActive: false, displayOrder: 2);
        SeedCity("اصفهان", "isfahan", isActive: true, displayOrder: 3);
        var controller = CreateAdminController();

        var all = Assert.IsType<OkObjectResult>((await controller.GetCities()).Result);
        Assert.Equal(3, Json(all.Value).GetProperty("total").GetInt32());

        var active = Assert.IsType<OkObjectResult>((await controller.GetCities(isActive: true)).Result);
        Assert.Equal(2, Json(active.Value).GetProperty("total").GetInt32());

        var searched = Assert.IsType<OkObjectResult>((await controller.GetCities(search: "کرج")).Result);
        Assert.Equal(1, Json(searched.Value).GetProperty("total").GetInt32());

        var paged = Assert.IsType<OkObjectResult>((await controller.GetCities(page: 2, pageSize: 2)).Result);
        var pagedJson = Json(paged.Value);
        Assert.Equal(3, pagedJson.GetProperty("total").GetInt32());
        Assert.Single(pagedJson.GetProperty("items").EnumerateArray());
    }

    // --------------------------------------------------- Public (SSR + Sitemap)

    [Fact]
    public async Task PublicGetCityBySlug_ReturnsPersistedCityData()
    {
        var controller = CreateAdminController();
        await controller.CreateCity(BuildFullCreateDto());

        var publicController = CreatePublicController();
        var result = await publicController.GetCityBySlug("tehran");

        var ok = Assert.IsType<OkObjectResult>(result);
        var json = Json(ok.Value);
        Assert.Equal("تهران", json.GetProperty("Name").GetString());
        Assert.Contains("درباره تهران", json.GetProperty("Summary").GetString());
        Assert.Contains("سعادت‌آباد", json.GetProperty("CoveredAreas").GetString());
    }

    [Fact]
    public async Task PublicGetCityBySlug_ReturnsNotFound_ForUnknownSlug()
    {
        var publicController = CreatePublicController();
        var result = await publicController.GetCityBySlug("unknown-city");
        Assert.IsType<NotFoundObjectResult>(result);
    }

    [Fact]
    public async Task PublicGetCityBySlug_ReturnsNotFound_ForDraftCity()
    {
        var controller = CreateAdminController();
        // شهر پیش‌نویس (بدون PublishStatus) نباید به‌صورت عمومی نمایش داده شود.
        await controller.CreateCity(BuildFullCreateDto() with { PublishStatus = null });

        var publicController = CreatePublicController();
        var result = await publicController.GetCityBySlug("tehran");
        Assert.IsType<NotFoundObjectResult>(result);
    }

    [Fact]
    public async Task SitemapSlugs_ExcludesNoIndexCity_ButIncludesPublishedCity()
    {
        var controller = CreateAdminController();
        await controller.CreateCity(BuildFullCreateDto(name: "تهران", slug: "tehran"));
        await controller.CreateCity(BuildFullCreateDto(name: "تبریز", slug: "tabriz") with { IsNoIndex = true });

        var publicController = CreatePublicController();
        var ok = Assert.IsType<OkObjectResult>(await publicController.GetAllSlugsForSitemap());
        var items = Json(ok.Value).EnumerateArray().ToList();

        Assert.Contains(items, el =>
            el.GetProperty("Type").GetString() == "city" &&
            el.GetProperty("Slug").GetString() == "tehran");
        Assert.DoesNotContain(items, el =>
            el.GetProperty("Type").GetString() == "city" &&
            el.GetProperty("Slug").GetString() == "tabriz");
    }

    [Fact]
    public async Task SitemapSlugs_IncludesCity()
    {
        var controller = CreateAdminController();
        await controller.CreateCity(BuildFullCreateDto());

        var publicController = CreatePublicController();
        var result = await publicController.GetAllSlugsForSitemap();

        var ok = Assert.IsType<OkObjectResult>(result);
        var items = Json(ok.Value).EnumerateArray().ToList();
        Assert.Contains(items, el =>
            el.GetProperty("Type").GetString() == "city" &&
            el.GetProperty("Slug").GetString() == "tehran");
    }

    // -------------------------------------------------------- Rich text storage

    [Fact]
    public async Task CreateCity_StoresRichTextVerbatim_SoFrontendSanitizerIsBoundary()
    {
        // بک‌اند محتوای غنی را دست‌نخورده ذخیره می‌کند؛ پاک‌سازی XSS در لایه‌ی نمایش
        // (ArticleRichContent + DOMPurify) انجام می‌شود. این تست مرز امنیتی را مستند می‌کند.
        var controller = CreateAdminController();
        const string payload = "<p>سالم</p><script>alert('xss')</script>";

        var result = await controller.CreateCity(
            new AdminContentController.CreateCityDto("شهر تست", "xss-city", AboutRegion: payload));
        var id = Json(((OkObjectResult)result).Value).GetProperty("id").GetInt32();

        var saved = await _db.Cities.SingleAsync(c => c.Id == id);
        Assert.Equal(payload, saved.AboutRegion);
    }
}
