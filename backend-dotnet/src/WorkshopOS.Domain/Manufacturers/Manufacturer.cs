using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Manufacturers;

public class Manufacturer : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int NameMaxLength = 100;
    public const int DescriptionMaxLength = 500;

    public string Name { get; private set; } = default!;
    public string? Description { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Manufacturer() { }

    public Manufacturer(string? id, string name, string? description)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Manufacturer id cannot exceed {IdMaxLength} characters.");
        Name = Guard.NotNullOrWhiteSpace(name, "Manufacturer name", NameMaxLength);
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        if (Description?.Length > DescriptionMaxLength)
            Description = Description[..DescriptionMaxLength];
        CreatedAtUtc = DateTime.UtcNow;
    }

    public void Update(string name, string? description)
    {
        Name = Guard.NotNullOrWhiteSpace(name, "Manufacturer name", NameMaxLength);
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        if (Description?.Length > DescriptionMaxLength)
            Description = Description[..DescriptionMaxLength];
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

