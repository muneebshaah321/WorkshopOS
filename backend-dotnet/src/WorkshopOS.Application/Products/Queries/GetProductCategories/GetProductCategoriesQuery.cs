using MediatR;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Products.Queries.GetProductCategories;

/// <summary>
/// Category names present in the catalogue, for the two dropdowns that filter
/// by them. Read from the products themselves rather than a taxonomy table,
/// because the catalogue has always typed categories as free text.
/// </summary>
public sealed record GetProductCategoriesQuery : IRequest<IReadOnlyList<string>>;

public sealed class GetProductCategoriesQueryHandler : IRequestHandler<GetProductCategoriesQuery, IReadOnlyList<string>>
{
    private readonly IProductRepository _productRepository;

    public GetProductCategoriesQueryHandler(IProductRepository productRepository)
    {
        _productRepository = productRepository;
    }

    public async Task<IReadOnlyList<string>> Handle(
        GetProductCategoriesQuery query,
        CancellationToken cancellationToken) =>
        await _productRepository.GetCategoriesAsync(cancellationToken);
}
