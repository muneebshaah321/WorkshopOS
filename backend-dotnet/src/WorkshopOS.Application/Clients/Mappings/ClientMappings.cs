using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Mappings;

/// <summary>
/// Extension-based mapping from domain aggregates/entities to DTOs. Kept
/// explicit (no reflection mapper) so the contract between domain and API is
/// visible in one place.
/// </summary>
public static class ClientMappings
{
    public static ClientDto ToDto(this Client client) => new(
        client.Id,
        client.Name,
        client.Phone,
        client.Email?.Value,
        client.Country,
        client.City,
        client.Address,
        client.Notes,
        client.Vehicles.Count,
        client.CreatedAtUtc,
        client.UpdatedAtUtc,
        client.Vehicles.Select(v => v.ToDto()).ToList());

    public static VehicleDto ToDto(this Vehicle vehicle) => new(
        vehicle.Id,
        vehicle.ClientId,
        vehicle.Make,
        vehicle.Model,
        vehicle.Year,
        vehicle.RegistrationNumber,
        vehicle.Vin,
        vehicle.Color,
        vehicle.Mileage,
        vehicle.Transmission,
        vehicle.FuelType,
        vehicle.Notes,
        vehicle.CreatedAtUtc,
        vehicle.UpdatedAtUtc);
}
