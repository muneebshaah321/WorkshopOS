namespace WorkshopOS.Domain.Common;

/// <summary>
/// Base class for all domain entities. Provides a GUID identity that is
/// assigned in code (not by the database) so aggregates can reference each
/// other's identities before saving.
/// </summary>
public abstract class Entity
{
    public Guid Id { get; protected set; } = Guid.NewGuid();

    /// <summary>
    /// Entities are compared by identity, not by property values.
    /// </summary>
    public bool Equals(Entity? other) => other is not null && Id == other.Id && GetType() == other.GetType();

    public override bool Equals(object? obj) => Equals(obj as Entity);

    public override int GetHashCode() => (GetType().ToString() + Id).GetHashCode();
}
