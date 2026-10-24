namespace Salmandyar.Application.Common.Interfaces.Authentication;

public interface IPasswordResetChallengeStore
{
    Task<bool> HasRecentActiveChallengeAsync(string userId, string channel, DateTime cooldownThresholdUtc);

    Task UpsertChallengeAsync(
        string userId,
        string identifier,
        string channel,
        string codeHash,
        int maxAttempts,
        DateTime sentAtUtc,
        DateTime expiresAtUtc);

    Task<bool> VerifyCodeAsync(
        string userId,
        string identifier,
        string channel,
        string codeHash,
        string resetTokenHash,
        DateTime nowUtc,
        DateTime resetTokenExpiresAtUtc);

    Task<string?> ConsumeResetTokenAsync(string resetTokenHash, DateTime nowUtc);
}
