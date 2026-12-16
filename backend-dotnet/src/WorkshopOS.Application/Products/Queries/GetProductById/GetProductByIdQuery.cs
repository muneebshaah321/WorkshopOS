using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Products.Queries.GetProductById;

/// <summary>
/// Loads one catalogue entry with its live stock figures, for the product
/// modal and for anything that needs the balance before touching it.
/// </summary>
public sealed record GetProductByIdQuery(string Id) : IRequest<ProductDto>;

public sealed class GetProductByIdQueryValidator : AbstractValidator<GetProductByIdQuery>
{
    public GetProductByIdQueryValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(Product.IdMaxLength);
    }
}

public sealed class GetProductByIdQueryHandler : IRequestHandler<GetProductByIdQuery, ProductDto>
{
    private readonly IProductRepository _productRepository;

    public GetProductByIdQueryHandler(IProductRepository productRepository)
    {
        _productRepository = productRepository;
    }

    public async Task<ProductDto> Handle(GetProductByIdQuery query, CancellationToken cancellationToken)
    {
        var product = await _productRepository.GetByIdAsync(query.Id, cancellationToken)
            ?? throw new NotFoundException("Product", query.Id);

        return product.ToDto();
    }
}
