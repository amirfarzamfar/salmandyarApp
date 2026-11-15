using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.Services.Ads;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// کلاینت Bot API بله. آدرس پیش‌فرض: https://tapi.bale.ai/bot{token}/{method}
/// این سرویس فقط از Endpoint های مستند (getMe, sendMessage, sendPhoto) استفاده می‌کند.
/// </summary>
public class AdBaleClient : IAdBaleClient
{
    private const string BaseUrl = "https://tapi.bale.ai";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<AdBaleClient> _logger;

    public AdBaleClient(IHttpClientFactory httpClientFactory, ILogger<AdBaleClient> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public async Task<AdBaleBotInfo> GetMeAsync(string botToken, CancellationToken cancellationToken = default)
    {
        var result = new AdBaleBotInfo();
        try
        {
            var (ok, doc, error) = await PostAsync(botToken, "getMe", new Dictionary<string, object?>(), cancellationToken);
            if (!ok || doc == null)
            {
                result.Error = error ?? "پاسخ نامعتبر از بله";
                return result;
            }

            using (doc)
            {
                var root = doc.RootElement;
                if (root.TryGetProperty("ok", out var okProp) && !okProp.GetBoolean())
                {
                    result.Error = root.TryGetProperty("description", out var d) ? d.GetString() : "خطای نامشخص بله";
                    return result;
                }

                var bot = root.TryGetProperty("result", out var r) ? r : root;
                result.Success = true;
                result.BotId = bot.TryGetProperty("id", out var id) ? id.GetInt64() : null;
                result.FirstName = bot.TryGetProperty("first_name", out var fn) ? fn.GetString() : null;
                result.Username = bot.TryGetProperty("username", out var un) ? un.GetString() : null;
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Bale GetMe request failed.");
            result.Error = "خطا در ارتباط با سرویس بله";
        }

        return result;
    }

    public Task<AdBaleSendResult> SendMessageAsync(string botToken, string chatId, string text, CancellationToken cancellationToken = default)
    {
        var payload = new Dictionary<string, object?>
        {
            ["chat_id"] = chatId,
            ["text"] = text ?? string.Empty
        };
        return SendAsync(botToken, "sendMessage", payload, cancellationToken);
    }

    public Task<AdBaleSendResult> SendPhotoAsync(string botToken, string chatId, string photoUrl, string? caption, CancellationToken cancellationToken = default)
    {
        var payload = new Dictionary<string, object?>
        {
            ["chat_id"] = chatId,
            ["photo"] = photoUrl
        };
        if (!string.IsNullOrWhiteSpace(caption))
        {
            payload["caption"] = caption;
        }

        return SendAsync(botToken, "sendPhoto", payload, cancellationToken);
    }

    private async Task<AdBaleSendResult> SendAsync(string botToken, string method, Dictionary<string, object?> payload, CancellationToken cancellationToken)
    {
        var result = new AdBaleSendResult();
        try
        {
            var (ok, doc, error) = await PostAsync(botToken, method, payload, cancellationToken);
            if (!ok || doc == null)
            {
                result.Error = error ?? "ارسال ناموفق بود";
                result.IsTransient = true;
                return result;
            }

            using (doc)
            {
                var root = doc.RootElement;
                var isOk = !root.TryGetProperty("ok", out var okProp) || okProp.GetBoolean();
                if (!isOk)
                {
                    result.Error = root.TryGetProperty("description", out var d) ? d.GetString() : "خطای نامشخص بله";
                    if (root.TryGetProperty("error_code", out var code) && code.ValueKind == JsonValueKind.Number)
                    {
                        var errorCode = code.GetInt32();
                        // 429 = محدودیت نرخ، 5xx = خطای موقتی سرور
                        result.IsTransient = errorCode == 429 || errorCode >= 500;
                    }
                    return result;
                }

                result.Success = true;
                if (root.TryGetProperty("result", out var r) && r.TryGetProperty("message_id", out var mid))
                {
                    result.ExternalMessageId = mid.ValueKind == JsonValueKind.Number
                        ? mid.GetInt64().ToString()
                        : mid.GetString();
                }
            }
        }
        catch (TaskCanceledException)
        {
            result.Error = "اتصال با بله زمان‌بر شد";
            result.IsTransient = true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Bale {Method} request failed.", method);
            result.Error = "خطا در ارتباط با سرویس بله";
            result.IsTransient = true;
        }

        return result;
    }

    private async Task<(bool Ok, JsonDocument? Doc, string? Error)> PostAsync(string botToken, string method, Dictionary<string, object?> payload, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(botToken))
        {
            return (false, null, "توکن ربات بله تنظیم نشده است.");
        }

        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(20);

        var url = $"{BaseUrl}/bot{botToken}/{method}";
        using var response = await client.PostAsJsonAsync(url, payload, cancellationToken);
        var content = await response.Content.ReadAsStringAsync(cancellationToken);

        if (string.IsNullOrWhiteSpace(content))
        {
            return (false, null, $"پاسخ خالی از سرویس بله (کد {(int)response.StatusCode})");
        }

        try
        {
            var doc = JsonDocument.Parse(content);
            if (!response.IsSuccessStatusCode)
            {
                var desc = doc.RootElement.TryGetProperty("description", out var d) ? d.GetString() : null;
                return (false, null, desc ?? $"خطای HTTP {(int)response.StatusCode} از بله");
            }

            return (true, doc, null);
        }
        catch (JsonException)
        {
            return (false, null, "پاسخ بله قابل تفسیر نبود");
        }
    }
}
