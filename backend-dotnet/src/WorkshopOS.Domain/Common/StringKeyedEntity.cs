namespace WorkshopOS.Domain.Common;

/// <summary>
/// Base class for the workshop-operations aggregates whose identity is a
/// business key rather than a GUID: technicians (<c>emp_1</c>), job cards
/// (<c>rep_3</c>), products (<c>prod_7</c>), purchase orders (<c>po_12</c>)
/// and so on.
///
/// Those keys already live in the records the rest of the application holds —
/// a work order's technician column, a package's product lines, a time entry's
/// job card — so the server adopts them instead of minting GUIDs and keeping a
/// translation table. New records are keyed with <see cref="RecordIds.New"/>
/// unless the caller supplies its own id, which is what makes importing
/// existing data lossless.
///
/// Persistence note: EF Core must be told these keys are assigned in code.
/// Every configuration for a string-keyed aggregate therefore needs
/// <c>HasKey</c> plus <c>Property(x =&gt; x.Id).ValueGeneratedNever()</c> and an
/// explicit maximum length, otherwise MySQL attempts an auto-increment.
/// </summary>
public abstract class StringKeyedEntity
{
    public string Id { get; protected set; } = default!;

    /// <summary>Entities are compared by identity, not by property values.</summary>
    public bool Equals(StringKeyedEntity? other) =>
        other is not null
            && string.Equals(Id, other.Id, StringComparison.Ordinal)
            && GetType() == other.GetType();

    public override bool Equals(object? obj) => Equals(obj as StringKeyedEntity);

    public override int GetHashCode() => HashCode.Combine(GetType().ToString(), Id);
}
