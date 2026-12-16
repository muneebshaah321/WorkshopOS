using MediatR;
using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Clients.Mappings;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Queries.GetVehicleById;

/// <summary>Loads a single vehicle of a client.</summary>
public sealed record GetVehicleByIdQuery(Guid ClientId, Guid VehicleId) : IRequest<VehicleDto>;

public sealed class GetVehicleByIdQueryHandler : IRequestHandler<GetVehicleByIdQuery, VehicleDto>
{
    private readonly IClientRepository _clientRepository;

    public GetVehicleByIdQueryHandler(IClientRepository clientRepository)
    {
        _clientRepository = clientRepository;
    }

    public async Task<VehicleDto> Handle(GetVehicleByIdQuery query, CancellationToken cancellationToken)
    {
        var client = await _clientRepository.GetByIdAsync(query.ClientId, cancellationToken)
                     ?? throw new NotFoundException(nameof(Client), query.ClientId);

        var vehicle = client.Vehicles.FirstOrDefault(v => v.Id == query.VehicleId)
                      ?? throw new NotFoundException(nameof(Vehicle), query.VehicleId);

        return vehicle.ToDto();
    }
}
