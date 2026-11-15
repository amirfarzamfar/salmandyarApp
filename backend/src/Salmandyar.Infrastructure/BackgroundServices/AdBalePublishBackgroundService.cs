using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.Services.Ads;

namespace Salmandyar.Infrastructure.BackgroundServices;

/// <summary>
/// Worker انتشار زمان‌بندی‌شده آگهی‌ها در پیام‌رسان بله (Outbox Pattern).
/// هر دقیقه رکوردهای سررسیده را پردازش می‌کند.
/// </summary>
public class AdBalePublishBackgroundService : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<AdBalePublishBackgroundService> _logger;

    public AdBalePublishBackgroundService(IServiceProvider serviceProvider, ILogger<AdBalePublishBackgroundService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("AdBalePublishBackgroundService started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _serviceProvider.CreateScope();
                var publicationService = scope.ServiceProvider.GetRequiredService<IAdPublicationService>();
                var processed = await publicationService.ProcessDuePublicationsAsync(stoppingToken);
                if (processed > 0)
                {
                    _logger.LogInformation("AdBalePublishBackgroundService processed {Count} publication(s).", processed);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred in AdBalePublishBackgroundService.");
            }

            try
            {
                await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }
}
