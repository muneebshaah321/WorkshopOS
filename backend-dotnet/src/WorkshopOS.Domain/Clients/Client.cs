using WorkshopOS.Domain.Clients.ValueObjects;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Clients;

/// <summary>
/// Aggregate root of the Client Info module. Owns the client profile and the
/// vehicles registered to it. All state changes flow through the methods on
/// this class so the aggregate's invariants can never be bypassed.
/// The model mirrors the Client Info form: phone (with dial code) and country
/// are required, email/city/address are optional, and vehicles may be empty.
/// </summary>
public class Client : Entity, IAggregateRoot
{
    public const int NameMinLength = 2;
    public const int NameMaxLength = 100;
    public const int PhoneMaxLength = 40;
    public const int EmailMaxLength = 254;
    public const int CountryMaxLength = 80;
    public const int CityMaxLength = 80;
    public const int AddressMaxLength = 250;
    public const int NotesMaxLength = 500;

    private readonly List<Vehicle> _vehicles = new();

    public string Name { get; private set; } = default!;
    public string Phone { get; private set; } = default!;
    public EmailAddress? Email { get; private set; }
    public string Country { get; private set; } = default!;
    public string? City { get; private set; }
    public string? Address { get; private set; }
    public string? Notes { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    /// <summary>Vehicles owned by this client (part of the aggregate).</summary>
    public IReadOnlyCollection<Vehicle> Vehicles => _vehicles.AsReadOnly();

    private Client()
    {
        // Required by EF Core for materialisation.
    }

    public Client(
        string name,
        string phone,
        EmailAddress? email,
        string country,
        string? city,
        string? address,
        string? notes)
    {
        SetProfile(name, phone, email, country, city, address, notes);
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Replaces the client's profile information.</summary>
    public void UpdateDetails(
        string name,
        string phone,
        EmailAddress? email,
        string country,
        string? city,
        string? address,
        string? notes)
    {
        SetProfile(name, phone, email, country, city, address, notes);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Registers a new vehicle for this client.</summary>
    public Vehicle AddVehicle(
        string? make,
        string? model,
        string? year,
        string? registrationNumber,
        string? vin,
        string? color,
        string? mileage,
        string? transmission,
        string? fuelType,
        string? notes)
    {
        var vehicle = new Vehicle(Id, make, model, year, registrationNumber, vin, color, mileage, transmission, fuelType, notes);
        _vehicles.Add(vehicle);
        return vehicle;
    }

    /// <summary>
    /// Updates one of this client's vehicles. Returns the updated vehicle, or
    /// null when the vehicle does not belong to this client.
    /// </summary>
    public Vehicle? UpdateVehicle(
        Guid vehicleId,
        string? make,
        string? model,
        string? year,
        string? registrationNumber,
        string? vin,
        string? color,
        string? mileage,
        string? transmission,
        string? fuelType,
        string? notes)
    {
        var vehicle = FindVehicle(vehicleId);
        vehicle?.SetDetails(make, model, year, registrationNumber, vin, color, mileage, transmission, fuelType, notes);
        return vehicle;
    }

    /// <summary>
    /// Removes one of this client's vehicles. Returns false when the vehicle
    /// does not belong to this client.
    /// </summary>
    public bool RemoveVehicle(Guid vehicleId)
    {
        var vehicle = FindVehicle(vehicleId);
        if (vehicle is null)
        {
            return false;
        }

        _vehicles.Remove(vehicle);
        return true;
    }

    private Vehicle? FindVehicle(Guid vehicleId) => _vehicles.FirstOrDefault(v => v.Id == vehicleId);

    private void SetProfile(
        string? name,
        string? phone,
        EmailAddress? email,
        string? country,
        string? city,
        string? address,
        string? notes)
    {
        Name = Guard.NotNullOrWhiteSpace(name, "Name", NameMaxLength);
        Phone = Guard.NotNullOrWhiteSpace(phone, "Phone", PhoneMaxLength);
        Email = email;
        Country = Guard.NotNullOrWhiteSpace(country, "Country", CountryMaxLength);

        City = Guard.Optional(city, CityMaxLength);
        Address = Guard.Optional(address, AddressMaxLength);

        var normalisedNotes = (notes ?? string.Empty).Trim();
        if (normalisedNotes.Length > NotesMaxLength)
        {
            throw new DomainException($"Notes cannot exceed {NotesMaxLength} characters.");
        }

        Notes = normalisedNotes.Length == 0 ? null : normalisedNotes;
    }
}
