using Salmandyar.API.Hubs;
using Salmandyar.Application;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Infrastructure;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Domain.Entities;
using System.Net;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Localization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using System.Globalization;
using Salmandyar.API.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration, builder.Environment);
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<Salmandyar.Application.Services.Notifications.IRealtimeNotificationDispatcher, SignalRRealtimeNotificationDispatcher>();
builder.Services.AddScoped<Salmandyar.Application.Services.CarePlans.ICarePlanRealtimeDispatcher, Salmandyar.API.Services.SignalRCarePlanRealtimeDispatcher>();
builder.Services.AddScoped<Salmandyar.Application.Services.Ads.IAdMarketplaceRealtimeDispatcher, Salmandyar.API.Services.AdMarketplaceRealtimeDispatcher>();
builder.Services.AddSingleton<Salmandyar.Application.Services.Users.IUserPresenceTracker, UserPresenceTracker>();
builder.Services.AddScoped<Salmandyar.API.Services.Media.MediaStorageService>();
builder.Services.AddScoped<Salmandyar.API.Services.Media.MediaUsageService>();
builder.Services.AddScoped<Salmandyar.API.Services.Media.MediaService>();
builder.Services.AddScoped<Salmandyar.API.Services.Media.MediaDeduplicationService>();
builder.Services.AddScoped<Salmandyar.API.Services.Media.MediaMigrationService>();
builder.Services.AddSingleton<Salmandyar.API.Services.Media.MediaTokenService>();
builder.Services.AddHealthChecks();
builder.Services.AddProblemDetails();
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services.AddLocalization(options => options.ResourcesPath = "Resources");
builder.Services.Configure<FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = PatientProfileDocumentStorage.MaxUploadBytes;
});
builder.Services.AddControllers(options =>
{
    var provider = options.ModelBindingMessageProvider;
    provider.SetValueIsInvalidAccessor(fieldName => $"مقدار وارد شده برای {fieldName} نامعتبر است");
    provider.SetValueMustBeANumberAccessor(fieldName => $"مقدار وارد شده برای {fieldName} باید عدد باشد");
    provider.SetAttemptedValueIsInvalidAccessor((value, fieldName) => $"مقدار '{value}' برای {fieldName} نامعتبر است");
    provider.SetMissingBindRequiredValueAccessor(fieldName => $"فیلد {fieldName} الزامی است");
    provider.SetMissingKeyOrValueAccessor(() => "مقدار الزامی وارد نشده است");
    provider.SetValueMustNotBeNullAccessor(fieldName => $"فیلد {fieldName} نباید خالی باشد");
    provider.SetUnknownValueIsInvalidAccessor(fieldName => $"مقدار وارد شده برای {fieldName} نامعتبر است");
    provider.SetNonPropertyUnknownValueIsInvalidAccessor(() => "مقدار نامعتبر است");
    provider.SetNonPropertyValueMustBeANumberAccessor(() => "مقدار وارد شده باید عدد باشد");
    provider.SetNonPropertyAttemptedValueIsInvalidAccessor(value => $"مقدار '{value}' نامعتبر است");
})
.AddJsonOptions(options =>
{
    options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    options.JsonSerializerOptions.DictionaryKeyPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
    options.JsonSerializerOptions.NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.AllowReadingFromString;
    options.JsonSerializerOptions.DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull;
    options.JsonSerializerOptions.MaxDepth = 64;
})
.AddDataAnnotationsLocalization();

builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.InvalidModelStateResponseFactory = context =>
    {
        var errors = context.ModelState
            .Where(x => x.Value is { Errors.Count: > 0 })
            .ToDictionary(
                x => x.Key,
                x => x.Value!.Errors.Select(e => ToPersianModelError(e.ErrorMessage, x.Key)).ToArray());

        return new BadRequestObjectResult(new
        {
            error = "اطلاعات ارسالی نامعتبر است",
            errors
        });
    };
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddSignalR();

const string corsPolicyName = "AllowNextApp";
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();

builder.Services.AddCors(options =>
{
    options.AddPolicy(name: corsPolicyName,
        policy =>
        {
            var origins = (allowedOrigins is { Length: > 0 }
                ? allowedOrigins
                : builder.Environment.IsDevelopment()
                    ? ["http://localhost:3000", "http://localhost:3001"]
                    : [])
                .Select(origin => origin.Trim().TrimEnd('/'))
                .Where(origin => !string.IsNullOrWhiteSpace(origin))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToArray();

            if (origins.Length > 0)
            {
                policy.WithOrigins(origins)
                      .AllowAnyHeader()
                      .AllowAnyMethod()
                      .AllowCredentials();
            }
        });
});

var app = builder.Build();
var logger = app.Services.GetRequiredService<ILogger<Program>>();
var enableHttpsRedirection = builder.Configuration.GetValue("Networking:EnableHttpsRedirection", !app.Environment.IsDevelopment());

var supportedCultures = new[]
{
    new CultureInfo("fa-IR"),
    new CultureInfo("en-US")
};

app.UseRequestLocalization(new RequestLocalizationOptions
{
    DefaultRequestCulture = new RequestCulture("fa-IR"),
    SupportedCultures = supportedCultures,
    SupportedUICultures = supportedCultures
});

app.UseExceptionHandler(exceptionHandlerApp =>
{
    exceptionHandlerApp.Run(async context =>
    {
        var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;
        if (exception != null && exception is not (OrganizationAccessDeniedException
                or SubscriptionCapacityExceededException
                or KeyNotFoundException
                or InvalidOperationException))
        {
            logger.LogError(exception, "Unhandled exception occurred while processing request {Path}", context.Request.Path);
        }

        var (statusCode, message) = exception switch
        {
            OrganizationAccessDeniedException => (HttpStatusCode.Forbidden, exception.Message),
            SubscriptionCapacityExceededException => (HttpStatusCode.Conflict, exception.Message),
            KeyNotFoundException => (HttpStatusCode.NotFound, exception.Message),
            InvalidOperationException => (HttpStatusCode.BadRequest, exception.Message),
            _ => (HttpStatusCode.InternalServerError,
                builder.Environment.IsDevelopment() && exception != null
                    ? exception.Message
                    : "خطای داخلی سرور رخ داده است.")
        };

        context.Response.StatusCode = (int)statusCode;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(new { error = message });
    });
});

await ApplyStartupDatabaseTasksAsync(app, builder.Configuration, builder.Environment, logger);

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseForwardedHeaders();

if (enableHttpsRedirection)
{
    app.UseHttpsRedirection();
}

app.UseStaticFiles(CreatePublicUploadsStaticFileOptions(app.Environment));

app.UseRouting();

app.UseCors(corsPolicyName);

app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health").AllowAnonymous();
app.MapControllers();
app.MapHub<ServiceHub>("/serviceHub").RequireCors(corsPolicyName);
app.MapHub<NotificationHub>("/notificationHub").RequireCors(corsPolicyName);
app.MapHub<AdChatHub>("/adChatHub").RequireCors(corsPolicyName);

app.Run();

/// <summary>
/// تنظیمات سرو فایل‌های استاتیک عمومی:
/// ۱) مسیرهای مدارک محرمانه (<c>/uploads/patient-profiles</c> و <c>/uploads/caregiver-profiles</c>)
///    توسط <see cref="PublicUploadsFileProvider"/> پنهان می‌شوند و درخواست آن‌ها به Endpoint امن می‌رسد.
/// ۲) تصاویر عمومی محتوا و کاور آکادمی با نام فایل تغییرناپذیر (GUID) ذخیره می‌شوند، پس
///    کش طولانی‌مدت HTTP برای آن‌ها امن و بهینه است.
/// </summary>
static StaticFileOptions CreatePublicUploadsStaticFileOptions(IWebHostEnvironment env)
{
    var webRootPath = string.IsNullOrWhiteSpace(env.WebRootPath)
        ? Path.Combine(env.ContentRootPath, "wwwroot")
        : env.WebRootPath;

    return new StaticFileOptions
    {
        FileProvider = new PublicUploadsFileProvider(new PhysicalFileProvider(webRootPath)),
        OnPrepareResponse = static ctx =>
        {
            var path = ctx.Context.Request.Path.Value ?? string.Empty;
            if (path.StartsWith("/uploads/content/", StringComparison.OrdinalIgnoreCase) ||
                path.StartsWith("/uploads/academy/", StringComparison.OrdinalIgnoreCase))
            {
                // نام فایل‌ها شامل GUID است و هرگز بازنویسی نمی‌شوند ⇒ immutable.
                ctx.Context.Response.Headers["Cache-Control"] = "public, max-age=31536000, immutable";
            }
        }
    };
}

static string ToPersianModelError(string message, string fieldName)
{
    if (string.IsNullOrWhiteSpace(message)) return "مقدار نامعتبر است";

    if (message.Contains("A non-empty request body is required", StringComparison.OrdinalIgnoreCase))
        return "بدنه درخواست نباید خالی باشد";

    if (message.Contains("The JSON value could not be converted", StringComparison.OrdinalIgnoreCase) ||
        message.Contains("could not be converted", StringComparison.OrdinalIgnoreCase))
        return "نوع یا فرمت مقدار ارسالی صحیح نیست";

    if (message.Contains("is required", StringComparison.OrdinalIgnoreCase))
        return $"فیلد {fieldName} الزامی است";

    if (message.Contains("must be a number", StringComparison.OrdinalIgnoreCase))
        return $"فیلد {fieldName} باید عدد باشد";

    return message;
}

static async Task ApplyStartupDatabaseTasksAsync(
    WebApplication app,
    IConfiguration configuration,
    IHostEnvironment environment,
    ILogger logger)
{
    var applyMigrations = configuration.GetValue("Database:ApplyMigrationsOnStartup", environment.IsDevelopment());
    var seedRoles = configuration.GetValue("Database:SeedRolesOnStartup", environment.IsDevelopment());
    var seedAdminUser = configuration.GetValue("Database:SeedAdminUserOnStartup", environment.IsDevelopment());
    var seedServiceDefinitions = configuration.GetValue("Database:SeedServiceDefinitionsOnStartup", true);
    var seedSampleData = configuration.GetValue("Database:SeedSampleDataOnStartup", environment.IsDevelopment());

    if (!applyMigrations && !seedRoles && !seedAdminUser && !seedServiceDefinitions && !seedSampleData)
    {
        logger.LogInformation("Automatic database startup tasks are disabled for environment {EnvironmentName}.", environment.EnvironmentName);
        return;
    }

    using var scope = app.Services.CreateScope();
    var services = scope.ServiceProvider;

    try
    {
        var dbContext = services.GetRequiredService<ApplicationDbContext>();
        var userManager = services.GetRequiredService<UserManager<User>>();
        var roleManager = services.GetRequiredService<RoleManager<IdentityRole>>();

        if (applyMigrations)
        {
            await dbContext.Database.MigrateAsync();
        }

        await DbInitializer.SeedAsync(
            dbContext,
            userManager,
            roleManager,
            seedRoles,
            seedAdminUser,
            seedServiceDefinitions,
            seedSampleData,
            new SeedAdminUserOptions(
                configuration["Database:AdminUser:Email"],
                configuration["Database:AdminUser:PhoneNumber"],
                configuration["Database:AdminUser:Password"],
                configuration["Database:AdminUser:FirstName"],
                configuration["Database:AdminUser:LastName"]));
    }
    catch (Exception ex)
    {
        logger.LogCritical(ex, "An error occurred while applying startup database tasks.");
        throw;
    }
}
