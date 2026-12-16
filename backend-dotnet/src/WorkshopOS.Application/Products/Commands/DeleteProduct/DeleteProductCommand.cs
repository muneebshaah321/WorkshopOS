using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Products.Workflow;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.Inventory;
using WorkshopOS.Domain.Products;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Products.Commands.DeleteProduct;

/// <summary>
/// Removes a catalogue entry. Four things protect the workshop, and each names
/// the count and the reason so the dialog can say what to do about it: units
/// still promised to open reservations, units still on the shelf, documents
/// with a live line for the product, and bundles that expand into it.
///
/// The ledger is deliberately left alone — movements keep the product's key
/// and its name, so the shelf history survives the catalogue entry. That is
/// what lets a part that ran out be deleted while the units it cost stay in
/// the reports.
/// </summary>
public sealed record DeleteProductCommand(string Id) : IRequest;

public sealed class DeleteProductCommandValidator : AbstractValidator<DeleteProductCommand>
{
    public DeleteProductCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(Product.IdMaxLength);
    }
}

public sealed class DeleteProductCommandHandler : IRequestHandler<DeleteProductCommand>
{
    private readonly IProductRepository _productRepository;
    private readonly IStockReservationRepository _reservationRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IEstimateRepository _estimateRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteProductCommandHandler(
        IProductRepository productRepository,
        IStockReservationRepository reservationRepository,
        IWorkOrderRepository workOrderRepository,
        IEstimateRepository estimateRepository,
        IUnitOfWork unitOfWork)
    {
        _productRepository = productRepository;
        _reservationRepository = reservationRepository;
        _workOrderRepository = workOrderRepository;
        _estimateRepository = estimateRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteProductCommand command, CancellationToken cancellationToken)
    {
        var product = await _productRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Product", command.Id);

        var openReservations = await _reservationRepository.CountOpenForProductAsync(product.Id, cancellationToken);

        var referencingDocuments = await ProductUsage.CountReferencingDocumentsAsync(
            product, _workOrderRepository, _estimateRepository, cancellationToken);

        var bundles = await _productRepository.GetBundleNamesContainingAsync(product.Id, cancellationToken);

        product.EnsureDeletable(openReservations, referencingDocuments, bundles.Count);

        _productRepository.Remove(product);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
