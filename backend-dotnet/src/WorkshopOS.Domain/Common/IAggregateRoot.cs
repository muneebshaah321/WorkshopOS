namespace WorkshopOS.Domain.Common;

/// <summary>
/// Marker interface for aggregate roots. Repositories are only defined for
/// aggregate roots — child entities (e.g. Vehicle) are reached through their
/// aggregate (Client).
/// </summary>
public interface IAggregateRoot
{
}
