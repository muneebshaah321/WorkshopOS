namespace WorkshopOS.Application.Clients.DTOs;

/// <summary>
/// Full client payload as consumed by the Client Info UI. Field names mirror
/// the frontend model (phone, country, address, …) so the API surface matches
/// the module's actual requirements.
/// </summary>
public sealed record ClientDto(
    Guid Id,
    string Name,
    string Phone,
    string? Email,
    string Country,
    string? City,
    string? Address,
    string? Notes,
    int VehicleCount,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc,
    IReadOnlyList<VehicleDto> Vehicles);

/// <summary>Vehicle payload; year and mileage are free-form strings as entered in the form.</summary>
public sealed record VehicleDto(
    Guid Id,
    Guid ClientId,
    string? Make,
    string? Model,
    string? Year,
    string? RegistrationNumber,
    string? Vin,
    string? Color,
    string? Mileage,
    string Transmission,
    string FuelType,
    string? Notes,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc);

/// <summary>Vehicle data as submitted by the form/API when creating or syncing client vehicles.</summary>
public sealed record VehicleInputDto(
    Guid? Id,
    string? Make,
    string? Model,
    string? Year,
    string? RegistrationNumber,
    string? Vin,
    string? Color,
    string? Mileage,
    string? Transmission,
    string? FuelType,
    string? Notes);
