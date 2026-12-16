using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Packages.DTOs;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Packages;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Packages.Queries;

public sealed record GetPackagesQuery(string? Search, int Page = 1, int PageSize = 100) : IRequest<PagedResult<PackageDto>>;

public sealed class GetPackagesQueryHandler : IRequestHandler<GetPackagesQuery, PagedResult<PackageDto>>
{
    private readonly IPackageRepository _packageRepository;
    private readonly IProductRepository _productRepository;

    public GetPackagesQueryHandler(IPackageRepository packageRepository, IProductRepository productRepository)
    {
        _packageRepository = packageRepository;
        _productRepository = productRepository;
    }

    public async Task<PagedResult<PackageDto>> Handle(GetPackagesQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _packageRepository.GetPagedAsync(request.Search, request.Page, request.PageSize, cancellationToken);

        var allItemIds = items.SelectMany(i => i.ItemIds).Distinct().ToList();
        var productsDict = (await _productRepository.GetByIdsAsync(allItemIds, cancellationToken))
            .ToDictionary(p => p.Id, p => p.ToDto());

        var dtos = items.Select(pkg => new PackageDto(
            pkg.Id,
            pkg.Name,
            pkg.TotalPrice,
            pkg.TotalPrice,
            pkg.Description,
            pkg.ItemIds,
            pkg.ItemIds.Where(id => productsDict.ContainsKey(id)).Select(id => productsDict[id]).ToList(),
            pkg.CreatedAtUtc,
            pkg.UpdatedAtUtc)).ToList();

        return new PagedResult<PackageDto>(dtos, total, request.Page, request.PageSize);
    }
}

public sealed record GetPackageByIdQuery(string Id) : IRequest<PackageDto>;

public sealed class GetPackageByIdQueryHandler : IRequestHandler<GetPackageByIdQuery, PackageDto>
{
    private readonly IPackageRepository _packageRepository;
    private readonly IProductRepository _productRepository;

    public GetPackageByIdQueryHandler(IPackageRepository packageRepository, IProductRepository productRepository)
    {
        _packageRepository = packageRepository;
        _productRepository = productRepository;
    }

    public async Task<PackageDto> Handle(GetPackageByIdQuery request, CancellationToken cancellationToken)
    {
        var pkg = await _packageRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Package), request.Id);

        var products = (await _productRepository.GetByIdsAsync(pkg.ItemIds.ToList(), cancellationToken))
            .Select(p => p.ToDto()).ToList();

        return new PackageDto(
            pkg.Id,
            pkg.Name,
            pkg.TotalPrice,
            pkg.TotalPrice,
            pkg.Description,
            pkg.ItemIds,
            products,
            pkg.CreatedAtUtc,
            pkg.UpdatedAtUtc);
    }
}

