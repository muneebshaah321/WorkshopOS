using FluentValidation;
using MediatR;
using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Clients.Mappings;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Queries.GetClients;

/// <summary>
/// Returns a page of clients (with their vehicles) supporting free-text
/// search across name, e-mail, phone, city and vehicle registration/make/
/// model. The Client Info UI loads a large page and filters client-side.
/// </summary>
public sealed record GetClientsQuery(
    string? Search = null,
    int Page = 1,
    int PageSize = 100) : IRequest<PagedResult<ClientDto>>;

public sealed class GetClientsQueryValidator : AbstractValidator<GetClientsQuery>
{
    public GetClientsQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 500);
        RuleFor(x => x.Search).MaximumLength(100);
    }
}

public sealed class GetClientsQueryHandler : IRequestHandler<GetClientsQuery, PagedResult<ClientDto>>
{
    private readonly IClientRepository _clientRepository;

    public GetClientsQueryHandler(IClientRepository clientRepository)
    {
        _clientRepository = clientRepository;
    }

    public async Task<PagedResult<ClientDto>> Handle(GetClientsQuery query, CancellationToken cancellationToken)
    {
        var (clients, totalCount) = await _clientRepository.GetPagedAsync(
            query.Search,
            query.Page,
            query.PageSize,
            cancellationToken);

        return new PagedResult<ClientDto>(
            clients.Select(c => c.ToDto()).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }
}
