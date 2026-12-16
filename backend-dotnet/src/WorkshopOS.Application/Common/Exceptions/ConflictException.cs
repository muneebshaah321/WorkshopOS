namespace WorkshopOS.Application.Common.Exceptions;

/// <summary>
/// Thrown when a use case would violate a uniqueness constraint (e.g. a
/// duplicate client e-mail or vehicle VIN). Mapped to HTTP 409 by the API's
/// error middleware.
/// </summary>
public sealed class ConflictException : Exception
{
    public ConflictException(string message) : base(message)
    {
    }
}
