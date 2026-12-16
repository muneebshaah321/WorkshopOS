using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Commands;

/// <summary>
/// Shared helper that synchronises a client aggregate's vehicle collection
/// with the desired list submitted by the Client Info form (upsert by id,
/// remove the ones that are gone). Used by create and update flows so the
/// form's full-array save semantics are expressed in one place.
/// </summary>
internal static class VehicleCollectionSync
{
    public static void Sync(Client client, IReadOnlyList<VehicleInputDto> desired)
    {
        var incomingIds = desired
            .Where(v => v.Id.HasValue)
            .Select(v => v.Id!.Value)
            .ToHashSet();

        // Remove vehicles that are no longer part of the submitted list.
        foreach (var existing in client.Vehicles.Where(v => !incomingIds.Contains(v.Id)).ToList())
        {
            client.RemoveVehicle(existing.Id);
        }

        foreach (var input in desired)
        {
            if (input.Id.HasValue)
            {
                var updated = client.UpdateVehicle(
                    input.Id.Value,
                    input.Make,
                    input.Model,
                    input.Year,
                    input.RegistrationNumber,
                    input.Vin,
                    input.Color,
                    input.Mileage,
                    input.Transmission,
                    input.FuelType,
                    input.Notes);

                if (updated is null)
                {
                    throw new NotFoundException(nameof(Vehicle), input.Id.Value);
                }
            }
            else
            {
                client.AddVehicle(
                    input.Make,
                    input.Model,
                    input.Year,
                    input.RegistrationNumber,
                    input.Vin,
                    input.Color,
                    input.Mileage,
                    input.Transmission,
                    input.FuelType,
                    input.Notes);
            }
        }
    }

    /// <summary>
    /// Rejects a submitted list that uses the same non-empty VIN twice — the
    /// database's unique index would otherwise surface as a raw failure.
    /// </summary>
    public static void EnsureNoDuplicateVins(IReadOnlyList<VehicleInputDto> desired)
    {
        var duplicate = desired
            .Select(v => (v.Vin ?? string.Empty).Trim().ToUpperInvariant())
            .Where(vin => vin.Length > 0)
            .GroupBy(vin => vin)
            .FirstOrDefault(g => g.Count() > 1);

        if (duplicate is not null)
        {
            throw new ConflictException($"The submitted vehicles contain the VIN \"{duplicate.Key}\" more than once.");
        }
    }

    /// <summary>
    /// Ensures every non-empty VIN in the submitted list is not registered to
    /// a vehicle outside this submission's scope. VINs are optional, so empty
    /// ones are skipped. <paramref name="replacedVehicleIds"/> holds the ids of
    /// vehicles whose VIN is being re-decided by this submission — the
    /// client's current fleet on update (they are replaced or removed in the
    /// same transaction, so moving a VIN between them is legitimate) and an
    /// empty set on create.
    /// </summary>
    public static async Task EnsureVinsAreFreeAsync(
        IClientRepository clientRepository,
        IReadOnlyList<VehicleInputDto> desired,
        IReadOnlyCollection<Guid> replacedVehicleIds,
        CancellationToken cancellationToken)
    {
        foreach (var input in desired.Where(v => !string.IsNullOrWhiteSpace(v.Vin)))
        {
            var vin = input.Vin!.Trim();

            if (await clientRepository.VinExistsAsync(vin, replacedVehicleIds, cancellationToken))
            {
                throw new ConflictException($"A vehicle with the VIN \"{vin.ToUpperInvariant()}\" is already registered.");
            }
        }
    }
}
