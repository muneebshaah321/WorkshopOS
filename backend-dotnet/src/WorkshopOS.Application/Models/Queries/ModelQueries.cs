using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Models.DTOs;
using WorkshopOS.Domain.Manufacturers;
using WorkshopOS.Domain.Models;

namespace WorkshopOS.Application.Models.Queries;

public sealed record GetVehicleModelsQuery(string? Search, string? ManufacturerId = null, int Page = 1, int PageSize = 100)
    : IRequest<PagedResult<VehicleModelDto>>;

public sealed class GetVehicleModelsQueryHandler : IRequestHandler<GetVehicleModelsQuery, PagedResult<VehicleModelDto>>
{
    private readonly IVehicleModelRepository _modelRepository;
    private readonly IManufacturerRepository _manufacturerRepository;

    public GetVehicleModelsQueryHandler(
        IVehicleModelRepository modelRepository,
        IManufacturerRepository manufacturerRepository)
    {
        _modelRepository = modelRepository;
        _manufacturerRepository = manufacturerRepository;
    }

    public async Task<PagedResult<VehicleModelDto>> Handle(GetVehicleModelsQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _modelRepository.GetPagedAsync(
            request.Search, request.ManufacturerId, request.Page, request.PageSize, cancellationToken);

        var mfrIds = items.Select(m => m.ManufacturerId).Distinct().ToList();
        var mfrs = (await _manufacturerRepository.GetAllAsync(cancellationToken: cancellationToken))
            .ToDictionary(m => m.Id, m => m.Name);

        var dtos = items.Select(m => new VehicleModelDto(
            m.Id,
            m.ManufacturerId,
            mfrs.TryGetValue(m.ManufacturerId, out var name) ? name : null,
            m.Name,
            m.VinNumber,
            m.CreatedAtUtc,
            m.UpdatedAtUtc)).ToList();

        return new PagedResult<VehicleModelDto>(dtos, total, request.Page, request.PageSize);
    }
}

public sealed record GetVehicleModelByIdQuery(string Id) : IRequest<VehicleModelDto>;

public sealed class GetVehicleModelByIdQueryHandler : IRequestHandler<GetVehicleModelByIdQuery, VehicleModelDto>
{
    private readonly IVehicleModelRepository _modelRepository;
    private readonly IManufacturerRepository _manufacturerRepository;

    public GetVehicleModelByIdQueryHandler(
        IVehicleModelRepository modelRepository,
        IManufacturerRepository manufacturerRepository)
    {
        _modelRepository = modelRepository;
        _manufacturerRepository = manufacturerRepository;
    }

    public async Task<VehicleModelDto> Handle(GetVehicleModelByIdQuery request, CancellationToken cancellationToken)
    {
        var model = await _modelRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(VehicleModel), request.Id);

        var mfr = await _manufacturerRepository.GetByIdAsync(model.ManufacturerId, cancellationToken);

        return new VehicleModelDto(
            model.Id,
            model.ManufacturerId,
            mfr?.Name,
            model.Name,
            model.VinNumber,
            model.CreatedAtUtc,
            model.UpdatedAtUtc);
    }
}
