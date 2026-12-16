using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class EmailOtpRepository : IEmailOtpRepository
{
    private readonly ApplicationDbContext _dbContext;

    public EmailOtpRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<EmailOtp?> GetLatestValidOtpAsync(string email, string purpose, CancellationToken cancellationToken = default)
    {
        var normEmail = email.Trim().ToLowerInvariant();
        var normPurpose = purpose.Trim().ToLowerInvariant();

        return await _dbContext.Set<EmailOtp>()
            .Where(o => o.Email == normEmail && o.Purpose == normPurpose && !o.IsUsed && o.ExpiresAtUtc >= DateTime.UtcNow)
            .OrderByDescending(o => o.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task AddAsync(EmailOtp otp, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<EmailOtp>().AddAsync(otp, cancellationToken);
    }
}

