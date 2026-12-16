using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Products.Commands.CreateProduct;

/// <summary>
/// Adds a catalogue entry. <paramref name="Id"/> is optional: the import sends
/// the legacy key ("prod_7") so packages, job cards and ledger lines that
/// already name it keep resolving, while the add form leaves it empty and the
/// server mints one.
///
/// <paramref name="StockQuantity"/> is the opening balance and is honoured
/// only here — after this the only way the figure changes is through the
/// inventory ledger, which is what lets the shelf and the history agree.
/// </summary>
public sealed record CreateProductCommand(
    string? Id,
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
    decimal StockQuantity,
    decimal MinimumStockLevel,
    string? Supplier,
    string? SupplierId,
    string? Description,
    string? Notes,
    string? ImageUrl,
    bool? IsStockAlertEnabled,
    IReadOnlyList<ProductComponentInput>? Components) : IRequest<ProductDto>;

/// <summary>A bundle component as submitted by the form.</summary>
public sealed record ProductComponentInput(string? ProductId, decimal Quantity, string? Kind);

public sealed class CreateProductCommandValidator : AbstractValidator<CreateProductCommand>
{
    public CreateProductCommandValidator()
    {
        RuleFor(x => x.Id).MaximumLength(Product.IdMaxLength);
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
        RuleFor(x => x.StockQuantity).GreaterThanOrEqualTo(0m).WithMessage("Stock quantity cannot be negative.")
            .LessThanOrEqualTo(Product.MaxQuantity);
        RuleFor(x => x.MinimumStockLevel).GreaterThanOrEqualTo(0m).WithMessage("Minimum stock level cannot be negative.")
            .LessThanOrEqualTo(Product.MaxQuantity);
        RuleFor(x => x.Supplier).MaximumLength(Product.SupplierMaxLength);
        RuleFor(x => x.SupplierId).MaximumLength(Product.SupplierIdMaxLength);
        RuleFor(x => x.Description).MaximumLength(Product.DescriptionMaxLength);
        RuleFor(x => x.Notes).MaximumLength(Product.NotesMaxLength);
        RuleFor(x => x.ImageUrl).MaximumLength(Product.ImageUrlMaxLength);
        RuleFor(x => x.Components).Must(components => components is null || components.Count <= 200)
            .WithMessage("A bundle cannot hold more than 200 components.");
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

public sealed class CreateProductCommandHandler : IRequestHandler<CreateProductCommand, ProductDto>
{
    private readonly IProductRepository _productRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateProductCommandHandler(IProductRepository productRepository, IUnitOfWork unitOfWork)
    {
        _productRepository = productRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ProductDto> Handle(CreateProductCommand command, CancellationToken cancellationToken)
    {
        var requestedId = RecordIds.Normalize(command.Id);

        var existing = await _productRepository.GetByIdAsync(requestedId, cancellationToken);
        if (existing is not null)
        {
            throw new ConflictException($"A product with id \"{requestedId}\" already exists.");
        }

        if (!string.IsNullOrWhiteSpace(command.Sku))
        {
            var skuTaken = await _productRepository.SkuExistsAsync(command.Sku, cancellationToken: cancellationToken);
            if (skuTaken)
            {
                throw new ConflictException(
                    $"The SKU \"{command.Sku.Trim()}\" is already used by another product. Give each item its own code.");
            }
        }

        var product = new Domain.Products.Product(
            requestedId,
            command.Name,
            command.Sku,
            command.Barcode,
            command.PartNumber,
            command.Category,
            command.Brand,
            command.Model,
            command.Unit,
            command.Type,
            command.CostPrice,
            command.SalePrice,
            command.TaxPercentage,
            command.StockQuantity,
            command.MinimumStockLevel,
            command.Supplier,
            command.SupplierId,
            command.Description,
            command.Notes,
            command.ImageUrl,
            command.IsStockAlertEnabled,
            MapComponents(command.Components));

        await _productRepository.AddAsync(product, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return product.ToDto();
    }

    private static IEnumerable<ProductComponent>? MapComponents(IReadOnlyList<ProductComponentInput>? components) =>
        components is null or { Count: 0 }
            ? null
            : components.Select(component => new ProductComponent(component.ProductId, component.Quantity, component.Kind));
}
