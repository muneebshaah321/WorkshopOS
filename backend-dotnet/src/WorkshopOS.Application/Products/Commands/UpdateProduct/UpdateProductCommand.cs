using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Products.Commands.UpdateProduct;

/// <summary>
/// Saves the product edit form. There is deliberately no stock field on this
/// command: the balance belongs to the ledger, and a profile save that could
/// type a new quantity would be an unrecorded stock change — the one thing
/// that makes a shelf count untraceable. Corrections go through
/// <c>POST /api/products/{id}/adjust-stock</c>, which writes a line.
/// </summary>
public sealed record UpdateProductCommand(
    string Id,
    string Name,
    string? Sku,
    string? Barcode,
    string? PartNumber,
    string? Category,
    string? Brand,
    string? Model,
    string? Unit,
    string? Type,
    decimal CostPrice,
    decimal SalePrice,
    decimal? TaxPercentage,
    decimal MinimumStockLevel,
    string? Supplier,
    string? SupplierId,
    string? Description,
    string? Notes,
    string? ImageUrl,
    bool? IsStockAlertEnabled,
    IReadOnlyList<CreateProduct.ProductComponentInput>? Components) : IRequest<ProductDto>;

public sealed class UpdateProductCommandValidator : AbstractValidator<UpdateProductCommand>
{
    public UpdateProductCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(Product.IdMaxLength);
        RuleFor(x => x.Name).NotEmpty().WithMessage("Product name is required.")
            .MaximumLength(Product.NameMaxLength);
        RuleFor(x => x.Sku).MaximumLength(Product.SkuMaxLength);
        RuleFor(x => x.Barcode).MaximumLength(Product.BarcodeMaxLength);
        RuleFor(x => x.PartNumber).MaximumLength(Product.PartNumberMaxLength);
        RuleFor(x => x.Category).MaximumLength(Product.CategoryMaxLength);
        RuleFor(x => x.Brand).MaximumLength(Product.BrandMaxLength);
        RuleFor(x => x.Model).MaximumLength(Product.ModelMaxLength);
        RuleFor(x => x.Unit).MaximumLength(Product.UnitMaxLength);
        RuleFor(x => x.Type)
            .Must(type => ProductTypeMapper.TryFromLabel(type, out _))
            .WithMessage("Product type must be one of: Storable, Service, Bundle.")
            .When(x => !string.IsNullOrWhiteSpace(x.Type));
        RuleFor(x => x.CostPrice).GreaterThanOrEqualTo(0m).WithMessage("Purchase price cannot be negative.")
            .LessThanOrEqualTo(Product.MaxPrice);
        RuleFor(x => x.SalePrice).GreaterThanOrEqualTo(0m).WithMessage("Sale price is required and cannot be negative.")
            .LessThanOrEqualTo(Product.MaxPrice);
        RuleFor(x => x.TaxPercentage).InclusiveBetween(0m, Product.MaxTaxPercentage)
            .When(x => x.TaxPercentage.HasValue);
        RuleFor(x => x.MinimumStockLevel).GreaterThanOrEqualTo(0m).WithMessage("Minimum stock level cannot be negative.")
            .LessThanOrEqualTo(Product.MaxQuantity);
        RuleFor(x => x.Supplier).MaximumLength(Product.SupplierMaxLength);
        RuleFor(x => x.SupplierId).MaximumLength(Product.SupplierIdMaxLength);
        RuleFor(x => x.Description).MaximumLength(Product.DescriptionMaxLength);
        RuleFor(x => x.Notes).MaximumLength(Product.NotesMaxLength);
        RuleFor(x => x.ImageUrl).MaximumLength(Product.ImageUrlMaxLength);
        RuleForEach(x => x.Components).ChildRules(component =>
        {
            component.RuleFor(x => x.ProductId).NotEmpty().WithMessage("Select the component product.")
                .MaximumLength(ProductComponent.ProductIdMaxLength);
            component.RuleFor(x => x.Quantity)
                .InclusiveBetween(ProductComponent.MinimumQuantity, ProductComponent.MaxQuantity)
                .WithMessage($"Component quantity must be between {ProductComponent.MinimumQuantity} and {ProductComponent.MaxQuantity}.");
        });
    }
}

public sealed class UpdateProductCommandHandler : IRequestHandler<UpdateProductCommand, ProductDto>
{
    private readonly IProductRepository _productRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateProductCommandHandler(IProductRepository productRepository, IUnitOfWork unitOfWork)
    {
        _productRepository = productRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ProductDto> Handle(UpdateProductCommand command, CancellationToken cancellationToken)
    {
        var product = await _productRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Product", command.Id);

        if (!string.IsNullOrWhiteSpace(command.Sku))
        {
            var skuTaken = await _productRepository.SkuExistsAsync(command.Sku, product.Id, cancellationToken);
            if (skuTaken)
            {
                throw new ConflictException(
                    $"The SKU \"{command.Sku.Trim()}\" is already used by another product. Give each item its own code.");
            }
        }

        product.UpdateDetails(
            command.Name,
            command.Sku,
            command.Barcode,
            command.PartNumber,
            command.Category,
            command.Brand,
            command.Model,
            command.Unit,
            command.Type ?? product.Type.ToLabel(),
            command.CostPrice,
            command.SalePrice,
            command.TaxPercentage,
            command.MinimumStockLevel,
            command.Supplier,
            command.SupplierId,
            command.Description,
            command.Notes,
            command.ImageUrl,
            command.IsStockAlertEnabled,
            command.Components is null
                ? null
                : command.Components
                    .Select(component => new ProductComponent(component.ProductId, component.Quantity, component.Kind))
                    .ToList());

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return product.ToDto();
    }
}
