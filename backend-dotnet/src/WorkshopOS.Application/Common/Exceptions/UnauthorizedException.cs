namespace WorkshopOS.Application.Common.Exceptions;

/// <summary>
/// Thrown when credentials or a verification step fail. Mapped to HTTP 401
/// by the API's error middleware.
/// </summary>
public sealed class UnauthorizedException : Exception
{
    public UnauthorizedException(string message)
        : base(message)
    {
    }
}
