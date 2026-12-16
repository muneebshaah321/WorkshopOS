namespace WorkshopOS.Domain.Users;

public interface IEmailOtpRepository
{
    Task<EmailOtp?> GetLatestValidOtpAsync(string email, string purpose, CancellationToken cancellationToken = default);
    Task AddAsync(EmailOtp otp, CancellationToken cancellationToken = default);
}

