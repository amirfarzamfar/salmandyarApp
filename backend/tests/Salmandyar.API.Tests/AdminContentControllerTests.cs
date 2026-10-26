using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Salmandyar.API.Controllers;
using Salmandyar.Domain.Entities.Content;
using Salmandyar.Infrastructure.Persistence;
using Xunit;

namespace Salmandyar.API.Tests;

/// <summary>
/// تست‌های چرخه‌ی مدیریت مقاله (فهرست، ایجاد، دریافت، ویرایش، انتشار و پیش‌نمایش).
/// این تست‌ها دقیقاً همان سناریوهایی را پوشش می‌دهند که در محیط Docker/Production
/// باعث خطاهای 400 «نویسنده یافت نشد» و 404 ویرایش می‌شدند.
/// </summary>
public sealed class AdminContentControllerTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly ApplicationDbContext _db;

    public AdminContentControllerTests()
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

    private AdminContentController CreateController() =>
        new(_db, new TestHostEnvironment(), NullLogger<AdminContentController>.Instance);

    private Author SeedAuthor(string slug = "dr-sara-rezaei")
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

    private Article SeedArticle(Author author, ContentCategory category, string slug = "test-article",
        ArticleStatus status = ArticleStatus.Draft)
    {
        var article = new Article
        {
            Title = "عنوان آزمایشی",
            Slug = slug,
            Content = "<p>محتوا</p>",
            AuthorId = author.Id,
            CategoryId = category.Id,
            Status = status,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Articles.Add(article);
        _db.SaveChanges();
        return article;
    }

    private static JsonElement Json(object? value) =>
        JsonDocument.Parse(JsonSerializer.Serialize(value)).RootElement.Clone();

    // ---------------------------------------------------------------- Create

    [Fact]
    public async Task CreateArticle_ReturnsBadRequest_WhenAuthorDoesNotExist()
    {
        var category = SeedCategory();
        var controller = CreateController();

        var result = await controller.CreateArticle(
            new AdminContentController.CreateArticleDto("عنوان مقاله", "new-article", 1, category.Id));

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal("نویسنده یافت نشد", Json(badRequest.Value).GetProperty("message").GetString());
    }

    [Fact]
    public async Task CreateArticle_ReturnsBadRequest_WhenCategoryDoesNotExist()
    {
        var author = SeedAuthor();
        var controller = CreateController();

        var result = await controller.CreateArticle(
            new AdminContentController.CreateArticleDto("عنوان مقاله", "new-article", author.Id, 999));

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal("دسته‌بندی یافت نشد", Json(badRequest.Value).GetProperty("message").GetString());
    }

    [Fact]
    public async Task CreateArticle_ReturnsBadRequest_WhenTitleIsAFilePath()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        var controller = CreateController();

        var result = await controller.CreateArticle(
            new AdminContentController.CreateArticleDto(
                @"C:\Users\amirFarzam\Desktop\salmandyar-main", "path-title", author.Id, category.Id));

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_db.Articles);
    }

    [Fact]
    public async Task CreateArticle_PersistsArticle_WhenPayloadIsValid()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        var controller = CreateController();

        var result = await controller.CreateArticle(
            new AdminContentController.CreateArticleDto("عنوان معتبر", "valid-article", author.Id, category.Id));

        var ok = Assert.IsType<OkObjectResult>(result);
        Assert.Equal("valid-article", Json(ok.Value).GetProperty("slug").GetString());

        var saved = await _db.Articles.SingleAsync();
        Assert.Equal("عنوان معتبر", saved.Title);
        Assert.Equal(author.Id, saved.AuthorId);
        Assert.Equal(category.Id, saved.CategoryId);
    }

    [Fact]
    public async Task CreateArticle_ReturnsConflict_WhenSlugAlreadyExists()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        SeedArticle(author, category, "duplicate-slug");
        var controller = CreateController();

        var result = await controller.CreateArticle(
            new AdminContentController.CreateArticleDto("عنوان دیگر", "duplicate-slug", author.Id, category.Id));

        Assert.IsType<ConflictObjectResult>(result);
    }

    // ----------------------------------------------------------------- List

    [Fact]
    public async Task GetArticles_ReturnsEmptyList_WhenNoArticlesExist()
    {
        var controller = CreateController();

        var result = await controller.GetArticles();

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var json = Json(ok.Value);
        Assert.Equal(0, json.GetProperty("total").GetInt32());
        Assert.Empty(json.GetProperty("items").EnumerateArray());
    }

    [Fact]
    public async Task GetArticles_ReturnsSeededArticles()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        SeedArticle(author, category, "listed-article", ArticleStatus.Published);
        var controller = CreateController();

        var result = await controller.GetArticles();

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var json = Json(ok.Value);
        Assert.Equal(1, json.GetProperty("total").GetInt32());
        Assert.Equal("listed-article", json.GetProperty("items")[0].GetProperty("Slug").GetString());
    }

    // ------------------------------------------------------------------ Get

    [Fact]
    public async Task GetArticle_ReturnsNotFound_WhenArticleDoesNotExist()
    {
        var controller = CreateController();

        var result = await controller.GetArticle(42);

        Assert.IsType<NotFoundObjectResult>(result.Result);
    }

    [Fact]
    public async Task GetArticle_ReturnsArticle_WhenItExists()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        var article = SeedArticle(author, category);
        var controller = CreateController();

        var result = await controller.GetArticle(article.Id);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        Assert.Equal("عنوان آزمایشی", Json(ok.Value).GetProperty("Title").GetString());
    }

    // --------------------------------------------------------------- Update

    [Fact]
    public async Task UpdateArticle_ReturnsNotFound_WhenArticleDoesNotExist()
    {
        var controller = CreateController();

        var result = await controller.UpdateArticle(42, new AdminContentController.UpdateArticleDto(Title: "جدید"));

        Assert.IsType<NotFoundObjectResult>(result);
    }

    [Fact]
    public async Task UpdateArticle_UpdatesTitle()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        var article = SeedArticle(author, category);
        var controller = CreateController();

        var result = await controller.UpdateArticle(article.Id,
            new AdminContentController.UpdateArticleDto(Title: "عنوان به‌روزشده"));

        Assert.IsType<OkObjectResult>(result);
        var saved = await _db.Articles.SingleAsync(a => a.Id == article.Id);
        Assert.Equal("عنوان به‌روزشده", saved.Title);
    }

    [Fact]
    public async Task UpdateArticle_ReturnsBadRequest_WhenTitleIsAFilePath()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        var article = SeedArticle(author, category);
        var controller = CreateController();

        var result = await controller.UpdateArticle(article.Id,
            new AdminContentController.UpdateArticleDto(Title: @"C:\Users\amirFarzam\Desktop\salmandyar-main"));

        Assert.IsType<BadRequestObjectResult>(result);
        var saved = await _db.Articles.SingleAsync(a => a.Id == article.Id);
        Assert.Equal("عنوان آزمایشی", saved.Title);
    }

    // -------------------------------------------------------- Publish cycle

    [Fact]
    public async Task PublishArticle_SetsStatusToPublished()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        var article = SeedArticle(author, category);
        var controller = CreateController();

        var result = await controller.PublishArticle(article.Id);

        Assert.IsType<OkObjectResult>(result);
        var saved = await _db.Articles.SingleAsync(a => a.Id == article.Id);
        Assert.Equal(ArticleStatus.Published, saved.Status);
        Assert.NotNull(saved.PublishedAt);
    }

    [Fact]
    public async Task UnpublishArticle_SetsStatusToDraft()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        var article = SeedArticle(author, category, status: ArticleStatus.Published);
        var controller = CreateController();

        var result = await controller.UnpublishArticle(article.Id);

        Assert.IsType<OkObjectResult>(result);
        var saved = await _db.Articles.SingleAsync(a => a.Id == article.Id);
        Assert.Equal(ArticleStatus.Draft, saved.Status);
    }

    // -------------------------------------------------------------- Preview

    [Fact]
    public async Task PreviewBySlug_ReturnsNotFound_ForUnknownSlug()
    {
        var controller = CreateController();

        var result = await controller.GetArticlePreviewBySlug("does-not-exist");

        Assert.IsType<NotFoundObjectResult>(result);
    }

    [Fact]
    public async Task PreviewBySlug_ReturnsArticle_ForKnownSlug()
    {
        var author = SeedAuthor();
        var category = SeedCategory();
        SeedArticle(author, category, "previewable-article");
        var controller = CreateController();

        var result = await controller.GetArticlePreviewBySlug("previewable-article");

        var ok = Assert.IsType<OkObjectResult>(result);
        Assert.Equal("previewable-article", Json(ok.Value).GetProperty("Slug").GetString());
    }
}
