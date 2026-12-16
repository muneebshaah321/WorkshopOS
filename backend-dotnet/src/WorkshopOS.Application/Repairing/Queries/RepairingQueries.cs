using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Repairing.DTOs;
using WorkshopOS.Application.Repairing.Mappings;
using WorkshopOS.Domain.Repairing;

namespace WorkshopOS.Application.Repairing.Queries;

public sealed record GetRepairingsQuery(
    string? Search,
    string? Status,
    int Page = 1,
    int PageSize = 100) : IRequest<PagedResult<RepairingDto>>;

public sealed class GetRepairingsQueryHandler : IRequestHandler<GetRepairingsQuery, PagedResult<RepairingDto>>
{
    private readonly IRepairingRepository _repairingRepository;

    public GetRepairingsQueryHandler(IRepairingRepository repairingRepository)
    {
        _repairingRepository = repairingRepository;
    }

    public async Task<PagedResult<RepairingDto>> Handle(GetRepairingsQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _repairingRepository.GetPagedAsync(
            request.Search, request.Status, request.Page, request.PageSize, cancellationToken);

        var dtos = items.Select(r => r.ToDto()).ToList();
        return new PagedResult<RepairingDto>(dtos, total, request.Page, request.PageSize);
    }
}

public sealed record GetRepairingByIdQuery(string Id) : IRequest<RepairingDto>;

public sealed class GetRepairingByIdQueryHandler : IRequestHandler<GetRepairingByIdQuery, RepairingDto>
{
    private readonly IRepairingRepository _repairingRepository;

    public GetRepairingByIdQueryHandler(IRepairingRepository repairingRepository)
    {
        _repairingRepository = repairingRepository;
    }

    public async Task<RepairingDto> Handle(GetRepairingByIdQuery request, CancellationToken cancellationToken)
    {
        var repair = await _repairingRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Domain.Repairing.Repairing), request.Id);

        return repair.ToDto();
    }
}

public sealed record GetInvoicesQuery(
    string? Search,
    string? PaymentStatus,
    int Page = 1,
    int PageSize = 100) : IRequest<PagedResult<RepairingDto>>;

public sealed class GetInvoicesQueryHandler : IRequestHandler<GetInvoicesQuery, PagedResult<RepairingDto>>
{
    private readonly IRepairingRepository _repairingRepository;

    public GetInvoicesQueryHandler(IRepairingRepository repairingRepository)
    {
        _repairingRepository = repairingRepository;
    }

    public async Task<PagedResult<RepairingDto>> Handle(GetInvoicesQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _repairingRepository.GetInvoicesPagedAsync(
            request.Search, request.PaymentStatus, request.Page, request.PageSize, cancellationToken);

        var dtos = items.Select(r => r.ToDto()).ToList();
        return new PagedResult<RepairingDto>(dtos, total, request.Page, request.PageSize);
    }
}

