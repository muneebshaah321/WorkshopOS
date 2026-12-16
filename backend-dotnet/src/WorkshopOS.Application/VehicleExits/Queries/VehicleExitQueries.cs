using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.VehicleExits.DTOs;
using WorkshopOS.Application.VehicleExits.Mappings;
using WorkshopOS.Domain.VehicleExits;

namespace WorkshopOS.Application.VehicleExits.Queries;

public sealed record GetVehicleExitsQuery(
    string? Search,
    string? Status,
    int Page = 1,
    int PageSize = 100) : IRequest<PagedResult<VehicleExitDto>>;

public sealed class GetVehicleExitsQueryHandler : IRequestHandler<GetVehicleExitsQuery, PagedResult<VehicleExitDto>>
{
    private readonly IVehicleExitRepository _exitRepository;

    public GetVehicleExitsQueryHandler(IVehicleExitRepository exitRepository)
    {
        _exitRepository = exitRepository;
    }

    public async Task<PagedResult<VehicleExitDto>> Handle(GetVehicleExitsQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _exitRepository.GetPagedAsync(
            request.Search,
            request.Status,
            request.Page,
            request.PageSize,
            cancellationToken);

        var dtos = items.Select(e => e.ToDto()).ToList();
        return new PagedResult<VehicleExitDto>(dtos, request.Page, request.PageSize, total);
    }
}

public sealed record GetVehicleExitByIdQuery(string Id) : IRequest<VehicleExitDto>;

public sealed class GetVehicleExitByIdQueryHandler : IRequestHandler<GetVehicleExitByIdQuery, VehicleExitDto>
{
    private readonly IVehicleExitRepository _exitRepository;

    public GetVehicleExitByIdQueryHandler(IVehicleExitRepository exitRepository)
    {
        _exitRepository = exitRepository;
    }

    public async Task<VehicleExitDto> Handle(GetVehicleExitByIdQuery request, CancellationToken cancellationToken)
    {
        var exit = await _exitRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(VehicleExit), request.Id);

        return exit.ToDto();
    }
}

