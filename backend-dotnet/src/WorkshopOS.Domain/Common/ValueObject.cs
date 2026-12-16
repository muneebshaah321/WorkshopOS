namespace WorkshopOS.Domain.Common;

/// <summary>
/// Base class for value objects: immutable types with no identity, compared
/// by the values of their components.
/// </summary>
public abstract class ValueObject
{
    /// <summary>
    /// The components that take part in value equality.
    /// </summary>
    protected abstract IEnumerable<object?> GetEqualityComponents();

    public bool ValueEquals(ValueObject? other)
    {
        if (other is null || GetType() != other.GetType())
        {
            return false;
        }

        return GetEqualityComponents()
            .Zip(other.GetEqualityComponents(), (a, b) => Equals(a, b))
            .All(equal => equal);
    }

    public override bool Equals(object? obj) => ValueEquals(obj as ValueObject);

    public override int GetHashCode() =>
        GetEqualityComponents()
            .Aggregate(17, (hash, component) => hash * 31 + (component?.GetHashCode() ?? 0));
}
