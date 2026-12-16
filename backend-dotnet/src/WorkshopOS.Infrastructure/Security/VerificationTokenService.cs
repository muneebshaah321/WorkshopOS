using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;
using WorkshopOS.Application.Common.Security;

namespace WorkshopOS.Infrastructure.Security;

/// <summary>
/// Stateless HMAC-signed proof that a one-time code was confirmed for a given
/// e-mail and purpose. Format: base64url("email|purpose|expiryUnix").signature.
/// </summary>
public sealed class VerificationTokenService : IVerificationTokenService
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(30);
    private readonly byte[] _keyBytes;

    public VerificationTokenService(IConfiguration configuration)
    {
        var secret = configuration["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(secret))
        {
            secret = JwtTokenGenerator.DevelopmentFallbackKey;
        }

        _keyBytes = Encoding.UTF8.GetBytes(secret + "|verification");
    }

    public string Issue(string email, string purpose)
    {
        var expiry = DateTimeOffset.UtcNow.Add(Lifetime).ToUnixTimeSeconds();
        var body = JwtTokenGenerator.Base64UrlEncode(
            Encoding.UTF8.GetBytes($"{Normalize(email)}|{Normalize(purpose)}|{expiry}"));
        return $"{body}.{JwtTokenGenerator.Base64UrlEncode(Sign(body))}";
    }

    public bool IsValid(string? token, string email, string purpose)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        var parts = token.Split('.');
        if (parts.Length != 2)
        {
            return false;
        }

        try
        {
            if (!CryptographicOperations.FixedTimeEquals(Sign(parts[0]), JwtTokenGenerator.Base64UrlDecode(parts[1])))
            {
                return false;
            }

            var fields = Encoding.UTF8.GetString(JwtTokenGenerator.Base64UrlDecode(parts[0])).Split('|');
            return fields.Length == 3
                && fields[0] == Normalize(email)
                && fields[1] == Normalize(purpose)
                && long.TryParse(fields[2], out var expiry)
                && expiry >= DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        }
        catch (FormatException)
        {
            return false;
        }
    }

    private static string Normalize(string value) => value.Trim().ToLowerInvariant();

    private byte[] Sign(string value)
    {
        using var hmac = new HMACSHA256(_keyBytes);
        return hmac.ComputeHash(Encoding.UTF8.GetBytes(value));
    }
}
