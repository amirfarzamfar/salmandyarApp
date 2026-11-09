using System.Security.Cryptography;
using System.Text;

namespace Salmandyar.API.Services.Media;

/// <summary>
/// تولید و اعتبارسنجی «لینک موقت امضاشده» برای دسترسی به فایل‌های خصوصی.
/// امضا با کلید مشتق‌شده از Secret برنامه ساخته می‌شود و به زمان انقضا مقید است.
/// </summary>
public sealed class MediaTokenService
{
    private readonly byte[] _key;

    public MediaTokenService(IConfiguration configuration)
    {
        var secret = configuration["Jwt:Secret"]
            ?? configuration["Jwt:Key"]
            ?? configuration["Media:SigningKey"]
            ?? "salmandyar-media-default-signing-key";

        _key = SHA256.HashData(Encoding.UTF8.GetBytes(secret));
    }

    /// <summary>ساخت توکن امضاشده برای یک MediaId با انقضای مشخص (ثانیه).</summary>
    public string CreateToken(Guid mediaId, int expiresInSeconds = 300)
    {
        var exp = DateTimeOffset.UtcNow.AddSeconds(Math.Clamp(expiresInSeconds, 30, 3600)).ToUnixTimeSeconds();
        var payload = $"{mediaId:N}:{exp}";
        var signature = Sign(payload);
        return $"{payload}:{signature}";
    }

    /// <summary>اعتبارسنجی توکن و برگرداندن شناسه رسانه در صورت معتبر بودن.</summary>
    public Guid? ValidateToken(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return null;

        var parts = token.Split(':');
        if (parts.Length != 3) return null;

        if (!Guid.TryParseExact(parts[0], "N", out var mediaId)) return null;
        if (!long.TryParse(parts[1], out var exp)) return null;
        if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > exp) return null;

        var expected = Sign($"{parts[0]}:{parts[1]}");
        var provided = parts[2];
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(expected),
            Encoding.UTF8.GetBytes(provided))
            ? mediaId
            : null;
    }

    private string Sign(string payload)
    {
        using var hmac = new HMACSHA256(_key);
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(payload));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
