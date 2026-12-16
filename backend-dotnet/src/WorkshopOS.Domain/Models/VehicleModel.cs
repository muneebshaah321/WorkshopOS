using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Models;

public class VehicleModel : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int ManufacturerIdMaxLength = 64;
    public const int NameMaxLength = 100;
    public const int VinNumberMaxLength = 100;

    public string ManufacturerId { get; private set; } = default!;
    public string Name { get; private set; } = default!;
    public string? VinNumber { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private VehicleModel() { }

    public VehicleModel(string? id, string manufacturerId, string name, string? vinNumber)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Model id cannot exceed {IdMaxLength} characters.");
        ManufacturerId = Guard.NotNullOrWhiteSpace(manufacturerId, "Manufacturer", ManufacturerIdMaxLength);
        Name = Guard.NotNullOrWhiteSpace(name, "Model name", NameMaxLength);
        VinNumber = string.IsNullOrWhiteSpace(vinNumber) ? null : vinNumber.Trim();
        CreatedAtUtc = DateTime.UtcNow;
    }

    public void Update(string manufacturerId, string name, string? vinNumber)
    {
        ManufacturerId = Guard.NotNullOrWhiteSpace(manufacturerId, "Manufacturer", ManufacturerIdMaxLength);
        Name = Guard.NotNullOrWhiteSpace(name, "Model name", NameMaxLength);
        VinNumber = string.IsNullOrWhiteSpace(vinNumber) ? null : vinNumber.Trim();
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

