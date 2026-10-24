using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces.Authentication;
using Salmandyar.Domain.Entities;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Authentication;

public class PasswordResetChallengeStore : IPasswordResetChallengeStore
{
    private readonly ApplicationDbContext _context;

    public PasswordResetChallengeStore(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<bool> HasRecentActiveChallengeAsync(string userId, string channel, DateTime cooldownThresholdUtc)
    {
        return await _context.PasswordResetChallenges.AnyAsync(challenge =>
            challenge.UserId == userId &&
            challenge.DeliveryChannel == channel &&
            challenge.ConsumedAtUtc == null &&
            challenge.ExpiresAtUtc >= cooldownThresholdUtc &&
            challenge.SentAtUtc >= cooldownThresholdUtc);
    }

    public async Task UpsertChallengeAsync(
        string userId,
        string identifier,
        string channel,
        string codeHash,
        int maxAttempts,
        DateTime sentAtUtc,
        DateTime expiresAtUtc)
    {
        var activeChallenges = await _context.PasswordResetChallenges
            .Where(challenge =>
                challenge.UserId == userId &&
                challenge.DeliveryChannel == channel &&
                challenge.ConsumedAtUtc == null &&
                challenge.ExpiresAtUtc >= sentAtUtc)
            .ToListAsync();

        foreach (var challenge in activeChallenges)
        {
            challenge.ConsumedAtUtc = sentAtUtc;
        }

        _context.PasswordResetChallenges.Add(new PasswordResetChallenge
        {
            UserId = userId,
            Identifier = identifier,
            DeliveryChannel = channel,
            CodeHash = codeHash,
            AttemptCount = 0,
            MaxAttempts = maxAttempts,
            CreatedAtUtc = sentAtUtc,
            SentAtUtc = sentAtUtc,
            ExpiresAtUtc = expiresAtUtc
        });

        await _context.SaveChangesAsync();
    }

    public async Task<bool> VerifyCodeAsync(
        string userId,
        string identifier,
        string channel,
        string codeHash,
        string resetTokenHash,
        DateTime nowUtc,
        DateTime resetTokenExpiresAtUtc)
    {
        var challenge = await _context.PasswordResetChallenges
            .Where(item =>
                item.UserId == userId &&
                item.Identifier == identifier &&
                item.DeliveryChannel == channel &&
                item.ConsumedAtUtc == null)
            .OrderByDescending(item => item.CreatedAtUtc)
            .FirstOrDefaultAsync();

        if (challenge == null)
        {
            return false;
        }

        if (challenge.ExpiresAtUtc < nowUtc || challenge.AttemptCount >= challenge.MaxAttempts)
        {
            challenge.ConsumedAtUtc = nowUtc;
            await _context.SaveChangesAsync();
            return false;
        }

        if (!string.Equals(challenge.CodeHash, codeHash, StringComparison.Ordinal))
        {
            challenge.AttemptCount += 1;
            if (challenge.AttemptCount >= challenge.MaxAttempts)
            {
                challenge.ConsumedAtUtc = nowUtc;
            }

            await _context.SaveChangesAsync();
            return false;
        }

        // کد صحیح است؛ آن را مصرف کرده و توکن یک‌بارمصرف مرحله تعیین رمز جدید را صادر می‌کنیم.
        challenge.AttemptCount += 1;
        challenge.ConsumedAtUtc = nowUtc;
        challenge.ResetTokenHash = resetTokenHash;
        challenge.ResetTokenExpiresAtUtc = resetTokenExpiresAtUtc;
        challenge.ResetTokenConsumedAtUtc = null;

        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<string?> ConsumeResetTokenAsync(string resetTokenHash, DateTime nowUtc)
    {
        var challenge = await _context.PasswordResetChallenges
            .Where(item =>
                item.ResetTokenHash == resetTokenHash &&
                item.ResetTokenConsumedAtUtc == null)
            .OrderByDescending(item => item.CreatedAtUtc)
            .FirstOrDefaultAsync();

        if (challenge == null ||
            challenge.ResetTokenExpiresAtUtc == null ||
            challenge.ResetTokenExpiresAtUtc < nowUtc)
        {
            return null;
        }

        challenge.ResetTokenConsumedAtUtc = nowUtc;
        await _context.SaveChangesAsync();

        return challenge.UserId;
    }
}
