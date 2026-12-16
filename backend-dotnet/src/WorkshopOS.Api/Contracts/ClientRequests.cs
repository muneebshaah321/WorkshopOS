using WorkshopOS.Application.Clients.DTOs;

namespace WorkshopOS.Api.Contracts;

/// <summary>Request body for creating a client (POST /api/clients).</summary>
public sealed record CreateClientRequest(
    string Name,
    string Phone,
    string? Email,
    string Country,
    string? City,
    string? Address,
    string? Notes,
    IReadOnlyList<VehicleInputDto>? Vehicles);

/// <summary>
/// Request body for PUT /api/clients/{id}. A null Vehicles list leaves the
/// registered vehicles untouched; a list replaces the collection (form
/// semantics: upsert by id, remove the ones that are gone).
/// </summary>
public sealed record UpdateClientRequest(
    string Name,
    string Phone,
    string? Email,
    string Country,
    string? City,
    string? Address,
    string? Notes,
    IReadOnlyList<VehicleInputDto>? Vehicles);

/// <summary>Request body for POST /api/clients/{id}/vehicles.</summary>
public sealed record AddVehicleRequest(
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

/// <summary>Request body for PUT /api/clients/{id}/vehicles/{vehicleId}.</summary>
public sealed record UpdateVehicleRequest(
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
