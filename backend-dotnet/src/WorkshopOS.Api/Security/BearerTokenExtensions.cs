using WorkshopOS.Application.Common.Security;

namespace WorkshopOS.Api.Security;

public static class BearerTokenExtensions
{
    public const string ClaimsItemKey = "WorkshopOS.TokenClaims";

    /// <summary>Returns the raw token from an "Authorization: Bearer ..." header, if present.</summary>
    public static string? GetBearerToken(this HttpRequest request)
    {
        const string prefix = "Bearer ";
        var header = request.Headers.Authorization.ToString();
        return header.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
            ? header[prefix.Length..].Trim()
            : null;
    }

    /// <summary>The caller's validated identity, set by <see cref="JwtAuthenticationMiddleware"/>.</summary>
    public static TokenClaims? GetTokenClaims(this HttpContext context)
    {
        return context.Items.TryGetValue(ClaimsItemKey, out var value) ? value as TokenClaims : null;
    }
}
