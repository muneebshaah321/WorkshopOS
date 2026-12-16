using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using WorkshopOS.Application.Common.Security;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Infrastructure.Security;

public sealed class JwtTokenGenerator : IJwtTokenGenerator
{
    /// <summary>Development-only fallback; Program.cs refuses to start with it outside Development.</summary>
    public const string DevelopmentFallbackKey = "WorkshopOS_Super_Secret_Key_For_Jwt_Token_Generation_2026!";

    private readonly byte[] _keyBytes;

    public JwtTokenGenerator(IConfiguration configuration)
    {
        var secret = configuration["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(secret))
        {
            secret = DevelopmentFallbackKey;
        }

        _keyBytes = Encoding.UTF8.GetBytes(secret);
    }

    public string GenerateToken(User user)
    {
        var header = new { alg = "HS256", typ = "JWT" };
        var payload = new
        {
            sub = user.Id,
            email = user.Email,
            role = user.Role,
            companyId = user.CompanyId,
            name = user.Name,
            iat = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
            exp = DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds()
        };

        var headerJson = JsonSerializer.Serialize(header);
        var payloadJson = JsonSerializer.Serialize(payload);

        var headerBase64 = Base64UrlEncode(Encoding.UTF8.GetBytes(headerJson));
        var payloadBase64 = Base64UrlEncode(Encoding.UTF8.GetBytes(payloadJson));

        var stringToSign = $"{headerBase64}.{payloadBase64}";
        var signatureBase64 = Base64UrlEncode(Sign(stringToSign));

        return $"{stringToSign}.{signatureBase64}";
    }

    public TokenClaims? ValidateToken(string token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        var parts = token.Split('.');
        if (parts.Length != 3)
        {
            return null;
        }

        try
        {
            var expected = Sign($"{parts[0]}.{parts[1]}");
            var actual = Base64UrlDecode(parts[2]);
            if (!CryptographicOperations.FixedTimeEquals(expected, actual))
            {
                return null;
            }

            using var document = JsonDocument.Parse(Base64UrlDecode(parts[1]));
            var root = document.RootElement;

            if (!root.TryGetProperty("exp", out var exp) ||
                exp.GetInt64() < DateTimeOffset.UtcNow.ToUnixTimeSeconds())
            {
                return null;
            }

            var userId = ReadString(root, "sub");
            var email = ReadString(root, "email");
            var role = ReadString(root, "role");
            if (userId is null || email is null || role is null)
            {
                return null;
            }

            return new TokenClaims(userId, email, role, ReadString(root, "companyId"));
        }
        catch (Exception ex) when (ex is FormatException or JsonException or InvalidOperationException)
        {
            return null;
        }
    }

    private static string? ReadString(JsonElement root, string name)
    {
        return root.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }

    private byte[] Sign(string value)
    {
        using var hmac = new HMACSHA256(_keyBytes);
        return hmac.ComputeHash(Encoding.UTF8.GetBytes(value));
    }

    internal static string Base64UrlEncode(byte[] input)
    {
        return Convert.ToBase64String(input)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }

    internal static byte[] Base64UrlDecode(string input)
    {
        var value = input.Replace('-', '+').Replace('_', '/');
        switch (value.Length % 4)
        {
            case 2: value += "=="; break;
            case 3: value += "="; break;
        }

        return Convert.FromBase64String(value);
    }
}
