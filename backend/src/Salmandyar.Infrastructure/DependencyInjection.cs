using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;
using System.Security.Claims;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Common.Interfaces.Authentication;
using Salmandyar.Application.Common.Interfaces.Identity;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities;
using Salmandyar.Application.Services.ServiceCatalog;
using Salmandyar.Infrastructure.Services;
using Salmandyar.Infrastructure.Identity;
using Salmandyar.Infrastructure.Authentication;
using Salmandyar.Infrastructure.Services.Notifications;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Infrastructure.Persistence;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Infrastructure.Services.Settings;
using Salmandyar.Application.Services.Assignments;
using Salmandyar.Infrastructure.Services.Assignments;
using Salmandyar.Application.Services.Users;
using Salmandyar.Infrastructure.Services.Users;
using Salmandyar.Application.Services.Assessments;
using Salmandyar.Infrastructure.Services.Assessments;
using Salmandyar.Application.Services.UserEvaluations;
using Salmandyar.Infrastructure.Services.UserEvaluations;
using Salmandyar.Application.Services.Medications;
using Salmandyar.Infrastructure.Services.Medications;
using Salmandyar.Application.Services.CaregiverProfiles;
using Salmandyar.Infrastructure.Services.CaregiverProfiles;
using Salmandyar.Application.Services.HomeCare;
using Salmandyar.Infrastructure.Services.HomeCare;
using Salmandyar.Application.Services.GuestRequests;
using Salmandyar.Infrastructure.Services.GuestRequests;
using Salmandyar.Application.Services.PatientServices;
using Salmandyar.Infrastructure.Services.PatientServices;
using Salmandyar.Application.Services.Contracts;
using Salmandyar.Infrastructure.Services.Contracts;
using Salmandyar.Application.Services.Academy;
using Salmandyar.Infrastructure.Services.Academy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Infrastructure.MultiTenancy;
using Salmandyar.Infrastructure.MultiTenancy.Services;

namespace Salmandyar.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException("Connection string 'DefaultConnection' is not configured.");
        }

        if (!environment.IsDevelopment() && connectionString.Contains("REPLACE_ME", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Production connection string must be provided via secure configuration.");
        }

        var jwtSecret = configuration["JwtSettings:Secret"];
        if (string.IsNullOrWhiteSpace(jwtSecret))
        {
            throw new InvalidOperationException("JwtSettings:Secret is not configured.");
        }

        if (jwtSecret.Length < 32)
        {
            throw new InvalidOperationException("JwtSettings:Secret must be at least 32 characters long.");
        }

        if (!environment.IsDevelopment() && jwtSecret.Contains("REPLACE_WITH_ENV_SECRET", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Production JWT secret must be provided via secure configuration.");
        }

        services.AddDbContext<ApplicationDbContext>(options =>
            options.UseNpgsql(connectionString));
        services.AddHttpClient();

        // ==================== Multi-Tenancy (پلتفرم چندسازمانی SaaS) ====================
        services.AddScoped<ITenantContext, CurrentTenantContext>();
        services.AddSingleton<ICarePlanSystemScope, Salmandyar.Infrastructure.MultiTenancy.AmbientCarePlanSystemScope>();
        services.AddScoped<IOrganizationAccessGuard, OrganizationAccessGuard>();
        services.AddScoped<IOrganizationMembershipResolver, OrganizationMembershipResolver>();
        services.AddScoped<IOrganizationProvisioner, OrganizationProvisioner>();
        services.AddScoped<OrganizationUsageCalculator>();

        services.AddScoped<IOrganizationAuditService, OrganizationAuditService>();
        services.AddScoped<ISidebarEntitlementService, SidebarEntitlementService>();
        services.AddScoped<IOrganizationRoleService, OrganizationRoleService>();
        services.AddScoped<IOrganizationService, OrganizationService>();
        services.AddScoped<IOrganizationMemberService, OrganizationMemberService>();
        services.AddScoped<ISubscriptionPlanService, SubscriptionPlanService>();
        services.AddScoped<IOrganizationFinanceService, OrganizationFinanceService>();
        services.AddScoped<IOrganizationSubscriptionService, OrganizationSubscriptionService>();
        services.AddScoped<IOrganizationSubscriptionRequestService, OrganizationSubscriptionRequestService>();
        services.AddScoped<IGlobalDirectoryService, GlobalDirectoryService>();
        services.AddScoped<IOrganizationManagerDirectoryService, OrganizationManagerDirectoryService>();
        services.AddScoped<ITenantService, TenantService>();

        services.AddIdentity<User, IdentityRole>(options =>
        {
            options.Password.RequiredLength = 8;
            options.Password.RequireDigit = true;
            options.Password.RequireLowercase = true;
            options.Password.RequireUppercase = false;
            options.Password.RequireNonAlphanumeric = false;
            options.User.RequireUniqueEmail = false;
            options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            options.Lockout.MaxFailedAccessAttempts = 5;
            options.Lockout.AllowedForNewUsers = true;
        })
            .AddEntityFrameworkStores<ApplicationDbContext>()
            .AddDefaultTokenProviders()
            .AddErrorDescriber<PersianIdentityErrorDescriber>();

        services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddScoped<IIdentityService, IdentityService>();
        services.AddScoped<IOtpLoginChallengeStore, OtpLoginChallengeStore>();
        services.AddScoped<IPasswordResetChallengeStore, PasswordResetChallengeStore>();
        services.AddScoped<IPatientService, PatientService>();
        services.AddScoped<Salmandyar.Application.Services.ILabService, LabService>();
        services.AddScoped<Salmandyar.Application.Services.PatientSelfServiceAccess.IPatientSelfServiceAccessService, PatientSelfServiceAccessService>();
        services.AddScoped<IServiceCatalogService, ServiceCatalogService>();
        services.AddScoped<Salmandyar.Application.Services.ReportConfig.IReportConfigurationService, Salmandyar.Infrastructure.Services.ReportConfigurationService>();
        services.AddScoped<Salmandyar.Application.Services.NursingReports.INursingReportService, Salmandyar.Infrastructure.Services.NursingReportService>();
        
        // User Management
        services.AddScoped<IUserManagementService, UserManagementService>();
        services.AddScoped<IAuditLogService, AuditLogService>();

        // Settings
        services.AddScoped<INotificationSettingsService, NotificationSettingsService>();
        services.AddScoped<IOtpLoginSettingsService, OtpLoginSettingsService>();
        services.AddScoped<IPasswordResetSettingsService, PasswordResetSettingsService>();
        services.AddScoped<IMedicationAlertSettingsService, MedicationAlertSettingsService>();
        services.AddScoped<ISocialLinksSettingsService, SocialLinksSettingsService>();
        services.AddScoped<IMarketplaceSettingsService, MarketplaceSettingsService>();

        // Assignments
        services.AddScoped<ICareAssignmentService, CareAssignmentService>();

        // Assessment Module
        services.AddScoped<IAssessmentService, AssessmentService>();
        services.AddScoped<IMatchingService, MatchingService>();
        services.AddScoped<IAssessmentAssignmentService, AssessmentAssignmentService>();
        services.AddScoped<IAssessmentReportService, AssessmentReportService>();

        // User Evaluation Module
        services.AddScoped<IUserEvaluationService, UserEvaluationService>();
        services.AddScoped<IUserEvaluationAssignmentService, UserEvaluationAssignmentService>();
        services.AddScoped<IPatientProfileService, PatientProfileService>();
        services.AddScoped<ICaregiverProfileService, CaregiverProfileService>();
        services.AddScoped<IHomeCareRequestService, HomeCareRequestService>();
        services.AddScoped<IGuestServiceRequestService, GuestServiceRequestService>();

        // Notifications
        services.AddScoped<INotificationService, LoggerNotificationService>();
        services.AddScoped<IRealtimeNotificationDispatcher, NoopRealtimeNotificationDispatcher>();
        services.AddScoped<IUserNotificationService, UserNotificationService>();

        // SMS Notification Module (مدیریت اعلان‌های پیامکی)
        services.AddScoped<ISmsNotificationService, SmsNotificationService>();
        services.AddScoped<ISmsNotificationDispatcher, SmsNotificationDispatcher>();
        services.AddScoped<IBaleNotificationService, BaleNotificationService>();

        // Medications
        services.AddScoped<IMedicationService, MedicationService>();
        services.AddScoped<IMedicationNotificationDispatcher, MedicationNotificationDispatcher>();
        services.AddScoped<IMedicationNotificationComposer, MedicationNotificationComposer>();
        services.AddScoped<IMedicationNotificationBatchingService, MedicationNotificationBatchingService>();

        // Patient Service Management
        services.AddScoped<IPatientServiceManagementService, PatientServiceManagementService>();
        services.AddScoped<IServiceNotificationDispatcher, ServiceNotificationDispatcher>();
        services.AddScoped<IServiceNotificationComposer, ServiceNotificationComposer>();
        services.AddScoped<IServiceNotificationTemplateService, ServiceNotificationTemplateService>();

        // Collaboration Contracts Module
        services.AddScoped<IContractService, ContractService>();
        services.AddSingleton<IContractContentHasher, ContractContentHasher>();
        services.AddSingleton<IContractPlaceholderRenderer, ContractPlaceholderRenderer>();

        // Salmandyar Academy Module
        services.AddScoped<IAcademyService, AcademyService>();
        services.AddScoped<IAcademyProgressService, AcademyProgressService>();
        services.AddScoped<IAcademyReportService, AcademyReportService>();

        // Ads / Requirements Module (مدیریت نیازمندی‌ها)
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdCategoryService, Salmandyar.Infrastructure.Services.Ads.AdCategoryService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdListingService, Salmandyar.Infrastructure.Services.Ads.AdListingService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdPublicService, Salmandyar.Infrastructure.Services.Ads.AdPublicService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdContactRequestService, Salmandyar.Infrastructure.Services.Ads.AdContactRequestService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdPublicationService, Salmandyar.Infrastructure.Services.Ads.AdPublicationService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdBaleSettingsService, Salmandyar.Infrastructure.Services.Ads.AdBaleSettingsService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdBaleTemplateService, Salmandyar.Infrastructure.Services.Ads.AdBaleTemplateService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdDashboardService, Salmandyar.Infrastructure.Services.Ads.AdDashboardService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdBaleClient, Salmandyar.Infrastructure.Services.Ads.AdBaleClient>();
        services.AddSingleton<Salmandyar.Application.Services.Ads.IAdBaleMessageComposer, Salmandyar.Infrastructure.Services.Ads.AdBaleMessageComposer>();

        // Ad Marketplace (درخواست و گفت‌وگوی داخلی آگهی — کاملاً مستقل از AdContactRequest)
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdMarketplaceRequestService, Salmandyar.Infrastructure.Services.Ads.AdMarketplaceRequestService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdMarketplaceChatService, Salmandyar.Infrastructure.Services.Ads.AdMarketplaceChatService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdMarketplaceAdminService, Salmandyar.Infrastructure.Services.Ads.AdMarketplaceAdminService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdMarketplaceMonitorService, Salmandyar.Infrastructure.Services.Ads.AdMarketplaceMonitorService>();
        services.AddScoped<Salmandyar.Application.Services.Ads.IAdMarketplaceSettingsService, Salmandyar.Infrastructure.Services.Ads.AdMarketplaceSettingsService>();

        // SEO Module (مدیریت ریدایرکت داخلی)
        services.AddScoped<Salmandyar.Application.Services.Seo.ISeoRedirectService, Salmandyar.Infrastructure.Services.Seo.SeoRedirectService>();

        // Marketplace Module (یار بازار)
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceCategoryService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceCategoryService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceProviderService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceProviderService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IServiceListingService, Salmandyar.Infrastructure.Services.Marketplace.ServiceListingService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceRequestService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceRequestService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceMatchingService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceMatchingService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplacePublicService, Salmandyar.Infrastructure.Services.Marketplace.MarketplacePublicService>();

        // Marketplace Operations Module (فاز ۲: پیشنهاد، رزرو، تقویم، اجرا، ارزیابی، شکایت، پشتیبانی، جایگزینی)
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceProposalService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceProposalService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceBookingService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceBookingService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IProviderAvailabilityService, Salmandyar.Infrastructure.Services.Marketplace.ProviderAvailabilityService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IServiceExecutionService, Salmandyar.Infrastructure.Services.Marketplace.ServiceExecutionService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IServiceReviewService, Salmandyar.Infrastructure.Services.Marketplace.ServiceReviewService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceComplaintService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceComplaintService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceSupportService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceSupportService>();
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IProviderReplacementService, Salmandyar.Infrastructure.Services.Marketplace.ProviderReplacementService>();

        // Marketplace Care Integration (فاز ۳: اتصال رزرو به پرونده/برنامه/وظایف، تخصیص پرستار، گزارش، نظارت، خانواده)
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceCareIntegrationService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceCareIntegrationService>();

        // Marketplace Business & Monetization (فاز ۴: کمیسیون، پرداخت، تسویه، اشتراک ارائه‌دهنده، قرارداد، گزارش تجاری)
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceBusinessService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceBusinessService>();

        // Marketplace Intelligence (فاز ۵: تطبیق هوشمند، تقاضای جغرافیایی، ظرفیت، قیمت، عملکرد، گسترش)
        services.AddScoped<Salmandyar.Application.Services.Marketplace.IMarketplaceIntelligenceService, Salmandyar.Infrastructure.Services.Marketplace.MarketplaceIntelligenceService>();

        // Care Plan Module (ماژول برنامه مراقبتی)
        services.AddScoped<Salmandyar.Application.Services.CarePlans.ICarePlanService, Salmandyar.Infrastructure.Services.CarePlans.CarePlanService>();
        services.AddScoped<Salmandyar.Application.Services.CarePlans.ICareTaskService, Salmandyar.Infrastructure.Services.CarePlans.CareTaskService>();
        services.AddScoped<Salmandyar.Application.Services.CarePlans.ICareActionCategoryService, Salmandyar.Infrastructure.Services.CarePlans.CareActionCategoryService>();
        services.AddScoped<Salmandyar.Application.Services.CarePlans.ICarePlanMedicationService, Salmandyar.Infrastructure.Services.CarePlans.CarePlanMedicationService>();
        services.AddScoped<Salmandyar.Application.Services.CarePlans.ICarePlanVitalMonitorService, Salmandyar.Infrastructure.Services.CarePlans.CarePlanVitalMonitorService>();
        services.AddScoped<Salmandyar.Application.Services.CarePlans.ICarePlanDashboardService, Salmandyar.Infrastructure.Services.CarePlans.CarePlanDashboardService>();
        services.AddScoped<Salmandyar.Application.Services.CarePlans.IPortalCarePlanService, Salmandyar.Infrastructure.Services.CarePlans.PortalCarePlanService>();

        // Intelligent Care Planning (بانک اقدامات، کتابخانه تمپلیت، موتور پیشنهاددهنده هوشمند)
        services.AddScoped<Salmandyar.Application.Services.CarePlans.ICareActionDefinitionService, Salmandyar.Infrastructure.Services.CarePlans.CareActionDefinitionService>();
        services.AddScoped<Salmandyar.Application.Services.CarePlans.ICarePlanTemplateService, Salmandyar.Infrastructure.Services.CarePlans.CarePlanTemplateService>();
        services.AddScoped<Salmandyar.Application.Services.CarePlans.ICareRecommendationService, Salmandyar.Infrastructure.Services.CarePlans.CareRecommendationService>();

        // Patient Alert & Notification Center (مرکز مدیریت هشدار و ارتباطات بیمار)
        services.AddScoped<Salmandyar.Application.Services.Alerting.IAlertRuleResolver, Salmandyar.Infrastructure.Services.Alerting.AlertRuleResolver>();
        services.AddScoped<Salmandyar.Application.Services.Alerting.IAlertMessageRenderer, Salmandyar.Application.Services.Alerting.AlertMessageRenderer>();
        services.AddScoped<Salmandyar.Application.Services.Alerting.IAlertEvaluationService, Salmandyar.Infrastructure.Services.Alerting.AlertEvaluationService>();
        services.AddScoped<Salmandyar.Application.Services.Alerting.IPatientAlertCenterService, Salmandyar.Infrastructure.Services.Alerting.PatientAlertCenterService>();
        services.AddScoped<Salmandyar.Application.Services.Alerting.IAlertTemplateLibraryService, Salmandyar.Infrastructure.Services.Alerting.AlertTemplateLibraryService>();
        services.AddScoped<Salmandyar.Application.Services.Alerting.IPatientFamilyMessageService, Salmandyar.Infrastructure.Services.Alerting.PatientFamilyMessageService>();
        services.AddScoped<Salmandyar.Application.Services.Alerting.IAlertEscalationService, Salmandyar.Infrastructure.Services.Alerting.AlertEscalationService>();
        services.AddScoped<Salmandyar.Infrastructure.Services.Alerting.AlertNotificationQueue>();

        // Background Services
        services.AddHostedService<Salmandyar.Infrastructure.BackgroundServices.ReminderBackgroundService>();
        services.AddHostedService<Salmandyar.Infrastructure.BackgroundServices.MedicationBackgroundService>();
        services.AddHostedService<Salmandyar.Infrastructure.BackgroundServices.AdBalePublishBackgroundService>();
        services.AddHostedService<Salmandyar.Infrastructure.BackgroundServices.AdExpiryBackgroundService>();
        services.AddHostedService<Salmandyar.Infrastructure.BackgroundServices.CarePlanTaskSchedulerService>();
        services.AddHostedService<Salmandyar.Infrastructure.Services.Alerting.NotificationOutboxBackgroundService>();

        services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = configuration["JwtSettings:Issuer"],
                ValidAudience = configuration["JwtSettings:Audience"],
                ClockSkew = TimeSpan.FromMinutes(2),
                IssuerSigningKey = new SymmetricSecurityKey(
                    Encoding.UTF8.GetBytes(jwtSecret))
            };

            options.Events = new JwtBearerEvents
            {
                OnTokenValidated = async context =>
                {
                    var userId = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                    var tokenSecurityStamp = context.Principal?.FindFirstValue(JwtTokenGenerator.SecurityStampClaimType);

                    if (string.IsNullOrWhiteSpace(userId) || string.IsNullOrWhiteSpace(tokenSecurityStamp))
                    {
                        context.Fail("توکن نامعتبر است.");
                        return;
                    }

                    var userManager = context.HttpContext.RequestServices.GetRequiredService<UserManager<User>>();
                    var user = await userManager.FindByIdAsync(userId);
                    if (user == null || !user.IsActive)
                    {
                        context.Fail("نشست کاربری معتبر نیست.");
                        return;
                    }

                    var currentSecurityStamp = await userManager.GetSecurityStampAsync(user);
                    if (!string.Equals(currentSecurityStamp, tokenSecurityStamp, StringComparison.Ordinal))
                    {
                        context.Fail("نشست کاربری منقضی شده است.");
                    }
                },
                OnMessageReceived = context =>
                {
                    var accessToken = context.Request.Query["access_token"];
                    var path = context.HttpContext.Request.Path;
                    if (!string.IsNullOrWhiteSpace(accessToken) &&
                        (path.StartsWithSegments("/notificationHub") ||
                         path.StartsWithSegments("/serviceHub") ||
                         path.StartsWithSegments("/adChatHub")))
                    {
                        context.Token = accessToken;
                    }
                    return Task.CompletedTask;
                }
            };
        });

        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder()
                .RequireAuthenticatedUser()
                .Build());

        return services;
    }
}
