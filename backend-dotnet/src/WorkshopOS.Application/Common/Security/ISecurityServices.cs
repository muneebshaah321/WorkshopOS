using WorkshopOS.Domain.Users;

namespace WorkshopOS.Application.Common.Security;

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string passwordHash);
}

/// <summary>Identity data read from a validated access token.</summary>
public sealed record TokenClaims(string UserId, string Email, string Role, string? CompanyId);

public interface IJwtTokenGenerator
{
    string GenerateToken(User user);

    /// <summary>Returns the token's claims, or null when it is malformed, tampered with or expired.</summary>
    TokenClaims? ValidateToken(string token);
}

/// <summary>
/// Issues and checks the short-lived, signed token that proves an e-mailed
/// one-time code was confirmed (needed by sign-up and password reset).
/// </summary>
public interface IVerificationTokenService
{
    string Issue(string email, string purpose);
    bool IsValid(string? token, string email, string purpose);
}

public interface IEmailSender
{
    Task SendAsync(string toEmail, string subject, string body, CancellationToken cancellationToken = default);
}
