using MediatR;
using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Clients.Mappings;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Queries.GetClientVehicles;

/// <summary>Returns every vehicle registered to a client.</summary>
public sealed record GetClientVehiclesQuery(Guid ClientId) : IRequest<IReadOnlyList<VehicleDto>>;

public sealed class GetClientVehiclesQueryHandler : IRequestHandler<GetClientVehiclesQuery, IReadOnlyList<VehicleDto>>
{
    private readonly IClientRepository _clientRepository;

    public GetClientVehiclesQueryHandler(IClientRepository clientRepository)
    {
        _clientRepository = clientRepository;
    }

    public async Task<IReadOnlyList<VehicleDto>> Handle(GetClientVehiclesQuery query, CancellationToken cancellationToken)
    {
        var client = await _clientRepository.GetByIdAsync(query.ClientId, cancellationToken)
                     ?? throw new NotFoundException(nameof(Client), query.ClientId);

        return client.Vehicles.Select(v => v.ToDto()).ToList();
    }
}
