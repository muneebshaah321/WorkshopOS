using MediatR;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Products.Queries.GetProductStats;

/// <summary>
/// The stat cards, counted in the database. The Products page, the Inventory
/// overview and the dashboard all want the same four numbers, and none of them
/// should have to download the catalogue to get them.
/// </summary>
public sealed record GetProductStatsQuery : IRequest<ProductStatsDto>;

public sealed class GetProductStatsQueryHandler : IRequestHandler<GetProductStatsQuery, ProductStatsDto>
{
    private readonly IProductRepository _productRepository;

    public GetProductStatsQueryHandler(IProductRepository productRepository)
    {
        _productRepository = productRepository;
    }

    public async Task<ProductStatsDto> Handle(GetProductStatsQuery query, CancellationToken cancellationToken)
    {
        var statistics = await _productRepository.GetStatisticsAsync(cancellationToken);
        return statistics.ToDto();
    }
}
