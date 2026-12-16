namespace WorkshopOS.Domain.Common;

/// <summary>
/// Thrown when a domain invariant is violated (e.g. invalid vehicle year,
/// malformed VIN). Mapped to HTTP 422 by the API's error middleware.
/// </summary>
public class DomainException : Exception
{
    public DomainException(string message) : base(message)
    {
    }

    public DomainException(string message, Exception innerException) : base(message, innerException)
    {
    }
}
