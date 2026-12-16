using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Application.Common.Security;

namespace WorkshopOS.Api.Security;

/// <summary>
/// Validates the bearer token on every request and exposes the caller's
/// identity. When "Auth:RequireAuthentication" is true, every /api route
/// except sign-in / sign-up / password-reset requires a valid token, and the
/// /api/admin portal (other than its auth endpoints) requires the
/// "superadmin" role.
/// </summary>
public sealed class JwtAuthenticationMiddleware
{
    private readonly RequestDelegate _next;
    private readonly IJwtTokenGenerator _tokens;
    private readonly bool _required;

    public JwtAuthenticationMiddleware(RequestDelegate next, IJwtTokenGenerator tokens, IConfiguration configuration)
    {
        _next = next;
        _tokens = tokens;
        _required = configuration.GetValue<bool>("Auth:RequireAuthentication");
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var token = context.Request.GetBearerToken();
        var claims = token is null ? null : _tokens.ValidateToken(token);
        if (claims is not null)
        {
            context.Items[BearerTokenExtensions.ClaimsItemKey] = claims;
        }

        if (_required && RequiresAuthentication(context.Request))
        {
            if (claims is null)
            {
                await WriteProblemAsync(context, StatusCodes.Status401Unauthorized, "Authentication required.",
                    "Send a valid 'Authorization: Bearer <token>' header (obtain one from POST /api/auth/login).");
                return;
            }

            if (IsAdminPortal(context.Request.Path) &&
                !string.Equals(claims.Role, "superadmin", StringComparison.OrdinalIgnoreCase))
            {
                await WriteProblemAsync(context, StatusCodes.Status403Forbidden, "Forbidden.",
                    "The admin portal requires the superadmin role.");
                return;
            }
        }

        await _next(context);
    }

    private static bool RequiresAuthentication(HttpRequest request)
    {
        if (HttpMethods.IsOptions(request.Method))
        {
            return false;
        }

        var path = request.Path;
        if (!path.StartsWithSegments("/api"))
        {
            return false;
        }

        return !path.StartsWithSegments("/api/auth") && !path.StartsWithSegments("/api/admin/auth");
    }

    private static bool IsAdminPortal(PathString path) => path.StartsWithSegments("/api/admin");

    private static async Task WriteProblemAsync(HttpContext context, int status, string title, string detail)
    {
        var problem = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = detail,
            Instance = context.Request.Path,
        };

        context.Response.StatusCode = status;
        context.Response.ContentType = "application/problem+json";
        await context.Response.WriteAsJsonAsync(problem);
    }
}
