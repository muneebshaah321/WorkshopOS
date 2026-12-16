using FluentValidation;
using MediatR;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Products.Queries.GetLowStockAlerts;

/// <summary>
/// The reorder list: every stocked product at or below its minimum, worst
/// shortfall first. It feeds the dashboard banner, the alerts tab and the
/// reminder job, so it is capped rather than paged — the workshop buys in that
/// order and only needs the top of it.
///
/// Services and bundles are never listed. They hold no balance, so "0 of 0"
/// would put a labour line at the top of a purchase list.
/// </summary>
public sealed record GetLowStockAlertsQuery(
    int? Limit = null,
    string? Search = null) : IRequest<IReadOnlyList<LowStockAlertDto>>;

public sealed class GetLowStockAlertsQueryValidator : AbstractValidator<GetLowStockAlertsQuery>
{
    public GetLowStockAlertsQueryValidator()
    {
        RuleFor(x => x.Limit).InclusiveBetween(1, 500).When(x => x.Limit.HasValue);
        RuleFor(x => x.Search).MaximumLength(100);
    }
}

public sealed class GetLowStockAlertsQueryHandler : IRequestHandler<GetLowStockAlertsQuery, IReadOnlyList<LowStockAlertDto>>
{
    private readonly IProductRepository _productRepository;

    public GetLowStockAlertsQueryHandler(IProductRepository productRepository)
    {
        _productRepository = productRepository;
    }

    public async Task<IReadOnlyList<LowStockAlertDto>> Handle(
        GetLowStockAlertsQuery query,
        CancellationToken cancellationToken)
    {
        // Read the whole ordered list, then narrow: the search box filters
        // what the workshop was told about, not the order it was worked out in.
        var products = await _productRepository.GetLowStockAsync(null, cancellationToken);

        var search = (query.Search ?? string.Empty).Trim();

        if (search.Length > 0)
        {
            products = products
                .Where(product =>
                    product.Name.Contains(search, StringComparison.OrdinalIgnoreCase)
                    || (product.Sku?.Contains(search, StringComparison.OrdinalIgnoreCase) ?? false)
                    || product.Category.Contains(search, StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        if (query.Limit.HasValue)
        {
            products = products.Take(query.Limit.Value).ToList();
        }

        return products.Select(product => product.ToAlertDto()).ToList();
    }
}
