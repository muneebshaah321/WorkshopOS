namespace WorkshopOS.Application.Common.Exceptions;

/// <summary>
/// Thrown when an entity requested by a use case does not exist. Mapped to
/// HTTP 404 by the API's error middleware.
/// </summary>
public sealed class NotFoundException : Exception
{
    public NotFoundException(string entityName, object key)
        : base($"Entity \"{entityName}\" with key \"{key}\" was not found.")
    {
        EntityName = entityName;
    }

    public string EntityName { get; }
}
