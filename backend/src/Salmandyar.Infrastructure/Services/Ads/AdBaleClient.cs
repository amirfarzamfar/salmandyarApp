using System.Globalization;
using System.Net.Http.Json;
using System.Text;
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
        return SendWithFallbackAsync(botToken, "sendMessage", chatId, candidateId => new Dictionary<string, object?>
        {
            ["chat_id"] = candidateId,
            ["text"] = text ?? string.Empty
        }, cancellationToken);
    }

    public Task<AdBaleSendResult> SendPhotoAsync(string botToken, string chatId, string photoUrl, string? caption, CancellationToken cancellationToken = default)
    {
        return SendWithFallbackAsync(botToken, "sendPhoto", chatId, candidateId =>
        {
            var payload = new Dictionary<string, object?>
            {
                ["chat_id"] = candidateId,
                ["photo"] = photoUrl
            };
            if (!string.IsNullOrWhiteSpace(caption))
            {
                payload["caption"] = caption;
            }

            return payload;
        }, cancellationToken);
    }

    /// <summary>
    /// ارسال با آزمودن چند شکل از شناسه‌ی مقصد. بله برخلاف تلگرام گاهی شناسه‌ی عددی را
    /// فقط با پیشوند خاص (-100&lt;id&gt; یا -&lt;id&gt;) می‌پذیرد؛ اگر شکل اول با خطای
    /// «no such group or user» رد شود، سایر اشکال به‌ترتیب امتحان می‌شوند.
    /// </summary>
    private async Task<AdBaleSendResult> SendWithFallbackAsync(
        string botToken,
        string method,
        string chatId,
        Func<object, Dictionary<string, object?>> payloadFactory,
        CancellationToken cancellationToken)
    {
        var candidates = ChatIdCandidates(chatId);
        AdBaleSendResult last = new() { Error = "ارسال ناموفق بود" };

        for (var index = 0; index < candidates.Count; index++)
        {
            var result = await SendAsync(botToken, method, payloadFactory(candidates[index]), cancellationToken);
            if (result.Success)
            {
                return result;
            }

            last = result;
            var hasMoreCandidates = index < candidates.Count - 1;
            if (!hasMoreCandidates || result.IsTransient || !IsChatResolutionError(result.Error))
            {
                return result;
            }

            _logger.LogWarning(
                "Bale {Method} rejected chat_id {ChatId}; retrying with an alternate identifier form.",
                method, candidates[index]);
        }

        return last;
    }

    /// <summary>
    /// آماده‌سازی مقدار chat_id برای Bot API بله.
    /// شناسه عددی (مثل -100123456789) باید به‌صورت عدد JSON ارسال شود؛ ارسال آن به شکل رشته
    /// باعث خطای «Bad Request: no such group or user» می‌شود. یوزرنیم غیرعددی به‌صورت رشته (با @) ارسال می‌شود.
    /// </summary>
    internal static object ChatIdValue(string? chatId)
    {
        var value = NormalizeChatId(chatId);

        if (long.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var numericId))
        {
            return numericId;
        }

        if (value.Length > 0 && !value.StartsWith('@'))
        {
            // یوزرنیم عمومی بله باید با @ شروع شود.
            value = "@" + value;
        }

        return value;
    }

    /// <summary>
    /// تولید فهرست شکل‌های ممکن شناسه‌ی مقصد برای آزمودن به‌ترتیب اولویت.
    /// برای شناسه‌های عددی، هم شکل ثبت‌شده و هم حالت‌های کانال/سوپرگروه (-100...) و گروه ساده و مثبت بررسی می‌شوند.
    /// </summary>
    internal static IReadOnlyList<object> ChatIdCandidates(string? chatId)
    {
        var value = NormalizeChatId(chatId);
        var candidates = new List<object>();

        void Add(object candidate)
        {
            if (!candidates.Any(existing => Equals(existing, candidate)))
            {
                candidates.Add(candidate);
            }
        }

        if (long.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var numericId))
        {
            var absoluteId = Math.Abs(numericId);
            var digits = absoluteId.ToString(CultureInfo.InvariantCulture);

            Add(numericId);                          // همان مقدار ثبت‌شده (اولویت اول)
            if (long.TryParse("-100" + digits, NumberStyles.Integer, CultureInfo.InvariantCulture, out var supergroupId))
            {
                Add(supergroupId);                   // حالت کانال/سوپرگروه
            }

            Add(-absoluteId);                        // گروه ساده
            Add(absoluteId);                         // شناسه‌ی مثبت (نمایش وب بله)
        }
        else
        {
            Add(ChatIdValue(value));                 // یوزرنیم با @
        }

        return candidates;
    }

    /// <summary>
    /// نرمال‌سازی شناسه‌ی مقصد: حذف فاصله و کوتیشن، تبدیل ارقام فارسی/عربی به لاتین
    /// و استخراج هندل از لینک‌های ble.ir.
    /// </summary>
    internal static string NormalizeChatId(string? chatId)
    {
        var value = (chatId ?? string.Empty).Trim().Trim('"', '\'', '`').Trim();
        value = NormalizeDigits(value);
        if (value.Length == 0)
        {
            return value;
        }

        const string marker = "ble.ir/";
        var markerIndex = value.IndexOf(marker, StringComparison.OrdinalIgnoreCase);
        if (markerIndex >= 0)
        {
            var handle = value[(markerIndex + marker.Length)..].Trim().Trim('/');
            var stopIndex = handle.IndexOfAny(new[] { '?', '#', '|', '/', ' ' });
            if (stopIndex >= 0)
            {
                handle = handle[..stopIndex];
            }

            if (handle.Length > 0)
            {
                value = handle.StartsWith('@') ? handle : "@" + handle;
            }
        }

        return value;
    }

    /// <summary>تبدیل ارقام فارسی (۰-۹) و عربی (٠-٩) به ارقام لاتین.</summary>
    private static string NormalizeDigits(string value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return value;
        }

        var buffer = new StringBuilder(value.Length);
        foreach (var ch in value)
        {
            buffer.Append(ch switch
            {
                >= '\u06F0' and <= '\u06F9' => (char)('0' + (ch - '\u06F0')),
                >= '\u0660' and <= '\u0669' => (char)('0' + (ch - '\u0660')),
                _ => ch
            });
        }

        return buffer.ToString();
    }

    /// <summary>تشخیص خطای مربوط به شناسه‌ی نامعتبر مقصد (برای ادامه‌ی آزمودن اشکال دیگر).</summary>
    private static bool IsChatResolutionError(string? error)
    {
        if (string.IsNullOrWhiteSpace(error))
        {
            return false;
        }

        return error.Contains("no such group or user", StringComparison.OrdinalIgnoreCase)
            || error.Contains("chat not found", StringComparison.OrdinalIgnoreCase)
            || error.Contains("user not found", StringComparison.OrdinalIgnoreCase)
            || error.Contains("group not found", StringComparison.OrdinalIgnoreCase);
    }

    /// <inheritdoc />
    public async Task<AdBaleChatsResult> GetRecentChatsAsync(string botToken, CancellationToken cancellationToken = default)
    {
        var result = new AdBaleChatsResult();
        try
        {
            // offset ارسال نمی‌شود تا صف آپدیت‌های بله تأیید (پاک) نشود؛ فقط آخرین پیام‌ها خوانده می‌شوند.
            var payload = new Dictionary<string, object?>
            {
                ["limit"] = 100,
                ["timeout"] = 0
            };

            var (ok, doc, error) = await PostAsync(botToken, "getUpdates", payload, cancellationToken);
            if (!ok || doc == null)
            {
                result.Error = TranslateDiscoveryError(error);
                return result;
            }

            using (doc)
            {
                var root = doc.RootElement;
                if (root.TryGetProperty("ok", out var okProp) && !okProp.GetBoolean())
                {
                    result.Error = TranslateDiscoveryError(
                        root.TryGetProperty("description", out var d) ? d.GetString() : null);
                    return result;
                }

                result.Success = true;

                if (!root.TryGetProperty("result", out var updates) || updates.ValueKind != JsonValueKind.Array)
                {
                    return result;
                }

                var seen = new HashSet<string>(StringComparer.Ordinal);
                foreach (var update in updates.EnumerateArray())
                {
                    foreach (var chat in ExtractChats(update))
                    {
                        var chatId = chat.TryGetProperty("id", out var idProp) ? ChatIdToString(idProp) : null;
                        if (string.IsNullOrWhiteSpace(chatId) || !seen.Add(chatId))
                        {
                            continue;
                        }

                        var username = chat.TryGetProperty("username", out var un)
                            ? un.GetString()
                            : (chat.TryGetProperty("user_name", out var un2) ? un2.GetString() : null);

                        result.Chats.Add(new AdBaleDiscoveredChat
                        {
                            ChatId = chatId,
                            Title = chat.TryGetProperty("title", out var t) ? t.GetString() : null,
                            Username = username,
                            Type = chat.TryGetProperty("type", out var ty) ? ty.GetString() : null
                        });
                    }
                }

                result.Chats = result.Chats
                    .OrderByDescending(c => c.Type is "channel" or "supergroup" or "group")
                    .ThenBy(c => c.Title, StringComparer.Ordinal)
                    .ToList();
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Bale getUpdates request failed.");
            result.Error = "خطا در ارتباط با سرویس بله";
        }

        return result;
    }

    /// <summary>استخراج اشیای chat از کلیدهای رایج یک Update بله.</summary>
    private static IEnumerable<JsonElement> ExtractChats(JsonElement update)
    {
        var paths = new[] { "message", "edited_message", "channel_post", "edited_channel_post", "my_chat_member", "chat_member" };
        foreach (var path in paths)
        {
            if (update.TryGetProperty(path, out var node) &&
                node.ValueKind == JsonValueKind.Object &&
                node.TryGetProperty("chat", out var chat) &&
                chat.ValueKind == JsonValueKind.Object)
            {
                yield return chat;
            }
        }

        if (update.TryGetProperty("callback_query", out var callback) &&
            callback.ValueKind == JsonValueKind.Object &&
            callback.TryGetProperty("message", out var callbackMessage) &&
            callbackMessage.ValueKind == JsonValueKind.Object &&
            callbackMessage.TryGetProperty("chat", out var callbackChat) &&
            callbackChat.ValueKind == JsonValueKind.Object)
        {
            yield return callbackChat;
        }
    }

    private static string? ChatIdToString(JsonElement idProp) => idProp.ValueKind switch
    {
        JsonValueKind.Number => idProp.TryGetInt64(out var value) ? value.ToString() : idProp.GetRawText(),
        JsonValueKind.String => idProp.GetString(),
        _ => null
    };

    /// <summary>تبدیل خطای getUpdates به پیام فارسی قابل‌فهم (مثلاً وجود وبهوک فعال).</summary>
    private static string TranslateDiscoveryError(string? error)
    {
        if (string.IsNullOrWhiteSpace(error))
        {
            return "دریافت مقاصد از سرویس بله ناموفق بود";
        }

        if (error.Contains("webhook", StringComparison.OrdinalIgnoreCase))
        {
            return "برای این ربات وبهوک فعال است و امکان خواندن پیام‌ها وجود ندارد؛ ابتدا وبهوک ربات را در بله غیرفعال کنید.";
        }

        return error;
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
                // خطای مربوط به شناسه‌ی نامعتبر مقصد دائمی است؛ فقط در غیر این صورت خطا گذرا تلقی می‌شود.
                result.IsTransient = !IsChatResolutionError(error);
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
