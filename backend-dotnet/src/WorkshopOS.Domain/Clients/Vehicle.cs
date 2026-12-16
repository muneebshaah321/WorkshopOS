using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Clients;

/// <summary>
/// A vehicle owned by a client. This is an entity (it has its own identity)
/// but it belongs to the Client aggregate: it is only ever created, changed
/// or removed through the <see cref="Client"/> aggregate root.
/// The model mirrors the Client Info form: registration number, make, model,
/// year, VIN, mileage and colour are free-form as the workshop enters them
/// (year and mileage are strings like "2022" / "28,450 mi"); a vehicle needs
/// at least a registration number, a make or a model to be meaningful.
/// Workshop-floor tracking state (shop status, check-in/out times) is NOT part
/// of this aggregate — it belongs to the workshop operations modules.
/// </summary>
public class Vehicle : Entity
{
    public const int MakeMaxLength = 60;
    public const int ModelMaxLength = 80;
    public const int RegistrationNumberMaxLength = 20;
    public const int VinMaxLength = 17;
    public const int ColorMaxLength = 40;
    public const int YearMaxLength = 4;
    public const int MileageMaxLength = 30;
    public const int TransmissionMaxLength = 20;
    public const int FuelTypeMaxLength = 30;
    public const int NotesMaxLength = 500;

    public const string DefaultTransmission = "Automatic";
    public const string DefaultFuelType = "Petrol";

    public Guid ClientId { get; private set; }
    public string? Make { get; private set; }
    public string? Model { get; private set; }
    public string? Year { get; private set; }
    public string? RegistrationNumber { get; private set; }
    public string? Vin { get; private set; }
    public string? Color { get; private set; }
    public string? Mileage { get; private set; }
    public string Transmission { get; private set; } = DefaultTransmission;
    public string FuelType { get; private set; } = DefaultFuelType;
    public string? Notes { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Vehicle()
    {
        // Required by EF Core for materialisation.
    }

    internal Vehicle(
        Guid clientId,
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
        ClientId = clientId;
        SetDetails(make, model, year, registrationNumber, vin, color, mileage, transmission, fuelType, notes);
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>
    /// Applies a new set of vehicle details. All invariants are re-checked,
    /// so a vehicle can never end up in an invalid state.
    /// </summary>
    internal void SetDetails(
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
        Make = Guard.Optional(make, MakeMaxLength);
        Model = Guard.Optional(model, ModelMaxLength);
        RegistrationNumber = Guard.Optional(registrationNumber, RegistrationNumberMaxLength)?.ToUpperInvariant();
        Vin = GuardVin(vin);
        Color = Guard.Optional(color, ColorMaxLength);
        Mileage = Guard.Optional(mileage, MileageMaxLength);
        Year = GuardYear(year);

        if (Make is null && Model is null && RegistrationNumber is null)
        {
            throw new DomainException("A vehicle needs at least a registration number, a make or a model.");
        }

        Transmission = GuardOptionalChoice(transmission, DefaultTransmission, TransmissionMaxLength);
        FuelType = GuardOptionalChoice(fuelType, DefaultFuelType, FuelTypeMaxLength);
        Notes = Guard.Optional(notes, NotesMaxLength);

        UpdatedAtUtc = DateTime.UtcNow;
    }

    private static string? GuardVin(string? vin)
    {
        var normalised = (vin ?? string.Empty).Trim().ToUpperInvariant();

        if (normalised.Length == 0)
        {
            return null;
        }

        if (normalised.Length > VinMaxLength)
        {
            throw new DomainException($"VIN cannot exceed {VinMaxLength} characters.");
        }

        if (!normalised.All(char.IsLetterOrDigit))
        {
            throw new DomainException("VIN may only contain letters and digits.");
        }

        return normalised;
    }

    private static string? GuardYear(string? year)
    {
        var normalised = (year ?? string.Empty).Trim();

        if (normalised.Length == 0)
        {
            return null;
        }

        if (normalised.Length != YearMaxLength || !normalised.All(char.IsDigit))
        {
            throw new DomainException($"Year must be a {YearMaxLength}-digit model year.");
        }

        return normalised;
    }

    private static string GuardOptionalChoice(string? value, string defaultValue, int maxLength)
    {
        var normalised = (value ?? string.Empty).Trim();

        if (normalised.Length == 0)
        {
            return defaultValue;
        }

        if (normalised.Length > maxLength)
        {
            throw new DomainException($"Value cannot exceed {maxLength} characters.");
        }

        return normalised;
    }
}
