using MediatR;
using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Clients.Mappings;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Queries.GetClientById;

/// <summary>Loads one client, including all of its vehicles.</summary>
public sealed record GetClientByIdQuery(Guid Id) : IRequest<ClientDto>;

public sealed class GetClientByIdQueryHandler : IRequestHandler<GetClientByIdQuery, ClientDto>
{
    private readonly IClientRepository _clientRepository;

    public GetClientByIdQueryHandler(IClientRepository clientRepository)
    {
        _clientRepository = clientRepository;
    }

    public async Task<ClientDto> Handle(GetClientByIdQuery query, CancellationToken cancellationToken)
    {
        var client = await _clientRepository.GetByIdAsync(query.Id, cancellationToken)
                     ?? throw new NotFoundException(nameof(Client), query.Id);

        return client.ToDto();
    }
}
