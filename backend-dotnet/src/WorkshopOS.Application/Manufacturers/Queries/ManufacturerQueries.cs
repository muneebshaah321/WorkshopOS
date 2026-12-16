using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Manufacturers.DTOs;
using WorkshopOS.Domain.Manufacturers;

namespace WorkshopOS.Application.Manufacturers.Queries;

public sealed record GetManufacturersQuery(string? Search, int Page = 1, int PageSize = 100)
    : IRequest<PagedResult<ManufacturerDto>>;

public sealed class GetManufacturersQueryHandler : IRequestHandler<GetManufacturersQuery, PagedResult<ManufacturerDto>>
{
    private readonly IManufacturerRepository _repository;

    public GetManufacturersQueryHandler(IManufacturerRepository repository)
    {
        _repository = repository;
    }

    public async Task<PagedResult<ManufacturerDto>> Handle(GetManufacturersQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _repository.GetPagedAsync(request.Search, request.Page, request.PageSize, cancellationToken);
        var dtos = items.Select(m => new ManufacturerDto(m.Id, m.Name, m.Description, m.CreatedAtUtc, m.UpdatedAtUtc)).ToList();
        return new PagedResult<ManufacturerDto>(dtos, total, request.Page, request.PageSize);
    }
}

public sealed record GetManufacturerByIdQuery(string Id) : IRequest<ManufacturerDto>;

public sealed class GetManufacturerByIdQueryHandler : IRequestHandler<GetManufacturerByIdQuery, ManufacturerDto>
{
    private readonly IManufacturerRepository _repository;

    public GetManufacturerByIdQueryHandler(IManufacturerRepository repository)
    {
        _repository = repository;
    }

    public async Task<ManufacturerDto> Handle(GetManufacturerByIdQuery request, CancellationToken cancellationToken)
    {
        var m = await _repository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Manufacturer), request.Id);

        return new ManufacturerDto(m.Id, m.Name, m.Description, m.CreatedAtUtc, m.UpdatedAtUtc);
    }
}
