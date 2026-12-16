using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Products.Queries.GetProducts;

/// <summary>
/// The catalogue page. Filters mirror what the two screens that read it offer:
/// a search box, a category dropdown, a type dropdown and a stock-status
/// dropdown. The type filter also carries the inventory panel's "Storable
/// only" request, which is why the labels are the frontend's spellings rather
/// than the enum's names.
/// </summary>
public sealed record GetProductsQuery(
    string? Search = null,
    string? Category = null,
    string? Type = null,
    string? StockStatus = null,
    bool LowStockOnly = false,
    int Page = 1,
    int PageSize = 25) : IRequest<PagedResult<ProductDto>>;

public sealed class GetProductsQueryValidator : AbstractValidator<GetProductsQuery>
{
    public GetProductsQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 500);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Category).MaximumLength(Product.CategoryMaxLength);
        RuleFor(x => x.Type)
            .Must(type => ProductTypeMapper.TryFromLabel(type, out _))
            .WithMessage("Product type must be one of: Storable, Service, Bundle.")
            .When(x => !string.IsNullOrWhiteSpace(x.Type));
        RuleFor(x => x.StockStatus)
            .Must(status => StockStatusMapper.TryFromLabel(status, out _)
                || ProductTypeMapper.TryFromLabel(status, out _))
            .WithMessage("Stock status must be one of: in_stock, low, out_of_stock (Storable and Service also narrow by type).")
            .When(x => !string.IsNullOrWhiteSpace(x.StockStatus));
    }
}

public sealed class GetProductsQueryHandler : IRequestHandler<GetProductsQuery, PagedResult<ProductDto>>
{
    private readonly IProductRepository _productRepository;

    public GetProductsQueryHandler(IProductRepository productRepository)
    {
        _productRepository = productRepository;
    }

    public async Task<PagedResult<ProductDto>> Handle(GetProductsQuery query, CancellationToken cancellationToken)
    {
        ProductType? type = null;
        if (!string.IsNullOrWhiteSpace(query.Type)
            && ProductTypeMapper.TryFromLabel(query.Type, out var parsedType))
        {
            type = parsedType;
        }

        StockStatus? stockStatus = null;

        if (!string.IsNullOrWhiteSpace(query.StockStatus))
        {
            if (StockStatusMapper.TryFromLabel(query.StockStatus, out var parsedStatus))
            {
                stockStatus = parsedStatus;
            }
            else if (type is null && ProductTypeMapper.TryFromLabel(query.StockStatus, out var statusIsAType))
            {
                // The inventory page's one dropdown mixes shelf condition and
                // product kind, so "Storable" arriving in the status filter
                // means the type filter it was never given a slot for.
                type = statusIsAType;
            }
        }

        var category = string.IsNullOrWhiteSpace(query.Category) || query.Category.Trim().Equals("all", StringComparison.OrdinalIgnoreCase)
            ? null
            : query.Category.Trim();

        var (products, totalCount) = await _productRepository.GetPagedAsync(
            query.Search,
            category,
            type,
            stockStatus,
            query.LowStockOnly,
            query.Page,
            query.PageSize,
            cancellationToken);

        return new PagedResult<ProductDto>(
            products.Select(product => product.ToDto()).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }
}
