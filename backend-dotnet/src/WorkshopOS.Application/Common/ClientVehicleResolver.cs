using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Common;

/// <summary>
/// Shared use-case support: resolves and validates the client/vehicle pair
/// that every workshop module references. The vehicle must belong to the
/// referenced client — workshop records can never be attached to a vehicle
/// from another client's fleet.
/// </summary>
internal static class ClientVehicleResolver
{
    public static async Task<(Client Client, Vehicle Vehicle)> ResolveAsync(
        IClientRepository clientRepository,
        Guid clientId,
        Guid vehicleId,
        CancellationToken cancellationToken)
    {
        var client = await clientRepository.GetByIdAsync(clientId, cancellationToken)
            ?? throw new NotFoundException("Client", clientId);

        var vehicle = client.Vehicles.FirstOrDefault(v => v.Id == vehicleId)
            ?? throw new NotFoundException("Vehicle", vehicleId);

        return (client, vehicle);
    }
}
