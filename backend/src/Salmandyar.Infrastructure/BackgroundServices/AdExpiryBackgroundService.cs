using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.Services.Ads;

namespace Salmandyar.Infrastructure.BackgroundServices;

/// <summary>
/// Worker انقضای آگهی‌های منتشرشده بر اساس تاریخ پایان اعتبار.
/// هر ۵ دقیقه اجرا می‌شود.
/// </summary>
public class AdExpiryBackgroundService : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<AdExpiryBackgroundService> _logger;

    public AdExpiryBackgroundService(IServiceProvider serviceProvider, ILogger<AdExpiryBackgroundService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("AdExpiryBackgroundService started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _serviceProvider.CreateScope();
                var listingService = scope.ServiceProvider.GetRequiredService<IAdListingService>();
                var expired = await listingService.ExpireDueListingsAsync(stoppingToken);
                if (expired > 0)
                {
                    _logger.LogInformation("AdExpiryBackgroundService expired {Count} listing(s).", expired);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred in AdExpiryBackgroundService.");
            }

            try
            {
                await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }
}
