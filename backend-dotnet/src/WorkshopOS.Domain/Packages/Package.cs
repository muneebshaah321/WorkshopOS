using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Packages;

public class Package : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int NameMaxLength = 150;
    public const int DescriptionMaxLength = 500;

    private readonly List<string> _itemIds = new();

    public string Name { get; private set; } = default!;
    public decimal TotalPrice { get; private set; }
    public string? Description { get; private set; }
    public IReadOnlyList<string> ItemIds => _itemIds.AsReadOnly();

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private List<string> PersistedItemIds
    {
        get => _itemIds;
        set
        {
            _itemIds.Clear();
            if (value is not null)
                _itemIds.AddRange(value);
        }
    }

    private Package() { }

    public Package(string? id, string name, decimal totalPrice, string? description, IEnumerable<string>? itemIds)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Package id cannot exceed {IdMaxLength} characters.");
        Name = Guard.NotNullOrWhiteSpace(name, "Package name", NameMaxLength);
        Guard.AggregateShouldSatisfy(totalPrice >= 0, "Total price cannot be negative.");
        TotalPrice = totalPrice;
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        if (Description?.Length > DescriptionMaxLength)
            Description = Description[..DescriptionMaxLength];

        if (itemIds is not null)
            _itemIds.AddRange(itemIds.Where(s => !string.IsNullOrWhiteSpace(s)));

        CreatedAtUtc = DateTime.UtcNow;
    }

    public void Update(string name, decimal totalPrice, string? description, IEnumerable<string>? itemIds)
    {
        Name = Guard.NotNullOrWhiteSpace(name, "Package name", NameMaxLength);
        Guard.AggregateShouldSatisfy(totalPrice >= 0, "Total price cannot be negative.");
        TotalPrice = totalPrice;
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        if (Description?.Length > DescriptionMaxLength)
            Description = Description[..DescriptionMaxLength];

        _itemIds.Clear();
        if (itemIds is not null)
            _itemIds.AddRange(itemIds.Where(s => !string.IsNullOrWhiteSpace(s)));

        UpdatedAtUtc = DateTime.UtcNow;
    }
}

